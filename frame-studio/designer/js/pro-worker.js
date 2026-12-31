/* The heavy engines of the people studio, away from the page so it keeps answering while they work:
   SlimSAM (Apache-2.0) finds what was clicked, LaMa (Apache-2.0) fills what was erased. The installed program carries both files
   (desktop/scripts/copy-app.mjs); in a browser they come once from Hugging Face, are checked and kept on the device. */
'use strict';
var HF = 'https://huggingface.co/', M = {
  enc: { f: 'slimsam-encoder.onnx', u: 'Xenova/slimsam-77-uniform/resolve/5850ab45f587c112167512ffef949107115e26a0/onnx/vision_encoder.onnx', n: 23276014, sha: '9f8433273a6750b587779baa0cf5508111001bf7e7acfcf585d370139fd366d0' },
  dec: { f: 'slimsam-decoder.onnx', u: 'Xenova/slimsam-77-uniform/resolve/5850ab45f587c112167512ffef949107115e26a0/onnx/prompt_encoder_mask_decoder.onnx', n: 16557892, sha: 'f4514391764fbd56e08e119060d874ecd7d52994bfb1968af159e12d4943b5bb' },
  lama: { f: 'lama.onnx', u: 'Carve/LaMa-ONNX/resolve/c3c0c9e468934d62e79c329e35d82dd09ff8c444/lama_fp32.onnx', n: 208044816, sha: '1faef5301d78db7dda502fe59966957ec4b79dd64e16f03ed96913c7a4eb68d6' }
}, S = {}, base = '', inst = false, emb = null, line = Promise.resolve();
function hex(b) { return crypto.subtle.digest('SHA-256', b).then(function (h) { return Array.from(new Uint8Array(h)).map(function (x) { return x.toString(16).padStart(2, '0'); }).join(''); }); }
function pull(u, size, tick) {
  return fetch(u, { mode: 'cors', credentials: 'omit' }).then(function (r) {
    if (!r.ok) throw new Error('http ' + r.status); var rd = r.body.getReader(), out = new Uint8Array(size), at = 0;
    return (function next() { return rd.read().then(function (x) { if (x.done) { if (at !== size) throw new Error('size'); return out.buffer; } if (at + x.value.length > size) { rd.cancel(); throw new Error('size'); } out.set(x.value, at); at += x.value.length; tick(at); return next(); }); })();
  });
}
function box() { return caches.open('frame-studio-ai-v1').catch(function () { return null; }); }
function bytes(k, tick) {
  var m = M[k], key = base + 'models/pro/' + m.f;
  function good(b) { return hex(b).then(function (h) { if (h !== m.sha) throw new Error('sha'); return b; }); }
  return box().then(function (c) {
    return (c ? c.match(key) : Promise.resolve()).then(function (hit) {
      if (hit) return hit.arrayBuffer();
      var web = function () { return pull(HF + m.u, m.n, tick).then(good).then(function (b) { return (c ? c.put(key, new Response(b.slice(0))) : Promise.resolve()).catch(function () { /* no room: works now, comes again next time */ }).then(function () { return b; }); }); };
      return inst ? pull(key, m.n, function () {}).then(good).catch(web) : web();
    });
  });
}
function session(k, tick) {
  if (S[k]) return S[k];
  S[k] = bytes(k, tick).then(function (b) { return ort.InferenceSession.create(b, { executionProviders: ['wasm'], graphOptimizationLevel: k === 'lama' ? 'basic' : 'all' }); }); S[k].catch(function () { delete S[k]; }); return S[k];
}
var DO = {
  /* only fetches: for working without internet later */
  get: function (q, tick) { var all = M.enc.n + M.dec.n + M.lama.n, was = 0; return ['enc', 'dec', 'lama'].reduce(function (p, k) { return p.then(function () { return bytes(k, function (n) { tick((was + n) / all); }); }).then(function () { was += M[k].n; tick(was / all); }); }, Promise.resolve()); },
  see: function (q, tick) {
    var all = M.enc.n + M.dec.n, d = q.px, N = 1 << 20, x = new Float32Array(3 * N), i;
    for (i = 0; i < N; i++) { x[i] = (d[i * 4] / 255 - 0.485) / 0.229; x[N + i] = (d[i * 4 + 1] / 255 - 0.456) / 0.224; x[2 * N + i] = (d[i * 4 + 2] / 255 - 0.406) / 0.225; }
    return session('enc', function (n) { tick(n / all); }).then(function (s) { return session('dec', function (n) { tick((M.enc.n + n) / all); }).then(function () { return s.run({ pixel_values: new ort.Tensor('float32', x, [1, 3, 1024, 1024]) }); }); }).then(function (o) { emb = o; });
  },
  /* points on the 1024 square; three answers (a part, more, the whole thing), each 256 x 256 */
  pick: function (q) {
    if (!emb) return Promise.reject(new Error('see')); var n = q.labels.length;
    return session('dec').then(function (s) { return s.run({ input_points: new ort.Tensor('float32', new Float32Array(q.points), [1, 1, n, 2]), input_labels: new ort.Tensor('int64', BigInt64Array.from(q.labels.map(BigInt)), [1, 1, n]), image_embeddings: emb.image_embeddings, image_positional_embeddings: emb.image_positional_embeddings }); }).then(function (o) { return { score: Array.from(o.iou_scores.data), masks: new Float32Array(o.pred_masks.data) }; });
  },
  fill: function (q, tick) {
    var N = 512 * 512, x = new Float32Array(3 * N), m = new Float32Array(N), i; for (i = 0; i < N; i++) { x[i] = q.px[i * 4] / 255; x[N + i] = q.px[i * 4 + 1] / 255; x[2 * N + i] = q.px[i * 4 + 2] / 255; m[i] = q.mask[i] ? 1 : 0; }
    return session('lama', function (n) { tick(n / M.lama.n); }).then(function (s) { tick(2); return s.run({ image: new ort.Tensor('float32', x, [1, 3, 512, 512]), mask: new ort.Tensor('float32', m, [1, 1, 512, 512]) }); }).then(function (o) { var v = o.output.data, out = new Uint8ClampedArray(4 * N); for (i = 0; i < N; i++) { out[i * 4] = v[i]; out[i * 4 + 1] = v[N + i]; out[i * 4 + 2] = v[2 * N + i]; out[i * 4 + 3] = 255; } return out; });
  }
};
onmessage = function (e) {
  var q = e.data; if (q.op === 'init') { base = q.base; inst = q.inst; importScripts(base + 'vendor/ort/ort.webgpu.min.js'); ort.env.wasm.wasmPaths = base + 'vendor/ort/'; ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1; ort.env.logLevel = 'error'; return; }
  var last = 0; line = line.then(function () { return DO[q.op](q, function (p) { var t = Date.now(); if (p >= 1 || t - last > 150) { last = t; postMessage({ id: q.id, tick: p }); } }); }).then(function (r) { postMessage({ id: q.id, ok: 1, r: r }); }, function (x) { postMessage({ id: q.id, err: String(x && x.message || x) }); });
};
