// The interface: start screen, editor, dialogs.
import { MAX_LEN, lenFor, ASPECTS, SCENES, sceneFits, unfit, MOTIONS, TRANS, FLY, STEPS, STYLES, FX, LOOKS, FONTS, TSTYLES, EVENTS, newProject, applyEvent, autoEdit, quantize, starts, total, uid } from './model.js';
import { loadMedia, limit, analyse, makeArt, focusOf, decodeAudio } from './media.js';
import { Engine, outSize } from './engine.js';
import { musicList, musicOf, mix, tempo, best } from './audio.js';
import { exportVideo, joinInto } from './export.js';
import * as store from './store.js';
import { zip } from './zip.js';
import { ACTIONS, TOGETHER, MOVES, GUESTS, GIMMICKS, JOIN, veoClip, wanClips, localKit, hasGuest } from './live.js';
import { connect, program } from './host.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
let P = newProject(), media = new Map(), sel = 0, tab = 'live', en, t = 0, playing = false, songs = [], bpm = 0, last = null;
const form = { event: 'wedding', length: 20, aspect: '9:16', fun: 'none', style: 'ad' };
// How long things took on this device, so the next time can be told in advance: seconds for one photo, one frame, one clip
const took = (() => { let o = {}; try { o = JSON.parse(localStorage.getItem('prime-times')) || {}; } catch { /* private mode */ } return { get: (k) => o[k], add(k, v) { if (!(v > 0) || !isFinite(v)) return; o[k] = o[k] ? o[k] * .5 + v * .5 : v; try { localStorage.setItem('prime-times', JSON.stringify(o)); } catch { /* full */ } } }; })();
const span = (s) => (s < 60 ? `${Math.max(1, Math.round(s))} שניות` : `${fmt(s)} דקות`);
const count = () => [...media.values()].filter((m) => m.kind !== 'audio').length, wantLen = () => (form.length === 'fit' ? lenFor(count()) : form.length);

let toastT; function toast(m, ms = 4200) { const e = $('#toast'); e.textContent = m; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), ms); }
function busy(m) { const e = $('#busy'); e.hidden = !m; e.textContent = m || ''; }
const fail = (e) => { if (e?.name === 'AbortError') return; console.error(e); toast(e?.message && /[א-ת]/.test(e.message) ? e.message : 'משהו השתבש. נסו שוב, ואם זה חוזר, רעננו את הדף.', 7000); };
const chips = (o, cur, act, name = (v) => v) => Object.entries(o).map(([k, v]) => `<button type="button" data-act="${act}" data-v="${k}" aria-pressed="${String(cur) === k}">${esc(name(v))}</button>`).join('');

// ---------- start screen
function drawStart() {
  if (!form.set) form.length = count() > 7 ? 'fit' : 20;
  $('#events').innerHTML = chips(EVENTS, form.event, 'f-event', (e) => e.name); $('#names').placeholder = EVENTS[form.event].placeholder;
  $('#lens').innerHTML = chips({ fit: 'לפי התמונות', 10: '10 שניות', 15: '15', 20: '20', 30: '30', 45: '45', 60: 'דקה', 90: 'דקה וחצי' }, form.length, 'f-length');
  $('#funs').innerHTML = chips({ none: 'בלי', animals: 'חיות', gimmicks: 'גימיקים', all: 'הכול' }, form.fun, 'f-fun');
  $('#kinds').innerHTML = chips(STYLES, form.style, 'f-style'); const own = [...media.values()].find((m) => m.kind === 'audio'); $('#mysong').textContent = own ? `♫ ${own.name}` : '♫ לבחור שיר מהמכשיר'; $('#mysong').setAttribute('aria-pressed', !!own); $('#nosong').hidden = !own;
  $('#asps').innerHTML = chips(ASPECTS, form.aspect, 'f-aspect', (a) => a[2]);
  const ms = [...media.values()].filter((m) => m.kind !== 'audio'); $('#picked').innerHTML = ms.map((m, i) => `<div class="pick"><figure><img src="${m.thumb}" alt=""><button class="x" type="button" data-act="unpick" data-v="${m.id}" aria-label="הסרה">×</button></figure>${m.kind === 'image' ? `<label>מה קורה בתמונה ${i + 1}?<input list="acts" data-say="${m.id}" maxlength="200" value="${esc(m.say)}" placeholder="${Object.keys(ACTIONS)[i % 10]}"></label>` : '<span>קטע וידאו</span>'}</div>`).join('');
  const left = ms.filter((m) => m.kind === 'image' && !m.depth).length, fr = took.get('frame1080'), ph = took.get('photo'); $('#when').innerHTML = !ms.length ? '' : `סרטון של ${span(wantLen())} מ־${ms.length === 1 ? 'קובץ אחד' : ms.length + ' קבצים'}. ` + (ph ? `הכנת הטיוטה: בערך ${span(left * ph + 1)}` + (fr ? `, שמירה באיכות מלאה: בערך ${span(wantLen() * 30 * fr)}.` : '.') : 'בפעם הראשונה המערכת מודדת כמה זמן כל שלב לוקח במכשיר שלכם, ומציגה את ההתקדמות.');
  $('#build').textContent = ms.length ? `בניית הסרטון (${ms.length === 1 ? 'קובץ אחד' : ms.length + ' קבצים'})` : 'בניית הסרטון';
}
async function drawProjects() {
  let l = []; try { l = await store.list(); } catch { /* private mode */ } $('#mine').hidden = !l.length;
  $('#projects').innerHTML = l.map((r) => `<div class="card"><button data-act="openp" data-v="${r.id}"><img src="${esc(r.thumb || '')}" alt=""><span>${esc(r.P.names || EVENTS[r.P.event].name)}</span><small>${EVENTS[r.P.event].name}, ${Math.round(total(r.P))} שניות</small></button><button class="del" data-act="delp" data-v="${r.id}">מחיקה</button></div>`).join('');
}
let opening = Promise.resolve();      // photos still being read: the build waits for them
function take(files) { const r = opening.then(() => read(files)); opening = r.catch(() => {}); return r; }
async function read(files) {      // files -> media items
  const out = []; if (files.length + count() > 15) limit.px = 1800; for (const f of files) { if (files.length > 4) toast(`פותח תמונות, ${out.length + 1} מתוך ${files.length}`); try { const m = await loadMedia(f, f.name); media.set(m.id, m); out.push(m); } catch (e) { fail(e); } } return out;
}
let analysing = Promise.resolve();
function analyseAll(list) { analysing = analysing.then(async () => { for (const m of list) { if (!media.has(m.id) || m.kind === 'audio') continue; if (m.kind === 'video' ? m.masks === undefined && (m.of || m.dur < 9) : !m.depth || !m.faces || m.who === undefined) { busy('מנתח את התמונות לתנועת תלת־ממד'); await analyse(m, () => { dirty = true; }); } } busy(''); dirty = true; }).catch((e) => { busy(''); console.warn(e); }); return analysing; }
async function build() {
  const b0 = $('#build'); if (b0.disabled) return; b0.disabled = true; b0.textContent = 'פותח את התמונות…'; await opening; b0.disabled = false; drawStart();
  const ms = [...media.values()].filter((m) => m.kind !== 'audio'); if (!ms.length) { toast('קודם בוחרים תמונה אחת לפחות.'); $('#drop').scrollIntoView({ block: 'center' }); return; }
  const b = $('#build'), was = b.textContent; b.disabled = true; b.textContent = 'מזהה פנים ובונה…';
  try {
    P = newProject({ auto: true, event: form.event, length: wantLen(), aspect: form.aspect, names: $('#names').value.trim(), date: $('#date').value.trim() }); applyEvent(P, form.event); const song = [...media.values()].find((m) => m.kind === 'audio'); if (song) Object.assign(P, { music: song.id, musicFrom: best(song.audio, P.length) }); if (form.style) P.style = form.style;
    const T0 = performance.now(), todo = ms.filter((m) => (m.kind === 'image' ? !(m.faces && m.depth && m.who !== undefined) : m.masks === undefined && m.dur < 9)); for (const [i, m] of todo.entries()) { const s = (performance.now() - T0) / 1000, one = i ? s / i : took.get('photo'); b.textContent = `מכין תמונה ${i + 1} מתוך ${todo.length}` + (one ? `, נשארו בערך ${fmt((todo.length - i) * one + 1)}` : '…'); await analyse(m, (s) => s).catch(() => {}); }
    P.times = { draft: (performance.now() - T0) / 1000 }; if (todo.length) took.add('photo', P.times.draft / todo.length);
    if (form.fun !== 'none') cast(form.fun, photos().filter((m) => !guestOf(m)));
    await edit(true); tab = 'live'; openEditor(); toast(`הטיוטה מוכנה תוך ${span(P.times.draft)}. עכשיו אפשר להחיות את האנשים שבתמונות.`);
  } catch (e) { fail(e); } finally { b.disabled = false; b.textContent = was; }
}
async function edit(quiet) {     // run the automatic edit again
  const mu = await musicOf(P, media), r = autoEdit(P, [...media.values()].filter((m) => !m.old), mu); P.shots = r.shots; P.auto = true; sel = 0; t = 0; if (r.left > 0) setTimeout(() => toast(`${r.left} תמונות לא נכנסו לאורך הזה. האריכו את הסרטון בלשונית סגנון ולחצו על עריכה אוטומטית מחדש.`, 6500), quiet ? 4300 : 0);
}

