/* The printer, the print log and the event summary.
   A web page can't see which printers are connected or read their ink: the computer's print window chooses the printer.
   So the owner describes the printer once (model, type, how many prints a roll / cartridge gives), and every print sent
   from here is counted: sheets out, photos by size, estimated ink and paper left. A fixed line at the bottom left
   always shows the sheets sent, the sheets still waiting to print and the estimates. */
(function () {
  'use strict';
  var FS = window.FS, $ = FS.$, $$ = FS.$$, S = FS.state;
  var KP = 'frame-studio-printer', KL = 'frame-studio-printlog';
  function load(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full or blocked */ } }

  var TYPES = { dye: 'סובלימציה (דיו ונייר בגליל)', inkjet: 'הזרקת דיו', laser: 'לייזר' };
  /* common event printers and what one roll / ink set gives, in prints of the usual size */
  var MODELS = [
    ['DNP DS620', 'dye', 400], ['DNP DS-RX1HS', 'dye', 700], ['DNP QW410', 'dye', 300], ['Mitsubishi CP-D70DW', 'dye', 400], ['Mitsubishi CP-D80DW', 'dye', 400], ['Mitsubishi CP-D90DW', 'dye', 400], ['Mitsubishi CP-M1', 'dye', 400],
    ['Citizen CX-02', 'dye', 400], ['HiTi P525L', 'dye', 500], ['Canon SELPHY CP1500', 'dye', 54], ['Epson EcoTank L8050', 'inkjet', 2100],
    ['Epson SureColor P700', 'inkjet', 120], ['Canon PIXMA G650', 'inkjet', 3700], ['HP Smart Tank', 'inkjet', 3000], ['מדפסת לייזר צבעונית', 'laser', 1500]
  ];
  var pr = load(KP, null);
  var log = load(KL, null);
  if (!log || !Array.isArray(log.jobs)) log = { start: Date.now(), name: '', jobs: [] };

  function inkLeft() { if (!pr || !(pr.inkCap > 0)) return null; return Math.max(0, Math.floor(100 - (pr.inkUsed || 0) / pr.inkCap * 100)); }
  function sheetsTxt(n) { return n === 1 ? 'דף אחד' : n + ' דפים'; }
  function paperLeft() { if (!pr || !(pr.paperCap > 0)) return null; return Math.max(0, pr.paperCap - (pr.paperUsed || 0)); }
  function printerName() { var d = chosen(); return d ? d.name : pr && pr.name ? pr.name : 'לא נבחרה מדפסת'; }
  function sizeName(mm) {
    var z = FS.mySizes().filter(function (s) { return Math.abs(s.w - mm[0]) < 0.6 && Math.abs(s.h - mm[1]) < 0.6; })[0];
    return z ? FS.sizeLabel(z) : (mm[0] / 10).toFixed(1).replace(/\.0$/, '') + '×' + (mm[1] / 10).toFixed(1).replace(/\.0$/, '') + ' ס״מ';
  }
  function totals() {
    var t = { jobs: log.jobs.length, sheets: 0, items: 0, photos: {}, sizes: {}, papers: {} };
    log.jobs.forEach(function (j) {
      t.sheets += j.sheets; t.items += j.items; t.papers[j.paper] = (t.papers[j.paper] || 0) + j.sheets;
      Object.keys(j.sizes).forEach(function (k) { t.sizes[k] = (t.sizes[k] || 0) + j.sizes[k]; });
      (j.ids || []).forEach(function (id) { t.photos[id] = 1; });
    });
    t.unique = Object.keys(t.photos).length; return t;
  }

  /* every print sent from the studio */
  FS.on('print-job', function (plan) {
    var sizes = {}, ids = {};
    plan.pages.forEach(function (pg) { pg.forEach(function (it) { var k = sizeName(FS.mmOf(it.p.doc)); sizes[k] = (sizes[k] || 0) + 1; ids[it.p.id] = 1; it.p.printed = (it.p.printed || 0) + 1; }); });
    var sheets = plan.pages.length, area = plan.paper[2] * plan.paper[3] / (102 * 152);
    log.jobs.push({ t: Date.now(), sheets: sheets, items: plan.total, sizes: sizes, ids: Object.keys(ids), paper: plan.paper[1], printer: printerName() });
    save(KL, log);
    if (pr) { pr.inkUsed = (pr.inkUsed || 0) + sheets * (pr.type === 'dye' ? Math.max(1, Math.round(area)) : area); pr.paperUsed = (pr.paperUsed || 0) + sheets; save(KP, pr); }
    var ink = inkLeft(), pap = paperLeft();
    setTimeout(function () {
      FS.toast('🖨️ נשלחו ' + sheetsTxt(sheets) + ' (' + (plan.total === 1 ? 'תמונה אחת' : plan.total + ' תמונות') + ') ל־' + printerName() + (ink != null ? ' · דיו משוער ' + ink + '%' : '') + (pap != null ? ' · נייר: עוד ' + pap : ''), 6000);
      if (ink != null && ink <= 10) setTimeout(function () { FS.toast('⚠️ הדיו כמעט נגמר (' + ink + '%). כדאי להכין גליל / מחסנית חדשים.', 6000); }, 6200);
    }, 900);
    refresh();
  });

  /* the sheets still to print: the photos never printed, laid out with the print panel's settings */
  function pending() {
    var list = S.photos.filter(function (p) { return !p.printed; }); if (!list.length) return { sheets: 0, items: 0 };
    var job = { list: list, paper: $('#paper').value, layout: $('#layout').value, margin: Number($('#margin').value), copies: FS.clamp(Number($('#copies').value) || 1, 1, 50) };
    try { var pl = FS.planPrint(job); return { sheets: pl.pages.length, items: pl.total }; } catch (e) { return { sheets: 0, items: 0 }; }
  }

  /* the line at the bottom left */
  var bar = document.createElement('button'); bar.className = 'pl-bar'; bar.id = 'pl-bar'; bar.type = 'button'; bar.title = 'סיכום ההדפסות באירוע';
  document.body.appendChild(bar);
  bar.addEventListener('click', function () { FS.printSummary(); });
  var rt = 0;
  function refresh() { clearTimeout(rt); rt = setTimeout(draw, 120); }
  function draw() {
    var t = totals(), q = pending(), ink = inkLeft(), pap = paperLeft();
    bar.classList.toggle('warn', ink != null && ink <= 15);
    var d = chosen();
    bar.innerHTML = '<b>🖨️ ' + FS.esc(printerName()) + '</b>' + (d ? stateChip(d) + (d.jobs ? '<span>בתור במדפסת <b>' + d.jobs + '</b></span>' : '') : '') +
      '<span>נשלחו <b>' + t.sheets + '</b> דפים</span>' +
      '<span>ממתינים <b>' + q.sheets + '</b> דפים' + (q.items ? ' (' + q.items + ')' : '') + '</span>' +
      (ink != null ? '<span class="pl-ink" style="--v:' + ink + '%">דיו <b>~' + ink + '%</b></span>' : '') +
      (pap != null ? '<span>נייר <b>' + pap + '</b></span>' : '');
  }
  ['doc', 'history', 'photos-added', 'sizes'].forEach(function (e) { FS.on(e, refresh); });
  ['#paper', '#layout', '#margin', '#copies'].forEach(function (s) { var el = $(s); if (el) el.addEventListener('change', refresh); });
  setInterval(refresh, 4000);

  /* the printer profile */
  /* what the printer itself reports (the desktop program reads it from Windows and the driver): its state now, the kit
     learnt, and the driver's ribbon / media details when it publishes them */
  function reported() {
    var d = chosen(); if (!d || !window.FSDesktop || !FSDesktop.print || !FSDesktop.print.status) return '';
    var md = d.media || {}, props = (md.props || []).filter(function (x) { return x.v && !/^(0|false|none)$/i.test(x.v); });
    var st = d.error ? '⚠️ ' + (ERR[d.error] || d.error) : d.state === 'offline' ? '⚠️ לא מחוברת' : d.state === 'printing' ? '🖨️ מדפיסה' : '✔ מוכנה, יש נייר ודיו';
    return '<div class="pp-rep"><b>מה המדפסת מדווחת עכשיו</b><ul><li>מצב: ' + st + '</li>' +
      (pr && pr.learned ? '<li>📏 ערכה (נלמד): כ־' + pr.paperCap + ' דפים' + (pr.kitAt ? ' · הוחלפה ' + new Date(pr.kitAt).toLocaleDateString((window.FS && FS.locale || 'he-IL')) : '') + '</li>' : '<li>📏 גודל הערכה ייִלמד לבד בפעם הראשונה שהנייר ייגמר.</li>') +
      props.slice(0, 8).map(function (x) { return '<li><span dir="ltr">' + FS.esc(x.k.replace(/^Config:/, '')) + '</span>: <b dir="ltr">' + FS.esc(x.v) + '</b></li>'; }).join('') +
      ((md.papers || []).length ? '<li>גדלי נייר בדרייבר: <span dir="ltr">' + md.papers.slice(0, 8).map(FS.esc).join(' · ') + '</span></li>' : '') + '</ul>' +
      (props.length ? '' : '<p class="hint">הדרייבר של המדפסת הזאת לא מוסר את כמות הדיו והנייר. המצב (אין נייר, אין דיו, מכסה פתוח, תקיעה) כן מדווח, והספירה כאן מחושבת מההדפסות.</p>') + '</div>';
  }
  FS.printerSetup = function (after) {
    var p = pr || { name: '', type: 'dye', inkCap: 400, paperCap: 400, inkUsed: 0, paperUsed: 0 };
    var body = FS.dialog('🖨️ המדפסת שלי',
      '<p class="hint">רוב המדפסות לא מוסרות למחשב את מפלס הדיו. לכן כל הדפסה מהסטודיו נספרת, ומזה מחושבת הערכה כמה דיו ונייר נשארו (Windows כן מדווח כשהדיו נמוך או שאין נייר, וזה מוצג ליד המדפסת). מגדירים כאן כמה הדפסות יש בגליל / במחסנית.</p>' +
      '<div class="field"><label>דגם המדפסת</label><input id="pp-name" list="pp-models" maxlength="60" placeholder="למשל DNP DS620" value="' + FS.esc(p.name) + '"><datalist id="pp-models">' + MODELS.map(function (m) { return '<option value="' + FS.esc(m[0]) + '">'; }).join('') + '</datalist></div>' +
      '<div class="field"><label>סוג</label><select id="pp-type">' + Object.keys(TYPES).map(function (k) { return '<option value="' + k + '">' + TYPES[k] + '</option>'; }).join('') + '</select></div>' +
      '<div class="row2"><div class="field"><label>הדפסות לגליל / מחסנית דיו</label><input type="number" id="pp-ink" min="1" max="100000" value="' + (p.inkCap || '') + '"></div><div class="field"><label>דפים בגליל / במגש</label><input type="number" id="pp-paper" min="0" max="100000" value="' + (p.paperCap || '') + '"></div></div>' +
      '<div class="stats"><div><b>' + (inkLeft() != null ? inkLeft() + '%' : '—') + '</b><small>דיו משוער</small></div><div><b>' + (paperLeft() != null ? paperLeft() : '—') + '</b><small>דפים נשארו</small></div><div><b>' + Math.round(p.paperUsed || 0) + '</b><small>מאז ההחלפה</small></div><div><b>' + totals().sheets + '</b><small>באירוע</small></div></div>' +
      '<div class="row2"><button class="btn" id="pp-new-ink">🔄 החלפתי דיו / גליל</button><button class="btn" id="pp-new-paper">📄 מילאתי נייר</button></div>' +
      reported() +
      '<button class="btn wide" id="pp-test">🧪 דף בדיקה למדפסת</button>' +
      '<button class="btn primary wide" id="pp-save">💾 שמירה</button>');
    $('#pp-type', body).value = p.type || 'dye';
    $('#pp-name', body).addEventListener('change', function () { var m = MODELS.filter(function (x) { return x[0] === this.value; }, this)[0]; if (m) { $('#pp-type', body).value = m[1]; $('#pp-ink', body).value = m[2]; if (m[1] === 'dye') $('#pp-paper', body).value = m[2]; } });
    function read() { p.name = $('#pp-name', body).value.trim().slice(0, 60); p.type = $('#pp-type', body).value; p.inkCap = Math.max(1, Number($('#pp-ink', body).value) || 0); p.paperCap = Math.max(0, Number($('#pp-paper', body).value) || 0); }
    $('#pp-new-ink', body).addEventListener('click', function () { read(); p.inkUsed = 0; if (p.type === 'dye') p.paperUsed = 0; pr = p; save(KP, pr); refresh(); FS.toast('🔄 הדיו אופס ל־100%'); FS.printerSetup(after); });
    $('#pp-new-paper', body).addEventListener('click', function () { read(); p.paperUsed = 0; pr = p; save(KP, pr); refresh(); FS.toast('📄 הנייר אופס'); FS.printerSetup(after); });
    $('#pp-test', body).addEventListener('click', function () { read(); pr = p; save(KP, pr); FS.closeDialog(); testPage(); });
    $('#pp-save', body).addEventListener('click', function () { read(); if (!p.name) return FS.toast('כותבים את דגם המדפסת'); pr = p; save(KP, pr); FS.closeDialog(); refresh(); FS.toast('✔ ' + p.name + ' נשמרה'); if (after) after(); });
  };
  /* colour bars, greys and a ruler, to see that the printer is connected and prints true */
  function testPage() {
    var root = $('#print-root'), bars = ['#00ffff', '#ff00ff', '#ffff00', '#000000', '#ff0000', '#00ff00', '#0000ff'].map(function (c) { return '<i style="background:' + c + '"></i>'; }).join('');
    var greys = []; for (var i = 0; i <= 10; i++) greys.push('<i style="background:hsl(0,0%,' + (i * 10) + '%)"></i>');
    root.innerHTML = '<div class="pp pl-test" style="width:102mm;height:152mm"><h1>דף בדיקה</h1><p>' + FS.esc(printerName()) + ' · ' + new Date().toLocaleString((window.FS && FS.locale || 'he-IL')) + '</p><div class="pl-bars">' + bars + '</div><div class="pl-bars">' + greys.join('') + '</div><div class="pl-ruler"></div><p>הסרגל באורך 80 מ״מ בדיוק. אם הוא קצר או ארוך, בחלון ההדפסה בוחרים "גודל בפועל" (100%).</p></div>';
    var st = $('#page-size') || document.head.appendChild(Object.assign(document.createElement('style'), { id: 'page-size' }));
    st.textContent = '@page { size: 102mm 152mm; margin: 0; }';
    document.body.classList.add('printing'); setTimeout(function () { window.print(); }, 60);
  }

  /* the event summary: photos printed, by size, and sheets out */
  FS.printSummary = function () {
    var t = totals(), q = pending();
    var sizes = Object.keys(t.sizes).sort(function (a, b) { return t.sizes[b] - t.sizes[a]; });
    var papers = Object.keys(t.papers);
    var since = new Date(log.start).toLocaleString((window.FS && FS.locale || 'he-IL'), { dateStyle: 'short', timeStyle: 'short' });
    var body = FS.dialog('📊 סיכום האירוע',
      '<div class="field"><label>שם האירוע</label><input id="ps-name" maxlength="60" placeholder="למשל: החתונה של נועה ודניאל" value="' + FS.esc(log.name || '') + '"></div>' +
      '<p class="hint">מאז ' + since + ' · ' + FS.esc(printerName()) + '</p>' +
      '<div class="stats"><div><b>' + t.items + '</b><small>תמונות הודפסו</small></div><div><b>' + t.unique + '</b><small>תמונות שונות</small></div><div><b>' + t.sheets + '</b><small>דפים יצאו</small></div><div><b>' + q.sheets + '</b><small>דפים ממתינים</small></div></div>' +
      '<h3>לפי גודל</h3>' + (sizes.length ? '<table class="ps-t"><tr><th>גודל</th><th>תמונות</th></tr>' + sizes.map(function (k) { return '<tr><td>' + FS.esc(k) + '</td><td>' + t.sizes[k] + '</td></tr>'; }).join('') + '</table>' : '<p class="hint">עוד לא הודפס כלום באירוע הזה.</p>') +
      (papers.length ? '<h3>לפי נייר</h3><table class="ps-t"><tr><th>נייר</th><th>דפים</th></tr>' + papers.map(function (k) { return '<tr><td>' + FS.esc(k) + '</td><td>' + t.papers[k] + '</td></tr>'; }).join('') + '</table>' : '') +
      (log.jobs.length ? '<h3>ההדפסות (' + log.jobs.length + ')</h3><div class="ps-jobs">' + log.jobs.slice().reverse().slice(0, 60).map(function (j) { return '<div><span>' + new Date(j.t).toLocaleTimeString((window.FS && FS.locale || 'he-IL'), { hour: '2-digit', minute: '2-digit' }) + '</span><b>' + j.sheets + ' דפים</b><span>' + j.items + ' תמונות</span><small>' + FS.esc(Object.keys(j.sizes).map(function (k) { return k + ' ×' + j.sizes[k]; }).join(' · ')) + '</small></div>'; }).join('') + '</div>' : '') +
      '<div class="row2"><button class="btn" id="ps-printer">🖨️ המדפסת שלי</button><button class="btn" id="ps-csv">⬇ קובץ לאקסל</button></div>' +
      '<div class="row2"><button class="btn" id="ps-copy">📋 העתקת הסיכום</button><button class="btn danger" id="ps-reset">🆕 סיום ואירוע חדש</button></div>');
    $('#ps-name', body).addEventListener('change', function () { log.name = this.value.trim().slice(0, 60); save(KL, log); });
    function text() {
      return ['סיכום אירוע' + (log.name ? ': ' + log.name : ''), 'מאז ' + since, 'מדפסת: ' + printerName(), 'תמונות הודפסו: ' + t.items + ' (' + t.unique + ' שונות)', 'דפים יצאו: ' + t.sheets]
        .concat(sizes.map(function (k) { return k + ': ' + t.sizes[k]; })).join('\n');
    }
    $('#ps-printer', body).addEventListener('click', function () { FS.printerSetup(FS.printSummary); });
    $('#ps-copy', body).addEventListener('click', function () { (navigator.clipboard ? navigator.clipboard.writeText(text()) : Promise.reject()).then(function () { FS.toast('📋 הועתק'); }, function () { FS.toast('ההעתקה לא הצליחה'); }); });
    $('#ps-csv', body).addEventListener('click', function () {
      var rows = [['שעה', 'דפים', 'תמונות', 'נייר', 'מדפסת', 'גדלים']].concat(log.jobs.map(function (j) { return [new Date(j.t).toLocaleString((window.FS && FS.locale || 'he-IL')), j.sheets, j.items, j.paper, j.printer, Object.keys(j.sizes).map(function (k) { return k + ' ×' + j.sizes[k]; }).join(' | ')]; }));
      rows.push([]); rows.push(['סה״כ', t.sheets, t.items]); sizes.forEach(function (k) { rows.push([k, '', t.sizes[k]]); });
      var csv = '﻿' + rows.map(function (r) { return r.map(function (c) { return '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n');
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'סיכום-אירוע-' + new Date(log.start).toISOString().slice(0, 10) + '.csv'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    });
    $('#ps-reset', body).addEventListener('click', function () {
      if (!confirm('לסגור את האירוע ולהתחיל ספירה חדשה? (כדאי להוריד קודם את הקובץ לאקסל)')) return;
      var past = load(KL + '-past', []); past.unshift({ name: log.name, start: log.start, end: Date.now(), totals: { sheets: t.sheets, items: t.items, sizes: t.sizes } }); save(KL + '-past', past.slice(0, 50));
      log = { start: Date.now(), name: '', jobs: [] }; save(KL, log);
      S.photos.forEach(function (p) { delete p.printed; });
      FS.closeDialog(); refresh(); FS.toast('🆕 התחיל אירוע חדש');
    });
  };

  /* the print window shows the printer and its state, and asks for it the first time */
  var preview = FS.printPreview;
  FS.printPreview = function () {
    preview.apply(this, arguments);
    var side = $('.pv-side'); if (!side) return;
    var box = document.createElement('div'); box.className = 'pv-printer'; side.insertBefore(box, side.firstChild);
    function fill() {
      var ink = inkLeft(), pap = paperLeft(), q = pending(), d = chosen();
      box.innerHTML = '<label class="pv-pl">🖨️ מדפסת</label><select id="pv-printer-sel">' + printerOptions() + '</select>' +
        (d ? '<div class="pv-pst">' + stateChip(d) + (d.jobs ? '<span>בתור של המדפסת: ' + d.jobs + '</span>' : '') + '</div>' : '') +
        '<div class="pv-pst">' + (ink != null ? '<span class="pl-ink" style="--v:' + ink + '%">דיו ~' + ink + '%</span>' : '') + (pap != null ? '<span>נייר: ' + pap + ' דפים</span>' : '') + '<span>ממתינים: ' + q.sheets + ' דפים</span></div>' +
        '<p class="hint">' + (d ? 'ההדפסה יוצאת ישר למדפסת הזאת, בגודל האמיתי, בלי חלון נוסף.' : H.up ? 'חלון ההדפסה של המחשב ייפתח, ושם בוחרים מדפסת ו"גודל בפועל".' : 'כדי לראות כאן את המדפסות שמוגדרות במחשב ולהדפיס ישר אליהן מפעילים את "מנהל המדפסות" (בלשונית שמירה והדפסה).') + '</p>' +
        '<button class="btn small" id="pv-printer-set">⚙️ דיו ונייר</button>';
      $('#pv-printer-sel', box).addEventListener('change', function () { choose(this.value); fill(); });
      $('#pv-printer-set', box).addEventListener('click', function () { FS.printerSetup(function () { FS.printPreview(); }); });
    }
    fill(); box._fill = fill;
  };

  /* ---------- the printers installed on this computer, through the local helper ---------- */
  /* frame-studio/helper: a small program (PowerShell on Windows, Python on Mac) that answers on localhost only */
  var HELPER = 'http://localhost:17777', KSEL = 'frame-studio-printer-sel', KPS = 'frame-studio-printers';
  var H = { up: false, printers: [], checked: false };
  var sel = (function () { try { return localStorage.getItem(KSEL) || ''; } catch (e) { return ''; } })();
  var STATE = { ready: ['מוכנה', 'ok'], printing: ['מדפיסה…', 'busy'], offline: ['לא מחוברת', 'bad'], unknown: ['מצב לא ידוע', ''] };
  var ERR = { 'low-paper': 'הנייר עומד להיגמר', 'no-paper': 'אין נייר', 'low-ink': 'דיו נמוך', 'no-ink': 'הדיו נגמר', 'door-open': 'מכסה פתוח', jam: 'תקיעת נייר', offline: 'לא מחוברת', service: 'דרוש טיפול', 'output-full': 'מגש היציאה מלא', 'paper-problem': 'גודל הנייר לא מתאים לגליל', error: 'תקלה במדפסת' };
  function chosen() { if (!H.up || !sel) return null; return H.printers.filter(function (x) { return x.name === sel; })[0] || null; }
  function stateChip(d) { var st = STATE[d.state] || STATE.unknown, e = d.error && ERR[d.error]; return '<span class="pc-st ' + (e ? 'bad' : st[1]) + '">' + (e ? '⚠️ ' + e : st[0]) + '</span>'; }
  function guessType(drv) { drv = String(drv || '').toLowerCase(); return /dnp|ds620|ds-rx|ds80|qw410|mitsubishi|cp-d|citizen|cx-0|hiti|selphy|sinfonia|kodak 6|dye/.test(drv) ? 'dye' : /laser|laserjet|mfc|brother|xerox|ricoh|kyocera/.test(drv) ? 'laser' : 'inkjet'; }
  function printerOptions() {
    var o = (H.up ? H.printers : []).map(function (x) { return '<option value="' + FS.esc(x.name) + '"' + (x.name === sel ? ' selected' : '') + '>' + FS.esc(x.name) + (x.default ? ' ★' : '') + '</option>'; }).join('');
    return o + '<option value=""' + (chosen() ? '' : ' selected') + '>חלון ההדפסה של המחשב</option>';
  }
  /* each computer printer keeps its own ink / paper counters */
  function choose(name) {
    var all = load(KPS, {}); if (pr && pr.name) { all[pr.name] = pr; }
    sel = name || ''; try { localStorage.setItem(KSEL, sel); } catch (e) { /* ignore */ }
    var d = chosen();
    if (d) {
      var m = MODELS.filter(function (x) { return d.driver && d.driver.toLowerCase().indexOf(x[0].toLowerCase().split(' ').pop()) >= 0; })[0];
      pr = all[d.name] || { name: d.name, type: m ? m[1] : guessType(d.driver), inkCap: m ? m[2] : 400, paperCap: m && m[1] === 'dye' ? m[2] : 0, inkUsed: 0, paperUsed: 0 };
      save(KP, pr);
    }
    save(KPS, all); refresh(); drawCard();
  }
  function get(path, ms) {
    var ac = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (ac) ac.abort(); }, ms || 1500);
    return fetch(HELPER + path, { signal: ac ? ac.signal : undefined, cache: 'no-store' }).then(function (r) { clearTimeout(t); return r.json(); });
  }
  var pt = 0;
  function poll() {
    clearTimeout(pt);
    /* the desktop program sees the computer's printers itself: no helper needed */
    var desk = window.FSDesktop && FSDesktop.print ? FSDesktop.print.printers().then(function (l) {
      var list = l.map(function (x) { var was = H.printers.filter(function (y) { return y.name === x.name; })[0] || {}; return { name: x.name, default: x.default, state: was.state || 'ready', error: was.error || '', media: was.media || null, driver: was.driver || x.label }; });
      /* the real state, from Windows and the driver (program v128+): the chosen printer and the photo printers, every 10 seconds */
      if (!FSDesktop.print.status || Date.now() - (H.stAt || 0) < 9000) return { ok: true, printers: list };
      H.stAt = Date.now();
      var names = list.filter(function (x) { return x.name === sel || guessType(x.name + ' ' + x.driver) === 'dye'; }).map(function (x) { return x.name; }).slice(0, 4);
      if (!names.length) return { ok: true, printers: list };
      return FSDesktop.print.status(names).then(function (r) {
        var m = (r && r.printers) || {};
        list.forEach(function (x) { var y = m[x.name]; if (!y) return; x.state = y.state || 'ready'; x.error = y.error || ''; x.driver = y.driver || x.driver; x.media = { papers: y.papers || [], props: y.props || [], port: y.port || '' }; });
        return { ok: true, printers: list };
      }, function () { return { ok: true, printers: list }; });
    }) : null;
    return (desk || get('/printers')).then(function (j) {
      var was = JSON.stringify([H.up, H.printers]), before = chosen(); H.up = !!(j && j.ok); H.printers = (j && j.printers) || [];
      var now = chosen(); if (now && now.error && (!before || before.error !== now.error)) FS.toast('⚠️ ' + now.name + ': ' + (ERR[now.error] || now.error), 8000);
      if (now && before && before.name === now.name) kitWatch(before, now);
      plugged();
      if (H.up && !sel) { var photo = H.printers.filter(function (x) { return guessType(x.name + ' ' + x.driver) === 'dye'; })[0], def = photo || H.printers.filter(function (x) { return x.default; })[0]; if (def && !load(KSEL + '-asked', 0)) { save(KSEL + '-asked', 1); choose(def.name); if (photo) FS.toast('🖨️ נבחרה מדפסת התמונות ' + photo.name + '. ההדפסה יוצאת אליה ישר.', 6000); } }
      if (was !== JSON.stringify([H.up, H.printers])) { refresh(); drawCard(); }
    }, function () { if (H.up || !H.checked) { H.up = false; refresh(); drawCard(); } }).then(function () { H.checked = true; pt = setTimeout(poll, H.up ? 5000 : 15000); });
  }
  /* a printer plugged in (a new one in Windows' list, or one coming back from offline): a photo printer, or any printer when
     none works now, becomes the one printed to, at once */
  function plugged() {
    if (!H.up) return;
    var names = H.printers.map(function (x) { return x.name; }), known = load('fs-prn-known', null);
    var cur = chosen(), curBad = !cur || cur.state === 'offline';
    if (known) {
      var fresh = H.printers.filter(function (x) { return known.indexOf(x.name) < 0; });
      var back = H.printers.filter(function (x) { return H.seen && H.seen[x.name] === 'offline' && x.state !== 'offline'; });
      var pick = fresh.concat(back).sort(function (a, b) { return (guessType(b.name + ' ' + b.driver) === 'dye') - (guessType(a.name + ' ' + a.driver) === 'dye'); })[0];
      if (pick && pick.name !== sel && (guessType(pick.name + ' ' + pick.driver) === 'dye' || curBad)) { choose(pick.name); FS.toast('🖨️ ' + (fresh.indexOf(pick) >= 0 ? 'חוברה מדפסת חדשה' : 'המדפסת חזרה') + ': ' + pick.name + '. נבחרה, וההדפסה יוצאת אליה ישר.', 7000); }
      else if (pick && pick.name === sel) FS.toast('🖨️ ' + pick.name + ' מחוברת ומוכנה.', 4000);
    }
    save('fs-prn-known', names.concat((known || []).filter(function (n) { return names.indexOf(n) < 0; })).slice(0, 40));
    H.seen = {}; H.printers.forEach(function (x) { H.seen[x.name] = x.state; });
  }
  /* the ink and paper kit of a photo printer: when it runs out, the prints counted since the last change are its size (learnt
     once and kept); when it is ready again after running out, a new kit went in and the counters start again */
  function kitWatch(was, now) {
    if (!pr || pr.name !== now.name) return;
    var out = /^(no-paper|no-ink)$/.test(now.error || ''), wasOut = /^(no-paper|no-ink)$/.test(was.error || '');
    if (out && !wasOut && pr.type === 'dye' && (pr.paperUsed || 0) >= 30) {
      var n = pr.paperUsed; if (!pr.learned || Math.abs(n - pr.paperCap) > 10) { pr.paperCap = n; pr.inkCap = n; pr.learned = Date.now(); save(KP, pr); FS.toast('📏 למדתי: ערכה במדפסת ' + now.name + ' מספיקה לכ־' + n + ' דפים. מעכשיו "כמה נשאר" מדויק יותר.', 9000); }
    }
    if (wasOut && !out && now.state !== 'offline') { pr.inkUsed = 0; pr.paperUsed = 0; pr.kitAt = Date.now(); save(KP, pr); refresh(); FS.toast('🎞️ זוהתה החלפת ערכה ב־' + now.name + ': הדיו והנייר מתחילים מחדש (' + (pr.paperCap || '?') + ' דפים).', 8000); }
  }
  /* what the driver says about the ribbon and the paper (photo printers publish some of it), for the printer card */
  FS.printerMedia = function () { var d = chosen(); return d && d.media || null; };
  FS.printers = function () { return { up: H.up, list: H.printers.slice(), chosen: chosen() }; };
  FS.choosePrinter = function (name) { choose(name); };

  /* print straight to the chosen printer: one 300dpi JPEG per sheet */
  FS.directPrint = function (plan) {
    var d = chosen(), n = plan.pages.length, i = 0;
    if (window.FSDesktop && FSDesktop.print) return FS.doPrint(plan, true);   /* the desktop program prints the laid-out sheets itself */
    function b64(t) { return btoa(unescape(encodeURIComponent(t))); }
    function next() {
      if (i >= n) return Promise.resolve();
      FS.busy('🖨️ שולח ל־' + d.name + ' · דף ' + (i + 1) + ' מתוך ' + n);
      var c = FS.pageCanvas(plan, plan.pages[i], plan.dpi);
      return new Promise(function (res) { c.toBlob(res, 'image/jpeg', 0.95); }).then(function (blob) {
        var q = '?p64=' + encodeURIComponent(b64(d.name)) + '&t64=' + encodeURIComponent(b64('Frame Studio ' + (i + 1) + '/' + n)) + '&w=' + plan.paper[2] + '&h=' + plan.paper[3] + '&copies=1';
        return fetch(HELPER + '/print' + q, { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: blob });
      }).then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) throw new Error(j.error || 'print failed'); i++; return next(); });
    }
    return next().then(function () {
      FS.busy(); var done = { paper: plan.paper, pages: plan.pages, total: plan.total, marks: plan.marks };
      FS.emit('printed', plan.total); FS.emit('print-job', done); setTimeout(poll, 800);
    }, function (e) {
      FS.busy();
      if (i) { var part = { paper: plan.paper, pages: plan.pages.slice(0, i), total: plan.pages.slice(0, i).reduce(function (a, pg) { return a + pg.length; }, 0), marks: plan.marks }; FS.emit('printed', part.total); FS.emit('print-job', part); }
      FS.toast('⚠️ ההדפסה ל־' + d.name + ' נעצרה' + (i ? ' אחרי ' + sheetsTxt(i) : '') + ': ' + String(e && e.message || e).slice(0, 120) + '. אפשר לבחור "חלון ההדפסה של המחשב".', 9000);
      poll();
    });
  };
  FS.directPrint.on = function () { return !!chosen(); };

  /* the card in "שמירה והדפסה": every printer on the computer, its state, and which one prints */
  var card = document.createElement('div'); card.className = 'card pc'; card.id = 'pc-card';
  var anchor = $('#paper') && $('#paper').closest('.field'); if (anchor) anchor.parentNode.insertBefore(card, anchor);
  function drawCard() {
    if (!card.isConnected) return;
    if (!H.up) {
      card.innerHTML = '<h3>🖨️ המדפסות במחשב</h3><p class="hint">' + (H.checked ? 'דפדפן לא יכול לראות לבד את המדפסות שמוגדרות במחשב. מפעילים את <b>מנהל המדפסות</b> (תוכנה קטנה שרצה במחשב), והמדפסות יופיעו כאן עם המצב שלהן, ותוכלו להדפיס ישר למדפסת שבחרתם.' : 'מחפש את המדפסות במחשב…') + '</p>' +
        (H.checked ? '<div class="row2"><a class="btn primary" href="helper/frame-print-windows.zip" download>⬇ ל־Windows</a><a class="btn" href="helper/frame-print-mac.zip" download>⬇ ל־Mac</a></div><ol class="pc-how"><li>מחלצים את הקובץ ולוחצים פעמיים על <b>start-frame-print.bat</b> (ב־Mac: frame-print-mac.command).</li><li>משאירים את החלון השחור פתוח.</li><li>אם הדפדפן שואל על גישה לרשת המקומית, מאשרים.</li></ol><button class="btn wide" id="pc-retry">🔄 הפעלתי, לחפש שוב</button>' : '');
      var rb = $('#pc-retry', card); if (rb) rb.addEventListener('click', function () { this.textContent = 'מחפש…'; poll(); });
      return;
    }
    card.innerHTML = '<h3>🖨️ המדפסות במחשב <small>(' + H.printers.length + ')</small></h3><div class="pc-list">' + H.printers.map(function (x) {
      return '<label class="pc-row' + (x.name === sel ? ' on' : '') + '"><input type="radio" name="pc" value="' + FS.esc(x.name) + '"' + (x.name === sel ? ' checked' : '') + '><span class="pc-n"><b>' + FS.esc(x.name) + (x.default ? ' <i title="ברירת המחדל של המחשב">★</i>' : '') + '</b><small>' + FS.esc(x.driver || '') + (x.network ? ' · רשת' : '') + '</small></span>' + stateChip(x) + (x.jobs ? '<span class="pc-q" title="עבודות בתור של המדפסת">' + x.jobs + ' בתור</span>' : '') + '</label>';
    }).join('') + '<label class="pc-row' + (chosen() ? '' : ' on') + '"><input type="radio" name="pc" value=""' + (chosen() ? '' : ' checked') + '><span class="pc-n"><b>חלון ההדפסה של המחשב</b><small>בוחרים מדפסת בכל הדפסה</small></span></label></div>' +
      '<div class="row2"><button class="btn small" id="pc-refresh">🔄 רענון</button><button class="btn small" id="pc-ink">⚙️ דיו ונייר</button></div>';
    $$('input[name=pc]', card).forEach(function (r) { r.addEventListener('change', function () { choose(this.value); var d = chosen(); FS.toast(d ? '🖨️ ההדפסות יוצאות ל־' + d.name : 'ההדפסה תפתח את חלון ההדפסה של המחשב'); }); });
    $('#pc-refresh', card).addEventListener('click', function () { poll(); });
    $('#pc-ink', card).addEventListener('click', function () { FS.printerSetup(); });
  }
  drawCard(); poll();


  draw();
})();
