// Neural networks, off the main thread. Everything is served from this site; photos never leave the browser.
import * as ort from '../vendor/ort.wasm.min.mjs';
ort.env.wasm.wasmPaths = new URL('../vendor/', import.meta.url).href;
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
const FILES = { depth: 'depth-anything-v2-small-q8.onnx', face: 'yunet.onnx', art: '../../models/face-paint-512-v2.onnx', matte: '../../models/modnet/modnet-q.onnx' };
const sessions = {};
const session = (k) => (sessions[k] ??= ort.InferenceSession.create(new URL('../models/' + FILES[k], import.meta.url).href, { executionProviders: ['wasm'] }).catch((e) => { delete sessions[k]; throw e; }));

function pixels(bmp, w, h, draw) {
  const c = new OffscreenCanvas(w, h), x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'high'; draw ? draw(x) : x.drawImage(bmp, 0, 0, w, h);
  return x.getImageData(0, 0, w, h).data;
}

async function depth(bmp) {
  const k = 392 / Math.max(bmp.width, bmp.height), w = Math.max(14, Math.round(bmp.width * k / 14) * 14), h = Math.max(14, Math.round(bmp.height * k / 14) * 14);
  const d = pixels(bmp, w, h), n = w * h, f = new Float32Array(n * 3), M = [.485, .456, .406], S = [.229, .224, .225];
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) f[c * n + i] = (d[i * 4 + c] / 255 - M[c]) / S[c];
  const s = await session('depth'), out = await s.run({ pixel_values: new ort.Tensor('float32', f, [1, 3, h, w]) });
  const t = out.predicted_depth, [, oh, ow] = t.dims, a = Float32Array.from(t.data), srt = Float32Array.from(a).sort();
  const lo = srt[Math.floor(srt.length * .01)], hi = srt[Math.floor(srt.length * .99)] || 1;
  for (let i = 0; i < a.length; i++) a[i] = Math.min(1, Math.max(0, (a[i] - lo) / (hi - lo || 1)));
  // Grow the near side by two pixels so the outline of a person moves with the person, then soften.
  const pass = (src, fn, r) => { const o = new Float32Array(src.length);
    for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) { let v = fn === 'max' ? 0 : 0, c = 0;
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= ow || Y >= oh) continue; const q = src[Y * ow + X]; if (fn === 'max') v = Math.max(v, q); else { v += q; c++; } }
      o[y * ow + x] = fn === 'max' ? v : v / c; } return o; };
  const g = pass(pass(pass(a, 'max', 2), 'avg', 1), 'avg', 1), px = new Uint8ClampedArray(ow * oh * 4);
  for (let i = 0; i < g.length; i++) { px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = g[i] * 255; px[i * 4 + 3] = 255; }
  return { w: ow, h: oh, px };
}

async function faces(bmp) {      // YuNet, 640 x 640 letterbox, BGR
  const N = 640, k = N / Math.max(bmp.width, bmp.height), d = pixels(bmp, N, N, (x) => x.drawImage(bmp, 0, 0, bmp.width * k, bmp.height * k)), n = N * N, f = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { f[i] = d[i * 4 + 2]; f[n + i] = d[i * 4 + 1]; f[2 * n + i] = d[i * 4]; }
  const o = await (await session('face')).run({ input: new ort.Tensor('float32', f, [1, 3, N, N]) }); let b = [];
  for (const s of [8, 16, 32]) { const c = N / s, cl = o['cls_' + s].data, ob = o['obj_' + s].data, bb = o['bbox_' + s].data;
    for (let i = 0; i < c * c; i++) { const sc = Math.sqrt(Math.max(0, cl[i]) * Math.max(0, ob[i])); if (sc < .72) continue;
      const cx = (i % c + bb[i * 4]) * s, cy = (Math.floor(i / c) + bb[i * 4 + 1]) * s, w = Math.exp(bb[i * 4 + 2]) * s, h = Math.exp(bb[i * 4 + 3]) * s; b.push({ sc, x: cx - w / 2, y: cy - h / 2, w, h }); } }
  b.sort((p, q) => q.sc - p.sc); const keep = [];
  for (const p of b) if (!keep.some((q) => { const w = Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x), h = Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y), i = Math.max(0, w) * Math.max(0, h); return i / (p.w * p.h + q.w * q.h - i) > .3; })) keep.push(p);
  const W = bmp.width * k, H = bmp.height * k, big = Math.max(0, ...keep.map((p) => p.h));
  return keep.filter((p) => p.h > big * .3).slice(0, 12).map((p) => ({ x: p.x / W, y: p.y / H, w: p.w / W, h: p.h / H, s: +p.sc.toFixed(2) }));
}

