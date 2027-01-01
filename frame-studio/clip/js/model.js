// What a project is, the event presets, and the automatic edit.
export const MAX_LEN = 90;
/** A length that gives every photo its moment. */
export const lenFor = (n) => Math.min(MAX_LEN, Math.max(10, Math.ceil((n * 2.6 + 3) / 5) * 5));
export const ASPECTS = { '9:16': [1080, 1920, 'סטורי / רילס'], '4:5': [1080, 1350, 'פוסט'], '1:1': [1080, 1080, 'ריבוע'], '16:9': [1920, 1080, 'מסך ויוטיוב'] };
/** Scenes that also have a landscape background (used for 16:9 and 1:1). */
const WIDE = ['wedding', 'birthday'];
export const sceneFits = (k, aspect) => !['16:9', '1:1'].includes(aspect) || WIDE.includes(k);
export const SCENES = {
  wedding: { name: 'טבעות ונרות', slots: 1 }, polaroid: { name: 'תמונות על השולחן', slots: 3 }, gallery: { name: 'קיר גלריה', slots: 3 },
  birthday: { name: 'בלונים וקונפטי', slots: 1 }, stage: { name: 'במה ואורות', slots: 1 },
};
export const MOTIONS = { push: 'התקרבות', pull: 'התרחקות', left: 'תנועה שמאלה', right: 'תנועה ימינה', rise: 'עלייה', orbit: 'סיבוב סביב הדמות', face: 'קלוז־אפ לפנים', still: 'סטטי', paint: 'הופך לציור' };
export const TRANS = { walk: ['הולכים ימינה לאנשים הבאים', 10], walkl: ['הולכים שמאלה לאנשים הבאים', 10], dive: ['נכנסים קדימה בין האנשים', 10], corner: ['סביב הפינה', 9], crane: ['עגורן', 9], flight: ['מעוף', 9], through: ['דרך התמונה', 9], swoop: ['נחיתה', 9], glide: ['נסיעה הצידה', 8], cut: ['חיתוך', 0], fade: ['עמעום', 1], flash: ['הבזק', 2], zoom: ['זום', 3], slide: ['החלקה', 4], light: ['פס אור', 5], depth: ['לפי עומק', 6], iris: ['עיגול', 7] };
/** One continuous camera from people to people (the commercial style): direction x, y and how much it goes forward. */
export const WALKS = { walk: [1, 0, 0], walkl: [-1, 0, 0], dive: [0, 0, 1] };
export const STEPS = ['walk', 'walk', 'dive', 'walkl', 'walkl', 'dive'];
const ALONG = { walk: 'right', walkl: 'left', dive: 'push' };      // inside a shot the camera goes on the way it came in
export const STYLES = { ad: 'פרסומת: מצלמה אחת רציפה', fly: 'תמונות שהמצלמה עפה ביניהן' };
/** The order of the camera moves in an automatic film. */
export const FLY = ['flight', 'corner', 'through', 'crane', 'swoop'];
export const FX = { none: ['ללא', 0], confetti: ['קונפטי', 1], petals: ['עלי כותרת', 2], hearts: ['לבבות', 3], gold: ['נצנוצי זהב', 4], bokeh: ['בוקה', 5], snow: ['פתיתים', 6], lights: ['אורות', 7] };
// temp, tint, contrast, sat | lift, gamma, split, - | glow, leak, grain, vignette, pulse, bars
export const LOOKS = {
  natural: { name: 'טבעי', a: [.1, 0, .12, 1.04], b: [0, .98, 0, 0], glow: 0, leak: 0, grain: .02, vig: .12 },
  romantic: { name: 'רומנטי', a: [.55, .1, .1, .98], b: [.025, .93, .25, 0], glow: .55, leak: .16, grain: .025, vig: .22 },
  film: { name: 'סרט צילום', a: [.35, .1, .22, .9], b: [.05, .97, .6, 0], glow: .2, leak: .3, grain: .075, vig: .3 },
  cinema: { name: 'קולנועי', a: [-.05, 0, .5, .95], b: [.01, 1.02, 1, 0], glow: .15, leak: 0, grain: .035, vig: .38 },
  party: { name: 'מסיבה', a: [0, 0, .42, 1.25], b: [0, .95, .2, 0], glow: .4, leak: .12, grain: .02, vig: .28, pulse: 1 },
  fresh: { name: 'בהיר ורענן', a: [.05, 0, .08, 1.12], b: [.02, .86, 0, 0], glow: .22, leak: 0, grain: .01, vig: 0 },
  gold: { name: 'זהב', a: [.9, .15, .3, .92], b: [.015, .97, .5, 0], glow: .4, leak: .18, grain: .03, vig: .32 },
  bw: { name: 'שחור־לבן', a: [0, 0, .42, 0], b: [.02, .97, 0, 0], glow: .15, leak: 0, grain: .06, vig: .32 },
};
export const FONTS = { suez: ['Suez One', 'סואץ'], frank: ['Frank Ruhl Libre', 'פרנק־רוהל'], karantina: ['Karantina', 'קרנטינה'], hand: ['Gveret Levin', 'כתב יד'], bellefair: ['Bellefair', 'בלפייר'], fredoka: ['Fredoka', 'פרדוקה'], assistant: ['Assistant', 'אסיסטנט'] };
export const TSTYLES = { rise: 'מילים עולות', reveal: 'כתיבה', pop: 'קפיצה', soft: 'עמעום' };

