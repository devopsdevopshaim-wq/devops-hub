/* חרט — הערות צפות: כשמצביעים על כפתור, לשונית או שדה, מופיע הסבר קצר מה הוא עושה. */

const ACT = {
  undo: 'מבטל את הפעולה האחרונה (Ctrl+Z).', redo: 'מחזיר פעולה שבוטלה (Ctrl+Y).',
  import: 'פתיחת קובץ: SolidWorks (SLDPRT / SLDASM), STEP, IGES, STL, OBJ, GLB או קובץ פרויקט של חרט. אפשר גם לגרור קבצים לחלון.',
  'save-proj': 'שומר את כל הפרויקט לקובץ ‎.harat במחשב (Ctrl+S). הפרויקט נשמר גם אוטומטית בתוכנה.',
  'new-proj': 'מתחיל פרויקט ריק. הפרויקט הנוכחי נמחק מהמסך (כדאי לשמור קודם).', help: 'מדריך קצר לעבודה בתוכנה.',
  sketch: 'פותח לוח שרטוט דו-ממדי: מציירים צורה, ואז הופכים אותה לגוף בשיחול (Extrude) או בסיבוב (Revolve).',
  demo: 'טוען מערכת לדוגמה (מתקן עם זרוע ומנוע) כדי לנסות את הכלים והמעבדה.',
  shell: 'הופך את החלק שנבחר לגוף חלול בעובי דופן קבוע (Shell).',
  dup: 'משכפל את החלקים שנבחרו (Ctrl+D).', del: 'מוחק את החלקים שנבחרו (Delete).', hide: 'מסתיר או מציג את החלקים שנבחרו.',
  'mirror-x': 'יוצר העתק מראה של החלק לפי מישור X.', 'mirror-y': 'יוצר העתק מראה של החלק לפי מישור Y.', 'mirror-z': 'יוצר העתק מראה של החלק לפי מישור Z.',
  'pat-lin': 'מערך קווי: כמה העתקים של החלק במרווח קבוע לאורך ציר.', 'pat-circ': 'מערך מעגלי: העתקים של החלק סביב ציר.',
  union: 'חיבור (Union): מאחד את החלקים שנבחרו לגוף אחד.', subtract: 'חיסור (Cut): מוריד מהחלק הראשון את נפח החלקים האחרים.', intersect: 'חיתוך משותף (Intersect): משאיר רק את הנפח שמשותף לכל החלקים.',
  'align-x': 'מיישר את החלקים שנבחרו לפי הראשון, בציר X.', 'align-y': 'מיישר את החלקים שנבחרו לפי הראשון, בציר Y.', 'align-z': 'מיישר את החלקים שנבחרו לפי הראשון, בציר Z.', 'align-xz': 'ממרכז את החלקים זה מעל זה (X ו-Z).',
  floor: 'מוריד את החלקים שנבחרו כך שיעמדו על הרצפה (Y=0).', 'place-on': 'מניח את החלק הראשון על החלק השני.', 'place-under': 'מניח את החלק הראשון מתחת לחלק השני.',
  interf: 'בודק אם חלקים במכלול חודרים זה לזה (התנגשות), ומסמן את נפח החפיפה.',
  mass: 'מחשב משקל, נפח, מרכז מסה ומידות לפי החומר של כל חלק.', load: 'בדיקת עומס: מפעיל כוח ומראה מאמצים, שקיעה ומקדם בטיחות.',
  stab: 'בדיקת יציבות: מרכז המסה וזווית ההטיה שבה המכלול נופל.', tilt: 'מטה את המכלול בהדרגה עד נקודת ההפלה (הנפשה).',
  drop: 'בדיקת נפילה: מגובה שבוחרים, על משטח שבוחרים, עם הערכת כוח הפגיעה.', therm: 'התפשטות תרמית: כמה החלקים גדלים או מתכווצים בשינוי טמפרטורה.',
  float: 'בדיקת ציפה: האם המכלול צף במים ומה עומק השקיעה.', motion: 'בדיקת תנועה: מסובב או מזיז חלק ובודק אם הוא פוגע בחלקים אחרים.',
  'stop-motion': 'עוצר את בדיקת התנועה ומחזיר את החלק למקומו.', 'lab-clear': 'מנקה את תוצאות המעבדה מהמסך.',
  'draw-sel': 'שרטוט הנדסי של החלק שנבחר: חזית, על, צד ואיזומטרי, עם מידות וטבלת כותרת.', 'draw-all': 'שרטוט הנדסי של כל המכלול.',
  'x-step': 'ייצוא STEP: גוף תלת-ממד שנפתח ב-SolidWorks ובכל תוכנת CAD.', 'x-dxf': 'ייצוא DXF של מבטי חזית, על וצד ביחס 1:1, לפתיחה כסקיצה ב-SolidWorks.',
  'x-stl': 'ייצוא STL: להדפסה בתלת-ממד.', 'x-obj': 'ייצוא OBJ: לתוכנות הדמיה ועיבוד גרפי.', 'x-glb': 'ייצוא GLB: מודל עם צבעים, לצפייה ולאתרים.',
  'x-pack': 'חבילה מלאה בקובץ ZIP: לכל חלק STEP, STL, מבטים ב-DXF וגיליון שרטוט, ורשימת חלקים.', shot: 'שומר תמונה של התצוגה הנוכחית.',
  fit: 'מתאים את התצוגה כך שכל החלקים ייראו (F).', 'edit-sketch': 'פותח שוב את השרטוט שממנו נבנה החלק, לעריכה.', 'mat-color': 'צובע את החלק בצבע האופייני לחומר שלו.',
  'mode-done': 'מסיים את הכלי הנוכחי.', cancel: 'ביטול.', ok: 'אישור.', clear: 'ניקוי.',
  'cnc-plan': 'מחשב מסלולי כלי לחלק שנבחר (או לכל החלקים) לפי המכונה, החומר והכלים שהוגדרו בלוח ה-CNC.',
  'cnc-sim': 'סימולציה של הסרת החומר: מראה חומר שנשאר, ומתריעה על פגיעה בחלק או על תנועה מהירה בתוך החומר.',
  'cnc-code': 'מציג את קובץ ה-G-code בפורמט של הבקר שנבחר, להורדה או להעתקה.', 'cnc-sheet': 'דף הכנה להדפסה למפעיל: חומר גלם, נקודת אפס, כלים, פעולות וזמנים.',
  'cnc-send': 'חיבור למכונה ב-USB או ביציאה טורית ושליחת התוכנית (GRBL), או שליחת קובץ לבקר תעשייתי (RS-232 / DNC).',
  'cnc-tools': 'ספריית הכלים: מספר עמדה, סוג, קוטר, להבים ואורך חיתוך.', 'cnc-settings': 'פותח את הגדרות ה-CNC בלוח הצדדי: מכונה, בקר, חומר גלם, כלים וחיתוך.',
  about: 'גרסה, רישיון והודעות על רכיבי צד שלישי.', eula: 'הסכם הרישיון לשימוש בתוכנה.', download: 'הורדת חרט כתוכנה למחשב (Windows).'
};
const MODE = {
  hole: 'קדח: לוחצים על פאה במודל, ושם נקדח חור בקוטר ובעומק שבוחרים.', boss: 'בליטה: לוחצים על פאה, ונוסף עליה גליל בולט.',
  pocket: 'כיס: לוחצים על פאה, ונחתך בה שקע מלבני.', mate: 'הצמדת פנים: לוחצים על פאה בחלק שזז, ואז על הפאה שאליה הוא נצמד.',
  measure: 'מדידה: לוחצים על שתי נקודות במודל ומקבלים מרחק (M).'
};
const TAB = {
  build: 'בנייה: חלקים מוכנים, שרטוט חדש וייבוא קבצים.', edit: 'עריכה: קדחים, בליטות, כיסים, מראה, מערכים ופעולות בוליאניות.',
  asm: 'הרכבה: יישור, הצמדת פנים, הנחה על חלק ובדיקת התנגשויות.', lab: 'מעבדה: משקל, עומס, יציבות, נפילה, חום, ציפה ותנועה.',
  out: 'שרטוט וייצוא: שרטוטים הנדסיים וקבצים ל-SolidWorks (STEP, DXF) ולהדפסה.', cnc: 'CNC וייצור: מסלולי כלי, סימולציה, G-code ושליחה למכונה.'
};
const SIDE = { props: 'מאפייני החלק שנבחר: מידות, מיקום, סיבוב, חומר ופיצ׳רים.', lab: 'תוצאות המעבדה והמדידות.', cnc: 'הגדרות העיבוד: מכונה, בקר, חומר גלם, כלים, חיתוך ותוצאות.' };
const VIEW = { front: 'מבט חזית.', top: 'מבט על (גם מבט המכונה ב-CNC).', right: 'מבט מימין.', left: 'מבט משמאל.', iso: 'מבט איזומטרי (תלת-ממדי).' };
const TOOL = { translate: 'גרירת החלק בחצים להזזה (W).', rotate: 'סיבוב החלק בגרירה (E).', scale: 'שינוי גודל החלק בגרירה (R).' };
const KIND = {
  box: 'תיבה: מלבן תלת-ממדי, אפשר עם פינות מעוגלות.', cylinder: 'גליל מלא.', tube: 'צינור: גליל חלול עם רדיוס פנים וחוץ.', sphere: 'כדור.', cone: 'חרוט או חרוט קטום.', torus: 'טבעת (טורוס).',
  plate: 'פלטה עם שורות קדחים: לבסיסים ולמחברים.', angle: 'פרופיל זווית L.', rhs: 'פרופיל מלבני חלול (צינור מרובע).', channel: 'פרופיל U (תעלה).', ibeam: 'קורת I.',
  shaft: 'ציר מדורג עם שלושה קטרים.', gear: 'גלגל שיניים לפי מספר שיניים ומודול.', pulley: 'גלגלת עם חריץ לרצועה.', bearing: 'מיסב כדורי לפי קוטר פנים, חוץ ורוחב.',
  bolt: 'בורג משושה במידות מטריות (M).', nut: 'אום משושה.', washer: 'דסקית.', spring: 'קפיץ לחיצה.'
};