// ---------- history and saving
let undo = [], redo = [], lastKey = '', lastAt = 0, saveT, dirty = true;
function change(fn, key = '') {      // key groups a drag of one slider into one step
  if (!key || key !== lastKey || Date.now() - lastAt > 900) { undo.push(JSON.stringify(P)); if (undo.length > 80) undo.shift(); } lastKey = key; lastAt = Date.now(); redo = []; const r = fn(); if (!/^(ribbon|fxAmt|musicVol|clipVol|sfx)/.test(key)) P.auto = false; touch(); return r;
}
function touch() { dirty = true; mixKey = ''; if (playing) restart(); $('#undo').disabled = !undo.length; $('#redo').disabled = !redo.length; $('#saved').textContent = ''; clearTimeout(saveT); saveT = setTimeout(save, 1200); }
async function save() { if (!P.shots.length) return; try { P.updated = Date.now(); await store.save(P, media, media.get(P.shots[0]?.media[0])?.thumb); $('#saved').textContent = 'נשמר'; } catch (e) { $('#saved').textContent = 'לא נשמר'; console.warn(e); } }
function step(a, b) { if (!a.length) return; b.push(JSON.stringify(P)); P = JSON.parse(a.pop()); lastKey = ''; sel = Math.min(sel, P.shots.length - 1); t = Math.min(t, total(P)); touch(); drawEditor(); }

// ---------- player
let ac, src, mixKey = '', mixed, t0 = 0, drawing = false, until = 0, cur = -1;      // until: where a short preview stops
const wait = () => new Promise((r) => requestAnimationFrame(r));
async function sound() { const k = JSON.stringify([P.shots.map((s) => [s.media[0], s.kind, s.dur, s.from, s.mute, s.trans]), P.music, P.musicVol, P.clipVol, P.sfx, P.musicFrom]); if (k !== mixKey || !mixed) { mixed = await mix(P, media).catch((e) => { console.warn(e); return null; }); mixKey = k; } return mixed; }
function stopSound() { try { src?.stop(); } catch { /* not started */ } src = null; }
async function play(_, b) {
  if (b) until = 0; if (playing) { pause(); if (b) { sel = en.at(P, t).i; marks(); drawPanel(); } return; } if (!P.shots.length) return; ac ??= new AudioContext(); ac.resume(); if (t > total(P) - .1) t = 0;
  busy('מכין את הסאונד'); const au = await sound(); await en.prepare(P, media, t).catch(fail); busy(''); playing = true; ui(); stopSound(); if (au) { src = ac.createBufferSource(); src.buffer = au; src.connect(ac.destination); src.start(0, t); } t0 = ac.currentTime - t;
}
function pause() { playing = false; stopSound(); ui(); marks(); dirty = true; }
function restart() { if (playing) { pause(); } }
function ui() { if (playing) $("#bigplay").hidden = true; $('#playb').innerHTML = playing ? '<svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zM14 5h4v14h-4z"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg>'; }
function clock() { const T = total(P); $('#clock').textContent = `${fmt(t)} / ${fmt(T + .2)}`; if (document.activeElement !== $('#seek') || playing) $('#seek').value = T ? t / T * 1000 : 0; }
async function loop() {
  for (;;) { await wait(); if ($('#editor').hidden || !en) continue;
    if (playing) { t = ac.currentTime - t0; if (until && t >= until) { t = until - .02; pause(); } else if (t >= total(P)) { t = 0; pause(); } }
    if (!playing && !dirty) continue; dirty = false; const now = t;
    try { await en.prepare(P, media, now); en.draw(P, media, now, bpm); } catch (e) { if (!drawing) fail(e); drawing = true; setTimeout(() => (drawing = false), 5000); if (playing) pause(); }
    clock(); const i = en.at(P, now).i; if (i !== cur) { cur = i; marks(); }
  }
}
function fitCanvas() {
  if (!en) return; const [w, h] = outSize(P, Math.min(720, Math.max(480, 1))); en.size(w, h); const b = $('#screen').getBoundingClientRect(), k = Math.min((b.width - 4) / w, (b.height - 4) / h), c = $('#cv'); c.style.width = Math.max(10, w * k) + 'px'; c.style.height = Math.max(10, h * k) + 'px'; dirty = true;
}
function go(i) { sel = Math.max(0, Math.min(P.shots.length - 1, i)); const s = P.shots[sel]; if (!s) return; if (playing) pause(); t = starts(P)[sel] + Math.min(s.dur * .6, s.text ? 1.5 : .8); dirty = true; marks(); drawPanel(); }

// ---------- editor
function openEditor() {
  try { en ??= new Engine($('#cv')); } catch (e) { fail(e); return; } $('#start').hidden = true; $('#editor').hidden = $('#tools').hidden = false; document.body.classList.add('edit'); undo = []; redo = []; sel = 0; t = 0; checkKey(); go(0); $('#bigplay').hidden = false; drawEditor(); touch(); analyseAll([...media.values()]); $('#demo').pause();
}
function home() { if (playing) pause(); clearTimeout(saveT); if (!$('#editor').hidden) save().then(drawProjects); $('#start').hidden = false; $('#editor').hidden = $('#tools').hidden = true; document.body.classList.remove('edit'); media = new Map(); live.st.clear(); $('#names').value = $('#date').value = ''; drawStart(); $('#demo').play().catch(() => {}); scrollTo(0, 0); }
async function drawEditor() { bpm = (await musicOf(P, media).catch(() => null))?.bpm || 0; fitCanvas(); drawStrip(); drawTabs(); drawPanel(); }
const label = (s) => (s.kind === 'scene' ? SCENES[s.scene].name : s.kind === 'clip' ? 'וידאו' : MOTIONS[s.motion]);
function drawStrip() {
  const el = $('#strip'), x = el.scrollLeft; el.innerHTML = P.shots.map((s, i) => { const m = media.get(s.media[0]); return `<button class="shot" role="option" draggable="true" data-act="pick" data-v="${i}" style="width:${Math.max(58, 26 + s.dur * 26)}px">${m ? `<img src="${m.thumb}" alt="">` : ''}${s.kind === 'scene' ? '<i>3D</i>' : ''}<span>${s.dur.toFixed(1)} ${esc(label(s))}</span></button>`; }).join('') + '<button class="add" data-act="add">הוספת תמונות</button>'; el.scrollLeft = x; marks();
}
function marks() { $$('.shot').forEach((e, i) => { const on = i === sel; e.setAttribute('aria-selected', on); e.classList.toggle('now', i === cur && playing); if (playing ? i === cur : on) { const a = e.getBoundingClientRect(), b = $('#strip').getBoundingClientRect(); if (a.left < b.left || a.right > b.right) $('#strip').scrollBy({ left: a.left < b.left ? a.left - b.left - 20 : a.right - b.right + 20 }); } }); }
const TABS = { live: 'להחיות', shot: 'שוט', text: 'כיתוב', style: 'סגנון', music: 'מוזיקה', ai: 'עוד' };
function drawTabs() { $('#tabs').innerHTML = Object.entries(TABS).map(([k, v]) => `<button class="tab" role="tab" data-act="tab" data-v="${k}" aria-selected="${k === tab}">${v}</button>`).join(''); }
const slider = (n, k, v, a, b, st, out) => `<label class="sl">${n}<input type="range" data-in="${k}" min="${a}" max="${b}" step="${st}" value="${v}"><output>${out}</output></label>`, pc = (v) => Math.round(v * 100) + '%';
function mediaRow(act, cur, kinds) { return `<div class="media">${[...media.values()].filter((m) => kinds.includes(m.kind)).map((m) => `<button data-act="${act}" data-v="${m.id}" aria-pressed="${cur === m.id}" aria-label="${esc(m.name || 'תמונה')}"><img src="${m.thumb}" alt=""></button>`).join('')}</div>`; }