const E = (name, scene, music, look, fx, font, tstyle, pal, open, close, trans, placeholder) => ({ name, scene, music, look, fx, font, tstyle, pal, open, close, trans, placeholder });
export const EVENTS = {
  wedding: E('חתונה', ['wedding', 'polaroid', 'gallery'], 'romantic', 'romantic', 'petals', 'frank', 'rise', ['#e8c27a', '#f3b7b5', '#fff1e6', '#c98a5a'], ['מתחתנים', 'היום שלנו'], ['בשעה טובה', 'נתראה מתחת לחופה', 'תודה שחגגתם איתנו'], ['fade', 'light', 'depth'], 'נועה ואורי'),
  henna: E('חינה', ['polaroid', 'stage', 'wedding'], 'hafla', 'gold', 'gold', 'suez', 'pop', ['#f0b429', '#c8203f', '#ffdf8a', '#7a1f3d'], ['ערב חינה', 'חוגגים חינה'], ['מזל טוב', 'בואו לשמוח איתנו', 'איזה ערב היה לנו'], ['flash', 'zoom', 'slide'], 'מיכל ודניאל'),
  engagement: E('אירוסין', ['wedding', 'polaroid', 'gallery'], 'nostalgia', 'film', 'hearts', 'hand', 'reveal', ['#e2576a', '#f7a9a8', '#ffd9c7', '#b8324a'], ['התארסנו', 'היא אמרה כן'], ['מזל טוב', 'מתחילים לספור את הימים'], ['fade', 'light', 'iris'], 'שירה ועידן'),
  barmitzvah: E('בר מצווה', ['stage', 'gallery', 'polaroid'], 'epic', 'cinema', 'gold', 'karantina', 'pop', ['#4f8dff', '#ffc542', '#ffffff', '#1f4fd1'], ['בר מצווה', 'היום אני גבר'], ['מזל טוב', 'נתראה באירוע', 'תודה שהייתם איתנו'], ['zoom', 'flash', 'slide'], 'איתי בן 13'),
  batmitzvah: E('בת מצווה', ['birthday', 'stage', 'polaroid'], 'party', 'party', 'confetti', 'fredoka', 'pop', ['#ff5fa2', '#9b6bff', '#ffd23f', '#3ec6e0'], ['בת מצווה', 'הערב שלי'], ['מזל טוב', 'מחכה לכם על הרחבה', 'היה מושלם'], ['zoom', 'flash', 'iris'], 'מאיה בת 12'),
  birthday: E('יום הולדת', ['birthday', 'polaroid', 'stage'], 'sweet', 'fresh', 'confetti', 'fredoka', 'pop', ['#ff5d73', '#ffcf3f', '#3fb8c9', '#8b6cf0'], ['יום הולדת שמח', 'חוגגים'], ['מזל טוב', 'בואו לחגוג איתנו'], ['iris', 'zoom', 'slide'], 'רוני חוגגת 5'),
  brit: E('ברית', ['gallery', 'polaroid', 'birthday'], 'sweet', 'fresh', 'bokeh', 'bellefair', 'soft', ['#8fbfe0', '#d6e9f5', '#ffffff', '#5d93bb'], ['ברוך הבא', 'נולד לנו בן'], ['מזל טוב', 'נשמח לראותכם בברית', 'תודה מכל הלב'], ['fade', 'depth', 'light'], 'הבן של דנה ויואב'),
  brita: E('בריתה', ['birthday', 'gallery', 'polaroid'], 'sweet', 'fresh', 'petals', 'hand', 'reveal', ['#f29bb2', '#f9cfd6', '#fff3ec', '#c86b86'], ['ברוכה הבאה', 'נולדה לנו בת'], ['מזל טוב', 'נשמח לחגוג איתכם', 'תודה מכל הלב'], ['fade', 'light', 'iris'], 'אלה הקטנה'),
  anniversary: E('יום נישואין', ['wedding', 'gallery', 'polaroid'], 'nostalgia', 'film', 'bokeh', 'frank', 'rise', ['#d9a550', '#f0d9b0', '#ffffff', '#a86a3c'], ['יום נישואין שמח', 'עוד שנה של ביחד'], ['ולעוד הרבה שנים', 'אוהבים אתכם'], ['fade', 'light', 'depth'], 'רחל ומשה'),
  company: E('אירוע חברה', ['stage', 'gallery', 'polaroid'], 'party', 'cinema', 'lights', 'karantina', 'rise', ['#2dd4bf', '#5b8dff', '#ffffff', '#ffb52e'], ['ערב חברה', 'חוגגים שנה'], ['תודה לכל הצוות', 'נתראה בשנה הבאה'], ['slide', 'zoom', 'flash'], 'שם החברה'),
};