// AnimeGANv2 face-paint. The network was trained on close faces, so the whole picture gets one pass
// and every face gets a pass of its own, blended back in.
async function paint(draw) {      // draws into a 512 square, returns a painted 512 canvas
  const N = 512, n = N * N, d = pixels(null, N, N, draw), f = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) f[c * n + i] = d[i * 4 + c] / 127.5 - 1;
  const o = (await (await session('art')).run({ input_image: new ort.Tensor('float32', f, [1, 3, N, N]) })).output_image.data, im = new ImageData(N, N);
  for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) im.data[i * 4 + c] = (o[c * n + i] + 1) * 127.5; im.data[i * 4 + 3] = 255; }
  const c = new OffscreenCanvas(N, N); c.getContext('2d').putImageData(im, 0, 0); return c;
}
async function art(bmp, faces = []) {
  const N = 512, k = 1280 / Math.max(bmp.width, bmp.height), W = Math.round(bmp.width * k), H = Math.round(bmp.height * k), q = N / Math.max(W, H), w = W * q, h = H * q, ox = (N - w) / 2, oy = (N - h) / 2;
  const base = await paint((x) => { x.filter = 'blur(6px)'; x.drawImage(bmp, 0, 0, N, N); x.filter = 'none'; x.drawImage(bmp, ox, oy, w, h); });
  const out = new OffscreenCanvas(W, H), g = out.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(base, ox, oy, w, h, 0, 0, W, H);
  for (const f of [...faces].sort((a, b) => b.h - a.h).slice(0, 5)) {
    const s = Math.min(Math.max(f.w * W, f.h * H) * 2.1, Math.min(W, H)), x0 = Math.min(W - s, Math.max(0, (f.x + f.w / 2) * W - s / 2)), y0 = Math.min(H - s, Math.max(0, (f.y + f.h * .46) * H - s / 2)); if (s * q > N * .9) continue;
    const p = await paint((x) => x.drawImage(bmp, x0 / k, y0 / k, s / k, s / k, 0, 0, N, N)), x = p.getContext('2d'), r = x.createRadialGradient(N / 2, N / 2, N * .3, N / 2, N / 2, N * .49); r.addColorStop(0, '#000'); r.addColorStop(1, '#0000'); x.globalCompositeOperation = 'destination-in'; x.fillStyle = r; x.fillRect(0, 0, N, N); g.drawImage(p, x0, y0, s, s); }
  return { w: W, h: H, px: g.getImageData(0, 0, W, H).data };
}

async function matte(bmp, [w, h]) {      // MODNet: how much of each point is a person, fine at the hair
  const d = pixels(bmp, w, h), n = w * h, f = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) f[c * n + i] = d[i * 4 + c] / 127.5 - 1;
  const s = await session('matte'), o = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', f, [1, 3, h, w]) }); return { w, h, px: Float32Array.from(o[s.outputNames[0]].data) };
}

const JOBS = { depth, faces, art, matte };
let chain = Promise.resolve();
onmessage = ({ data: { id, job, bmp, arg } }) => { chain = chain.then(async () => {
  try { const r = await JOBS[job](bmp, arg); postMessage({ id, r }, r.px ? [r.px.buffer] : []); } catch (e) { postMessage({ id, err: String(e?.message || e) }); } finally { bmp.close?.(); } }); };
