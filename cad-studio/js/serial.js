/* חרט — שליחה למכונה דרך יציאה טורית (Web Serial: Chrome, Edge והתוכנה למחשב).
 *  - GRBL (מכונות שולחניות, ראוטרים, לייזרים): הזנה שורה-אחר-שורה עם ספירת תווים במאגר של הבקר (127 בתים),
 *    מצב, הזזה ידנית (Jog), איפוס, בית, עצירה, השהיה והמשך.
 *  - RS-232 / DNC (Fanuc, Haas, Siemens ואחרים): שליחת הקובץ כמו שהוא, עם בקרת זרימה בחומרה (RTS/CTS).
 */

const RX = 127;
export function cleanLines(code) {
  return code.split(/\r?\n/).map((l) => l.replace(/\(.*?\)/g, '').replace(/;.*$/, '').trim()).filter((l) => l && l !== '%');
}

export class Grbl {
  constructor(port, { onLine, onStatus, onState } = {}) {
    this.port = port; this.onLine = onLine || (() => {}); this.onStatus = onStatus || (() => {}); this.onState = onState || (() => {});
    this.sent = []; this.queue = []; this.total = 0; this.acked = 0; this.running = false; this.paused = false; this.err = null; this.status = {};
    this.waiters = [];
  }
  async open(baudRate = 115200) {
    await this.port.open({ baudRate });
    this.writer = this.port.writable.getWriter();
    this.enc = new TextEncoder();
    this.reading = this.readLoop();
    this.poll = setInterval(() => { this.raw('?').catch(() => {}); }, 250);
    await this.raw('\r\n\r\n');
  }
  async close() {
    clearInterval(this.poll);
    this.running = false;
    try { this.reader?.cancel(); } catch { /* */ }
    try { await this.reading; } catch { /* */ }
    try { this.writer?.releaseLock(); } catch { /* */ }
    try { await this.port.close(); } catch { /* */ }
  }
  async readLoop() {
    const dec = new TextDecoder();
    this.reader = this.port.readable.getReader();
    let buf = '';
    try {
      for (;;) {
        const { value, done } = await this.reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.search(/\r?\n/)) >= 0) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1).replace(/^\n/, ''); if (line) this.handle(line); }
      }
    } catch { /* ניתוק */ } finally { try { this.reader.releaseLock(); } catch { /* */ } }
  }
  handle(line) {
    if (line.startsWith('<') && line.endsWith('>')) { this.status = parseStatus(line, this.status); this.onStatus(this.status); return; }
    this.onLine(line);
    if (line === 'ok' || line.startsWith('error')) {
      const n = this.sent.shift();
      if (n !== undefined) this.acked++;
      if (line.startsWith('error') && this.running) { this.err = line; this.running = false; this.queue = []; this.paused = true; this.realtime('!').catch(() => {}); this.onState('error', line); }
      this.waiters.splice(0).forEach((w) => w());
      if (this.running) this.pump();
      if (this.running && !this.queue.length && !this.sent.length) { this.running = false; this.onState('done'); }
    } else if (line.startsWith('ALARM')) { this.running = false; this.err = line; this.onState('alarm', line); this.waiters.splice(0).forEach((w) => w()); }
    else if (line.startsWith('Grbl')) { this.sent = []; this.onState('reset', line); }
  }
  raw(s) { return this.writer.write(this.enc.encode(s)); }
  realtime(ch) { return this.raw(ch); }
  async command(line) { this.sent.push(line.length + 1); await this.raw(line + '\n'); }
  pump() {
    const used = () => this.sent.reduce((a, b) => a + b, 0);
    while (this.queue.length && !this.paused) {
      const l = this.queue[0];
      if (used() + l.length + 1 > RX && this.sent.length) break;
      this.queue.shift();
      this.sent.push(l.length + 1);
      this.raw(l + '\n').catch(() => {});
    }
  }
  start(code) {
    this.queue = cleanLines(code); this.total = this.queue.length; this.acked = 0; this.err = null; this.running = true; this.paused = false;
    this.onState('run');
    this.pump();
  }
  pause() { this.paused = true; return this.realtime('!'); }
  resume() { this.paused = false; this.pump(); return this.realtime('~'); }
  async stop() { this.running = false; this.queue = []; this.paused = false; await this.realtime('\x18'); this.sent = []; this.onState('stopped'); }
  progress() { return this.total ? this.acked / this.total : 0; }
}
export function parseStatus(line, prev = {}) {
  const parts = line.slice(1, -1).split('|');
  const st = { ...prev, state: parts[0] };
  for (const p of parts.slice(1)) {
    const [k, v] = p.split(':');
    const n = v ? v.split(',').map(Number) : [];
    if (k === 'MPos') st.mpos = n;
    if (k === 'WPos') st.wpos = n;
    if (k === 'WCO') st.wco = n;
    if (k === 'FS' || k === 'F') { st.feed = n[0]; st.spindle = n[1]; }
    if (k === 'Ov') st.ov = n;
  }
  if (st.mpos && st.wco) st.wpos = st.mpos.map((v, i) => +(v - st.wco[i]).toFixed(3));
  if (st.wpos && st.wco && !st.mpos) st.mpos = st.wpos.map((v, i) => +(v + st.wco[i]).toFixed(3));
  return st;
}

