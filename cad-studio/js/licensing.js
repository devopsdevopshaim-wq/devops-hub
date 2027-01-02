/* חרט — רישיון והפעלה.
   בלי רישיון התוכנה פתוחה לצפייה ולתכנון: אפשר לבנות, לערוך, לפתוח קבצים ולשמור פרויקט.
   ייצוא (STEP, DXF, STL...), שרטוטים להורדה, G-code ושליחה למכונה פתוחים רק בניסיון או ברישיון.
   הרישיון נבדק מול השרת. בלי רשת התוכנה ממשיכה לעבוד עד 30 יום מהבדיקה האחרונה (ניסיון: עד סופו).
   מגבלה: כל בדיקה שרצה אצל המשתמש אפשר לעקוף עם מספיק מאמץ. ההגנה כאן היא מפני העתקה רגילה, והשרת הוא שמחליט. */
import { APP } from './legal.js';

const AUTH = 'https://spider-auth.devopsdevopshaim.workers.dev/hasadna-auth';
const LS = 'harat-license', LS_DEV = 'harat-device';
const GRACE = 30 * 864e5, RECHECK = 6 * 3600e3;
const desk = () => window.haratDesktop || null;
const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const day = (iso) => iso ? new Date(iso).toLocaleDateString('he-IL') : '';
const agree = () => 'v' + String(APP.eula).split('.')[0];

/* מה דורש רישיון */
const LOCK_ACT = new Set(['x-step', 'x-dxf', 'x-stl', 'x-obj', 'x-glb', 'x-pack', 'cnc-code', 'cnc-sheet', 'cnc-send']);
const LOCK_CNC = new Set(['code', 'sheet', 'send']);
const ERR = {
  'bad-license': 'הקוד או המייל לא נכונים. בודקים שהמייל הוא זה שאליו נשלח הקוד.',
  'too-many': 'יותר מדי ניסיונות. אפשר לנסות שוב בעוד שעה.',
  'rate-limited': 'יותר מדי בקשות. נסו שוב בעוד כמה דקות.',
  'license-in-use': 'הרישיון כבר פעיל במספר המחשבים המותר. כדי להעביר אותו למחשב הזה, פנו אלינו.',
  'license-revoked': 'הרישיון הזה בוטל. לפרטים פנו אלינו.',
  'license-expired': 'תוקף הרישיון הסתיים. לחידוש פנו אלינו.',
  'license-moved': 'הרישיון כבר לא פעיל במחשב הזה (למשל אחרי העברה למחשב אחר). אפשר להפעיל שוב עם הקוד.',
  'trial-ended': 'תקופת הניסיון הסתיימה. כדי להמשיך לייצא ולשלוח למכונה צריך רישיון.',
  'trial-used': 'כבר הייתה תקופת ניסיון במחשב הזה או עם המייל הזה. לרישיון פנו אלינו.',
  'license-exists': 'למייל הזה כבר יש רישיון. מפעילים עם הקוד שנשלח במייל.',
  'bad-details': 'צריך למלא שם, מייל תקין וטלפון.',
  'bad-input': 'צריך למלא מייל וקוד הפעלה.',
  'agreement-needed': 'צריך לאשר את הסכם הרישיון.',
  network: 'אין חיבור לשרת הרישיונות. בודקים את החיבור לאינטרנט ומנסים שוב.'
};
const CONTACT = 'חיים קריספין · 054-4979771';

let st = load(), toast = () => {}, onChange = () => {};

function load() { try { return JSON.parse(localStorage.getItem(LS)) || null; } catch { return null; } }
function save(v) { st = v; try { v ? localStorage.setItem(LS, JSON.stringify(v)) : localStorage.removeItem(LS); } catch { /* */ } render(); onChange(state()); }

