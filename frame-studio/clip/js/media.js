// Photos and clips: loading, analysis, and exact frame reading.
import * as MB from '../vendor/mediabunny.min.mjs';
import { uid } from './model.js';
export { MB };
export const limit = { px: 2400 };      // smaller when there are many photos, so a phone does not run out of memory
export const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });

let worker, seq = 0; const waits = new Map();
export function ml(job, bmp, arg) {
  if (!worker) { worker = new Worker(new URL('./ml-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => { const w = waits.get(data.id); waits.delete(data.id); data.err ? w?.[1](new Error(data.err)) : w?.[0](data.r); };
    worker.onerror = (e) => { for (const w of waits.values()) w[1](new Error(e.message || 'worker')); waits.clear(); worker = null; }; }
  return new Promise((ok, no) => { const id = ++seq; waits.set(id, [ok, no]); worker.postMessage({ id, job, bmp, arg }, [bmp]); });
}
const toCanvas = ({ w, h, px }) => { const c = canvasOf(w, h); c.getContext('2d').putImageData(new ImageData(px, w, h), 0, 0); return c; };

/** File or blob -> media item. Throws an Error with a Hebrew message. */
export async function loadMedia(blob, name = '', id = uid(), saved = {}) {
  const type = blob.type || '', vid = type.startsWith('video/') || /\.(mp4|mov|webm|m4v|mkv)$/i.test(name);
  if (vid) return loadClip(blob, name, id, saved);
  let bmp; try { bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' }); }
  catch { bmp = await viaImg(blob).catch(() => null); }
  if (!bmp) throw new Error(/hei[cf]/i.test(type + name) ? `הדפדפן הזה לא פותח HEIC (${name}). שמרו את התמונה כ־JPG, או פתחו את האתר ב־Safari.` : `לא הצלחתי לפתוח את ${name || 'הקובץ'}. אפשר להעלות JPG, PNG, WEBP, MP4 או MOV.`);
  const k = Math.min(1, limit.px / Math.max(bmp.width, bmp.height)), c = canvasOf(bmp.width * k, bmp.height * k), x = c.getContext('2d');
  x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
  const m = { id, kind: 'image', name, blob, src: c, w: c.width, h: c.height, faces: saved.faces || null, focus: saved.focus || null };
  m.thumb = thumb(c); return m;
}
function viaImg(blob) { return new Promise((ok, no) => { const i = new Image(), u = URL.createObjectURL(blob); i.onload = () => { URL.revokeObjectURL(u); const c = canvasOf(i.naturalWidth, i.naturalHeight); c.getContext('2d').drawImage(i, 0, 0); ok(c); }; i.onerror = no; i.src = u; }); }
export function thumb(src, s = 240) { const k = s / Math.min(src.width, src.height), c = canvasOf(src.width * k, src.height * k); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .8); }

async function loadClip(blob, name, id, saved) {
  const input = new MB.Input({ source: new MB.BlobSource(blob), formats: MB.ALL_FORMATS }); let tr;
  try { tr = await input.getPrimaryVideoTrack(); } catch { /* reported below */ }
  if (!tr) throw new Error(`לא מצאתי וידאו בקובץ ${name}.`);
  if (!(await tr.canDecode())) throw new Error(`הדפדפן לא מפענח את הקידוד של ${name}. באייפון: הגדרות ← מצלמה ← פורמטים ← "התואם ביותר", או המירו ל־MP4 רגיל.`);
  const dur = await tr.computeDuration(), first = await tr.getFirstTimestamp();
  const m = { id, kind: 'video', name, blob, input, track: tr, first, dur: Math.min(dur - first, saved.good || 1e9), good: saved.good, w: await tr.getDisplayWidth(), h: await tr.getDisplayHeight(), focus: saved.focus || null, faces: null };
  const r = new FrameReader(m.track), s = await r.at(first + Math.min(.4, m.dur / 3)), c = canvasOf(m.w, m.h); s?.draw(c.getContext('2d'), 0, 0, m.w, m.h); m.thumb = thumb(c); m.src = canvasOf(m.w / 4, m.h / 4); m.src.getContext('2d').drawImage(c, 0, 0, m.src.width, m.src.height); r.close();
  try { m.audio = await decodeAudio(blob); } catch { m.audio = null; }
  return m;
}
export async function decodeAudio(blob) { return new OfflineAudioContext(2, 1, 48000).decodeAudioData(await blob.arrayBuffer()); }

/** Reads frames at rising times without seeking; jumps when needed. */
export class FrameReader {
  constructor(track) { this.sink = new MB.VideoSampleSink(track); this.it = null; this.cur = this.next = null; this.v = 0; }
  async at(t) {
    if (!this.it || (this.cur && t < this.cur.timestamp - .001) || (this.next && t > this.next.timestamp + 1.5)) { this.reset(); this.it = this.sink.samples(Math.max(0, t)); this.cur = (await this.it.next()).value || null; this.v++; this.next = (await this.it.next()).value || null; }
    while (this.next && this.next.timestamp <= t + 1e-4) { this.cur?.close(); this.cur = this.next; this.v++; this.next = (await this.it.next()).value || null; }
    return this.cur;
  }
  reset() { this.it?.return?.(); this.it = null; this.cur?.close(); this.next?.close(); this.cur = this.next = null; }
  close() { this.reset(); }
}

/** Faces first (they decide the crop), then depth. Both are optional: the film works without them. */
export async function analyse(m, onStep) {
  if (m.kind === 'video') { if (m.masks === undefined && (m.of || m.dur < 9)) { m.masks = null; await import('./people.js').then((p) => p.lookThrough(m, { check: false })).catch((e) => console.warn(e)); } return; }
  if (m.kind !== 'image') return;
  if (!m.faces) { try { m.faces = await ml('faces', await createImageBitmap(m.src)); } catch (e) { m.faces = []; m.mlError = e.message; } onStep?.('faces'); }
  if (!m.depth) { try { m.depth = toCanvas(await ml('depth', await createImageBitmap(m.src))); m.depthReal = true; } catch (e) { m.mlError = e.message; m.depth = guessDepth(m); m.depthReal = false; } onStep?.('depth'); }
  if (m.who === undefined) { try { await (await import('./people.js')).findPeople(m); } catch (e) { m.who = null; console.warn(e); } onStep?.('who'); }
}
export async function makeArt(m) { m.art ??= toCanvas(await ml('art', await createImageBitmap(m.src), m.faces || [])); return m.art; }
function guessDepth(m) {          // no network: the subject is near, the floor is nearer than the sky
  const c = canvasOf(96, 96), x = c.getContext('2d'), f = focusOf(m), g = x.createLinearGradient(0, 0, 0, 96); g.addColorStop(0, '#1a1a1a'); g.addColorStop(1, '#777'); x.fillStyle = g; x.fillRect(0, 0, 96, 96);
  const r = x.createRadialGradient(f.x * 96, f.y * 96 + 14, 4, f.x * 96, f.y * 96 + 14, 46); r.addColorStop(0, 'rgba(230,230,230,1)'); r.addColorStop(1, 'rgba(230,230,230,0)'); x.fillStyle = r; x.fillRect(0, 0, 96, 96); return c;
}
/** Point of interest, 0..1. A hand-picked focus wins over the faces. */
export function focusOf(m) {
  if (m.focus) return m.focus; const f = m.faces || []; if (!f.length) return { x: .5, y: .45 };
  const a = Math.min(...f.map((q) => q.x)), b = Math.max(...f.map((q) => q.x + q.w)), c = Math.min(...f.map((q) => q.y)), d = Math.max(...f.map((q) => q.y + q.h));
  return { x: (a + b) / 2, y: (c + d) / 2 };
}
/** Largest window of the wanted shape around the focus: [cx, cy, w, h] in image units. */
export function cropFor(m, aspect, zoom = 1, focus = focusOf(m)) {
  const b = m.w / m.h; let w = b > aspect ? aspect / b : 1, h = b > aspect ? 1 : b / aspect; w *= zoom; h *= zoom;
  const cl = (v, s) => Math.min(1 - s / 2, Math.max(s / 2, v));
  return [cl(focus.x, w), cl(focus.y + h * .07, h), w, h];
}
/** True when filling the frame would cut people out, so the photo is shown whole over a soft copy of itself. */
export function needsFit(m, aspect) {
  const [cx, , w, h] = cropFor(m, aspect); if (w > .72 && h > .72) return false; const f = m.faces || [];
  if (f.length && !m.focus) { const a = Math.min(...f.map((q) => q.x)), b = Math.max(...f.map((q) => q.x + q.w)), t = Math.min(...f.map((q) => q.y)), u = Math.max(...f.map((q) => q.y + q.h)); return (w < 1 && (b - a) > w * .9) || (h < 1 && (u - t) > h * .9) || (w < 1 && (a < cx - w / 2 || b > cx + w / 2)); }
  return false;
}
