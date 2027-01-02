/* חרט — ממשק CNC: הגדרת מכונה, חומר גלם וכלים, חישוב מסלול, תצוגה, סימולציה, G-code, דף הכנה ושליחה למכונה. */
import * as THREE from 'three';
import * as C from './cam.js';
import { openMachine } from './serial.js';

const LS_TOOLS = 'harat-tools', LS_CAM = 'harat-cam';
const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const r2 = (v, d = 2) => +(+v).toFixed(d);
const OP_COLORS = { rough: 0x2563eb, finish: 0x16a34a, finish3d: 0x9333ea, drill: 0xf59e0b, helix: 0xf59e0b, cut: 0xea580c };

const DEFAULTS = {
  machine: 'mill', post: 'grbl', maxRpm: 0,
  margin: 3, top: 1, origin: 'tlf',
  rough: 2, finish: 2, finish3d: 0, ap: 0, ae: 0, allow: 0.3, finishAp: 0, safe: 5, ramp: 3,
  rpm: 0, feed: 0, plunge: 0, conventional: false, drill: true, coolant: false,
  tabs: 4, tabW: 6, tabH: 2, breakthrough: 0.3, step3d: 0,
  kerf: 0, cutFeed: 0, power: 0, pierce: 0, lead: 2, cutZ: 'mid',
  latheAxis: 'auto', stockD: 0, doc: 1.5, side: 'front', fRough: 0.2, fFinish: 0.1
};