async function machine() {
  if (desk()?.machineId) { try { const m = await desk().machineId(); if (/^[a-f0-9]{64}$/.test(m)) return m; } catch { /* */ } }
  let d = ''; try { d = localStorage.getItem(LS_DEV) || ''; } catch { /* */ }
  if (!/^[a-f0-9]{64}$/.test(d)) { const a = new Uint8Array(32); crypto.getRandomValues(a); d = [...a].map((x) => x.toString(16).padStart(2, '0')).join(''); try { localStorage.setItem(LS_DEV, d); } catch { /* */ } }
  return d;
}

/* השיחה עם השרת: בתוכנה למחשב דרך התהליך הראשי (בלי מגבלות הדפדפן), באתר ישירות */
async function api(action, data) {
  const body = { action, version: desk()?.version || APP.version, platform: desk()?.platform || 'web', machine: await machine(), ...data };
  try {
    if (desk()?.license) { const r = await desk().license(body); return r && r.body ? r.body : { ok: false, error: 'network' }; }
    const r = await fetch(AUTH, { method: 'POST', body: new URLSearchParams(body), signal: AbortSignal.timeout(20000) });
    return await r.json().catch(() => ({ ok: false, error: 'network' }));
  } catch { return { ok: false, error: 'network' }; }
}

/* המצב הנוכחי */
export function state() {
  if (!st || !st.token) return { ok: false, kind: 'none' };
  const t = Date.now(), until = st.until ? Date.parse(st.until) : null;
  if (until && until < t) return { ok: false, kind: st.kind === 'trial' ? 'trial-ended' : 'expired', email: st.email, until: st.until };
  if (t - (st.checkedAt || 0) > GRACE) return { ok: false, kind: 'offline', email: st.email };
  return { ok: true, kind: st.kind, email: st.email, name: st.name, until: st.until, daysLeft: until ? Math.max(0, Math.ceil((until - t) / 864e5)) : null };
}
export const licensed = () => state().ok;

async function check() {
  if (!st || !st.token) return;
  const r = await api('ht-check', { email: st.email, token: st.token });
  if (r.ok) save({ ...st, kind: r.kind, until: r.until, name: r.name || st.name, checkedAt: Date.now() });
  else if (r.error && r.error !== 'network' && r.error !== 'rate-limited') { save(null); toast(ERR[r.error] || 'הרישיון לא אושר.', 'warn'); }
}

function done(r, email) {
  save({ email, token: r.token, kind: r.kind, until: r.until, name: r.name || '', checkedAt: Date.now() });
  return r.kind === 'trial' ? `תקופת הניסיון התחילה: הכל פתוח עד ${day(r.until)}.` : 'התוכנה הופעלה. תודה!';
}