export const uid = () => Math.random().toString(36).slice(2, 10);
export const plateAspect = (a) => (a === '16:9' || a === '1:1' ? '16x9' : '9x16');
export const total = (P) => P.shots.reduce((s, x) => s + x.dur, 0);
export function starts(P) { let t = 0; return P.shots.map((s) => { const a = t; t += s.dur; return a; }); }

export function newProject(o = {}) {
  const ev = EVENTS[o.event || 'wedding'];
  return { id: uid(), v: 1, title: '', event: 'wedding', aspect: '9:16', length: 20, names: '', date: '', look: ev.look, fx: ev.fx, fxAmt: .7, music: ev.music, musicVol: .9, clipVol: .6, sfx: true, style: 'ad', ribbon: .8,
    font: ev.font, tstyle: ev.tstyle, pal: [...ev.pal], shots: [], updated: Date.now(), ...o };
}
export function applyEvent(P, id) {
  const e = EVENTS[id]; Object.assign(P, { event: id, look: e.look, fx: e.fx, music: e.music, font: e.font, tstyle: e.tstyle, pal: [...e.pal] });
}

const MOVE = ['push', 'left', 'pull', 'orbit', 'right', 'rise'];
/**
 * The automatic edit. media: [{id, kind, w, h, faces, dur}], music: {bpm}.
 * Every cut lands on a beat, the total never passes MAX_LEN, and every photo is used when there is room.
 * Returns { shots, left } - left is how many photos did not fit.
 */
