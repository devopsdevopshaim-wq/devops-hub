/* AI: person mask and face finding run in the browser (MediaPipe, loaded on first use); pictures from a description come
   from Pollinations (free, no key); the editing assistant asks Gemini through the sites' shared server. */
(function () {
  'use strict';
  var FS = window.FS, $ = FS.$, $$ = FS.$$, S = FS.state;
  var MP = new URL('vendor/mediapipe', location.href).href;   /* shipped with the site: works offline */
  var HUB = window.HUB_SERVER || 'https://haimkripisn.app.n8n.cloud/webhook/hasadna-hubs';
  var vision = null, segmenter = null, faceDet = null;

  function loadVision() {
    if (vision) return vision;
    vision = import(MP + '/vision_bundle.mjs').then(function (m) { return m.FilesetResolver.forVisionTasks(MP + '/wasm').then(function (fs) { return { m: m, fs: fs }; }); });
    vision.catch(function () { vision = null; });
    return vision;
  }
  FS.loadVision = loadVision;
  /* the multiclass person model (hair, face, body, clothes, accessories) gives cleaner people; the selfie model is the fallback */
  function getSegmenter() {
    if (segmenter) return segmenter;
    segmenter = loadVision().then(function (v) {
      var opt = function (url) { return { baseOptions: { modelAssetPath: url }, runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false }; };
      return v.m.ImageSegmenter.createFromOptions(v.fs, opt(new URL('models/selfie_multiclass_256x256.tflite', location.href).href))
        .then(function (sg) { sg.multi = true; return sg; })
        .catch(function () { return v.m.ImageSegmenter.createFromOptions(v.fs, opt(new URL('models/selfie_segmenter.tflite', location.href).href)); });
    });
    segmenter.catch(function () { segmenter = null; });
    return segmenter;
  }
  FS.getSegmenter = getSegmenter;
  /* box mean with an integral image */
  function boxMean(a, w, h, r) {
    var W = w + 1, S = new Float64Array(W * (h + 1)), o = new Float32Array(w * h), x, y;
    for (y = 0; y < h; y++) { var rs = 0; for (x = 0; x < w; x++) { rs += a[y * w + x]; S[(y + 1) * W + x + 1] = S[y * W + x + 1] + rs; } }
    for (y = 0; y < h; y++) { var y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1); for (x = 0; x < w; x++) { var x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
      o[y * w + x] = (S[y1 * W + x1] - S[y0 * W + x1] - S[y1 * W + x0] + S[y0 * W + x0]) / ((x1 - x0) * (y1 - y0)); } }
    return o;
  }
  /* guided filter (He et al.): the soft mask follows the photo's own edges, so hair and shoulders cut cleanly */
  function guided(I, P, w, h, r, eps) {
    var n = w * h, IP = new Float32Array(n), II = new Float32Array(n), i;
    for (i = 0; i < n; i++) { IP[i] = I[i] * P[i]; II[i] = I[i] * I[i]; }
    var mI = boxMean(I, w, h, r), mP = boxMean(P, w, h, r), mIP = boxMean(IP, w, h, r), mII = boxMean(II, w, h, r), A = new Float32Array(n), B = new Float32Array(n);
    for (i = 0; i < n; i++) { var cov = mIP[i] - mI[i] * mP[i], vr = mII[i] - mI[i] * mI[i]; A[i] = cov / (vr + eps); B[i] = mP[i] - A[i] * mI[i]; }
    var mA = boxMean(A, w, h, r), mB = boxMean(B, w, h, r), Q = new Float32Array(n);
    for (i = 0; i < n; i++) Q[i] = Math.max(0, Math.min(1, mA[i] * I[i] + mB[i]));
    return Q;
  }
  function getFaces() {
    if (faceDet) return faceDet;
    faceDet = loadVision().then(function (v) {
      return v.m.FaceDetector.createFromOptions(v.fs, { baseOptions: { modelAssetPath: new URL('models/blaze_face_short_range.tflite', location.href).href }, runningMode: 'IMAGE', minDetectionConfidence: 0.5 });
    });
    faceDet.catch(function () { faceDet = null; });
    return faceDet;
  }
  function small(im, max) { var k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = FS.canvas(im.naturalWidth * k, im.naturalHeight * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); c.k = k; return c; }
  function fail(e) { FS.busy(); console.warn(e); FS.toast('רכיב ה־AI לא נטען. בודקים חיבור לאינטרנט ומנסים שוב.', 5000); }

  /* ---------- person mask ---------- */
  FS.ensureMask = function (p) {
    if (p.mask) return Promise.resolve(p.mask);
    FS.busy('מזהה את האנשים בתמונה…');
    return getSegmenter().then(function (seg) {
      var c = small(FS.img(p.src), 1024), w = c.width, h = c.height, res = seg.segment(c), cm = res.confidenceMasks, i;
      var mw = cm[0].width, mh = cm[0].height, f = cm[0].getAsFloat32Array(), low = new Float32Array(mw * mh);
      for (i = 0; i < low.length; i++) low[i] = seg.multi ? 1 - f[i] : f[i];      /* multiclass: channel 0 is the background */
      if (res.close) res.close();
      /* bring the model's mask up to the working size, then refine it on the photo's edges */
      var lc = FS.canvas(mw, mh), lx = lc.getContext('2d'), ld = lx.createImageData(mw, mh);
      for (i = 0; i < low.length; i++) { ld.data[i * 4] = ld.data[i * 4 + 1] = ld.data[i * 4 + 2] = low[i] * 255; ld.data[i * 4 + 3] = 255; }
      lx.putImageData(ld, 0, 0);
      var up = FS.canvas(w, h), ux = up.getContext('2d', { willReadFrequently: true }); ux.imageSmoothingQuality = 'high'; ux.drawImage(lc, 0, 0, w, h);
      var ud = ux.getImageData(0, 0, w, h).data, P = new Float32Array(w * h), I = new Float32Array(w * h);
      var px = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
      for (i = 0; i < w * h; i++) { P[i] = ud[i * 4] / 255; I[i] = (0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]) / 255; }
      var Q = guided(I, P, w, h, Math.max(4, Math.round(Math.max(w, h) / 90)), 0.0008), cover = 0;
      var mc = FS.canvas(w, h), x = mc.getContext('2d'), id = x.createImageData(w, h);
      for (i = 0; i < w * h; i++) { var v = Math.max(0, Math.min(1, (Q[i] - 0.18) / 0.64)); v = v * v * (3 - 2 * v); cover += v; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = 255 * v; id.data[i * 4 + 3] = 255; }
      x.putImageData(id, 0, 0);
      p.mask = mc; p.maskV = (p.maskV || 0) + 1; p.maskCover = cover / (w * h); FS.busy();
      if (p.maskCover < 0.015) FS.toast('לא נמצא אדם בתמונה. החלפת רקע עובדת על אנשים.', 5000);
      return mc;
    }).catch(function (e) { fail(e); throw e; });
  };
  function setBg(mode, extra) {
    var p = FS.cur(); if (!p) { FS.toast('בוחרים תמונה קודם'); return Promise.resolve(); }
    var bg = p.doc.photo.bg = Object.assign({ mode: 'none', color: '#ffffff', src: '' }, p.doc.photo.bg, extra || {}, { mode: mode });
    if (mode === 'none') { FS.changed(); return Promise.resolve(); }
    return FS.ensureMask(p).then(function () { if (bg.mode === 'image' && !bg.src) { $('#file-bg').click(); return; } FS.changed(); });
  }
  $$('#bg-modes [data-bg]').forEach(function (b) { b.addEventListener('click', function () { setBg(b.dataset.bg); }); });
  $('#bg-color').addEventListener('input', function () { var p = FS.cur(); if (!p) return; if (!p.doc.photo.bg || p.doc.photo.bg.mode !== 'color') setBg('color', { color: this.value }); else { p.doc.photo.bg.color = this.value; FS.render(true); FS.commitSoon(); } });
  $('#bg-blur').addEventListener('change', function () { var p = FS.cur(); if (!p) return; if (!p.doc.photo.bg || p.doc.photo.bg.mode !== 'blur') setBg('blur', { amount: Number(this.value) }); else { p.doc.photo.bg.amount = Number(this.value); FS.changed(); } });
  $('#file-bg').addEventListener('change', function () { var f = this.files[0]; this.value = ''; if (!f) return; FS.fileToDataURL(f).then(FS.loadImg).then(function (im) { setBg('image', { src: im.src }); }); });

  /* ---------- faces ---------- */
  /* faces at every size: the whole photo, then overlapping tiles (small faces in group photos), merged */
  FS.findFaces = function (p, quiet) {
    if (p.faces) return Promise.resolve(p.faces);
    if (!quiet) FS.busy('מחפש פנים…');
    return getFaces().then(function (det) {
      var im = FS.img(p.src), W = im.naturalWidth, H = im.naturalHeight, found = [];
      function run(sx, sy, sw, sh) {
        var k = Math.min(1, 1280 / Math.max(sw, sh)), c = FS.canvas(sw * k, sh * k); c.getContext('2d').drawImage(im, sx, sy, sw, sh, 0, 0, c.width, c.height);
        (det.detect(c).detections || []).forEach(function (d) {
          var b = d.boundingBox, sc = (d.categories && d.categories[0] && d.categories[0].score) || 0.5;
          found.push({ x: sx + b.originX / k, y: sy + b.originY / k, w: b.width / k, h: b.height / k, score: sc,
            kp: (d.keypoints || []).map(function (q) { return { x: sx + q.x * sw, y: sy + q.y * sh }; }) });
        });
      }
      run(0, 0, W, H);
      if (Math.max(W, H) > 900) { /* 2×2 tiles with a quarter overlap, and the middle */
        var tw = W * 0.6, th = H * 0.6;
        [[0, 0], [W - tw, 0], [0, H - th], [W - tw, H - th], [(W - tw) / 2, (H - th) / 2]].forEach(function (o) { run(o[0], o[1], tw, th); });
      }
      /* keep the best of overlapping boxes */
      found.sort(function (a, b) { return b.score - a.score; });
      var keep = [];
      found.forEach(function (f) {
        var dup = keep.some(function (g) { var ix = Math.max(0, Math.min(f.x + f.w, g.x + g.w) - Math.max(f.x, g.x)), iy = Math.max(0, Math.min(f.y + f.h, g.y + g.h) - Math.max(f.y, g.y)), inter = ix * iy; return inter / Math.min(f.w * f.h, g.w * g.h) > 0.35; });
        if (!dup && f.w > 12) keep.push(f);
      });
      p.faces = keep.sort(function (a, b) { return a.x - b.x; });
      if (!quiet) { FS.busy(); if (!p.faces.length) FS.toast('לא נמצאו פנים. הזיהוי עובד הכי טוב על פנים ברורות.', 4500); else FS.toast('👤 נמצאו ' + p.faces.length + ' פנים'); }
      return p.faces;
    }).catch(function (e) { if (quiet) return []; fail(e); throw e; });
  };
  /* how many faces a picture has (an AI result, before it is put on the photo): the whole picture, then 2x2 tiles when none */
  /* the faces of a picture (an AI answer, or the original before it is sent), as boxes in its pixels: the whole picture, then
     2x2 tiles when none; overlapping boxes merged */
  var faceMemo = {};
  FS.detectFaces = function (im) {
    var key = im && im.src && im.src.length < 200 ? im.src : null;   /* blob: and file urls; a data: url is not kept */
    if (key && faceMemo[key]) return faceMemo[key].then(function (l) { return l.map(function (f) { return Object.assign({}, f); }); });
    var pr = detectFaces0(im); if (key) { faceMemo[key] = pr; pr.catch(function () { delete faceMemo[key]; }); }
    return pr.then(function (l) { return l.map(function (f) { return Object.assign({}, f); }); });
  };
  function detectFaces0(im) {
    return getFaces().then(function (det) {
      var W = im.naturalWidth || im.width, H = im.naturalHeight || im.height, out = [];
      var tile = 0;
      function run(sx, sy, sw, sh) {
        var k = Math.min(1, 1024 / Math.max(sw, sh)), c = FS.canvas(sw * k, sh * k); c.getContext('2d').drawImage(im, sx, sy, sw, sh, 0, 0, c.width, c.height);
        (det.detect(c).detections || []).forEach(function (d) { var b = d.boundingBox, sc = (d.categories && d.categories[0] && d.categories[0].score) || 0.5; out.push({ x: sx + b.originX / k, y: sy + b.originY / k, w: b.width / k, h: b.height / k, score: sc, tile: tile, kp: (d.keypoints || []).slice(0, 2).map(function (q) { return { x: sx + q.x * c.width / k, y: sy + q.y * c.height / k }; }) }); });
      }
      run(0, 0, W, H);
      /* v182: the finder reads a small copy (128 px), so the faces of a table group, small in the frame, were missed: the
         picture is also read in overlapping pieces (half-step) at three sizes, each piece about four to eight faces wide */
      tile = 1;
      [0.5, 0.3, 0.18].forEach(function (g) {
        var tw = Math.max(W, H) * g, sw = Math.min(W, tw), sh = Math.min(H, tw), nx = Math.max(1, Math.ceil((W - sw) / (sw / 2)) + 1), ny = Math.max(1, Math.ceil((H - sh) / (sh / 2)) + 1);
        for (var a = 0; a < nx; a++) for (var b = 0; b < ny; b++) run(nx > 1 ? (W - sw) * a / (nx - 1) : 0, ny > 1 ? (H - sh) * b / (ny - 1) : 0, sw, sh);
      });
      /* a face found only in the pieces must be sure (0.75+) and found again in another piece or size: a pattern on a dress
         or a lamp seen up close is not a face */
      var ov = function (f, g) { var ix = Math.max(0, Math.min(f.x + f.w, g.x + g.w) - Math.max(f.x, g.x)), iy = Math.max(0, Math.min(f.y + f.h, g.y + g.h) - Math.max(f.y, g.y)); return ix * iy / Math.min(f.w * f.h, g.w * g.h); };
      out = out.filter(function (f) {
        if (!f.tile) return true;
        if (out.some(function (g) { return !g.tile && ov(f, g) > 0.35; })) return true;
        if (f.score < 0.75) return false;
        return out.filter(function (g) { return g !== f && g.tile && ov(f, g) > 0.5; }).length >= 1;
      }).map(function (f) { delete f.tile; return f; });
      out.sort(function (a, b) { return b.score - a.score; });
      var keep = [];
      out.forEach(function (f) { if (!keep.some(function (g) { var ix = Math.max(0, Math.min(f.x + f.w, g.x + g.w) - Math.max(f.x, g.x)), iy = Math.max(0, Math.min(f.y + f.h, g.y + g.h) - Math.max(f.y, g.y)); return ix * iy / Math.min(f.w * f.h, g.w * g.h) > 0.35; })) keep.push(f); });
      return keep.some(function (f) { return f.score < 0.82; }) ? sure(im, keep) : keep;
    });
  }
  /* an unsure face (under 0.82) is looked at again: a bouquet, folded hands or flying hair beside the head were counted as people,
     and then good AI answers were turned down because "one was missing" (v305). It goes out when the landmarks see there a face
     that is already counted, or when they see none and the place has hardly any face skin or hair. Any failure: it stays. */
  function sure(im, l) {
    return FS.getLandmarker ? FS.getLandmarker().then(function (lm) {
      var odd = l.filter(function (f) {
        if (f.score >= 0.82) return false;
        var s = Math.max(f.w, f.h) * 1.9, x0 = f.x + f.w / 2 - s / 2, y0 = f.y + f.h / 2 - s / 2, c = FS.canvas(320, 320); c.getContext('2d').drawImage(im, x0, y0, s, s, 0, 0, 320, 320);
        var N = (lm.detect(c).faceLandmarks || []).map(function (p) { return { x: x0 + p[1].x * s, y: y0 + p[1].y * s }; });
        function in_(n, g) { return n.x > g.x && n.x < g.x + g.w && n.y > g.y && n.y < g.y + g.h; }
        f._none = !N.length; if (!N.length) return true;
        return !N.some(function (n) { return in_(n, f) && !l.some(function (g) { return g !== f && g.score > f.score && in_(n, g); }); });
      });
      if (!odd.length) return l;
      return (odd.some(function (f) { return f._none; }) ? FS.peopleParts(im, 768) : Promise.resolve(null)).then(function (P) {
        return l.filter(function (f) {
          if (odd.indexOf(f) < 0) return true; if (!f._none) return false; if (!P) return true;
          var k = P.w / (im.naturalWidth || im.width), a = 0, n = 0; for (var y = Math.max(0, Math.round((f.y + f.h * 0.2) * k)); y < Math.min(P.h, (f.y + f.h * 0.8) * k); y++) for (var x = Math.max(0, Math.round((f.x + f.w * 0.2) * k)); x < Math.min(P.w, (f.x + f.w * 0.8) * k); x++) { a += P.head[y * P.w + x]; n++; }
          return !n || a / n > 0.3;
        });
      });
    }).catch(function () { return l; }).then(function (r) { l.forEach(function (f) { delete f._none; }); return r; }) : Promise.resolve(l);
  }
  /* the people the picture is about: clear faces (score 0.6+) at least 40% as wide as the largest one; small faces in the
     background and false faces (lights, reflections) are left out. This count goes to the AI and checks its answer. */
  /* v175: the people posing for the photo; people behind them (smaller faces: under half the width of the largest) are the
     background, are removed by the AI and never stop a design (the owner's rule) */
  FS.mainFaces = function (faces) {
    var l = (faces || []).filter(function (f) { return (f.score == null ? 1 : f.score) >= 0.6; }), w0 = l.reduce(function (m, f) { return Math.max(m, f.w); }, 0);
    return l.filter(function (f) { return f.w >= w0 * 0.33; });   /* v180: a third (half dropped people sitting further back at a table) */
  };
  /* v183: the people posing (the photo is about them): faces at least 45% as wide as the largest of the main ones. The others
     of FS.mainFaces (a third up) are people further back: the AI may keep them or leave them out, neither stops a design */
  FS.posingFaces = function (faces) {
    var m = FS.mainFaces(faces), w0 = m.reduce(function (a, f) { return Math.max(a, f.w); }, 0);
    return m.filter(function (f) { return f.w >= w0 * 0.45; });
  };
  FS.countFaces = function (im, loose) {
    return FS.detectFaces(im).then(function (l) {
      /* loose (an AI answer in a drawn style): drawn faces score lower, so a lower bar */
      if (loose) l = l.map(function (f) { return Object.assign({}, f, { score: Math.min(1, (f.score == null ? 1 : f.score) + 0.2) }); });
      return FS.mainFaces(l).length;
    });
  };
  /* the parts of the people in a picture (v179), from the multiclass model: head = hair + face skin, person = not background;
     each a w×h Float32Array (0..1) on a copy at most `max` px long. null when only the plain person model is there. */
  FS.peopleParts = function (im, max) {
    return getSegmenter().then(function (seg) {
      if (!seg.multi) return null;
      var w0 = im.naturalWidth || im.width, h0 = im.naturalHeight || im.height, k = Math.min(1, (max || 768) / Math.max(w0, h0)), c = FS.canvas(Math.round(w0 * k), Math.round(h0 * k));
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      var res = seg.segment(c), cm = res.confidenceMasks, mw = cm[0].width, mh = cm[0].height;
      var bg = cm[0].getAsFloat32Array(), hair = cm[1].getAsFloat32Array(), face = cm[3].getAsFloat32Array(), n = mw * mh, head = new Float32Array(n), person = new Float32Array(n);
      for (var i = 0; i < n; i++) { head[i] = Math.min(1, hair[i] + face[i]); person[i] = 1 - bg[i]; }
      if (res.close) res.close();
      return { w: mw, h: mh, head: head, person: person, face: face.slice(0), hair: hair.slice(0) };
    });
  };
  /* how much of a picture is people (0..1), from the person mask: a second opinion when a drawn answer's faces are not found */
  FS.personCover = function (im) {
    return getSegmenter().then(function (seg) {
      var w0 = im.naturalWidth || im.width, h0 = im.naturalHeight || im.height, k = Math.min(1, 512 / Math.max(w0, h0)), c = FS.canvas(w0 * k, h0 * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      var res = seg.segment(c), f = res.confidenceMasks[0].getAsFloat32Array(), n = 0;
      for (var i = 0; i < f.length; i++) if ((seg.multi ? 1 - f[i] : f[i]) > 0.5) n++;
      if (res.close) res.close();
      return n / f.length;
    });
  };
  /* place the faces in the frame's window: zoom so they read well, centre them, keep the window covered */
  FS.smartFit = function (p, quiet) {
    return FS.findFaces(p, quiet).then(function (faces) {
      if (!faces.length) return 0;
      var d = p.doc, im = FS.img(p.src), H = FS.hole(d), x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      FS.fitPhoto(d, im);
      faces.forEach(function (f) { [[f.x, f.y], [f.x + f.w, f.y + f.h]].forEach(function (q) { var t = FS.imgToDoc(d, im, q[0], q[1]); x0 = Math.min(x0, t.x); y0 = Math.min(y0, t.y); x1 = Math.max(x1, t.x); y1 = Math.max(y1, t.y); }); });
      var fw = x1 - x0, k = fw > H.w * 0.75 ? H.w * 0.75 / fw : faces.length === 1 && fw < H.w * 0.22 ? Math.min(2.2, H.w * 0.3 / fw) : 1;
      var hx = H.x + H.w / 2, hy = H.y + H.h / 2;
      d.photo.s *= k; d.photo.x = hx + (d.photo.x - hx) * k; d.photo.y = hy + (d.photo.y - hy) * k;
      var fcx = hx + ((x0 + x1) / 2 - hx) * k, fcy = hy + ((y0 + y1) / 2 - hy) * k;
      d.photo.x -= fcx - hx; d.photo.y -= fcy - (H.y + H.h * 0.4);
      var rot = Math.abs(Math.round(d.photo.r / 90)) % 2, hw = (rot ? im.naturalHeight : im.naturalWidth) * d.photo.s / 2, hh = (rot ? im.naturalWidth : im.naturalHeight) * d.photo.s / 2;
      d.photo.x = FS.clamp(d.photo.x, H.x + H.w - hw, H.x + hw); d.photo.y = FS.clamp(d.photo.y, H.y + H.h - hh, H.y + hh);
      return faces.length;
    });
  };
  /* v229: a photo cut to fill its window (cover) is moved so the faces sit in the window, without zooming: a wide photo in a tall
     frame was cut in the middle and could leave a person half out. Done once, when the photo comes in (FS.centerFaces). */
  FS.centerFaces = function (p) {
    if (!p || p._centered) return Promise.resolve(0); p._centered = true;
    return FS.findFaces(p, true).then(function (faces) {
      faces = (faces || []).filter(function (f) { return f.w > 0; }); if (!faces.length) return 0;
      var d = p.doc, im = FS.img(p.src); if (!im) return 0;
      var H = FS.hole(d), x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      faces.forEach(function (f) { [[f.x, f.y], [f.x + f.w, f.y + f.h]].forEach(function (q) { var t = FS.imgToDoc(d, im, q[0], q[1]); x0 = Math.min(x0, t.x); y0 = Math.min(y0, t.y); x1 = Math.max(x1, t.x); y1 = Math.max(y1, t.y); }); });
      /* the people wider than the window: cut to fill, someone would be left out; the whole photo instead, with the blurred fill
         behind it (FS.draw), so no white strips either */
      if (x1 - x0 > H.w * 0.94 || y1 - y0 > H.h * 0.94) { FS.fitPhoto(d, im, 'contain'); p.fit = 'contain'; p.cache = {}; if (FS.snap) FS.snap(p); return faces.length; }
      var hx = H.x + H.w / 2, ty = H.y + H.h * 0.42, dx = hx - (x0 + x1) / 2, dy = ty - (y0 + y1) / 2;
      var rot = Math.abs(Math.round(d.photo.r / 90)) % 2, hw = (rot ? im.naturalHeight : im.naturalWidth) * d.photo.s / 2, hh = (rot ? im.naturalWidth : im.naturalHeight) * d.photo.s / 2;
      if (hw * 2 < H.w - 1 || hh * 2 < H.h - 1) return 0;   /* not filling the window: left as it is */
      var nx = FS.clamp(d.photo.x + dx, H.x + H.w - hw, H.x + hw), ny = FS.clamp(d.photo.y + dy, H.y + H.h - hh, H.y + hh);
      if (Math.abs(nx - d.photo.x) < 1 && Math.abs(ny - d.photo.y) < 1) return 0;
      d.photo.x = nx; d.photo.y = ny; p.cache = {}; if (FS.snap) FS.snap(p);
      return faces.length;
    }).catch(function () { return 0; });
  };
  $('#smart-fit').addEventListener('click', function () {
    var p = FS.cur(); if (!p) return;
    FS.smartFit(p).then(function (n) { if (n) { FS.changed(); FS.toast('🎯 ' + n + ' פנים במרכז החלון'); } });
  });
  $('#face-blur').addEventListener('click', function () {
    var p = FS.cur(); if (!p) return;
    FS.findFaces(p).then(function (faces) {
      if (!faces.length) return;
      var ph = p.doc.photo; ph.blurs = ph.blurs && ph.blurs.length ? [] : faces.map(function (f) { return { x: f.x - f.w * 0.15, y: f.y - f.h * 0.3, w: f.w * 1.3, h: f.h * 1.45 }; });
      FS.changed(); FS.toast(ph.blurs.length ? 'הפנים טושטשו. לחיצה נוספת מבטלת.' : 'הטשטוש בוטל');
    });
  });
  var FX = {
    glasses: function (f, a, ed) { return [{ ch: '🕶️', x: (f.kp[0].x + f.kp[1].x) / 2, y: (f.kp[0].y + f.kp[1].y) / 2 + ed * 0.05, size: ed * 2.3 }]; },
    hearts: function (f, a, ed) { return [{ ch: '❤️', x: f.kp[0].x, y: f.kp[0].y, size: ed * 0.75 }, { ch: '❤️', x: f.kp[1].x, y: f.kp[1].y, size: ed * 0.75 }]; },
    crown: function (f, a, ed) { return [{ ch: '👑', x: f.x + f.w / 2, y: f.y - f.h * 0.28, size: f.w * 0.95 }]; },
    hat: function (f) { return [{ ch: '🎩', x: f.x + f.w / 2, y: f.y - f.h * 0.42, size: f.w * 1.2 }]; },
    party: function (f) { return [{ ch: '🥳', x: f.x + f.w * 0.95, y: f.y - f.h * 0.1, size: f.w * 0.5 }, { ch: '🎉', x: f.x + f.w * 0.05, y: f.y - f.h * 0.15, size: f.w * 0.5 }]; },
    clown: function (f, a, ed) { return [{ ch: '🔴', x: f.kp[2].x, y: f.kp[2].y, size: ed * 0.55 }]; }
  };
  $$('#face-fx [data-fx]').forEach(function (b) { b.addEventListener('click', function () {
    var p = FS.cur(); if (!p) return;
    FS.findFaces(p).then(function (faces) {
      if (!faces.length) return;
      var d = p.doc, im = FS.img(p.src), rot = d.photo.r;
      faces.forEach(function (f) {
        if (f.kp.length < 3) return;
        var ed = Math.hypot(f.kp[0].x - f.kp[1].x, f.kp[0].y - f.kp[1].y), a = Math.atan2(f.kp[0].y - f.kp[1].y, f.kp[0].x - f.kp[1].x) * 180 / Math.PI;
        if (Math.abs(a) > 90) a = a > 0 ? a - 180 : a + 180;
        FX[b.dataset.fx](f, a, ed).forEach(function (s) {
          var t = FS.imgToDoc(d, im, s.x, s.y);
          d.layers.push({ id: FS.uid(), type: 'emoji', ch: s.ch, x: t.x, y: t.y, size: Math.max(16, s.size * d.photo.s), r: Math.round(a + rot), opacity: 1 });
        });
      });
      FS.changed(); FS.toast('אפשר להזיז ולהגדיל כל מדבקה');
    });
  }); });

  /* ---------- pictures from a description ---------- */
  function hasHeb(s) { return /[֐-׿]/.test(s); }
  /* text/plain keeps it a simple request: the server answers no CORS preflight, so application/json never reached it */
  /* every request in flight can be stopped (FS.aiStop): the answer is dropped and reads as 'cancelled' */
  var live = [], cloudOff = 0;
  FS.cloudOff = function () { return cloudOff > Date.now(); };
  FS.aiStop = function () { live.slice().forEach(function (c) { c.stopped = true; if (c.ctl) c.ctl.abort(); }); };
  /* Picture edits ('restyle') and new pictures ('image') can also run on this computer in the desktop program
     (js/local-ai.js, FS.localAI). Mode 'fs-ai-mode': local = always here; auto = the cloud when online, here when offline
     or when the cloud fails; cloud = never here. Text actions always go to the server. */
  /* how long the last picture took on this computer (ms); 0: not known yet. A picture stopped for being slow counts as slow */
  var MS_KEY = 'fs-ai-local-ms', offSlow = 0;
  function localMs(v) { try { if (v !== undefined) localStorage.setItem(MS_KEY, String(Math.round(v))); return Number(localStorage.getItem(MS_KEY)) || 0; } catch (e) { return v || 0; } }
  FS.localQuick = function () { var m = localMs(); return m > 0 && m <= 45000; };
  /* v294: a picture on this computer always has a limit (owner: 20 minutes for 2 photos at an event). When the cloud missed one
     answer, the picture went to the local engine with nothing to stop it, up to 15 minutes on a 6 GB card. With internet: 40 s;
     without: 2 minutes. 'fs-ai-local-wait' = '1' waits as long as it takes. */
  function askLocal(body) {
    var wait = false; try { wait = localStorage.getItem('fs-ai-local-wait') === '1'; } catch (e) { /* no */ }
    if (wait) return runLocal(body);
    if (navigator.onLine === false && offSlow > Date.now()) return Promise.resolve({ ok: false, error: 'local-slow' });   /* found too slow a moment ago: no second wait */
    var off = navigator.onLine === false, cap = off ? (FS._aiOffMs || 120000) : LOCAL_FAST, t0 = Date.now(), over = false;
    return new Promise(function (ok) {
      var timer = setTimeout(function () { over = true; localMs(Math.max(cap * 2, 90000)); if (off) offSlow = Date.now() + 30 * 60000; if (window.console) console.warn('AI: this computer is too slow (over ' + cap / 1000 + ' s), stopped'); try { FS.localAI.cancel(); } catch (e) { /* gone */ } ok({ ok: false, error: 'local-slow' }); }, cap);
      runLocal(body).then(function (r) { if (over) return; clearTimeout(timer); if (r && r.ok) localMs(Date.now() - t0); ok(r); }, function (e) { if (over) return; clearTimeout(timer); ok({ ok: false, error: 'local-failed', detail: String(e && e.message || e) }); });
    });
  }
  function runLocal(body) {
    var me = { stopped: false, ctl: { abort: function () { FS.localAI.cancel(); } } };
    live.push(me);
    return FS.localAI.run(body).then(function (r) {
      live.splice(live.indexOf(me), 1); if (me.stopped) r = { ok: false, error: 'cancelled' };
      FS.lastAiDetail = r && !r.ok ? String(r.detail || '') : ''; return r;
    });
  }
  /* v193: speed first at an event. A local run that is not done in 100 s while there is internet is stopped and the picture goes
     to the cloud (seconds), and for the next hour (or until the connection drops) pictures go to the cloud first; the computer
     takes them only when the cloud cannot. A 6 GB laptop card took 15 minutes (the weights stream in from RAM at each step). */
  /* v236: 40 s (was 100): longer than that, with internet, is too slow for an event */
  var LOCAL_FAST = (function () { try { return Number(localStorage.getItem('fs-ai-local-fast')) || 40000; } catch (e) { return 40000; } })(), slowUntil = 0;
  function localSlow() { return slowUntil > Date.now() && navigator.onLine !== false; }
  function askLocalFast(body) {
    if (navigator.onLine === false) return askLocal(body);
    var done = false, t0 = Date.now();
    return new Promise(function (ok) {
      var timer = setTimeout(function () {
        if (done) return; done = true; slowUntil = Date.now() + 60 * 60000;
        localMs(Math.max(LOCAL_FAST * 2, 90000)); if (window.console) console.warn('AI: the local engine is slow (over ' + LOCAL_FAST / 1000 + ' s), this one goes to the cloud');
        if (FS.toast) FS.toast('🖥️ המחשב איטי בעיצוב הזה, אז הוא עובר לענן (מהיר). בלי אינטרנט המחשב ממשיך לבד.', 6000);
        try { FS.localAI.cancel(); } catch (e) { /* gone */ }
        ok(askCloud(body));
      }, LOCAL_FAST);
      runLocal(body).then(function (r) {
        if (done) return; done = true; clearTimeout(timer); if (r && r.ok) localMs(Date.now() - t0);
        if (r && r.ok && Date.now() - t0 > 60000) slowUntil = Date.now() + 60 * 60000;   /* it worked, but slowly: the cloud first for a while */
        ok(r);
      });
    });
  }
  FS.localSlow = localSlow;
  /* v198: the cloud first whenever there is internet. The Cloudflare account is on the paid plan (Nov 18), so the cloud has no
     daily stop: a few seconds a picture, six at once. The computer draws only without internet, or when the cloud fails for this
     picture. A studio left on "🖥️ מקומי" waited 100 s on the slow local engine for every photo (5 photos took 15 minutes).
     'fs-ai-cloud-first' = '0' gives the old order back. */
  function cloudFirst() { try { return localStorage.getItem('fs-ai-cloud-first') !== '0'; } catch (e) { return true; } }
  FS.cloudFirst = function () { return cloudFirst() && navigator.onLine !== false; };
  FS.askServer = function (body) {
    var L = FS.can && !FS.can('local-ai') ? null : FS.localAI;   /* the free tier has no local AI (plan.js) */
    var picture = body && (body.action === 'restyle' || body.action === 'image');
    if (picture && FS.cloudFirst()) {
      var bc = Object.assign({}, body); if (bc.engine === 'local') delete bc.engine;
      var ready = !!(L && L.isReady && L.isReady());
      /* v239: the venue's internet did not answer a moment ago: the next photos go straight to this computer, without waiting
         two minutes each for the cloud (owner: "בזמן אירוע אני מחכה הרבה זמן לכמה תמונות") */
      if (ready && cloudOff > Date.now() && FS.localQuick()) { if (window.console) console.warn('AI: the internet failed a moment ago, this picture on the computer'); var bn = Object.assign({}, body); delete bn.engine; return askLocal(bn); }
      return askTwice(bc).then(function (r) {
        if ((r && r.ok && r.image) || (r && r.error === 'cancelled') || !(L && L.isReady && L.isReady())) return r;
        /* v239: no answer at all from the cloud (the connection failed, or nothing came back in time): the network is the problem,
           not the design, so this picture is made on the computer and for 5 minutes the next ones too. A design the cloud did
           answer but got wrong is still asked again in the cloud (v236). */
        if (/^(offline|timeout)$/.test(String(r && r.error || ''))) {
          /* v294: with internet, only a computer that is known to be quick takes it; a slow one would hold the event. The batch asks the cloud again. */
          if (navigator.onLine !== false && !FS.localQuick()) return r;
          cloudOff = Date.now() + 5 * 60000;
          if (window.console) console.warn('AI: no answer from the cloud (' + r.error + '), this picture and the next 5 minutes on the computer');
          if (FS.toast) FS.toast('📶 האינטרנט במקום לא עונה, אז המחשב מעצב לבד ל־5 דקות (ואז מנסה שוב את הענן).', 6000);
          var bt = Object.assign({}, body); delete bt.engine; return askLocal(bt);
        }
        /* v236: online, a cloud answer that failed is NOT handed to this computer any more: the local engine takes minutes a photo
           on a laptop (owner: "ה־AI המקומי לוקח מלא זמן… גרוע באירועים"), while the batch asks the cloud again by itself (three
           tries, the bigger models, then a second round). The computer draws only with no internet at all. */
        if (navigator.onLine !== false) return r;
        if (window.console) console.warn('AI: the cloud failed (' + (r && r.error) + '), offline: this picture on the computer');
        var bl = Object.assign({}, body); delete bl.engine; return askLocal(bl);
      });
    }
    /* a chosen engine (the AI tab's engine bar, or one of the "3 versions"): 'local' is this computer, the others one cloud engine */
    if (body && body.engine === 'local') { var bl = Object.assign({}, body); delete bl.engine; return L && L.isReady && L.isReady() ? (localSlow() ? askCloud(bl).then(function (r) { return r && r.ok ? r : askLocal(bl); }) : askLocalFast(bl)) : Promise.resolve({ ok: false, error: 'local-missing' }); }
    /* a chosen cloud engine that fails (no connection, quota, timeout) hands the picture to this computer when its engine is installed */
    var pic = body && (body.action === 'restyle' || body.action === 'image'), here = function () { return !!(pic && L && L.isReady && L.isReady()); };
    var toLocal = function () { var bl = Object.assign({}, body); delete bl.engine; return askLocal(bl); };
    if (body && body.engine) {
      if (here() && (navigator.onLine === false || cloudOff > Date.now())) return toLocal();
      return askCloud(body).then(function (r) {
        if ((r && r.ok && r.image) || (r && r.error === 'cancelled') || !here()) return r;
        cloudOff = Date.now() + 10 * 60000;
        if (window.console) console.warn('AI: the chosen engine failed (' + (r && r.error) + '), using the local engine');
        return toLocal();
      });
    }
    /* "cloud only": still, without a connection the picture is made on this computer rather than not at all */
    if (pic && L && L.mode && L.mode() === 'cloud') return (here() && navigator.onLine === false ? toLocal() : askCloud(body).then(function (r) {
      return r && !r.ok && /offline|timeout/.test(String(r.error || '')) && here() ? toLocal() : r;
    }));
    if (!L || !pic) return askCloud(body);
    return L.whenReady().then(function (ready) {
      if (!ready) return askCloud(body);
      if (L.mode() === 'local' && localSlow()) return askCloud(body).then(function (r) { return r && r.ok ? r : askLocal(body); });
      if (L.mode() === 'local' || navigator.onLine === false || cloudOff > Date.now()) return askLocalFast(body);
      return askCloud(body).then(function (r) {
        if ((r && r.ok && r.image) || (r && r.error === 'cancelled')) return r;
        /* any failure of the cloud (no connection, a timeout, the free allowance ran out, a refusal): this picture goes to this
           computer, and for a while the next ones go straight there without waiting on the cloud (30 minutes after a quota,
           10 after a lost connection) */
        var er = String((r && r.error) || '');
        /* v236: online, only a cloud that is shut for this studio (its allowance used up) sends the pictures to the computer; a
           passing failure is tried again on the cloud by the batch, not left for minutes on the local engine */
        if (navigator.onLine !== false && !/quota|no-free-tier|rate-limited|engine-off/.test(er)) return r;
        cloudOff = Date.now() + (/quota|no-free-tier|rate-limited|engine-off/.test(er) ? 30 : 10) * 60000;
        if (window.console) console.warn('AI: cloud failed (' + (r && r.error) + '), using the local engine');
        return askLocal(body);
      });
    });
  };
  /* AI designs are counted per licence on the server (the owner: no limit), so a picture request carries the sign-in */
  FS.aiToken = function () {
    var L = FS.license && FS.license.get ? FS.license.get() : null, s = FS.account && FS.account.session ? FS.account.session() : null;
    if (document.body && document.body.classList.contains('studio-licensed') && L && L.token) return L.token;
    return (s && s.token) || (L && L.token) || '';
  };
  FS.aiLeftInfo = null;
  function aiNews(a) { if (!a) return; FS.aiLeftInfo = a; if (FS.emit) try { FS.emit('ai-left', a); } catch (e) { /* no listeners */ } }
  FS.aiLeft = function () { var t = FS.aiToken(); return askCloud({ action: 'ai-left', token: t }).then(function (r) { if (r && r.ok) aiNews(r.ai); return r && r.ai; }); };
  /* v294: an answer normally comes in 6-20 s. One that has not come in 22 s is asked a second time beside the first, and the
     first good answer is taken: one request lost on the venue's network costs seconds, not the whole wait */
  function askTwice(body) {
    return new Promise(function (ok) {
      var open = 1, done = false, mine = [], timer = 0;
      function end(r) {
        open--; if (done) return;
        if (!(r && r.ok && r.image) && open > 0 && !(r && r.error === 'cancelled')) return;   /* the other one may still answer */
        done = true; clearTimeout(timer); mine.forEach(function (m) { if (live.indexOf(m) >= 0) { m.stopped = true; if (m.ctl) m.ctl.abort(); } }); ok(r);
      }
      function send() { var n = live.length; askCloud(body).then(end); if (live[n]) mine.push(live[n]); }
      timer = setTimeout(function () { if (done) return; open++; if (window.console) console.warn('AI: no answer in 22 s, asked again beside it'); send(); }, FS._aiSecondMs || 22000);
      send();
    });
  }
  function askCloud(body) {
    if (body && (body.action === 'restyle' || body.action === 'image') && !body.token) { var tk = FS.aiToken(); if (tk) body = Object.assign({}, body, { token: tk }); }
    var ctl = window.AbortController ? new AbortController() : null, me = { ctl: ctl, stopped: false }, to = setTimeout(function () { if (ctl) ctl.abort(); }, body.action === 'ai' && !body.image ? 45000 : (body.action === 'restyle' || body.action === 'image') && body.engine !== 'horde' ? (FS._aiCloudMs || 45000) : 115000);   /* v249: a picture answers in 6-20 s (measured); one that took a minute is stuck, and the batch asks again */
    live.push(me);
    return fetch(HUB, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.json().catch(function () { return { ok: false, error: 'http-' + r.status }; }); })
      .catch(function (e) { return { ok: false, error: me.stopped ? 'cancelled' : e && e.name === 'AbortError' ? 'timeout' : 'offline' }; })
      .then(function (r) { clearTimeout(to); live.splice(live.indexOf(me), 1); if (me.stopped) r = { ok: false, error: 'cancelled' }; FS.lastAiDetail = r && !r.ok ? String(r.detail || '') : ''; if (r && !r.ok && r.detail && window.console) console.warn('AI:', r.error, r.detail); if (r && r.ai) aiNews(r.ai); return r; });
  }
  /* the picture engines this server has ({gemini, openai, flux, free}); an older server without the list: the usual three */
  var engP = null;
  FS.aiEngines = function () {
    if (!engP) engP = askCloud({ action: 'engines' }).then(function (r) { return r && r.ok && r.engines ? r.engines : { gemini: true, flux: true, free: true, openai: false }; });
    engP.then(function (e) { if (navigator.onLine === false) engP = null; });
    return engP;
  };
  FS.ENGINE_NAMES = { '': '✨ אוטומטי', gemini: 'Gemini', flux: 'FLUX', free: 'Pollinations', openai: 'GPT‑Image', horde: 'AI Horde (חינם, איטי מאוד)', local: '🖥️ מקומי' };
  FS.aiError = function (m) {
    m = String(m || '');
    if (m === 'engine-off') return 'המנוע שנבחר לא מופעל בשרת. בוחרים "אוטומטי" או מנוע אחר בראש לשונית ה־AI.';
    if (m === 'no-key') return 'שרת ה־AI עוד לא הוגדר (חסר מפתח Gemini בשרת).';
    if (m === 'no-free-tier') return 'יצירת תמונות ב־Gemini לא כלולה בתוכנית החינמית של המפתח. צריך להפעיל חיוב (Billing) בפרויקט ב־Google AI Studio, והתמונות יתחילו לעבוד.';
    if (m === 'cancelled') return 'העריכה נעצרה.';
    if (m === 'extra-people') return 'ה־AI הוסיף לתמונה אנשים שלא היו בה, אז היא לא הוחלה. כדאי לנסות שוב, או להדליק "🎯 רק על הדמות".';
    if (m === 'not-same') return '🛡️ העריכה לא הוחלה: הפנים או התמונה לא נראו כמו המקור (בדיקת ה־AI). התמונה נשארה כמו שצולמה.';
    if (m === 'bad-body') return 'ה־AI צייר יד או זרוע מיותרת, אז התמונה לא הוחלה. כדאי לנסות שוב.';
    if (m === 'lost-people') return 'ה־AI החזיר תמונה בלי האנשים שבצילום, אז היא לא הוחלה. כדאי לנסות שוב, לבחור מנוע אחר בראש הלשונית, או להשתמש במנוע שבמחשב.';
    if (m === 'quota-plan') {
      var a = FS.aiLeftInfo || {}, per = a.per === 'month' ? 'החודש' : a.per === 'day' ? 'היום' : a.per === 'pass' ? 'בכרטיס האירוע' : 'בתקופת הניסיון';
      return 'נוצלו כל ' + (a.max || '') + ' עיצובי ה־AI בענן שכלולים בתוכנית ' + per + '. ' + (a.per === 'day' || a.per === 'month' ? 'המכסה מתחדשת ' + (a.per === 'day' ? 'מחר' : 'בתחילת החודש') + '. ' : '') + 'בינתיים עובדים העיצובים ב"🖥️ מיד, על המחשב" ומנוע ה־AI שבמחשב, בלי הגבלה. לעוד עיצובים בענן: ⭐ שדרוג התוכנית.';
    }
    if (m === 'quota') return 'המכסה החינמית היומית של עיצובי ה־AI בענן נגמרה (בערך כמה עשרות עיצובים ביום; מתאפסת כל לילה). בינתיים עובדים העיצובים ב"🖥️ מיד, על המחשב", ובתוכנה למחשב עם כרטיס מסך: מנוע ה־AI המקומי, בלי הגבלה.';
    if (m === 'rate-limited') return 'יותר מדי בקשות ברצף. מחכים דקה ומנסים שוב.';
    if (m === 'timeout') return 'ה־AI לא ענה בזמן. נסו שוב.';
    if (m === 'local-slow') return 'המחשב הזה איטי מדי לעיצוב הזה, אז עצרתי כדי לא לעכב את האירוע. העיצובים המובנים מוכנים תוך שניות.';
    if (m === 'offline') return FS.localAI && FS.localAI.isReady && FS.localAI.isReady() ? 'אין חיבור לשרת ה־AI, ומנוע ה־AI שבמחשב לא הצליח הפעם. מנסים שוב.' : 'אין חיבור לשרת ה־AI. כדי שהעיצובים יעבדו גם בלי אינטרנט, מתקינים את מנוע ה־AI שבמחשב: ☰ ← 🖥️ AI מקומי.';
    /* an error of this program (not a code from the server) says what it was, so it can be found and fixed */
    var own = m && !/^[a-z0-9-]+$/.test(m) ? ' (' + m.slice(0, 100) + ')' : '';
    return 'ה־AI לא הצליח הפעם.' + (FS.lastAiDetail ? ' (' + FS.lastAiDetail.slice(0, 140) + ')' : own || ' נסו שוב או ניסוח אחר.');
  };
  function toEnglish(text) {
    if (!hasHeb(text)) return Promise.resolve(text);
    return FS.askServer({ action: 'ai', tag: 'photo', prompt: 'Translate this image description to a short English image-generation prompt. Answer with the prompt only:\n' + text })
      .then(function (r) { return r && r.ok && r.text ? r.text.replace(/^["'\s]+|["'\s]+$/g, '') : text; }).catch(function () { return text; });
  }
  /* draw a picture into a w x h canvas, cropping to fill */
  function cover(im, w, h) {
    w = Math.round(w); h = Math.round(h); var c = FS.canvas(w, h), k = Math.max(w / im.naturalWidth, h / im.naturalHeight);
    c.getContext('2d').drawImage(im, (w - im.naturalWidth * k) / 2, (h - im.naturalHeight * k) / 2, im.naturalWidth * k, im.naturalHeight * k); return c;
  }
  /* Gemini's image model through the server first; Pollinations (free, no key) when the server cannot */
  function generate(prompt, w, h) {
    var shape = w > h * 1.05 ? 'landscape' : h > w * 1.05 ? 'portrait' : 'square';
    return FS.askServer({ action: 'image', prompt: 'Create one image: ' + prompt + '. Aspect ratio ' + shape + ' (' + Math.round(w) + 'x' + Math.round(h) + '). No text, no watermark.' }).then(function (r) {
      if (!r || !r.ok || !r.image) throw new Error((r && r.error) || 'ai-failed');
      var bin = atob(r.image), u8 = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      return FS.loadImg(URL.createObjectURL(new Blob([u8], { type: r.mime || 'image/png' })));
    }).catch(function (e) {
      var first = e && e.message;
      return toEnglish(prompt).then(function (en) {
        var url = 'https://image.pollinations.ai/prompt/' + encodeURIComponent(en) + '?width=' + Math.round(w) + '&height=' + Math.round(h) + '&nologo=true&seed=' + Math.floor(Math.random() * 1e6);
        return FS.loadImg(url);
      }).catch(function () { throw new Error(first || 'ai-failed'); });
    }).then(function (im) { return cover(im, w, h); });
  }
  /* turn the near-white area joined to the given seeds transparent */
  function clearWhite(c, seeds, tol) {
    var w = c.width, h = c.height, x = c.getContext('2d', { willReadFrequently: true }), id = x.getImageData(0, 0, w, h), d = id.data, seen = new Uint8Array(w * h), st = [];
    function white(i) { return d[i * 4] > 255 - tol && d[i * 4 + 1] > 255 - tol && d[i * 4 + 2] > 255 - tol; }
    seeds.forEach(function (s) { if (white(s)) { seen[s] = 1; st.push(s); } });
    while (st.length) { var i = st.pop(), px = i % w; d[i * 4 + 3] = 0;
      [i - 1, i + 1, i - w, i + w].forEach(function (q) { if (q >= 0 && q < w * h && !seen[q] && Math.abs((q % w) - px) <= 1 && white(q)) { seen[q] = 1; st.push(q); } }); }
    x.putImageData(id, 0, 0); return c;
  }
  function edgeSeeds(w, h) { var s = []; for (var i = 0; i < w; i += 3) { s.push(i, (h - 1) * w + i); } for (i = 0; i < h; i += 3) { s.push(i * w, i * w + w - 1); } return s; }
  function promptText() { var t = $('#gen-prompt').value.trim(); if (!t) { FS.toast('כותבים תיאור קודם'); $('#gen-prompt').focus(); } return t; }
  function genBusy(promise) { FS.busy('יוצר… (עד חצי דקה)'); return promise.then(function (r) { FS.busy(); return r; }, function (e) { FS.busy(); FS.toast('היצירה לא הצליחה. ' + FS.aiError(e && e.message), 6000); return new Promise(function () {}); }); }
  $('#gen-bg').addEventListener('click', function () {
    var t = promptText(), p = FS.cur(); if (!t) return; if (!p) return FS.toast('בוחרים תמונה קודם');
    var im = FS.img(p.src), k = 1024 / Math.max(im.naturalWidth, im.naturalHeight);
    genBusy(generate(t + ', background scenery, photographic, no people', im.naturalWidth * k, im.naturalHeight * k)).then(function (c) {
      return FS.loadImg(c.toDataURL('image/jpeg', 0.9)).then(function (bi) { return setBg('image', { src: bi.src }); });
    });
  });
  $('#gen-sticker').addEventListener('click', function () {
    var t = promptText(); if (!t) return; if (!FS.cur()) return FS.toast('בוחרים תמונה קודם');
    genBusy(generate(t + ', cute die-cut sticker, bold outline, centered, plain white background', 768, 768)).then(function (c) {
      clearWhite(c, edgeSeeds(c.width, c.height), 28);
      return FS.loadImg(c.toDataURL('image/png')).then(function (im) { var d = FS.cur().doc; FS.addLayer({ type: 'image', src: im.src, s: Math.min(d.w, d.h) * 0.38 / im.naturalWidth }); });
    });
  });
  $('#gen-frame').addEventListener('click', function () {
    var t = promptText(); if (!t) return; var p = FS.cur(), d = p ? p.doc : { w: 1200, h: 1800 }, k = 1024 / Math.max(d.w, d.h);
    genBusy(generate(t + ', ornamental decorative photo frame border only, the whole center is empty plain white, flat illustration', d.w * k, d.h * k)).then(function (c) {
      clearWhite(c, [Math.floor(c.height / 2) * c.width + Math.floor(c.width / 2)], 40);
      return FS.addUserFrame(c.toDataURL('image/png'), 'AI: ' + t.slice(0, 24));
    }).then(function (f) {
      if (f.solid) FS.toast('במסגרת שנוצרה לא נמצא מרכז ריק. כדאי לנסות שוב.', 5000);
      else if (p) FS.useFrame({ kind: 'png', id: f.id, opacity: 1, tint: '#d4a843', tintAmt: 0, clip: false });
      FS.openTab('frames');
    });
  });
  $('#gen-photo').addEventListener('click', function () {
    var t = promptText(); if (!t) return;
    genBusy(generate(t, 1216, 832)).then(function (c) { c.toBlob(function (b) { FS.addFiles([new File([b], 'AI ' + t.slice(0, 20) + '.jpg', { type: 'image/jpeg' })]); }, 'image/jpeg', 0.92); });
  });

  /* ---------- the editing assistant ---------- */
  $('#ai-ask').addEventListener('click', function () {
    var p = FS.cur(), out = $('#ai-out'); if (!p) return FS.toast('בוחרים תמונה קודם');
    var c = small(FS.img(p.src), 1024), occ = $('#ai-occasion').value;
    var frames = FS.GEN_FRAMES.map(function (f) { return f.id + ' (' + f.name + ')'; }).join(', ');
    var prompt = 'You are a senior photo retoucher. Look at the photo' + (occ ? ' (occasion: ' + occ + ')' : '') + ' and answer ONLY with JSON, Hebrew text values:\n' +
      '{"why":"2-3 short sentences in Hebrew: what to improve and why","adj":{"exposure":0,"contrast":0,"highlights":0,"shadows":0,"whites":0,"blacks":0,"temp":0,"tint":0,"vibrance":0,"saturation":0,"clarity":0,"sharpen":0,"vignette":0},' +
      '"captions":["3 short Hebrew captions to print on the photo"],"frame":"one id from: ' + frames + '","frameColor":"#hex"}\nValues are -100..100 (sharpen 0..100); keep edits natural.';
    out.innerHTML = '<p class="hint">מנתח את התמונה…</p>';
    FS.askServer({ action: 'ai', tag: 'photo', prompt: prompt, image: c.toDataURL('image/jpeg', 0.85).split(',')[1], mime: 'image/jpeg' }).then(function (r) {
      if (!r || !r.ok) throw new Error(r && r.error || 'ai');
      var j = JSON.parse(String(r.text).replace(/^[^{]*/, '').replace(/[^}]*$/, ''));
      var h = '<p>' + FS.esc(j.why || '') + '</p><button class="btn primary small" id="ai-apply">✔ החלת העריכה המומלצת</button>';
      if (j.frame) h += ' <button class="btn small" id="ai-frame">🖼️ מסגרת מומלצת</button>';
      (j.captions || []).slice(0, 4).forEach(function (t, i) { h += '<button class="chip-cap" data-cap="' + i + '">＋ ' + FS.esc(t) + '</button>'; });
      out.innerHTML = h;
      $('#ai-apply').addEventListener('click', function () { var a = Object.assign({}, FS.ADJ0); for (var k in j.adj || {}) if (k in a) a[k] = FS.clamp(Math.round(Number(j.adj[k]) || 0), -100, 100); p.doc.photo.adj = a; FS.changed(); });
      if ($('#ai-frame')) $('#ai-frame').addEventListener('click', function () { var def = FS.GEN_FRAMES.filter(function (f) { return f.id === j.frame; })[0]; if (def) FS.useFrame({ kind: 'gen', id: def.id, color: /^#[0-9a-f]{6}$/i.test(j.frameColor || '') ? j.frameColor : def.color, thick: 1, opacity: 1 }); });
      $$('[data-cap]', out).forEach(function (b) { b.addEventListener('click', function () { var d = p.doc; FS.addLayer({ type: 'text', text: j.captions[b.dataset.cap], size: Math.round(Math.min(d.w, d.h) * 0.07), font: 'Amatic SC', weight: 700, color: '#ffffff', shadow: true, y: d.h * 0.85, align: 'center' }); }); });
    }).catch(function (e) {
      var m = String(e && e.message);
      out.innerHTML = '<p class="hint">' + FS.aiError(m) + ' בינתיים אפשר להשתמש ב"שיפור אוטומטי" בלשונית עריכה, שעובד בלי אינטרנט.</p>';
    });
  });
})();
