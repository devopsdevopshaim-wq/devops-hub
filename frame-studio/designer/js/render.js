/* One drawing engine for the screen, the thumbnails and the files: what is seen is what comes out. */
(function () {
  'use strict';
  var TZ = window.TZ, PI = Math.PI, imgs = {}, HEB = /[\u0590-\u05ff]/;
  TZ.uid = function () { return Math.random().toString(36).slice(2, 10); };
  TZ.canvas = function (w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  var probe = TZ.canvas(8, 8).getContext('2d');

  /* ---------- pictures and fonts, loaded before drawing ---------- */
  TZ.forget = function (src) { delete imgs[src]; };
  TZ.image = function (src) {
    if (!src) return null; var r = imgs[src];
    if (!r) { r = imgs[src] = { im: new Image(), ok: false }; r.p = new Promise(function (ok) { r.im.onload = function () { r.ok = true; ok(); if (TZ.onAsset) TZ.onAsset(); }; r.im.onerror = function () { ok(); }; }); r.im.src = src; }
    return r;
  };
  var fontOk = {};
  function font(e, size) { return (e.italic ? 'italic ' : '') + (e.wt || 400) + ' ' + (size || e.size) + 'px "' + e.font + '", "Rubik", sans-serif'; }
  TZ.fontCss = font;
  TZ.needFont = function (e) { var k = (e.wt || 400) + e.font; if (fontOk[k]) return fontOk[k]; if (!document.fonts) return (fontOk[k] = Promise.resolve()); return (fontOk[k] = Promise.all([document.fonts.load(font(e, 20), 'אבג'), document.fonts.load(font(e, 20), 'abc123')]).then(function () { if (TZ.onAsset) TZ.onAsset(); }, function () {})); };
  TZ.ready = function (d) {
    var w = []; d.pages.forEach(function (p) { if (p.bg && p.bg.img) w.push(TZ.image(d.assets[p.bg.img]).p); p.els.forEach(function (e) { if (e.t === 'text' || e.t === 'table' || e.t === 'chart') w.push(TZ.needFont(e)); if (e.img && d.assets[e.img]) w.push(TZ.image(d.assets[e.img]).p); }); });
    return Promise.all(w);
  };

  /* ---------- colours ---------- */
  function paint(c, f, w, h) {
    if (!f) return 'transparent'; if (typeof f === 'string') return f;
    if (f.kind === 'radial') { var r = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.hypot(w, h) / 2); r.addColorStop(0, f.a); r.addColorStop(1, f.b); return r; }
    var a = (f.ang == null ? 90 : f.ang) * PI / 180, L = Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a)), x = Math.cos(a) * L / 2, y = Math.sin(a) * L / 2, g = c.createLinearGradient(w / 2 - x, h / 2 - y, w / 2 + x, h / 2 + y); g.addColorStop(0, f.a); g.addColorStop(1, f.b); return g;
  }
  TZ.paint = paint;
  TZ.filterCss = function (f, k) { if (!f) return 'none'; var s = ''; if (f.br) s += 'brightness(' + (1 + f.br / 100) + ') '; if (f.co) s += 'contrast(' + (1 + f.co / 100) + ') '; if (f.sa) s += 'saturate(' + (1 + f.sa / 100) + ') '; if (f.se) s += 'sepia(' + f.se / 100 + ') '; if (f.gr) s += 'grayscale(' + f.gr / 100 + ') '; if (f.hu) s += 'hue-rotate(' + f.hu + 'deg) '; if (f.bl) s += 'blur(' + (f.bl * k).toFixed(2) + 'px) '; return s || 'none'; };

  /* a picture fills its box; z zooms in, cx and cy (0..1) choose the part seen */
  function drawImg(c, im, w, h, e, k) {
    var z = e.z || 1, s = Math.max(w / im.naturalWidth, h / im.naturalHeight) * z, iw = im.naturalWidth * s, ih = im.naturalHeight * s, x = (w - iw) * (e.cx == null ? 0.5 : e.cx), y = (h - ih) * (e.cy == null ? 0.5 : e.cy);
    c.save(); c.imageSmoothingQuality = 'high'; var f = TZ.filterCss(e.flt, k); if (f !== 'none') c.filter = f; c.drawImage(im, x, y, iw, ih); c.restore();
  }

  /* ---------- text ---------- */
  function rtl(s) { var m = /[A-Za-z\u0590-\u05ff]/.exec(s); return !m || HEB.test(m[0]); }
  function wide(c, s) { return c.measureText(s).width; }
  TZ.layout = function (e, c) {
    c = c || probe; c.save(); c.font = font(e); if ('letterSpacing' in c) c.letterSpacing = (e.ls || 0) + 'px'; c.direction = rtl(e.txt) ? 'rtl' : 'ltr';
    var lines = []; String(e.txt).split('\n').forEach(function (par) {
      var words = par.split(' '), cur = ''; words.forEach(function (wd) {
        var t = cur ? cur + ' ' + wd : wd; if (cur && wide(c, t) > e.w) { lines.push(cur); cur = wd; } else cur = t;
        while (wide(c, cur) > e.w && cur.length > 1 && cur.indexOf(' ') < 0) { var n = cur.length - 1; while (n > 1 && wide(c, cur.slice(0, n)) > e.w) n--; lines.push(cur.slice(0, n)); cur = cur.slice(n); }
      }); lines.push(cur);
    });
    var lh = e.size * (e.lh || 1.2), wid = lines.map(function (l) { return wide(c, l); }); c.restore();
    return { lines: lines, lh: lh, h: Math.max(lh, lines.length * lh), w: Math.max.apply(null, wid), wid: wid };
  };
  function graphemes(s) { if (window.Intl && Intl.Segmenter) return Array.from(new Intl.Segmenter('he', { granularity: 'grapheme' }).segment(s), function (x) { return x.segment; }); return s.match(/[\s\S][\u0300-\u036f\u0591-\u05c7]*/g) || []; }
  /* the letters from left to right as they are seen: a Hebrew line runs backwards, numbers and Latin inside it do not */
  function visual(s) { if (!rtl(s)) return graphemes(s); var out = []; (s.match(/[0-9A-Za-z@#&.,:/+%-]*[0-9A-Za-z%]|[\s\S]/g) || []).reduce(function (a, t) { if (t.length === 1 && /[\u0591-\u05c7]/.test(t) && a.length) a[a.length - 1] += t; else a.push(t); return a; }, []).reverse().forEach(function (t) { if (/[0-9A-Za-z]/.test(t)) out = out.concat(graphemes(t)); else out.push(t); }); return out; }
  function inkText(c, s, x, y, e, w, h) { if (e.sw && e.sc) { c.lineJoin = 'round'; c.lineWidth = e.sw * 2; c.strokeStyle = e.sc; c.strokeText(s, x, y); } if (e.hollow) { c.lineJoin = 'round'; c.lineWidth = Math.max(1, e.size * 0.025); c.strokeStyle = paint(c, e.fill, w, h); c.strokeText(s, x, y); } else c.fillText(s, x, y); }
  function drawText(c, e) {
    var L = TZ.layout(e, c); c.font = font(e); if ('letterSpacing' in c) c.letterSpacing = (e.ls || 0) + 'px'; c.textBaseline = 'alphabetic'; c.fillStyle = paint(c, e.fill, e.w, L.h);
    if (e.curve) {
      var G = visual(L.lines.join(' ')), ws; c.direction = 'ltr'; c.letterSpacing = '0px'; ws = G.map(function (g) { return wide(c, g) + (e.ls || 0); }); var tot = ws.reduce(function (a, b) { return a + b; }, 0), ang = Math.abs(e.curve) / 100 * PI * 1.6, R = tot / ang, up = e.curve > 0, a = -tot / 2 / R; c.textAlign = 'center';
      var sag = R * (1 - Math.cos(Math.min(PI, ang / 2)));
      G.forEach(function (g, i) { a += ws[i] / 2 / R; c.save(); if (up) { c.translate(e.w / 2, R + e.size); c.rotate(a); c.translate(0, -R); } else { c.translate(e.w / 2, sag + e.size - R); c.rotate(-a); c.translate(0, R); } inkText(c, g, 0, 0, e, e.w, L.h); c.restore(); a += ws[i] / 2 / R; }); return;
    }
    c.textAlign = e.al || 'center'; var x = c.textAlign === 'center' ? e.w / 2 : c.textAlign === 'right' ? e.w : 0, m = c.measureText('אבלשק'), asc = m.fontBoundingBoxAscent || e.size * 0.9, des = m.fontBoundingBoxDescent || e.size * 0.25;
    L.lines.forEach(function (s, i) {
      var y = i * L.lh + (L.lh + asc - des) / 2; c.direction = rtl(s) ? 'rtl' : 'ltr';
      if (e.hl && s) { var wd = L.wid[i], pad = e.size * 0.22, sx = c.textAlign === 'center' ? x - wd / 2 : c.textAlign === 'right' ? x - wd : x; c.save(); c.shadowColor = 'transparent'; c.fillStyle = e.hl; c.beginPath(); TZ.roundRect(c, sx - pad, i * L.lh + L.lh * 0.04, wd + pad * 2, L.lh * 0.94, e.size * 0.14); c.fill(); c.restore(); }
      inkText(c, s, x, y, e, e.w, L.h);
      if (e.ul && s) { var w2 = L.wid[i], s2 = c.textAlign === 'center' ? x - w2 / 2 : c.textAlign === 'right' ? x - w2 : x; c.fillRect(s2, y + e.size * 0.1, w2, Math.max(1, e.size * 0.055)); }
    });
  }
  TZ.fit = function (e) { if (e.t !== 'text') return e; var L = TZ.layout(e); if (e.curve) { var a = Math.abs(e.curve) / 100 * PI * 1.6, R = L.wid.reduce(function (p, q) { return p + q; }, 0) / a; e.h = R * (1 - Math.cos(Math.min(PI, a / 2))) + e.size * 1.5; } else e.h = L.h; return e; };

  /* ---------- table, chart, QR ---------- */
  function drawTable(c, e) {
    var R = e.rows, n = R.length, m = Math.max.apply(null, R.map(function (r) { return r.length; })), cw = e.w / m, ch = e.h / n; c.textBaseline = 'middle'; c.textAlign = 'center';
    R.forEach(function (r, i) { for (var j = 0; j < m; j++) { var x = e.w - (j + 1) * cw, y = i * ch; c.fillStyle = i === 0 ? e.c1 : i % 2 ? e.c2 : e.c3; c.fillRect(x, y, cw + 0.5, ch + 0.5); c.fillStyle = i === 0 ? e.c3 : e.fill; c.font = font({ font: e.font, wt: i === 0 ? 700 : 400 }, e.size); c.direction = 'rtl'; c.fillText(r[j] || '', x + cw / 2, y + ch / 2 + e.size * 0.04, cw * 0.92); } });
  }
  function drawChart(c, e) {
    var D = e.data, max = Math.max.apply(null, D.map(function (d) { return d[1]; }).concat(1)), C = e.cols, s = e.size, n = D.length; c.font = font(e, s); c.textBaseline = 'middle'; c.direction = 'rtl';
    if (e.kind === 'pie') { var tot = D.reduce(function (a, d) { return a + Math.max(0, d[1]); }, 0) || 1, r = Math.min(e.w * 0.52, e.h) / 2, a = -PI / 2; D.forEach(function (d, i) { var b = a + d[1] / tot * 2 * PI; c.beginPath(); c.moveTo(r, e.h / 2); c.arc(r, e.h / 2, r, a, b); c.closePath(); c.fillStyle = C[i % C.length]; c.fill(); a = b; var y = e.h / 2 + (i - (n - 1) / 2) * s * 1.8; c.fillRect(e.w - s, y - s * 0.45, s * 0.9, s * 0.9); c.fillStyle = e.fill; c.textAlign = 'right'; c.fillText(d[0] + ' ' + Math.round(d[1] / tot * 100) + '%', e.w - s * 1.5, y); }); return; }
    var base = e.h - s * 1.7, top = s * 1.5, bw = e.w / n; c.textAlign = 'center';
    if (e.kind === 'line') { c.beginPath(); D.forEach(function (d, i) { var x = e.w - (i + 0.5) * bw, y = base - (base - top) * d[1] / max; if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.lineWidth = s * 0.22; c.lineJoin = 'round'; c.strokeStyle = C[0]; c.stroke(); }
    D.forEach(function (d, i) { var x = e.w - (i + 0.5) * bw, y = base - (base - top) * d[1] / max; c.fillStyle = C[e.kind === 'line' ? 0 : i % C.length]; c.beginPath(); if (e.kind === 'line') c.arc(x, y, s * 0.32, 0, 2 * PI); else TZ.roundRect(c, x - bw * 0.36, y, bw * 0.72, Math.max(1, base - y), s * 0.25); c.fill(); c.fillStyle = e.fill; c.fillText(String(d[1]), x, y - s * 0.8); c.fillText(d[0], x, base + s, bw * 0.96); });
    c.fillRect(0, base, e.w, Math.max(1, s * 0.06));
  }
  function drawQr(c, e) { var q; try { q = qrcode(0, 'M'); q.addData(unescape(encodeURIComponent(e.txt || ' '))); q.make(); } catch (x) { return; } var n = q.getModuleCount(), m = 2, s = e.w / (n + m * 2); c.fillStyle = e.bg || '#fff'; c.fillRect(0, 0, e.w, e.h); c.fillStyle = e.fill; for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) if (q.isDark(i, j)) c.fillRect((j + m) * s, (i + m) * s * e.h / e.w, s + 0.4, s * e.h / e.w + 0.4); }
  var iconP = {};
  function drawIcon(c, e) {
    var src = TZ.ICONS[e.k]; if (!src) return; var P = iconP[e.k] || (iconP[e.k] = (function () { var d = new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">' + src + '</svg>', 'image/svg+xml'), p = new Path2D(), N = function (n, a) { return +(n.getAttribute(a) || 0); }; Array.from(d.documentElement.children).forEach(function (n) { var q = new Path2D(), t = n.tagName; if (t === 'path') q = new Path2D(n.getAttribute('d')); else if (t === 'circle') q.arc(N(n, 'cx'), N(n, 'cy'), N(n, 'r'), 0, 2 * PI); else if (t === 'ellipse') q.ellipse(N(n, 'cx'), N(n, 'cy'), N(n, 'rx'), N(n, 'ry'), 0, 0, 2 * PI); else if (t === 'line') { q.moveTo(N(n, 'x1'), N(n, 'y1')); q.lineTo(N(n, 'x2'), N(n, 'y2')); } else if (t === 'rect') TZ.roundRect(q, N(n, 'x'), N(n, 'y'), N(n, 'width'), N(n, 'height'), N(n, 'rx')); else if (/^poly/.test(t)) { n.getAttribute('points').trim().split(/[\s,]+/).forEach(function (v, i, a) { if (i % 2) return; if (i) q.lineTo(+v, +a[i + 1]); else q.moveTo(+v, +a[i + 1]); }); if (t === 'polygon') q.closePath(); } p.addPath(q); }); return p; })());
    c.save(); c.scale(e.w / 24, e.h / 24); c.lineCap = c.lineJoin = 'round'; c.lineWidth = e.sw || 2; if (e.solid) { c.fillStyle = e.solid; c.fill(P); } c.strokeStyle = typeof e.fill === 'string' ? e.fill : e.fill.a; c.stroke(P); c.restore();
  }

  /* ---------- one element, one page ---------- */
  function body(c, e, d, k) {
    if (e.t === 'text') return drawText(c, e); if (e.t === 'table') return drawTable(c, e); if (e.t === 'chart') return drawChart(c, e); if (e.t === 'qr') return drawQr(c, e); if (e.t === 'icon') return drawIcon(c, e);
    if (e.t === 'orn') { var o = TZ.ORN[e.k]; if (o) o[2](c, e.w, e.h, e.cols); return; }
    if (e.t === 'line') { c.lineWidth = e.sw; c.strokeStyle = e.fill; c.lineCap = e.dash === 'dot' ? 'round' : 'butt'; c.setLineDash(e.dash === 'dash' ? [e.sw * 4, e.sw * 3] : e.dash === 'dot' ? [0.1, e.sw * 2.4] : []); var a = e.sw * 2.2, y = e.h / 2; c.beginPath(); c.moveTo(e.a1 ? a : 0, y); c.lineTo(e.w - (e.a2 ? a : 0), y); c.stroke(); c.setLineDash([]); c.fillStyle = e.fill; [[e.a1, 0, 1], [e.a2, e.w, -1]].forEach(function (q) { if (!q[0]) return; c.beginPath(); c.moveTo(q[1], y); c.lineTo(q[1] + q[2] * a * 1.5, y - a); c.lineTo(q[1] + q[2] * a * 1.5, y + a); c.closePath(); c.fill(); }); return; }
    var S = TZ.SHAPES[e.k] || TZ.SHAPES.rect, src = e.img && d.assets[e.img], r = src && TZ.image(src);
    if (e.t === 'img') {
      c.beginPath(); S[1](c, e.w, e.h, e);
      if (r && r.ok) { if (e.cut && !e.flt) { drawImg(c, r.im, e.w, e.h, e, k); } else { var hasSh = c.shadowColor !== 'rgba(0, 0, 0, 0)'; if (hasSh && !e.cut) { c.fillStyle = '#fff'; c.fill(); } c.save(); c.shadowColor = 'transparent'; c.clip(); drawImg(c, r.im, e.w, e.h, e, k); c.restore(); } }
      else { c.fillStyle = e.ph || '#d9d3dc'; c.fill(); c.save(); c.shadowColor = 'transparent'; var z = Math.min(e.w, e.h) * 0.22; c.translate(e.w / 2 - z / 2, e.h / 2 - z / 2); c.globalAlpha *= 0.55; drawIcon(c, { k: 'image', w: z, h: z, fill: '#fff', sw: 1.6 }); c.restore(); }
    } else { c.beginPath(); S[1](c, e.w, e.h, e); if (e.fill && e.fill !== 'transparent') { c.fillStyle = paint(c, e.fill, e.w, e.h); c.fill('evenodd'); } }
    if (e.sw && e.sc) { c.save(); if (e.fill || e.t === 'img') c.shadowColor = 'transparent'; c.beginPath(); S[1](c, e.w, e.h, e); c.lineWidth = e.sw; c.lineJoin = 'miter'; c.strokeStyle = e.sc; c.setLineDash(e.dash === 'dash' ? [e.sw * 4, e.sw * 3] : e.dash === 'dot' ? [e.sw, e.sw * 1.5] : []); c.stroke(); c.restore(); }
  }
  TZ.drawEl = function (c, e, d, k) {
    if (e.hide) return; c.save(); c.translate(e.x + e.w / 2, e.y + e.h / 2); if (e.r) c.rotate(e.r * PI / 180); if (e.fx || e.fy) c.scale(e.fx ? -1 : 1, e.fy ? -1 : 1); c.translate(-e.w / 2, -e.h / 2); c.globalAlpha *= e.o == null ? 1 : e.o;
    if (e.sh) { c.shadowColor = e.sh.c; c.shadowBlur = e.sh.b * k; c.shadowOffsetX = e.sh.x * k; c.shadowOffsetY = e.sh.y * k; }
    body(c, e, d, k); c.restore();
  };
  TZ.drawBg = function (c, d, p, w, h, k) { var b = p.bg || {}; if (b.c) { c.fillStyle = paint(c, b.c, w, h); c.fillRect(0, 0, w, h); } var r = b.img && TZ.image(d.assets[b.img]); if (r && r.ok) { c.save(); c.globalAlpha = b.o == null ? 1 : b.o; c.beginPath(); c.rect(0, 0, w, h); c.clip(); drawImg(c, r.im, w, h, b, k); c.restore(); } };
  /* scale: pixels for each design unit; opt.clear leaves out the background; opt.skip: the text being typed; opt.bleed: extra around, in design units */
  TZ.drawPage = function (c, d, p, scale, opt) {
    opt = opt || {}; var B = opt.bleed || 0; c.save(); c.scale(scale, scale); if (!opt.clear) TZ.drawBg(c, d, p, d.w + B * 2, d.h + B * 2, scale); c.translate(B, B);
    p.els.forEach(function (e) { if (e.id !== opt.skip) TZ.drawEl(c, e, d, scale); }); c.restore();
  };
  TZ.host = window.TZ_HOST || null;   /* Optimus, when the editor runs inside it */
  TZ.shot = function (d, p, max, opt) { var s = max / Math.max(d.w, d.h), c = TZ.canvas(d.w * s, d.h * s); TZ.drawPage(c.getContext('2d'), d, p, s, opt); return c; };
})();
