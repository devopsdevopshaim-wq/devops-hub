// Bringing the people in a photo to life: what each photo should do, and the two engines that can do it.
//   veo    Google's Veo, straight from the browser, with the user's own key (paid)
//   local  Wan2GP on the user's computer (free): a kit goes out, finished clips come back
import { canvasOf, cropFor, needsFit } from './media.js';
import { GUESTS, GIMMICKS, JOIN, forOne } from './guests.js';
export { GUESTS, GIMMICKS, JOIN };
import { zip } from './zip.js';

/** Hebrew action -> what the video model reads. Models follow English far better. */
export const TOGETHER = {
  'מסתכלים זה על זה וצוחקים': 'they turn their heads to each other, look into each other\'s eyes and laugh out loud together',
  'מצמידים מצח למצח': 'they turn to each other, close their eyes and gently touch their foreheads together, smiling',
  'עושים פרצופים': 'they pull funny faces, stick out their tongues, look at each other and burst out laughing',
  'נותנים כיף': 'they turn to each other, raise their hands, give each other a high five and laugh',
  'לוחשים סוד': 'one leans in and whispers in the ear of the other, who opens the eyes wide and laughs',
};
export const MOVES = {
  'מחייכים למצלמה': 'they look at the camera and break into a warm natural smile',
  'צוחקים': 'they laugh out loud, shoulders moving, eyes lighting up',
  'מתחבקים': 'they lean in and hug each other tenderly',
  'נותנים נשיקה בלחי': 'one gently kisses the other on the cheek and both smile',
  'רוקדים בעדינות': 'they sway and dance gently together',
  'מנופפים לשלום': 'they raise a hand and wave hello to the camera',
  'מוחאים כפיים': 'they clap their hands happily',
  'שולחים נשיקה באוויר': 'they blow a kiss to the camera',
  'מסתכלים זה על זה': 'they slowly turn their heads, look at each other and smile',
  'השיער והבגדים זזים ברוח': 'a soft breeze moves their hair and clothes while they breathe and blink naturally',
};
// names from the first version, for films that were already saved
const OLD = { 'דינוזאור קטן מציץ מאחור': 'טי־רקס', 'שחקני כדורגל ברקע': 'שחקני כדורגל', 'אריה מצטרף': 'אריה', 'פיל קטן משפריץ מים': 'פיל', 'תוכי נוחת על הכתף': 'תוכי', 'כלבלב קופץ פנימה': 'כלב', 'פרפרים מסביב': 'פרפרים', 'חד קרן וקשת בענן': 'חד קרן', 'דרקון קטן נושף ניצוצות': 'דרקון', 'זיקוקים בשמיים': 'זיקוקים' };
export const ACTIONS = { ...TOGETHER, ...MOVES, ...JOIN, ...Object.fromEntries(Object.entries(OLD).map(([a, b]) => [a, JOIN[b]])) };
let tr;
async function translate(t) {      // Chrome and Edge can translate on the device
  try { if (!('Translator' in self)) return null; tr ??= self.Translator.create({ sourceLanguage: 'he', targetLanguage: 'en' }); const late = new Promise((r) => setTimeout(r, 8000, null)), T = await Promise.race([tr, late]); return T && await Promise.race([T.translate(t), late]); } catch { tr = null; return null; }
}
export async function english(text) {
  const out = []; let rest = [];
  for (const part of (text || '').split(/[,\n]+/).map((x) => x.trim()).filter(Boolean)) { if (ACTIONS[part]) out.push(ACTIONS[part]); else if (/[א-ת]/.test(part)) rest.push(part); else out.push(part); }
  if (rest.length) { const s = rest.join(', '), e = await translate(s); out.push(e || s); }
  return out.length ? out.join(', then ') : 'they breathe, blink and smile softly, with small natural movements of the head and body';
}
const joins = (text) => (text || '').split(/[,\n]+/).some((x) => JOIN[x.trim()] || OLD[x.trim()]);
/** calm: the second try after a clip that went wrong, with the smallest movement there is. */
const CALM = 'they stand in place, breathe, blink softly and smile a little, the hands stay exactly where they are';
/** What keeps a small video model exact. It cannot be told what NOT to draw (its fast version ignores that), so it is told what stays. */
const EXACT = ' One simple, slow, smooth movement. The same number of people, each with the same face, two matching eyes that look the same way, natural eyelids, one head, two arms and two hands with five fingers. A hand that is not visible in the picture stays out of sight. Sharp, steady, realistic, high detail.';
export const promptFor = async (text0, faces, calm) => { const text = calm ? '' : text0, does = calm ? CALM : await english(text); return `The ${faces?.length === 1 ? 'person in this picture comes' : 'people in this picture come'} to life in one continuous shot, in exactly the same visual style as the picture: ${faces?.length === 1 ? forOne(does, faces[0].x + faces[0].w / 2 > .5 ? 'left' : 'right') : does}. Keep every face, hairstyle, body, piece of clothing, object and the background exactly as in the picture. ${EXACT} The camera stays still. No text${joins(text) ? '' : ', no new people'}, no scene change.`.replace('  ', ' '); };
export const hasGuest = (text) => joins(text);