export function autoEdit(P, media, music) {
  const ev = EVENTS[P.event], beat = 60 / (music?.bpm || 100);
  const pics = media.filter((m) => m.kind === 'image'), clips = media.filter((m) => m.kind === 'video' && !m.of), live = new Map(media.filter((m) => m.of).map((m) => [m.of, m]));
  let len = Math.min(MAX_LEN, P.length);
  const shots = [], S = (o) => { shots.push({ id: uid(), trans: 'fade', text: '', sub: '', pos: 'bottom', amt: 1, w: 1, ...o }); };
  const openT = P.names || ev.open[0], openS = P.names ? [ev.open[0], P.date].filter(Boolean).join(' · ') : P.date, close = ev.close[0];
  const [s1, s2, s3] = ev.scene, photo = (m, i, o = {}) => S({ kind: 'photo', media: [m.id], motion: MOVE[i % MOVE.length], ...o });
  // How many shots of about two seconds and up the length can hold
  const room = Math.max(3, Math.floor(len / Math.max(1.7, beat * 2)));
  let left = 0; const ad = P.style === 'ad' && pics.length + clips.length > 1;
  if (ad) {      // a commercial: only people, full screen, and one camera that walks from these to those
    const all = [...pics.map((m) => live.get(m.id) || m), ...clips], n = Math.min(all.length, Math.max(2, Math.floor(len / 2.4))); left = all.length - n; const use = all.slice(0, n);
    const add = (m, again) => (m.kind === 'video' ? S({ kind: 'clip', media: [m.id], from: 0, mute: !!m.of, w: 2 }) : S({ kind: 'photo', media: [m.id], motion: again && m.faces?.length ? 'face' : '', w: again ? .8 : 1 }));
    use.forEach((m) => add(m)); if (!use.some((m) => m.kind === 'video') && len / n > 5.2) use.forEach((m) => add(m, true));      // a long film of few photos comes back to each, closer
    Object.assign(shots[0], { text: openT, sub: openS, w: shots[0].w * 1.3 }); Object.assign(shots.at(-1), { text: close, w: shots.at(-1).w * 1.2 });
  } else if (pics.filter((m) => live.has(m.id)).length > 2) {      // the people move: they are the film, in the order of the photos
    const all = [...pics.map((m) => live.get(m.id) || m), ...clips], n = Math.min(all.length, room); left = all.length - n;
    all.slice(0, n).forEach((m, i) => { const o = { text: i ? '' : openT, sub: i ? '' : openS, w: i ? 2 : 2.3 }; m.kind === 'video' ? S({ kind: 'clip', media: [m.id], from: 0, mute: !!m.of, ...o }) : photo(m, i, { ...o, w: 1.2 }); }); shots.at(-1).text ||= close;
    if (len - shots.reduce((a, s) => a + (s.kind === 'clip' ? media.find((m) => m.id === s.media[0]).dur : 5), 0) > 2) S({ kind: 'scene', scene: ev.scene.find((x) => SCENES[x].slots === 3) || 'polaroid', media: pics.slice(0, 3).map((x) => x.id), w: 2 });
  } else if (pics.length && pics.every((m) => live.has(m.id))) {      // one or two photos, and they all move: a short opening, then the living clips whole
    S({ kind: 'scene', scene: [s1, ...ev.scene, 'stage'].find((x) => SCENES[x].slots === 1), media: [pics[0].id], w: 1.6, text: openT, sub: openS });
    [...pics.map((m) => live.get(m.id)), ...clips].forEach((m) => S({ kind: 'clip', media: [m.id], from: 0, mute: !!m.of, w: 2.4 })); shots.at(-1).text = close;
  } else if (!pics.length) {
    clips.forEach((c, i) => S({ kind: 'clip', media: [c.id], from: 0, w: 2, text: i ? '' : openT, sub: i ? '' : openS }));
  } else if (pics.length === 1) {       // a whole film from one picture
    const m = pics[0], f = m.faces?.length;
    const list = [
      () => photo(m, 0, { motion: 'push', w: 1.5, text: openT, sub: openS }),
      () => photo(m, 1, { motion: f ? 'face' : 'left', w: 1.1 }),
      () => S({ kind: 'scene', scene: s1, media: [m.id], w: 1.6, text: len < 18 ? close : '' }),
      () => photo(m, 3, { motion: 'orbit', w: 1.2 }),
      () => S({ kind: 'scene', scene: s2 === 'polaroid' || s2 === 'gallery' ? s3 === 'gallery' || s3 === 'polaroid' ? 'stage' : s3 : s2, media: [m.id], w: 1.5 }),
      () => photo(m, 2, { motion: 'pull', w: 1.5, text: close }),
    ];
    (len < 12 ? [0, 2] : len < 18 ? [0, 1, 2] : len < 24 ? [0, 1, 2, 5] : [0, 1, 2, 3, 4, 5]).forEach((i) => list[i]());
    if (len < 18) shots.at(-1).text = close;
  } else {
    const q = [...pics], hero = q.reduce((a, b) => ((b.faces?.length || 0) > (a.faces?.length || 0) && (b.faces?.length || 0) < 5 ? b : a), q[0]);
    S({ kind: 'scene', scene: SCENES[s1].slots === 1 ? s1 : ev.scene.find((x) => SCENES[x].slots === 1) || 'stage', media: [hero.id], w: 1.6, text: openT, sub: openS });
    let body = room - 2 - Math.min(clips.length, 3); const rest = q.length > 3 ? q.filter((x) => x !== hero) : q;
    const trio = [];
    if (rest.length > body && body >= 2) while (rest.length > 3 && rest.length > body - trio.length && trio.length < Math.max(2, len / 12)) trio.push(rest.splice(-3));
    else if (rest.length >= 7) trio.push(rest.splice(-3));
    const single = rest.slice(0, Math.max(1, body - trio.length)); left = rest.length - single.length;
    single.forEach((m, i) => { photo(m, i, { motion: m.faces?.length === 1 && i % 3 === 1 ? 'face' : MOVE[i % MOVE.length] });
      if (clips[i] && i < 3) S({ kind: 'clip', media: [clips[i].id], from: 0, w: 1.4 });
      const mid = [trio[0], ...trio.slice(2)].filter(Boolean); mid.forEach((q, j) => { if (i === Math.floor(single.length * (j + 1) / (mid.length + 1))) S({ kind: 'scene', scene: j % 2 ? 'gallery' : 'polaroid', media: q.map((x) => x.id), w: 1.9 }); }); });
    clips.slice(single.length, 3).forEach((c) => S({ kind: 'clip', media: [c.id], from: 0, w: 1.4 }));
    // room to spare: the pictures come back together, on the table
    if (!trio.length && rest.length > 2 && single.length + 2 < body + 1) S({ kind: 'scene', scene: ev.scene.find((x) => SCENES[x].slots === 3) || 'polaroid', media: rest.slice(0, 3).map((x) => x.id), w: 1.9 });
    if (trio[1]) S({ kind: 'scene', scene: 'gallery', media: trio[1].map((x) => x.id), w: 2 });
    photo(hero, 0, { motion: 'pull', w: 1.5, text: close, trans: 'light' });
  }
  for (const s of shots) if (s.kind === 'photo' && live.has(s.media[0])) { const c = live.get(s.media[0]); live.delete(s.media[0]); Object.assign(s, { kind: 'clip', media: [c.id], from: 0, mute: true, w: 2.4 }); }
  // living clips last about five seconds: the film ends with them, stills are not stretched to fill the time
  if (shots.some((s) => s.kind === 'clip' && s.mute)) len = Math.min(len, shots.reduce((a, s, i) => a + (s.kind === 'clip' ? capOf(s, media, i === shots.length - 1) : s.kind === 'scene' ? 4.5 : 4), 0));
  if (ev === EVENTS.wedding) for (const s of shots) if (s.kind === 'scene' && SCENES[s.scene].slots === 1) s.scene = 'wedding';
  unfit(shots, P.aspect);
  shots.forEach((s, i) => { s.trans = i ? (ad ? STEPS[(i - 1) % STEPS.length] : FLY[(i - 1) % FLY.length]) : 'cut'; if (ad && s.kind === 'photo') s.motion = s.motion || (i ? ALONG[s.trans] : 'push'); });      // one camera flies from photo to photo, every time another way
  quantize(shots, len, beat, media);
  return { shots, left };
}
/** Scenes without a background in this shape become full-screen photos. */
export function unfit(shots, aspect) {
  for (let i = shots.length - 1; i >= 0; i--) { const s = shots[i]; if (s.kind !== 'scene' || sceneFits(s.scene, aspect)) continue;
    const ids = [...new Set(s.media)]; shots.splice(i, 1, ...ids.map((id, j) => ({ ...s, id: j ? uid() : s.id, kind: 'photo', scene: undefined, media: [id], motion: MOVE[(i + j) % MOVE.length], text: j ? '' : s.text, sub: j ? '' : s.sub, trans: j ? 'fade' : s.trans, ...(s.w ? { w: s.w / Math.sqrt(ids.length) } : {}), ...(s.dur ? { dur: s.dur / ids.length } : {}) }))); }
}
/** Share len between the shots by weight, in whole beats. */
// a clip keeps its last moment for the way to the next shot, so nobody freezes while the camera leaves
function capOf(s, media, last) { if (s.kind !== 'clip') return 8; const d = media.find((m) => m.id === s.media[0])?.dur || 30; return Math.max(1, !last && d > 3.2 ? d - 1.6 : d > 2.4 && !last ? d - .9 : last ? d - .3 : d); }
export function quantize(shots, len, beat, media = []) {
  const cap = (s) => capOf(s, media, s === shots.at(-1));
  let beats = Math.max(shots.length, Math.floor((len + .01) / beat)); const W = shots.reduce((a, s) => a + s.w, 0);
  const n = shots.map((s) => Math.max(1, Math.min(Math.floor(cap(s) / beat) || 1, Math.floor(beats * s.w / W)))); let r = beats - n.reduce((a, b) => a + b, 0);
  for (let i = 0, guard = 0; r > 0 && guard < 400; i = (i + 1) % shots.length, guard++) if ((n[i] + 1) * beat <= cap(shots[i])) { n[i]++; r--; }
  shots.forEach((s, i) => { s.dur = +(n[i] * beat).toFixed(4); delete s.w; });
  const over = shots.reduce((a, s) => a + s.dur, 0) - len; if (over > 0) shots.forEach((s) => { s.dur = +(s.dur * len / (len + over)).toFixed(4); });
}