const live = { engine: 'local', key: false, st: new Map(), wan: null, job: null, late: [], why: '' };      // st: photo id -> {t: text, k: 'run'|'bad'|'wait', link}
const photos = () => [...media.values()].filter((m) => m.kind === 'image'), liveOf = (id) => [...media.values()].filter((m) => m.of === id && !m.old).at(-1);
const guestOf = (m) => (m?.say || '').split(',').map((x) => x.trim()).find((x) => JOIN[x]) || '';
/** One guest to a picture: a new one takes the place of the old. */
function join(m, who) { m.say = [who, ...(m.say || '').split(',').map((x) => x.trim()).filter((x) => x && !JOIN[x])].filter(Boolean).join(', '); }
/** A different guest for every picture. */
function cast(kind, list = photos().filter((m) => !liveOf(m.id))) { const all = Object.keys(Object.assign({}, ...(kind === 'gimmicks' ? [] : Object.values(GUESTS)), ...(kind === 'animals' ? [] : Object.values(GIMMICKS)))).map((k) => [Math.random(), k]).sort((a, b) => a[0] - b[0]); list.forEach((m, i) => join(m, all[i % all.length][1])); }
const SETUP = 'https://github.com/devopsdevopshaim-wq/devops-hub/releases/download/desktop-latest/FrameStudio-Setup.exe';
/** Wan2GP: one button inside the installed program; in a browser, which cannot start programs, the program first and the kit for whoever wants it. */
function wanBox(left) {
  const n = left.length, w = live.wan, hand = `<details><summary>בלי התוכנה, עם קובץ להורדה</summary>${steps(n)}</details>`, one = took.get('wan');
  if (program?.remote) {       // a phone or a browser: the user's own computer does the work, and the clips come back here
    const why = live.why ? `<p class="st bad">${esc(live.why)}</p>` : '', kit = matchMedia('(pointer:coarse)').matches ? '' : hand;
    if (live.job) return `<p><b>המחשב שלכם עובד על התמונות.</b> כל קטע נכנס לסרטון לבד כשהוא מוכן. אם תצאו מהעמוד, הקטעים יחכו לכם עד שלוש שעות: פתחו שוב את אותו סרטון.</p><button data-act="stopwan">עצירה</button>`;
    if (!w) return '<p class="note">מחפש את המחשב שלכם…</p>';
    if (w.ready) return `<button class="main big" data-act="livewan" ${n ? '' : 'disabled'}>${n ? `להחיות ${n === 1 ? 'תמונה אחת' : n + ' תמונות'} במחשב שלי, בחינם` : 'כל התמונות חיות'}</button><p class="note" style="margin-top:8px">${n ? `המחשב מחובר. ${one ? `בערך ${span(n * one)}. ` : ''}התמונות עוברות אליו דרך השרת של אופטימוס, והקטעים חוזרים לכאן. לא סוגרים את התוכנה במחשב.` : ''}</p>${why}`;
    return `<p><b>${w.signed === false ? 'קודם מתחברים לחשבון באופטימוס.' : w.net === false ? 'אין חיבור לאינטרנט.' : w.on ? 'המחשב מחובר, אבל Wan2GP לא מוכן בו או שהוא עובד עכשיו.' : 'המחשב שלכם לא מחובר עכשיו.'}</b> מכאן לוחצים, והמחשב שלכם יוצר את התנועה. אין מה להתקין בטלפון.</p><ol class="steps"><li>במחשב פותחים את אופטימוס, גרסה 308 ומעלה, <b>באותו חשבון</b> שמחובר כאן.</li><li>מוודאים ש־Wan2GP מותקן בו ולא פתוח בחלון אחר.</li><li><button class="main" data-act="seekwan">בדיקה שוב</button></li></ol><p class="note">בלי מחשב, ישר בטלפון: באופטימוס, בלשונית AI, "🎞️ תמונה חיה 3D" נותנת תנועת עומק מהצילום עצמו.</p>${why}${kit}`;
  }
  if (program?.wan) {
    if (!w) return '<p class="note">בודק את Wan2GP במחשב…</p>';
    if (live.job) return `<p><b>Wan2GP עובד במחשב שלכם.</b> אפשר לחזור לאופטימוס ולהמשיך לעבוד. כל קטע נכנס לסרטון לבד כשהוא מוכן. לא סוגרים את התוכנה.</p><button data-act="stopwan">עצירה</button>`;
    if (!w.found) return `<p><b>לא מצאתי את Wan2GP במחשב.</b> אם הוא מותקן, בחרו את התיקייה שלו פעם אחת והתוכנה תזכור.</p><button class="main big" data-act="findwan">בחירת התיקייה של Wan2GP</button>`;
    if (!w.ready) return `<p><b>ההתקנה של Wan2GP לא שלמה.</b> פתחו את Wan2GP לבד, ודאו שהוא עולה, ונסו שוב.</p><button data-act="findwan">בחירת תיקייה אחרת</button>`;
    return `<button class="main big" data-act="livewan" ${n ? '' : 'disabled'}>${n ? `להחיות ${n === 1 ? 'תמונה אחת' : n + ' תמונות'}, בחינם` : 'כל התמונות חיות'}</button><p class="note" style="margin-top:8px">${n ? (one ? `בערך ${span(n * one)}. ` : '') + 'לחיצה אחת: הקטעים נוצרים במחשב שלכם ונכנסים לסרטון לבד. קודם אפשר לבחור למטה מה קורה בכל תמונה. אם Wan2GP פתוח, סגרו אותו.' : ''}</p>${live.why ? `<p class="st bad">${esc(live.why)}</p>` : ''}`;
  }
  return `<p><b>${program ? 'כדי שהכול יקרה כאן בלחיצה אחת, צריך לעדכן את אופטימוס.' : 'בלחיצה אחת, בתוכנה אופטימוס למחשב.'}</b> התוכנה מפעילה את Wan2GP לבד ומכניסה את הקטעים לסרטון.${program ? '' : ' דפדפן לא יכול להפעיל תוכנות במחשב, ולכן כאן יש קובץ להורדה.'}</p><p><a class="main big dl" href="${SETUP}" target="_blank" rel="noopener">${program ? 'הורדת העדכון' : 'הורדת אופטימוס ל־Windows'}</a></p>${hand}`;
}
/** Wan2GP runs on the user's computer, not on this page: say so, with the buttons in order. */
const steps = (n) => `<p><b>עכשיו לוחצים על הכפתור האדום.</b> קודם אפשר לבחור למטה מה קורה בכל תמונה ומי מצטרף אליה. היצירה עצמה רצה בחלון START.bat במחשב, לא בעמוד הזה.</p><ol class="steps"><li><button class="main big" data-act="livekit">${n ? 'הורדת החבילה למחשב' : 'הורדת החבילה שוב'}</button></li><li>לחיצה ימנית על הקובץ שירד, <b>חלץ הכול</b>. סוגרים את Wan2GP אם הוא פתוח.</li><li>בתיקייה החדשה, לחיצה כפולה על <b>START.bat</b>. אם Windows מציג חלון כחול: מידע נוסף, ואז הפעל בכל זאת.</li><li><button data-act="liveup">העלאת הקטעים מהתיקייה clips</button></li></ol>
    <details><summary>לא עובד במחשב?</summary><p class="note">הבחירה כאן לא מפעילה כלום לבד: הקטעים נוצרים בתוכנה Wan2GP שבמחשב, אחרי שמפעילים את START.bat.</p><p class="note">אם הריצה נכשלת, נפתח הקובץ report.txt, ובתחילתו כתוב בעברית מה קרה ומה עושים. הסיבות הנפוצות: מנהל התקן של NVIDIA ישן מגרסה 580, הפעלה מתוך ה־ZIP בלי לחלץ, או Wan2GP שלא מותקן.</p><p class="note">בטלפון, במק ובמחשב בלי כרטיס NVIDIA זה לא יכול לעבוד. שם נשאר Veo, בתשלום.</p></details>`;