const BY_SEL = [
  ['#projName', 'שם הפרויקט. משמש גם לשם הקבצים שמורידים.'],
  ['#explode', 'תצוגה מפורקת: מרחיק את חלקי המכלול זה מזה כדי לראות את כולם.'],
  ['#labMat', 'החומר של החלקים שנבחרו. קובע משקל, חוזק, התפשטות בחום, וגם ערכי חיתוך ב-CNC.'],
  ['#sectionOn', 'חתך: חותך את התצוגה במישור כדי לראות פנים החלקים (לא משנה את החלקים).'],
  ['#sectionAxis', 'הציר שלפיו חותכים את התצוגה.'], ['#sectionPos', 'מיקום מישור החתך לאורך הציר.'],
  ['#angleSel', 'שיטת ההטלה בשרטוט: ראשונה (ISO, נהוגה בישראל ובאירופה) או שלישית (ANSI, ארה״ב).'],
  ['#snap', 'הצמדה לרשת בזמן גרירה: החלק זז בקפיצות של המרחק שנבחר.'],
  ['.tree .node', 'לחיצה בוחרת את החלק. Ctrl+לחיצה מוסיפה לבחירה. העין מסתירה או מציגה.'],
  ['[data-name]', 'שם החלק. מופיע ברשימת החלקים, בשרטוט ובשמות הקבצים.'],
  ['[data-pos]', 'מיקום מרכז החלק במ״מ, בכל ציר.'], ['[data-rot]', 'סיבוב החלק במעלות סביב כל ציר.'],
  ['[data-scale]', 'קנה מידה בכל ציר (1 = גודל מקורי). משנה גם את המשקל.'],
  ['[data-rot90]', 'מסובב את החלק ב-90 מעלות סביב הציר.'],
  ['[data-material]', 'החומר של החלק: קובע משקל, חוזק, התפשטות בחום, וגם ערכי חיתוך ב-CNC.'],
  ['[data-color]', 'צבע התצוגה של החלק. לא משפיע על החישובים.'],
  ['[data-foff]', 'הפעלה או כיבוי של הפיצ׳ר בלי למחוק אותו.'], ['[data-fdel]', 'מחיקת הפיצ׳ר.'],
  ['[data-all]', 'משנה את הערך לכל החלקים שנבחרו.']
];
function lookup(el) {
  if (el.dataset.tip) return el.dataset.tip;
  for (const [q, t] of BY_SEL) if (el.matches(q)) return t;
  const d = el.dataset;
  if (d.act && ACT[d.act]) return ACT[d.act];
  if (d.mode && MODE[d.mode]) return MODE[d.mode];
  if (d.tab && TAB[d.tab]) return TAB[d.tab];
  if (d.side && SIDE[d.side]) return SIDE[d.side];
  if (d.view && VIEW[d.view]) return VIEW[d.view];
  if (d.tool && TOOL[d.tool]) return TOOL[d.tool];
  if (d.kind && KIND[d.kind]) return KIND[d.kind];
  return '';
}
const SEL = BY_SEL.map((x) => x[0]).join(',') + ',[data-tip],[title],[data-act],[data-mode],[data-tab],[data-side],[data-view],[data-tool],[data-kind]';

