/* The board: what is chosen, dragging, resizing, turning, snapping, typing, history. The panels are in ui.js. */
(function () {
  'use strict';
  var TZ = window.TZ, $ = function (s) { return document.querySelector(s); }, E = TZ.ed = { d: null, pi: 0, sel: [], z: 1, hist: [], fut: [] };
  var stage, sheet, cv, ov, ctx, raf = 0, typing = null, crop = null, PI = Math.PI;
  E.page = function () { return E.d.pages[E.pi]; };
  E.chosen = function () { var p = E.page(); return p ? p.els.filter(function (e) { return E.sel.indexOf(e.id) >= 0; }) : []; };
  E.one = function () { var a = E.chosen(); return a.length === 1 ? a[0] : null; };
  E.typing = function () { return typing; }; E.cropping = function () { return crop; };

  /* ---------- history ---------- */
  function photo() { return JSON.stringify({ n: E.d.name, w: E.d.w, h: E.d.h, mm: E.d.mm, p: E.d.pages }); }
  E.commit = function () { var s = photo(); if (s === E.last) return; E.hist.push([E.last, E.pi]); if (E.hist.length > 120) E.hist.shift(); E.fut = []; E.last = s; E.dirty(); };
  E.dirty = function () { clearTimeout(E.saveT); TZ.ui.saved('שומר…'); E.saveT = setTimeout(E.save, 700); TZ.ui.history(); };
  E.save = function () {
    clearTimeout(E.saveT); E.saveT = 0; if (!E.d) return Promise.resolve(); var d = E.d, used = {}, js = E.last + E.hist.map(function (h) { return h[0]; }).join('') + E.fut.map(function (h) { return h[0]; }).join(''); Object.keys(d.assets).forEach(function (k) { if (js.indexOf(k) >= 0) used[k] = d.assets[k]; });
    var c = TZ.shot(d, d.pages[0], 420); return TZ.store.put('designs', { id: d.id, name: d.name, at: Date.now(), w: d.w, h: d.h, thumb: c.toDataURL('image/jpeg', 0.8), doc: { v: 1, id: d.id, name: d.name, w: d.w, h: d.h, mm: d.mm, pages: JSON.parse(JSON.stringify(d.pages)), assets: used } }).then(function () { TZ.ui.saved(TZ.store.lasting ? 'נשמר במכשיר' : 'לא נשמר! הורידו קובץ פרויקט'); });
  };
  function go(from, to) { if (!from.length) return; E.stopTyping(); var h = from.pop(); to.push([E.last, E.pi]); var o = JSON.parse(h[0]); E.last = h[0]; E.d.name = o.n; E.d.w = o.w; E.d.h = o.h; E.d.mm = o.mm; E.d.pages = o.p; E.pi = Math.min(h[1], o.p.length - 1); var ids = E.page().els.map(function (e) { return e.id; }); E.sel = E.sel.filter(function (i) { return ids.indexOf(i) >= 0; }); E.layout(); TZ.ui.all(); E.dirty(); }
  E.undo = function () { go(E.hist, E.fut); }; E.redo = function () { go(E.fut, E.hist); };

  /* ---------- opening ---------- */
  E.open = function (d) { E.d = d; E.pi = 0; E.sel = []; E.hist = []; E.fut = []; crop = typing = null; E.last = photo(); return TZ.ready(d).then(function () { E.fitView(); TZ.ui.all(); }); };
  E.fitView = function () { var w = stage.clientWidth - 48, h = stage.clientHeight - 56; if (w < 50 || h < 50) return; E.z = Math.min(w / E.d.w, h / E.d.h); E.layout(); };
  E.zoom = function (z, cx, cy) { z = Math.max(0.04, Math.min(6, z)); var r = sheet.getBoundingClientRect(), s = stage.getBoundingClientRect(); if (cx == null) { cx = s.left + s.width / 2; cy = s.top + s.height / 2; } var ux = (cx - r.left) / E.z, uy = (cy - r.top) / E.z; E.z = z; E.layout(); r = sheet.getBoundingClientRect(); stage.scrollLeft += r.left + ux * z - cx; stage.scrollTop += r.top + uy * z - cy; };
  E.layout = function () { var w = E.d.w * E.z, h = E.d.h * E.z; sheet.style.width = w + 'px'; sheet.style.height = h + 'px'; TZ.ui.zoom(); E.draw(); };
  E.draw = function () { if (!raf) raf = requestAnimationFrame(paint); };
  function paint() {
    raf = 0; if (!E.d) return; var dpr = Math.min(3, window.devicePixelRatio || 1), s = E.z * dpr, m = Math.max(E.d.w, E.d.h) * s; if (m > 5000) s *= 5000 / m; var W = Math.round(E.d.w * s), H = Math.round(E.d.h * s);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } else ctx.clearRect(0, 0, W, H); TZ.drawPage(ctx, E.d, E.page(), W / E.d.w, { skip: typing }); overlay();
  }
  TZ.onAsset = function () { if (E.d && !document.body.classList.contains('home')) { E.page().els.forEach(function (e) { if (e.t === 'text') TZ.fit(e); }); E.draw(); TZ.ui.thumbSoon(); } };

  /* ---------- geometry ---------- */
  function rot(x, y, a) { var c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; }
  function box(e) { var a = (e.r || 0) * PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), w = e.w * c + e.h * s, h = e.w * s + e.h * c; return { x: e.x + e.w / 2 - w / 2, y: e.y + e.h / 2 - h / 2, w: w, h: h }; }
  function bounds(a) { var B = a.map(box), x = Math.min.apply(null, B.map(function (b) { return b.x; })), y = Math.min.apply(null, B.map(function (b) { return b.y; })); return { x: x, y: y, w: Math.max.apply(null, B.map(function (b) { return b.x + b.w; })) - x, h: Math.max.apply(null, B.map(function (b) { return b.y + b.h; })) - y }; }
  E.bounds = bounds;
  function pt(ev) { var r = sheet.getBoundingClientRect(); return [(ev.clientX - r.left) / E.z, (ev.clientY - r.top) / E.z]; }
  var tip = TZ.canvas(9, 9).getContext('2d', { willReadFrequently: true });
  function hit(p) {
    var els = E.page().els, pad = 6 / E.z; for (var i = els.length - 1; i >= 0; i--) { var e = els[i]; if (e.hide) continue; var q = rot(p[0] - e.x - e.w / 2, p[1] - e.y - e.h / 2, -(e.r || 0) * PI / 180); if (Math.abs(q[0]) > e.w / 2 + pad || Math.abs(q[1]) > e.h / 2 + pad) continue;
      if (e.t !== 'orn' && e.t !== 'shape') return e; tip.clearRect(0, 0, 9, 9); tip.save(); tip.translate(4.5 - p[0] * E.z, 4.5 - p[1] * E.z); tip.scale(E.z, E.z); TZ.drawEl(tip, Object.assign({}, e, { o: 1, sh: null }), E.d, E.z); tip.restore(); var a = tip.getImageData(0, 0, 9, 9).data; for (var k = 3; k < a.length; k += 4) if (a[k] > 20) return e; }
    return null;
  }
  function withGroup(e) { return e.g ? E.page().els.filter(function (x) { return x.g === e.g; }).map(function (x) { return x.id; }) : [e.id]; }
  E.select = function (ids) { E.stopTyping(); if (crop && ids.indexOf(crop) < 0) crop = null; E.sel = ids; E.draw(); TZ.ui.sel(); };

  /* ---------- the frame around what is chosen ---------- */
  var guides = [], band = null;
  function overlay() {
    var h = '', a = E.chosen(), z = E.z, st = function (x, y, w, hh, r) { return 'style="left:' + x * z + 'px;top:' + y * z + 'px;width:' + w * z + 'px;height:' + hh * z + 'px;' + (r ? 'transform:rotate(' + r + 'deg)' : '') + '"'; };
    if (a.length > 1) { a.forEach(function (e) { h += '<i class="thin" ' + st(e.x, e.y, e.w, e.h, e.r) + '></i>'; }); }
    if (a.length && !typing) {
      var e = a.length === 1 ? a[0] : null, b = e || bounds(a), lock = a.some(function (x) { return x.lock; }), H = '';
      if (!lock && !crop) { var side = e && /^(shape|img|table|chart|orn)$/.test(e.t) ? ['n', 's', 'e', 'w'] : e && /^(text|line)$/.test(e.t) ? ['e', 'w'] : []; (e && e.t === 'line' ? [] : ['nw', 'ne', 'sw', 'se']).concat(side).forEach(function (k) { H += '<b class="h ' + k + '" data-h="' + k + '"></b>'; }); if (e) H += '<b class="h rot" data-h="rot"></b>'; }
      h += '<div class="box' + (crop ? ' crop' : '') + (lock ? ' lock' : '') + '" ' + st(b.x, b.y, b.w, b.h, e && e.r) + '>' + H + '</div>';
    }
    guides.forEach(function (g) { h += g[0] === 'x' ? '<i class="gx" style="left:' + g[1] * z + 'px"></i>' : '<i class="gy" style="top:' + g[1] * z + 'px"></i>'; }); if (band) h += '<i class="band" ' + st(band[0], band[1], band[2], band[3]) + '></i>'; ov.innerHTML = h;
  }
  function snap(b, moving) {
    var X = [0, E.d.w / 2, E.d.w], Y = [0, E.d.h / 2, E.d.h], t = 6 / E.z, best = [t, 0, null], bes2 = [t, 0, null]; E.page().els.forEach(function (e) { if (moving.indexOf(e.id) >= 0 || e.hide) return; var q = box(e); X.push(q.x, q.x + q.w / 2, q.x + q.w); Y.push(q.y, q.y + q.h / 2, q.y + q.h); });
    [b.x, b.x + b.w / 2, b.x + b.w].forEach(function (v) { X.forEach(function (x) { var d = Math.abs(x - v); if (d < best[0]) best = [d, x - v, x]; }); }); [b.y, b.y + b.h / 2, b.y + b.h].forEach(function (v) { Y.forEach(function (y) { var d = Math.abs(y - v); if (d < bes2[0]) bes2 = [d, y - v, y]; }); });
    guides = []; if (best[2] != null) guides.push(['x', best[2]]); if (bes2[2] != null) guides.push(['y', bes2[2]]); return [best[1], bes2[1]];
  }
  function scaleEl(e, o, s) { ['w', 'h', 'size', 'ls', 'sw', 'rad'].forEach(function (k) { if (typeof o[k] === 'number' && !(k === 'sw' && o.t === 'icon')) e[k] = o[k] * s; }); if (o.sh) e.sh = { x: o.sh.x * s, y: o.sh.y * s, b: o.sh.b * s, c: o.sh.c }; }
  E.scaleEl = scaleEl;

  /* ---------- pointer ---------- */
  var g = null, fingers = {}, pinch = null, lastTap = 0, lastId = null;
  function down(ev) {
    if (!E.d || ev.target.closest('.typing')) return; fingers[ev.pointerId] = [ev.clientX, ev.clientY]; var F = Object.values(fingers);
    if (F.length === 2) { if (g && g.undo) g.undo(); g = null; guides = []; pinch = { d: Math.hypot(F[0][0] - F[1][0], F[0][1] - F[1][1]), z: E.z }; return; } if (F.length > 2 || ev.button === 2) return;
    E.stopTyping(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); var p = pt(ev), k = ev.target.dataset && ev.target.dataset.h; try { stage.setPointerCapture(ev.pointerId); } catch (x) {} ev.preventDefault();
    var a, O; function grab(kind, more) { a = E.chosen(); O = JSON.parse(JSON.stringify(a)); g = Object.assign({ kind: kind, p: p, c: [ev.clientX, ev.clientY], a: a, O: O, moved: false, undo: function () { a.forEach(function (e, i) { Object.assign(e, O[i]); }); E.draw(); } }, more); }
    if (k) { grab(k === 'rot' ? 'rot' : 'size', { h: k, b: null }); g.b = bounds(g.O); return; }
    var e = hit(p), now = Date.now();
    if (crop && (!e || e.id !== crop)) { crop = null; TZ.ui.sel(); }
    if (e && crop === e.id) { grab('crop'); return; }
    if (e) { var dbl = now - lastTap < 420 && lastId === e.id; lastTap = now; lastId = e.id; if (dbl) { g = null; E.act(e); return; } var ids = ev.altKey ? [e.id] : withGroup(e), has = E.sel.indexOf(e.id) >= 0; if (ev.shiftKey || ev.ctrlKey || ev.metaKey) E.select(has ? E.sel.filter(function (i) { return ids.indexOf(i) < 0; }) : E.sel.concat(ids)); else if (!has) E.select(ids); if (E.sel.length && !E.chosen().some(function (x) { return x.lock; })) grab('move'); }
    else { if (!ev.shiftKey) E.select([]); g = ev.pointerType === 'touch' || ev.button === 1 ? { kind: 'pan', c: [ev.clientX, ev.clientY], s: [stage.scrollLeft, stage.scrollTop] } : { kind: 'band', p: p }; }
  }
  function move(ev) {
    if (fingers[ev.pointerId]) fingers[ev.pointerId] = [ev.clientX, ev.clientY];
    if (pinch) { var F = Object.values(fingers); if (F.length > 1) E.zoom(pinch.z * Math.hypot(F[0][0] - F[1][0], F[0][1] - F[1][1]) / pinch.d, (F[0][0] + F[1][0]) / 2, (F[0][1] + F[1][1]) / 2); return; }
    if (!g) { if (ev.pointerType === 'mouse' && E.d && ev.target === ov) sheet.style.cursor = hit(pt(ev)) ? 'move' : ''; return; } var p = pt(ev); if (g.kind === 'pan') { stage.scrollLeft = g.s[0] - ev.clientX + g.c[0]; stage.scrollTop = g.s[1] - ev.clientY + g.c[1]; return; }
    if (g.kind === 'band') { band = [Math.min(p[0], g.p[0]), Math.min(p[1], g.p[1]), Math.abs(p[0] - g.p[0]), Math.abs(p[1] - g.p[1])]; E.draw(); return; }
    var dx = p[0] - g.p[0], dy = p[1] - g.p[1]; if (!g.moved && Math.hypot(ev.clientX - g.c[0], ev.clientY - g.c[1]) < 4) return; g.moved = true; var e = g.a[0], o = g.O[0], r = (o.r || 0) * PI / 180;
    if (g.kind === 'move') { if (ev.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; } var b = bounds(g.O); b.x += dx; b.y += dy; var s = ev.ctrlKey || ev.metaKey ? (guides = [], [0, 0]) : snap(b, E.sel); g.a.forEach(function (x, i) { x.x = g.O[i].x + dx + s[0]; x.y = g.O[i].y + dy + s[1]; }); }
    else if (g.kind === 'crop') { var im = TZ.image(E.d.assets[e.img]).im, q = rot(dx, dy, -r), k = Math.max(e.w / im.naturalWidth, e.h / im.naturalHeight) * (e.z || 1), fx = e.w - im.naturalWidth * k, fy = e.h - im.naturalHeight * k, cl = function (v) { return Math.max(0, Math.min(1, v)); }; if (e.fx) q[0] = -q[0]; if (e.fy) q[1] = -q[1]; if (fx < -0.5) e.cx = cl((o.cx == null ? 0.5 : o.cx) + q[0] / fx); if (fy < -0.5) e.cy = cl((o.cy == null ? 0.5 : o.cy) + q[1] / fy); }
    else if (g.kind === 'rot') { var a = Math.atan2(p[1] - o.y - o.h / 2, p[0] - o.x - o.w / 2) * 180 / PI - 90; a = ((a % 360) + 360) % 360; var n = Math.round(a / 45) * 45; if (ev.shiftKey) a = Math.round(a / 15) * 15; else if (Math.abs(a - n) < 4) a = n; e.r = Math.round(a) % 360; }
    else if (g.kind === 'size') {
      var hx = /e/.test(g.h) ? 1 : /w/.test(g.h) ? -1 : 0, hy = /s/.test(g.h) ? 1 : /n/.test(g.h) ? -1 : 0, min = 8;
      if (g.a.length > 1) { var B = g.b, ax = hx > 0 ? B.x : B.x + B.w, ay = hy > 0 ? B.y : B.y + B.h, s2 = Math.max(0.05, Math.max(hx * (p[0] - ax) / B.w, hy * (p[1] - ay) / B.h)); g.a.forEach(function (x, i) { var y = g.O[i]; scaleEl(x, y, s2); x.x = ax + (y.x - ax) * s2; x.y = ay + (y.y - ay) * s2; }); }
      else {
        var A = rot(-hx * o.w / 2, -hy * o.h / 2, r); A = [A[0] + o.x + o.w / 2, A[1] + o.y + o.h / 2]; var v = rot(p[0] - A[0], p[1] - A[1], -r), w = hx ? Math.max(min, hx * v[0]) : o.w, h = hy ? Math.max(min, hy * v[1]) : o.h;
        if (hx && hy && (e.t !== 'shape' || ev.shiftKey)) { var sc = Math.max(min / Math.min(o.w, o.h), (w * o.w + h * o.h) / (o.w * o.w + o.h * o.h)); if (e.t === 'text') { scaleEl(e, o, sc); TZ.fit(e); } else if (/^(table|chart)$/.test(e.t)) scaleEl(e, o, sc); else { e.w = o.w * sc; e.h = o.h * sc; } } else { e.w = w; e.h = h; if (e.t === 'text') { e.h = o.h; TZ.fit(e); } if (e.t === 'line') e.h = o.h; }
        var C = rot(hx * e.w / 2, hy * e.h / 2, r); e.x = A[0] + C[0] - e.w / 2; e.y = A[1] + C[1] - e.h / 2; if (e.t === 'text' && !hy && !o.r) e.y = o.y;
      }
    }
    E.draw(); TZ.ui.live();
  }
  function up(ev) {
    delete fingers[ev.pointerId]; if (pinch) { if (!Object.keys(fingers).length) pinch = null; return; } if (!g) return; var k = g; g = null; guides = [];
    if (k.kind === 'band') { if (band && band[2] * E.z > 4) { var ids = []; E.page().els.forEach(function (e) { var b = box(e); if (!e.lock && !e.hide && b.x < band[0] + band[2] && b.x + b.w > band[0] && b.y < band[1] + band[3] && b.y + b.h > band[1] && !(b.w >= E.d.w * 0.98 && b.h >= E.d.h * 0.98)) withGroup(e).forEach(function (i) { if (ids.indexOf(i) < 0) ids.push(i); }); }); band = null; E.select(ids); } band = null; }
    else if (k.moved) { E.commit(); TZ.ui.sel(); TZ.ui.thumbSoon(); } E.draw();
  }
  /* double click: type in a text, place a photo inside its frame, choose one part of a group */
  E.act = function (e) { if (e.lock) return; if (e.t === 'text') { E.select([e.id]); E.type(e); } else if (e.t === 'img') { E.select([e.id]); if (e.img) { crop = e.id; E.draw(); TZ.ui.sel(); } else TZ.ui.pick(); } else { E.select([e.id]); TZ.ui.focusInsp(); } };
  E.crop = function (on) { var e = E.one(); crop = on && e && e.img ? e.id : null; E.draw(); TZ.ui.sel(); };

  /* ---------- typing on the board ---------- */
  E.type = function (e) {
    typing = e.id; var t = document.createElement('textarea'); t.className = 'typing'; t.value = e.txt; t.dir = 'auto'; t.setAttribute('aria-label', 'עריכת הטקסט'); sheet.append(t);
    function place() { var z = E.z, L = TZ.layout(e), f = typeof e.fill === 'string' ? e.fill : e.fill.a; t.style.cssText = 'left:' + e.x * z + 'px;top:' + e.y * z + 'px;width:' + e.w * z + 'px;height:' + (L.h * z + 2) + 'px;font:' + TZ.fontCss(e, e.size * z) + ';line-height:' + e.size * (e.lh || 1.2) * z + 'px;letter-spacing:' + (e.ls || 0) * z + 'px;text-align:' + (e.al || 'center') + ';color:' + f + ';transform:rotate(' + (e.r || 0) + 'deg)' + (e.hl ? ';background:' + e.hl : ''); }
    place(); t.place = place; t.oninput = function () { e.txt = t.value; TZ.fit(e); place(); E.draw(); }; t.onblur = function () { E.stopTyping(); }; t.onkeydown = function (k) { k.stopPropagation(); if (k.key === 'Escape') { E.stopTyping(); stage.focus(); } }; E.draw(); t.focus(); t.select();
  };
  E.stopTyping = function () { if (!typing) return; var id = typing, t = sheet.querySelector('.typing'); typing = null; if (t) { t.onblur = null; t.remove(); } var e = E.page().els.find(function (x) { return x.id === id; }); if (e && !e.txt.trim()) { E.page().els = E.page().els.filter(function (x) { return x !== e; }); E.sel = []; } E.commit(); E.draw(); TZ.ui.sel(); TZ.ui.thumbSoon(); };

  /* ---------- changes ---------- */
  E.done = function (keep) { E.commit(); E.draw(); if (!keep) TZ.ui.sel(); TZ.ui.thumbSoon(); };
  E.add = function (e, at) { E.stopTyping(); e.id = TZ.uid(); if (e.t === 'text') TZ.fit(e); if (e.x == null) { var c = at || [E.d.w / 2, E.d.h / 2]; e.x = c[0] - e.w / 2; e.y = c[1] - e.h / 2; } E.page().els.push(e); E.sel = [e.id]; if (e.font) TZ.needFont(e).then(function () { TZ.fit(e); E.draw(); }); E.done(); return e; };
  E.set = function (k, v, soft) { E.chosen().forEach(function (e) { if (typeof k === 'function') k(e); else e[k] = v; if (e.t === 'text') { TZ.needFont(e); TZ.fit(e); } }); if (soft) { E.draw(); } else E.done(typeof soft === 'boolean'); };
  E.del = function () { var p = E.page(), n = E.chosen().filter(function (e) { return !e.lock; }).map(function (e) { return e.id; }); if (!n.length) return; p.els = p.els.filter(function (e) { return n.indexOf(e.id) < 0; }); E.sel = []; crop = null; E.done(); };
  function clones(a, off) { var gm = {}; return a.map(function (e) { var c = JSON.parse(JSON.stringify(e)); c.id = TZ.uid(); if (c.g) c.g = gm[c.g] || (gm[c.g] = TZ.uid()); c.x += off; c.y += off; c.lock = false; return c; }); }
  E.dup = function () { var a = E.chosen(); if (!a.length) return; var c = clones(a, E.d.w * 0.025); E.page().els = E.page().els.concat(c); E.sel = c.map(function (e) { return e.id; }); E.done(); };
  E.copy = function () { var a = E.chosen(); if (a.length) E.clip = { a: JSON.parse(JSON.stringify(a)), from: E.d.id, assets: E.d.assets, pg: E.page().id }; };
  E.paste = function () { if (!E.clip) return; var c = clones(E.clip.a, E.clip.pg === E.page().id ? E.d.w * 0.025 : 0); c.forEach(function (e) { if (e.img && !E.d.assets[e.img]) E.d.assets[e.img] = E.clip.assets[e.img]; }); E.page().els = E.page().els.concat(c); E.sel = c.map(function (e) { return e.id; }); E.done(); };
  E.group = function () { var a = E.chosen(); if (a.length < 2) return; var one = a[0].g && a.every(function (e) { return e.g === a[0].g; }), id = TZ.uid(); a.forEach(function (e) { if (one) delete e.g; else e.g = id; }); E.done(); };
  E.order = function (how) { var p = E.page(), a = E.chosen(), rest = p.els.filter(function (e) { return a.indexOf(e) < 0; }); if (!a.length) return; /* a figure taken out of a photo stays in front of that photo */ var bk = a[0].of && rest.filter(function (e) { return e.id === a[0].of; })[0]; if (bk && (how === 'bottom' || how === 'down' && p.els[p.els.indexOf(a[0]) - 1] === bk)) { rest.splice.apply(rest, [rest.indexOf(bk) + 1, 0].concat(a)); p.els = rest; E.done(); return; } if (how === 'top') p.els = rest.concat(a); else if (how === 'bottom') p.els = a.concat(rest); else { var i = how === 'up' ? p.els.indexOf(a[a.length - 1]) + 1 : p.els.indexOf(a[0]) - 1, o = p.els[i]; if (!o) return; var j = rest.indexOf(o) + (how === 'up' ? 1 : 0); rest.splice.apply(rest, [j, 0].concat(a)); p.els = rest; } E.done(); };
  E.align = function (k) { var a = E.chosen().filter(function (e) { return !e.lock; }); if (!a.length) return; var one = a.length === 1 || (a[0].g && a.every(function (e) { return e.g === a[0].g; })), T = one ? { x: 0, y: 0, w: E.d.w, h: E.d.h } : bounds(a); function mv(L, b) { var dx = k === 'l' ? T.x - b.x : k === 'c' ? T.x + T.w / 2 - b.x - b.w / 2 : k === 'r' ? T.x + T.w - b.x - b.w : 0, dy = k === 't' ? T.y - b.y : k === 'm' ? T.y + T.h / 2 - b.y - b.h / 2 : k === 'b' ? T.y + T.h - b.y - b.h : 0; L.forEach(function (e) { e.x += dx; e.y += dy; }); } if (one) mv(a, bounds(a)); else a.forEach(function (e) { mv([e], box(e)); }); E.done(); };
  E.spread = function (ax) { var a = E.chosen().slice(); if (a.length < 3) return; var s = ax === 'x' ? 'w' : 'h'; a.sort(function (p, q) { return p[ax] - q[ax]; }); var f = a[0], l = a[a.length - 1], room = l[ax] + l[s] - f[ax] - a.reduce(function (t, e) { return t + e[s]; }, 0), at = f[ax]; a.forEach(function (e) { e[ax] = at; at += e[s] + room / (a.length - 1); }); E.done(); };
  E.nudge = function (dx, dy) { E.chosen().forEach(function (e) { if (!e.lock) { e.x += dx; e.y += dy; } }); E.draw(); clearTimeout(E.nT); E.nT = setTimeout(function () { E.done(); }, 350); };

  /* ---------- pages and size ---------- */
  E.goPage = function (i) { E.stopTyping(); E.pi = Math.max(0, Math.min(E.d.pages.length - 1, i)); E.sel = []; crop = null; E.draw(); TZ.ui.pages(); TZ.ui.sel(); };
  E.addPage = function (p) { E.stopTyping(); E.d.pages.splice(E.pi + 1, 0, p || { id: TZ.uid(), bg: { c: '#ffffff' }, els: [] }); E.pi++; E.sel = []; E.done(); TZ.ui.pages(); };
  E.dupPage = function () { var p = JSON.parse(JSON.stringify(E.page())); p.id = TZ.uid(); p.els.forEach(function (e) { e.id = TZ.uid(); }); E.addPage(p); };
  E.delPage = function () { if (E.d.pages.length < 2) return; E.stopTyping(); E.d.pages.splice(E.pi, 1); E.pi = Math.min(E.pi, E.d.pages.length - 1); E.sel = []; E.done(); TZ.ui.pages(); };
  E.movePage = function (n) { var P = E.d.pages, j = E.pi + n; if (j < 0 || j >= P.length) return; var x = P.splice(E.pi, 1)[0]; P.splice(j, 0, x); E.pi = j; E.done(); TZ.ui.pages(); };
  /* fits a page made for one size into another: what covered the page still covers it, the rest keeps its shape in the middle */
  E.refit = function (p, w, h, W, H) { var k = Math.min(W / w, H / h), ox = (W - w * k) / 2, oy = (H - h * k) / 2; p.els.forEach(function (e) { var o = JSON.parse(JSON.stringify(e)), fw = !e.r && e.t !== 'text' && e.x <= w * 0.02 && e.x + e.w >= w * 0.98, fh = !e.r && e.t !== 'text' && e.y <= h * 0.02 && e.y + e.h >= h * 0.98; scaleEl(e, o, k); e.x = ox + o.x * k; e.y = oy + o.y * k; if (fw) { e.x = o.x * W / w; e.w = o.w * W / w; } if (fh) { e.y = o.y * H / h; e.h = o.h * H / h; } else if (fw && o.y <= 0) { e.h += e.y - o.y * k; e.y = o.y * k; } else if (fw && o.y + o.h >= h * 0.99) e.h = H + (o.y + o.h - h) * k - e.y; }); return p; };
  E.resize = function (W, H, mm) { var d = E.d; E.stopTyping(); d.pages.forEach(function (p) { E.refit(p, d.w, d.h, W, H); }); d.w = W; d.h = H; d.mm = mm || null; E.sel = []; E.commit(); E.fitView(); TZ.ui.all(); };
  /* many photos at once: the first on the open page when it is empty, each of the others on a page of its own; one step of undo */
  E.putPhotos = function (L) {
    E.stopTyping(); var P = E.d.pages, from = E.pi + (E.page().els.length ? 1 : 0), els = L.map(function (ph, i) {
      var k = Math.min(E.d.w / ph.w, E.d.h / ph.h), e = { t: 'img', k: 'rect', w: ph.w * k, h: ph.h * k, img: ph.id, id: TZ.uid() }; e.x = (E.d.w - e.w) / 2; e.y = (E.d.h - e.h) / 2; E.d.assets[ph.id] = ph.src;
      if (from + i > E.pi) P.splice(from + i, 0, { id: TZ.uid(), bg: { c: '#ffffff' }, els: [e] }); else P[E.pi].els.push(e); return e;
    }); E.pi = from; E.sel = [els[0].id]; E.done(); TZ.ui.pages(); return els;
  };
  E.putPhoto = function (ph, at) { var id = ph.id; E.d.assets[id] = ph.src; var e = E.one(), t = at && hit(at); if (t && t.t === 'img') e = t; else if (at) e = null; if (e && e.t === 'img') { e.img = id; e.cx = e.cy = 0.5; e.z = 1; delete e.cut; delete e.img0; E.sel = [e.id]; TZ.image(ph.src); E.done(); return; } var k = Math.min(E.d.w * 0.6 / ph.w, E.d.h * 0.6 / ph.h); TZ.image(ph.src); E.add({ t: 'img', k: 'rect', w: ph.w * k, h: ph.h * k, img: id }, at); };

  E.init = function () {
    stage = $('#stage'); sheet = $('#sheet'); cv = $('#cv'); ov = $('#ov'); ctx = cv.getContext('2d'); stage.addEventListener('pointerdown', down); stage.addEventListener('pointermove', move); stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
    stage.addEventListener('wheel', function (e) { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); E.zoom(E.z * Math.exp(-e.deltaY * 0.0022), e.clientX, e.clientY); }, { passive: false });
    stage.addEventListener('dragover', function (e) { e.preventDefault(); }); stage.addEventListener('drop', function (e) { e.preventDefault(); if (e.dataTransfer.files.length) TZ.ui.files(e.dataTransfer.files, pt(e)); });
    var ro = new ResizeObserver(function () { if (E.d && !document.body.classList.contains('home') && !typing) E.fitView(); }); ro.observe(stage);
    document.addEventListener('paste', function (e) { if (/INPUT|TEXTAREA/.test(e.target.tagName) || !E.d || document.body.classList.contains('home') || document.querySelector('dialog[open]')) return; var f = Array.from(e.clipboardData.files || []); if (f.length) { e.preventDefault(); TZ.ui.files(f); return; } if (E.clip) { e.preventDefault(); E.paste(); return; } var t = e.clipboardData.getData('text/plain'); if (t) { e.preventDefault(); E.add({ t: 'text', txt: t.slice(0, 3000), font: 'Rubik', wt: 400, size: E.d.w * 0.045, w: E.d.w * 0.7, fill: '#2b1d2b', al: 'center', lh: 1.25 }); } });
    document.addEventListener('keydown', function (e) {
      if (!E.d || document.body.classList.contains('home') || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || document.querySelector('dialog[open]')) return; var c = e.ctrlKey || e.metaKey, k = e.code, s = (e.shiftKey ? 10 : 1) * E.d.w / 1000, f = null;
      if (c) f = { KeyZ: e.shiftKey ? E.redo : E.undo, KeyY: E.redo, KeyD: E.dup, KeyC: E.copy, KeyX: function () { E.copy(); E.del(); }, KeyG: E.group, KeyA: function () { E.select(E.page().els.filter(function (x) { return !x.lock && !x.hide; }).map(function (x) { return x.id; })); }, BracketRight: function () { E.order('up'); }, BracketLeft: function () { E.order('down'); }, Equal: function () { E.zoom(E.z * 1.2); }, Minus: function () { E.zoom(E.z / 1.2); }, Digit0: E.fitView, KeyS: E.save }[k];
      else if (E.sel.length) f = { Delete: E.del, Backspace: E.del, Escape: function () { if (crop) E.crop(false); else E.select([]); }, Enter: function () { var x = E.one(); if (x) E.act(x); }, ArrowLeft: function () { E.nudge(-s, 0); }, ArrowRight: function () { E.nudge(s, 0); }, ArrowUp: function () { E.nudge(0, -s); }, ArrowDown: function () { E.nudge(0, s); } }[k];
      else f = { PageDown: function () { E.goPage(E.pi + 1); }, PageUp: function () { E.goPage(E.pi - 1); }, KeyT: function () { TZ.ui.addText(0); } }[k];
      if (/BUTTON|A/.test(e.target.tagName) && /Enter|Space/.test(k)) return; if (f) { e.preventDefault(); f(); }
    });
  };
})();