export function initCNC(ctx) {
  const { scene, objs, selParts, visibleParts, toast, progress, download, Lab, renderer, camera } = ctx;
  let cfg = { ...DEFAULTS, ...load(LS_CAM, {}) };
  let tools = load(LS_TOOLS, null) || C.DEFAULT_TOOLS.map((t) => ({ ...t }));
  let plan = null, planTris = null, planMeta = null, sim = null;

  /* ---------- worker ---------- */
  let worker = null, seq = 0;
  const pending = new Map();
  function work(type, tris, opts) {
    if (!worker) {
      worker = new Worker(new URL('./cam-worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = (e) => { const p = pending.get(e.data.id); if (!p) return; pending.delete(e.data.id); e.data.error ? p.rej(new Error(e.data.error)) : p.res(e.data.res); };
      worker.onerror = (e) => { pending.forEach((p) => p.rej(new Error(e.message || 'שגיאה בחישוב'))); pending.clear(); worker = null; };
    }
    return new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); worker.postMessage({ id, type, tris: tris.slice(), opts }); });
  }

  /* ---------- תצוגה בתלת-ממד ---------- */
  const group = new THREE.Group(); group.name = 'cam'; scene.add(group);
  let pathObj = null, toolObj = null, simObj = null, playT = 0;
  const toWorld = (x, y, z) => new THREE.Vector3(x, z, -y);
  function clearView() {
    group.children.slice().forEach((o) => { group.remove(o); o.geometry?.dispose(); o.material?.dispose?.(); });
    pathObj = toolObj = simObj = null;
    ctx.anim.delete(playStep);
    ctx.setPartsOpacity?.(1);
  }

  /* ---------- איסוף החלק בצירי המכונה ---------- */
  function targets() { const s = selParts(); return (s.length ? s : visibleParts()).filter((p) => objs.get(p.id)); }
  function machineTris(parts) {
    const arr = [];
    parts.forEach((p) => Lab.worldTriangles(objs.get(p.id), (a, b, c) => { arr.push(a.x, -a.z, a.y, b.x, -b.z, b.y, c.x, -c.z, c.y); }));
    return new Float32Array(arr);
  }
  function latheTris(parts) {
    const box = new THREE.Box3();
    parts.forEach((p) => box.expandByObject(objs.get(p.id)));
    const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    let ax = cfg.latheAxis;
    if (ax === 'auto') ax = size.x >= size.y && size.x >= size.z ? 'x' : size.y >= size.z ? 'y' : 'z';
    const others = ['x', 'y', 'z'].filter((k) => k !== ax);
    const arr = [];
    parts.forEach((p) => Lab.worldTriangles(objs.get(p.id), (a, b, cc) => { for (const v of [a, b, cc]) arr.push(v[others[0]] - c[others[0]], v[others[1]] - c[others[1]], v[ax]); }));
    return { tris: new Float32Array(arr), ax, others, center: c };
  }

  /* ---------- כלים ---------- */
  const toolById = (id) => tools.find((t) => t.id === +id) || null;
  const toolOptions = (sel, filter, none) => (none ? `<option value="0">${none}</option>` : '') + tools.filter(filter).map((t) => `<option value="${t.id}" ${+sel === t.id ? 'selected' : ''}>T${t.id} · ${h(t.name)}</option>`).join('');

  /* ---------- לוח ההגדרות ---------- */
  const box = document.getElementById('cncPanel');
  function mkind() { return C.MACHINES[cfg.machine].kind; }
  function material() { const t = targets(); return t[0]?.material || 'steel'; }
  function render() {
    const k = mkind();
    const posts = Object.entries(C.POSTS).filter(([, p]) => p.for.includes(k));
    if (!posts.some(([id]) => id === cfg.post)) cfg.post = posts[0][0];
    const mat = material(), unm = C.UNMACHINABLE[mat];
    const T = toolById(cfg.rough) || tools.find((t) => t.type !== 'drill');
    const auto = T && k === 'mill' ? C.feeds(T, mat, cfg.machine, cfg.maxRpm || undefined) : null;
    const num = (key, label, val, tip, step = 'any', ph = '') => `<label class="field" data-tip="${h(tip)}"><span>${label}</span><input type="number" step="${step}" data-c="${key}" value="${val || val === 0 ? val : ''}" placeholder="${ph}"></label>`;
    const chk = (key, label, tip) => `<label class="chk" data-tip="${h(tip)}"><input type="checkbox" data-c="${key}" ${cfg[key] ? 'checked' : ''}> ${label}</label>`;
    const sel = (key, label, opts, tip) => `<label class="field" data-tip="${h(tip)}"><span>${label}</span><select data-c="${key}">${opts}</select></label>`;
    let html = `<div class="cnc-head"><p class="muted">החלקים שנבחרו (או כולם) מעובדים כפי שהם מונחים במודל: <b>מבט העל הוא מבט המכונה</b>. ציר Z של המכונה = כלפי מעלה במודל.</p></div>
      <h4>מכונה</h4>
      ${sel('machine', 'סוג המכונה', Object.entries(C.MACHINES).map(([id, m]) => `<option value="${id}" ${id === cfg.machine ? 'selected' : ''}>${h(m.label)}</option>`).join(''), 'סוג המכונה קובע את סוג העיבוד: כרסום בשכבות, חיתוך דו-ממדי או חריטה.')}
      ${sel('post', 'בקר (פורמט G-code)', posts.map(([id, p]) => `<option value="${id}" ${id === cfg.post ? 'selected' : ''}>${h(p.label)}</option>`).join(''), 'הבקר של המכונה. כל בקר מקבל G-code בניסוח קצת אחר (החלפת כלים, מחזורי קידוח, הערות).')}
      <p class="mat-line">חומר: <b>${h(Lab.mat(mat).name)}</b> <span class="muted">(לפי החלק; משנים בלוח המאפיינים)</span></p>
      ${unm ? `<p class="warn-box">${h(unm)}</p>` : ''}`;
    if (k === 'mill') {
      html += `<h4>חומר גלם ונקודת אפס</h4><div class="grid2">
        ${num('margin', 'תוספת בצדדים', cfg.margin, 'כמה מ״מ חומר גלם יש מכל צד של החלק (X ו-Y).')}
        ${num('top', 'תוספת למעלה', cfg.top, 'כמה מ״מ חומר יש מעל החלק. הכלי מיישר אותם בשכבה הראשונה.')}</div>
        ${sel('origin', 'נקודת אפס (G54)', [['tlf', 'פינה שמאלית קדמית, פני החומר'], ['tc', 'מרכז, פני החומר'], ['blf', 'פינה שמאלית קדמית, תחתית החומר']].map(([v, t]) => `<option value="${v}" ${cfg.origin === v ? 'selected' : ''}>${t}</option>`).join(''), 'איפה מאפסים את המכונה לפני העבודה. את אותה נקודה מאפסים במכונה (X0 Y0 Z0).')}
        <h4>כלים <button type="button" class="chip" data-cnc="tools" data-tip="עריכת ספריית הכלים: סוג, קוטר, מספר להבים ואורך חיתוך.">ספריית כלים</button></h4>
        ${sel('rough', 'כלי חספוס', toolOptions(cfg.rough, (t) => t.type !== 'drill'), 'הסכין שמורידה את רוב החומר. סכין גדולה מהירה יותר, סכין קטנה נכנסת לפינות צרות.')}
        ${sel('finish', 'כלי גימור קירות', toolOptions(cfg.finish, (t) => t.type !== 'drill', 'בלי גימור'), 'מעבר אחרון לאורך הקירות שמוריד את התוספת שנשארה בחספוס ומקבל מידה מדויקת.')}
        ${sel('finish3d', 'גימור תלת-ממדי', toolOptions(cfg.finish3d, (t) => t.type === 'ball', 'בלי'), 'למשטחים מעוגלים: סכין כדורית עוברת בקווים צפופים לאורך X. איטי, ומתאים לחלקים עם משטחים לא שטוחים.')}
        ${chk('drill', 'קידוח קדחים עגולים במקדח (G83)', 'קדחים עגולים אנכיים שמתאימים למקדח בספרייה ייקדחו במקדח. קדח גדול בלי מקדח מתאים יכורסם בתנועה סלילית.')}
        <h4>חיתוך ${auto ? `<button type="button" class="chip" data-cnc="auto" data-tip="מחשב מחדש מהירות סיבוב, הזנה ועומק לפי החומר והכלי.">ערכים אוטומטיים</button>` : ''}</h4><div class="grid2">
        ${num('rpm', 'סיבובים (RPM)', cfg.rpm, 'מהירות הציר. ריק = לפי החומר והכלי.', 1, auto?.rpm)}
        ${num('feed', 'הזנה (מ״מ/דקה)', cfg.feed, 'מהירות התנועה בזמן חיתוך. ריק = לפי החומר והכלי.', 1, auto?.feed)}
        ${num('plunge', 'הזנת ירידה', cfg.plunge, 'מהירות הירידה לתוך החומר.', 1, auto?.plunge)}
        ${num('ap', 'עומק לשכבה', cfg.ap, 'כמה מ״מ יורדים בכל שכבת חספוס.', 'any', auto?.ap)}
        ${num('ae', 'צעד צדדי', cfg.ae, 'המרחק בין מעברים צמודים. 30%–50% מקוטר הסכין.', 'any', auto?.ae)}
        ${num('allow', 'תוספת לגימור', cfg.allow, 'כמה מ״מ משאירים על הקירות בחספוס, להורדה במעבר הגימור.')}
        ${num('safe', 'גובה בטוח', cfg.safe, 'כמה מ״מ מעל החומר הכלי נע בתנועות מהירות.')}
        ${num('ramp', 'זווית כניסה (°)', cfg.ramp, 'בכניסה לחומר הסכין יורדת בשיפוע לאורך המסלול ולא נוחתת אנכית. 2°–5°.')}
        ${num('maxRpm', 'סיבובים מרביים', cfg.maxRpm, 'המהירות המרבית של הציר במכונה שלכם.', 1, C.MACHINES[cfg.machine].maxRpm)}
        ${cfg.finish3d ? num('step3d', 'צעד גימור 3D', cfg.step3d, 'מרחק בין קווי הגימור התלת-ממדי. קטן יותר = משטח חלק יותר ועבודה ארוכה יותר.', 'any', r2((toolById(cfg.finish3d)?.d || 6) * 0.1)) : ''}
        </div>
        ${chk('conventional', 'כרסום רגיל (Conventional) במקום טיפוס', 'כברירת מחדל הכרסום הוא בטיפוס (Climb), שמתאים למכונות CNC קשיחות. במכונה עם חופש בברגים בחרו כרסום רגיל.')}
        ${chk('coolant', 'קירור (M8)', 'מפעיל את נוזל הקירור בתחילת כל פעולה.')}`;
      if (cfg.machine === 'router') html += `<h4>חיתוך היקפי של לוח</h4><div class="grid2">
        ${num('tabs', 'מספר גשרים', cfg.tabs, 'גשרים קטנים שמחזיקים את החלק בלוח עד סוף החיתוך. 0 = בלי.', 1)}
        ${num('tabW', 'רוחב גשר', cfg.tabW, 'רוחב כל גשר במ״מ.')}
        ${num('tabH', 'גובה גשר', cfg.tabH, 'עובי הגשר מעל תחתית הלוח.')}
        ${num('breakthrough', 'מעבר מתחת ללוח', cfg.breakthrough, 'כמה מ״מ הכלי יורד מתחת לתחתית החלק כדי לחתוך עד הסוף. דרוש לוח הקרבה מתחת.')}</div>`;
    } else if (k === 'cut2d') {
      const tg = targets();
      const th = tg.length ? (() => { const t = machineTris(tg), b = C.bounds(t); return r2(b.z1 - b.z0, 2); })() : 3;
      const d = C.cutDefaults(cfg.machine, mat, th);
      html += `<p class="muted">עובי שזוהה: <b>${th} מ״מ</b>. החיתוך לפי קו המתאר של החלק באמצע העובי.</p>
        ${d.warn.map((w) => `<p class="warn-box">${h(w)}</p>`).join('')}
        <div class="grid2">
        ${num('cutFeed', 'הזנה (מ״מ/דקה)', cfg.cutFeed, 'מהירות החיתוך. ריק = ערך התחלה לפי החומר והעובי. לכייל לפי המכונה.', 1, d.feed)}
        ${num('kerf', 'רוחב חיתוך (Kerf)', cfg.kerf, 'רוחב החריץ שהקרן או הלפיד משאירים. המסלול מוזז בחצי ממנו כדי שהחלק ייצא במידה.', 'any', d.kerf)}
        ${cfg.machine === 'laser' ? num('power', 'עוצמה (S)', cfg.power, 'עוצמת הלייזר. ב-GRBL ברירת המחדל: 1000 = 100%.', 1, d.power) : ''}
        ${num('pierce', 'השהיית ניקוב (שניות)', cfg.pierce, 'זמן המתנה אחרי הדלקה, עד שהחור נפתח.', 'any', d.pierce)}
        ${num('lead', 'כניסה (מ״מ)', cfg.lead, 'הניקוב נעשה בצד הפסולת, במרחק הזה מקו החיתוך, כדי שלא יישאר סימן על החלק.')}
        </div>`;
    } else {
      html += `<h4>מחרטה</h4>
        ${sel('latheAxis', 'ציר החריטה', [['auto', 'אוטומטי (המידה הארוכה)'], ['x', 'X'], ['y', 'Y'], ['z', 'Z']].map(([v, t]) => `<option value="${v}" ${cfg.latheAxis === v ? 'selected' : ''}>${t}</option>`).join(''), 'הציר של החלק שסביבו הוא מסתובב במחרטה.')}
        ${sel('side', 'צד העיבוד', [['front', 'צד ראשון (קצה עליון של הציר)'], ['back', 'צד שני (אחרי היפוך)']].map(([v, t]) => `<option value="${v}" ${cfg.side === v ? 'selected' : ''}>${t}</option>`).join(''), 'הכלי מגיע מהקצה החופשי. קטרים קטנים שמאחורי כתף גדולה מעבדים בצד השני.')}
        <div class="grid2">
        ${num('stockD', 'קוטר חומר הגלם', cfg.stockD, 'קוטר המוט. ריק = קוטר החלק + 2 מ״מ.', 'any')}
        ${num('doc', 'עומק חספוס לצד', cfg.doc, 'כמה מ״מ ברדיוס בכל מעבר חספוס.')}
        ${num('fRough', 'הזנת חספוס (מ״מ/סיבוב)', cfg.fRough, 'הזנה לכל סיבוב בחספוס.')}
        ${num('fFinish', 'הזנת גימור (מ״מ/סיבוב)', cfg.fFinish, 'הזנה לכל סיבוב בגימור.')}
        ${num('maxRpm', 'סיבובים מרביים', cfg.maxRpm, 'המהירות המרבית של הציר במחרטה.', 1, C.MACHINES.lathe.maxRpm)}
        </div>`;
    }
    html += `<div class="cnc-run">
      <button type="button" class="btn primary wide" data-cnc="plan" data-tip="מחשב את מסלולי הכלי לפי ההגדרות ומציג אותם על המודל.">חישוב מסלול</button>
      <div class="cnc-row"><button type="button" class="btn small" data-cnc="sim" data-tip="סימולציה של הסרת החומר: מראה איפה נשאר חומר, ומתריעה על פגיעה בחלק או תנועה מהירה בתוך החומר." ${plan ? '' : 'disabled'}>סימולציה</button>
      <button type="button" class="btn small" data-cnc="code" data-tip="הצגת קובץ ה-G-code והורדה שלו." ${plan ? '' : 'disabled'}>G-code</button>
      <button type="button" class="btn small" data-cnc="sheet" data-tip="דף הכנה להדפסה למפעיל: חומר גלם, נקודת אפס, כלים, פעולות וזמנים." ${plan ? '' : 'disabled'}>דף הכנה</button></div>
      <button type="button" class="btn wide" data-cnc="send" data-tip="חיבור למכונה דרך USB או יציאה טורית, ושליחת התוכנית (GRBL), או שליחת קובץ (RS-232)." ${plan ? '' : 'disabled'}>שליחה למכונה</button>
      </div><div id="cncResult">${resultHTML()}</div>`;
    box.innerHTML = html;
  }
  function resultHTML() {
    if (!plan) return '<p class="muted">עדיין לא חושב מסלול.</p>';
    const ops = plan.ops.map((op, i) => `<tr><td>${i + 1}</td><td>${h(op.name)}</td><td>${h(op.tool.name || '')}</td><td>${op.rpm ? op.rpm : '—'}</td><td>${op.feed ? Math.round(op.feed * 100) / 100 : '—'}</td><td>${C.fmtTime(op.time)}</td></tr>`).join('');
    let s = `<h4>תוצאה</h4><div class="mini-mass"><span>זמן משוער: <b>${C.fmtTime(plan.time)}</b></span><span>אורך חיתוך ${(plan.feedLen / 1000).toFixed(2)} מ׳</span></div>
      <table class="cnc-ops"><thead><tr><th>#</th><th>פעולה</th><th>כלי</th><th>RPM</th><th>הזנה</th><th>זמן</th></tr></thead><tbody>${ops}</tbody></table>`;
    if (plan.warn.length) s += plan.warn.map((w) => `<p class="warn-box">${h(w)}</p>`).join('');
    if (sim) {
      const ok = !sim.rapidHits && !sim.gouge;
      s += `<h4>סימולציה</h4><div class="sim-stats ${ok ? 'ok' : 'bad'}">
        <p>${ok ? '✓ אין פגיעה בחלק ואין תנועות מהירות בתוך החומר.' : '⚠ נמצאו בעיות. אל תריצו את התוכנית לפני שתתקנו אותן.'}</p>
        ${sim.rapidHits ? `<p>תנועה מהירה בתוך החומר: ${sim.rapidHits} נקודות${sim.firstRapid ? ` (הראשונה ב-X${r2(sim.firstRapid[0], 1)} Y${r2(sim.firstRapid[1], 1)})` : ''}.</p>` : ''}
        ${sim.gouge ? `<p>פגיעה בחלק: ${r2(sim.gougeArea, 1)} מ״מ², עד ${r2(sim.gougeMax, 2)} מ״מ.</p>` : ''}
        <p>חומר שנשאר: ${sim.left ? `${r2(sim.leftArea, 1)} מ״מ², עד ${r2(sim.leftMax, 2)} מ״מ (פינות פנימיות ברדיוס הכלי, מקומות שהכלי לא מגיע אליהם, תוספת לגימור)` : 'אין'}.</p>
        <p class="muted">אדום = פגיעה בחלק · כתום = חומר שנשאר · אפור = לפי השרטוט. דיוק הסימולציה: ${r2(sim.cell, 2)} מ״מ.</p></div>
        ${sim.snaps?.length ? '<label class="field"><span>הסרת חומר לאורך העבודה</span><input type="range" id="simStep" min="0" max="' + sim.snaps.length + '" value="' + sim.snaps.length + '"></label>' : ''}`;
    }
    s += `<label class="field" data-tip="מציג את הכלי נע לאורך המסלול."><span>מיקום הכלי במסלול</span><input type="range" id="pathStep" min="0" max="1000" value="1000"></label>
      <div class="cnc-row"><button type="button" class="chip" data-cnc="play" data-tip="הנפשה של תנועת הכלי לאורך כל המסלול.">▶ הנפשה</button><button type="button" class="chip" data-cnc="clear" data-tip="מסתיר את המסלול והסימולציה מהמודל.">ניקוי תצוגה</button></div>`;
    return s;
  }
  function save() { try { localStorage.setItem(LS_CAM, JSON.stringify(cfg)); } catch { /* */ } }

  box.addEventListener('change', (e) => {
    const k = e.target.dataset.c; if (!k) return;
    const t = e.target;
    cfg[k] = t.type === 'checkbox' ? t.checked : t.tagName === 'SELECT' ? (isNaN(+t.value) || ['machine', 'post', 'origin', 'latheAxis', 'side', 'cutZ'].includes(k) ? t.value : +t.value) : (t.value === '' ? 0 : +t.value);
    if (k === 'machine') { cfg.rpm = cfg.feed = cfg.plunge = cfg.ap = cfg.ae = cfg.cutFeed = cfg.kerf = cfg.power = cfg.pierce = 0; cfg.maxRpm = 0; plan = null; sim = null; clearView(); }
    if (k === 'rough') { cfg.rpm = cfg.feed = cfg.plunge = cfg.ap = cfg.ae = 0; }
    save();
    if (['machine', 'rough', 'finish3d', 'post'].includes(k)) render();
  });
  box.addEventListener('input', (e) => {
    if (e.target.id === 'pathStep') showUpTo(+e.target.value / 1000);
    if (e.target.id === 'simStep') showSimStep(+e.target.value);
  });
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cnc]'); if (!b) return;
    const a = b.dataset.cnc;
    if (a === 'plan') runPlan();
    if (a === 'sim') runSim();
    if (a === 'code') showCode();
    if (a === 'sheet') setupSheet();
    if (a === 'send') sendToMachine();
    if (a === 'tools') editTools();
    if (a === 'auto') { cfg.rpm = cfg.feed = cfg.plunge = cfg.ap = cfg.ae = 0; save(); render(); }
    if (a === 'play') play();
    if (a === 'clear') { clearView(); }
  });

  /* ---------- חישוב ---------- */
  async function runPlan() {
    const parts = targets();
    if (!parts.length) return toast('אין חלקים לעיבוד.', 'warn');
    const mat = parts[0].material;
    if (C.UNMACHINABLE[mat] && mkind() === 'mill') toast(C.UNMACHINABLE[mat], 'warn');
    const busy = progress('מחשב מסלול כלי…');
    try {
      const k = mkind();
      let res, tris, meta = { kind: k, parts: parts.map((p) => p.name), material: mat };
      if (k === 'mill') {
        tris = machineTris(parts);
        const B = C.bounds(tris);
        if (!isFinite(B.x0)) throw new Error('אין משולשים בחלק.');
        const m = +cfg.margin || 0, stock = { x0: B.x0 - m, y0: B.y0 - m, z0: B.z0, x1: B.x1 + m, y1: B.y1 + m, z1: B.z1 + (+cfg.top || 0) };
        const rough = toolById(cfg.rough);
        if (!rough) throw new Error('בחרו כלי חספוס.');
        const fin = cfg.finish ? toolById(cfg.finish) : null, f3 = cfg.finish3d ? toolById(cfg.finish3d) : null;
        const override = {};
        if (cfg.rpm) override.rpm = cfg.rpm; if (cfg.feed) override.feed = cfg.feed; if (cfg.plunge) override.plunge = cfg.plunge;
        const router = cfg.machine === 'router';
        res = await work('mill', tris, {
          stock, material: mat, machine: cfg.machine, maxRpm: cfg.maxRpm || undefined, tools: { rough, finish: fin, finish3d: f3 },
          ap: cfg.ap || undefined, ae: cfg.ae || undefined, allow: router && !fin ? 0 : +cfg.allow, safe: +cfg.safe || 5, rampAngle: +cfg.ramp || 3,
          conventional: cfg.conventional, drill: { on: cfg.drill, tools }, override, step3d: cfg.step3d || undefined,
          clear: C.MACHINES[cfg.machine].clear, through: C.MACHINES[cfg.machine].through, breakthrough: +cfg.breakthrough,
          tabs: router && cfg.tabs > 0 ? { n: cfg.tabs, w: cfg.tabW, h: cfg.tabH } : null
        });
        const o = cfg.origin === 'tc' ? { x: (stock.x0 + stock.x1) / 2, y: (stock.y0 + stock.y1) / 2, z: stock.z1 } : cfg.origin === 'blf' ? { x: stock.x0, y: stock.y0, z: stock.z0 } : { x: stock.x0, y: stock.y0, z: stock.z1 };
        meta = { ...meta, stock, origin: o, originText: { tlf: 'front-left corner, top of stock', tc: 'center, top of stock', blf: 'front-left corner, bottom of stock' }[cfg.origin] };
      } else if (k === 'cut2d') {
        tris = machineTris(parts);
        const B = C.bounds(tris), th = B.z1 - B.z0;
        const d = C.cutDefaults(cfg.machine, mat, r2(th, 2));
        res = await work('cut2d', tris, { machine: cfg.machine, z: (B.z0 + B.z1) / 2, kerf: cfg.kerf || d.kerf, feed: cfg.cutFeed || d.feed, power: cfg.power || d.power, pierce: cfg.pierce || d.pierce, lead: +cfg.lead || 2 });
        meta = { ...meta, origin: { x: B.x0, y: B.y0, z: 0 }, originText: 'front-left corner of the part outline', thickness: th, cutZ: B.z1 };
      } else {
        const L = latheTris(parts);
        tris = L.tris;
        res = await work('lathe', tris, { material: mat, stockD: cfg.stockD || 0, doc: +cfg.doc || 1.5, side: cfg.side, feedRough: +cfg.fRough || 0.2, feedFinish: +cfg.fFinish || 0.1, maxRpm: cfg.maxRpm || undefined });
        const B = C.bounds(tris);
        meta = { ...meta, lathe: { ...L, front: cfg.side === 'back' ? B.z0 : B.z1, sign: cfg.side === 'back' ? -1 : 1 } };
      }
      plan = res; planTris = tris; planMeta = meta; sim = null;
      drawPlan();
      render();
      toast(`המסלול חושב: ${plan.ops.length} פעולות, זמן משוער ${C.fmtTime(plan.time)}.` + (plan.warn.length ? ' יש הערות בלוח.' : ''), plan.warn.length ? 'warn' : '');
    } catch (err) {
      console.error(err);
      toast('החישוב נכשל: ' + err.message, 'warn');
    } finally { busy.done(); }
  }

  /* ---------- ציור המסלול ---------- */
  let flat = []; // [{p: Vector3, op}]
  function worldOf(m) {
    if (planMeta.kind === 'lathe') {
      const L = planMeta.lathe, a = L.front + (L.sign > 0 ? m.z : -m.z), rr = m.x / 2;
      const v = new THREE.Vector3();
      v[L.ax] = a; v[L.others[0]] = L.center[L.others[0]] + rr; v[L.others[1]] = L.center[L.others[1]];
      return v;
    }
    return toWorld(m.x, m.y, planMeta.kind === 'cut2d' ? planMeta.cutZ : m.z);
  }
  function drawPlan() {
    clearView();
    flat = [];
    const pos = [], col = [];
    const c = new THREE.Color();
    plan.ops.forEach((op) => {
      let prev = null;
      op.moves.forEach((m) => {
        if (m.t === 'on' || m.t === 'off') return;
        if (m.t === 'drill') {
          const top = worldOf({ x: m.x, y: m.y, z: m.r }), bot = worldOf({ x: m.x, y: m.y, z: m.z });
          if (prev) { pos.push(prev.x, prev.y, prev.z, top.x, top.y, top.z); c.set(0xdc2626); col.push(c.r, c.g, c.b, c.r, c.g, c.b); }
          pos.push(top.x, top.y, top.z, bot.x, bot.y, bot.z); c.set(OP_COLORS.drill); col.push(c.r, c.g, c.b, c.r, c.g, c.b);
          flat.push({ p: top, op }, { p: bot, op }, { p: top, op });
          prev = top; return;
        }
        let pts = [worldOf(m)];
        if ((m.t === 2 || m.t === 3) && prev) {
          // קשת: נקודות ביניים
          const pm = prev.__m, cx = pm.x + m.i, cy = pm.y + m.j, rr = Math.hypot(m.i, m.j), a0 = Math.atan2(pm.y - cy, pm.x - cx);
          pts = [];
          for (let s = 1; s <= 24; s++) { const a = a0 + (m.t === 3 ? 1 : -1) * (s / 24) * Math.PI * 2; pts.push(worldOf({ x: cx + rr * Math.cos(a), y: cy + rr * Math.sin(a), z: pm.z + (m.z - pm.z) * (s / 24) })); }
        }
        pts.forEach((p) => {
          if (prev) { pos.push(prev.x, prev.y, prev.z, p.x, p.y, p.z); c.set(m.t === 0 ? 0xdc2626 : OP_COLORS[op.key] || 0x2563eb); col.push(c.r, c.g, c.b, c.r, c.g, c.b); }
          flat.push({ p, op });
          prev = p;
        });
        prev.__m = m;
      });
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    pathObj = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, depthTest: true }));
    pathObj.renderOrder = 3;
    group.add(pathObj);
    // חומר הגלם
    if (plan.stock && planMeta.kind === 'mill') {
      const s = plan.stock;
      const bx = new THREE.Box3(toWorld(s.x0, s.y1, s.z0), toWorld(s.x1, s.y0, s.z1));
      group.add(new THREE.Box3Helper(bx, 0x64748b));
    }
    if (planMeta.kind === 'lathe') {
      const L = planMeta.lathe, len = plan.length, Rr = plan.stockD / 2;
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(Rr, Rr, len + 10, 48, 1, true), new THREE.MeshBasicMaterial({ color: 0x94a3b8, wireframe: true, transparent: true, opacity: 0.25 }));
      const mid = L.front - L.sign * (len / 2 - 5);
      cyl.position.copy(L.center); cyl.position[L.ax] = mid;
      if (L.ax === 'x') cyl.rotation.z = Math.PI / 2; if (L.ax === 'z') cyl.rotation.x = Math.PI / 2;
      group.add(cyl);
    }
    // הכלי
    const T = plan.ops[0].tool;
    const d = Math.max(1, T.type === 'kerf' ? 2 : T.type === 'turn' ? 6 : T.d);
    const tg = T.type === 'turn' ? new THREE.ConeGeometry(4, 10, 3) : new THREE.CylinderGeometry(d / 2, d / 2, Math.max(15, d * 3), 24);
    if (T.type !== 'turn') tg.translate(0, Math.max(15, d * 3) / 2, 0);
    toolObj = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.5, roughness: 0.35, transparent: true, opacity: 0.85 }));
    toolObj.visible = false;
    group.add(toolObj);
    showUpTo(1);
  }
  function showUpTo(t) {
    if (!pathObj) return;
    const n = flat.length, k = Math.max(1, Math.round(t * (n - 1)));
    pathObj.geometry.setDrawRange(0, Math.max(0, (k - 1) * 2));
    if (toolObj && flat[k]) { toolObj.visible = t < 1; toolObj.position.copy(flat[k].p); }
  }
  function playStep(time) {
    if (!playT) playT = time;
    const dur = 12000, t = Math.min(1, (time - playT) / dur);
    showUpTo(t);
    const sl = document.getElementById('pathStep'); if (sl) sl.value = Math.round(t * 1000);
    if (t >= 1) { ctx.anim.delete(playStep); playT = 0; }
  }
  function play() { if (!pathObj) return; playT = 0; ctx.anim.add(playStep); }

  /* ---------- סימולציה ---------- */
  async function runSim() {
    if (!plan) return;
    if (planMeta.kind !== 'mill') { play(); toast(planMeta.kind === 'lathe' ? 'במחרטה מוצגת תנועת הכלי לאורך הפרופיל.' : 'בחיתוך דו-ממדי מוצגת תנועת הראש לאורך קווי החיתוך.'); return; }
    const busy = progress('מריץ סימולציה של הסרת החומר…');
    try {
      sim = await work('sim', planTris, { res: plan, sim: { res: 420, snapshots: 40, clear: plan.clear } });
      drawSim(sim.H);
      render();
      if (pathObj) pathObj.material.opacity = 0.25;
      toast(!sim.rapidHits && !sim.gouge ? 'הסימולציה עברה: אין פגיעה בחלק ואין תנועה מהירה בתוך החומר.' : 'הסימולציה מצאה בעיות. ראו פירוט בלוח.', !sim.rapidHits && !sim.gouge ? '' : 'warn');
    } catch (err) { toast('הסימולציה נכשלה: ' + err.message, 'warn'); } finally { busy.done(); }
  }
  function drawSim(H) {
    if (simObj) { group.remove(simObj); simObj.geometry.dispose(); simObj.material.dispose(); }
    const { nx, ny, cell, x0, y0, part } = sim, z0 = sim.z0;
    const pos = new Float32Array(nx * ny * 3), col = new Float32Array(nx * ny * 3);
    const B = plan.bounds, tol = 0.05;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, x = x0 + i * cell, y = y0 + j * cell, z = H[k];
      pos[k * 3] = x; pos[k * 3 + 1] = z; pos[k * 3 + 2] = -y;
      const onPart = part[k] > z0 + 1e-6;
      const target = onPart ? part[k] : (plan.clear === 'all' ? B.z0 : z);
      let c = [0.72, 0.76, 0.82];
      if (onPart && z < part[k] - tol) c = [0.86, 0.15, 0.15];
      else if (z > target + 0.1) c = [0.96, 0.62, 0.04];
      col.set(c, k * 3);
    }
    const idx = [];
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    simObj = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.25, side: THREE.DoubleSide }));
    group.add(simObj);
    ctx.setPartsOpacity?.(0.15);
  }
  function showSimStep(i) {
    if (!sim) return;
    const H = i >= sim.snaps.length ? sim.H : sim.snaps[i].H;
    drawSim(H);
  }

  /* ---------- G-code ---------- */
  function code(post = cfg.post) {
    const name = planMeta.parts.join(' + ');
    return C.gcode(plan, { post, name, origin: planMeta.origin, originText: planMeta.originText, coolant: cfg.coolant });
  }
  function fileName(post = cfg.post) {
    const base = (planMeta.parts[0] || 'part').replace(/[\\/:*?"<>|]+/g, '_');
    return `${base}_${cfg.machine}.${C.POSTS[post].ext}`;
  }
  function showCode() {
    if (!plan) return;
    const txt = code(), lines = txt.split('\n');
    const dlg = document.getElementById('codeDlg');
    document.getElementById('codeTitle').textContent = 'G-code — ' + C.POSTS[cfg.post].label;
    document.getElementById('codeInfo').textContent = `${lines.length.toLocaleString('he-IL')} שורות · ${(txt.length / 1024).toFixed(0)} KB · ${fileName()}` + (/fanuc|haas/.test(cfg.post) && txt.length > 500000 ? ' · קובץ גדול: בבקרים עם זיכרון קטן שולחים בהזנה ישירה (DNC)' : '');
    const show = lines.slice(0, 4000);
    document.getElementById('codeText').textContent = show.join('\n') + (lines.length > show.length ? `\n… עוד ${lines.length - show.length} שורות בקובץ` : '');
    dlg.showModal();
  }
  document.getElementById('codeDl').addEventListener('click', () => { download(fileName(), code(), 'text/plain'); toast('קובץ ה-G-code ירד. בדקו אותו בסימולציה של המכונה ובריצה יבשה לפני חיתוך.'); });
  document.getElementById('codeCopy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(code()); toast('הקוד הועתק.'); } catch { toast('ההעתקה לא הצליחה.', 'warn'); } });
  document.getElementById('codeClose').addEventListener('click', () => document.getElementById('codeDlg').close());

  /* ---------- דף הכנה ---------- */
  function setupSheet() {
    if (!plan) return;
    renderer.render(scene, camera);
    const img = renderer.domElement.toDataURL('image/png');
    const st = plan.stock, o = planMeta.origin;
    const toolsUsed = plan.ops.map((op, i) => `<tr><td>${op.tool.id ? 'T' + op.tool.id : i + 1}</td><td>${h(op.tool.name || C.toolDesc(op.tool))}</td><td>${op.tool.d ?? ''}</td><td>${h(op.name)}</td><td>${op.rpm || '—'}</td><td>${op.feed ? Math.round(op.feed * 100) / 100 : '—'}</td><td>${C.fmtTime(op.time)}</td></tr>`).join('');
    const html = `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><title>דף הכנה — ${h(planMeta.parts.join(', '))}</title>
      <style>body{font-family:Heebo,Arial,sans-serif;margin:16mm;color:#111}h1{font-size:20px;margin:0 0 4px}h2{font-size:15px;margin:18px 0 6px;border-bottom:1px solid #999}table{border-collapse:collapse;width:100%;font-size:12px}td,th{border:1px solid #bbb;padding:4px 6px;text-align:right}img{max-width:100%;border:1px solid #ccc;margin-top:8px}.w{background:#fff5d6;border:1px solid #e0b13b;padding:6px;margin:4px 0;font-size:12px}.k{display:grid;grid-template-columns:repeat(2,1fr);gap:4px 20px;font-size:13px}</style></head><body>
      <h1>דף הכנה ל-CNC</h1><div>${h(planMeta.parts.join(', '))} · ${new Date().toLocaleString('he-IL')} · חרט CAD</div>
      <h2>מכונה וחומר</h2><div class="k"><div>מכונה: <b>${h(C.MACHINES[cfg.machine].label)}</b></div><div>בקר: <b>${h(C.POSTS[cfg.post].label)}</b></div><div>חומר: <b>${h(Lab.mat(planMeta.material).name)}</b></div><div>קובץ: <b>${h(fileName())}</b></div>
      ${st && planMeta.kind === 'mill' ? `<div>חומר גלם: <b>${r2(st.x1 - st.x0, 1)} × ${r2(st.y1 - st.y0, 1)} × ${r2(st.z1 - st.z0, 1)} מ״מ</b> (X × Y × Z)</div><div>נקודת אפס: <b>${{ tlf: 'פינה שמאלית קדמית, פני החומר', tc: 'מרכז, פני החומר', blf: 'פינה שמאלית קדמית, תחתית' }[cfg.origin]}</b></div>` : ''}
      ${planMeta.kind === 'lathe' ? `<div>מוט: <b>קוטר ${r2(plan.stockD, 1)} מ״מ</b>, אורך עבודה ${r2(plan.length, 1)} מ״מ</div><div>אפס: <b>Z0 בפנים הקדמיות, X בקוטר</b></div>` : ''}
      ${planMeta.kind === 'cut2d' ? `<div>עובי: <b>${r2(planMeta.thickness, 2)} מ״מ</b></div><div>אפס: <b>פינה שמאלית קדמית של קו המתאר</b></div>` : ''}
      <div>זמן משוער: <b>${C.fmtTime(plan.time)}</b></div></div>
      <h2>כלים ופעולות</h2><table><thead><tr><th>כלי</th><th>תיאור</th><th>קוטר</th><th>פעולה</th><th>RPM</th><th>הזנה</th><th>זמן</th></tr></thead><tbody>${toolsUsed}</tbody></table>
      ${plan.warn.length ? '<h2>הערות</h2>' + plan.warn.map((w) => `<div class="w">${h(w)}</div>`).join('') : ''}
      ${sim ? `<h2>סימולציה</h2><div>${!sim.rapidHits && !sim.gouge ? '✓ אין פגיעה בחלק ואין תנועות מהירות בתוך החומר.' : '⚠ נמצאו בעיות בסימולציה.'} חומר שנשאר: ${r2(sim.leftArea, 1)} מ״מ².</div>` : '<div class="w">לא הורצה סימולציה.</div>'}
      <h2>לפני ההפעלה</h2><ol style="font-size:13px"><li>מהדקים את חומר הגלם היטב ובודקים שהמהדקים לא בדרך של הכלי.</li><li>מכניסים את הכלי הנכון ומודדים את אורכו.</li><li>מאפסים X, Y, Z בנקודת האפס שבדף.</li><li>מריצים ריצה יבשה מעל החומר (מגביהים את האפס ב-Z) ומוודאים את התנועה.</li><li>מתחילים בהזנה מופחתת ונשארים ליד לחצן העצירה.</li></ol>
      <img src="${img}" alt="">
      </body></html>`;
    const w = window.open('', '_blank');
    if (!w) { download('setup_sheet.html', html, 'text/html'); return; }
    w.document.write(html); w.document.close();
    const go = () => setTimeout(() => { try { w.focus(); w.print(); } catch { /* */ } }, 300);
    if (w.document.readyState === 'complete') go(); else w.addEventListener('load', go);
  }

  /* ---------- ספריית כלים ---------- */
  function editTools() {
    const dlg = document.getElementById('toolsDlg'), body = document.getElementById('toolsBody');
    const row = (t) => `<tr data-id="${t.id}"><td><input type="number" data-k="id" value="${t.id}" min="1" step="1" aria-label="מספר כלי"></td>
      <td><select data-k="type" aria-label="סוג">${Object.entries(C.TOOL_TYPES).map(([k, v]) => `<option value="${k}" ${t.type === k ? 'selected' : ''}>${v}</option>`).join('')}</select></td>
      <td><input type="number" data-k="d" value="${t.d}" step="any" min="0.1" aria-label="קוטר"></td><td><input type="number" data-k="flutes" value="${t.flutes}" step="1" min="1" aria-label="להבים"></td>
      <td><input type="number" data-k="len" value="${t.len}" step="any" min="0.5" aria-label="אורך חיתוך"></td><td><input type="text" data-k="name" value="${h(t.name)}" aria-label="שם"></td>
      <td><button type="button" class="x" data-del aria-label="מחיקת הכלי">×</button></td></tr>`;
    const draw = () => { body.innerHTML = tools.map(row).join(''); };
    draw();
    body.onchange = (e) => {
      const tr = e.target.closest('tr'), i = [...body.children].indexOf(tr), k = e.target.dataset.k;
      tools[i][k] = ['type', 'name'].includes(k) ? e.target.value : +e.target.value;
    };
    body.onclick = (e) => { if (e.target.closest('[data-del]')) { const i = [...body.children].indexOf(e.target.closest('tr')); tools.splice(i, 1); draw(); } };
    document.getElementById('toolsAdd').onclick = () => { const id = Math.max(0, ...tools.map((t) => t.id)) + 1; tools.push({ id, type: 'flat', d: 6, flutes: 3, len: 20, name: `סכין ${id}` }); draw(); };
    document.getElementById('toolsReset').onclick = () => { tools = C.DEFAULT_TOOLS.map((t) => ({ ...t })); draw(); };
    document.getElementById('toolsOk').onclick = () => {
      const ids = tools.map((t) => t.id);
      if (new Set(ids).size !== ids.length) return toast('יש שני כלים עם אותו מספר.', 'warn');
      if (tools.some((t) => !(t.d > 0) || !(t.len > 0))) return toast('קוטר ואורך חייבים להיות גדולים מאפס.', 'warn');
      try { localStorage.setItem(LS_TOOLS, JSON.stringify(tools)); } catch { /* */ }
      dlg.close(); render(); toast('ספריית הכלים נשמרה.');
    };
    document.getElementById('toolsCancel').onclick = () => { tools = load(LS_TOOLS, null) || C.DEFAULT_TOOLS.map((t) => ({ ...t })); dlg.close(); };
    dlg.showModal();
  }

  /* ---------- שליחה למכונה ---------- */
  function sendToMachine() {
    if (!plan) return;
    const ok = sim ? !sim.rapidHits && !sim.gouge : null;
    openMachine({ code: code(), name: fileName(), post: cfg.post, simOk: ok, toast });
  }

  render();
  return { render, clear: clearView, get plan() { return plan; }, get sim() { return sim; }, runPlan, runSim, code, showCode, setupSheet, editTools, send: sendToMachine, cfg: () => cfg, setCfg: (o) => { Object.assign(cfg, o); save(); render(); } };
}

function load(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } }
