// Who is in the picture: a fine cut-out of the people, for the camera that walks between them, and a look at every living clip
// before it enters the film (a face that melted, an eye that went wrong, a hand too many). Everything runs on this device; only the
// count of the hands uses the studio's own AI, when the page runs inside it and there is internet.
import { MB, FrameReader, canvasOf, ml } from './media.js';
const ROOT = new URL('../../', import.meta.url).href, MP = ROOT + 'vendor/mediapipe/';
let vis, seg, lm;
const vision = () => (vis ??= import(MP + 'vision_bundle.mjs').then(async (m) => ({ m, fs: await m.FilesetResolver.forVisionTasks(MP + 'wasm') })).catch((e) => { vis = null; throw e; }));
const finder = () => (seg ??= vision().then(({ m, fs }) => { const make = (f) => m.ImageSegmenter.createFromOptions(fs, { baseOptions: { modelAssetPath: ROOT + 'models/' + f }, runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false }); return make('selfie_multiclass_256x256.tflite').catch(() => make('selfie_segmenter.tflite')); }).catch((e) => { seg = null; throw e; }));
const marker = () => (lm ??= vision().then(({ m, fs }) => m.FaceLandmarker.createFromOptions(fs, { baseOptions: { modelAssetPath: ROOT + 'models/face_landmarker.task' }, runningMode: 'IMAGE', numFaces: 10, minFaceDetectionConfidence: .4, minFacePresenceConfidence: .4 })).catch((e) => { lm = null; throw e; }));
const step = (v, a, b) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
const rest = () => new Promise((r) => setTimeout(r));

/** How sure the finder is that each point belongs to a person, W x H. Seen whole and, for a photo, also in squares, so small people count. */
function crowd(sg, im, W, H, squares) {
  const P = new Float32Array(W * H), side = Math.min(W, H), big = Math.max(W, H), wins = [[0, 0, W, H]];
  if (squares && big / side > 1.15) { const n = Math.ceil(big / side * 1.5), st = (big - side) / (n - 1); for (let i = 0; i < n; i++) wins.push(W > H ? [Math.round(i * st), 0, side, side] : [0, Math.round(i * st), side, side]); }
  for (const w of wins) {
    const c = canvasOf(512, 512), kx = im.width / W, ky = im.height / H; c.getContext('2d').drawImage(im, w[0] * kx, w[1] * ky, w[2] * kx, w[3] * ky, 0, 0, 512, 512);
    const R = sg.segment(c), one = R.confidenceMasks.length === 1, m = R.confidenceMasks[0], f = m.getAsFloat32Array(), t = canvasOf(m.width, m.height), x = t.getContext('2d'), D = x.createImageData(m.width, m.height);
    for (let i = 0; i < f.length; i++) { D.data[i * 4] = (one ? f[i] : 1 - f[i]) * 255; D.data[i * 4 + 3] = 255; } x.putImageData(D, 0, 0); R.close();
    const q = canvasOf(w[2], w[3]), g = q.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(t, 0, 0, w[2], w[3]); const d = g.getImageData(0, 0, w[2], w[3]).data;
    for (let y = 0; y < w[3]; y++) for (let z = 0; z < w[2]; z++) { const j = (y + w[1]) * W + z + w[0], v = d[(y * w[2] + z) * 4] / 255; if (v > P[j]) P[j] = v; }
  } return P;
}
const sheet = (A, W, H) => { const c = canvasOf(W, H), x = c.getContext('2d'), D = x.createImageData(W, H); let s = 0; for (let i = 0; i < A.length; i++) { s += A[i]; D.data[i * 4] = A[i] * 255; D.data[i * 4 + 3] = 255; } x.putImageData(D, 0, 0); return { c, part: s / A.length }; };

/** The people of a photo as a grey picture in m.who (white = a person), fine at the hair. Nobody there: m.who stays null. */
export async function findPeople(m) {
  if (m.who !== undefined) return; m.who = null;
  const q = 512 / Math.min(m.w, m.h), k = Math.min(q, 1024 / Math.max(m.w, m.h)), W = Math.max(32, Math.round(m.w * k / 32) * 32), H = Math.max(32, Math.round(m.h * k / 32) * 32), sg = await finder();
  const P = crowd(sg, m.src, W, H, true), fine = await ml('matte', await createImageBitmap(m.src), [W, H]).catch((e) => (console.warn(e), null)), A = new Float32Array(W * H);
  for (let i = 0; i < A.length; i++) { const v = fine ? Math.max(0, Math.min(1, (fine.px[i] - .06) / .88)) * step(P[i], .04, .3) : 0; A[i] = Math.max(v, step(P[i], .5, .92)); }
  const s = sheet(A, W, H); if (s.part > .015) { m.who = s.c; m.place = empty(m.src, s.c); }
}
/** The place without its people, small and soft: every hole is filled from what is around it, coarse first and then finer. */
function empty(src, who) {
  const k = 320 / Math.max(src.width, src.height), W = Math.max(8, Math.round(src.width * k)), H = Math.max(8, Math.round(src.height * k)), c = canvasOf(W, H), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, W, H);
  const d = x.getImageData(0, 0, W, H), g = canvasOf(W, H), y = g.getContext('2d', { willReadFrequently: true }); y.filter = `blur(${Math.max(2, W / 60)}px)`; y.drawImage(who, 0, 0, W, H); const a = y.getImageData(0, 0, W, H).data;
  let L = { w: W, h: H, p: new Float32Array(W * H * 4) }; for (let i = 0; i < W * H; i++) { const v = a[i * 4] < 26 ? 1 : 0; for (let q = 0; q < 3; q++) L.p[i * 4 + q] = d.data[i * 4 + q] * v; L.p[i * 4 + 3] = v; }
  const all = [L]; while (Math.max(L.w, L.h) > 1) { const w = Math.ceil(L.w / 2), h = Math.ceil(L.h / 2), p = new Float32Array(w * h * 4); for (let j = 0; j < L.h; j++) for (let i = 0; i < L.w; i++) for (let q = 0; q < 4; q++) p[((j >> 1) * w + (i >> 1)) * 4 + q] += L.p[(j * L.w + i) * 4 + q]; L = { w, h, p }; all.push(L); }
  for (const l of all) for (let i = 0; i < l.w * l.h; i++) { const n = l.p[i * 4 + 3]; if (n) for (let q = 0; q < 3; q++) l.p[i * 4 + q] /= n; }
  for (let n = all.length - 2; n >= 0; n--) { const f = all[n], r = all[n + 1], at = (X, Y, q) => r.p[(Math.min(r.h - 1, Math.max(0, Y)) * r.w + Math.min(r.w - 1, Math.max(0, X))) * 4 + q];
    for (let j = 0; j < f.h; j++) for (let i = 0; i < f.w; i++) { const o = (j * f.w + i) * 4; if (f.p[o + 3] > (n ? .3 : .5)) continue; const u = (i + .5) / 2 - .5, v = (j + .5) / 2 - .5, X = Math.floor(u), Y = Math.floor(v), fx = u - X, fy = v - Y; for (let q = 0; q < 3; q++) f.p[o + q] = (at(X, Y, q) * (1 - fx) + at(X + 1, Y, q) * fx) * (1 - fy) + (at(X, Y + 1, q) * (1 - fx) + at(X + 1, Y + 1, q) * fx) * fy; f.p[o + 3] = 1; } }
  for (let i = 0; i < W * H; i++) { for (let q = 0; q < 3; q++) d.data[i * 4 + q] = all[0].p[i * 4 + q]; d.data[i * 4 + 3] = 255; } x.putImageData(d, 0, 0);
  const o = canvasOf(W, H), z = o.getContext('2d'); z.filter = 'blur(1.5px)'; z.drawImage(c, 0, 0); z.filter = 'none'; z.globalCompositeOperation = 'destination-over'; z.drawImage(c, 0, 0); return o;
}

/** The face turned to one size and place, as 40 x 40 grey: eyes level, so two moments of one person can be compared. */
function straight(src, L) {
  const W = src.width, H = src.height, p = (i) => [L[i].x * W, L[i].y * H], mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], r = mid(p(33), p(133)), l = mid(p(362), p(263)), dx = l[0] - r[0], dy = l[1] - r[1], d = Math.hypot(dx, dy) || 1, s = 17 / d, a = Math.atan2(dy, dx), c = canvasOf(40, 40), x = c.getContext('2d', { willReadFrequently: true });
  x.translate(20, 13); x.rotate(-a); x.scale(s, s); x.translate(-(r[0] + l[0]) / 2, -(r[1] + l[1]) / 2); x.drawImage(src, 0, 0); const q = x.getImageData(0, 0, 40, 40).data, g = new Float32Array(1600); for (let i = 0; i < 1600; i++) g[i] = q[i * 4] * .3 + q[i * 4 + 1] * .59 + q[i * 4 + 2] * .11; return g;
}
/** Likeness of two such pictures in a window, 1 = the same. */
function like(a, b, x0, y0, w, h) { let n = 0, ma = 0, mb = 0; for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { ma += a[y * 40 + x]; mb += b[y * 40 + x]; n++; } ma /= n; mb /= n; let s = 0, p = 0, q = 0; for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const u = a[y * 40 + x] - ma, v = b[y * 40 + x] - mb; s += u * v; p += u * u; q += v * v; } return s / Math.sqrt(p * q + 1e-6); }
const gap = (L, a, b) => Math.hypot(L[a].x - L[b].x, L[a].y - L[b].y);
function read(src, L) {
  const b = L.reduce((q, p) => [Math.min(q[0], p.x), Math.min(q[1], p.y), Math.max(q[2], p.x), Math.max(q[3], p.y)], [9, 9, -9, -9]), W = src.width, H = src.height, d3 = Math.hypot((L[263].x - L[33].x) * W, (L[263].y - L[33].y) * H), turn = Math.abs((L[1].x - L[234].x) / ((L[454].x - L[234].x) || 1e-6) - .5);
  return { x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2, w: b[2] - b[0], px: (b[2] - b[0]) * W, pic: straight(src, L), d: d3, turn, open: [gap(L, 159, 145) / (gap(L, 33, 133) || 1e-6), gap(L, 386, 374) / (gap(L, 362, 263) || 1e-6)] };
}
const near = (F, a, k = 1.6) => F.some((q) => Math.hypot(q.x - a.x, q.y - a.y) < a.w * k);
/** One look at a frame against the first one. Returns '' or what is wrong, and follows each face as it moves. The limits come from
 *  real clips and from the same clips with a face melted, one eye twisted or a face wiped out (SKILL.md, v312). */
function faults(first, now) {
  const used = new Set(); let bad = '';
  for (const a of first) {
    let b = null, bd = 9; now.forEach((q, i) => { const d = Math.hypot(q.x - a.x, q.y - a.y); if (!used.has(i) && d < bd && d < a.w * 1.6) { bd = d; b = i; } }); if (b === null) { if (a.px > 46) bad ||= 'gone'; continue; } used.add(b); const q = now[b]; a.x = q.x; a.y = q.y; if (a.px < 46) continue;
    const all = like(a.pic, q.pic, 4, 4, 32, 32), r = like(a.pic, q.pic, 6, 8, 13, 10), l = like(a.pic, q.pic, 21, 8, 13, 10), facing = a.turn < .29 && q.turn < .29, size = q.px / a.px, awake = Math.min(...a.open) > .13;
    (a.log ??= []).push([all, r, l, size, q.turn].map((v) => +v.toFixed(2)));
    if (size > 1.9 || size < .5) bad ||= 'size'; if (!facing) continue;
    if (all < (awake ? .45 : .2)) bad ||= 'face'; else if (awake && Math.min(r, l) < .72 && Math.abs(r - l) > .17) bad ||= 'eye';      // one eye changed and the other did not: a blink or a laugh changes both
  }
  return bad;
}
/** The plain face finder: sees faces from the side too, but only says where they are. */
const plain = async (c) => (await ml('faces', await createImageBitmap(c)).catch(() => [])).map((q) => ({ x: q.x + q.w / 2, y: q.y + q.h / 2, w: q.w, h: q.h, px: q.w * c.width })).filter((q) => q.px > 46);
const patch = (c, q) => { const o = canvasOf(40, 40), x = o.getContext('2d', { willReadFrequently: true }); x.drawImage(c, (q.x - q.w / 2) * c.width, (q.y - q.h / 2) * c.height, q.w * c.width, q.h * c.height, 0, 0, 40, 40); const d = x.getImageData(0, 0, 40, 40).data, g = new Float32Array(1600); for (let i = 0; i < 1600; i++) g[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11; return g; };
/** Faces from the side, one to one: each must still be there and still look like itself. */
function sides(c, side, Q) {
  const used = new Set(); let bad = ''; for (const a of side) { let b = -1, bd = 9; Q.forEach((q, i) => { const d = Math.hypot(q.x - a.x, q.y - a.y); if (!used.has(i) && d < bd && d < a.w * .9) { bd = d; b = i; } }); if (b < 0) { bad ||= 'gone'; continue; } used.add(b); const q = Q[b], v = like(a.pic, patch(c, q), 2, 2, 36, 36); a.x = q.x; a.y = q.y; (a.log ??= []).push(+v.toFixed(2)); if (v < .3) bad ||= 'face'; } return bad;
}

/** Looks through a living clip. Fills m.masks (the people, eight times a second) and returns { good: seconds that are fine, why }. */
export async function lookThrough(m, { guests = false, check = true, onStep } = {}) {
  const sg = await finder().catch(() => null), fl = check ? await marker().catch(() => null) : null, rd = new FrameReader(m.track), k = Math.min(1, 832 / Math.max(m.w, m.h)), c = canvasOf(m.w * k, m.h * k), x = c.getContext('2d', { willReadFrequently: true }), N = Math.floor(m.dur * 8), masks = [], W = Math.round(c.width / 2), H = Math.round(c.height / 2);
  let first = null, side = [], sideWas = '', count = 0, good = m.dur, why = '', was = '', shots = [], prev = null, still = null;
  try {
    for (let i = 0; i < N; i++) {
      const t = i / 8, f = await rd.at(m.first + t + .002); if (!f) break; f.draw(x, 0, 0, c.width, c.height);
      if (sg) { const P = crowd(sg, c, W, H, false); for (let j = 0; j < P.length; j++) { P[j] = step(P[j], .35, .8); if (prev) P[j] = P[j] * .7 + prev[j] * .3; } prev = P; const s = sheet(P, W, H); masks.push(s.c); if (!still) { still = canvasOf(c.width, c.height); still.getContext('2d').drawImage(c, 0, 0); if (s.part > .015) m.place = empty(still, s.c); } }
      if (fl && !why && i % 2 === 0) {
        const F = fl.detect(c).faceLandmarks.map((L) => read(c, L)); let w = '';
        if (!first) { first = F; const Q = await plain(c); count = Math.max(Q.length, F.length); side = Q.filter((q) => !near(F, q, .6)); for (const a of side) a.pic = patch(c, a); }
        else {
          w = faults(first, F); const more = !guests && count && F.filter((q) => q.px > 46).length > count;
          if (w === 'gone' || more || (side.length && i % 4 === 0)) {      // a second finder before anybody is called missing or new
            const Q = await plain(c); if (w === 'gone' && first.every((a) => a.px <= 46 || near(Q, a))) w = ''; if (more && Q.length > count) w ||= 'more'; if (side.length) sideWas = sides(c, side, Q); }
          if (side.length) w ||= sideWas; }
        if (w && was) { why = w; good = Math.max(0, t - .5); } was = w;
      }
      if ([Math.round(N * .35), Math.round(N * .65), N - 2].includes(i)) { const s = canvasOf(c.width, c.height); s.getContext('2d').drawImage(c, 0, 0); shots.push([t, s]); }
      onStep?.(i / N); if (i % 2) await rest();
    }
  } finally { rd.close(); }
  m.masks = masks.length ? masks : null; m.report = [...(first || []), ...side].map((a) => a.log);
  // the hands, by the studio's own check
  let hands = null; try { hands = parent !== window && parent.FS?.checkBodies || null; } catch { /* not inside the studio */ }
  if (check && hands && !guests && first?.length) for (const [t, s] of shots) { if (t >= good) break; const r = await hands(s, first.length).catch(() => null); if (r && !r.ok) { good = Math.max(0, t - .9); why = 'hand'; break; } }
  return { good, why };
}
/** The mask of a clip at local time t. */
export const maskAt = (m, t) => (m.masks ? m.masks[Math.max(0, Math.min(m.masks.length - 1, Math.round(t * 8)))] : null);
