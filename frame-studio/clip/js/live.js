// Bringing the people in a photo to life: what each photo should do, and the two engines that can do it.
//   veo    Google's Veo, straight from the browser, with the user's own key (paid)
//   local  Wan2GP on the user's computer (free): a kit goes out, finished clips come back
import { canvasOf, cropFor, needsFit } from './media.js';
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
/** Somebody or something that joins the picture, drawn by the video model in the style of the picture. */
export const GUESTS = {
  'דינוזאור קטן מציץ מאחור': 'a cute small green baby dinosaur pops up behind them, looks at them with big curious eyes and smiles, and they turn to it in surprise and laugh',
  'אריה מצטרף': 'a big friendly lion with a thick golden mane walks in from the side, comes close and gently rests its head next to them, and they turn to it and smile with delight',
  'שחקני כדורגל ברקע': 'behind them two football players in red and blue shirts run in, dribble and kick a football to each other, and they turn to watch and cheer',
  'פיל קטן משפריץ מים': 'a baby elephant walks in from the side, lifts its trunk and sprays a little water into the air, and they laugh',
  'תוכי נוחת על הכתף': 'a colourful parrot flies in, lands on a shoulder and flaps its wings, and they look at it and laugh',
  'כלבלב קופץ פנימה': 'a happy puppy jumps into the picture and licks a cheek, tail wagging, and they laugh',
  'פרפרים מסביב': 'many colourful butterflies fly in and flutter around them, and one lands on a hand',
  'חד קרן וקשת בענן': 'a white unicorn with a shining mane walks in behind them while a rainbow appears in the sky',
  'דרקון קטן נושף ניצוצות': 'a cute little dragon flies in, hovers next to them and breathes out a puff of golden sparks, and they look at it amazed',
  'זיקוקים בשמיים': 'fireworks burst in the sky behind them and light their faces with changing colours',
};
export const ACTIONS = { ...TOGETHER, ...MOVES, ...GUESTS };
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
const joins = (text) => (text || '').split(/[,\n]+/).some((x) => GUESTS[x.trim()]);
export const promptFor = async (text) => `The people in this picture come to life in one continuous shot, in exactly the same visual style as the picture: ${await english(text)}. Keep every face, hairstyle, body, piece of clothing and the background exactly as in the picture. Natural speed and natural expressive motion. The camera stays almost still. No text${joins(text) ? '' : ', no new people'}, no scene change.`;

/** The photo cut to the shape the model works in, with every face inside. */
export function frameFor(m, wide, W, H) {
  const c = canvasOf(W, H), x = c.getContext('2d'), asp = W / H; x.imageSmoothingQuality = 'high';
  if (needsFit(m, asp)) { const z = Math.max(W / m.w, H / m.h) * 1.15, s = Math.min(W / m.w, H / m.h); x.filter = 'blur(40px) brightness(.85)'; x.drawImage(m.src, (W - m.w * z) / 2, (H - m.h * z) / 2, m.w * z, m.h * z); x.filter = 'none'; x.drawImage(m.src, (W - m.w * s) / 2, (H - m.h * s) / 2, m.w * s, m.h * s); return c; }
  const [cx, cy, w, h] = cropFor(m, asp); x.drawImage(m.src, (cx - w / 2) * m.w, (cy - h / 2) * m.h, w * m.w, h * m.h, 0, 0, W, H); return c;
}
export const isWide = (aspect) => aspect === '16:9' || aspect === '1:1';

export async function veoClip(m, aspect, onProgress) {
  const ai = await import('./ai.js'), wide = isWide(aspect), img = frameFor(m, wide, wide ? 1280 : 720, wide ? 720 : 1280);
  const r = await ai.generateVideo({ prompt: await promptFor(m.say), negative: 'distorted face, changed identity, extra fingers, extra limbs, morphing, text, watermark', image: img.toDataURL('image/jpeg', .93), aspectRatio: wide ? '16:9' : '9:16', onProgress });
  if (r.blob) return r.blob; if (r.url) return fetch(r.url).then((x) => x.blob());
  throw Object.assign(new Error('הקטע מוכן, אבל Google לא נתנה לדפדפן להוריד אותו ישירות. הורידו מהקישור והעלו כאן.'), { link: r.link });
}

/** Zip for the user's computer: photos, instructions and a script that runs Wan2GP on all of them. */
export async function localKit(list, aspect) {
  const wide = isWide(aspect), W = wide ? 832 : 480, H = wide ? 480 : 832, F = {}, jobs = []; let i = 0;
  for (const m of list) { const name = `${++i}_${m.id}`; F[`photos/${name}.jpg`] = await new Promise((r) => frameFor(m, wide, W, H).toBlob(r, 'image/jpeg', .95)); jobs.push({ name, what: m.say || '', prompt: await promptFor(m.say) }); }
  F['jobs.json'] = JSON.stringify({ size: `${W}x${H}`, seconds: 5, jobs }, null, 2);
  F['animate.py'] = await fetch(new URL('../tools/animate_wan2gp.py', import.meta.url)).then((r) => { if (!r.ok) throw new Error('החבילה לא נטענה. בדקו את החיבור ונסו שוב.'); return r.text(); });
  F['START.bat'] = ['@echo off', 'chcp 65001 >nul', 'cd /d "%~dp0"', 'set "W=%USERPROFILE%\\Wan2GP"', 'if not exist "%W%\\wgp.py" set /p W=Wan2GP folder: ', 'if not exist "%W%\\wgp.py" echo wgp.py was not found there. & pause & exit /b 1', 'set "PY="', 'for %%v in (venv .venv env env_venv env_uv) do if exist "%W%\\%%v\\Scripts\\python.exe" set "PY=%W%\\%%v\\Scripts\\python.exe"', 'if not defined PY echo No Python environment was found inside Wan2GP. & pause & exit /b 1', '"%PY%" animate.py "%W%"', 'pause', ''].join('\r\n');
  F['קרא אותי.txt'] = '\ufeff' + ['להחיות את התמונות במחשב שלכם, בחינם, עם Wan2GP', '', '1. מחלצים את כל הקבצים לתיקייה.', '2. סוגרים את Wan2GP אם הוא פתוח.', '3. לחיצה כפולה על START.bat. בפעם הראשונה המודל יורד מהאינטרנט (הרבה ג׳יגה־בייט).', '4. הקטעים המוכנים נשמרים בתיקייה clips.', '5. באתר, בלשונית "להחיות", לוחצים "העלאת הקטעים" ובוחרים את כולם. כל קטע נכנס למקום של התמונה שלו.', '', 'כדאי להתחיל מתמונה אחת, לראות שהכול עובד וכמה זמן זה לוקח, ואז להריץ את השאר.', 'מופיעה הודעה על NVIDIA driver? מעדכנים את מנהל ההתקן של כרטיס המסך לגרסה 580 ומעלה.', '', 'קטע לא יצא טוב? מוחקים אותו מ־clips ומריצים שוב. רק הוא ייווצר מחדש.', 'אפשר לשנות את ההוראות באנגלית בקובץ jobs.json.', '', 'Wan2GP (WanGP): https://github.com/deepbeepmeep/Wan2GP'].join('\r\n');
  return zip(F);
}