/* חלון הרישיון */
export function showLicense(why = '') {
  let d = document.getElementById('licDlg');
  if (!d) { d = document.createElement('dialog'); d.id = 'licDlg'; d.className = 'dlg lic-dlg'; document.body.appendChild(d); }
  const s = state();
  const head = `<h3>רישיון ${h(APP.name)}</h3>${why ? `<p class="note lic-why">${h(why)}</p>` : ''}`;
  if (s.ok) {
    d.innerHTML = `<form method="dialog">${head}
      <div class="lic-card ${s.kind}"><b>${s.kind === 'trial' ? 'תקופת ניסיון' : 'רישיון פעיל'}</b>
        <span>${h(s.name ? s.name + ' · ' : '')}${h(s.email)}</span>
        <span>${s.until ? (s.kind === 'trial' ? 'הניסיון נגמר ב־' : 'בתוקף עד ') + day(s.until) + ` (${s.daysLeft} ימים)` : 'ללא הגבלת זמן'}</span></div>
      ${s.kind === 'trial' ? `<p class="muted">לרכישת רישיון: ${CONTACT}. אחרי הרכישה מגיע במייל קוד הפעלה, ומזינים אותו כאן.</p>` : ''}
      ${s.kind === 'trial' ? codeForm(s.email) : ''}
      <p class="msg" id="licMsg" role="status"></p>
      <div class="dlg-foot"><button type="button" class="btn ghost" id="licOut" data-tip="מוחק את הרישיון מהמחשב הזה בלבד. כדי להעביר רישיון למחשב אחר פונים אלינו.">הסרה מהמחשב</button><button type="button" class="btn primary" id="licClose">סגירה</button></div>
    </form>`;
  } else {
    const was = s.kind !== 'none' ? `<p class="note bad">${h(s.kind === 'trial-ended' ? ERR['trial-ended'] : s.kind === 'expired' ? ERR['license-expired'] : 'עברו יותר מ־30 יום בלי בדיקת רישיון. מתחברים לאינטרנט ולוחצים "בדיקה".')}</p>` : '';
    d.innerHTML = `<form method="dialog">${head}${was}
      <p class="muted">בלי רישיון אפשר לבנות, לערוך, לפתוח קבצים, להריץ מבחני מעבדה ולשמור פרויקט. ייצוא קבצים, הורדת שרטוטים, G-code ושליחה למכונה דורשים ניסיון או רישיון.</p>
      <div class="eula-tabs" role="tablist"><button type="button" role="tab" aria-selected="true" data-lt="code">יש לי קוד הפעלה</button><button type="button" role="tab" aria-selected="false" data-lt="trial">ניסיון חינם</button></div>
      <div data-lp="code">${codeForm(s.email || '')}</div>
      <div data-lp="trial" hidden>
        <p class="muted">הכל פתוח לתקופת ניסיון, פעם אחת לכל מחשב.</p>
        <div class="grid2 lic-grid">
          <label>שם מלא<input id="licName" autocomplete="name" maxlength="60"></label>
          <label>טלפון<input id="licPhone" type="tel" autocomplete="tel" dir="ltr" maxlength="20"></label>
          <label class="span2">מייל<input id="licTEmail" type="email" autocomplete="email" dir="ltr" maxlength="120"></label>
        </div>
        <label class="chk"><input type="checkbox" id="licAgree2"> אני מסכים להסכם הרישיון (גרסה ${h(APP.eula)}).</label>
        <button type="button" class="btn primary wide" id="licTrial">התחלת ניסיון</button>
      </div>
      <p class="msg" id="licMsg" role="status"></p>
      <p class="muted small">לרכישת רישיון: ${CONTACT}</p>
      <div class="dlg-foot">${st && st.token ? '<button type="button" class="btn ghost" id="licRe">בדיקה</button>' : ''}<button type="button" class="btn primary" id="licClose">סגירה</button></div>
    </form>`;
    d.querySelectorAll('[data-lt]').forEach((b) => b.addEventListener('click', () => {
      d.querySelectorAll('[data-lt]').forEach((x) => x.setAttribute('aria-selected', x === b));
      d.querySelectorAll('[data-lp]').forEach((p) => (p.hidden = p.dataset.lp !== b.dataset.lt));
    }));
  }
  const msg = (t, bad) => { const m = d.querySelector('#licMsg'); m.textContent = t; m.className = 'msg' + (bad ? ' bad' : ' good'); };
  const busy = async (btn, f) => { btn.disabled = true; const o = btn.textContent; btn.textContent = 'רגע...'; try { await f(); } finally { btn.disabled = false; btn.textContent = o; } };
  const act = d.querySelector('#licGo');
  if (act) act.onclick = () => busy(act, async () => {
    const email = d.querySelector('#licEmail').value.trim().toLowerCase(), code = d.querySelector('#licCode').value.trim();
    if (!d.querySelector('#licAgree').checked) return msg(ERR['agreement-needed'], true);
    if (!email || !code) return msg(ERR['bad-input'], true);
    const r = await api('ht-activate', { email, code, agree: agree() });
    if (!r.ok) return msg(ERR[r.error] || 'ההפעלה לא הצליחה.', true);
    const t = done(r, email); toast(t); showLicense();
  });
  const tr = d.querySelector('#licTrial');
  if (tr) tr.onclick = () => busy(tr, async () => {
    const name = d.querySelector('#licName').value.trim(), phone = d.querySelector('#licPhone').value.trim(), email = d.querySelector('#licTEmail').value.trim().toLowerCase();
    if (!d.querySelector('#licAgree2').checked) return msg(ERR['agreement-needed'], true);
    if (name.length < 2 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || phone.replace(/\D/g, '').length < 9) return msg(ERR['bad-details'], true);
    const r = await api('ht-trial', { name, phone, email, agree: agree() });
    if (!r.ok) return msg(ERR[r.error] || 'לא הצלחנו להתחיל ניסיון.', true);
    const t = done(r, email); toast(t); showLicense();
  });
  const re = d.querySelector('#licRe');
  if (re) re.onclick = () => busy(re, async () => { await check(); if (licensed()) { toast('הרישיון אושר.'); showLicense(); } else msg(st ? ERR.network : 'הרישיון לא אושר.', true); });
  const outB = d.querySelector('#licOut');
  if (outB) outB.onclick = () => { if (confirm('להסיר את הרישיון מהמחשב הזה? אפשר להפעיל שוב עם הקוד.')) { save(null); d.close(); toast('הרישיון הוסר מהמחשב.'); } };
  d.querySelector('#licClose').onclick = () => d.close();
  if (!d.open) d.showModal();
}
function codeForm(email) {
  return `<div class="grid2 lic-grid">
      <label class="span2">המייל שאליו נשלח הקוד<input id="licEmail" type="email" autocomplete="email" dir="ltr" maxlength="120" value="${h(email)}"></label>
      <label class="span2">קוד הפעלה<input id="licCode" dir="ltr" class="mono" placeholder="HT-XXXX-XXXX-XXXX-XXXX" maxlength="40" autocomplete="off" spellcheck="false"></label>
    </div>
    <label class="chk"><input type="checkbox" id="licAgree"> אני מסכים להסכם הרישיון (גרסה ${h(APP.eula)}).</label>
    <button type="button" class="btn primary wide" id="licGo">הפעלה</button>`;
}