/** The photo cut to the shape the model works in, with every face inside. */
export function frameFor(m, wide, W, H) {
  const c = canvasOf(W, H), x = c.getContext('2d'), asp = W / H; x.imageSmoothingQuality = 'high';
  if (needsFit(m, asp)) { const z = Math.max(W / m.w, H / m.h) * 1.15, s = Math.min(W / m.w, H / m.h); x.filter = 'blur(40px) brightness(.85)'; x.drawImage(m.src, (W - m.w * z) / 2, (H - m.h * z) / 2, m.w * z, m.h * z); x.filter = 'none'; x.drawImage(m.src, (W - m.w * s) / 2, (H - m.h * s) / 2, m.w * s, m.h * s); return c; }
  const [cx, cy, w, h] = cropFor(m, asp); x.drawImage(m.src, (cx - w / 2) * m.w, (cy - h / 2) * m.h, w * m.w, h * m.h, 0, 0, W, H); return c;
}
export const isWide = (aspect) => aspect === '16:9' || aspect === '1:1';

export async function veoClip(m, aspect, onProgress) {
  const ai = await import('./ai.js'), wide = isWide(aspect), img = frameFor(m, wide, wide ? 1280 : 720, wide ? 720 : 1280);
  const r = await ai.generateVideo({ prompt: await promptFor(m.say, m.faces), negative: 'distorted face, changed identity, extra fingers, extra limbs, morphing, text, watermark', image: img.toDataURL('image/jpeg', .93), aspectRatio: wide ? '16:9' : '9:16', onProgress });
  if (r.blob) return r.blob; if (r.url) return fetch(r.url).then((x) => x.blob());
  throw Object.assign(new Error('הקטע מוכן, אבל Google לא נתנה לדפדפן להוריד אותו ישירות. הורידו מהקישור והעלו כאן.'), { link: r.link });
}

