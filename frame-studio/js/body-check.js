/* EXPERIMENT, not loaded by any page: on 19 real photos the finger count was often wrong, and hands were called armless because
   the pose model misses people. Not to be used to turn a design down until it is measured again.
   ✋ Hands and bodies in an AI design, checked on this computer before print (v290). MediaPipe's hand and pose models, shipped with
   the site (models/hand_landmarker.task, models/pose_landmarker_lite.task). FS.bodyCheck(im, faces) → { ok, why, hands, finds }.
   The hand model always answers with five fingers, so it cannot count them: the fingers are counted in the picture itself, along
   arcs across an open hand. What it can find: more hands than the people have, a hand joined to no arm, a hand of an impossible
   size next to the face, and an open hand with more or fewer than five fingers. A closed, hidden or gloved hand is not judged:
   the check catches a part of the faults, never all, and the picture is still looked at by a person. */
(function () {
  'use strict';
  var FS = window.FS; if (!FS || !FS.loadVision) return;
  var hp = null, pp = null;
  function make(kind, file, opt) {
    return FS.loadVision().then(function (v) {
      var o = function (dev) { return Object.assign({ baseOptions: { modelAssetPath: new URL('models/' + file, location.href).href, delegate: dev }, runningMode: 'IMAGE' }, opt); };
      return v.m[kind].createFromOptions(v.fs, o('CPU'));
    });
  }
  function hands() { if (!hp) { hp = make('HandLandmarker', 'hand_landmarker.task', { numHands: 10, minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5 }); hp.catch(function () { hp = null; }); } return hp; }
  function poses() { if (!pp) { pp = make('PoseLandmarker', 'pose_landmarker_lite.task', { numPoses: 6, minPoseDetectionConfidence: 0.5 }); pp.catch(function () { pp = null; }); } return pp; }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

  /* the picture (and four overlapping quarters, for small hands) → hands in pixels, each once */
  function findHands(lm, c) {
    var W = c.width, H = c.height, out = [], parts = [[0, 0, W, H], [0, 0, W * 0.6, H * 0.6], [W * 0.4, 0, W * 0.6, H * 0.6], [0, H * 0.4, W * 0.6, H * 0.6], [W * 0.4, H * 0.4, W * 0.6, H * 0.6]];
    parts.forEach(function (q, i) {
      var t = c; if (i) { t = FS.canvas(Math.round(q[2]), Math.round(q[3])); t.getContext('2d').drawImage(c, q[0], q[1], q[2], q[3], 0, 0, t.width, t.height); }
      var r = lm.detect(t);
      (r.landmarks || []).forEach(function (l, j) {
        var p = l.map(function (a) { return { x: q[0] + a.x * q[2], y: q[1] + a.y * q[3] }; }), s = ((r.handednesses || r.handedness)[j] || [{}])[0].score || 0, palm = Math.max(dist(p[0], p[9]), dist(p[5], p[17]) * 1.1), cx = (p[0].x + p[9].x) / 2, cy = (p[0].y + p[9].y) / 2;
        var same = out.filter(function (o) { return Math.hypot(o.cx - cx, o.cy - cy) < Math.max(o.palm, palm) * 0.6; })[0];
        if (!same) out.push({ p: p, palm: palm, cx: cx, cy: cy, score: s, seen: 1 }); else { same.seen++; if (s > same.score) { same.p = p; same.palm = palm; same.cx = cx; same.cy = cy; same.score = s; } }
      });
    });
    return out;
  }
  /* open fingers of a hand: each finger's tip further from the wrist than its middle joint, and nearly straight */
  function openFingers(p) {
    return [[5, 6, 8], [9, 10, 12], [13, 14, 16], [17, 18, 20]].filter(function (f) { var a = p[f[0]], b = p[f[1]], t = p[f[2]]; return dist(p[0], t) > dist(p[0], b) * 1.1 && dist(a, t) > (dist(a, b) + dist(b, t)) * 0.93; }).length;
  }
  /* skin runs along arcs across the four fingers; the most common number over several arcs, null when it is not clear */
  function countFingers(x, h, W, H) {
    var p = h.p; if (openFingers(p) < 4) return null;
    var tips = [8, 12, 16, 20], mids = [6, 10, 14, 18], gap = 1e9; for (var i = 0; i < 3; i++) gap = Math.min(gap, dist(p[tips[i]], p[tips[i + 1]])); if (gap < h.palm * 0.16 || h.palm < 40) return null;   /* fingers held together, or too small */
    var B = Math.ceil(h.palm * 2.6), x0 = Math.max(0, Math.round(h.cx - B)), y0 = Math.max(0, Math.round(h.cy - B)), w = Math.min(W, Math.round(h.cx + B)) - x0, hh = Math.min(H, Math.round(h.cy + B)) - y0, d = x.getImageData(x0, y0, w, hh).data;
    function px(a) { var X = Math.round(a.x) - x0, Y = Math.round(a.y) - y0; if (X < 0 || Y < 0 || X >= w || Y >= hh) return null; var k = (Y * w + X) * 4; return [d[k], d[k + 1], d[k + 2]]; }
    var tone = [5, 6, 9, 10, 13, 14, 17, 18].map(function (k) { return px(p[k]); }).filter(Boolean); if (tone.length < 6) return null;
    var m = [0, 1, 2].map(function (k) { var s = tone.map(function (t) { return t[k]; }).sort(function (a, b) { return a - b; }); return s[s.length >> 1]; });
    function skin(a) { var c = px(a); if (!c) return false; var l = (c[0] + c[1] + c[2]) / (m[0] + m[1] + m[2] + 1); return l > 0.5 && l < 1.7 && Math.abs(c[0] / (c[1] + 1) - m[0] / (m[1] + 1)) < 0.28 && Math.abs(c[2] / (c[1] + 1) - m[2] / (m[1] + 1)) < 0.28; }
    var votes = {};
    [0.25, 0.4, 0.55, 0.7].forEach(function (t) {
      var pts = tips.map(function (tp, i) { var a = p[mids[i]], b = p[tp]; return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }; });
      pts.unshift({ x: pts[0].x + (pts[0].x - pts[1].x) * 0.7, y: pts[0].y + (pts[0].y - pts[1].y) * 0.7 }); var n = pts.length; pts.push({ x: pts[n - 1].x + (pts[n - 1].x - pts[n - 2].x) * 0.7, y: pts[n - 1].y + (pts[n - 1].y - pts[n - 2].y) * 0.7 });
      var runs = 0, len = 0, hole = 0, min = h.palm * 0.07;
      for (var i = 0; i < pts.length - 1; i++) { var L = Math.ceil(dist(pts[i], pts[i + 1])); for (var s = 0; s < L; s++) { if (skin({ x: pts[i].x + (pts[i + 1].x - pts[i].x) * s / L, y: pts[i].y + (pts[i + 1].y - pts[i].y) * s / L })) { len++; hole = 0; } else if (++hole > 2) { if (len >= min) runs++; len = 0; } } }
      if (len >= min) runs++; votes[runs] = (votes[runs] || 0) + 1;
    });
    var best = Object.keys(votes).sort(function (a, b) { return votes[b] - votes[a]; })[0]; return votes[best] >= 3 ? Number(best) + 1 : null;   /* and the thumb */
  }
  FS.bodyLook = function (im, faces) {
    return Promise.all([hands(), poses()]).then(function (lm) {
      var k = Math.min(1, 1400 / Math.max(im.naturalWidth || im.width, im.naturalHeight || im.height)), W = Math.round((im.naturalWidth || im.width) * k), H = Math.round((im.naturalHeight || im.height) * k), c = FS.canvas(W, H), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, W, H);
      var F = (faces || []).map(function (f) { return { x: (f.x + f.w / 2) * k, y: (f.y + f.h / 2) * k, w: f.w * k }; }), P = (lm[1].detect(c).landmarks || []).map(function (l) { return l.map(function (a) { return { x: a.x * W, y: a.y * H, v: a.visibility }; }); });
      return { W: W, H: H, people: P.length, faces: F.length, hands: findHands(lm[0], c).map(function (h) {
        var near = F.slice().sort(function (a, b) { return Math.hypot(a.x - h.cx, a.y - h.cy) - Math.hypot(b.x - h.cx, b.y - h.cy); })[0], arm = null;
        P.forEach(function (q) { [15, 16].forEach(function (i) { var r = Math.hypot(q[i].x - h.p[0].x, q[i].y - h.p[0].y) / h.palm; if (arm == null || r < arm) arm = r; }); });
        return { cx: h.cx, cy: h.cy, palm: h.palm, score: h.score, seen: h.seen, toFace: near ? h.palm / near.w : null, arm: arm, open: openFingers(h.p), fingers: countFingers(x, h, W, H), p: h.p };
      }) };
    });
  };
})();
