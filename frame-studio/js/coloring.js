/* 📖 Coloring pages and a coloring book from the event's photos (v245).
   "🖍️ להפוך לדף צביעה" asks the AI (the engines the studio already uses) to redraw the photo as a children's coloring
   page of the same people. "📖 חוברת PDF" puts the coloring pages of the chosen photos into one PDF to print: a cover with
   the event's name in hollow letters to color and a line for the child's name, one page per drawing (cleaned to pure black on
   white, so the printer gives no grey), and a last page to draw freely. A gift for the guests' children. */
(function () {
  var FS = window.FS; if (!FS) return;
  FS.COLOR_PROMPT = 'Turn this photo into a page from a children\'s coloring book: a clean black line drawing of these same people in the same pose, ' +
    'with the same faces, hair, glasses and clothes and the same number of people, so their family recognizes them, drawn in a friendly, simple cartoon line style. ' +
    'Bold smooth black outlines of even thickness on a pure white background, every shape closed so it can be colored in, large open areas, ' +
    'and a simple background of the same place with only a few big shapes. Absent: no color, no grey, no shading, no hatching, no gradients, ' +
    'no solid black areas, no photo parts, no text, no letters, no frame, no border. The same aspect ratio; nobody added or removed.';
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
    x.fillStyle = '#000'; x.font = '700 ' + mm * 8 + 'px ' + FONT; x.fillText('חוברת צביעה', W / 2, y + mm * 2);
    if (sub) { x.font = '400 ' + mm * 5.5 + 'px ' + FONT; x.fillText(sub, W / 2, y + mm * 12); y += mm * 10; }
    var top = y + mm * 14, bottom = H - m - mm * 30;
    if (first && bottom - top > mm * 40) {
      var f = fit(first, W - 2 * m - mm * 40, bottom - top), fx = Math.round((W - f[0]) / 2), fy = Math.round(top);
      inkInto(x, first, fx, fy, f[0], f[1]); x.lineWidth = mm * 0.8; rr(x, fx - mm * 3, fy - mm * 3, f[0] + mm * 6, f[1] + mm * 6, mm * 5); x.stroke();
    }
    x.font = '700 ' + mm * 7 + 'px ' + FONT; x.textAlign = 'right'; x.fillText('השם שלי:', W - m - mm * 14, H - m - mm * 14);
    x.lineWidth = mm * 0.5; x.beginPath(); x.moveTo(W - m - mm * 54, H - m - mm * 11); x.lineTo(m + mm * 14, H - m - mm * 11); x.stroke();
    return P.c;
  }
  function inner(W, H, mm, im, foot, n) {
    var P = page(W, H), x = P.x, m = mm * 10, band = mm * 12;
    x.lineWidth = mm * 0.9; rr(x, m, m, W - 2 * m, H - 2 * m - band, mm * 6); x.stroke();
    if (im) { var pad = mm * 5, f = fit(im, W - 2 * m - 2 * pad, H - 2 * m - band - 2 * pad); inkInto(x, im, Math.round((W - f[0]) / 2), Math.round(m + (H - 2 * m - band - f[1]) / 2), f[0], f[1]); }
    else { x.font = '700 ' + mm * 9 + 'px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'top'; x.fillText('הציור שלי מהאירוע', W / 2, m + mm * 8); }
    x.font = '400 ' + mm * 4.2 + 'px ' + FONT; x.textBaseline = 'middle';
    x.textAlign = 'right'; x.fillText(foot || '', W - m - mm * 2, H - m - band / 2 + mm * 1);
    x.textAlign = 'left'; x.fillText(String(n), m + mm * 2, H - m - band / 2 + mm * 1);
    return P.c;
  }
  function jpeg(c) { return new Promise(function (ok) { c.toBlob(function (b) { b.arrayBuffer().then(function (ab) { ok({ jpeg: new Uint8Array(ab), w: c.width, h: c.height }); }); }, 'image/jpeg', 0.92); }); }
  function save(blob, name) { var a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); }
  var SIZES = { a4: [210, 297, 'A4'], a5: [148, 210, 'A5'] };
  FS.makeColoringBook = function (list, o) {
    o = o || {}; var S = SIZES[o.size] || SIZES.a4, dpi = 300, mm = dpi / 25.4, W = Math.round(S[0] * mm), H = Math.round(S[1] * mm);
    var ims = list.map(function (p) { return FS.img(p.src); }).filter(function (im) { return im && im.naturalWidth; }), foot = o.title || '';
    var cvs = [cover(W, H, mm, o.title || 'חוברת הצביעה שלי', o.sub || '', ims[0])];
    ims.forEach(function (im, i) { cvs.push(inner(W, H, mm, im, foot, i + 2)); });
    if (o.free !== false) cvs.push(inner(W, H, mm, null, foot, ims.length + 2));
    return cvs.reduce(function (ch, c) { return ch.then(function (acc) { return jpeg(c).then(function (j) { j.mm = [S[0], S[1]]; acc.push(j); return acc; }); }); }, Promise.resolve([]))
      .then(function (pages) { return { blob: FS.pdf(pages), pages: pages.length }; });
  };
  FS.coloringBook = function (list) {
    list = (list || []).filter(Boolean); if (!list.length) return FS.toast('מסמנים את התמונות לחוברת קודם');
    var ink = list.filter(FS.isInk), rest = list.filter(function (p) { return !FS.isInk(p); });
    var last = {}; try { last = JSON.parse(localStorage.getItem('fs-cbook') || '{}') || {}; } catch (e) { /* none */ }
    var body = FS.dialog('📖 חוברת צביעה', '<p class="hint">מתנה לילדים: התמונות מהאירוע כדפי צביעה, בחוברת PDF מוכנה להדפסה. כריכה עם שם האירוע באותיות לצביעה ושורה לשם הילד, דף לכל ציור, ודף ציור חופשי בסוף.</p>' +
      '<p><b>' + ink.length + '</b> מתוך ' + list.length + ' התמונות שבחרת הן כבר דפי צביעה.</p>' +
      (rest.length ? '<p class="hint">' + rest.length + ' עוד לא. לוחצים "🖍️ להפוך לדף צביעה" (AI), ואחרי שזה מסתיים פותחים שוב את החוברת.</p><div class="row2"><button class="btn" id="cb-ai">🖍️ להפוך ' + rest.length + ' לדפי צביעה (AI)</button></div>' : '') +
      '<label style="display:block;margin:10px 0 4px">שם האירוע על הכריכה</label><input id="cb-title" style="width:100%" placeholder="למשל: החתונה של מיכל ואסף" value="' + FS.esc(last.title || '') + '">' +
      '<label style="display:block;margin:10px 0 4px">שורה קטנה מתחת (תאריך, מקום)</label><input id="cb-sub" style="width:100%" placeholder="למשל: 12.3.2027 · אולמי הגן" value="' + FS.esc(last.sub || '') + '">' +
      '<div style="margin:10px 0;display:flex;gap:14px;flex-wrap:wrap"><label><input type="radio" name="cb-size" value="a4"' + (last.size !== 'a5' ? ' checked' : '') + '> A4</label><label><input type="radio" name="cb-size" value="a5"' + (last.size === 'a5' ? ' checked' : '') + '> A5 (חצי דף)</label>' +
      '<label><input type="checkbox" id="cb-free"' + (last.free === false ? '' : ' checked') + '> ✏️ דף ציור חופשי בסוף</label></div>' +
      '<div class="row2"><button class="btn primary" id="cb-go"' + (ink.length ? '' : ' disabled') + '>📖 יצירת החוברת (' + (ink.length + 1 + (last.free === false ? 0 : 1)) + ' עמודים)</button></div>');
    var ai = body.querySelector('#cb-ai');
    if (ai) ai.addEventListener('click', function () { FS.closeDialog(); Promise.resolve(FS.runAI(FS.COLOR_PROMPT, FS.COLOR_LABEL, rest)).then(function () { FS.emit('doc'); if (FS.refreshStrip) FS.refreshStrip(); FS.toast('🖍️ מוכן. פותחים שוב "📖 חוברת צביעה" כדי ליצור את החוברת.', 7000); }); });
    body.querySelector('#cb-go').addEventListener('click', function () {
      var o = { title: body.querySelector('#cb-title').value.trim(), sub: body.querySelector('#cb-sub').value.trim(), size: (body.querySelector('[name=cb-size]:checked') || {}).value || 'a4', free: body.querySelector('#cb-free').checked };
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