const VIEW = {
  live() {
    const ps = photos(), left = ps.filter((m) => !liveOf(m.id)), run = [...live.st.values()].some((x) => x.k === 'run' || x.k === 'wait'), veoOn = live.engine === 'veo';
    if (!veoOn && program?.wan && !live.wan) seekWan();
    if (!ps.length) return '<p>הוסיפו תמונה מהפס שמתחת למסך כדי להחיות אותה.</p>';
    return `<h3>האנשים בתמונה קמים לחיים</h3><p class="note">כתבו מה קורה בכל תמונה. אפשר לבחור מה קורה בין הדמויות, ומי מצטרף אליהן: ${Object.values(GUESTS).flatMap(Object.keys).length} חיות ודמויות ו־${Object.values(GIMMICKS).flatMap(Object.keys).length} גימיקים שנוצרים בתוך התמונה עצמה. תנועות קטנות יוצאות הכי אמיתיות, והרעיונות מהרשימה מנוסחים כך שהמודל יבין אותם היטב.</p><h3>מי יוצר את התנועה?</h3><div class="chips">${chips({ local: (veoOn ? '' : '✓ נבחר: ') + 'Wan2GP במחשב שלי, חינם', veo: (veoOn ? '✓ נבחר: ' : '') + 'Veo של Google, בתשלום' }, live.engine, 'engine')}</div>
    <p class="note" style="margin:10px 0">${veoOn ? 'בתשלום לחשבון Google שלכם, קטע של כ־8 שניות לכל תמונה. התמונות נשלחות ל־Google, וייתכן שהיא תסרב לתמונות של ילדים.' : (program?.remote ? 'בחינם, במחשב שלכם עם Wan2GP וכרטיס NVIDIA. קטעים של 5 שניות, בגודל שהמודל למד (704), ובכרטיס מסך קטן 480. כל קטע נבדק לפני שהוא נכנס: פנים, עיניים וידיים.' : 'בחינם, והתמונות נשארות אצלכם. צריך Windows עם Wan2GP וכרטיס NVIDIA. קטעים של 5 שניות, בגודל שהמודל למד (704), ובכרטיס מסך קטן 480. כל קטע נבדק לפני שהוא נכנס: פנים, עיניים וידיים.')}</p>${veoOn ? '' : wanBox(left)}${left.length > 1 ? `<h3>דמות אחרת לכל תמונה</h3><div class="chips"><button data-act="everyone" data-v="animals">חיות</button><button data-act="everyone" data-v="gimmicks">גימיקים</button><button data-act="everyone" data-v="all">מכל הסוגים</button></div>` : ''}
    ${ps.map((m, i) => { const l = liveOf(m.id), st = live.st.get(m.id); return `<div class="box lv"><img src="${(l || m).thumb}" alt=""><div><label class="f">תמונה ${i + 1}<textarea data-say="${m.id}" rows="2" maxlength="200" placeholder="${Object.keys(ACTIONS)[i % 10]}">${esc(m.say)}</textarea></label><select data-actfor="${m.id}" aria-label="רעיונות לתנועה"><option value="">רעיונות…</option>${[['בין הדמויות', TOGETHER], ['תנועה', MOVES]].map(([n, l]) => `<optgroup label="${n}">${Object.keys(l).map((a) => `<option>${a}</option>`).join('')}</optgroup>`).join('')}</select><button data-act="who" data-v="${m.id}">${guestOf(m) ? `מצטרף: ${esc(guestOf(m))}` : 'מי מצטרף לתמונה?'}</button><p class="st ${st?.k || (l ? 'ok' : '')}" id="st-${m.id}">${esc(st?.t || (l ? 'חי ומשולב בסרטון' : 'עדיין תמונה'))}${st?.link ? ` <a href="${esc(st.link)}" target="_blank" rel="noopener">הקישור לקטע</a>` : ''}</p><div class="chips">${veoOn ? `<button data-act="liveone" data-v="${m.id}" ${st?.k === 'run' || st?.k === 'wait' ? 'disabled' : ''}>${l ? 'ליצור שוב' : 'להחיות רק אותה'}</button>` : live.wan?.ready ? `<button data-act="livewan" data-v="${m.id}" ${live.job ? 'disabled' : ''}>${l ? 'ליצור שוב' : 'להחיות רק אותה'}</button>` : ''}${l ? `<button data-act="unlive" data-v="${m.id}">חזרה לתמונה</button>` : ''}</div></div></div>`; }).join('')}
    ${veoOn ? `<label class="f">מפתח Gemini עם חיוב פעיל<input type="password" id="veok" autocomplete="off" placeholder="${live.key ? 'שמור בדפדפן הזה' : 'AIza…'}"></label><p class="note" style="margin:6px 0 12px">יוצרים ב־<a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com</a>. נשמר רק בדפדפן הזה.</p><button class="main big" data-act="liveall" ${run || !left.length ? 'disabled' : ''}>${run ? 'עובד…' : left.length ? `להחיות ${left.length === 1 ? 'תמונה אחת' : left.length + ' תמונות'}, בתשלום` : 'כל התמונות חיות'}</button>`
      : ''}`;
  },
  shot() {
    const s = P.shots[sel]; if (!s) return '<p>אין שוטים. הוסיפו תמונה מהפס שמתחת למסך.</p>'; const m = media.get(s.media[0]), f = m ? focusOf(m) : { x: .5, y: .5 };
    let h = '';
    if (s.kind !== 'clip') { h += `<h3>איך התמונה מופיעה</h3><div class="sc"><button data-act="scene" data-v="" aria-pressed="${s.kind === 'photo'}">${m ? `<img src="${m.thumb}" alt="">` : ''}על כל המסך</button>${Object.entries(SCENES).filter(([k]) => sceneFits(k, P.aspect) || k === s.scene).map(([k, v]) => `<button data-act="scene" data-v="${k}" aria-pressed="${s.kind === 'scene' && s.scene === k}"><img src="assets/plates/${k}.jpg" alt="" loading="lazy">${v.name}</button>`).join('')}</div>`; }
    if (s.kind === 'scene') { const n = SCENES[s.scene].slots; h += Array.from({ length: n }, (_, i) => `<h3>${n > 1 ? 'תמונה ' + (i + 1) : 'התמונה בסצנה'}</h3>` + mediaRow('slot' + i, s.media[i] ?? s.media[0], ['image'])).join(''); }
    if (s.kind === 'photo') { h += `<h3>תנועה</h3><div class="chips">${chips(MOTIONS, s.motion, 'motion')}</div>`; if (s.motion !== 'still') h += slider('עוצמה', 'amt', s.amt ?? 1, .3, 1.8, .05, pc(s.amt ?? 1)); if (m?.depthReal) h += slider('טשטוש רקע', 'bokeh', s.bokeh ?? .55, 0, 1.2, .05, pc(s.bokeh ?? .55)); }
    h += slider('אורך השוט', 'dur', s.dur, .5, s.kind === 'clip' ? Math.max(.5, Math.min(15, (m?.dur || 15) - (s.from || 0))) : 10, .1, s.dur.toFixed(1) + ' ש׳');
    if (s.kind === 'clip' && m) h += slider('מתחיל בשנייה', 'from', s.from || 0, 0, Math.max(0, m.dur - .5), .1, (s.from || 0).toFixed(1)) + `<label class="sw"><input type="checkbox" data-in="mute" ${s.mute ? 'checked' : ''}>בלי הקול של הקטע</label>`;
    if (sel) h += `<h3>מעבר מהשוט הקודם</h3><div class="chips">${chips(TRANS, s.trans, 'trans', (v) => v[0])}</div>`;
    if (s.kind !== 'scene' && m) h += `<h3>מה חשוב בתמונה</h3><p class="note">לחצו על המקום שחייב להישאר בתוך המסגרת.</p><button class="focus" data-act="focus"><img src="${m.thumb}" alt="" id="fimg"><b hidden id="fdot" data-x="${f.x}" data-y="${f.y}"></b></button><div class="chips" style="margin-top:10px">${chips({ auto: 'חיתוך אוטומטי', fill: 'למלא את המסך', fit: 'להראות הכול' }, s.fit || 'auto', 'fit')}</div>`;
    if (s.kind === 'photo') h += `<h3>החלפת התמונה</h3>${mediaRow('swap', s.media[0], ['image', 'video'])}`;
    return h + `<div class="acts"><button data-act="earlier" ${sel ? '' : 'disabled'}>להקדים</button><button data-act="later" ${sel < P.shots.length - 1 ? '' : 'disabled'}>לאחר</button><button data-act="dup">שכפול</button><button data-act="del">מחיקה</button></div>`;
  },
  text() {
    const s = P.shots[sel]; if (!s) return ''; const e = EVENTS[P.event], ideas = [...new Set([P.names, ...e.open, ...e.close].filter(Boolean))];
    return `<label class="f">כיתוב בשוט הזה<textarea data-in="text" maxlength="120" rows="2">${esc(s.text)}</textarea></label><div class="chips" style="margin:10px 0">${ideas.map((x) => `<button data-act="idea" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>
    <label class="f">שורה קטנה מתחת<input data-in="sub" maxlength="90" value="${esc(s.sub)}"></label><h3>מיקום</h3><div class="chips">${chips({ top: 'למעלה', center: 'באמצע', bottom: 'למטה' }, s.pos || 'bottom', 'pos')}</div>${slider('גודל', 'tsize', s.tsize || 1, .6, 1.6, .05, pc(s.tsize || 1))}
    <h3>גופן לכל הסרטון</h3><div class="chips fonts">${Object.entries(FONTS).map(([k, v]) => `<button data-act="font" data-v="${k}" aria-pressed="${P.font === k}" style="font-family:'${v[0]}'">${v[1]}</button>`).join('')}</div><h3>איך הכיתוב נכנס</h3><div class="chips">${chips(TSTYLES, P.tstyle, 'tstyle')}</div>
    <h3>צבעים</h3><p class="note">הראשון צובע את הכיתוב, כולם צובעים את הקונפטי והאורות.</p><div class="pal">${P.pal.map((c, i) => `<input type="color" data-in="pal${i}" value="${c}" aria-label="צבע ${i + 1}">`).join('')}</div>`;
  },
  style() {
    return `<h3>סוג הסרטון</h3><div class="chips">${chips(STYLES, P.style || 'fly', 'style')}</div><p class="note">בפרסומת המצלמה הולכת מהאנשים האלה לאנשים הבאים בלי חיתוך. החלפה עורכת את הסרטון מחדש.</p>${P.style === 'ad' ? slider('פס אור מעוצב', 'ribbon', P.ribbon ?? .8, 0, 1.5, .05, pc(P.ribbon ?? .8)) : ''}<h3>מראה</h3><div class="chips">${chips(LOOKS, P.look, 'look', (l) => l.name)}</div><h3>אפקט מעל התמונה</h3><div class="chips">${chips(FX, P.fx, 'fx', (f) => f[0])}</div>${P.fx === 'none' ? '' : slider('כמות', 'fxAmt', P.fxAmt, .15, 1.5, .05, pc(P.fxAmt))}
    <h3>צורה</h3><div class="chips">${chips(ASPECTS, P.aspect, 'aspect', (a) => a[2])}</div><h3>אורך הסרטון</h3>${slider('שניות', 'length', Math.round(total(P)), 5, MAX_LEN, 1, Math.round(total(P)) + '')}
    <h3>סוג האירוע</h3><p class="note">מחליף מראה, מוזיקה, צבעים וגופן.</p><div class="chips" style="margin-top:8px">${chips(EVENTS, P.event, 'event', (e) => e.name)}</div><div class="acts"><button data-act="rebuild">עריכה אוטומטית מחדש</button></div>`;
  },
  music() {
    const own = [...media.values()].filter((m) => m.kind === 'audio'), row = (id, n, d) => `<div class="song"><button data-act="music" data-v="${id}" aria-pressed="${P.music === id}">${esc(n)}<small>${esc(d)}</small></button></div>`;
    return `<button class="main big" data-act="song">♫ להוסיף שיר משלי</button><p class="note" style="margin:6px 0 12px">MP3, M4A או WAV מהמכשיר. המעברים נופלים על הקצב של השיר, והקטע החזק שלו נבחר לבד.</p>${own.length ? '<h3>השירים שלי</h3>' + own.map((m) => row(m.id, m.name, `שיר שלכם, ${m.bpm} פעימות בדקה`)).join('') : ''}<h3>מוזיקה מוכנה</h3>${songs.map((s) => row(s.id, s.name, s.desc)).join('')}${row('none', 'בלי מוזיקה', 'רק הקול של הקטעים')}
    ${own.some((m) => m.id === P.music) ? slider('מתחיל בשנייה', 'musicFrom', P.musicFrom || 0, 0, Math.max(0, Math.floor(media.get(P.music).audio.duration - 5)), 1, fmt(P.musicFrom || 0)) + '<p class="note">אם מפרסמים את הסרטון, ודאו שיש לכם זכות להשתמש בשיר.</p>' : ''}
    <h3>עוצמות</h3>${slider('מוזיקה', 'musicVol', P.musicVol, 0, 1.2, .05, pc(P.musicVol))}${slider('קול בקטעים', 'clipVol', P.clipVol, 0, 1, .05, pc(P.clipVol))}<label class="sw"><input type="checkbox" data-in="sfx" ${P.sfx ? 'checked' : ''}>צליל עדין במעברים</label><div class="acts"><button data-act="beat">יישור החיתוכים לקצב</button></div><p class="note">ששת הקטעים הולחנו במיוחד למערכת הזאת, ואפשר להשתמש בהם חופשי.</p>`;
  },
  ai() {
    const s = P.shots[sel], m = s && media.get(s.media[0]), img = m?.kind === 'image';
    return `<div class="box"><h3>זמני ההכנה</h3>${timesTable()}</div><div class="box"><h3>תמונה שהופכת לציור</h3><p>רץ במכשיר שלכם, בחינם. לוקח בין כמה שניות לדקה.</p><button data-act="art" ${img ? '' : 'disabled'}>${m?.art ? 'להפעיל בשוט הזה' : 'ליצור ציור מהתמונה'}</button></div>
    <div class="box"><h3>רינדור מלא ב־Blender</h3><p>לאיכות הגבוהה ביותר: חבילה עם הסצנה, התמונות של השוט וקובץ הפעלה. מריצים על המחשב שלכם, ומעלים לכאן את הסרטון שיצא.</p><div class="chips">${chips(SCENES, veo.scene, 'kitscene', (x) => x.name)}</div><button data-act="kit" ${img ? '' : 'disabled'}>הורדת החבילה</button></div>
    <p class="note">זיהוי הפנים, מפת העומק והסצנות פועלים כבר מעצמם, גם בלי מפתח.</p>`;
  },
};
const veo = { scene: 'wedding' };
/** What took how long in this film. */
function timesTable() {
  const T = P.times || {}, l = T.live || [], fr = took.get('frame1080'), rows = [['הכנת הטיוטה', T.draft && span(T.draft)], [l.length ? `החייאה, ${l.length === 1 ? 'קטע אחד' : l.length + ' קטעים'}` : '', l.length && `${span(l.reduce((a, b) => a + b, 0) / l.length)} לקטע`], ['שמירת הסרטון', T.save ? span(T.save) : fr ? `בערך ${span(total(P) * 30 * fr)}` : 'יימדד בשמירה הראשונה']].filter((r) => r[0] && r[1]);
  return `<table class="times">${rows.map((r) => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</table><p class="note">ב־Wan2GP הזמן תלוי בכרטיס המסך. אחרי הקטע הראשון, החלון של START.bat מציג כמה זמן נשאר לכל התמונות.</p>`;
}
function drawPanel() { const el = $('#panel'), y = el.scrollTop; el.innerHTML = VIEW[tab](); el.scrollTop = el.dataset.tab === tab ? y : 0; el.dataset.tab = tab; const i = $('#fimg'); if (i) i.complete ? dot() : (i.onload = dot); }
function box(i) { const r = i.getBoundingClientRect(), k = Math.min(r.width / i.naturalWidth, r.height / i.naturalHeight), w = i.naturalWidth * k, h = i.naturalHeight * k; return { r, w, h, x: (r.width - w) / 2, y: (r.height - h) / 2 }; }
function dot() { const i = $('#fimg'), d = $('#fdot'); if (!i || !d) return; const b = box(i); d.hidden = false; d.style.left = b.x + d.dataset.x * b.w + 'px'; d.style.top = b.y + d.dataset.y * b.h + 'px'; }
/** Keep the film inside a target length, on the beat. */
function retime(len) { const L = Math.min(MAX_LEN, len); P.length = L; P.shots.forEach((s) => (s.w = s.dur)); quantize(P.shots, L, bpm ? 60 / bpm : .5, [...media.values()]); t = Math.min(t, total(P) - .05); }
function put(ms, at = P.shots.length) {
  const add = ms.map((m, i) => ({ id: uid(), kind: m.kind === 'video' ? 'clip' : 'photo', media: [m.id], dur: m.kind === 'video' ? Math.min(5, m.dur) : 2.4, from: 0, motion: ['push', 'left', 'orbit', 'pull', 'right'][i % 5], trans: at + i ? (P.style === 'ad' ? STEPS : FLY)[(at + i - 1) % (P.style === 'ad' ? STEPS : FLY).length] : 'cut', text: '', sub: '', pos: 'bottom', amt: 1 }));
  P.shots.splice(at, 0, ...add); if (total(P) > MAX_LEN) { retime(MAX_LEN); toast('הסרטון הגיע ל־90 שניות, אז השוטים התקצרו כדי שהכול ייכנס.'); } sel = at;
}
const S = () => P.shots[sel];
const set = (o, key, full) => { change(() => Object.assign(S(), o), key); if (full !== false) drawPanel(); drawStrip(); };
const setP = (o, key) => { change(() => Object.assign(P, o), key); drawPanel(); };
const move = (d) => { change(() => { const [x] = P.shots.splice(sel, 1); sel += d; P.shots.splice(sel, 0, x); }); fixFirst(); go(sel); drawStrip(); };
const fixFirst = () => { P.shots.forEach((s, i) => { if (i && s.trans === 'cut' && i === 1) s.trans = P.style === 'ad' ? 'walk' : 'flight'; }); if (P.shots[0]) P.shots[0].trans = 'cut'; };

const ACT = {
  home, play, undo: () => step(undo, redo), redo: () => step(redo, undo),
  'f-event': (v) => { form.event = v; drawStart(); }, 'f-length': (v) => { form.length = v === 'fit' ? v : +v; form.set = true; drawStart(); }, 'f-fun': (v) => { form.fun = v; drawStart(); }, 'f-style': (v) => { form.style = v; drawStart(); }, nosong() { for (const [k, x] of media) if (x.kind === 'audio') media.delete(k); drawStart(); }, style: async (v) => { undo.push(JSON.stringify(P)); P.style = v; await edit(); touch(); drawEditor(); go(0); }, 'f-aspect': (v) => { form.aspect = v; drawStart(); },
  unpick: (v) => { media.delete(v); drawStart(); },
  async samples() { const l = ['couple', 'bride', 'sample', 'dancer', 'grandma', 'henna']; toast('טוען תמונות לדוגמה'); for (const n of l) { const b = await fetch(`assets/samples/${n}.jpg`).then((r) => r.blob()); const m = await loadMedia(b, n + '.jpg'); media.set(m.id, m); } drawStart(); $('#setup').scrollIntoView({ behavior: 'smooth' }); },
  async openp(v) { const r = await store.load(v); if (!r) return; toast('פותח את הסרטון'); media = new Map(); for (const x of r.media) { try { if (x.kind === 'audio') media.set(x.id, { ...x, audio: await decodeAudio(x.blob) }); else media.set(x.id, Object.assign(await loadMedia(x.blob, x.name, x.id, x), { say: x.say, of: x.of, old: x.old })); if (x.art) makeArt(media.get(x.id)).then(() => (dirty = true), () => {}); } catch (e) { fail(e); } } P = r.P; live.st.clear(); if (live.job?.pid === P.id) live.job.st.forEach((x, id) => live.st.set(id, x)); openEditor(); await lateClips(); if (program?.remote && !live.job) { const l = program.wan.pending().filter((x) => media.has(x) && !liveOf(x)); if (l.length) bringWan(l); } },
  delp(v, b) { if (b.dataset.sure) store.remove(v).then(drawProjects); else { b.dataset.sure = 1; b.textContent = 'למחוק?'; setTimeout(() => { b.textContent = 'מחיקה'; delete b.dataset.sure; }, 3000); } },
  tab: (v) => { tab = v; if (v === 'live') checkKey(); drawTabs(); drawPanel(); },
  who(v) { const m = media.get(v), now = guestOf(m), dl = $('#dlg'), part = (l) => Object.entries(l).map(([n, g]) => `<h3>${n}</h3><div class="chips">${Object.keys(g).map((k) => `<button data-act="join1" data-v="${v}:${esc(k)}" aria-pressed="${now === k}">${esc(k)}</button>`).join('')}</div>`).join('');
    dl.innerHTML = `<h2>מי מצטרף לתמונה?</h2><p>הדמות נוצרת בתוך התמונה, באותו סגנון ובאותו אור, ונוגעת באנשים. אחת לכל תמונה נותנת את התוצאה הנקייה ביותר.</p>${part(GUESTS)}${part(GIMMICKS)}<div class="acts">${now ? `<button data-act="join1" data-v="${v}:">בלי מצטרף</button>` : ''}<button data-act="close">סגירה</button></div>`; if (!dl.open) dl.showModal(); },
  join1(v) { const i = v.indexOf(':'); join(media.get(v.slice(0, i)), v.slice(i + 1)); $('#dlg').close(); drawPanel(); save(); },
  everyone(v) { cast(v); drawPanel(); save(); toast('לכל תמונה נבחרה דמות אחרת. אפשר להחליף, ואז לוחצים להחיות.'); },
  pick: (v) => go(+v), add: () => $('#more').click(),
  scene(v) { const s = S(), first = s.media[0]; if (!v) return set({ kind: 'photo', motion: s.motion || 'push', media: [first] }); const n = SCENES[v].slots, rest = [...media.values()].filter((m) => m.kind === 'image' && m.id !== first).map((m) => m.id); set({ kind: 'scene', scene: v, media: n > 1 ? [first, ...rest].slice(0, 3) : [first], dur: Math.max(s.dur, total(P) - s.dur + 2.6 <= MAX_LEN ? 2.6 : s.dur) }); go(sel); },
  slot0: (v) => slot(0, v), slot1: (v) => slot(1, v), slot2: (v) => slot(2, v),
  motion(v) { set({ motion: v }); if (v === 'paint' && !media.get(S().media[0])?.art) ACT.art(); }, trans: (v) => { set({ trans: v }); preview(starts(P)[sel] - .35); }, fit: (v) => set({ fit: v }), pos: (v) => set({ pos: v }), idea: (v) => { set({ text: v }); go(sel); },
  swap(v) { const m = media.get(v); set({ media: [v], kind: m.kind === 'video' ? 'clip' : 'photo', motion: S().motion || 'push', from: 0 }); },
  focus(_, b, e) { const m = media.get(S().media[0]), i = $('#fimg'), q = box(i), c = (v) => Math.min(1, Math.max(0, v)); m.focus = { x: c((e.clientX - q.r.left - q.x) / q.w), y: c((e.clientY - q.r.top - q.y) / q.h) }; change(() => {}); drawPanel(); },
  earlier: () => move(-1), later: () => move(1),
  dup() { change(() => { const c = { ...structuredClone(S()), id: uid(), text: '', sub: '' }; P.shots.splice(sel + 1, 0, c); sel++; if (sel === 1) c.trans = P.style === 'ad' ? 'walk' : 'flight'; if (total(P) > MAX_LEN) retime(MAX_LEN); }); drawStrip(); go(sel); },
  del() { if (P.shots.length < 2) return toast('צריך להישאר לפחות שוט אחד.'); change(() => { P.shots.splice(sel, 1); fixFirst(); }); drawStrip(); go(Math.min(sel, P.shots.length - 1)); toast('השוט נמחק. אפשר לבטל בחץ שלמעלה.'); },
  font: (v) => setP({ font: v }), tstyle: (v) => { setP({ tstyle: v }); preview(starts(P)[sel]); }, look: (v) => setP({ look: v }), fx: (v) => setP({ fx: v }),
  aspect: (v) => { change(() => { P.aspect = v; unfit(P.shots, v); }); drawEditor(); fitCanvas(); }, event: (v) => { change(() => applyEvent(P, v)); drawEditor(); }, rebuild: async () => { undo.push(JSON.stringify(P)); await edit(); touch(); drawEditor(); go(0); },
  async music(v) { setP({ music: v, musicFrom: 0 }); bpm = (await musicOf(P, media))?.bpm || 0; if (playing) pause(); if (v !== 'none') { until = 0; t = 0; play(); } }, song: () => $('#song').click(), beat() { if (!bpm) return toast('אין מוזיקה ליישר אליה.'); change(() => retime(total(P) + .3)); drawStrip(); toast('כל החיתוכים נופלים עכשיו על הקצב.'); },
  async art() { const m = media.get(S().media[0]), id = S().id; if (!m || m.kind !== 'image') return; toast('מצייר את התמונה'); busy('מצייר את התמונה'); try { await makeArt(m); const s = P.shots.find((x) => x.id === id); if (s) { change(() => Object.assign(s, { kind: 'photo', motion: 'paint', media: [m.id], dur: Math.max(2.4, s.dur) })); if (total(P) > MAX_LEN) retime(MAX_LEN); } drawStrip(); drawPanel(); toast('מוכן: התמונה הופכת לציור תוך כדי השוט.'); } catch (e) { console.warn(e); toast('הציור לא הצליח במכשיר הזה. ייתכן שאין מספיק זיכרון.'); } busy(''); },
 engine: (v) => { live.engine = v; drawPanel(); }, liveone: (v) => bring([v]), liveall: () => bring(photos().filter((m) => !liveOf(m.id)).map((m) => m.id)), liveup: () => $('#clips').click(),
  livewan: (v) => bringWan(v ? [v] : photos().filter((m) => !liveOf(m.id)).map((m) => m.id)), stopwan: () => program.wan.cancel(), seekwan() { live.wan = null; drawPanel(); },
  async findwan() { const r = await program.wan.choose(); if (r.ok) { live.wan = r; drawPanel(); } else if (r.error === 'not-wan') toast('זו לא התיקייה של Wan2GP. בתיקייה הנכונה נמצא הקובץ wgp.py.', 6000); },
  unlive(v) { const l = liveOf(v); change(() => { for (const s of P.shots) if (s.media[0] === l.id) Object.assign(s, { kind: 'photo', media: [v], motion: s.motion || 'push' }); }); l.old = true; drawEditor(); },
  async livekit() { const ps = photos().filter((m) => !liveOf(m.id)); toast('מכין את החבילה'); down(await localKit(ps.length ? ps : photos(), P.aspect), 'animate-photos.zip'); toast('החבילה ירדה. בפנים יש קובץ הסבר קצר.'); },
  kitscene: (v) => { veo.scene = v; drawPanel(); }, kit: blenderKit,
  export: exportDlg, join: () => joinDlg(null), close: () => $('#dlg').close(),
};
function slot(i, v) { const s = S(), a = [0, 1, 2].map((j) => s.media[j] ?? s.media[0]).slice(0, SCENES[s.scene].slots); a[i] = v; set({ media: a }); }
function preview(at) { if (playing) pause(); t = Math.max(0, at); until = Math.min(total(P) - .05, starts(P)[sel] + 1.6); play(); }

const checkKey = () => import('./ai.js').then((a) => { if (live.key !== a.hasKey()) { live.key = a.hasKey(); if (tab === 'live') drawPanel(); } }, () => {});
const say = (id, o) => { o ? live.st.set(id, o) : live.st.delete(id); if (tab === 'live' && document.activeElement?.tagName !== 'TEXTAREA') drawPanel(); else { const e = $('#st-' + id); if (e && o) e.textContent = o.t; } };
/** A finished clip takes the place of its photo; an untouched film is cut again around the living clips. */
async function alive(id, blob, quiet, strict) {
  const v = await loadMedia(blob, 'live.mp4'), old = liveOf(id), m0 = media.get(id); v.of = id;
  const r = await import('./people.js').then((p) => p.lookThrough(v, { guests: hasGuest(m0?.say), onStep: (x) => { const e = $('#st-' + id); if (e) e.textContent = `בודק פנים, עיניים וידיים, ${Math.round(x * 100)}%`; } })).catch((e) => (console.warn(e), null));
  if (r?.why) { console.info('clip check', r); if (r.good >= 2.4) { v.good = v.dur = r.good; seen.cut++; } else if (strict) return 'bad'; else toast('שימו לב: בקטע הזה נראה עיוות בפנים או בידיים. אפשר להחזיר את התמונה הרגילה בלשונית להחיות.', 7000); } if (old) old.old = true; media.set(v.id, v);
  if (P.auto) { undo.push(JSON.stringify(P)); await edit(true); touch(); } else change(() => { const s = P.shots.find((x) => x.media[0] === old?.id) || P.shots.find((x) => x.kind === 'photo' && x.media[0] === id); if (s) Object.assign(s, { kind: 'clip', media: [v.id], from: 0, mute: true, dur: Math.min(v.dur, Math.max(s.dur, 3)) }); else put([v]); if (total(P) > MAX_LEN) retime(MAX_LEN); });
  say(id); if (!quiet) { drawEditor(); go(Math.max(0, P.shots.findIndex((s) => s.media[0] === v.id))); }
}
/** For the bar of open tabs around the page (frame-studio/js/tabs.js): photos are coming to life now. */
let seen = { cut: 0 };      // how many clips were shortened by the check, for the message at the end
globalThis.clipBusy = () => !!live.job || [...live.st.values()].some((x) => x.k !== 'bad');
/** Clips that were finished while their film was closed. */
async function lateClips() { const l = live.late.filter((x) => isHere(P.id, x.id) && x.pid === P.id); if (!l.length) return; live.late = live.late.filter((x) => !l.includes(x)); for (const x of l) await alive(x.id, x.blob, true).catch(fail); await drawEditor(); toast('הקטעים שהוכנו בינתיים נכנסו לסרטון.'); }
async function seekWan() { if (live.seek) return; live.seek = true; try { live.wan = await program.wan.status(); } catch (e) { console.warn(e); live.wan = { found: false }; } live.seek = false; if (tab === 'live' && !$('#editor').hidden) drawPanel(); }
/** The film a clip belongs to is open right now. After going back to the list the photos are gone, so the clip waits in live.late. */
const isHere = (pid, id) => P?.id === pid && media.has(id);
async function bringWan(ids) {      // the installed program: Wan2GP makes them one after the other, each goes into the film when it is ready
  const pid = P.id, list = ids.map((id) => media.get(id)).filter(Boolean); if (live.job || !list.length) return;
  const st = new Map(list.map((m) => [m.id, { k: 'wait', t: 'מחכה לתורה' }])), job = live.job = { pid, st }; live.why = ''; st.forEach((x, id) => live.st.set(id, x)); drawPanel();
  let cur = list[0].id, t2 = 0, ok = 0, chain = Promise.resolve();
  const tell = (id, t, k = 'run') => { const x = { k, t }; st.set(id, x); if (P?.id === pid) { live.st.set(id, x); const e = $('#st-' + id); if (e) { e.textContent = t; e.className = 'st ' + k; } } };
  tell(cur, program.remote ? 'נשלח למחשב' : 'מתחיל, בהתחלה זה לוקח כחצי דקה');
  const redo = []; seen = { cut: 0 }; let round = 0, kept = 0;
  const asp = P.aspect, once = (todo) => wanClips(program.wan, todo, asp, (e, id) => {
      if (e.k === 'start') { cur = id; t2 = performance.now(); tell(id, 'טוען את המודל'); program.progress?.((e.n - 1) / e.of); }
      else if (e.k === 'off') tell(id, 'המחשב לא עונה. ממשיך כשהוא יחזור'); else if (e.k === 'queue') tell(id, 'מחכה לתורה במחשב', 'wait');
      else if (e.k === 'load') tell(cur, 'טוען את המודל'); else if (e.k === 'download') tell(cur, `מוריד את המודל, רק בפעם הראשונה: ${e.pct}%`);
      else if (e.k === 'step') tell(cur, e.pct < 100 ? `יוצר את התנועה, ${e.pct}%` : 'משלים את הקטע'); else if (e.k === 'failed') tell(id, 'לא הצליח. נסו שוב.', 'bad');
      else if (e.k === 'clip') { const d = (performance.now() - t2) / 1000; took.add('wan', d); ok++; st.delete(id);
        chain = chain.then(async () => { if (!isHere(pid, id)) { live.late.push({ pid, id, blob: e.blob }); return; } if (await alive(id, e.blob, true, true) === 'bad') { ok--; const m = media.get(id); if (round) { kept++; tell(id, 'יצא לא מדויק פעמיים, אז נשארה התמונה עצמה עם תנועת מצלמה. אפשר לנסות תנועה אחרת.', 'bad'); } else { m.calm = true; redo.push(m); tell(id, 'יצא לא מדויק. מכין שוב, בתנועה עדינה יותר', 'wait'); } return; } P.times = { ...P.times, live: [...(P.times?.live || []), d] }; }).catch((x) => { console.warn(x); tell(id, 'הקטע נוצר, אבל לא נפתח כאן. נסו שוב.', 'bad'); }); }
    });
  let r; try { r = await once(list); await chain; if (redo.length && r.error !== 'stopped') { round = 1; const r2 = await once(redo); if (r2.error === 'stopped') r = r2; } } catch (e) { console.warn(e); r = { ok: false }; }
  await chain; for (const m of redo) delete m.calm; live.job = null; program.progress?.(-1); st.forEach((x, id) => { if (x.k !== 'bad' && P?.id === pid) live.st.delete(id); });
  if (!r.ok && r.error !== 'stopped') { live.why = (r.why || 'Wan2GP לא סיים. בדקו שהוא עולה לבד, ונסו שוב.').replace(/מריצים שוב את START\.bat/g, 'לוחצים שוב על הכפתור'); console.warn(r.error, r.detail); }
  if (ok) program.notify?.('הסרטון שלכם', ok === 1 ? 'התמונה קמה לחיים.' : `${ok} תמונות קמו לחיים.`);
  if (P?.id !== pid || !media.size) return; await drawEditor(); if (ok) go(0); toast(r.error === 'stopped' ? 'נעצר. מה שכבר הוכן נשאר בסרטון.' : ok ? (ok === 1 ? 'התמונה קמה לחיים ונכנסה לסרטון.' : `${ok} תמונות קמו לחיים ונכנסו לסרטון.`) + (seen.cut ? ` ב־${seen.cut} מהן נחתך סוף שיצא לא מדויק.` : '') + (kept ? ` ${kept} נשארו תמונה רגילה, כי הקטע יצא מעוות פעמיים.` : '') : kept ? 'הקטעים יצאו מעוותים פעמיים, אז נשארו התמונות עצמן.' : 'לא נוצר קטע. ההסבר ליד הכפתור.', 8000);
}
async function bring(ids) {      // two at a time, each photo on its own: one failure does not stop the rest
  const k = $('#veok')?.value.trim(), ai = await import('./ai.js'); if (k) ai.saveSettings({ apiKey: k }); live.key = ai.hasKey(); if (!live.key) return toast('צריך מפתח Gemini עם חיוב פעיל. מדביקים אותו בשדה שמעל הכפתור.', 6000);
  const pid = P.id, q = [...ids]; q.forEach((id) => live.st.set(id, { k: 'wait', t: 'מחכה לתורה' })); drawPanel(); let ok = 0;
  const work = async () => { for (let id; (id = q.shift());) { const t2 = performance.now(), m = media.get(id); if (!m || !isHere(pid, id)) return; say(id, { k: 'run', t: 'Veo מתחיל' });
    try { const b = await veoClip(m, P.aspect, (n) => { if (P.id === pid) { const x = { k: 'run', t: `Veo עובד, ${fmt(n)}` + (took.get('veo') > n ? ` מתוך בערך ${fmt(took.get('veo'))}` : '') }; live.st.set(id, x); const e = $('#st-' + id); if (e) e.textContent = x.t; } }); if (!isHere(pid, id)) { live.late.push({ pid, id, blob: b }); return; } await alive(id, b, true); ok++; const d = (performance.now() - t2) / 1000; took.add('veo', d); P.times = { ...P.times, live: [...(P.times?.live || []), d] }; }
    catch (e) { console.warn(e); if (P.id === pid) say(id, { k: 'bad', t: e.message && /[א-ת]/.test(e.message) ? e.message : 'לא הצליח. נסו שוב.', link: e.link }); if (['nokey', 'badkey', 'denied', 'billing', 'quota'].includes(e.code)) for (const x of q.splice(0)) say(x, null); } } };
  await Promise.all([work(), work()]); if (P.id !== pid) return; await drawEditor(); if (ok) { go(0); toast(ok === 1 ? 'התמונה קמה לחיים ונכנסה לסרטון.' : `${ok} תמונות קמו לחיים ונכנסו לסרטון.`); }
}
const down = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
async function blenderKit() {
  try {
    const n = SCENES[veo.scene].slots, first = S().media[0], ids = [first, ...[...media.values()].filter((m) => m.kind === 'image' && m.id !== first).map((m) => m.id)].slice(0, n), names = ids.map((_, i) => `photo${i + 1}.jpg`), asp = P.aspect === '16:9' || P.aspect === '1:1' ? '16x9' : '9x16';
    const get = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error('הקבצים של Blender לא נטענו. בדקו את החיבור ונסו שוב.'); return r.blob(); }), args = `-b --factory-startup --python event_scenes.py -- --scene ${veo.scene} --aspect ${asp} --photos ${names.join(' ')} --out out`, F = {};
    [F['event_scenes.py'], F['apartment.exr']] = await Promise.all([get('blender/event_scenes.py'), get('blender/apartment.exr')]);
    for (let i = 0; i < ids.length; i++) F[names[i]] = await new Promise((r) => media.get(ids[i]).src.toBlob(r, 'image/jpeg', .94));
    F['render.bat'] = ['@echo off', 'cd /d "%~dp0"', 'set "B="', 'for /d %%d in ("%ProgramFiles%\\Blender Foundation\\Blender*") do if exist "%%d\\blender.exe" set "B=%%d\\blender.exe"', 'if not defined B where blender >nul 2>nul && set "B=blender"', 'if not defined B echo Blender not found. Install it from blender.org and run again. & pause & exit /b 1', `"%B%" ${args}`, 'if exist out\\' + veo.scene + '.mp4 (start "" out) else echo The render did not finish. See the messages above.', 'pause', ''].join('\r\n');
    F['render.sh'] = `#!/bin/sh\ncd "$(dirname "$0")" && blender ${args}\n`;
    F['קרא אותי.txt'] = ['\ufeffרינדור הסצנה "' + SCENES[veo.scene].name + '" ב־Blender', '', '1. מחלצים את כל הקבצים לתיקייה.', '2. מתקינים Blender 4.2 ומעלה מ־blender.org, אם אין.', '3. לחיצה כפולה על render.bat. במק או בלינוקס: render.sh.', `4. בסוף נוצר out\\${veo.scene}.mp4. באתר לוחצים "הוספת תמונות" ובוחרים אותו.`, '', 'הרינדור משתמש בכרטיס המסך אם יש. אם עצרתם באמצע, הפעלה חוזרת ממשיכה מאותו מקום.', 'החלפת תמונות: מוחקים את התיקייה out ומריצים שוב.'].join('\r\n');
    down(await zip(F), `blender-${veo.scene}.zip`); toast('החבילה ירדה. בפנים יש קובץ הסבר קצר.');
  } catch (e) { fail(e); }
}

// ---------- export and join
const dlg = $('#dlg'); let abort; dlg.addEventListener('close', () => { abort?.abort(); abort = null; $$('video', dlg).forEach((v) => { v.pause(); URL.revokeObjectURL(v.src); }); });
const fileName = (ext) => `${(P.names || EVENTS[P.event].name).replace(/[\\/:*?"<>|\n]+/g, ' ').trim()}.${ext}`;
const guess = () => { const a = took.get('frame1080'), b = took.get('frame720'); return a || b ? `כמה זמן זה ייקח: ${[a && `איכות מלאה בערך ${span(total(P) * 30 * a)}`, b && `720 בערך ${span(total(P) * 30 * b)}`].filter(Boolean).join(', ')}.` : 'בשמירה הראשונה יוצג תוך כדי כמה זמן נשאר.'; };
function exportDlg() {
  if (playing) pause(); dlg.innerHTML = `<h2>שמירת הסרטון</h2><p>${Math.round(total(P))} שניות, ${ASPECTS[P.aspect][2]}. הקובץ נוצר במכשיר שלכם; השאירו את הלשונית פתוחה עד הסוף.</p><p id="guess" class="note">${guess()}</p><div class="acts"><button class="main" data-act="run" data-v="1080">איכות מלאה (1080)</button><button data-act="run" data-v="720">מהיר וקטן (720)</button><button data-act="poster">תמונה מהרגע הזה</button><button data-act="close">חזרה</button></div>`; dlg.showModal();
}
ACT.poster = async () => { const cv = document.createElement('canvas'), e2 = new Engine(cv); try { e2.size(...outSize(P, 1080)); await e2.prepare(P, media, t); e2.draw(P, media, t, 0); down(await new Promise((r) => cv.toBlob(r, 'image/jpeg', .93)), fileName('jpg')); } catch (e) { fail(e); } e2.close(); };
function progress(title) { dlg.innerHTML = `<h2>${title}</h2><progress max="1" value="0"></progress><p id="eta" role="status">מתחיל…</p><button data-act="close">ביטול</button>`; const t1 = performance.now(); return (p) => { const b = $('progress', dlg); if (!b) return; b.value = p; const s = (performance.now() - t1) / 1000; $('#eta').textContent = `${Math.floor(p * 100)}%` + (p > .06 && p < 1 ? `, נשארו בערך ${fmt(s / p * (1 - p) + 1)}` : ''); }; }
function result(r, name, extra = '') {
  last = r; const u = URL.createObjectURL(r.blob), f = new File([r.blob], name, { type: r.blob.type }), share = navigator.canShare?.({ files: [f] });
  dlg.innerHTML = `<h2>מוכן</h2><video src="${u}" controls playsinline></video><p>${r.W}×${r.H}, ${(r.blob.size / 1e6).toFixed(1)} מ״ב, ${r.ext.toUpperCase()}${r.took ? `, הוכן תוך ${span(r.took)}` : ''}${r.audio === 'opus' && r.ext === 'mp4' ? '. הסאונד בקידוד Opus; אם נגן ישן שותק, ייצאו מ־Chrome או Edge' : ''}</p><div class="acts"><button class="main" id="dl">הורדה</button>${share ? '<button id="sh">שיתוף</button>' : ''}${extra}<button data-act="close">סגירה</button></div>`;
  $('#dl').onclick = () => down(r.blob, name); if (share) $('#sh').onclick = () => navigator.share({ files: [f] }).catch(() => {});
}
ACT.run = async (v) => { const on = progress('יוצר את הסרטון'); abort = new AbortController(); const a = abort; try { await analysing; const t2 = performance.now(), r = await exportVideo(P, media, { short: +v, onProgress: on, signal: a.signal }); if (a.signal.aborted) return; abort = null; r.took = (performance.now() - t2) / 1000; took.add('frame' + v, r.took / (r.dur * 30)); P.times = { ...P.times, save: r.took }; touch(); result(r, fileName(r.ext), '<button data-act="joinlast">שילוב בסרטון האירוע</button>'); } catch (e) { if (e.name !== 'AbortError') { dlg.close(); fail(e); } } };
ACT.joinlast = () => joinDlg(last);
function joinDlg(clip) {
  let long = null, short = clip?.blob || null; dlg.innerHTML = `<h2>שילוב בסרטון האירוע</h2>${short ? '' : '<label class="f">הקליפ הקצר<input type="file" id="jc" accept="video/*"></label><br>'}<label class="f">הסרטון של האירוע (עד 10 דקות)<input type="file" id="jl" accept="video/*"></label><div id="jp" hidden><br><video id="jv" controls playsinline></video><p>איפה לשלב? אפשר להריץ את הסרטון לרגע הנכון ולעצור. אם הקליפ בצורה אחרת, השוליים מתמלאים ברקע מטושטש.</p><div class="acts"><button data-j="0">בפתיחה</button><button data-j="now">ברגע שבו עצרתי</button><button data-j="end">בסוף</button></div></div><div class="acts"><button data-act="close">ביטול</button></div>`; if (!dlg.open) dlg.showModal();
  const ready = () => { $('#jp').hidden = !(long && short); }; const jc = $('#jc'); if (jc) jc.onchange = () => { short = jc.files[0]; ready(); };
  $('#jl').onchange = (e) => { long = e.target.files[0]; if (long) $('#jv').src = URL.createObjectURL(long); ready(); };
  $$('[data-j]', dlg).forEach((b) => (b.onclick = async () => { const v = $('#jv'), at = b.dataset.j === '0' ? 0 : b.dataset.j === 'end' ? 1e9 : v.currentTime; v.pause(); const on = progress('מחבר את הסרטונים'); abort = new AbortController(); const a = abort; try { const r = await joinInto(long, short, { at, onProgress: on, signal: a.signal }); abort = null; result(r, long.name.replace(/\.\w+$/, '') + ' עם הקליפ.' + r.ext); } catch (e) { if (e.name !== 'AbortError') { dlg.close(); fail(e); } } }));
}

// ---------- events
document.addEventListener('input', (e) => { const m = media.get(e.target.dataset.say); if (m) { m.say = e.target.value; if (!$('#editor').hidden) { clearTimeout(saveT); saveT = setTimeout(save, 1200); } } });
document.addEventListener('change', (e) => { const m = media.get(e.target.dataset.actfor); if (m && e.target.value) { m.say = [m.say, e.target.value].filter(Boolean).join(', '); drawPanel(); clearTimeout(saveT); saveT = setTimeout(save, 1200); } });
$('#acts').innerHTML = Object.keys(ACTIONS).map((a) => `<option value="${a}">`).join('');
$('#clips').addEventListener('change', async (e) => { const f = [...e.target.files]; e.target.value = ''; let n = 0; const lost = []; const open = photos().filter((m) => !liveOf(m.id)).map((m) => m.id);
  for (const x of f) { const id = photos().find((m) => x.name.includes('_' + m.id))?.id || (f.length === 1 && open.length === 1 ? open[0] : null); if (!id) { lost.push(x); continue; } try { await alive(id, x, true); n++; } catch (err) { fail(err); } }
  if (lost.length) { const ms = await take(lost); if (ms.length) change(() => put(ms)); } await drawEditor(); go(0); if (n || lost.length) toast(n ? (n === 1 ? 'הקטע החי נכנס לסרטון.' : `${n} קטעים חיים נכנסו לסרטון.`) : 'הקטעים נוספו בסוף הסרטון, כי השם שלהם לא מתאים לתמונה.', 6000); });
document.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (!b || b.disabled) return; if (b.tagName === 'A') e.preventDefault(); const r = ACT[b.dataset.act]?.(b.dataset.v, b, e); r?.catch?.(fail); });
$('#panel').addEventListener('input', (e) => {
  const k = e.target.dataset.in, v = e.target.type === 'checkbox' ? e.target.checked : e.target.type === 'range' ? +e.target.value : e.target.value; if (!k) return; const out = e.target.parentNode.querySelector('output'), key = k + sel, s = S();
  if (k === 'length') { change(() => retime(v), key); out.textContent = Math.round(total(P)); drawStrip(); return; }
  if (k === 'dur') { const room = MAX_LEN - (total(P) - s.dur), d = Math.min(v, room); change(() => (s.dur = Math.max(.5, d)), key); if (v > room + .05) toast('הגעתם ל־90 שניות. קצרו שוט אחר כדי להאריך את זה.'); out.textContent = s.dur.toFixed(1) + ' ש׳'; drawStrip(); return; }
  if (['ribbon', 'fxAmt', 'musicVol', 'clipVol', 'sfx', 'musicFrom'].includes(k)) { change(() => (P[k] = v), key); if (out) out.textContent = k === 'musicFrom' ? fmt(v) : pc(v); return; }
  if (k.startsWith('pal')) { change(() => (P.pal[+k[3]] = v), key); return; }
  change(() => { s[k] = v; if (k === 'from') s.dur = Math.min(s.dur, media.get(s.media[0]).dur - v); }, key); if (out) out.textContent = k === 'from' ? v.toFixed(1) : pc(v); if (k === 'text' || k === 'sub') { const i = starts(P)[sel]; if (t < i + 1.4 || t > i + s.dur - .4) t = i + Math.min(s.dur * .6, 1.6); }
});
$('#seek').addEventListener('input', (e) => { if (playing) pause(); t = e.target.value / 1000 * Math.max(0, total(P) - .02); dirty = true; const i = en.at(P, t).i; if (i !== sel) { sel = i; marks(); if (tab !== 'style' && tab !== 'music') drawPanel(); } });
$('#setup').addEventListener('submit', (e) => { e.preventDefault(); build(); });
$('#files').addEventListener('change', async (e) => { await take([...e.target.files]); e.target.value = ''; drawStart(); });
$('#more').addEventListener('change', async (e) => { const f = [...e.target.files]; e.target.value = ''; const ms = await take(f); if (!ms.length) return; change(() => put(ms, sel + 1)); drawStrip(); go(sel); analyseAll(ms); });
$('#song').addEventListener('change', async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; let done; opening = Promise.all([opening, new Promise((r) => (done = r))]); try { const audio = await decodeAudio(f), m = { id: uid(), kind: 'audio', name: f.name.replace(/\.\w+$/, ''), blob: f, audio, bpm: Math.round(tempo(audio)) }; for (const [k, x] of media) if (x.kind === 'audio' && $('#editor').hidden) media.delete(k); media.set(m.id, m); if ($('#editor').hidden) { drawStart(); toast('השיר ייכנס לסרטון, והמעברים ייפלו על הקצב שלו.'); return; } change(() => { Object.assign(P, { music: m.id, musicFrom: best(audio, total(P)) }); bpm = m.bpm; retime(total(P) + .3); }); drawPanel(); drawStrip(); toast(`השיר נוסף, בערך ${m.bpm} פעימות בדקה, והמעברים הותאמו לקצב.`); } catch { toast('לא הצלחתי לפתוח את קובץ השמע. נסו MP3 או M4A.'); } finally { done(); } });
const isFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
addEventListener('dragover', (e) => { if (isFiles(e)) { e.preventDefault(); $('#drop').classList.add('over'); } }); addEventListener('dragleave', () => $('#drop').classList.remove('over'));
addEventListener('drop', async (e) => { if (!isFiles(e)) return; e.preventDefault(); $('#drop').classList.remove('over'); const f = [...e.dataTransfer.files]; const ms = await take(f); if ($('#editor').hidden) drawStart(); else if (ms.length) { change(() => put(ms, sel + 1)); drawStrip(); go(sel); analyseAll(ms); } });
let from = -1; $('#strip').addEventListener('dragstart', (e) => { const b = e.target.closest('.shot'); if (!b) return; from = +b.dataset.v; b.classList.add('drag'); e.dataTransfer.setData('text/plain', 'shot'); });
$('#strip').addEventListener('dragover', (e) => { if (from >= 0) e.preventDefault(); }); $('#strip').addEventListener('dragend', () => { from = -1; $$('.drag').forEach((x) => x.classList.remove('drag')); });
$('#strip').addEventListener('drop', (e) => { const b = e.target.closest('.shot'); if (from < 0 || !b) return; e.preventDefault(); const to = +b.dataset.v; if (to !== from) { sel = from; move(to - from); } from = -1; });
addEventListener('keydown', (e) => { if ($('#editor').hidden || dlg.open || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target.type !== 'range') return; const z = e.ctrlKey || e.metaKey; if (e.code === 'Space' && e.target.tagName !== 'BUTTON') { e.preventDefault(); play(null, 1); } else if (z && e.code === 'KeyZ') { e.preventDefault(); e.shiftKey ? ACT.redo() : ACT.undo(); } else if (z && e.code === 'KeyY') { e.preventDefault(); ACT.redo(); } else if (e.code === 'Delete') ACT.del(); });
new ResizeObserver(fitCanvas).observe($('#screen')); addEventListener('pagehide', save);
document.fonts.load('700 40px Assistant', 'א'); for (const [f] of Object.values(FONTS)) document.fonts.load(`700 40px "${f}"`, 'אב').then(() => (dirty = true), () => {});
musicList().then((l) => { songs = l; if (tab === 'music') drawPanel(); }, () => {}); drawStart(); drawProjects(); loop();
connect(async (f) => { await take(f); drawStart(); }); addEventListener('host-hidden', () => { if (playing) pause(); $('#demo').pause(); save(); });
{ const early = globalThis.early; if (early) early.on = false; globalThis.early = null;      // what was chosen and pressed before this file had come (studio.html)
  if ($('#song').files.length) $('#song').dispatchEvent(new Event('change')); if ($('#files').files.length) $('#files').dispatchEvent(new Event('change')); if (early?.build) build().catch(fail); }
if (location.hash === '#test') globalThis.PC = { get P() { return P; }, set P(v) { P = v; }, get media() { return media; }, get en() { return en; }, exportVideo, joinInto, analyse, makeArt, get analysing() { return analysing; }, seek(x) { t = x; dirty = true; }, drawEditor, loadMedia };
