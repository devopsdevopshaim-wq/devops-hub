/* Tools for photos of people. On this device, without internet: finding the people (MODNet), a blurred or new background, a
   sticker outline, a sharper bigger photo (Real-ESRGAN). The models are the studio's own.
   With internet only: a new picture from a description, drawn by the studio's server. These tools never send
   a person's own photo; the people studio does, for its AI looks only (figures.js). */
(function () {
  'use strict';
  var TZ = window.TZ, BASE = new URL(window.TZ_MODELS || '../', location.href).href, ORT = BASE + 'vendor/ort/', MAT = BASE + 'models/modnet/modnet-q.onnx', ESR = BASE + 'models/realesrgan/realesr-general-x4v3.onnx';
  var HUB = 'https://spider-auth.devopsdevopshaim.workers.dev/hasadna-hubs', rt = null, S = {}, gpu = null, line = Promise.resolve();
  TZ.AI_FILES = [ORT + 'ort.webgpu.min.js', ORT + 'ort-wasm-simd-threaded.asyncify.mjs', ORT + 'ort-wasm-simd-threaded.asyncify.wasm', MAT, ESR, BASE + 'models/selfie_multiclass_256x256.tflite', BASE + 'vendor/mediapipe/vision_bundle.mjs', BASE + 'vendor/mediapipe/wasm/vision_wasm_internal.js', BASE + 'vendor/mediapipe/wasm/vision_wasm_internal.wasm'];
  function runtime() { return rt || (rt = new Promise(function (ok, no) { var s = document.createElement('script'); s.src = TZ.AI_FILES[0]; s.onload = function () { window.ort.env.wasm.wasmPaths = ORT; window.ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1; window.ort.env.logLevel = 'error'; ok(window.ort); }; s.onerror = function () { rt = null; s.remove(); no(new Error('load')); }; document.head.append(s); })); }
  function session(u) {
    if (S[u]) return S[u]; S[u] = runtime().then(function (ort) { function wasm() { return ort.InferenceSession.create(u, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }); } if (gpu === false || !navigator.gpu) return wasm(); return navigator.gpu.requestAdapter().then(function (a) { if (!a) { gpu = false; return wasm(); } return ort.InferenceSession.create(u, { executionProviders: ['webgpu', 'wasm'] }).then(function (s) { gpu = true; return s; }); }).catch(function () { gpu = false; return wasm(); }); });
    S[u].catch(function () { delete S[u]; }); return S[u];
  }
  function one(f) { var r = line.then(f); line = r.catch(function () {}); return r; }   /* one model at a time */
  function draw(im, w, h) { var c = TZ.canvas(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, w, h); return c; }
  function breath() { return new Promise(function (r) { setTimeout(r, 0); }); }

  /* who is in the photo: every person, coarsely (MediaPipe). MODNet draws fine hair but drops people from a group, so this one
     decides who stays and MODNet only the edges. Seen whole and also in overlapping squares, so small faces count too. */
  var who = null;
  function finder() { if (!who) { var M = BASE + 'vendor/mediapipe/'; who = import(M + 'vision_bundle.mjs').then(function (m) { return m.FilesetResolver.forVisionTasks(M + 'wasm').then(function (fs) { function make(f) { return m.ImageSegmenter.createFromOptions(fs, { baseOptions: { modelAssetPath: BASE + 'models/' + f }, runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false }); } return make('selfie_multiclass_256x256.tflite').catch(function () { return make('selfie_segmenter.tflite'); });   /* the installed program carries only the small one */ }); }); who.catch(function () { who = null; }); } return who; }
  function crowd(sg, im, W, H) {
    var P = new Float32Array(W * H), side = Math.min(W, H), wins = [[0, 0, W, H]], i; if (Math.max(W, H) / side > 1.15) { var n = Math.ceil(Math.max(W, H) / side * 1.5), st = (Math.max(W, H) - side) / (n - 1); for (i = 0; i < n; i++) wins.push(W > H ? [Math.round(i * st), 0, side, side] : [0, Math.round(i * st), side, side]); }
    wins.forEach(function (w) { var c = TZ.canvas(512, 512), kx = im.naturalWidth / W, ky = im.naturalHeight / H; c.getContext('2d').drawImage(im, w[0] * kx, w[1] * ky, w[2] * kx, w[3] * ky, 0, 0, 512, 512); var R = sg.segment(c), one = R.confidenceMasks.length === 1, m = R.confidenceMasks[0], mw = m.width, mh = m.height, f = m.getAsFloat32Array(), t = TZ.canvas(mw, mh), x = t.getContext('2d'), D = x.createImageData(mw, mh); for (var i = 0; i < f.length; i++) { D.data[i * 4] = (one ? f[i] : 1 - f[i]) * 255; D.data[i * 4 + 3] = 255; } x.putImageData(D, 0, 0); R.close(); var q = draw(t, w[2], w[3]).getContext('2d').getImageData(0, 0, w[2], w[3]).data; for (var y = 0; y < w[3]; y++) for (var z = 0; z < w[2]; z++) { var j = (y + w[1]) * W + z + w[0], v = q[(y * w[2] + z) * 4] / 255; if (v > P[j]) P[j] = v; } }); return P;
  }
  function soft(v, a, b) { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); }

  /* bits that touch no person (a balloon, a lamp): out. A separate shape stays only when it is a tenth of the biggest or more. */
  function islands(A, W, H) {
    var n = W * H, L = new Int32Array(n), size = [0], st = new Int32Array(n), k = 0, big = 0, i; for (i = 0; i < n; i++) if (A[i] > 0.35 && !L[i]) { k++; var top = 0, c = 0; st[top++] = i; L[i] = k; while (top) { var j = st[--top], x = j % W; c++; if (x && A[j - 1] > 0.35 && !L[j - 1]) { L[j - 1] = k; st[top++] = j - 1; } if (x < W - 1 && A[j + 1] > 0.35 && !L[j + 1]) { L[j + 1] = k; st[top++] = j + 1; } if (j >= W && A[j - W] > 0.35 && !L[j - W]) { L[j - W] = k; st[top++] = j - W; } if (j < n - W && A[j + W] > 0.35 && !L[j + W]) { L[j + W] = k; st[top++] = j + W; } } size.push(c); big = Math.max(big, c); }
    var c0 = TZ.canvas(W, H), y = c0.getContext('2d'), D = y.createImageData(W, H); for (i = 0; i < n; i++) if (L[i] && size[L[i]] >= big * 0.1) D.data[i * 4 + 3] = 255; y.putImageData(D, 0, 0); var g = TZ.canvas(W, H), z = g.getContext('2d'), R = 7; for (i = 0; i < 12; i++) z.drawImage(c0, Math.round(Math.cos(i * Math.PI / 6) * R), Math.round(Math.sin(i * Math.PI / 6) * R)); z.drawImage(c0, 0, 0); var q = z.getImageData(0, 0, W, H).data; for (i = 0; i < n; i++) A[i] *= q[i * 4 + 3] / 255; return A;
  }

  /* the people as an alpha picture, with how much of the photo they fill */
  var kept = {};
  TZ.people = function (src) {
    var k = src.length + src.slice(-80); if (kept[k]) return Promise.resolve(kept[k]);
    return one(function () { var r = TZ.image(src); return r.p.then(function () { return Promise.all([session(MAT), finder()]); }).then(function (both) { var s = both[0];
      var im = r.im, iw = im.naturalWidth, ih = im.naturalHeight, q = 512 / Math.min(iw, ih); if (Math.max(iw, ih) * q > 1024) q = 1024 / Math.max(iw, ih); var W = Math.max(32, Math.round(iw * q / 32) * 32), H = Math.max(32, Math.round(ih * q / 32) * 32), d = draw(im, W, H).getContext('2d').getImageData(0, 0, W, H).data, n = W * H, x = new Float32Array(3 * n), i;
      for (i = 0; i < n; i++) { x[i] = d[i * 4] / 127.5 - 1; x[n + i] = d[i * 4 + 1] / 127.5 - 1; x[2 * n + i] = d[i * 4 + 2] / 127.5 - 1; }
      var f = {}; f[s.inputNames[0]] = new window.ort.Tensor('float32', x, [1, 3, H, W]);
      return s.run(f).then(function (o) { var a = o[s.outputNames[0]].data, P = crowd(both[1], im, W, H), c = TZ.canvas(W, H), y = c.getContext('2d'), D = y.createImageData(W, H), sum = 0, A = new Float32Array(n); for (i = 0; i < n; i++) { var v = Math.max(0, Math.min(1, (a[i] - 0.06) / 0.88)); v = Math.max(v * soft(P[i], 0.04, 0.3), soft(P[i], 0.5, 0.92)); A[i] = v; } islands(A, W, H); for (i = 0; i < n; i++) { sum += A[i]; D.data[i * 4 + 3] = A[i] * 255; } y.putImageData(D, 0, 0); return (kept[k] = { alpha: c, part: sum / n }); });
    }); });
  };
  function fit(im) { var k = Math.min(1, 2200 / Math.max(im.naturalWidth, im.naturalHeight)); return [Math.round(im.naturalWidth * k), Math.round(im.naturalHeight * k)]; }
  function figures(im, m, w, h) { var c = draw(im, w, h), x = c.getContext('2d'); x.globalCompositeOperation = 'destination-in'; x.imageSmoothingQuality = 'high'; x.drawImage(m.alpha, 0, 0, w, h); return c; }
  /* the people alone, as a canvas of at most max pixels; null when nobody was found */
  TZ.figure = function (src, max) { return TZ.people(src).then(function (m) { if (m.part < 0.015) return null; var im = TZ.image(src).im, k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)); return figures(im, m, Math.round(im.naturalWidth * k), Math.round(im.naturalHeight * k)); }); };
  /* how: cut | blur | sticker */
  TZ.peopleEdit = function (src, how) {
    return TZ.people(src).then(function (m) {
      if (m.part < 0.015) return { none: true }; var im = TZ.image(src).im, s = fit(im), w = s[0], h = s[1], f = figures(im, m, w, h); if (how === 'cut') return { src: f.toDataURL('image/png') };
      if (how === 'blur') { var b = TZ.canvas(w, h), x = b.getContext('2d'), r = Math.max(w, h) / 70; x.filter = 'blur(' + r + 'px)'; x.drawImage(im, -r * 2, -r * 2, w + r * 4, h + r * 4); x.filter = 'none'; x.drawImage(f, 0, 0); return { src: b.toDataURL('image/jpeg', 0.93) }; }
      var g = Math.round(Math.max(w, h) * 0.014), W = w + g * 4, H = h + g * 4, t = TZ.canvas(W, H), y = t.getContext('2d'); for (var i = 0; i < 36; i++) y.drawImage(f, g * 2 + Math.cos(i * Math.PI / 18) * g, g * 2 + Math.sin(i * Math.PI / 18) * g); y.globalCompositeOperation = 'source-in'; y.fillStyle = '#fff'; y.fillRect(0, 0, W, H); y.globalCompositeOperation = 'source-over'; y.drawImage(f, g * 2, g * 2); return { src: t.toDataURL('image/png'), w: W, h: H };
    });
  };
  /* a small or noisy photo: cleaned and enlarged to about 2000 px, in squares, each seen with a margin so no seams show */
  TZ.enhance = function (src, tick, stopped) {
    return one(function () { var r = TZ.image(src); return r.p.then(function () { return session(ESR); }).then(function (s) {
      var im = r.im, L = Math.max(im.naturalWidth, im.naturalHeight), out = gpu ? Math.min(3200, Math.max(2000, L * 1.5)) : 1600, k = out / 4 / L, W = Math.max(16, Math.round(im.naturalWidth * k)), H = Math.max(16, Math.round(im.naturalHeight * k)), T = 128, P = 10, q = draw(im, W, H).getContext('2d'), c = TZ.canvas(W * 4, H * 4), x = c.getContext('2d'), J = [], n = 0; for (var y = 0; y < H; y += T) for (var z = 0; z < W; z += T) J.push([z, y]);
      return J.reduce(function (p, j) { return p.then(function () { if (stopped()) throw new Error('stopped'); var x0 = Math.max(0, j[0] - P), y0 = Math.max(0, j[1] - P), w = Math.min(W, j[0] + T + P) - x0, h = Math.min(H, j[1] + T + P) - y0, N = w * h, d = q.getImageData(x0, y0, w, h).data, a = new Float32Array(3 * N), i; for (i = 0; i < N; i++) { a[i] = d[i * 4] / 255; a[N + i] = d[i * 4 + 1] / 255; a[2 * N + i] = d[i * 4 + 2] / 255; } var f = {}; f[s.inputNames[0]] = new window.ort.Tensor('float32', a, [1, 3, h, w]);
        return s.run(f).then(function (o) { var v = o[s.outputNames[0]].data, M = N * 16, D = new ImageData(w * 4, h * 4), e = D.data; for (i = 0; i < M; i++) { e[i * 4] = v[i] * 255; e[i * 4 + 1] = v[M + i] * 255; e[i * 4 + 2] = v[2 * M + i] * 255; e[i * 4 + 3] = 255; } var cx = (j[0] - x0) * 4, cy = (j[1] - y0) * 4; x.putImageData(D, j[0] * 4 - cx, j[1] * 4 - cy, cx, cy, Math.min(T, W - j[0]) * 4, Math.min(T, H - j[1]) * 4); tick(++n / J.length); return breath(); }); }); }, Promise.resolve()).then(function () { x.globalCompositeOperation = 'destination-in'; x.drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/webp', 0.95).indexOf('data:image/webp') === 0 ? c.toDataURL('image/webp', 0.95) : c.toDataURL('image/png'); });
    }); });
  };

  /* ---------- a new picture from words (internet) ---------- */
  function ask(body, ms) { if (TZ.host) return TZ.host.ask(body);   /* the studio's own way: the licence, the plan, the engine on this computer */ var ctl = new AbortController(), t = setTimeout(function () { ctl.abort(); }, ms); return fetch(HUB, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body), signal: ctl.signal }).then(function (r) { return r.json(); }).catch(function (e) { return { ok: false, error: e && e.name === 'AbortError' ? 'timeout' : 'offline' }; }).then(function (r) { clearTimeout(t); return r; }); }
  TZ.LOOKS = [['צילום', 'Editorial photograph, natural skin texture, correct anatomy and hands, sharp eyes, soft daylight.'], ['צבעי מים', 'Delicate watercolor illustration on white paper, clean faces.'], ['איור שטוח', 'Modern flat vector illustration, clean shapes, limited warm palette, friendly simple faces.'], ['תלת־ממד', 'Polished 3D character render, soft studio light, friendly proportions.'], ['קומיקס', 'Clean comic book illustration, confident ink lines, flat colours.']];
  TZ.imagine = function (words, look, w, h, plain, scene) {
    if (navigator.onLine === false && !(TZ.host && TZ.host.installed)) return Promise.reject(new Error('offline')); var heb = /[\u0590-\u05ff]/.test(words);
    return (heb ? ask({ action: 'ai', tag: 'photo', prompt: 'Translate this image description to a short English image-generation prompt. Answer with the prompt only:\n' + words }, 45000).then(function (r) { return r && r.ok && r.text ? r.text.trim().slice(0, 900) : words; }) : Promise.resolve(words)).then(function (en) {
      return ask({ action: 'image', w: w, h: h, prompt: 'Create one image: ' + en + '. ' + TZ.LOOKS[look][1] + (plain ? ' Plain light seamless background.' : '') + (scene ? ' Empty scene used as a background: no people, no faces, calm uncluttered middle.' : ' Whole heads inside the frame.') + ' No text, no watermark, no logo. Aspect ratio ' + (w > h ? 'landscape' : h > w ? 'portrait' : 'square') + ' (' + w + 'x' + h + ').' }, 90000);
    }).then(function (r) { if (!r || !r.ok || !r.image || !/^[A-Za-z0-9+/=]+$/.test(r.image)) throw new Error((r && r.error) || 'failed'); var b = atob(r.image), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return TZ.readPhoto(new Blob([u], { type: /^image\/(png|jpeg|webp)$/.test(r.mime) ? r.mime : 'image/png' })); });
  };
  /* everything needed without internet, fetched once; the service worker keeps it */
  TZ.keepOffline = function (tick) {
    if (!navigator.serviceWorker) return Promise.reject(new Error('sw')); return navigator.serviceWorker.ready.then(function () { return fetch('css/fonts.css'); }).then(function (r) { return r.text(); }).then(function (t) {
      var L = (t.match(/fonts\/[\w.-]+woff2/g) || []).concat(['studio.html', 'css/app.css', 'css/stage.css', 'css/fonts.css', 'vendor/qrcode.js', 'people/people.json', 'people/sample.webp'].concat((window.FIGURE_LOOKS ? window.FIGURE_LOOKS.pics : []).map(function (i) { return 'people/looks/' + i + '.webp'; })), ['data', 'shapes', 'render', 'templates', 'looks', 'files', 'ai', 'figure-looks', 'figures', 'editor', 'ui', 'people-studio', 'pro-worker'].map(function (n) { return 'js/' + n + '.js'; }), (TZ.PEOPLE || []).map(function (p) { return 'people/' + p.f; }), TZ.AI_FILES), n = 0;
      return L.reduce(function (p, u) { return p.then(function () { return fetch(u); }).then(function (r) { if (!r.ok) throw new Error(u); return r.arrayBuffer(); }).then(function () { tick(++n / L.length); }); }, Promise.resolve());
    }).then(function () { return caches.match(MAT); }).then(function (hit) { if (!hit) throw new Error('cache'); TZ.pref('off', 1); });
  };
  TZ.PEOPLE = []; fetch('people/people.json').then(function (r) { return r.json(); }).then(function (l) { TZ.PEOPLE = l; }).catch(function () {});
})();