/** What Wan2GP gets for each photo: the picture in the model's shape and the direction. */
async function jobsFor(list, aspect) {
  const wide = isWide(aspect), W = wide ? 1216 : 704, H = wide ? 704 : 1216, jobs = []; let i = 0;
  for (const m of list) jobs.push({ name: `${++i}_${m.id}`, id: m.id, what: m.say || '', prompt: await promptFor(m.say, m.faces, m.calm), photo: await new Promise((r) => frameFor(m, wide, W, H).toBlob(r, 'image/jpeg', .95)) });
  return { size: wide ? '832x480' : '480x832', jobs };      // the shape; the program makes it in the model's own 704 and goes down by itself when the card is too small
}
/** Inside the program: Wan2GP runs by itself and every clip comes back as it is ready. on(event, photo id) */
export async function wanClips(wan, list, aspect, on) {
  const { size, jobs } = await jobsFor(list, aspect), ids = new Map(jobs.map((j) => [j.name, j.id]));
  const b64 = async (b) => { const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
  const send = []; for (const j of jobs) send.push({ name: j.name, prompt: j.prompt, photo: await b64(j.photo) });
  return wan.run({ size, jobs: send }, (e) => on(e.clip ? { k: e.k, blob: new Blob([Uint8Array.from(atob(e.clip), (c) => c.charCodeAt(0))], { type: 'video/mp4' }) } : e, ids.get(e.name)));
}

/** Zip for the user's computer: photos, instructions and a script that runs Wan2GP on all of them. */
export async function localKit(list, aspect) {
  const { size, jobs } = await jobsFor(list, aspect), F = {};
  for (const j of jobs) F[`photos/${j.name}.jpg`] = j.photo;
  F['jobs.json'] = JSON.stringify({ size, seconds: 5, jobs: jobs.map(({ name, what, prompt }) => ({ name, what, prompt })) }, null, 2);
  F['animate.py'] = await fetch(new URL('../tools/animate_wan2gp.py', import.meta.url)).then((r) => { if (!r.ok) throw new Error('החבילה לא נטענה. בדקו את החיבור ונסו שוב.'); return r.text(); });
  F['START.bat'] = ['@echo off', 'chcp 65001 >nul', 'cd /d "%~dp0"', 'title Prime Clip',
    'if not exist "animate.py" echo Please extract the whole ZIP first: right click the ZIP, Extract All, then open START.bat in the new folder. & pause & exit /b 1',
    'set "W="', 'for %%d in ("%USERPROFILE%" "%USERPROFILE%\\Desktop" "%USERPROFILE%\\Documents" "%USERPROFILE%\\Downloads" C: D: E:) do if not defined W if exist "%%~d\\Wan2GP\\wgp.py" set "W=%%~d\\Wan2GP"',
    'if not defined W set /p "W=Wan2GP was not found. Drag its folder into this window and press Enter: "', 'if defined W set "W=%W:"=%"', 'if not exist "%W%\\wgp.py" echo wgp.py was not found in "%W%". Install Wan2GP first. & pause & exit /b 1',
    'set "PY="', 'for %%v in (venv .venv env env_uv env_venv) do if exist "%W%\\%%v\\Scripts\\python.exe" set "PY=%W%\\%%v\\Scripts\\python.exe"', 'if not defined PY for %%v in ("%W%\\env_conda" "%W%\\env" "%USERPROFILE%\\Miniconda3\\envs\\wan2gp" "%USERPROFILE%\\Anaconda3\\envs\\wan2gp") do if exist "%%~v\\python.exe" set "PY=%%~v\\python.exe"',
    'if not defined PY echo No Python environment was found inside "%W%". Open Wan2GP once with its own run.bat and check that it works. & pause & exit /b 1',
    'for %%p in ("%PY%") do set "PATH=%%~dpp;%%~dpp..\\Library\\bin;%PATH%"', 'echo Wan2GP: %W%', 'echo Python: %PY%', '"%PY%" animate.py "%W%"', 'if errorlevel 1 (if exist report.txt start "" notepad report.txt) else (if exist clips start "" clips)', 'pause', ''].join('\r\n');
  F['קרא אותי.txt'] = '\ufeff' + ['להחיות את התמונות במחשב שלכם, בחינם, עם Wan2GP', '', '1. לחיצה ימנית על קובץ ה־ZIP, "חלץ הכול". לא מפעילים מתוך ה־ZIP עצמו.', '2. סוגרים את Wan2GP אם הוא פתוח.', '3. בתיקייה שנפתחה, לחיצה כפולה על START.bat. אם Windows מציג חלון כחול: "מידע נוסף" ואז "הפעל בכל זאת". בפעם הראשונה המודל יורד מהאינטרנט (הרבה ג׳יגה־בייט).', '4. הקטעים המוכנים נשמרים בתיקייה clips, והיא נפתחת לבד בסוף.', '5. באתר, בלשונית "להחיות", לוחצים "העלאת הקטעים" ובוחרים את כולם. כל קטע נכנס למקום של התמונה שלו.', '', 'לא עבד? נפתח קובץ בשם report.txt, ובתחילתו כתוב בעברית מה קרה ומה עושים. את הקובץ הזה אפשר לשלוח למי שעוזר לכם.', '', 'כדאי להתחיל מתמונה אחת, לראות שהכול עובד וכמה זמן זה לוקח, ואז להריץ את השאר.', '', 'קטע לא יצא טוב? מוחקים אותו מ־clips ומריצים שוב. רק הוא ייווצר מחדש.', 'אפשר לשנות את ההוראות באנגלית בקובץ jobs.json.', '', 'Wan2GP (WanGP): https://github.com/deepbeepmeep/Wan2GP'].join('\r\n');
  return zip(F);
}