/* התג בראש המסך */
function render() {
  const b = document.getElementById('licBadge'); if (!b) return;
  const s = state();
  b.className = 'tbtn lic-badge ' + (s.ok ? s.kind : 'none');
  b.textContent = s.ok ? (s.kind === 'trial' ? `ניסיון · ${s.daysLeft} ימים` : '✓ רישיון פעיל') : 'הפעלה';
  b.dataset.tip = s.ok ? (s.kind === 'trial' ? 'תקופת ניסיון: הכל פתוח. לחיצה לפרטים ולהזנת קוד הפעלה.' : 'התוכנה מופעלת. לחיצה לפרטי הרישיון.') : 'מצב צפייה: ייצוא, שרטוטים להורדה ו-CNC דורשים רישיון. לחיצה להפעלה או לניסיון חינם.';
  document.body.classList.toggle('unlicensed', !s.ok);
}

/* חסימה לפני שהפעולה רצה (capture: לפני כל מאזין אחר) */
function gate(e) {
  if (licensed()) return;
  const t = e.target.closest?.('[data-act],[data-cnc],[data-dl]'); if (!t) return;
  const locked = (t.dataset.act && LOCK_ACT.has(t.dataset.act)) || (t.dataset.cnc && LOCK_CNC.has(t.dataset.cnc)) || (t.dataset.dl && t.closest('#drawDl'));
  if (!locked) return;
  e.preventDefault(); e.stopImmediatePropagation();
  document.querySelectorAll('dialog[open]').forEach((x) => { if (x.id !== 'licDlg') x.close(); });
  showLicense('הפעולה הזו דורשת רישיון או תקופת ניסיון.');
}

export function initLicense(opts = {}) {
  toast = opts.toast || toast; onChange = opts.onChange || onChange;
  const top = document.querySelector('.top-act');
  if (top && !document.getElementById('licBadge')) {
    const b = document.createElement('button'); b.type = 'button'; b.id = 'licBadge';
    b.addEventListener('click', () => showLicense());
    top.insertBefore(b, top.querySelector('[data-act="about"]'));
  }
  window.addEventListener('click', gate, true);
  render();
  check();
  setInterval(() => { check(); render(); }, RECHECK);
  window.haratLicense = { state, show: showLicense };
}