export function initTips(root = document) {
  const tip = document.createElement('div');
  tip.className = 'tip'; tip.setAttribute('role', 'tooltip'); tip.id = 'tipBox'; tip.hidden = true;
  document.body.appendChild(tip);
  let timer = 0, cur = null;
  // title מקורי מוצג כחלון של הדפדפן בנוסף להערה: מעבירים אותו ל-data-tip
  const adopt = (el) => { if (el.hasAttribute?.('title') && !el.closest('svg')) { if (!el.dataset.tip) el.dataset.tip = el.title; el.removeAttribute('title'); } };
  const scan = (n) => { if (n.nodeType !== 1) return; adopt(n); n.querySelectorAll?.('[title]').forEach(adopt); };
  scan(document.body);
  new MutationObserver((ms) => ms.forEach((m) => { m.addedNodes.forEach(scan); if (m.type === 'attributes') adopt(m.target); })).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['title'] });

  const hide = () => { clearTimeout(timer); tip.hidden = true; cur?.removeAttribute('aria-describedby'); cur = null; };
  const show = (el) => {
    const text = lookup(el); if (!text) return;
    const host = el.closest('dialog[open]') || document.body; if (tip.parentNode !== host) host.appendChild(tip);
    tip.textContent = text; tip.hidden = false;
    const r = el.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight;
    let x = r.left + r.width / 2 - tw / 2, y = r.bottom + 8;
    if (y + th > innerHeight - 6) y = r.top - th - 8;
    x = Math.max(6, Math.min(innerWidth - tw - 6, x));
    tip.style.left = x + 'px'; tip.style.top = Math.max(6, y) + 'px';
    el.setAttribute('aria-describedby', 'tipBox');
  };
  const target = (e) => { const el = e.target.closest?.(SEL); return el && !el.closest('.tip') && lookup(el) ? el : null; };
  root.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return;
    const el = target(e); if (el === cur) return;
    hide(); if (!el) return;
    cur = el; timer = setTimeout(() => show(el), 450);
  });
  root.addEventListener('pointerout', (e) => { if (cur && !cur.contains(e.relatedTarget)) hide(); });
  root.addEventListener('focusin', (e) => { const el = target(e); if (el && el.matches(':focus-visible')) { hide(); cur = el; timer = setTimeout(() => show(el), 250); } });
  root.addEventListener('focusout', hide);
  ['pointerdown', 'wheel', 'keydown', 'scroll'].forEach((t) => addEventListener(t, hide, { capture: true, passive: true }));
  window.haratTip = (el) => { const t = el.closest(SEL); return t ? lookup(t) : ''; };
  return { lookup };
}
export const TIP_TEXT = { ACT, MODE, TAB, SIDE, VIEW, TOOL, KIND };
