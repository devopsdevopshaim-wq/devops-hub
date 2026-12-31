/* The people studio, engine side: which person or thing was clicked, filling what was erased, retouching a face, a new
   background, a wider photo, and the AI looks on the people. All but the AI looks, "edit in words" and a drawn scene work on
   this device without internet. Canvas in, canvas out; the screen is js/people-studio.js. */
(function () {
  'use strict';
  var TZ = window.TZ, F = TZ.fig = TZ.fig || {}, BASE = new URL(window.TZ_MODELS || '../', location.href).href, w = null, wait = {}, n = 0;
  function cv(a, b) { return TZ.canvas(Math.max(1, Math.round(a)), Math.max(1, Math.round(b))); }
  function px(c) { return c.getContext('2d', { willReadFrequently: true }); }
  function copy(c) { var d = cv(c.width, c.height); px(d).drawImage(c, 0, 0); return d; } F.copy = copy;
  function to(c, W, H) { var d = cv(W, H), x = px(d); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, d.width, d.height); return d; } F.to = to;
  function blob(c, t, q) { return new Promise(function (ok, no) { c.toBlob(function (b) { if (b) ok(b); else no(new Error('blob')); }, t || 'image/jpeg', q || 0.95); }); } F.blob = blob;
  F.load = function (src) { var im = new Image(); im.src = src; return im.decode().then(function () { var c = cv(im.naturalWidth, im.naturalHeight); px(c).drawImage(im, 0, 0); return c; }); };
  function fromBlob(b) { var u = URL.createObjectURL(b); return F.load(u).then(function (c) { URL.revokeObjectURL(u); return c; }, function (e) { URL.revokeObjectURL(u); throw e; }); } F.fromBlob = fromBlob;
  function call(q, move, tick) {
    if (!w) { w = new Worker('js/pro-worker.js'); w.onmessage = function (e) { var m = e.data, p = wait[m.id]; if (!p) return; if (m.tick != null) { if (p.tick) p.tick(m.tick); return; } delete wait[m.id]; if (m.ok) p.ok(m.r); else p.no(new Error(m.err)); }; w.onerror = function (e) { var l = wait; wait = {}; w = null; Object.keys(l).forEach(function (k) { l[k].no(new Error('worker ' + (e.message || ''))); }); }; w.postMessage({ op: 'init', base: BASE, inst: !!(TZ.host && TZ.host.installed) }); }
    return new Promise(function (ok, no) { q.id = ++n; wait[q.id] = { ok: ok, no: no, tick: tick }; w.postMessage(q, move || []); });
  }
  F.fetchAll = function (tick) { return call({ op: 'get' }, null, tick); };
  /* the engines let go of their memory (about a gigabyte) when the studio closes */
  F.rest = function () { if (w) { w.terminate(); w = null; seen = null; var l = wait; wait = {}; Object.keys(l).forEach(function (k) { l[k].no(new Error('stopped')); }); } };

  /* ---------- masks: a canvas whose alpha says how much of the photo is chosen ---------- */
  var MAXM = 1280; F.maskFor = function (c) { var k = Math.min(1, MAXM / Math.max(c.width, c.height)); return cv(c.width * k, c.height * k); };
  function alpha(m) { var d = px(m).getImageData(0, 0, m.width, m.height).data, a = new Float32Array(m.width * m.height); for (var i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] / 255; return a; }
  function toMask(a, W, H) { var m = cv(W, H), x = px(m), D = x.createImageData(W, H); for (var i = 0; i < a.length; i++) { D.data[i * 4] = 197; D.data[i * 4 + 1] = 40; D.data[i * 4 + 2] = 61; D.data[i * 4 + 3] = Math.max(0, Math.min(1, a[i])) * 255; } x.putImageData(D, 0, 0); return m; }
  function boxBlur(a, W, H, r) {
    var t = new Float32Array(a.length), o = new Float32Array(a.length), x, y, s, k; if (r < 1) return a.slice();
    for (y = 0; y < H; y++) { s = 0; k = 0; for (x = -r; x < W; x++) { if (x + r < W) { s += a[y * W + x + r]; k++; } if (x - r - 1 >= 0) { s -= a[y * W + x - r - 1]; k--; } if (x >= 0) t[y * W + x] = s / k; } }
    for (x = 0; x < W; x++) { s = 0; k = 0; for (y = -r; y < H; y++) { if (y + r < H) { s += t[(y + r) * W + x]; k++; } if (y - r - 1 >= 0) { s -= t[(y - r - 1) * W + x]; k--; } if (y >= 0) o[y * W + x] = s / k; } }
    return o;
  }
  function mul(a, b) { var o = new Float32Array(a.length); for (var i = 0; i < a.length; i++) o[i] = a[i] * b[i]; return o; }
  /* the guided filter: p follows the edges of the picture g */
  function guided(g, p, W, H, r, eps) {
    var mg = boxBlur(g, W, H, r), mp = boxBlur(p, W, H, r), gg = boxBlur(mul(g, g), W, H, r), gp = boxBlur(mul(g, p), W, H, r), a = new Float32Array(g.length), b = new Float32Array(g.length), i;
    for (i = 0; i < g.length; i++) { a[i] = (gp[i] - mg[i] * mp[i]) / (gg[i] - mg[i] * mg[i] + eps); b[i] = mp[i] - a[i] * mg[i]; }
    a = boxBlur(a, W, H, r); b = boxBlur(b, W, H, r); for (i = 0; i < g.length; i++) a[i] = a[i] * g[i] + b[i]; return a;
  }
  function grow(a, W, H, r, cut) { var b = boxBlur(a, W, H, r); for (var i = 0; i < b.length; i++) b[i] = b[i] > (cut || 0.02) ? 1 : 0; return b; }
  F.size = function (m) { var a = alpha(m), s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return s / a.length; };
  F.bounds = function (m, cut) { var d = px(m).getImageData(0, 0, m.width, m.height).data, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, W = m.width; for (var i = 3; i < d.length; i += 4) if (d[i] > (cut || 40)) { var p = i >> 2, x = p % W, y = (p - x) / W; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }; };

  /* ---------- what was clicked ---------- */
  var seen = null;
  F.see = function (c, tick) {
    if (seen && seen.c === c) return seen.p; var k = 1024 / Math.max(c.width, c.height), q = cv(1024, 1024), x = px(q); x.fillStyle = 'rgb(124,116,104)'; x.fillRect(0, 0, 1024, 1024); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, c.width * k, c.height * k); var d = x.getImageData(0, 0, 1024, 1024).data;
    var me = { c: c, k: k }; seen = me; me.p = call({ op: 'see', px: d }, [d.buffer], tick); me.p.catch(function () { if (seen === me) seen = null; }); return me.p;
  };
  /* pts: [{x, y (0..1 of the photo), on}] -> up to three masks, small to large, each with its score */
  F.pick = function (c, pts, tick) {
    return F.see(c, tick).then(function () { var L = [], T = []; pts.forEach(function (p) { L.push(p.x * c.width * seen.k, p.y * c.height * seen.k); T.push(p.on === false ? 0 : 1); }); return call({ op: 'pick', points: L, labels: T }); }).then(function (r) {
      var W = 256 * c.width * seen.k / 1024, H = 256 * c.height * seen.k / 1024; return [0, 1, 2].map(function (i) { var t = cv(256, 256), x = px(t), D = x.createImageData(256, 256), s = 0; for (var j = 0; j < 65536; j++) { var v = r.masks[i * 65536 + j]; if (v > 0) s++; D.data[j * 4 + 3] = Math.max(0, Math.min(1, v * 0.12 + 0.5)) * 255; } x.putImageData(D, 0, 0); return { small: t, W: W, H: H, area: s, score: r.score[i], raw: r.masks.slice(i * 65536, i * 65536 + 65536) }; }).filter(function (m) { return m.area > 12; }).sort(function (a, b) { return a.area - b.area; });
    });
  };
  /* one answer at the mask's size, its edge drawn to the edges of the photo */
  F.fine = function (c, a) {
    var m = F.maskFor(c), W = m.width, H = m.height, x = px(m); x.imageSmoothingQuality = 'high'; x.drawImage(a.small, 0, 0, a.W, a.H, 0, 0, W, H); var p = alpha(m), d = px(to(c, W, H)).getImageData(0, 0, W, H).data, g = new Float32Array(W * H), i; for (i = 0; i < g.length; i++) { g[i] = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255; p[i] = Math.max(0, Math.min(1, (p[i] - 0.5) * 3 + 0.5)); }
    var r = Math.max(2, Math.round(Math.max(W, H) / 260)), q = guided(g, p, W, H, r, 0.0009), near = grow(p, W, H, r * 2, 0.02); for (i = 0; i < q.length; i++) q[i] = near[i] ? Math.max(0, Math.min(1, (q[i] - 0.5) * 2 + 0.5)) : 0; return toMask(q, W, H);
  };
  /* one person: the click finder's raw answer, from points down the body and the neighbours as "not this" */
  function person(c, face, others, tick, group) {
    var W = c.width, H = c.height, cx = (face.x + face.w / 2) / W, cy = (face.y + face.h / 2) / H, fh = face.h / H, pts = [{ x: cx, y: cy }, { x: cx, y: Math.min(0.985, cy + fh * 1.7) }];
    /* down the body too, where the group's outline says there is a body and nobody else stands nearer */
    if (group) { var gx = px(group); [3.1, 4.6].forEach(function (t) { var y = cy + fh * t; if (y > 0.98 || others.some(function (o) { return Math.abs((o.x + o.w / 2) / W - cx) * W < face.w * 0.9; })) return; if (gx.getImageData(Math.floor(cx * group.width), Math.floor(y * group.height), 1, 1).data[3] > 200) pts.push({ x: cx, y: y }); }); }
    others.forEach(function (o) { var ox = (o.x + o.w / 2) / W, oy = (o.y + o.h / 2) / H; pts.push({ x: ox, y: oy, on: false }); /* and the neighbour's chest, when it is clearly not this person's */ if (Math.abs(ox - cx) * W > face.w * 1.3) pts.push({ x: ox, y: Math.min(0.985, oy + o.h / H * 1.9), on: false }); });
    return F.pick(c, pts, tick).then(function (L) {
      var good = L.filter(function (m) { return m.score > 0.6; }), a = (good.length ? good : L).slice(-1)[0]; if (!a) throw new Error('none'); return a;
    });
  };
  /* a cut-out layer: the figure alone, nothing behind it */
  F.hollow = function (c) { if (c.hol != null) return c.hol; var d = px(to(c, 64, 64)).getImageData(0, 0, 64, 64).data, n = 0; for (var i = 3; i < d.length; i += 4) if (d[i] < 200) n++; return (c.hol = n > 60); };
  F.flat = function (c) { if (!F.hollow(c)) return c; if (c.fl) return c.fl; var o = cv(c.width, c.height), x = px(o); x.fillStyle = '#d9d6d2'; x.fillRect(0, 0, o.width, o.height); x.drawImage(c, 0, 0); return (c.fl = o); };
  /* an AI edit of a layer: drawn on a plain wall, then cut out again */
  F.keepHollow = function (c, f) { if (!F.hollow(c)) return f(c); return f(F.flat(c)).then(function (r) { return F.everyone(r).then(function (m) { if (!m) throw new Error('none'); return F.cutout(r, m); }); }); };
  F.WALL = '. Behind them only a plain, even light-grey studio wall, with no scenery, no objects and no shadow';
  F.everyone = function (c) { if (F.hollow(c)) { var h = F.maskFor(c); px(h).drawImage(c, 0, 0, h.width, h.height); return Promise.resolve(h); } return TZ.people(c.toDataURL('image/jpeg', 0.92)).then(function (pp) { if (pp.part < 0.01) return null; var m = F.maskFor(c); return toMask(alpha(to(pp.alpha, m.width, m.height)), m.width, m.height); }); };
  /* every person a layer of their own: who stands in front goes on top, nobody shares a pixel, the place behind is filled */
  F.maps = function (c, L, tick, say) { if (c.maps) return c.maps; c.maps = maps(c, L, tick, say || function () {}); c.maps.catch(function () { c.maps = null; }); return c.maps; };
  function maps(c, L, tick, say) {
    var M = [], group = null; return F.everyone(c).catch(function () { return null; }).then(function (g) { group = g; return L.reduce(function (p, f, i) { return p.then(function () { say('מפריד אדם ' + (i + 1) + ' מתוך ' + L.length + '…'); return person(c, f, L.filter(function (o) { return o !== f; }), tick, g).then(function (a) { M.push({ f: f, a: a }); }, function () { /* no clear figure there: stays in the background */ }); }); }, Promise.resolve()); }).then(function () { var pp = group;
      if (!M.length) throw new Error('none'); var t = F.maskFor(c), W = t.width, H = t.height, N = W * H, fg = pp ? alpha(to(pp, W, H)) : new Float32Array(N), n = M.length, i, j, x, y;
      /* how sure the click finder is about each person, at the mask's size; the outline of the whole group comes from the people finder */
      var Q = M.map(function (q) { var r = q.a.raw, o = new Float32Array(N), sx = q.a.W / W, sy = q.a.H / H; for (y = 0; y < H; y++) { var v = Math.max(0, Math.min(255, (y + 0.5) * sy - 0.5)), y0 = v | 0, y1 = Math.min(255, y0 + 1), b = v - y0; for (x = 0; x < W; x++) { var u = Math.max(0, Math.min(255, (x + 0.5) * sx - 0.5)), x0 = u | 0, x1 = Math.min(255, x0 + 1), a = u - x0; o[y * W + x] = (r[y0 * 256 + x0] * (1 - a) + r[y0 * 256 + x1] * a) * (1 - b) + (r[y1 * 256 + x0] * (1 - a) + r[y1 * 256 + x1] * a) * b; } } return o; });
      for (j = 0; j < n; j++) if (!pp) for (i = 0; i < N; i++) fg[i] = Math.max(fg[i], Math.max(0, Math.min(1, Q[j][i] * 0.5 + 0.5)));
      /* one map: every pixel of the group has one owner. The sure ones first, the rest from their neighbours */
      var lab = new Int16Array(N).fill(-1), st = new Int32Array(N); for (i = 0; i < N; i++) if (fg[i] > 0.04) { var b = -1, bv = 1.5; for (j = 0; j < n; j++) if (Q[j][i] > bv) { bv = Q[j][i]; b = j; } lab[i] = b; }
      function comps(min) { var seen = new Uint8Array(N), own = [], h, z; for (i = 0; i < N; i++) if (lab[i] >= 0 && !seen[i]) { var l = lab[i], k = 0; h = 0; st[k++] = i; seen[i] = 1; while (h < k) { z = st[h++]; x = z % W; [x ? z - 1 : -1, x < W - 1 ? z + 1 : -1, z - W, z + W].forEach(function (g) { if (g >= 0 && g < N && !seen[g] && lab[g] === l) { seen[g] = 1; st[k++] = g; } }); } own.push({ l: l, n: k, px: st.slice(0, k) }); }
        for (j = 0; j < n; j++) { var mine = own.filter(function (o) { return o.l === j; }).sort(function (a, b) { return b.n - a.n; }); mine.slice(1).forEach(function (o) { if (o.n < mine[0].n * min) o.px.forEach(function (z) { lab[z] = -1; }); }); } }
      /* the unowned pixels are reached from the owned ones, slowly over a change of colour: the borders fall on the borders of the clothes */
      var D = px(to(c, W, H)).getImageData(0, 0, W, H).data, SM = [0, 1, 2].map(function (q) { var o = new Float32Array(N); for (var i = 0; i < N; i++) o[i] = D[i * 4 + q]; return boxBlur(o, W, H, 1); });
      function spread() {
        var B = 128, bk = [], dist = new Int32Array(N).fill(1e9), at = 0, left = 0, z, l; for (i = 0; i < B; i++) bk.push([]); for (i = 0; i < N; i++) if (lab[i] >= 0) { dist[i] = 0; bk[0].push(i); left++; }
        function step(z, g) { if (fg[g] <= 0.04) return; var e = Math.abs(SM[0][z] - SM[0][g]) + Math.abs(SM[1][z] - SM[1][g]) + Math.abs(SM[2][z] - SM[2][g]), t = dist[z] + 1 + Math.min(120, e * 1.6 | 0); if (t < dist[g]) { dist[g] = t; lab[g] = lab[z]; bk[t % B].push(g); left++; } }
        for (at = 0; left > 0; at++) { var q = bk[at % B]; for (var h = 0; h < q.length; h++) { z = q[h]; left--; if (dist[z] !== at) continue; x = z % W; if (x) step(z, z - 1); if (x < W - 1) step(z, z + 1); if (z >= W) step(z, z - W); if (z < N - W) step(z, z + W); } bk[at % B] = []; }
      }
      comps(0.06); spread(); comps(0.03); spread();
      /* smooth the borders between neighbours: each pixel goes with the most of its surroundings */
      if (n > 1) { var V = M.map(function (q, j) { var a = new Float32Array(N); for (i = 0; i < N; i++) a[i] = lab[i] === j ? 1 : 0; return boxBlur(boxBlur(a, W, H, 3), W, H, 3); }); for (i = 0; i < N; i++) if (lab[i] >= 0) for (j = 0; j < n; j++) if (V[j][i] > V[lab[i]][i]) lab[i] = j; }
      var A = M.map(function (q, j) { var a = new Float32Array(N); for (i = 0; i < N; i++) a[i] = lab[i] === j ? 1 : 0; a = boxBlur(a, W, H, 1); for (i = 0; i < N; i++) { var u = fg[i] > 0.04 ? 1 : 0; a[i] = u ? Math.min(1, a[i] * (lab[i] === j ? 1.5 : 0.6)) * Math.min(1, fg[i] * 1.05) : 0; } return a; });
      /* the outer edge of the group must not fade twice */
      for (j = 0; j < n; j++) for (i = 0; i < N; i++) if (lab[i] === j) { x = i % W; var alone = true; [i - 1, i + 1, i - W, i + W].forEach(function (g) { if (g >= 0 && g < N && lab[g] >= 0 && lab[g] !== j) alone = false; }); if (alone) A[j][i] = fg[i]; }
      var all = new Float32Array(N); for (i = 0; i < N; i++) all[i] = lab[i] >= 0 ? fg[i] : 0;
      return { people: M.map(function (q, j) { return { f: q.f, m: toMask(A[j], W, H) }; }), all: toMask(all, W, H) };
    });
  }
  F.one = function (c, face, L, tick) { return F.maps(c, L, tick).then(function (r) { var q = r.people.filter(function (p) { return p.f === face; })[0]; if (!q || !F.bounds(q.m)) throw new Error('none'); return copy(q.m); }); };
  F.splitAll = function (c, L, tick, say) {
    return F.maps(c, L, tick, say).then(function (r) { say('משלים את הרקע מאחוריהם…');
      return F.erase(c, r.all, tick).then(function (back) {
        var parts = r.people.map(function (q) { var cut = F.cutout(c, q.m), b = F.bounds(cut, 60); if (!b || b.w * b.h < 400) return null; return { c: cut, b: roomy(b, c), low: b.y + b.h, big: q.f.w * q.f.h }; }).filter(Boolean).sort(function (a, b) { return Math.abs(a.low - b.low) > c.height * 0.03 ? a.low - b.low : a.big - b.big; });
        return { back: back, parts: parts.map(function (q) { return F.piece(q.c, q.b); }) };
      });
    });
  };
  /* some air around a figure, so new clothes have where to go; none at the bottom, where the body goes on */
  function roomy(b, c) { var x = Math.round(b.w * 0.14), y = Math.round(b.h * 0.05); return { x: b.x - x, y: b.y - y, w: b.w + 2 * x, h: b.h + y }; } F.roomy = roomy;
  F.piece = function (cut, b) { var o = cv(b.w, b.h); px(o).drawImage(cut, -b.x, -b.y); return { src: o.toDataURL('image/png'), at: b }; };
  /* one figure alone, made whole: hands of others gone, what stood hidden behind them drawn */
  F.complete = function (c) {
    return faces(c).then(function (l) { return F.keepHollow(c, function (q) { return F.look(q, { w: 'This person was cut out of a group photograph. Show the very same person alone, with the same face, hair, clothes, pose and size, in the same place in the picture. Remove hands, arms and pieces of clothing that belong to other people. Complete naturally what was hidden or cut off: shoulders, arms, hands, clothes. It must stay a real photograph' + F.WALL }, l[0]); }); });
  };
  F.cutout = function (c, m) { var o = copy(c), x = px(o); x.globalCompositeOperation = 'destination-in'; x.imageSmoothingQuality = 'high'; x.drawImage(m, 0, 0, o.width, o.height); return o; };
  F.join = function (a, b, off) { var o = copy(a), x = px(o); x.globalCompositeOperation = off ? 'destination-out' : 'source-over'; x.drawImage(b, 0, 0, o.width, o.height); return o; };

  /* ---------- putting a changed piece back: its light is matched on the ring around the change, the edge is soft ---------- */
  function lay(c, piece, R, m, soft) {
    var out = copy(c), W = Math.round(R.w), H = Math.round(R.h), p = to(piece, W, H), k = m.width / c.width, a = cv(W, H), ax = px(a), sr = Math.max(1, Math.round(soft)); ax.imageSmoothingQuality = 'high'; ax.drawImage(m, R.x * k, R.y * k, R.w * k, R.h * k, 0, 0, W, H); var sa = boxBlur(boxBlur(alpha(a), W, H, sr), W, H, sr);
    var q = cv(W, H); px(q).drawImage(c, R.x, R.y, R.w, R.h, 0, 0, W, H); var o = px(q).getImageData(0, 0, W, H).data, P = px(p).getImageData(0, 0, W, H), s = [0, 0, 0], cnt = 0, i, j;
    for (i = 0; i < o.length; i += 4 * 7) if (sa[i >> 2] < 0.02 && o[i + 3] > 250) { var df = Math.abs(o[i] - P.data[i]) + Math.abs(o[i + 1] - P.data[i + 1]) + Math.abs(o[i + 2] - P.data[i + 2]); if (df < 90) { for (j = 0; j < 3; j++) s[j] += o[i + j] - P.data[i + j]; cnt++; } }
    if (cnt > 200) for (i = 0; i < P.data.length; i += 4) for (j = 0; j < 3; j++) P.data[i + j] += s[j] / cnt; for (i = 0; i < P.data.length; i += 4) P.data[i + 3] = Math.min(255, sa[i >> 2] * 262); px(p).putImageData(P, 0, 0); px(out).drawImage(p, R.x, R.y); return out;
  }
  function around(c, b, m, by, least) { var k = c.width / m.width, w0 = b.w * k, h0 = b.h * k, w1 = Math.min(c.width, Math.max(least, w0 * by, h0 * by * 0.75)), h1 = Math.min(c.height, Math.max(least, h0 * by, w0 * by * 0.75)), x = Math.max(0, Math.min(c.width - w1, b.x * k + w0 / 2 - w1 / 2)), y = Math.max(0, Math.min(c.height - h1, b.y * k + h0 / 2 - h1 / 2)); return { x: Math.round(x), y: Math.round(y), w: Math.round(w1), h: Math.round(h1) }; }

  /* ---------- erase: what stood there is gone, the place behind is filled ---------- */
  /* what else has to go with the marked person (hair ends, a shoe the click missed), and who next to them must stay whole */
  function widenMask(m, ppl, r) {
    var W = m.width, H = m.height, N = W * H, a = alpha(m), i, on = 0, inP = 0, q = null; for (i = 0; i < N; i++) { a[i] = a[i] > 0.12 ? 1 : 0; on += a[i]; }
    if (ppl) { q = alpha(to(ppl, W, H)); for (i = 0; i < N; i++) if (a[i] && q[i] > 0.4) inP++; if (inP < on * 0.6) q = null; }
    var near = grow(a, W, H, r, 0.02), keep = null; if (q) {
      var left = new Float32Array(N), seen = new Uint8Array(N), st = new Int32Array(N); keep = new Float32Array(N); for (i = 0; i < N; i++) left[i] = q[i] > 0.45 && !a[i] ? 1 : 0; var core = boxBlur(left, W, H, 2); for (i = 0; i < N; i++) core[i] = core[i] > 0.85 ? 1 : 0;
      for (i = 0; i < N; i++) if (core[i] && !seen[i]) { var n = 0, h = 0, t = 0; st[n++] = i; seen[i] = 1; while (h < n) { var v = st[h++], x = v % W; if (near[v]) t++; if (x && core[v - 1] && !seen[v - 1]) { seen[v - 1] = 1; st[n++] = v - 1; } if (x < W - 1 && core[v + 1] && !seen[v + 1]) { seen[v + 1] = 1; st[n++] = v + 1; } if (v >= W && core[v - W] && !seen[v - W]) { seen[v - W] = 1; st[n++] = v - W; } if (v < N - W && core[v + W] && !seen[v + W]) { seen[v + W] = 1; st[n++] = v + W; } } if (n < on * 0.05 && t) for (h = 0; h < n; h++) a[st[h]] = 1; else for (h = 0; h < n; h++) keep[st[h]] = 1; }
      keep = grow(keep, W, H, 3, 0.05); near = grow(a, W, H, r, 0.02);
    }
    var tight = grow(a, W, H, 1, 0.3); for (i = 0; i < N; i++) near[i] = near[i] && !(keep && keep[i] && !tight[i]) ? 1 : 0; return toMask(near, W, H);
  }
  F.erase = function (c, m, tick) { if (F.hollow(c)) return Promise.resolve(F.join(c, m, true)); return F.everyone(c).catch(function () { return null; }).then(function (ppl) { return erase(c, m, tick, ppl); }); };
  function erase(c, m, tick, ppl) {
    var W = m.width, r = Math.max(6, Math.round(Math.max(W, m.height) / 75)), g = widenMask(m, ppl, r), b = F.bounds(g); if (!b) return Promise.reject(new Error('empty'));
    var R = around(c, b, g, 2, Math.min(420, Math.min(c.width, c.height))), k = W / c.width, q = cv(512, 512), x = px(q); x.imageSmoothingQuality = 'high'; x.drawImage(c, R.x, R.y, R.w, R.h, 0, 0, 512, 512); var d = x.getImageData(0, 0, 512, 512).data, mm = cv(512, 512), y = px(mm); y.drawImage(g, R.x * k, R.y * k, R.w * k, R.h * k, 0, 0, 512, 512); var e = y.getImageData(0, 0, 512, 512).data, u = new Uint8Array(512 * 512); for (var i = 0; i < u.length; i++) u[i] = e[i * 4 + 3] > 30 ? 1 : 0;
    var w = wall(d, u); if (w) return Promise.resolve(lay(c, grain(c, to(w, R.w, R.h), R, g), R, g, Math.max(1, r * 0.2 / k)));
    return call({ op: 'fill', px: d, mask: u }, [d.buffer], tick).then(function (o) { var z = cv(512, 512); px(z).putImageData(new ImageData(o, 512, 512), 0, 0); return lay(c, grain(c, to(z, R.w, R.h), R, g), R, g, Math.max(1, r * 0.2 / k)); });
  }
  /* an even studio wall (one soft change of light) is continued by its own formula, cleaner than any drawing; null = not such a wall */
  function wall(d, u) {
    var n = 6, S = 512, tot = 0, x, y, i, j, k; function terms(x, y) { return [1, x, y, x * x, x * y, y * y]; }
    var bad = new Uint8Array(S * S), res = null, co = null; for (var round = 0; round < 2; round++) {
      var A = [], B = [[], [], []]; for (i = 0; i < n; i++) { A.push(new Array(n).fill(0)); for (k = 0; k < 3; k++) B[k].push(0); } tot = 0;
      for (y = 2; y < S; y += 4) for (x = 2; x < S; x += 4) { i = y * S + x; if (u[i] || bad[i]) continue; var t = terms(x / 256 - 1, y / 256 - 1); tot++; for (j = 0; j < n; j++) { for (k = 0; k < n; k++) A[j][k] += t[j] * t[k]; for (k = 0; k < 3; k++) B[k][j] += t[j] * d[i * 4 + k]; } }
      if (tot < 1200) return null; co = B.map(function (b) { return solve(A.map(function (r) { return r.slice(); }), b.slice()); }); if (co.some(function (q) { return !q; })) return null;
      var err = 0, cnt = 0, out = 0; for (y = 2; y < S; y += 4) for (x = 2; x < S; x += 4) { i = y * S + x; if (u[i]) continue; var q = terms(x / 256 - 1, y / 256 - 1), e = 0; for (k = 0; k < 3; k++) { var v = 0; for (j = 0; j < n; j++) v += co[k][j] * q[j]; e = Math.max(e, Math.abs(v - d[i * 4 + k])); } if (e > 14) { bad[i] = 1; out++; } else { err += e; cnt++; } } res = { err: err / Math.max(1, cnt), out: out / (cnt + out) };
      if (res.out > 0.05) return null;
    }
    if (res.err > 5) return null; var z = cv(S, S), Z = px(z).createImageData(S, S); for (y = 0; y < S; y++) for (x = 0; x < S; x++) { i = (y * S + x) * 4; var tt = terms(x / 256 - 1, y / 256 - 1); for (k = 0; k < 3; k++) { var s = 0; for (j = 0; j < n; j++) s += co[k][j] * tt[j]; Z.data[i + k] = s; } Z.data[i + 3] = 255; } px(z).putImageData(Z, 0, 0); return z;
  }
  function solve(A, b) { var n = b.length, i, j, k; for (i = 0; i < n; i++) { var p = i; for (j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j; if (Math.abs(A[p][i]) < 1e-6) return null; var t = A[i]; A[i] = A[p]; A[p] = t; t = b[i]; b[i] = b[p]; b[p] = t; for (j = i + 1; j < n; j++) { var f = A[j][i] / A[i][i]; for (k = i; k < n; k++) A[j][k] -= f * A[i][k]; b[j] -= f * b[i]; } } for (i = n - 1; i >= 0; i--) { for (j = i + 1; j < n; j++) b[i] -= A[i][j] * b[j]; b[i] /= A[i][i]; } return b; }
  /* the same, finished by the studio's AI: an arm that was around the erased person is completed */
  F.eraseAI = function (c, m, tick) {
    return Promise.all([F.erase(c, m, tick), F.everyone(c).catch(function () { return null; }), faces(c)]).then(function (q) {
      var base = q[0], g = widenMask(m, q[1], Math.max(8, Math.round(Math.max(m.width, m.height) / 45))), b = F.bounds(g), R = around(c, b, g, 1.9, Math.min(640, Math.min(c.width, c.height))), p = cv(R.w, R.h); px(p).drawImage(base, R.x, R.y, R.w, R.h, 0, 0, R.w, R.h);
      return sound(function () { return draw(p, 'Somebody was just removed from this real photograph and the empty place was filled roughly. Repair only that place: continue the background cleanly, and if an arm, a hand, a sleeve or a piece of clothing of the people who stayed is cut off there, complete it naturally and anatomically right. Nobody new enters the photo. The people who stayed keep the very same faces, hair, clothes and poses, the framing stays the same').then(function (z) { var s = shield(g, c, []), o = lay(base, z, R, s, Math.max(2, Math.max(R.w, R.h) / 260)); return faces(o).then(function (l) { if (l.length > q[2].length) throw new Error('extra-people'); return o; }); }); }, Math.max(0, q[2].length - 1));
    });
  };
  /* the filled part gets the photo's own grain, so it does not look smoother than its surroundings */
  function grain(c, p, R, m) {
    if (R.w < 700 && R.h < 700) return p; var q = cv(R.w, R.h); px(q).drawImage(c, R.x, R.y, R.w, R.h, 0, 0, R.w, R.h); var b = cv(R.w, R.h), bx = px(b); bx.filter = 'blur(1.4px)'; bx.drawImage(q, 0, 0); var d = px(q).getImageData(0, 0, R.w, R.h).data, e = bx.getImageData(0, 0, R.w, R.h).data, h = []; for (var i = 0; i < d.length; i += 4 * 53) h.push(Math.abs(d[i + 1] - e[i + 1])); h.sort(function (x, y) { return x - y; }); var s = Math.min(5, h[h.length >> 1] * 1.6); if (s < 0.6) return p;
    var P = px(p).getImageData(0, 0, R.w, R.h); for (i = 0; i < P.data.length; i += 4) { var v = (Math.random() + Math.random() - 1) * s * 1.6; P.data[i] += v; P.data[i + 1] += v; P.data[i + 2] += v; } px(p).putImageData(P, 0, 0); return p;
  }

  /* ---------- the background ---------- */
  function stat(c, m, inside) { var W = 96, H = 96, d = px(to(c, W, H)).getImageData(0, 0, W, H).data, a = m ? px(to(m, W, H)).getImageData(0, 0, W, H).data : null, s = [0, 0, 0], k = 0; for (var i = 0; i < d.length; i += 4) { var u = a ? (inside ? a[i + 3] : 255 - a[i + 3]) / 255 : 1; if (u < 0.5) continue; for (var j = 0; j < 3; j++) s[j] += d[i + j]; k++; } return k ? s.map(function (v) { return v / k; }) : [128, 128, 128]; }
  /* bg: {c: colour} | {g: [a, b]} | {blur: 0..1} | {pic: canvas}; the people take a little of a picture's light */
  /* the photo without its people, their places filled from the colours around them: only good enough to be blurred. A blur of the
     whole photo drew the hair and the clothes out into a dark halo round everybody */
  function plate(c, m) {
    var W = c.width, H = c.height, k = Math.min(1, 480 / Math.max(W, H)), w = Math.round(W * k), h = Math.round(H * k), g = cv(w, h), y = px(g), i;
    y.filter = 'blur(' + (Math.max(w, h) * 0.008).toFixed(1) + 'px)'; for (i = 0; i < 6; i++) y.drawImage(m, 0, 0, w, h);   /* the people, a little wider */
    var a = cv(w, h), x = px(a); x.drawImage(c, 0, 0, w, h); x.globalCompositeOperation = 'destination-out'; x.drawImage(g, 0, 0); x.drawImage(g, 0, 0);
    var o = cv(w, h), z = px(o); z.drawImage(a, 0, 0); z.globalCompositeOperation = 'destination-over';
    [6, 16, 40, 100, 220].forEach(function (r) { var t = cv(w, h), q = px(t); q.filter = 'blur(' + r + 'px)'; q.drawImage(a, 0, 0); q.filter = 'none'; for (var n = 0; n < 5; n++) q.drawImage(t, 0, 0); z.drawImage(t, 0, 0); });
    z.drawImage(c, 0, 0, w, h);
    var b = cv(W, H), v = px(b); v.drawImage(c, 0, 0); v.globalCompositeOperation = 'destination-out'; v.drawImage(g, 0, 0, W, H); v.drawImage(g, 0, 0, W, H); v.globalCompositeOperation = 'destination-over'; v.imageSmoothingQuality = 'high'; v.drawImage(o, 0, 0, W, H); return b;
  }
  F.backdrop = function (c, m, bg) {
    var W = c.width, H = c.height, o = cv(W, H), x = px(o), f = F.cutout(c, m); if (bg.none) return f;
    if (bg.blur) { var r = Math.max(W, H) * 0.004 + Math.max(W, H) * 0.03 * bg.blur, b = plate(c, m); x.filter = 'blur(' + r + 'px)'; x.drawImage(b, -r * 2, -r * 2, W + r * 4, H + r * 4); x.filter = 'none'; }
    else if (bg.pic) { var k = Math.max(W / bg.pic.width, H / bg.pic.height); x.imageSmoothingQuality = 'high'; x.drawImage(bg.pic, (W - bg.pic.width * k) / 2, (H - bg.pic.height * k) / 2, bg.pic.width * k, bg.pic.height * k); var s = stat(bg.pic), l = (s[0] + s[1] + s[2]) / 3 || 1, y = px(f), t = s.map(function (v) { return Math.round(255 * Math.min(1, 0.86 + 0.14 * v / Math.max(s[0], s[1], s[2]))); }), dim = Math.min(1, 0.82 + l / 255 * 0.36); y.globalCompositeOperation = 'source-atop'; y.globalAlpha = 1; var tint = cv(W, H), z = px(tint); z.fillStyle = 'rgb(' + t.map(function (v) { return Math.round(v * dim); }).join() + ')'; z.fillRect(0, 0, W, H); z.globalCompositeOperation = 'destination-in'; z.drawImage(m, 0, 0, W, H); y.globalCompositeOperation = 'multiply'; y.drawImage(tint, 0, 0); y.globalCompositeOperation = 'destination-in'; y.drawImage(m, 0, 0, W, H); }
    else { if (bg.g) { var g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, bg.g[0]); g.addColorStop(1, bg.g[1]); x.fillStyle = g; } else x.fillStyle = bg.c; x.fillRect(0, 0, W, H); }
    x.drawImage(f, 0, 0); return o;
  };

  /* ---------- a wider photo ---------- */
  F.widen = function (c, L, T, R, B, tick, ai) {
    var W = c.width + L + R, H = c.height + T + B, k = Math.min(1, 2800 / Math.max(W, H)); if (k < 1) { c = to(c, c.width * k, c.height * k); L = Math.round(L * k); T = Math.round(T * k); R = Math.round(R * k); B = Math.round(B * k); W = c.width + L + R; H = c.height + T + B; }
    var base = cv(W, H), x = px(base), w0 = c.width, h0 = c.height, e = 2; x.filter = 'blur(' + Math.round(Math.max(W, H) / 60) + 'px)'; /* the photo's own edges drawn outwards: no blurred people that the AI could finish into new ones */
    [[0, L + e, 0, e], [L, w0, 0, w0], [L + w0 - e, R + e, w0 - e, e]].forEach(function (a) { [[0, T + e, 0, e], [T, h0, 0, h0], [T + h0 - e, B + e, h0 - e, e]].forEach(function (b) { x.drawImage(c, a[2], b[2], a[3], b[3], a[0], b[0], a[1], b[1]); }); }); x.filter = 'none'; x.drawImage(c, L, T);
    /* what may change: everything outside the photo, and a thin seam inside it */
    var seam = Math.round(Math.max(W, H) / 110), M = cv(W, H), y = px(M); y.fillStyle = '#000'; y.fillRect(0, 0, W, H); y.clearRect(L ? L + seam : 0, T ? T + seam : 0, w0 - (L ? seam : 0) - (R ? seam : 0), h0 - (T ? seam : 0) - (B ? seam : 0));
    var m = F.maskFor(base); px(m).drawImage(M, 0, 0, m.width, m.height);
    function here() { var d = px(to(base, 512, 512)).getImageData(0, 0, 512, 512).data, u = new Uint8Array(512 * 512), a = px(to(M, 512, 512)).getImageData(0, 0, 512, 512).data; for (var i = 0; i < u.length; i++) u[i] = a[i * 4 + 3] > 30 ? 1 : 0; return call({ op: 'fill', px: d, mask: u }, [d.buffer], tick).then(function (o) { var z = cv(512, 512); px(z).putImageData(new ImageData(o, 512, 512), 0, 0); return lay(base, grain(base, to(z, W, H), { x: 0, y: 0, w: W, h: H }), { x: 0, y: 0, w: W, h: H }, m, seam); }); }
    if (!ai) return here();
    return Promise.all([draw(base, 'Extend this photograph naturally beyond its old borders. The middle of the picture is the real photo and stays exactly as it is, the people too. The blurred area around it becomes a clean, sharp continuation of the same place, floor, walls, sky and light, with the same camera and grain. Only scenery is added: no new people, no text, no frame'), faces(c), Promise.resolve()]).then(function (q) {
      var im = lay(base, q[0], { x: 0, y: 0, w: W, h: H }, m, seam); return faces(im).then(function (l) { if (l.length > q[1].length) throw new Error('people'); im.ai = 1; return im; });
    }).catch(function (x) { if (x.message === 'cancelled') throw x; return here(); });
  };
  function faces(c) { return TZ.host && TZ.host.faces ? blob(F.flat(c)).then(TZ.host.faces) : Promise.resolve([]); } F.faces = faces;

  /* ---------- the studio's AI: a picture for a picture ---------- */
  F.can = function () { return !!(TZ.host && TZ.host.restyle) && !window.claude; };
  var BAD = /\b(nude|naked|nudity|topless|lingerie|underwear|bikini|sexy|erotic|porn\w*|undress\w*|see-?through|nsfw|blood\w*|gore|guns?|rifles?|knife|knives)\b|(^|[^\u05d0-\u05ea])[הבלוש]?(עירום|ערום|ערומה|ערומים|להפשיט|תחתונים|חזי?יה|ביקיני|סקסי|סקסית|אירוטי|פורנו|דם|רובה|אקדח|סכין)(?![\u05d0-\u05ea])|(בלי|ללא) בגדים/i, NICE = ' Everyone stays fully and modestly dressed, fit for a family event. No text, no letters, no watermark, no logo. Every person has exactly two arms and two hands, joined to their own shoulders; no extra, loose or fused hands or fingers.';
  F.bad = function (t) { return BAD.test(t); };
  function english(t) { if (!/[\u0590-\u05ff]/.test(t)) return Promise.resolve(t); return TZ.host.ask({ action: 'ai', tag: 'photo', prompt: 'Translate this photo-editing instruction to short, exact English. Answer with the instruction only:\n' + t }).then(function (r) { var s = r && r.ok && r.text ? r.text.replace(/^["'\s]+|["'\s]+$/g, '').slice(0, 600) : t; if (BAD.test(s)) throw new Error('bad-words'); return s; }); }
  /* drawn again once when somebody came out with a hand too many */
  function sound(f, n) { function one(again) { return f().then(function (o) { if (!n || !TZ.host.limbs) return o; return TZ.host.limbs(F.flat(o), n).then(function (b) { if (b.ok) return o; if (again) return one(false); throw new Error('bad-body'); }); }); } return one(true); }
  function draw(c, words) {
    var L = Math.min(1280, Math.max(768, Math.max(c.width, c.height))), k = L / Math.max(c.width, c.height), W = Math.max(256, Math.round(c.width * k / 16) * 16), H = Math.max(256, Math.round(c.height * k / 16) * 16), s = to(c, W, H).toDataURL('image/jpeg', 0.93).split(',')[1], o = { action: 'restyle', prompt: words + '.' + NICE + ' The output image has the same size and shape (' + W + 'x' + H + ').', image: s, small: s, mime: 'image/jpeg', w: W, h: H, fluxModel: 'klein-9b' }; if (L > 1024) o.hd = L;
    return TZ.host.ask(o).then(function (r) { if (!r || !r.ok || !r.image) throw new Error(r && r.error || 'ai-failed'); var b = atob(r.image), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return fromBlob(new Blob([u], { type: r.mime || 'image/png' })); });
  }
  /* the inside of every face as a mask, to keep faces out of an edit */
  function shield(m, c, l) { var o = copy(m), x = px(o), k = m.width / c.width; x.globalCompositeOperation = 'destination-out'; l.forEach(function (f) { x.save(); x.translate((f.x + f.w / 2) * k, (f.y + f.h * 0.52) * k); x.filter = 'blur(' + Math.max(1, f.w * k * 0.05) + 'px)'; x.beginPath(); x.ellipse(0, 0, f.w * k * 0.5, f.h * k * 0.56, 0, 0, 7); x.fill(); x.restore(); }); return o; }
  /* words on a marked place: only that place changes, the rest is the photo itself */
  F.words = function (c, m, text, keepFaces) {
    if (F.hollow(c)) return F.keepHollow(c, function (q) { return F.words(q, m, text, keepFaces); });
    if (F.bad(text)) return Promise.reject(new Error('bad-words'));
    return Promise.all([english(text), faces(c)]).then(function (q) {
      var W = m.width, H = m.height, r = Math.max(4, Math.round(Math.max(W, H) / 80)), a = alpha(m); for (var i = 0; i < a.length; i++) a[i] = a[i] > 0.3 ? 1 : 0; var g = toMask(grow(a, W, H, r, 0.08), W, H); if (keepFaces) g = shield(g, c, q[1]); var b = F.bounds(g); if (!b) throw new Error('empty');
      var R = around(c, b, g, 1.7, Math.min(640, Math.min(c.width, c.height))), p = cv(R.w, R.h); px(p).drawImage(c, R.x, R.y, R.w, R.h, 0, 0, R.w, R.h); var cx = (b.x + b.w / 2) * c.width / W - R.x, cy = (b.y + b.h / 2) * c.width / W - R.y, where = (cy < R.h * 0.38 ? 'upper ' : cy > R.h * 0.62 ? 'lower ' : 'middle ') + (cx < R.w * 0.38 ? 'left' : cx > R.w * 0.62 ? 'right' : 'centre');
      return sound(function () { return draw(p, 'Edit this real photograph. Change only this, in the ' + where + ' part of the picture: ' + q[0] + '. It must look truly photographed there, with the same light, shadows, sharpness and perspective. Everything else stays exactly as it is: the same framing, the same people, faces, hair, poses, hands and background').then(function (z) { return lay(c, z, R, g, Math.max(2, r * 0.6 * c.width / W)); }); }, q[1].length);
    });
  };
  /* a look on everybody, or on one person while the others stay as photographed */
  F.look = function (c, k, face, quick) { if (F.hollow(c)) return F.keepHollow(c, function (q) { return F.look(q, { w: k.w.replace(/\. Behind them,[\s\S]*$/, '') + '. This person was cut out of a group photo: hands, arms and clothes of other people are removed, and what is cut off is completed naturally' + F.WALL, d: k.d }, face, quick); }); return blob(c, 'image/jpeg', 0.95).then(function (b) { return TZ.host.restyle(b, k.w, !!k.d, face || null, !!quick); }).then(fromBlob); };
  F.free = function (c, text, face, quick) { if (F.bad(text)) return Promise.reject(new Error('bad-words')); return english(text).then(function (t) { return F.look(c, { w: 'Dress and stage each person like this: ' + t + '. Everyone stays fully and modestly dressed, no weapons' }, face, quick); }); };

  /* ---------- the face: small, natural corrections drawn from the face's own landmarks ---------- */
  var OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109], EYE = [[33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7], [263, 466, 388, 387, 386, 385, 384, 398, 362, 382, 381, 380, 374, 373, 390, 249]], BROW = [[70, 63, 105, 66, 107, 55, 65, 52, 53, 46], [300, 293, 334, 296, 336, 285, 295, 282, 283, 276]], LIPS = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146], MOUTH = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95], NOSE = [98, 97, 2, 326, 327, 294, 278, 344, 1, 115, 48, 64], UNDER = [[33, 7, 163, 144, 145, 153, 154, 155, 133, 128, 121, 120, 119, 118, 117, 111], [263, 249, 390, 373, 374, 380, 381, 382, 362, 357, 350, 349, 348, 347, 346, 340]];
  F.readFaces = function (c, L) {
    return L.reduce(function (p, f) { return p.then(function (out) { var s = Math.max(f.w, f.h) * 1.9, R = { x: Math.round(Math.max(0, f.x + f.w / 2 - s / 2)), y: Math.round(Math.max(0, f.y + f.h / 2 - s / 2)) }; R.w = Math.round(Math.min(c.width - R.x, s)); R.h = Math.round(Math.min(c.height - R.y, s)); var k = Math.min(3, 640 / Math.max(R.w, R.h)), q = cv(R.w * k, R.h * k), x = px(q); x.imageSmoothingQuality = 'high'; x.drawImage(c, R.x, R.y, R.w, R.h, 0, 0, q.width, q.height); return TZ.host.marks(q).then(function (P) { out.push(P ? { R: R, P: P, f: f } : null); return out; }, function () { out.push(null); return out; }); }); }, Promise.resolve([]));
  };
  function poly(W, H, P, list, soft, grown) { var c = cv(W, H), x = px(c); x.filter = soft ? 'blur(' + soft + 'px)' : 'none'; x.fillStyle = x.strokeStyle = '#000'; x.lineJoin = 'round'; x.lineWidth = grown || 0; list.forEach(function (I) { x.beginPath(); I.forEach(function (i, n) { x[n ? 'lineTo' : 'moveTo'](P[i].x * W, P[i].y * H); }); x.closePath(); x.fill(); if (grown) x.stroke(); }); return alpha(c); }
  /* what a face needs once, so the sliders answer at once */
  F.prepFace = function (c, q) {
    if (!q) return null; var R = q.R, k = Math.min(1, 900 / Math.max(R.w, R.h)), W = Math.round(R.w * k), H = Math.round(R.h * k), s = cv(W, H); px(s).drawImage(c, R.x, R.y, R.w, R.h, 0, 0, W, H); var d = px(s).getImageData(0, 0, W, H).data, u = W / 100, P = q.P, N = W * H, ch = [0, 1, 2].map(function (j) { var a = new Float32Array(N); for (var i = 0; i < N; i++) a[i] = d[i * 4 + j] / 255; return a; }), g = new Float32Array(N), i; for (i = 0; i < N; i++) g[i] = ch[0][i] * 0.3 + ch[1][i] * 0.59 + ch[2][i] * 0.11;
    var skin = poly(W, H, P, [OVAL], u * 1.6), out = poly(W, H, P, EYE.concat(BROW, [LIPS, NOSE]), u * 0.8, u * 1.6); for (i = 0; i < N; i++) skin[i] = Math.max(0, skin[i] * (1 - out[i])); var r = Math.max(3, Math.round(W * 0.022)); return { R: R, W: W, H: H, k: k, ch: ch, g: g, skin: skin, eyes: poly(W, H, P, EYE, u * 0.35), mouth: poly(W, H, P, [MOUTH], u * 0.35), under: poly(W, H, P, UNDER, u * 1.4), sm: ch.map(function (a) { return guided(a, a, W, H, r, 0.0035); }), low: boxBlur(g, W, H, Math.max(2, Math.round(W * 0.06))) };
  };
  /* v: smooth, light, teeth, eyes, under: 0..1 each. The pores stay: part of the fine detail always comes back */
  F.retouch = function (c, list, v) {
    var out = copy(c); list.forEach(function (q) {
      if (!q) return; var N = q.W * q.H, D = new ImageData(q.W, q.H), i, j; for (i = 0; i < N; i++) {
        var a = [q.ch[0][i], q.ch[1][i], q.ch[2][i]], s = q.skin[i], t = s * v.smooth * 0.78; if (t) for (j = 0; j < 3; j++) a[j] += (q.sm[j][i] - a[j]) * t;
        if (s && v.light) { var lf = v.light * s, y = 1 - Math.min(1, q.low[i]); for (j = 0; j < 3; j++) a[j] += a[j] * (1 - a[j]) * 0.42 * lf * (0.6 + y); }
        var un = q.under[i] * v.under * (1 - q.eyes[i]); if (un) { var gap = Math.max(0, Math.min(0.14, q.low[i] + 0.03 - q.g[i])); for (j = 0; j < 3; j++) a[j] += (gap * 0.75 + 0.02) * un * (j === 2 ? 0.92 : 1); }
        var e = q.eyes[i] * v.eyes; if (e) { var l = q.g[i]; for (j = 0; j < 3; j++) a[j] += ((a[j] - 0.42) * 0.32 + (l > 0.38 ? 0.07 : 0)) * e; }
        var m = q.mouth[i] * v.teeth; if (m) { var mx = Math.max(a[0], a[1], a[2]), mn = Math.min(a[0], a[1], a[2]), sat = mx ? (mx - mn) / mx : 0, w1 = Math.max(0, Math.min(1, (q.g[i] - 0.3) / 0.18)) * Math.max(0, Math.min(1, (0.52 - sat) / 0.2)) * m; if (w1) { var gr = (a[0] + a[1] + a[2]) / 3; a[0] += (gr * 1.0 - a[0]) * 0.7 * w1; a[1] += (gr * 1.0 - a[1]) * 0.7 * w1; a[2] += (gr * 0.985 - a[2]) * 0.7 * w1; for (j = 0; j < 3; j++) a[j] += (1 - a[j]) * 0.3 * w1; } }
        for (j = 0; j < 3; j++) D.data[i * 4 + j] = Math.max(0, Math.min(1, a[j])) * 255 - q.ch[j][i] * 255 + 128 + 0.5; D.data[i * 4 + 3] = 255;
      }
      /* the change is laid on the full-size photo, so a big face keeps all of its detail */
      var z = cv(q.W, q.H); px(z).putImageData(D, 0, 0); var big = px(to(z, q.R.w, q.R.h)).getImageData(0, 0, q.R.w, q.R.h).data, x = px(out), O = x.getImageData(q.R.x, q.R.y, q.R.w, q.R.h); for (i = 0; i < O.data.length; i += 4) for (j = 0; j < 3; j++) O.data[i + j] += big[i + j] - 128; x.putImageData(O, q.R.x, q.R.y);
    }); return out;
  };

  /* ---------- the looks: the editor's own, on the people themselves ---------- */
  F.CATS = [['', 'הכול'], ['wear', 'אופנה'], ['event', 'אירוע'], ['job', 'מקצועות'], ['world', 'עולמות'], ['era', 'תקופות'], ['trip', 'מסביב לעולם'], ['feast', 'חגים ועונות'], ['draw', 'איור']];
  F.LOOKS = [
    ['f1', 'wear', 'קוטור שנהב', ['#efe6d6', '#b89f7a'], 'Dress each person in sculptural ivory haute couture: each woman in a high-necked gown with folded silk petals and long sleeves, each man in an ivory double-breasted silk suit. Behind them, a seamless warm grey studio wall with soft window light'],
    ['f2', 'wear', 'קטיפה בחצות', ['#1f2552', '#0d0f22'], 'Dress each person in deep midnight-blue velvet evening wear: each woman in a long-sleeved velvet gown, each man in a velvet dinner jacket with satin lapels and a white shirt. Behind them, a dark library lounge with brass lamps'],
    ['f3', 'wear', 'פשתן בפרובנס', ['#b9a6d8', '#e9d6a4'], 'Dress each person in light natural linen summer clothes in cream and pale sage, with soft folds. Behind them, rows of blooming lavender and a stone farmhouse in golden late-afternoon light'],
    ['f4', 'wear', 'רחובות מילאנו', ['#c96b3c', '#5b3a2e'], 'Dress each person in sharp contemporary Italian street style: long camel wool coats, fine knit tops and tailored trousers. Behind them, an elegant stone street in Milan after rain, softly blurred'],
    ['f5', 'wear', 'סריגים וערב חורפי', ['#a8432f', '#f1dcc0'], 'Dress each person in thick hand-knitted cream and burgundy wool sweaters. Behind them, a wooden mountain cabin living room with a lit fireplace and warm lamps'],
    ['f6', 'wear', 'חליפות פסטל', ['#8fd0c5', '#f2b6c0'], 'Dress each person in a perfectly tailored pastel suit, each in a different soft colour: mint, powder pink, sky blue, butter yellow. Behind them, a smooth two-tone pastel studio wall with crisp soft shadows'],
    ['f7', 'event', 'חינה מלכותית', ['#8f1d3a', '#d9a441'], 'Dress each person for a grand henna celebration: long burgundy and gold velvet robes with dense gold embroidery and coin trims. Behind them, brass trays, candles, rose petals and draped silk in warm light'],
    ['f8', 'event', 'חופה בכרם', ['#7f9b62', '#f6efe0'], 'Dress each person in elegant light wedding-guest clothes in ivory, sage and sand. Behind them, a white wedding canopy with olive branches in a green vineyard at sunset with strings of small lights'],
    ['f9', 'event', 'גן מואר בלילה', ['#26463a', '#f0c46b'], 'Dress each person in elegant dark-green and gold evening clothes. Behind them, a lush garden party at night with hundreds of small warm lights in the trees and long set tables, softly blurred'],
    ['f10', 'event', 'רחבת הזהב', ['#d8a63c', '#4a2a12'], 'Dress each person in glittering champagne-gold evening wear with sleeves. Behind them, a dance floor full of golden confetti and warm light beams, softly blurred'],
    ['f11', 'event', 'ים לבן', ['#9ad3e2', '#ffffff'], 'Dress each person in flowing white beach-party clothes of light cotton. Behind them, a white wooden deck by a calm turquoise sea with white drapes moving in the wind and late sun'],
    ['f12', 'event', 'פריחת הדובדבן', ['#f3b7c6', '#8a5a6a'], 'Dress each person in elegant soft-pink and pearl-grey clothes. Behind them, an avenue of blooming cherry trees with petals drifting in the air and soft morning light'],
    ['f13', 'world', 'קפטן הספינה', ['#1c4f7a', '#e7d3a1'], 'Dress each person as the captain of a grand sailing ship: a navy wool coat with brass buttons and gold braid over a white shirt. Behind them, the polished wooden deck of a tall ship, white sails and a bright open sea'],
    ['f14', 'world', 'הספרייה הקסומה', ['#5a3b22', '#d6a95b'], 'Dress each person as a scholar of a magical library: a deep plum long coat with embroidered golden constellations. Behind them, towering old bookshelves, floating candles, open books and golden dust in the light'],
    ['f15', 'world', 'תחנת חלל', ['#16233f', '#7fd3f0'], 'Dress each person as a crew member of a modern space station: a fitted white and pale-grey flight suit with orange seams, the head bare. Behind them, a clean space station cabin with a large round window and the blue Earth outside'],
    ['f16', 'world', 'יער הגחליליות', ['#17382b', '#c9e265'], 'Dress each person as a traveller of an enchanted forest: a moss-green velvet cloak with a leaf-shaped silver clasp over a cream tunic. Behind them, a deep misty forest at dusk with glowing fireflies and mushrooms'],
    ['f17', 'world', 'שוק התבלינים', ['#c4521d', '#f0b429'], 'Dress each person as a travelling merchant of the spice road: layered robes in saffron, turquoise and terracotta with a woven sash. Behind them, a covered old market with cones of colourful spices, lanterns and beams of sun'],
    ['f18', 'world', 'מלכות הקרח', ['#a9d6ee', '#33557d'], 'Dress each person as royalty of a frozen kingdom: a long pale-blue velvet robe with silver embroidery and a white fur collar. Behind them, a hall of clear carved ice with soft blue light and falling snow'],
    ['f19', 'draw', 'צבעי מים', ['#f6c8b4', '#8fb7d3'], 'Turn the whole photo into a delicate hand-painted watercolor illustration on textured white paper, soft washes, fine pencil lines, clean and correct faces', 1],
    ['f20', 'draw', 'קומיקס', ['#f04e3e', '#ffd23f'], 'Turn the whole photo into a modern comic book illustration, confident ink lines, flat bright colours, subtle halftone dots, clean and correct faces, no speech bubbles', 1],
    ['f21', 'draw', 'סרט תלת־ממד', ['#ffa94d', '#4c6ef5'], 'Turn the whole photo into a frame of a polished 3D animated family film, soft studio light, detailed hair and fabric, friendly natural proportions, correct faces', 1],
    ['f22', 'draw', 'ציור שמן', ['#8a5a2b', '#e3c08a'], 'Turn the whole photo into a classical oil painting portrait on canvas, rich warm colours, visible fine brush strokes, glowing light on the faces, correct faces', 1],
    ['f23', 'draw', 'פוסטר נסיעות', ['#e4572e', '#17a398'], 'Turn the whole photo into a vintage travel poster illustration of the 1950s, simplified flat shapes, warm limited colours, grainy print texture, clean correct faces', 1],
    ['f24', 'draw', 'גזירי נייר', ['#f6d6ad', '#d1495b'], 'Turn the whole photo into layered paper-cut art, crisp coloured paper layers with soft shadows, delicate details, clean correct faces', 1]
  ].map(function (l) { return { id: l[0], cat: l[1], name: l[2], c: l[3], w: l[4], d: l[5] }; }).concat(F.MORE || []);
})();
