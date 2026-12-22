/* 📖 Coloring pages and a coloring book from the event's photos (v245).
   "🖍️ להפוך לדף צביעה" asks the AI (the engines the studio already uses) to redraw the photo as a children's coloring
   page of the same people. "📖 חוברת PDF" puts the coloring pages of the chosen photos into one PDF to print: a cover with
   the event's name in hollow letters to color and a line for the child's name, one page per drawing (cleaned to pure black on
   white, so the printer gives no grey), and a last page to draw freely. A gift for the guests' children. */
(function () {
  var FS = window.FS; if (!FS) return;
  /* v247: compared on the sample photos (frame-ai-compare.yml). Glasses or a beard are never named: every engine then drew glasses
     on people who had none. */
  FS.COLOR_PROMPT = 'Redraw this photo as a page from a professionally published children\'s coloring book. Thick, clean, perfectly uniform black ink outlines, ' +
    'like a vector illustration, with simplified cartoon shapes and big closed areas that a child can color with crayons. The same people in the same pose, ' +
    'cute and friendly, still clearly the same people: the same hairstyle, face shape and clothes. Draw on each face only what the photo shows: nothing added ' +
    'to a face or head that is not in the photo. Replace the background with a few big, simple decorative shapes (balloons, stars, hearts, flowers, bunting). ' +
    'Pure white paper. Absent: no grey, no shading, no hatching, no texture, no tiny details, no filled black areas, no color, no text, no frame.';
  /* 'simple' (a bought coloring book, FLUX dev) or 'detail' (closer to the faces, more lines, quicker) */
  FS.colorStyle = function (v) { try { if (v) localStorage.setItem('fs-color-style', v); return localStorage.getItem('fs-color-style') === 'detail' ? 'detail' : 'simple'; } catch (e) { return 'simple'; } };
  FS.COLOR_LABEL = 'דף צביעה';

  /* a coloring page already: almost no colour and mostly white paper */
  FS.isInk = function (p) {
    var im = FS.img(p.src); if (!im || !im.naturalWidth) return false;
    var k = 96 / Math.max(im.naturalWidth, im.naturalHeight), w = Math.max(8, Math.round(im.naturalWidth * k)), h = Math.max(8, Math.round(im.naturalHeight * k));
    var c = FS.canvas(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h);
    var d = x.getImageData(0, 0, w, h).data, n = w * h, grey = 0, white = 0;
    for (var i = 0; i < n; i++) { var r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b); if (mx - mn < 34) grey++; if (mn > 200) white++; }
    return grey / n > 0.95 && white / n > 0.5;
  };
  /* pure black lines on white: the AI's soft grey edges and JPEG noise would print grey */
  function inkInto(ctx, im, x, y, w, h) {
    var c = FS.canvas(w, h), cx = c.getContext('2d', { willReadFrequently: true }); cx.imageSmoothingQuality = 'high'; cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); cx.drawImage(im, 0, 0, w, h);
    var id = cx.getImageData(0, 0, w, h), d = id.data;
    for (var i = 0; i < d.length; i += 4) { var v = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; v = v < 120 ? 0 : v > 205 ? 255 : (v - 120) * 3; d[i] = d[i + 1] = d[i + 2] = v; }
    cx.putImageData(id, 0, 0); ctx.drawImage(c, x, y);
  }
  function fit(im, bw, bh) { var k = Math.min(bw / im.naturalWidth, bh / im.naturalHeight); return [Math.round(im.naturalWidth * k), Math.round(im.naturalHeight * k)]; }
  function rr(x, X, Y, W, H, R) { x.beginPath(); x.moveTo(X + R, Y); x.arcTo(X + W, Y, X + W, Y + H, R); x.arcTo(X + W, Y + H, X, Y + H, R); x.arcTo(X, Y + H, X, Y, R); x.arcTo(X, Y, X + W, Y, R); x.closePath(); }
  function star(x, cx, cy, r) { x.beginPath(); for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } x.closePath(); x.fillStyle = '#fff'; x.fill(); x.stroke(); }
  function balloon(x, cx, cy, r) {
    x.beginPath(); x.ellipse(cx, cy, r * 0.82, r, 0, 0, Math.PI * 2); x.fillStyle = '#fff'; x.fill(); x.stroke();
    x.beginPath(); x.moveTo(cx, cy + r); x.bezierCurveTo(cx - r * 0.4, cy + r * 1.8, cx + r * 0.4, cy + r * 2.3, cx, cy + r * 3.1); x.stroke();
  }
  /* the title in lines that fit the width */
  function lines(x, text, maxW) {
    var words = String(text).split(/\s+/).filter(Boolean), out = [], cur = '';
    words.forEach(function (w) { var t = cur ? cur + ' ' + w : w; if (cur && x.measureText(t).width > maxW) { out.push(cur); cur = w; } else cur = t; });
    if (cur) out.push(cur); return out;
  }
  var FONT = 'Heebo, "Segoe UI", Arial, sans-serif';
  function page(W, H) { var c = FS.canvas(W, H), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.strokeStyle = '#000'; x.fillStyle = '#000'; x.lineJoin = 'round'; x.lineCap = 'round'; x.direction = 'rtl'; return { c: c, x: x }; }
  function cover(W, H, mm, title, sub, first) {
    var P = page(W, H), x = P.x, m = mm * 12;
    x.lineWidth = mm * 1.1; rr(x, m, m, W - 2 * m, H - 2 * m, mm * 8); x.stroke();
    x.lineWidth = mm * 0.9;
    balloon(x, m + mm * 15, m + mm * 17, mm * 8); balloon(x, m + mm * 30, m + mm * 13, mm * 6);
    balloon(x, W - m - mm * 15, m + mm * 17, mm * 8); balloon(x, W - m - mm * 30, m + mm * 13, mm * 6);
    [[W / 2, m + mm * 14, 5], [m + mm * 12, H * 0.5, 4], [W - m - mm * 12, H * 0.5, 4], [m + mm * 12, H * 0.64, 3], [W - m - mm * 12, H * 0.64, 3]].forEach(function (s) { star(x, s[0], s[1], mm * s[2]); });
    /* the event's name in hollow letters: the first thing to color */
    var fs = mm * 20; x.font = '900 ' + fs + 'px ' + FONT; var L = lines(x, title, W - 2 * m - mm * 20);
    while (L.length > 3 || L.some(function (l) { return x.measureText(l).width > W - 2 * m - mm * 16; })) { fs *= 0.9; x.font = '900 ' + fs + 'px ' + FONT; L = lines(x, title, W - 2 * m - mm * 20); }
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = Math.max(mm * 0.6, fs * 0.045);
    var y = m + mm * 44 + fs / 2;
    L.forEach(function (l) { x.fillStyle = '#fff'; x.fillText(l, W / 2, y); x.strokeText(l, W / 2, y); y += fs * 1.15; });
    x.fillStyle = '#000'; x.font = '700 ' + mm * 8 + 'px ' + FONT; x.fillText((window.FS_T || String)('חוברת צביעה'), W / 2, y + mm * 2);
    if (sub) { x.font = '400 ' + mm * 5.5 + 'px ' + FONT; x.fillText(sub, W / 2, y + mm * 12); y += mm * 10; }
    var top = y + mm * 14, bottom = H - m - mm * 30;
    if (first && bottom - top > mm * 40) {
      var f = fit(first, W - 2 * m - mm * 40, bottom - top), fx = Math.round((W - f[0]) / 2), fy = Math.round(top);
      inkInto(x, first, fx, fy, f[0], f[1]); x.lineWidth = mm * 0.8; rr(x, fx - mm * 3, fy - mm * 3, f[0] + mm * 6, f[1] + mm * 6, mm * 5); x.stroke();
    }
    x.font = '700 ' + mm * 7 + 'px ' + FONT; x.textAlign = 'right'; x.fillText((window.FS_T || String)('השם שלי:'), W - m - mm * 14, H - m - mm * 14);
    x.lineWidth = mm * 0.5; x.beginPath(); x.moveTo(W - m - mm * 54, H - m - mm * 11); x.lineTo(m + mm * 14, H - m - mm * 11); x.stroke();
    return P.c;
  }
  function inner(W, H, mm, im, foot, n) {
    var P = page(W, H), x = P.x, m = mm * 10, band = mm * 12;
    x.lineWidth = mm * 0.9; rr(x, m, m, W - 2 * m, H - 2 * m - band, mm * 6); x.stroke();
    if (im) { var pad = mm * 5, f = fit(im, W - 2 * m - 2 * pad, H - 2 * m - band - 2 * pad); inkInto(x, im, Math.round((W - f[0]) / 2), Math.round(m + (H - 2 * m - band - f[1]) / 2), f[0], f[1]); }
    else { x.font = '700 ' + mm * 9 + 'px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'top'; x.fillText((window.FS_T || String)('הציור שלי מהאירוע'), W / 2, m + mm * 8); }
    x.font = '400 ' + mm * 4.2 + 'px ' + FONT; x.textBaseline = 'middle';
    x.textAlign = 'right'; x.fillText(foot || '', W - m - mm * 2, H - m - band / 2 + mm * 1);
    x.textAlign = 'left'; x.fillText(String(n), m + mm * 2, H - m - band / 2 + mm * 1);
    return P.c;
  }
  /* v247: games from the drawing, for the children (owner: "משחקים יפים מהתמונה לילדים, ציור עם קווים מנחים"). Each one is a
     page made on this computer from the AI's coloring page, so it costs no AI and takes a moment. */
  var GAMES = [
    ['trace', 'עוקבים אחרי הקווים', 'מעבירים עיפרון על הקווים המקווקווים, ואחר כך צובעים'],
    ['grid', 'מציירים לפי משבצות', 'מעתיקים כל משבצת למשבצת שלה בטבלה הריקה'],
    ['half', 'משלימים את החצי', 'מציירים את החצי השני של התמונה'],
    ['diff', 'מוצאים 5 הבדלים', 'מקיפים בעיגול כל הבדל בין שתי התמונות'],
    ['puzzle', 'פאזל לגזירה', 'צובעים, גוזרים לאורך הקווים המקווקווים ומרכיבים']
  ];
  FS.COLOR_GAMES = GAMES;
  var LETTERS = 'אבגדהוזחטיכלמ';
  /* the drawing, pure black and white, at a size */
  function inkCanvas(im, w, h) { var c = FS.canvas(w, h); inkInto(c.getContext('2d'), im, 0, 0, w, h); return c; }
  function gameFrame(W, H, mm, g, foot, n) {
    var P = page(W, H), x = P.x, m = mm * 10, band = mm * 12, head = mm * 24;
    x.lineWidth = mm * 0.9; rr(x, m, m, W - 2 * m, H - 2 * m - band, mm * 6); x.stroke();
    x.textAlign = 'center'; x.textBaseline = 'top'; x.font = '800 ' + mm * 8 + 'px ' + FONT; x.fillText(g[1], W / 2, m + mm * 5);
    x.font = '400 ' + mm * 4.6 + 'px ' + FONT; x.fillText(g[2], W / 2, m + mm * 15);
    x.font = '400 ' + mm * 4.2 + 'px ' + FONT; x.textBaseline = 'middle';
    x.textAlign = 'right'; x.fillText(foot || '', W - m - mm * 2, H - m - band / 2 + mm * 1);
    x.textAlign = 'left'; x.fillText(String(n), m + mm * 2, H - m - band / 2 + mm * 1);
    return { c: P.c, x: x, X: m + mm * 6, Y: m + head, AW: W - 2 * m - mm * 12, AH: H - 2 * m - band - head - mm * 6 };
  }
  function place(A, im, bw, bh, ox, oy) { var f = fit(im, bw, bh); return { x: Math.round(ox + (bw - f[0]) / 2), y: Math.round(oy + (bh - f[1]) / 2), w: f[0], h: f[1] }; }
  /* ✏️ the lines as dashes to go over with a pencil: each line thinned to its middle (Zhang-Suen), cut into dashes, drawn grey */
  function thin(M, w, h) {
    var ch = true, del = [], it = 0;
    function n(i, dx, dy) { return M[i + dy * w + dx]; }
    while (ch && it++ < 40) {
      ch = false;
      for (var pass = 0; pass < 2; pass++) {
        del.length = 0;
        for (var y = 1; y < h - 1; y++) for (var x = 1; x < w - 1; x++) {
          var i = y * w + x; if (!M[i]) continue;
          var p2 = n(i, 0, -1), p3 = n(i, 1, -1), p4 = n(i, 1, 0), p5 = n(i, 1, 1), p6 = n(i, 0, 1), p7 = n(i, -1, 1), p8 = n(i, -1, 0), p9 = n(i, -1, -1);
          var B = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9; if (B < 2 || B > 6) continue;
          var A = (!p2 && p3) + (!p3 && p4) + (!p4 && p5) + (!p5 && p6) + (!p6 && p7) + (!p7 && p8) + (!p8 && p9) + (!p9 && p2); if (A !== 1) continue;
          if (pass === 0 ? (p2 * p4 * p6 || p4 * p6 * p8) : (p2 * p4 * p8 || p2 * p6 * p8)) continue;
          del.push(i);
        }
        if (del.length) { ch = true; for (var k = 0; k < del.length; k++) M[del[k]] = 0; }
      }
    }
    return M;
  }
  function gTrace(G, im, mm) {
    var r = place(G, im, G.AW, G.AH, G.X, G.Y), sc = 0.5, w = Math.round(r.w * sc), h = Math.round(r.h * sc);
    var c = inkCanvas(im, w, h), d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data, M = new Uint8Array(w * h);
    for (var i = 0; i < w * h; i++) M[i] = d[i * 4] < 128 ? 1 : 0;
    thin(M, w, h);
    var x = G.x, P = Math.max(6, Math.round(mm * 1.1)), dot = Math.max(2, mm * 0.32);
    x.save(); x.fillStyle = '#8a8a8a';
    for (var y = 0; y < h; y++) for (var xx = 0; xx < w; xx++) {
      if (!M[y * w + xx]) continue;
      var q = (xx + y * 7) % P; if (q > P * 0.5) continue;   /* dashes along the line */
      x.fillRect(r.x + xx / sc - dot / 2, r.y + y / sc - dot / 2, dot, dot);
    }
    x.restore();
  }
  function grid(x, r, cols, rows, mm, labels) {
    x.save(); x.lineWidth = mm * 0.35; x.strokeStyle = '#000';
    for (var i = 0; i <= cols; i++) { var gx = r.x + r.w * i / cols; x.beginPath(); x.moveTo(gx, r.y); x.lineTo(gx, r.y + r.h); x.stroke(); }
    for (var j = 0; j <= rows; j++) { var gy = r.y + r.h * j / rows; x.beginPath(); x.moveTo(r.x, gy); x.lineTo(r.x + r.w, gy); x.stroke(); }
    if (labels) {
      x.font = '700 ' + mm * 3.6 + 'px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'bottom';
      for (i = 0; i < cols; i++) x.fillText(LETTERS[cols - 1 - i], r.x + r.w * (i + 0.5) / cols, r.y - mm * 0.8);
      x.textAlign = 'left'; x.textBaseline = 'middle';
      for (j = 0; j < rows; j++) x.fillText(String(j + 1), r.x + r.w + mm * 1.2, r.y + r.h * (j + 0.5) / rows);
    }
    x.restore();
  }
  /* 🔲 copy square by square */
  function gGrid(G, im, mm) {
    var half = (G.AH - mm * 10) / 2, cols = 6;
    var r1 = place(G, im, G.AW - mm * 10, half, G.X, G.Y + mm * 5), r2 = { x: r1.x, y: Math.round(G.Y + half + mm * 12), w: r1.w, h: r1.h };
    var rows = Math.max(3, Math.round(cols * r1.h / r1.w));
    G.x.drawImage(inkCanvas(im, r1.w, r1.h), r1.x, r1.y); grid(G.x, r1, cols, rows, mm, true); grid(G.x, r2, cols, rows, mm, true);
  }
  /* 🪞 half drawn, half to draw */
  function gHalf(G, im, mm) {
    var r = place(G, im, G.AW, G.AH, G.X, G.Y), c = inkCanvas(im, r.w, r.h), hw = Math.round(r.w / 2), x = G.x;
    x.drawImage(c, hw, 0, r.w - hw, r.h, r.x + hw, r.y, r.w - hw, r.h);   /* the right half shown (Hebrew reads from the right) */
    x.save(); x.strokeStyle = '#bbb'; x.lineWidth = mm * 0.25; x.setLineDash([mm * 0.8, mm * 1.6]);
    var step = mm * 10;
    for (var gx = r.x + hw - step; gx > r.x; gx -= step) { x.beginPath(); x.moveTo(gx, r.y); x.lineTo(gx, r.y + r.h); x.stroke(); }
    for (var gy = r.y + step; gy < r.y + r.h; gy += step) { x.beginPath(); x.moveTo(r.x, gy); x.lineTo(r.x + hw, gy); x.stroke(); }
    x.strokeStyle = '#000'; x.lineWidth = mm * 0.5; x.setLineDash([mm * 2, mm * 1.5]); x.beginPath(); x.moveTo(r.x + hw, r.y - mm * 2); x.lineTo(r.x + hw, r.y + r.h + mm * 2); x.stroke();
    x.setLineDash([]); x.lineWidth = mm * 0.6; x.strokeRect(r.x, r.y, r.w, r.h); x.restore();
  }
  /* 🔍 five differences: three places where lines are taken away, two little shapes added in empty places */
  function gDiff(G, im, mm) {
    var land = im.naturalWidth > im.naturalHeight * 1.1, gap = mm * 8, bw = land ? G.AW : (G.AW - gap) / 2, bh = land ? (G.AH - gap) / 2 : G.AH;
    var r1 = place(G, im, bw, bh, G.X, G.Y), r2 = land ? { x: r1.x, y: Math.round(r1.y + bh + gap), w: r1.w, h: r1.h } : { x: Math.round(r1.x + bw + gap), y: r1.y, w: r1.w, h: r1.h };
    var a = inkCanvas(im, r1.w, r1.h), b = inkCanvas(im, r1.w, r1.h), bx = b.getContext('2d', { willReadFrequently: true });
    /* line density in an 8 x 8 grid: take away from busy cells, add to empty ones, never two neighbours */
    var N = 8, d = bx.getImageData(0, 0, r1.w, r1.h).data, dens = [], cw = r1.w / N, ch = r1.h / N;
    for (var j = 0; j < N; j++) for (var i = 0; i < N; i++) { var s = 0, t = 0; for (var yy = Math.floor(j * ch); yy < (j + 1) * ch; yy += 3) for (var xx = Math.floor(i * cw); xx < (i + 1) * cw; xx += 3) { t++; if (d[(yy * r1.w + xx) * 4] < 128) s++; } dens.push({ i: i, j: j, v: s / t }); }
    var used = [], near = function (c) { return used.some(function (u) { return Math.abs(u.i - c.i) <= 1 && Math.abs(u.j - c.j) <= 1; }); };
    var inner = dens.filter(function (c) { return c.i > 0 && c.j > 0 && c.i < N - 1 && c.j < N - 1; });
    inner.slice().sort(function (p, q) { return q.v - p.v; }).forEach(function (c) { if (used.length < 3 && !near(c)) used.push(c); });
    var rad = Math.min(cw, ch) * 0.42, spots = [];
    used.forEach(function (c) { var cx0 = (c.i + 0.5) * cw, cy0 = (c.j + 0.5) * ch; bx.fillStyle = '#fff'; bx.beginPath(); bx.arc(cx0, cy0, rad, 0, Math.PI * 2); bx.fill(); spots.push([cx0, cy0]); });
    var adds = 0; inner.slice().sort(function (p, q) { return p.v - q.v; }).forEach(function (c) {
      if (adds >= 2 || near(c)) return; used.push(c); adds++;
      var cx0 = (c.i + 0.5) * cw, cy0 = (c.j + 0.5) * ch; bx.strokeStyle = '#000'; bx.lineWidth = Math.max(3, mm * 0.6); bx.lineJoin = 'round';
      if (adds === 1) star(bx, cx0, cy0, rad * 0.8); else { bx.beginPath(); bx.arc(cx0, cy0, rad * 0.6, 0, Math.PI * 2); bx.fillStyle = '#fff'; bx.fill(); bx.stroke(); bx.beginPath(); bx.moveTo(cx0, cy0 + rad * 0.6); bx.lineTo(cx0, cy0 + rad * 1.6); bx.stroke(); }
      spots.push([cx0, cy0]);
    });
    var x = G.x; x.drawImage(a, r1.x, r1.y); x.drawImage(b, r2.x, r2.y); x.lineWidth = mm * 0.6; x.strokeRect(r1.x, r1.y, r1.w, r1.h); x.strokeRect(r2.x, r2.y, r2.w, r2.h);
    return spots;
  }
  /* 🧩 a jigsaw to color and cut out */
  function edge(x, x0, y0, x1, y1, s) {
    var dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, nx = -uy * s, ny = ux * s, P = function (t, k) { return [x0 + dx * t + nx * L * k, y0 + dy * t + ny * L * k]; };
    var a = P(0.36, 0), b = P(0.64, 0), c1 = P(0.30, 0.22), c2 = P(0.70, 0.22), t1 = P(0.40, 0.30), t2 = P(0.60, 0.30);
    x.lineTo(a[0], a[1]); x.bezierCurveTo(c1[0], c1[1], t1[0], t1[1], P(0.5, 0.30)[0], P(0.5, 0.30)[1]); x.bezierCurveTo(t2[0], t2[1], c2[0], c2[1], b[0], b[1]); x.lineTo(x1, y1);
  }
  function gPuzzle(G, im, mm) {
    var r = place(G, im, G.AW, G.AH, G.X, G.Y), x = G.x, cols = r.w > r.h ? 4 : 3, rows = r.w > r.h ? 3 : 4, seed = 7;
    var flip = function () { seed = (seed * 9301 + 49297) % 233280; return seed / 233280 > 0.5 ? 1 : -1; };
    x.drawImage(inkCanvas(im, r.w, r.h), r.x, r.y);
    var paths = [];
    for (var i = 1; i < cols; i++) { var gx = r.x + r.w * i / cols, pth = new Path2D(); pth.moveTo(gx, r.y); for (var j = 0; j < rows; j++) edge(pth, gx, r.y + r.h * j / rows, gx, r.y + r.h * (j + 1) / rows, flip()); paths.push(pth); }
    for (j = 1; j < rows; j++) { var gy = r.y + r.h * j / rows, ph = new Path2D(); ph.moveTo(r.x, gy); for (i = 0; i < cols; i++) edge(ph, r.x + r.w * i / cols, gy, r.x + r.w * (i + 1) / cols, gy, flip()); paths.push(ph); }
    x.save(); x.lineJoin = 'round'; x.lineCap = 'round';
    x.strokeStyle = '#fff'; x.lineWidth = mm * 2.4; paths.forEach(function (q) { x.stroke(q); });
    x.strokeStyle = '#000'; x.lineWidth = mm * 0.8; x.setLineDash([mm * 2.2, mm * 1.4]); paths.forEach(function (q) { x.stroke(q); });
    x.setLineDash([]); x.lineWidth = mm * 0.7; x.strokeRect(r.x, r.y, r.w, r.h); x.restore();
  }
  var DRAW = { trace: gTrace, grid: gGrid, half: gHalf, diff: gDiff, puzzle: gPuzzle };
  function gamePage(W, H, mm, key, im, foot, n) { var g = GAMES.filter(function (q) { return q[0] === key; })[0], G = gameFrame(W, H, mm, g, foot, n); DRAW[key](G, im, mm); return G.c; }
  FS._gamePage = gamePage;
  function jpeg(c) { return new Promise(function (ok) { c.toBlob(function (b) { b.arrayBuffer().then(function (ab) { ok({ jpeg: new Uint8Array(ab), w: c.width, h: c.height }); }); }, 'image/jpeg', 0.92); }); }
  function save(blob, name) { var a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); }
  var SIZES = { a4: [210, 297, 'A4'], a5: [148, 210, 'A5'] };
  FS.makeColoringBook = function (list, o) {
    o = o || {}; var S = SIZES[o.size] || SIZES.a4, dpi = 300, mm = dpi / 25.4, W = Math.round(S[0] * mm), H = Math.round(S[1] * mm);
    var ims = list.map(function (p) { return FS.img(p.src); }).filter(function (im) { return im && im.naturalWidth; }), foot = o.title || '';
    var cvs = [cover(W, H, mm, o.title || 'חוברת הצביעה שלי', o.sub || '', ims[0])];
    /* each drawing: its coloring page, then one game in turn (or every game chosen, with "all") */
    var games = (o.games || []).filter(function (k) { return DRAW[k]; });
    ims.forEach(function (im, i) {
      cvs.push(inner(W, H, mm, im, foot, cvs.length + 1));
      (o.allGames ? games : games.length ? [games[i % games.length]] : []).forEach(function (k) { cvs.push(gamePage(W, H, mm, k, im, foot, cvs.length + 1)); });
    });
    if (o.free !== false) cvs.push(inner(W, H, mm, null, foot, cvs.length + 1));
    return cvs.reduce(function (ch, c) { return ch.then(function (acc) { return jpeg(c).then(function (j) { j.mm = [S[0], S[1]]; acc.push(j); return acc; }); }); }, Promise.resolve([]))
      .then(function (pages) { return { blob: FS.pdf(pages), pages: pages.length }; });
  };
  FS.coloringBook = function (list) {
    list = (list || []).filter(Boolean); if (!list.length) return FS.toast('מסמנים את התמונות לחוברת קודם');
    var ink = list.filter(FS.isInk), rest = list.filter(function (p) { return !FS.isInk(p); });
    var last = {}; try { last = JSON.parse(localStorage.getItem('fs-cbook') || '{}') || {}; } catch (e) { /* none */ }
    var body = FS.dialog('📖 חוברת צביעה', '<p class="hint">מתנה לילדים: התמונות מהאירוע כדפי צביעה ומשחקים, בחוברת PDF מוכנה להדפסה. כריכה עם שם האירוע באותיות לצביעה ושורה לשם הילד, דף צביעה לכל תמונה, משחקים מהתמונות, ודף ציור חופשי בסוף.</p>' +
      '<p><b>' + ink.length + '</b> מתוך ' + list.length + ' התמונות שבחרת הן כבר דפי צביעה.</p>' +
      (rest.length ? '<p class="hint">' + rest.length + ' עוד לא דפי צביעה. ה־AI הופך אותן (כמה תמונות במקביל), ואז החוברת נפתחת שוב.</p><div style="display:flex;gap:6px 14px;flex-wrap:wrap;margin:6px 0"><label><input type="radio" name="cb-style" value="simple"' + (FS.colorStyle() === 'simple' ? ' checked' : '') + '> 🖍️ חוברת צביעה פשוטה (מומלץ לילדים)</label><label><input type="radio" name="cb-style" value="detail"' + (FS.colorStyle() === 'detail' ? ' checked' : '') + '> ✏️ מפורט ודומה יותר לאנשים</label></div><div class="row2"><button class="btn primary" id="cb-ai">🖍️ להפוך ' + rest.length + ' לדפי צביעה (AI)</button></div>' : '') +
      '<label style="display:block;margin:10px 0 4px">שם האירוע על הכריכה</label><input id="cb-title" style="width:100%" placeholder="למשל: החתונה של מיכל ואסף" value="' + FS.esc(last.title || '') + '">' +
      '<label style="display:block;margin:10px 0 4px">שורה קטנה מתחת (תאריך, מקום)</label><input id="cb-sub" style="width:100%" placeholder="למשל: 12.3.2027 · אולמי הגן" value="' + FS.esc(last.sub || '') + '">' +
      '<div style="margin:10px 0;display:flex;gap:14px;flex-wrap:wrap"><label><input type="radio" name="cb-size" value="a4"' + (last.size !== 'a5' ? ' checked' : '') + '> A4</label><label><input type="radio" name="cb-size" value="a5"' + (last.size === 'a5' ? ' checked' : '') + '> A5 (חצי דף)</label>' +
      '<label><input type="checkbox" id="cb-free"' + (last.free === false ? '' : ' checked') + '> ✏️ דף ציור חופשי בסוף</label></div>' +
      '<p style="margin:12px 0 4px"><b>🎲 משחקים מהתמונות</b> <small>(אחרי כל דף צביעה, משחק אחד בתורו)</small></p><div style="display:flex;gap:6px 14px;flex-wrap:wrap">' +
      GAMES.map(function (g) { return '<label><input type="checkbox" data-cbg="' + g[0] + '"' + (!last.games || last.games.indexOf(g[0]) >= 0 ? ' checked' : '') + '> ' + g[1] + '</label>'; }).join('') +
      '</div><label style="display:block;margin:6px 0 10px"><input type="checkbox" id="cb-all"' + (last.allGames ? ' checked' : '') + '> כל המשחקים לכל תמונה (חוברת עבה יותר)</label>' +
      '<div class="row2"><button class="btn primary" id="cb-go"' + (ink.length ? '' : ' disabled') + '>📖 יצירת החוברת</button></div>');
    var ai = body.querySelector('#cb-ai');
    if (ai) ai.addEventListener('click', function () { var st = body.querySelector('[name=cb-style]:checked'); if (st) FS.colorStyle(st.value); FS.closeDialog(); Promise.resolve(FS.runAI(FS.COLOR_PROMPT, FS.COLOR_LABEL, rest)).then(function () { FS.emit('doc'); if (FS.refreshStrip) FS.refreshStrip(); FS.coloringBook(list); }); });
    body.querySelector('#cb-go').addEventListener('click', function () {
      var o = { title: body.querySelector('#cb-title').value.trim(), sub: body.querySelector('#cb-sub').value.trim(), size: (body.querySelector('[name=cb-size]:checked') || {}).value || 'a4', free: body.querySelector('#cb-free').checked, allGames: body.querySelector('#cb-all').checked,
        games: Array.prototype.filter.call(body.querySelectorAll('[data-cbg]'), function (c) { return c.checked; }).map(function (c) { return c.dataset.cbg; }) };
      try { localStorage.setItem('fs-cbook', JSON.stringify(o)); } catch (e) { /* full */ }
      FS.closeDialog(); FS.busy('📖 מכין את החוברת…');
      setTimeout(function () {
        FS.makeColoringBook(ink, o).then(function (r) {
          FS.busy(); save(r.blob, (o.title || 'חוברת צביעה').replace(/[\\/:*?"<>|]+/g, ' ').trim() + '.pdf');
          FS.toast('📖 החוברת מוכנה: ' + r.pages + ' עמודים, ' + (SIZES[o.size] || SIZES.a4)[2] + '. מדפיסים בשחור־לבן, "גודל בפועל".', 8000);
        }, function (e) { FS.busy(); FS.toast('⚠️ החוברת לא נוצרה: ' + (e && e.message || e), 8000); });
      }, 60);
    });
  };
})();