/* שליחת קובץ כמו שהוא (RS-232 / DNC) */
export async function sendRaw(port, text, opts, onProgress) {
  await port.open({ baudRate: opts.baud, dataBits: opts.dataBits || 8, stopBits: opts.stopBits || 1, parity: opts.parity || 'none', flowControl: opts.flow || 'hardware' });
  const w = port.writable.getWriter(), enc = new TextEncoder();
  const data = enc.encode(text.replace(/\r?\n/g, '\r\n'));
  try {
    for (let i = 0; i < data.length; i += 256) {
      if (opts.abort?.aborted) throw new Error('השליחה בוטלה');
      await w.write(data.subarray(i, i + 256));
      onProgress?.(Math.min(1, (i + 256) / data.length));
    }
  } finally { w.releaseLock(); await port.close(); }
}

/* ---------- חלון המכונה ---------- */
let grbl = null;
export function openMachine({ code, name, post, simOk, toast }) {
  const dlg = document.getElementById('machineDlg');
  const isGrbl = /^grbl/.test(post);
  const supported = 'serial' in navigator;
  const lines = cleanLines(code).length;
  dlg.innerHTML = `<form method="dialog" class="machine">
    <h3>שליחה למכונה</h3>
    <p class="note">${h(name)} · ${lines.toLocaleString('he-IL')} שורות</p>
    ${!supported ? `<p class="warn-box">אין כאן חיבור טורי (Web Serial). הוא קיים בתוכנה למחשב וב-Chrome או Edge במחשב. אפשר גם להוריד את הקובץ ולהעביר אותו למכונה בכרטיס זיכרון, ב-USB או ברשת.</p>` : ''}
    ${simOk === false ? '<p class="warn-box bad">בסימולציה נמצאה פגיעה בחלק או תנועה מהירה בתוך החומר. אל תריצו את התוכנית לפני שתתקנו.</p>' : simOk === null ? '<p class="warn-box">לא הורצה סימולציה. מומלץ להריץ אותה לפני השליחה.</p>' : ''}
    <div class="m-grid">
      <section><h4>חיבור</h4>
        <label class="field" data-tip="GRBL: הזנה שורה אחר שורה עם אישור מהבקר, הזזה ידנית ואיפוס. RS-232: שליחת הקובץ כמו שהוא לבקר תעשייתי שממתין לקליטה (DNC)."><span>סוג</span><select id="mMode"><option value="grbl" ${isGrbl ? 'selected' : ''}>GRBL (USB)</option><option value="raw" ${isGrbl ? '' : 'selected'}>RS-232 / DNC (שליחת קובץ)</option></select></label>
        <label class="field" data-tip="מהירות התקשורת. GRBL: בדרך כלל 115200. בקרים תעשייתיים: לפי הגדרת הבקר (למשל 9600)."><span>מהירות (Baud)</span><select id="mBaud">${[2400, 4800, 9600, 19200, 38400, 57600, 115200, 250000].map((b) => `<option ${b === (isGrbl ? 115200 : 9600) ? 'selected' : ''}>${b}</option>`).join('')}</select></label>
        <div id="mRawOpts" class="grid3" ${isGrbl ? 'hidden' : ''}>
          <label class="field" data-tip="סיביות נתונים: לפי הגדרת הבקר (Fanuc: לרוב 7 עם זוגיות זוגית, או 8 בלי)."><span>סיביות</span><select id="mBits"><option>8</option><option>7</option></select></label>
          <label class="field" data-tip="בדיקת זוגיות: לפי הגדרת הבקר."><span>זוגיות</span><select id="mPar"><option value="none">ללא</option><option value="even">זוגית</option><option value="odd">אי-זוגית</option></select></label>
          <label class="field" data-tip="סיביות עצירה: לפי הגדרת הבקר."><span>עצירה</span><select id="mStop"><option>1</option><option>2</option></select></label>
        </div>
        <div class="cnc-row"><button type="button" class="btn small primary" id="mConnect" ${supported ? '' : 'disabled'} data-tip="בחירת היציאה של המכונה וחיבור.">חיבור</button><button type="button" class="btn small" id="mDisconnect" disabled data-tip="ניתוק מהמכונה.">ניתוק</button></div>
        <div id="mStatus" class="m-status"><span class="badge">לא מחובר</span></div>
      </section>
      <section id="mGrblBox" ${isGrbl ? '' : 'hidden'}><h4>הזזה ידנית ואיפוס</h4>
        <div class="jog">
          <button type="button" data-jog="Y1" style="grid-area:yp" data-tip="הזזה ב-Y+ (רחוק ממך)">Y+</button>
          <button type="button" data-jog="X-1" style="grid-area:xm" data-tip="הזזה ב-X-">X−</button>
          <button type="button" data-jog="X1" style="grid-area:xp" data-tip="הזזה ב-X+">X+</button>
          <button type="button" data-jog="Y-1" style="grid-area:ym" data-tip="הזזה ב-Y- (לכיוונך)">Y−</button>
          <button type="button" data-jog="Z1" style="grid-area:zp" data-tip="הרמת הציר (Z+)">Z+</button>
          <button type="button" data-jog="Z-1" style="grid-area:zm" data-tip="הורדת הציר (Z-). זהירות מהחומר.">Z−</button>
        </div>
        <div class="grid2"><label class="field" data-tip="המרחק של כל לחיצת הזזה."><span>צעד (מ״מ)</span><select id="mStep"><option>0.1</option><option selected>1</option><option>10</option><option>50</option></select></label>
        <label class="field" data-tip="מהירות ההזזה הידנית."><span>מהירות</span><select id="mJogF"><option>200</option><option selected>1000</option><option>3000</option></select></label></div>
        <div class="cnc-row wrap">
          <button type="button" class="chip" data-cmd="$H" data-tip="חזרה לנקודת הבית של המכונה (Homing). רק אם במכונה יש מפסקי גבול.">בית ($H)</button>
          <button type="button" class="chip" data-cmd="$X" data-tip="שחרור נעילה אחרי התראה (Alarm). השתמשו רק כשברור שהמצב בטוח.">שחרור ($X)</button>
          <button type="button" class="chip" data-cmd="G10 L20 P1 X0 Y0" data-tip="המיקום הנוכחי של הכלי הופך ל-X0 Y0 של התוכנית.">אפס X Y כאן</button>
          <button type="button" class="chip" data-cmd="G10 L20 P1 Z0" data-tip="קצה הכלי בגובה הנוכחי הופך ל-Z0 (נוגעים בפני החומר או בתחתית, לפי דף ההכנה).">אפס Z כאן</button>
          <button type="button" class="chip" data-cmd="G90 G0 Z5|G90 G0 X0 Y0" data-tip="מרים את הכלי 5 מ״מ מעל האפס ונוסע לנקודת האפס X0 Y0.">לנקודת האפס</button>
        </div>
      </section>
      <section><h4>הפעלה</h4>
        <ul class="check">
          <li><label><input type="checkbox" class="mChk"> חומר הגלם מהודק, והמהדקים מחוץ למסלול</label></li>
          <li><label><input type="checkbox" class="mChk"> הכלי הנכון בציר (לפי דף ההכנה)</label></li>
          <li><label><input type="checkbox" class="mChk"> נקודת האפס מאופסת במקום הנכון</label></li>
          <li><label><input type="checkbox" class="mChk"> אני ליד לחצן העצירה, עם משקפי מגן</label></li>
        </ul>
        <div class="cnc-row wrap"><button type="button" class="btn small primary" id="mStart" disabled data-tip="מתחיל לשלוח את התוכנית. זמין אחרי החיבור ואחרי סימון כל הבדיקות.">התחלה</button>
        <button type="button" class="btn small" id="mPause" disabled data-tip="השהיה מיידית (Feed hold). התוכנית ממשיכה מאותה נקודה.">השהיה</button>
        <button type="button" class="btn small" id="mResume" disabled data-tip="המשך אחרי השהיה.">המשך</button>
        <button type="button" class="btn small danger" id="mStopBtn" disabled data-tip="עצירה מיידית ואיפוס הבקר. אחרי עצירה צריך לאפס מחדש לפני המשך.">עצירה</button></div>
        <div class="prog"><div id="mProg"></div></div><p id="mProgTxt" class="muted"></p>
      </section>
    </div>
    <details class="m-log"><summary>יומן ופקודה ידנית</summary><pre id="mLog"></pre>
      <div class="cnc-row"><input type="text" id="mCmd" placeholder="פקודה, למשל $$ או G0 X10" aria-label="פקודה ידנית" dir="ltr"><button type="button" class="chip" id="mSend" data-tip="שליחת פקודה אחת לבקר.">שליחה</button></div></details>
    <div class="dlg-foot"><button type="button" class="btn ghost" id="mClose">סגירה</button></div>
  </form>`;
  const $ = (s) => dlg.querySelector(s);
  const log = (t) => { const el = $('#mLog'); el.textContent = (el.textContent + t + '\n').split('\n').slice(-300).join('\n'); el.scrollTop = el.scrollHeight; };
  let rawPort = null, abort = null, t0 = 0;
  const setStatus = (html) => { $('#mStatus').innerHTML = html; };
  const updateBtns = () => {
    const connected = !!grbl || !!rawPort;
    const all = [...dlg.querySelectorAll('.mChk')].every((c) => c.checked);
    $('#mConnect').disabled = !supported || connected;
    $('#mDisconnect').disabled = !connected;
    const run = grbl?.running;
    $('#mStart').disabled = !connected || !all || run;
    $('#mPause').disabled = !run || !grbl; $('#mResume').disabled = !grbl || !grbl.paused; $('#mStopBtn').disabled = !connected;
  };
  dlg.querySelectorAll('.mChk').forEach((c) => c.addEventListener('change', updateBtns));
  $('#mMode').addEventListener('change', () => { const g = $('#mMode').value === 'grbl'; $('#mGrblBox').hidden = !g; $('#mRawOpts').hidden = g; $('#mPause').hidden = $('#mResume').hidden = !g; $('#mBaud').value = g ? '115200' : '9600'; });
  $('#mConnect').addEventListener('click', async () => {
    try {
      const port = await navigator.serial.requestPort();
      if ($('#mMode').value === 'grbl') {
        grbl = new Grbl(port, {
          onLine: (l) => log('← ' + l),
          onStatus: (s) => { setStatus(`<span class="badge ${/Alarm|Door/.test(s.state) ? 'bad' : s.state === 'Run' ? 'run' : ''}">${h(s.state)}</span> <span dir="ltr">${s.wpos ? 'X' + s.wpos[0].toFixed(3) + ' Y' + s.wpos[1].toFixed(3) + ' Z' + s.wpos[2].toFixed(3) : ''}</span>`); if (grbl?.running) progressUI(); },
          onState: (k, l) => { if (k === 'error') toast('הבקר החזיר שגיאה: ' + l + '. השליחה נעצרה והמכונה בהשהיה (Feed hold). בדקו, ואז עצירה או המשך.', 'warn'); if (k === 'alarm') toast('התראה מהבקר: ' + l + '. בדקו את המכונה.', 'warn'); if (k === 'done') { progressUI(); toast('התוכנית נשלחה כולה.'); } updateBtns(); }
        });
        await grbl.open(+$('#mBaud').value);
        log('מחובר (' + $('#mBaud').value + ')');
      } else {
        rawPort = port; setStatus('<span class="badge">יציאה נבחרה</span>'); log('יציאה נבחרה. השליחה מתחילה בלחיצה על התחלה; הבקר צריך להיות במצב קליטה.');
      }
      updateBtns();
    } catch (e) { if (e.name !== 'NotFoundError') toast('החיבור נכשל: ' + e.message, 'warn'); }
  });
  $('#mDisconnect').addEventListener('click', async () => { if (grbl) { await grbl.close(); grbl = null; } abort?.abort(); rawPort = null; setStatus('<span class="badge">לא מחובר</span>'); updateBtns(); });
  dlg.querySelectorAll('[data-jog]').forEach((b) => b.addEventListener('click', () => {
    if (!grbl) return toast('קודם מתחברים.', 'warn');
    const [, ax, sg] = b.dataset.jog.match(/([XYZ])(-?1)/);
    const d = (+sg) * +$('#mStep').value;
    grbl.command(`$J=G91 G21 ${ax}${d} F${$('#mJogF').value}`).catch(() => {});
  }));
  dlg.querySelectorAll('[data-cmd]').forEach((b) => b.addEventListener('click', async () => {
    if (!grbl) return toast('קודם מתחברים.', 'warn');
    for (const c of b.dataset.cmd.split('|')) { log('→ ' + c); await grbl.command(c); }
  }));
  $('#mSend').addEventListener('click', async () => { const c = $('#mCmd').value.trim(); if (!c || !grbl) return; log('→ ' + c); await grbl.command(c); $('#mCmd').value = ''; });
  const progressUI = (p) => {
    const v = p ?? grbl?.progress() ?? 0;
    $('#mProg').style.width = (v * 100).toFixed(1) + '%';
    const el = t0 ? (Date.now() - t0) / 60000 : 0;
    $('#mProgTxt').textContent = `${(v * 100).toFixed(1)}%` + (grbl ? ` · ${grbl.acked.toLocaleString('he-IL')} / ${grbl.total.toLocaleString('he-IL')} שורות` : '') + (el ? ` · ${el.toFixed(1)} דק׳` : '');
  };
  $('#mStart').addEventListener('click', async () => {
    if (simOk === false && !confirm('בסימולציה נמצאו בעיות. להתחיל בכל זאת?')) return;
    t0 = Date.now();
    if (grbl) { grbl.start(code); log('התחלה: ' + grbl.total + ' שורות'); updateBtns(); return; }
    if (rawPort) {
      abort = new AbortController();
      try {
        await sendRaw(rawPort, code, { baud: +$('#mBaud').value, dataBits: +$('#mBits').value, parity: $('#mPar').value, stopBits: +$('#mStop').value, abort: abort.signal }, (p) => progressUI(p));
        log('הקובץ נשלח.'); toast('הקובץ נשלח לבקר.');
      } catch (e) { toast('השליחה נכשלה: ' + e.message, 'warn'); }
      updateBtns();
    }
  });
  $('#mPause').addEventListener('click', () => { grbl?.pause(); log('השהיה'); updateBtns(); });
  $('#mResume').addEventListener('click', () => { grbl?.resume(); log('המשך'); updateBtns(); });
  $('#mStopBtn').addEventListener('click', async () => { if (grbl) await grbl.stop(); abort?.abort(); log('עצירה'); updateBtns(); });
  $('#mClose').addEventListener('click', async () => {
    if (grbl?.running && !confirm('התוכנית עדיין נשלחת. סגירה תעצור אותה. לסגור?')) return;
    if (grbl) { if (grbl.running) await grbl.stop(); await grbl.close(); grbl = null; }
    abort?.abort(); rawPort = null; dlg.close();
  });
  dlg.oncancel = (e) => { if (grbl?.running) e.preventDefault(); };
  $('#mPause').hidden = $('#mResume').hidden = !isGrbl;
  updateBtns();
  dlg.showModal();
}
const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
