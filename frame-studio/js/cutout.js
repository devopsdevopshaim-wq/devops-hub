/* ✂️ The people of a guest's photo, cut out of their background, for the owners' screen ('pop' layout: the figures pulse in
   over the couple's photos with no frame and no background). Runs on the screen itself, offline, with the MediaPipe person
   model shipped with the site (vendor/mediapipe, models/selfie_multiclass_256x256.tflite; the plain selfie model if that
   one cannot load). One photo at a time, cached by address. A photo with no person in it (a cake, the hall) gets soft,
   frameless edges instead (FLCut.soft). window.FLCut = { cut(src) → Promise<url|null>, soft(src) → Promise<url> }. */
(function () {
  'use strict';
  var MP = new URL('vendor/mediapipe', location.href).href, segP = null, line = Promise.resolve(), done = {};
  var MAX = 720;
  function abs(p) { return new URL(p, location.href).href; }
  function segmenter() {
    if (segP) return segP;
    segP = import(MP + '/vision_bundle.mjs').then(function (m) {
      return m.FilesetResolver.forVisionTasks(MP + '/wasm').then(function (fs) {
        var opt = function (u) { return { baseOptions: { modelAssetPath: u }, runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false }; };
        return m.ImageSegmenter.createFromOptions(fs, opt(abs('models/selfie_multiclass_256x256.tflite'))).then(function (s) { s.multi = true; return s; })
          .catch(function () { return m.ImageSegmenter.createFromOptions(fs, opt(abs('models/selfie_segmenter.tflite'))); });
      });
    });
    segP.catch(function () { segP = null; });
    return segP;
  }
  function load(src) {
    return new Promise(function (ok, no) { var im = new Image(); im.crossOrigin = 'anonymous'; im.onload = function () { ok(im); }; im.onerror = no; im.src = src; });
  }
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function scaled(im, max) {
    var k = Math.min(1, (max || MAX) / Math.max(im.naturalWidth, im.naturalHeight)), c = canvas(Math.round(im.naturalWidth * k), Math.round(im.naturalHeight * k));
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c;
  }
  /* the person mask → alpha, a little firmer than the model's probabilities, softened at the edge */
  function cutWith(sg, c) {
    var res = sg.segment(c), cm = res.confidenceMasks; if (!cm || !cm.length) return null;
    var mw = cm[0].width, mh = cm[0].height, f0 = cm[0].getAsFloat32Array(), N = mw * mh, A = new Float32Array(N), i, x, y;
    for (i = 0; i < N; i++) A[i] = sg.multi ? 1 - f0[i] : f0[i];
    if (cm.forEach) cm.forEach(function (m) { if (m.close) m.close(); });
    /* the main people only: the connected pieces of the mask at least a fifth the size of the biggest one stay; specks,
       balloons, a flame or a stranger's shoulder at the edge go */
    var lab = new Int32Array(N), sizes = [0], stack = new Int32Array(N);
    for (i = 0; i < N; i++) {
      if (A[i] <= 0.5 || lab[i]) continue;
      var id = sizes.length, sp = 0, cnt = 0; stack[sp++] = i; lab[i] = id;
      while (sp) {
        var j = stack[--sp], jx = j % mw, jy = (j - jx) / mw; cnt++;
        if (jx > 0 && !lab[j - 1] && A[j - 1] > 0.5) { lab[j - 1] = id; stack[sp++] = j - 1; }
        if (jx < mw - 1 && !lab[j + 1] && A[j + 1] > 0.5) { lab[j + 1] = id; stack[sp++] = j + 1; }
        if (jy > 0 && !lab[j - mw] && A[j - mw] > 0.5) { lab[j - mw] = id; stack[sp++] = j - mw; }
        if (jy < mh - 1 && !lab[j + mw] && A[j + mw] > 0.5) { lab[j + mw] = id; stack[sp++] = j + mw; }
      }
      sizes.push(cnt);
    }
    var big = Math.max.apply(null, sizes), keep = sizes.map(function (s) { return s >= big * 0.2; }), n = 0;
    if (big < N * 0.03) return null;                       /* nobody in the photo */
    /* soft pixels (0.35–0.5) belong to the nearest piece: they stay only if a kept piece is within a few pixels */
    var near = new Uint8Array(N), R = 3;
    for (i = 0; i < N; i++) if (lab[i] && keep[lab[i]]) near[i] = 1;
    for (var pass = 0; pass < R; pass++) { var nn = near.slice(); for (y = 0; y < mh; y++) for (x = 0; x < mw; x++) { i = y * mw + x; if (near[i]) continue;
      if ((x > 0 && near[i - 1]) || (x < mw - 1 && near[i + 1]) || (y > 0 && near[i - mw]) || (y < mh - 1 && near[i + mw])) nn[i] = 1; } near = nn; }
    var md = new ImageData(mw, mh), x0 = mw, y0 = mh, x1 = -1, y1 = -1, edge = { t: 0, b: 0, l: 0, r: 0 };
    for (y = 0; y < mh; y++) for (x = 0; x < mw; x++) {
      i = y * mw + x;
      var ok = lab[i] ? keep[lab[i]] : near[i], v = ok ? Math.max(0, Math.min(1, (A[i] - 0.35) / 0.4)) : 0;
      md.data[i * 4 + 3] = Math.round(v * 255);
      if (v > 0.5) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        if (y === 0) edge.t++; if (y === mh - 1) edge.b++; if (x === 0) edge.l++; if (x === mw - 1) edge.r++; }
    }
    if (n < N * 0.03) return null;
    var mc = canvas(mw, mh); mc.getContext('2d').putImageData(md, 0, 0);
    var w = c.width, h = c.height, out = canvas(w, h), o = out.getContext('2d');
    o.drawImage(c, 0, 0);
    o.globalCompositeOperation = 'destination-in';
    try { o.filter = 'blur(' + Math.max(1, Math.round(w / 400)) + 'px)'; } catch (e) { /* no canvas filters */ }
    o.drawImage(mc, 0, 0, w, h);
    o.filter = 'none';
    /* where the photo's own edge cuts a person (a body that runs off the bottom, an arm off the side), it fades out
       instead of ending in a straight line, so the figure floats */
    o.globalCompositeOperation = 'destination-out';
    var fadeSide = function (side, len) {
      var g, d = Math.round(len * 0.16);
      if (side === 'b') { g = o.createLinearGradient(0, h - d, 0, h); o.fillStyle = g; g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)'); o.fillRect(0, h - d, w, d); }
      if (side === 't') { g = o.createLinearGradient(0, d, 0, 0); o.fillStyle = g; g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)'); o.fillRect(0, 0, w, d); }
      if (side === 'l') { g = o.createLinearGradient(d, 0, 0, 0); o.fillStyle = g; g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)'); o.fillRect(0, 0, d, h); }
      if (side === 'r') { g = o.createLinearGradient(w - d, 0, w, 0); o.fillStyle = g; g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)'); o.fillRect(w - d, 0, d, h); }
    };
    if (edge.b > mw * 0.06) fadeSide('b', h);
    if (edge.t > mw * 0.06) fadeSide('t', h * 0.5);
    if (edge.l > mh * 0.06) fadeSide('l', w);
    if (edge.r > mh * 0.06) fadeSide('r', w);
    o.globalCompositeOperation = 'source-over';
    /* only the people: crop to them, with a small margin */
    var sx = w / mw, sy = h / mh, m = Math.round(Math.max(w, h) * 0.03);
    var cx = Math.max(0, Math.floor(x0 * sx) - m), cy = Math.max(0, Math.floor(y0 * sy) - m);
    var cw = Math.min(w, Math.ceil((x1 + 1) * sx) + m) - cx, ch = Math.min(h, Math.ceil((y1 + 1) * sy) + m) - cy;
    var crop = canvas(cw, ch); crop.getContext('2d').drawImage(out, cx, cy, cw, ch, 0, 0, cw, ch);
    return crop.toDataURL('image/png');
  }
  function soft(src) {
    return load(src).then(function (im) {
      var c = scaled(im), w = c.width, h = c.height, o = c.getContext('2d');
      var g = o.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.28, w / 2, h / 2, Math.max(w, h) * 0.56);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      o.globalCompositeOperation = 'destination-in'; o.fillStyle = g; o.fillRect(0, 0, w, h);
      return c.toDataURL('image/png');
    });
  }
  /* max: the long side of the cut (720 for the guests' pop-ups; the couple on the big screen is cut larger) */
  function cut(src, max) {
    var key = src + '|' + (max || MAX);
    if (done[key]) return done[key];
    var p = line.then(function () {
      return Promise.all([segmenter(), load(src)]).then(function (a) { return cutWith(a[0], scaled(a[1], max)); });
    }).catch(function () { return null; });
    line = p.then(function () {}, function () {});
    done[key] = p;
    return p;
  }
  window.FLCut = { cut: cut, soft: soft, warm: function () { return segmenter().then(function () { return true; }, function () { return false; }); } };
})();
