/* חרט — הסכם רישיון (מוצג בהפעלה הראשונה) וחלון "אודות" */

export const APP = { name: 'חרט', en: 'Harat CAD', version: '1.0', eula: '1.0' };
export const DOWNLOAD_URL = 'https://github.com/devopsdevopshaim-wq/devops-hub/releases/download/harat-latest/HaratCAD-Setup.exe';
const LS = 'harat-eula';
const desk = () => window.haratDesktop || null;
const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const THIRD = [
  ['three.js', 'MIT', 'three.js.txt'], ['three-mesh-bvh', 'MIT', 'three-mesh-bvh.txt'], ['three-bvh-csg', 'MIT', 'three-bvh-csg.txt'],
  ['occt-import-js', 'LGPL 2.1', 'occt-import-js.txt'], ['Open CASCADE Technology', 'LGPL 2.1 + exception', 'opencascade.txt'],
  ['Clipper', 'Boost', 'clipper.txt'], ['Heebo', 'SIL OFL 1.1', 'heebo-font.txt'], ['IBM Plex Mono', 'SIL OFL 1.1', 'ibm-plex-mono-font.txt']
];

async function text(url) { const r = await fetch(url); if (!r.ok) throw new Error(r.status); return (await r.text()).replace(/^\uFEFF/, ''); }

function dialog(id, cls) {
  let d = document.getElementById(id);
  if (!d) { d = document.createElement('dialog'); d.id = id; d.className = 'dlg ' + cls; document.body.appendChild(d); }
  return d;
}

/* מציג את ההסכם. mustAccept: בהפעלה הראשונה אי אפשר לסגור בלי החלטה. */
export async function showEula(mustAccept = false) {
  const d = dialog('eulaDlg', 'eula-dlg');
  let he = '', en = '';
  try { [he, en] = await Promise.all([text('legal/eula-he.txt'), text('legal/eula-en.txt')]); } catch { he = 'לא ניתן לטעון את קובץ ההסכם.'; }
  d.innerHTML = `<form method="dialog">
    <h3>הסכם רישיון שימוש — ${APP.name}</h3>
    <p class="note">${mustAccept ? 'לפני השימוש הראשון צריך לקרוא ולאשר את הסכם הרישיון.' : 'גרסת הסכם ' + APP.eula}</p>
    <div class="eula-tabs" role="tablist"><button type="button" role="tab" aria-selected="true" data-lang="he">עברית (מחייב)</button><button type="button" role="tab" aria-selected="false" data-lang="en">English</button></div>
    <pre class="eula-text" id="eulaText" tabindex="0"></pre>
    ${mustAccept ? '<label class="chk eula-ok"><input type="checkbox" id="eulaChk"> קראתי את ההסכם ואני מסכים לתנאיו, כולל האיסור להעתיק או להפיץ את התוכנה והאחריות שלי לבדוק כל תוכנית לפני הרצה במכונה.</label>' : ''}
    <div class="dlg-foot">${mustAccept ? `<button type="button" class="btn ghost" id="eulaNo">${desk() ? 'לא מסכים (יציאה)' : 'לא מסכים'}</button><button type="button" class="btn primary" id="eulaYes" disabled>אני מסכים</button>` : '<button type="button" class="btn primary" id="eulaClose">סגירה</button>'}</div>
  </form>`;
  const pre = d.querySelector('#eulaText');
  const setLang = (l) => { pre.textContent = l === 'en' ? en : he; pre.dir = l === 'en' ? 'ltr' : 'rtl'; pre.scrollTop = 0; d.querySelectorAll('[data-lang]').forEach((b) => b.setAttribute('aria-selected', b.dataset.lang === l)); };
  setLang('he');
  d.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang)));
  return new Promise((resolve) => {
    if (!mustAccept) { d.querySelector('#eulaClose').onclick = () => { d.close(); resolve(true); }; d.oncancel = null; d.showModal(); return; }
    const chk = d.querySelector('#eulaChk'), yes = d.querySelector('#eulaYes');
    chk.onchange = () => { yes.disabled = !chk.checked; };
    d.oncancel = (e) => e.preventDefault();
    yes.onclick = () => { try { localStorage.setItem(LS, JSON.stringify({ v: APP.eula, at: new Date().toISOString() })); } catch { /* */ } d.close(); resolve(true); };
    d.querySelector('#eulaNo').onclick = () => {
      if (desk()?.quit) return desk().quit();
      d.querySelector('.note').innerHTML = '<b class="bad">אי אפשר להשתמש בתוכנה בלי להסכים להסכם הרישיון.</b> אפשר לקרוא אותו שוב ולאשר, או לסגור את החלון.';
    };
    d.showModal();
  });
}

export function eulaAccepted() { try { return JSON.parse(localStorage.getItem(LS))?.v === APP.eula; } catch { return false; } }
export async function ensureEula() { if (!eulaAccepted()) await showEula(true); }

export async function showAbout() {
  const d = dialog('aboutDlg', 'about-dlg');
  const v = desk()?.version || APP.version;
  d.innerHTML = `<form method="dialog">
    <div class="about-head"><span class="logo big-logo" aria-hidden="true">ח</span><div><h3>${APP.name} · ${APP.en}</h3><p class="muted">סטודיו CAD ו-CAM · גרסה ${h(v)}${desk() ? ' · תוכנה למחשב' : ' · גרסת דפדפן'}</p></div></div>
    <p>© 2025-2026 חיים קריספין · פריים מגנטים. כל הזכויות שמורות. התוכנה מוגנת בזכויות יוצרים, ומותר להשתמש בה רק לפי הסכם הרישיון. אסור להעתיק, להפיץ או לבצע הנדסה לאחור.</p>
    <p class="note">תוצאות המעבדה הן הערכות הנדסיות לבדיקה ראשונית. כל תוכנית CNC צריך לבדוק בסימולציה ובריצה יבשה לפני חיתוך.</p>
    <h4>רכיבי קוד פתוח</h4>
    <table class="tbl about-tbl"><tbody>${THIRD.map(([n, l, f]) => `<tr><td>${h(n)}</td><td>${h(l)}</td><td><a href="vendor/licenses/${f}" target="_blank" rel="noopener">הרישיון</a></td></tr>`).join('')}</tbody></table>
    <div class="dlg-foot"><button type="button" class="btn ghost" id="aboutEula">הסכם הרישיון</button>${desk() ? '' : `<a class="btn" href="${DOWNLOAD_URL}" data-tip="הורדת התוכנה ל-Windows. ההתקנה עדיין לא חתומה דיגיטלית: אם מופיעה אזהרה, לוחצים 'More info' ואז 'Run anyway'.">הורדה ל-Windows</a>`}<button type="button" class="btn primary" id="aboutClose">סגירה</button></div>
  </form>`;
  d.querySelector('#aboutClose').onclick = () => d.close();
  d.querySelector('#aboutEula').onclick = () => { d.close(); showEula(false); };
  d.showModal();
}
