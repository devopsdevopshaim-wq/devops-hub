/* Keeping the real faces (Oct 26). Image models redraw faces, and the free ones often bend them. For the looks that must stay a
   photograph of the same people (on the real person, superheroes, smart edits), every face of the original is put back into the AI
   result: the face landmarks of both pictures are found on this computer (MediaPipe FaceLandmarker, models/face_landmarker.task,
   no internet), the original face is turned, scaled and moved onto the new head (a least-squares similarity fit on stable points),
   and it is laid in through a soft oval mask. A face that moved or turned too much (the fit error is large) is left as the model
   drew it. FS.keepFaces(original, result) → a new image, or null.
   v289: the light on the face is the new picture's: the features (the fine part) come from the photo, the light and shade (the
   broad part) from the face the model drew at the same place, so a face from a flash photo is lit by the sunset like the suit
   under it. The hair, the ears and the neck are always the model's. facesKept / facesLeft count the clear faces.
   On/off: localStorage 'fs-ai-keepfaces' (on unless '0'). */
(function () {
  'use strict';
  var FS = window.FS;
  if (!FS) return;
  var OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
  var ALIGN = [33, 133, 362, 263, 1, 4, 61, 291, 199, 152, 10, 234, 454, 168, 6];
  FS.keepFacesOn = function (v) { try { if (v !== undefined) localStorage.setItem('fs-ai-keepfaces', v ? '1' : '0'); return localStorage.getItem('fs-ai-keepfaces') !== '0'; } catch (e) { return true; } };

  function canvasOf(im, W, H) { var c = FS.canvas(W, H), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, W, H); return c; }
  function detect(lm, c) {
    var k = Math.min(1, 1280 / Math.max(c.width, c.height)), s = k < 1 ? canvasOf(c, Math.round(c.width * k), Math.round(c.height * k)) : c;
    var r = lm.detect(s);
    return (r.faceLandmarks || []).map(function (pts) { return pts.map(function (q) { return { x: q.x * c.width, y: q.y * c.height, z: q.z * c.width }; }); });
  }
  /* v290: the landmarker looks at a whole picture and misses a face that is small in it (a couple standing further back: 0 of 2
     found). The face finder says where each face is, and each is then measured in a close crop of its own. */
  function detectAll(lm, c) {
    var L = detect(lm, c); if (!FS.detectFaces) return Promise.resolve(L);
    return FS.detectFaces(c).catch(function () { return []; }).then(function (F) {
      /* v299: heads side by side: the landmarker laid one more face across two of them. Two faces closer than half a face are one;
         the one that sits on a face the finder saw stays */
      function away(P) { var b = box(P); return (F || []).reduce(function (m, f) { return Math.min(m, Math.hypot(f.x + f.w / 2 - b.cx, f.y + f.h / 2 - b.cy) / b.w); }, 9); }
      if (F && F.length) L = L.filter(function (P, i) { var b = box(P), d = away(P); return !L.some(function (R, j) { var e = box(R), dr = away(R); return j !== i && Math.hypot(e.cx - b.cx, e.cy - b.cy) < Math.max(b.w, e.w) * 0.5 && (dr < d || dr === d && j < i); }); });
      (F || []).forEach(function (f) {
        var cx = f.x + f.w / 2, cy = f.y + f.h / 2;
        if (L.some(function (P) { var b = box(P); return Math.hypot(b.cx - cx, b.cy - cy) < Math.max(b.w, f.w) * 0.6; })) return;
        var s = Math.max(f.w, f.h) * 2.2, X = Math.max(0, cx - s / 2), Y = Math.max(0, cy - s / 2), w = Math.min(c.width - X, s), h = Math.min(c.height - Y, s), z = 512 / Math.max(w, h), t = FS.canvas(Math.round(w * z), Math.round(h * z)), x = t.getContext('2d');
        x.imageSmoothingQuality = 'high'; x.drawImage(c, X, Y, w, h, 0, 0, t.width, t.height);
        var best = null, bd = 1e9; (lm.detect(t).faceLandmarks || []).forEach(function (pts) { var P = pts.map(function (q) { return { x: X + q.x * w, y: Y + q.y * h, z: q.z * w }; }), b = box(P), d = Math.hypot(b.cx - cx, b.cy - cy); if (d < bd) { bd = d; best = P; } });
        if (best && bd < Math.max(f.w, f.h) * 0.6 && !L.some(function (P) { var b = box(P), e = box(best); return Math.hypot(b.cx - e.cx, b.cy - e.cy) < Math.max(b.w, e.w) * 0.5; })) L.push(best);
      });
      return L;
    });
  }
  /* v299: a face the finder missed in the answer, looked for in a close crop where it stands in the photo (heads close together hide one another) */
  function lookAt(lm, c, P, others) {
    var b = box(P), out = null;
    [[1.7], [2.4], [1.35], [1.7, 1], [2.4, 1], [1.35, 1]].some(function (v) {
      var m = v[0];
      var s = Math.max(b.w, b.h) * m, X = Math.max(0, b.cx - s / 2), Y = Math.max(0, b.cy - s / 2), w = Math.min(c.width - X, s), h = Math.min(c.height - Y, s), z = 512 / Math.max(w, h), t = FS.canvas(Math.round(w * z), Math.round(h * z)), x = t.getContext('2d'), bd = b.w * 0.5;
      x.imageSmoothingQuality = 'high'; x.drawImage(c, X, Y, w, h, 0, 0, t.width, t.height);
      /* the heads beside it painted over, so the finder settles on this one */
      if (v[1]) others.forEach(function (o) { var e = box(o); x.fillStyle = '#777'; x.beginPath(); x.ellipse((e.cx - X) * z, (e.cy - Y) * z, e.w * 0.46 * z, e.h * 0.5 * z, 0, 0, 7); x.fill(); });
      (lm.detect(t).faceLandmarks || []).forEach(function (pts) { var Q = pts.map(function (q) { return { x: X + q.x * w, y: Y + q.y * h, z: q.z * w }; }), e = box(Q), d = Math.hypot(e.cx - b.cx, e.cy - b.cy), r = e.w / b.w; if (d < bd && r > 0.6 && r < 1.6) { bd = d; out = Q; } });
      return !!out;
    });
    return out;
  }
  function box(pts) { var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; OVAL.forEach(function (i) { var q = pts[i]; x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }); return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 }; }
  /* the similarity (scale, rotation, move) that takes the original face's points onto the new face's points */
  function fit(P, Q) {
    var n = ALIGN.length, px = 0, py = 0, qx = 0, qy = 0;
    ALIGN.forEach(function (i) { px += P[i].x; py += P[i].y; qx += Q[i].x; qy += Q[i].y; }); px /= n; py /= n; qx /= n; qy /= n;
    var a = 0, b = 0, nn = 0;
    ALIGN.forEach(function (i) { var x = P[i].x - px, y = P[i].y - py, u = Q[i].x - qx, v = Q[i].y - qy; a += x * u + y * v; b += x * v - y * u; nn += x * x + y * y; });
    var c = a / nn, s = b / nn, tx = qx - (c * px - s * py), ty = qy - (s * px + c * py), err = 0;
    ALIGN.forEach(function (i) { var X = c * P[i].x - s * P[i].y + tx, Y = s * P[i].x + c * P[i].y + ty; err += Math.hypot(X - Q[i].x, Y - Q[i].y); });
    return { c: c, s: s, tx: tx, ty: ty, err: err / n, scale: Math.hypot(c, s) };
  }
  /* v290: costumes. The photo's eyes, nose and mouth inside the head the AI drew (another jaw, cheeks and forehead) looked like somebody
     else; the photo's whole head cut out and laid on looked pasted, with no neck. So the AI's head is reshaped first: the picture is
     bent smoothly, only around the face, until the outline and the features stand as in the photo; the hair, the neck and the collar go
     along and stay joined. The photo's whole face then fits it edge to edge. Returns the new points of the face. */
  var BEND = OVAL.concat([33, 133, 362, 263, 70, 105, 107, 336, 334, 300, 1, 4, 98, 327, 61, 291, 0, 17, 168, 50, 280, 205, 425]);
  function areaOf(K) { var a = 0; OVAL.forEach(function (i, n) { var q = K[i], z = K[OVAL[(n + 1) % OVAL.length]]; a += q.x * z.y - z.x * q.y; }); return Math.abs(a) / 2; }
  /* v294: how far the drawn face is from the photo's, expression too: every point after the best fit, and the mouth, the eyes and the
     brows on their own (a closed mouth or a frown makes somebody else). Over the distance between the eyes; 0 is the same face. */
  /* how far the bones of two faces are apart in depth (over the distance between the eyes), after one is turned, sized and moved
     onto the other: Horn's closed form, the best turn as a quaternion */
  var BONES = [33, 133, 362, 263, 1, 6, 98, 327, 2, 152, 234, 454, 172, 397, 70, 300, 105, 334, 10, 168, 197, 5, 4, 127, 356, 58, 288];
  function bones(P, Q) {
    if (P[1].z == null || Q[1].z == null) return 1;
    function mid(K) { var m = [0, 0, 0]; BONES.forEach(function (i) { m[0] += K[i].x; m[1] += K[i].y; m[2] += K[i].z; }); return BONES.map(function (i) { return [K[i].x - m[0] / BONES.length, K[i].y - m[1] / BONES.length, K[i].z - m[2] / BONES.length]; }); }
    var a = mid(P), b = mid(Q), S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], aa = 0, i, j, k, t;
    a.forEach(function (p, n) { for (i = 0; i < 3; i++) { aa += p[i] * p[i]; for (j = 0; j < 3; j++) S[i][j] += p[i] * b[n][j]; } });
    var N = [[S[0][0] + S[1][1] + S[2][2], S[1][2] - S[2][1], S[2][0] - S[0][2], S[0][1] - S[1][0]], [0, S[0][0] - S[1][1] - S[2][2], S[0][1] + S[1][0], S[2][0] + S[0][2]], [0, 0, S[1][1] - S[0][0] - S[2][2], S[1][2] + S[2][1]], [0, 0, 0, S[2][2] - S[0][0] - S[1][1]]];
    for (i = 0; i < 4; i++) for (j = 0; j < i; j++) N[i][j] = N[j][i];
    var q = [1, 0.01, 0.01, 0.01], lift = N.reduce(function (m, r) { return Math.max(m, r.reduce(function (x, y) { return x + Math.abs(y); }, 0)); }, 0);   /* the lift makes the wanted value the largest one */
    for (k = 0; k < 200; k++) { t = N.map(function (r, n) { return r[0] * q[0] + r[1] * q[1] + r[2] * q[2] + r[3] * q[3] + lift * q[n]; }); var l = Math.hypot(t[0], t[1], t[2], t[3]) || 1; q = t.map(function (x) { return x / l; }); }
    var w = q[0], x = q[1], y = q[2], z = q[3], R = [[1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)], [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)], [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]], r = a.map(function (p) { return R.map(function (o) { return o[0] * p[0] + o[1] * p[1] + o[2] * p[2]; }); }), up = 0, e = 0;
    r.forEach(function (p, n) { up += p[0] * b[n][0] + p[1] * b[n][1] + p[2] * b[n][2]; }); up /= aa || 1;
    r.forEach(function (p, n) { e += Math.hypot(up * p[0] - b[n][0], up * p[1] - b[n][1], up * p[2] - b[n][2]); });
    return e / r.length / (Math.hypot(Q[33].x - Q[263].x, Q[33].y - Q[263].y, Q[33].z - Q[263].z) || 1);
  }
  FS.faceBones = bones;
  function likeness(P, Q) {
    var T = fit(P, Q), io = Math.hypot(Q[33].x - Q[263].x, Q[33].y - Q[263].y) || 1, ip = Math.hypot(P[33].x - P[263].x, P[33].y - P[263].y) || 1, t = 0, n = Math.min(P.length, 468);
    for (var i = 0; i < n; i++) { var x = T.c * P[i].x - T.s * P[i].y + T.tx, y = T.s * P[i].x + T.c * P[i].y + T.ty; t += Math.hypot(x - Q[i].x, y - Q[i].y); }
    function gap(K, u, a, b) { return Math.hypot(K[a].x - K[b].x, K[a].y - K[b].y) / u; }
    function diff(a, b) { return Math.abs(gap(P, ip, a, b) - gap(Q, io, a, b)); }
    return { all: t / n / io, mouth: Math.max(diff(13, 14), diff(61, 291) / 2), eyes: (diff(159, 145) + diff(386, 374)) / 2, brows: (diff(105, 159) + diff(334, 386) + diff(107, 336)) / 3 };
  }
  function reshape(rc, P, Q, W, H, part) {
    part = part === undefined ? 1 : part;
    var T = fit(P, Q), g = Math.atan2(T.s, T.c), s = Math.max(T.scale * 0.95, Math.min(T.scale * 1.2, Math.sqrt(areaOf(Q) / areaOf(P)))), c = Math.cos(g) * s, n = Math.sin(g) * s, bp = { x: 0, y: 0 }, bq = { x: 0, y: 0 };
    OVAL.forEach(function (i) { bp.x += P[i].x; bp.y += P[i].y; bq.x += Q[i].x; bq.y += Q[i].y; }); var m = OVAL.length;
    var tx = bq.x / m - (c * bp.x - n * bp.y) / m, ty = bq.y / m - (n * bp.x + c * bp.y) / m, N = P.map(function (q) { return { x: c * q.x - n * q.y + tx, y: n * q.x + c * q.y + ty }; });
    var b = box(N), R = b.w * 0.75, X = Math.max(0, Math.floor(b.x - R)), Y = Math.max(0, Math.floor(b.y - R)), BW = Math.min(W - X, Math.ceil(b.w + 2 * R)), BH = Math.min(H - Y, Math.ceil(b.h + 2 * R)), st = Math.max(4, Math.round(b.w / 45)), gw = Math.ceil(BW / st) + 2, gh = Math.ceil(BH / st) + 2, DX = new Float32Array(gw * gh), DY = new Float32Array(gw * gh);
    var pts = BEND.map(function (i) { return { x: N[i].x, y: N[i].y, dx: (Q[i].x - N[i].x) * part, dy: (Q[i].y - N[i].y) * part }; }), s2 = Math.pow(b.w * 0.09, 2), rad = b.w / 2, ry = b.h / 2;
    for (var y = 0; y < gh; y++) for (var x = 0; x < gw; x++) {
      var px = X + x * st, py = Y + y * st, sw = 0, sx = 0, sy = 0; pts.forEach(function (q) { var d = (q.x - px) * (q.x - px) + (q.y - py) * (q.y - py), w = 1 / ((d + s2) * (d + s2)); sw += w; sx += q.dx * w; sy += q.dy * w; });
      /* full on the face, fading to nothing at the edge of the area */
      var e = Math.hypot((px - b.cx) / rad, (py - b.cy) / ry), f = e <= 1 ? 1 : e >= 2.3 ? 0 : 0.5 + 0.5 * Math.cos((e - 1) / 1.3 * Math.PI);
      DX[y * gw + x] = sx / sw * f; DY[y * gw + x] = sy / sw * f;
    }
    var ctx = rc.getContext('2d', { willReadFrequently: true }), S = ctx.getImageData(X, Y, BW, BH), O = ctx.createImageData(BW, BH), a = S.data, o = O.data;
    for (y = 0; y < BH; y++) for (x = 0; x < BW; x++) {
      var u = x / st, v = y / st, u0 = u | 0, v0 = v | 0, fu = u - u0, fv = v - v0, k = v0 * gw + u0;
      var dx = (DX[k] * (1 - fu) + DX[k + 1] * fu) * (1 - fv) + (DX[k + gw] * (1 - fu) + DX[k + gw + 1] * fu) * fv, dy = (DY[k] * (1 - fu) + DY[k + 1] * fu) * (1 - fv) + (DY[k + gw] * (1 - fu) + DY[k + gw + 1] * fu) * fv;
      var ax = Math.max(0, Math.min(BW - 1.001, x + dx)), ay = Math.max(0, Math.min(BH - 1.001, y + dy)), a0 = ax | 0, b0 = ay | 0, p2 = ax - a0, p3 = ay - b0, i = (b0 * BW + a0) * 4, j = (y * BW + x) * 4;
      for (var h = 0; h < 3; h++) o[j + h] = (a[i + h] * (1 - p2) + a[i + 4 + h] * p2) * (1 - p3) + (a[i + BW * 4 + h] * (1 - p2) + a[i + BW * 4 + 4 + h] * p2) * p3; o[j + 3] = 255;
    }
    ctx.putImageData(O, X, Y);
    return N;
  }
  /* the hair the AI drew takes the colour of the person's own hair (a dark-haired woman came out blond), in the design's light:
     both hairs are found by the person model; `lit` is how the light on the face changed, for each colour */
  function hairOf(seg, c, b) {
    var S = b.w * 2.7, X = b.cx - S / 2, Y = b.cy - S * 0.58, z = 256, t = FS.canvas(z, z), x = t.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(c, X, Y, S, S, 0, 0, z, z);
    var r = seg.segment(t), m = r.confidenceMasks[1], a = m.getAsFloat32Array().slice(0), w = m.width, h = m.height, d = x.getImageData(0, 0, z, z).data, s = [0, 0, 0], n = 0; if (r.close) r.close();
    for (var v = 0; v < z; v++) for (var u = 0; u < z; u++) { if (a[(v * h / z | 0) * w + (u * w / z | 0)] < 0.85 || Math.abs(u / z - 0.5) > 0.34) continue; var i = (v * z + u) * 4; s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; n++; }
    return { X: X, Y: Y, S: S, a: a, w: w, h: h, n: n, rgb: s.map(function (q) { return q / Math.max(1, n); }) };
  }
  function ownHair(seg, oc, rc, P, Q, lit, W, H) {
    var A = hairOf(seg, oc, box(P)), B = hairOf(seg, rc, box(Q)); if (A.n < 700 || B.n < 700) return;   /* bald, covered or too little to tell */
    /* only darker and less coloured, never tinted: a gain for each colour turned the shine of the hair blue */
    var lum = function (q) { return q[0] * 0.3 + q[1] * 0.59 + q[2] * 0.11; }, sat = function (q) { return (Math.max(q[0], q[1], q[2]) - Math.min(q[0], q[1], q[2])) / (Math.max(q[0], q[1], q[2]) + 4); };
    var own = A.rgb.map(function (q, k) { return q * lit[k]; }), dark = Math.max(0.5, Math.min(1, (lum(own) + 4) / (lum(B.rgb) + 4))), pale = Math.max(0.35, Math.min(1, (sat(own) + 0.04) / (sat(B.rgb) + 0.04)));
    var ll = lum(lit) || 1, warm = lit.map(function (q) { return Math.max(0.55, Math.min(1.4, q / ll)); });   /* paler towards a grey in the light of the scene: plain grey made golden hair olive green */
    var brown = warm[0] > warm[1] * 1.05 ? Math.min(0.87, Math.max(0.72, own[1] / Math.max(1, own[0]))) : 9;   /* never greener than the person's own hair in a warm light */
    var x0 = Math.max(0, Math.floor(B.X)), y0 = Math.max(0, Math.floor(B.Y)), bw = Math.min(W, Math.ceil(B.X + B.S)) - x0, bh = Math.min(H, Math.ceil(B.Y + B.S)) - y0; if (bw < 8 || bh < 8) return;
    var ctx = rc.getContext('2d', { willReadFrequently: true }), I = ctx.getImageData(x0, y0, bw, bh), d = I.data;
    for (var y = 0; y < bh; y++) for (var x = 0; x < bw; x++) {
      var u = Math.max(0, Math.min(B.w - 1.001, (x0 + x - B.X) / B.S * B.w - 0.5)), v = Math.max(0, Math.min(B.h - 1.001, (y0 + y - B.Y) / B.S * B.h - 0.5)), p = (v | 0) * B.w + (u | 0), fu = u - (u | 0), fv = v - (v | 0);
      var m = (B.a[p] * (1 - fu) + B.a[p + 1] * fu) * (1 - fv) + (B.a[p + B.w] * (1 - fu) + B.a[p + B.w + 1] * fu) * fv, edge = Math.min(1, Math.min(x, y, bw - 1 - x, (bh - 1 - y) * 0.4) / (bw * 0.08)); m = Math.max(0, Math.min(1, (m - 0.15) / 0.6)) * edge; if (!m) continue;
      var i = (y * bw + x) * 4; var l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11, sun = 1 - 0.75 * Math.max(0, Math.min(1, (l - 140) / 70)), dk = 1 + (dark - 1) * 0.85 * m * sun, pl = 1 + (pale - 1) * 0.8 * m * sun;   /* sunlight on the rim of the hair stays golden (it came out grey-green) */ for (var k = 0; k < 3; k++) { var grey = l * warm[k]; d[i + k] = (grey + (d[i + k] - grey) * pl) * dk; } if (m > 0.02 && d[i + 1] > d[i] * brown) d[i + 1] += (d[i] * brown - d[i + 1]) * Math.min(1, m * 4) * Math.max(0, Math.min(1, (d[i + 1] - d[i + 2]) / (d[i + 1] * 0.25 + 1) - 0.2));   /* only yellow-green: black and bluish hair turned violet */
    }
    ctx.putImageData(I, x0, y0);
  }
  /* the person's own hair, hairline and ears: how much of each place of the region X,Y,BW,BH is head (hair or face skin) both in the
     photo (moved by T) and in the design. The outline of the head, the neck and anything worn on it stay the design's. */
  function headOf(seg, c, b) {
    var S = b.w * 2.7, X = b.cx - S / 2, Y = b.cy - S * 0.58, z = 256, t = FS.canvas(z, z), x = t.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(c, X, Y, S, S, 0, 0, z, z);
    var r = seg.segment(t), h1 = r.confidenceMasks[1], w = h1.width, h = h1.height, a = h1.getAsFloat32Array(), f = r.confidenceMasks[3].getAsFloat32Array(), o = new Float32Array(w * h); for (var i = 0; i < o.length; i++) o[i] = Math.min(1, a[i] + f[i]); if (r.close) r.close();
    return function (px, py) { var u = (px - X) / S * w - 0.5, v = (py - Y) / S * h - 0.5; if (u < 0 || v < 0 || u >= w - 1 || v >= h - 1) return 0; var u0 = u | 0, v0 = v | 0, fu = u - u0, fv = v - v0, n = v0 * w + u0; return (o[n] * (1 - fu) + o[n + 1] * fu) * (1 - fv) + (o[n + w] * (1 - fu) + o[n + w + 1] * fu) * fv; };
  }
  function headMask(seg, oc, rc, P, Q, T, X, Y, BW, BH) {
    var A = headOf(seg, oc, box(P)), b = box(Q), B = headOf(seg, rc, b), k = 160 / Math.max(BW, BH), w = Math.max(8, Math.round(BW * k)), h = Math.max(8, Math.round(BH * k)), c = FS.canvas(w, h), x = c.getContext('2d', { willReadFrequently: true }), I = x.createImageData(w, h), n = T.scale * T.scale, both = 0, any = 0;
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) {
      var px = X + (i + 0.5) / k, py = Y + (j + 0.5) / k, dx = px - T.tx, dy = py - T.ty, e = Math.hypot((px - b.cx) / (b.w / 2), (py - b.cy) / (b.h / 2)), hA = A((T.c * dx + T.s * dy) / n, (T.c * dy - T.s * dx) / n), hB = B(px, py), v = Math.min(hA, hB) * Math.max(0, Math.min(1, (1.6 - e) / 0.2));
      if (e > 0.9 && e < 1.5 && py < b.cy) { if (hA > 0.6 && hB > 0.6) both++; if (hA > 0.6 || hB > 0.6) any++; }
      I.data[(j * w + i) * 4 + 3] = v > 0.6 ? 255 : 0;
    }
    x.putImageData(I, 0, 0);
    if (window.console) console.warn('AI head fit: hair ' + (both / Math.max(1, any)).toFixed(2));
    if (both < any * 0.83) return null;   /* another hairline than in the photo: strips of skin showed in the hair */
    /* drawn in from the edge, softly, so nothing of the photo's background comes along */
    var s2 = FS.canvas(w, h), y = s2.getContext('2d', { willReadFrequently: true }); y.filter = 'blur(' + Math.max(1, b.w * k * 0.035).toFixed(1) + 'px)'; y.drawImage(c, 0, 0); y.filter = 'none';
    var J = y.getImageData(0, 0, w, h); for (i = 3; i < J.data.length; i += 4) J.data[i] = Math.max(0, Math.min(255, (J.data[i] - 135) * 2.3)); y.putImageData(J, 0, 0);
    var out = FS.canvas(BW, BH), z = out.getContext('2d', { willReadFrequently: true }); z.imageSmoothingQuality = 'high'; z.drawImage(s2, 0, 0, BW, BH); return z.getImageData(0, 0, BW, BH).data;
  }
  /* whole: costumes, the head reshaped and the whole face laid in; without it only the features (as in v289) */
  FS.keepFaces = function (orig, res, whole) {
    if (!FS.getLandmarker || !FS.keepFacesOn()) return Promise.resolve(null);
    return Promise.all([FS.getLandmarker(), whole && FS.getSegmenter ? FS.getSegmenter().catch(function () { return null; }) : null]).then(function (tools) {
      var lm = tools[0], seg = tools[1] && tools[1].multi ? tools[1] : null;
      var W = res.naturalWidth || res.width, H = res.naturalHeight || res.height;
      var oc = canvasOf(orig, W, H), rc = canvasOf(res, W, H);
      return Promise.all([detectAll(lm, oc), detectAll(lm, rc)]).then(function (both) {
      var OF = both[0], RF = both[1], used = {}, done = 0;
      if (!OF.length || !RF.length) return null;
      /* the people posing (small faces far behind are background) */
      var top = OF.reduce(function (m, P) { return Math.max(m, box(P).w); }, 0), clear = OF.filter(function (P) { return box(P).w >= Math.max(W * 0.035, top * 0.33); }).length;
      /* who is who: the face at the same place; and when the design moved the people (a new pose), as many clear faces on both
         sides are the same people in the same order from left to right */
      var pair = OF.map(function (P) {
        var bo = box(P), best = -1, bd = 1e9;
        RF.forEach(function (Q, j) { if (used[j]) return; var br = box(Q), d = Math.hypot(br.cx - bo.cx, br.cy - bo.cy), ratio = br.w / bo.w; if (d < bo.w * 0.9 && ratio > 0.55 && ratio < 1.8 && d < bd) { bd = d; best = j; } });
        if (best >= 0) used[best] = 1; return best;
      });
      function posing(L, min) { var t = L.reduce(function (m, P) { return Math.max(m, box(P).w); }, 0); return L.map(function (P, j) { return { j: j, b: box(P) }; }).filter(function (f) { return f.b.w >= Math.max(W * min, t * 0.33); }).sort(function (a, b) { return a.b.cx - b.b.cx; }); }
      var po0 = posing(OF, 0.035), pr0 = posing(RF, 0.012), moved = po0.length === pr0.length && po0.some(function (f) { return pair[f.j] < 0; });
      if (moved) { used = {}; pair = OF.map(function () { return -1; }); po0.forEach(function (f, n) { pair[f.j] = pr0[n].j; used[pr0[n].j] = 1; }); }
      /* v299: natural for every costume, a group of 4 and more and small faces too (owner): a face laid in or bent looked distorted.
         Each face is only measured; one that is somebody else's, or could not be matched, sends the picture to be drawn again */
      var natural = whole === 'natural', missed = 0, hidden = 0;
      /* a person posing: big enough, and not cut by the edge of the photo (half a face cannot be measured; the people count still covers it) */
      function poses(P) { var b = box(P); return b.w >= Math.max(W * 0.02, top * 0.45) && b.x > W * 0.004 && b.x + b.w < W * 0.996 && b.y > 0; }
      if (natural) OF.forEach(function (P, i) {
        if (pair[i] >= 0 || !poses(P)) return;
        var Q = moved ? null : lookAt(lm, rc, P, RF);
        if (Q && !RF.some(function (R, j) { return used[j] && Math.hypot(box(R).cx - box(Q).cx, box(R).cy - box(Q).cy) < box(Q).w * 0.5; })) { pair[i] = RF.push(Q) - 1; used[pair[i]] = 1; }
        /* one that cannot be read on its own in the photo either (half behind another head) cannot be measured: the people count covers it */
        else if (Q || moved || lookAt(lm, oc, P, OF.filter(function (O) { return O !== P; }))) missed++; else hidden++;
      });
      var out = rc, ox = out.getContext('2d', { willReadFrequently: true }), offMax = 0;
      OF.forEach(function (P, pi) {
        var best = pair[pi]; if (best < 0) return;
        if (natural && box(P).w < top * 0.33) return;   /* far behind: the AI may keep them or not */
        var bad = function () { if (natural && poses(P)) missed++; };
        var Q = RF[best], T = fit(P, Q), br = box(Q);
        if (T.err > br.w * 0.075) return bad(); var same = T.err / br.w, tilt = Math.abs(Math.atan2(T.s, T.c));
        /* a head turned another way than in the photo cannot take the photo's face (it came out smeared): how far the nose stands
           between the two sides of the face, and between the brow and the chin */
        if (whole) { var turn = function (K) { var l = Math.hypot(K[1].x - K[234].x, K[1].y - K[234].y), r = Math.hypot(K[1].x - K[454].x, K[1].y - K[454].y), u = Math.hypot(K[1].x - K[10].x, K[1].y - K[10].y), d = Math.hypot(K[1].x - K[152].x, K[1].y - K[152].y); return [l / (l + r), u / (u + d)]; }, t0 = turn(P), t1 = turn(Q); if (window.console) console.warn('AI head fit: turn ' + (t0[0] - t1[0]).toFixed(3) + ' ' + (t0[1] - t1[1]).toFixed(3)); if (Math.abs(t0[0] - t1[0]) > 0.13 || Math.abs(t0[1] - t1[1]) > 0.1) {
          /* v295: the design draws its own head, so a head turned a little another way is no fault: the bones of the face are compared
             in depth, turned back to the photo's angle. Measured on 34 live faces and 630 pairs of other people: the same person
             0.014-0.043, others half above 0.058. Up to 0.036 the picture stays; a head turned far away is still drawn again */
          var deep = natural && Math.abs(t0[0] - t1[0]) <= 0.24 && Math.abs(t0[1] - t1[1]) <= 0.14 ? bones(P, Q) : 1; if (natural && window.console) console.warn('AI turned face: bones ' + deep.toFixed(3));
          if (deep > 0.036) return bad();
          var lt = likeness(P, Q); offMax = Math.max(offMax, deep + lt.mouth * 0.6 + lt.eyes * 0.6 + lt.brows * 0.6); done++; return;
        } }
        /* v294: 'natural': the head stays the one the AI drew, in the light of the scene and joined to its body. Nothing of the photo is laid on it (it looked cut out and stuck on). */
        if (natural) {
          var off9 = FS.faceShapeDiff ? FS.faceShapeDiff(P, Q) : 0; if (window.console) console.warn('AI natural face: shape ' + off9.toFixed(3));
          if (off9 > 0.11) { offMax = Math.max(offMax, 0.2); return; }   /* somebody else's face: drawn again, never shown */
          var lk = likeness(P, Q), lo = lk.all + lk.mouth * 0.6 + lk.eyes * 0.6 + lk.brows * 0.6; offMax = Math.max(offMax, lo);
          if (window.console) console.warn('AI likeness: ' + lo.toFixed(3) + ' (all ' + lk.all.toFixed(3) + ' mouth ' + lk.mouth.toFixed(3) + ' eyes ' + lk.eyes.toFixed(3) + ' brows ' + lk.brows.toFixed(3) + ')');
          /* v296: the drawn face stays exactly as drawn. Bending it to the photo's proportions pinched the mouth and skewed the face. */
          done++; return;
        }
        if (whole) { Q = reshape(rc, P, Q, W, H); T = fit(P, Q); br = box(Q); }
        var kx = whole ? (tilt < 0.1 ? 0.935 : 0.985) : 0.86, /* a tilted head gets no hair of the photo, so its face goes to the very edge: the end of the brow the AI drew stood beside the real one */ ku = whole ? 0.93 : 0.76, kd = whole ? 0.965 : 0.9;
        /* the region: the new face's box with a margin */
        var m = br.w * (whole && seg ? 0.6 : 0.25), X = Math.max(0, Math.floor(br.x - m)), Y = Math.max(0, Math.floor(br.y - m)), BW = Math.min(W - X, Math.ceil(br.w + m * 2)), BH = Math.min(H - Y, Math.ceil(br.h + m * 2));
        if (BW < 8 || BH < 8) return;
        /* the original face moved onto the new head */
        var fc = FS.canvas(BW, BH), fx = fc.getContext('2d', { willReadFrequently: true });
        fx.setTransform(T.c, T.s, -T.s, T.c, T.tx - X, T.ty - Y); fx.imageSmoothingQuality = 'high'; fx.drawImage(oc, 0, 0); fx.setTransform(1, 0, 0, 1, 0, 0);
        /* a soft oval, inside both the original's face and the new one: the hairline, the ears and the jaw's edge stay the model's */
        function oval(R, sx, up, dn, cv) { var u = R, cx = 0, cy = 0, h = cv.getContext('2d'); u.forEach(function (q) { cx += q.x; cy += q.y; }); cx /= u.length; cy /= u.length;
          h.beginPath(); u.forEach(function (q, i) { var x = cx + (q.x - cx) * sx, y = cy + (q.y - cy) * (q.y < cy ? up : dn); if (i) h.lineTo(x, y); else h.moveTo(x, y); }); h.closePath(); return h; }
        var po = OVAL.map(function (i) { var q = P[i]; return { x: T.c * q.x - T.s * q.y + T.tx - X, y: T.s * q.x + T.c * q.y + T.ty - Y }; }), qo = OVAL.map(function (i) { return { x: Q[i].x - X, y: Q[i].y - Y }; });
        var hard = FS.canvas(BW, BH), hx = hard.getContext('2d'); hx.fillStyle = '#fff';
        hx.save(); oval(po, kx, ku, kd, hard).clip(); oval(qo, kx, ku, kd, hard).fill(); hx.restore();
        var mc = FS.canvas(BW, BH), mx = mc.getContext('2d', { willReadFrequently: true }); mx.filter = 'blur(' + Math.max(2, br.w * (whole ? 0.035 : 0.055)).toFixed(1) + 'px)'; mx.drawImage(hard, 0, 0); mx.filter = 'none';
        /* the broad light of each face: a small copy, only the skin inside the whole face, blurred (the transparent outside does not count) */
        var g = Math.min(1, 120 / Math.max(BW, BH)), gw = Math.max(4, Math.round(BW * g)), gh = Math.max(4, Math.round(BH * g));
        function light(src, sxx, syy, part, all) {
          var a = FS.canvas(gw, gh), ax = a.getContext('2d'), f = FS.canvas(BW, BH), fh = f.getContext('2d');
          fh.save(); if (!all) { var up9 = whole ? 0.97 : 0.88; oval(po, 0.95, up9, 0.96, f).clip(); oval(qo, 0.95, up9, 0.96, f).clip(); } fh.drawImage(src, sxx, syy, BW, BH, 0, 0, BW, BH); fh.restore();
          ax.imageSmoothingQuality = 'high'; ax.drawImage(f, 0, 0, gw, gh);
          var b = FS.canvas(gw, gh), bx = b.getContext('2d', { willReadFrequently: true }); bx.filter = 'blur(' + Math.max(1.5, br.w * g * (part || 0.13)).toFixed(1) + 'px)'; bx.drawImage(a, 0, 0);
          return bx.getImageData(0, 0, gw, gh).data;
        }
        var L0 = light(fc, 0, 0), L1 = light(rc, X, Y);
        if (whole && seg) {
          var a0 = [0, 0, 0], a1 = [0, 0, 0]; for (var jj = 0; jj < gw * gh; jj++) if (L0[jj * 4 + 3] > 200 && L1[jj * 4 + 3] > 200) for (var kk = 0; kk < 3; kk++) { a0[kk] += L0[jj * 4 + kk]; a1[kk] += L1[jj * 4 + kk]; }
          try { ownHair(seg, oc, rc, P, Q, a0.map(function (q, n) { return Math.max(0.5, Math.min(1.7, (a1[n] + 1) / (q + 1))); }), W, H); } catch (e) { if (window.console) console.warn('ownHair', e); }
        }
        var head = null;
        if (window.console) console.warn('AI head fit: ' + same.toFixed(3) + ', tilt ' + tilt.toFixed(3));
        /* v293: a head tilted another way than in the photo takes only the face: the photo's hair on it left smears */
        if (whole && seg && box(P).w > top * 0.62 && tilt < 0.1) { try { head = headMask(seg, oc, rc, P, Q, T, X, Y, BW, BH); } catch (e) { if (window.console) console.warn('headMask', e); } }
        /* how much brighter or darker, and warmer or cooler, the new light is at each place (three gains on the small copy) */
        var gain = new Float32Array(gw * gh * 3);
        for (var j = 0; j < gw * gh; j++) for (var k = 0; k < 3; k++) gain[j * 3 + k] = L0[j * 4 + 3] > 12 && L1[j * 4 + 3] > 12 ? Math.max(0.3, Math.min(2.6, (L1[j * 4 + k] + 6) / (L0[j * 4 + k] + 6))) : 1;
        if (whole) {
          /* the skin keeps its own colour: the design's light changes how bright it is, and only a part of its tint; no hot spots */
          var sm = 0, sl = 0; for (j = 0; j < gw * gh; j++) if (L0[j * 4 + 3] > 200 && L1[j * 4 + 3] > 200) { sm += L1[j * 4] * 0.3 + L1[j * 4 + 1] * 0.59 + L1[j * 4 + 2] * 0.11; sl += L0[j * 4] * 0.3 + L0[j * 4 + 1] * 0.59 + L0[j * 4 + 2] * 0.11; }
          var mean = Math.max(0.5, Math.min(1.5, (sm + 1) / (sl + 1)));
          for (j = 0; j < gw * gh; j++) {
            var g3 = j * 3, gl = gain[g3] * 0.3 + gain[g3 + 1] * 0.59 + gain[g3 + 2] * 0.11, on = Math.min(L0[j * 4 + 3], L1[j * 4 + 3]) / 255, l2 = mean * Math.pow(Math.max(0.55, Math.min(1.6, gl / mean)), 0.88);
            for (k = 0; k < 3; k++) { var ti = Math.max(0.75, Math.min(1.3, gain[g3 + k] / gl)); gain[g3 + k] = mean + (l2 * (1 + (ti - 1) * 0.55) - mean) * on; }
          }
        }
        /* v293: the colour of the light follows the design closely too (only the hue, the brightness and every feature stay the photo's):
           a pink face with a violet patch on the cheek, from the grey light of the photo, looked glued on in a golden sunset */
        if (whole) {
          var C0 = light(fc, 0, 0, 0.045), C1 = light(rc, X, Y, 0.045), E0 = head ? light(fc, 0, 0, 0.03, true) : null, E1 = head ? light(rc, X, Y, 0.03, true) : null, lu = function (a, b, c) { return a * 0.3 + b * 0.59 + c * 0.11 + 1; };
          var hue = function (A, B, n, part) {
            var a4 = n * 4, a3 = n * 3, w0 = [0, 1, 2].map(function (q) { return A[a4 + q] * gain[a3 + q]; }), y0 = lu(w0[0], w0[1], w0[2]), y1 = lu(B[a4], B[a4 + 1], B[a4 + 2]);
            for (var q = 0; q < 3; q++) gain[a3 + q] *= 1 + (Math.max(0.7, Math.min(1.35, ((B[a4 + q] + 1) / y1) / ((w0[q] + 1) / y0))) - 1) * 0.8 * part;
          };
          for (j = 0; j < gw * gh; j++) {
            var on4 = Math.min(1, Math.min(C0[j * 4 + 3], C1[j * 4 + 3]) / 255 * 1.6);
            if (on4 > 0) hue(C0, C1, j, on4);
            if (on4 < 1 && head) hue(E0, E1, j, 1 - on4);   /* the temples, the ears and the hair, past the oval of the face */
          }
        }
        /* something in front of the head or shining on it in the photo (a red light, a hand) is not hair: a place whose tint is far from
           both the person's own skin and own hair stays the design's; so do the small faces behind the people posing */
        var far = null;
        if (head) {
          var small = function (src, a, b2) { var c1 = FS.canvas(gw, gh), x1 = c1.getContext('2d', { willReadFrequently: true }), c2 = FS.canvas(gw, gh), x2 = c2.getContext('2d', { willReadFrequently: true }); x1.imageSmoothingQuality = 'high'; x1.drawImage(src, a, b2, BW, BH, 0, 0, gw, gh); x2.filter = 'blur(' + Math.max(1, br.w * g * 0.03).toFixed(1) + 'px)'; x2.drawImage(c1, 0, 0); return x2.getImageData(0, 0, gw, gh).data; };
          var F0 = small(fc, 0, 0), hr = hairOf(seg, oc, box(P)).rgb, sk = [0, 0, 0], sn = 0; far = new Float32Array(gw * gh);
          for (j = 0; j < gw * gh; j++) if (L0[j * 4 + 3] > 200) { for (k = 0; k < 3; k++) sk[k] += L0[j * 4 + k]; sn++; } sk = sk.map(function (q) { return q / Math.max(1, sn); });
          var off = function (n, c) { return Math.hypot((F0[n] - F0[n + 1]) - (c[0] - c[1]), (F0[n + 2] - F0[n + 1]) - (c[2] - c[1])); };
          for (j = 0; j < gw * gh; j++) far[j] = Math.max(0, Math.min(1, 1 - (Math.min(off(j * 4, sk), off(j * 4, hr)) - 32) / 22));
        }
        /* v293: another head close by in the photo. Its hair is not laid on this person, nor on the face of a smaller one it hides partly */
        var occF = null, occH = null;
        if (whole && OF.length > 1) {
          occF = new Float32Array(gw * gh).fill(1); occH = new Float32Array(gw * gh).fill(1); var bs = box(P), T2 = T.scale * T.scale;
          OF.forEach(function (O) {
            if (O === P) return; var bo = box(O), hides = bo.w > bs.w * 1.1;
            for (var y7 = 0; y7 < gh; y7++) for (var x7 = 0; x7 < gw; x7++) {
              var ex = X + (x7 + 0.5) / g - T.tx, ey = Y + (y7 + 0.5) / g - T.ty, d7 = Math.hypot(((T.c * ex + T.s * ey) / T2 - bo.cx) / (bo.w / 2), ((T.c * ey - T.s * ex) / T2 - bo.cy) / (bo.h / 2)), n7 = y7 * gw + x7;
              occH[n7] = Math.min(occH[n7], Math.max(0, Math.min(1, (d7 - 1.35) / 0.4))); if (hides) occF[n7] = Math.min(occF[n7], Math.max(0, Math.min(1, (d7 - 1.15) / 0.35)));
            }
          });
        }
        /* v292: a face that is small or out of focus in the photo made a blurred face on a sharp body. How much fine detail each face
           has is measured inside the oval; a soft one gives only its shape (the head is bent to it already) and its broad light and
           colour, and the fine detail stays the design's, which was drawn from the same face. The broad light (over 16% of the face) is
           mostly the design's too: a pink patch of the photo's own lamp stayed on a beard under a stormy sky. */
        var soft = 0, lowP = null, lowD = null, wideP = null, wideD = null, rd = null, eyes = [], mouthY = Q[17].y - Y;
        if (whole) {
          var fine = function (src, a, b3) { var z = 120 / br.w, w1 = Math.max(8, Math.round(BW * z)), h1 = Math.max(8, Math.round(BH * z)), c1 = FS.canvas(w1, h1), x1 = c1.getContext('2d', { willReadFrequently: true }); x1.imageSmoothingQuality = 'high'; x1.drawImage(src, a, b3, BW, BH, 0, 0, w1, h1);
            var c2 = FS.canvas(w1, h1), x2 = c2.getContext('2d', { willReadFrequently: true }); x2.filter = 'blur(1.6px)'; x2.drawImage(c1, 0, 0); var p1 = x1.getImageData(0, 0, w1, h1).data, p2 = x2.getImageData(0, 0, w1, h1).data, e2 = 0, m2 = 0, n2 = 0;
            for (var y5 = 0; y5 < h1; y5++) for (var x5 = 0; x5 < w1; x5++) { var gx = (x5 / z + X - br.cx) / (br.w * 0.38), gy = (y5 / z + Y - br.cy) / (br.h * 0.38); if (gx * gx + gy * gy > 1) continue; var i5 = (y5 * w1 + x5) * 4; e2 += Math.abs(p1[i5 + 1] - p2[i5 + 1]); m2 += p1[i5 + 1]; n2++; }
            return e2 / Math.max(1, m2) * (n2 ? 1 : 0); };
          var own = fine(fc, 0, 0), drawn = fine(rc, X, Y); soft = Math.max(0, Math.min(1, (0.8 - own / Math.max(1e-6, drawn)) / 0.25));
          /* v293: a face with enough pixels of its own is never soft: a shiny design has more contrast, and mixing the two gave a double eye */
          var native = box(P).w * (orig.naturalWidth || orig.width) / W; soft *= Math.max(0, Math.min(1, (220 - native) / 70));
          if (window.console) console.warn('AI face detail: photo ' + own.toFixed(3) + ', design ' + drawn.toFixed(3) + ', soft ' + soft.toFixed(2));
        }
        if (soft > 0) {
          var low = function (src, a, b4, part) { var pad = FS.canvas(BW, BH), h6 = pad.getContext('2d', { willReadFrequently: true }); h6.filter = 'blur(' + Math.max(2, br.w * part).toFixed(1) + 'px)'; h6.drawImage(src, a, b4, BW, BH, 0, 0, BW, BH); return h6.getImageData(0, 0, BW, BH).data; };
          lowP = low(fc, 0, 0, 0.03); lowD = low(rc, X, Y, 0.03); wideP = low(fc, 0, 0, 0.16); wideD = low(rc, X, Y, 0.16); rd = ox.getImageData(X, Y, BW, BH).data;
          /* eyes looking another way than in the photo: two irises in one eye came out grey. There the design's own eye stays whole. */
          var look = function (K, e) { if (!K[e[2]]) return null; var ax = K[e[1]].x - K[e[0]].x, ay = K[e[1]].y - K[e[0]].y, n2 = ax * ax + ay * ay, ix = K[e[2]].x - K[e[0]].x, iy = K[e[2]].y - K[e[0]].y; return [(ix * ax + iy * ay) / n2, (iy * ax - ix * ay) / n2]; };
          eyes = [[33, 133, 468], [362, 263, 473]].map(function (e) {
            var a1 = look(P, e), a2 = look(RF[best], e), d6 = a1 && a2 ? Math.hypot(a1[0] - a2[0], a1[1] - a2[1]) : 0; if (window.console) console.warn('AI face gaze: ' + d6.toFixed(3));
            return { x: (Q[e[0]].x + Q[e[1]].x) / 2 - X, y: (Q[e[0]].y + Q[e[1]].y) / 2 - Y, r: Math.hypot(Q[e[0]].x - Q[e[1]].x, Q[e[0]].y - Q[e[1]].y) * 0.75, w: Math.max(0, Math.min(1, (d6 - 0.06) / 0.05)) };
          });
          var ew = (eyes[0].w + eyes[1].w) / 2; eyes = ew > 0.1 ? eyes.map(function (e) { e.w = ew; return e; }) : [];   /* both eyes alike */
        }
        /* v293: a clear face is sharpened a little, for print (never more than 16 levels, so no halo and no noise) */
        var edge = null; if (whole && soft < 0.5) { var ec = FS.canvas(BW, BH), e8 = ec.getContext('2d', { willReadFrequently: true }); e8.filter = 'blur(' + Math.max(1, br.w * 0.007).toFixed(1) + 'px)'; e8.drawImage(fc, 0, 0); edge = e8.getImageData(0, 0, BW, BH).data; }
        var fd = fx.getImageData(0, 0, BW, BH), md = mx.getImageData(0, 0, BW, BH).data;
        for (var yy = 0; yy < BH; yy++) for (var xx = 0; xx < BW; xx++) {
          var i = (yy * BW + xx) * 4, al = md[i + 3], o7 = Math.min(gh - 1, yy * gh / BH | 0) * gw + Math.min(gw - 1, xx * gw / BW | 0); if (occF) al *= occF[o7]; if (head && head[i + 3] > al) { var fx0 = Math.min(gw - 1, xx * gw / BW | 0), fy0 = Math.min(gh - 1, yy * gh / BH | 0); al = Math.max(al, head[i + 3] * far[fy0 * gw + fx0] * (occH ? occH[o7] : 1) * (1 - soft)); /* soft hair of a soft photo is a grey patch: the design's hair stays */ } if (!al) { fd.data[i + 3] = 0; continue; }
          var u = Math.max(0, Math.min(gw - 1.001, (xx + 0.5) * gw / BW - 0.5)), v = Math.max(0, Math.min(gh - 1.001, (yy + 0.5) * gh / BH - 0.5)), u0 = u | 0, v0 = v | 0, fu = u - u0, fv = v - v0, n0 = v0 * gw + u0;
          var keepD = 1; eyes.forEach(function (e) { var q = Math.hypot(xx - e.x, (yy - e.y) * 1.3) / e.r; keepD = Math.min(keepD, 1 - e.w * Math.max(0, Math.min(1, (1.25 - q) / 0.35))); });
          /* a dark beard under the mouth is the design's: the photo's lighter one laid a grey patch on it */
          if (soft > 0 && yy > mouthY) keepD *= 1 - 0.8 * Math.min(1, (yy - mouthY) / (br.h * 0.08)) * Math.max(0, Math.min(1, (75 - (lowD[i] + lowD[i + 1] + lowD[i + 2]) / 3) / 35));
          var up8 = 0; if (edge) { var q8 = (fd.data[i] - edge[i]) * 0.3 + (fd.data[i + 1] - edge[i + 1]) * 0.59 + (fd.data[i + 2] - edge[i + 2]) * 0.11; up8 = Math.max(-16, Math.min(16, q8 * 0.7)) * (1 - soft); }
          for (k = 0; k < 3; k++) {
            var t = (gain[n0 * 3 + k] * (1 - fu) + gain[(n0 + 1) * 3 + k] * fu) * (1 - fv) + (gain[(n0 + gw) * 3 + k] * (1 - fu) + gain[(n0 + gw + 1) * 3 + k] * fu) * fv;
            /* the features: how dark or light each place is, three quarters of it without its own tint (coloured lamps in the photo) */
            var lit = 1 + (t - 1) * 0.92, rim = 1 - Math.max(0, Math.min(1, (soft > 0 ? (lowD[i] + lowD[i + 1] + lowD[i + 2] - wideD[i] - wideD[i + 1] - wideD[i + 2]) / 3 - 14 : 0) / 30)),   /* a rim light of the scene stays whole */
                band = function (j) { return (lowP[j] - wideP[j]) * lit - (lowD[j] - wideD[j]); }, own1 = (fd.data[i + k] + up8) * lit;
            fd.data[i + k] = soft > 0 ? own1 * (1 - soft) + soft * (rd[i + k] + ((band(i + k) * 0.25 + (band(i) + band(i + 1) + band(i + 2)) * 0.25) * 0.9 + (wideP[i + k] * lit - wideD[i + k]) * 0.25) * rim * keepD) : own1;
          }
          fd.data[i + 3] = fd.data[i + 3] * al / 255;
        }
        fx.putImageData(fd, 0, 0);
        ox.drawImage(fc, X, Y); done++;
      });
      if (!done) return null;
      return new Promise(function (ok) { out.toBlob(function (bl) { ok(bl ? FS.loadImg(URL.createObjectURL(bl)) : null); }, 'image/jpeg', 0.94); }).then(function (im) { if (im) { im.facesKept = done; im.facesLeft = Math.max(0, clear - done); im.facesSame = po0.length === pr0.length; im.facesNatural = natural; im.facesAll = natural && !missed; if (window.console && natural) console.warn('AI faces: ' + done + ' measured, ' + missed + ' not, ' + hidden + ' half hidden'); im.faceOff = natural && missed ? Math.max(offMax, 0.11) : offMax; } return im; });
      });
    }).catch(function (e) { if (window.console) console.warn('keepFaces', e); return null; });
  };
})();
