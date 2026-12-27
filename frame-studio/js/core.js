/* אופטימוס — the core: state, formats, image loading, the photo pipeline (adjustments, sharpen, vignette, grain,
   background replace), drawing a page, history and the browser store. Everything else hangs off window.FS. */
(function () {
  'use strict';
  var FS = window.FS = window.FS || {};

  /* ---------- small helpers ---------- */
  var $ = FS.$ = function (s, r) { return (r || document).querySelector(s); };
  FS.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var clamp = FS.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  FS.uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };
  FS.canvas = function (w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  FS.toast = function (msg, ms) {
    var t = $('#toast'); if (!t) return;
    /* v250: a message while a window is open is shown inside that window: an open dialog (showModal) covers the whole page, so
       the message stayed hidden behind it ("לא נותן לי לפתוח אירוע": the reason was never seen) */
    var dl = document.querySelector('dialog[open]'), home = dl || document.body; if (t.parentNode !== home) home.appendChild(t);
    t.textContent = msg; t.hidden = false; t.classList.add('on');
    clearTimeout(FS._toastT); FS._toastT = setTimeout(function () { t.classList.remove('on'); }, ms || 2600);
  };
  FS.emit = function (name, detail) { document.dispatchEvent(new CustomEvent('fs:' + name, { detail: detail })); };
  FS.on = function (name, fn) { document.addEventListener('fs:' + name, function (e) { fn(e.detail); }); };

  /* ---------- page formats (pixels at 300dpi, paper in mm) ---------- */
  FS.FORMATS = [
    { id: '10x15', name: '10×15 לאורך', w: 1200, h: 1800, mm: [102, 152] },
    { id: '15x10', name: '15×10 לרוחב', w: 1800, h: 1200, mm: [152, 102] },
    { id: '13x18', name: '13×18', w: 1500, h: 2100, mm: [127, 178] },
    { id: '18x13', name: '18×13 לרוחב', w: 2100, h: 1500, mm: [178, 127] },
    { id: '15x20', name: '15×20', w: 1800, h: 2400, mm: [152, 203] },
    { id: '20x30', name: '20×30', w: 2400, h: 3600, mm: [203, 305] },
    { id: 'A4', name: 'A4', w: 2480, h: 3508, mm: [210, 297] },
    { id: 'A4L', name: 'A4 לרוחב', w: 3508, h: 2480, mm: [297, 210] },
    { id: 'sq', name: 'ריבוע 15×15 / פוסט', w: 1800, h: 1800, mm: [152, 152] },
    { id: 'story', name: 'סטורי 9:16', w: 1080, h: 1920, mm: [90, 160] },
    { id: 'post45', name: 'אינסטגרם 4:5', w: 1080, h: 1350, mm: [120, 150] },
    { id: 'magnet', name: '🧲 מגנט 5×7.5', w: 591, h: 886, mm: [50, 75] },
    { id: 'magnetL', name: '🧲 מגנט 7.5×5 לרוחב', w: 886, h: 591, mm: [75, 50] },
    { id: 'm69', name: '🧲 מגנט 6×9', w: 709, h: 1063, mm: [60, 90] },
    { id: 'm710', name: '🧲 מגנט 7×10', w: 827, h: 1181, mm: [70, 100] },
    { id: 'm66', name: '🧲 מגנט ריבוע 6×6', w: 709, h: 709, mm: [60, 60] },
    { id: 'orig', name: 'יחס מקורי של התמונה', w: 0, h: 0, mm: null }
  ];
  FS.fmt = function (id) { for (var i = 0; i < FS.FORMATS.length; i++) if (FS.FORMATS[i].id === id) return FS.FORMATS[i]; return null; };

  /* ---------- state ---------- */
  FS.state = { photos: [], cur: -1, sel: null, zoom: 0, showOriginal: false };
  FS.ADJ0 = { exposure: 0, brightness: 0, contrast: 0, highlights: 0, shadows: 0, whites: 0, blacks: 0, temp: 0, tint: 0,
    vibrance: 0, saturation: 0, hue: 0, cr: 0, cg: 0, cb: 0, dehaze: 0, texture: 0, clarity: 0, sharpen: 0, vignette: 0, grain: 0, fade: 0, mono: 0, tone: 'none',
    hsl: null, grade: null, curve: null };   /* the last three are objects, set only while they do something */
  /* the colour mixer's eight bands: id, Hebrew name, swatch, centre hue in degrees */
  FS.HSL_BANDS = [['red', 'אדום', '#e5483e', 0], ['orange', 'כתום', '#ef8a2e', 30], ['yellow', 'צהוב', '#e6cf3c', 60], ['green', 'ירוק', '#4fb64c', 120],
    ['aqua', 'טורקיז', '#3cc3c4', 180], ['blue', 'כחול', '#3d6fe0', 235], ['purple', 'סגול', '#8b52d8', 275], ['magenta', 'מג׳נטה', '#d84aa6', 320]];
  /* nothing to do: every number zero, no tone, no mixer / grading / curve */
  FS.adjPlain = function (a) { if (!a) return true; if (a.tone && a.tone !== 'none') return false; for (var k in FS.ADJ0) if (k !== 'tone' && a[k]) return false; return true; };
  FS.newDoc = function (img, fmtId) {
    var f = FS.fmt(fmtId || 'orig') || FS.fmt('orig');
    var d = { fmt: f.id, w: f.w, h: f.h, bg: '#ffffff', frame: null, layers: [],
      photo: { x: 0, y: 0, s: 1, r: 0, fh: false, fv: false, adj: Object.assign({}, FS.ADJ0), bg: { mode: 'none', color: '#ffffff', src: '' } } };
    FS.applyFormat(d, f.id, img);
    return d;
  };
  FS.applyFormat = function (d, id, img, w, h) {
    var f = FS.fmt(id);
    d.fmt = id; delete d.mm;
    if (id === 'custom') { d.w = Math.round(w); d.h = Math.round(h); }
    else if (id === 'cm') { d.mm = [w, h]; d.w = Math.round(w / 25.4 * 300); d.h = Math.round(h / 25.4 * 300); }
    else if (id === 'orig' || !f) {
      var iw = img ? img.naturalWidth || img.width : 1500, ih = img ? img.naturalHeight || img.height : 1000;
      var k = Math.min(1, 3600 / Math.max(iw, ih)); d.w = Math.round(iw * k); d.h = Math.round(ih * k);
    } else { d.w = f.w; d.h = f.h; }
    if (img) FS.fitPhoto(d, img);
  };
  /* the page turned to the photo's own direction: a wide photo gets a wide page of the same size, a tall photo a tall one */
  FS.matchOrient = function (d, img) {
    var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    if (iw === ih || d.w === d.h || (iw > ih) === (d.w > d.h)) return;
    var mm = FS.mmOf(d);
    if (d.fmt === 'orig' || d.fmt === 'custom') FS.applyFormat(d, 'custom', img, d.h, d.w);
    else FS.applyFormat(d, 'cm', img, mm[1], mm[0]);
  };
  FS.cur = function () { return FS.state.photos[FS.state.cur] || null; };
  /* multi-select: the marked photos; edits in batch mode reach all of them */
  FS.state.marked = {};
  FS.marked = function () { return FS.state.photos.filter(function (p) { return FS.state.marked[p.id]; }); };
  FS.targets = function () { var m = FS.marked(), c = FS.cur(); if (FS.state.batch !== false && m.length > 1 && c && FS.state.marked[c.id]) return m; return c ? [c] : []; };
  /* the same layer on another page: frame words, magnet words and copied layers share a link */
  FS.linked = function (q, L) { if (!L || !L.link) return null; for (var i = 0; i < q.doc.layers.length; i++) if (q.doc.layers[i].link === L.link) return q.doc.layers[i]; return null; };
  FS.mmOf = function (d) { if (d.mm) return d.mm; var f = FS.fmt(d.fmt); return f && f.mm ? f.mm : [d.w / 300 * 25.4, d.h / 300 * 25.4]; };

  /* the place a photo shows through: the frame's hole, or the whole page */
  FS.hole = function (d) {
    if (d.frame) { var fr = FS.frameOf(d.frame, d); if (fr && fr.hole) return { x: fr.hole.x * d.w, y: fr.hole.y * d.h, w: fr.hole.w * d.w, h: fr.hole.h * d.h }; }
    return { x: 0, y: 0, w: d.w, h: d.h };
  };
  /* does this photo stand the other way from its window (a wide photo in a tall window, or the other way round)? */
  /* the way photos turn (⚙️ in the print window): clockwise (1, the default) or counter-clockwise (-1) */
  FS.turnSign = function () { return FS.prefs.turnDir === -1 ? -1 : 1; };
  /* the paper the way it goes into the printer (⚙️ in the print window): portrait as the size is written (default) or landscape */
  FS.orientPaper = function (paper) {
    if (!paper) return paper; var land = FS.prefs.paperOrient === 'landscape', w = paper[2], h = paper[3];
    return land === (w > h) || w === h ? paper : [paper[0], paper[1], h, w];
  };
  FS.turnNeeded = function (d, img) {
    var h = FS.hole(d), iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    if (!iw || !ih || !h.w || !h.h) return false;
    return (iw / ih > 1.08 && h.h / h.w > 1.08) || (ih / iw > 1.08 && h.w / h.h > 1.08);
  };
  /* the rotation mode (FS.prefs.autoTurn) put on photos already in: on, a photo standing the other way from its window is
     turned and fitted whole; off, a photo turned here goes back upright. Photos that need nothing keep their place and zoom. */
  FS.applyTurn = function (list) {
    var on = FS.prefs.autoTurn !== false, n = 0;
    (list || FS.state.photos).forEach(function (p) {
      var im = FS.img(p.src), d = p.doc; if (!im || !d) return;
      if (on && !d.photo.autoTurn && !d.photo.r && FS.turnNeeded(d, im)) { FS.fitPhoto(d, im, p.fit === 'cover' ? 'contain' : p.fit); n++; }
      else if (on && d.photo.autoTurn && d.photo.r !== FS.turnSign() * 90) { d.photo.r = FS.turnSign() * 90; n++; }   /* the direction changed */
      else if (!on && d.photo.autoTurn) { d.photo.r = 0; delete d.photo.autoTurn; FS.fitPhoto(d, im, p.fit); n++; }
      else return;
      p.cache = {}; p._pt = null; p._gt = null; p._pv = null; if (FS.snap) FS.snap(p);
    });
    return n;
  };
  FS.fitPhoto = function (d, img, mode) {
    var h = FS.hole(d), iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    /* 🔄 a wide photo in a tall window (or the other way round), e.g. a portrait PNG frame that sets the page's shape: the photo
       turns a quarter by itself and goes in whole instead of being cut to the window. Only a photo standing straight (or one turned
       here before) is turned; the owner's own turn is kept. Off with FS.prefs.autoTurn === false. */
    if (FS.prefs.autoTurn !== false && iw && ih && h.w && h.h && (!d.photo.r || d.photo.autoTurn)) {
      var wideP = iw / ih > 1.08, tallP = ih / iw > 1.08, wideH = h.w / h.h > 1.08, tallH = h.h / h.w > 1.08;
      if ((wideP && tallH) || (tallP && wideH)) { d.photo.r = FS.turnSign() * 90; d.photo.autoTurn = true; }
      else if (d.photo.autoTurn) { d.photo.r = 0; delete d.photo.autoTurn; }
    }
    /* v229: a turned photo fills its window too, like every photo: 'contain' left white strips at the sides (owner). The whole
       photo with strips only when asked for ('contain'). */
    var rot = Math.abs(Math.round(d.photo.r / 90)) % 2 === 1;
    if (rot) { var t = iw; iw = ih; ih = t; }
    var s = mode === 'contain' ? Math.min(h.w / iw, h.h / ih) : Math.max(h.w / iw, h.h / ih);
    d.photo.s = s; d.photo.x = h.x + h.w / 2; d.photo.y = h.y + h.h / 2;
  };

  /* 📐 the photo stays inside the page (its window): changes are free, but never past the edge.
     A photo at least as large as the window always covers it (no empty strip at an edge, also when turned a little);
     a smaller one ("כל התמונה") stays whole inside it. On unless the owner turned it off (FS.prefs.keepIn === false). */
  FS.keepIn = function (d, img) {
    if (!d || !img || FS.prefs.keepIn === false) return;
    var h = FS.hole(d), ph = d.photo, iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height; if (!iw || !ih) return;
    var a = (ph.r || 0) * Math.PI / 180, c = Math.abs(Math.cos(a)), sn = Math.abs(Math.sin(a));
    var W = iw * ph.s, H = ih * ph.s;                      /* the photo's size on the page */
    var needW = h.w * c + h.h * sn, needH = h.w * sn + h.h * c; /* the window as the turned photo sees it */
    var coverS = Math.max(needW / iw, needH / ih);
    if (ph.s >= coverS * 0.999) {
      /* cover: every corner of the window inside the turned photo; push the photo's centre where a corner sticks out */
      for (var it = 0; it < 3; it++) {
        var cx = ph.x, cy = ph.y, du = 0, dv = 0, ca = Math.cos(a), sa = Math.sin(a);
        [[h.x, h.y], [h.x + h.w, h.y], [h.x, h.y + h.h], [h.x + h.w, h.y + h.h]].forEach(function (q) {
          var dx = q[0] - cx, dy = q[1] - cy, u = dx * ca + dy * sa, v = -dx * sa + dy * ca;
          var ou = Math.abs(u) - W / 2, ov = Math.abs(v) - H / 2;
          if (ou > 0 && Math.abs(ou) > Math.abs(du)) du = ou * Math.sign(u);
          if (ov > 0 && Math.abs(ov) > Math.abs(dv)) dv = ov * Math.sign(v);
        });
        if (!du && !dv) break;
        ph.x += du * ca - dv * sa; ph.y += du * sa + dv * ca;
      }
    } else {
      /* smaller than the window: the whole photo stays inside it */
      var bx = (W * c + H * sn) / 2, by = (W * sn + H * c) / 2;
      ph.x = bx * 2 >= h.w ? h.x + h.w / 2 : clamp(ph.x, h.x + bx, h.x + h.w - bx);
      ph.y = by * 2 >= h.h ? h.y + h.h / 2 : clamp(ph.y, h.y + by, h.y + h.h - by);
    }
  };
  /* 🔒 a locked photo does not move, grow or turn by hand (fit, rotate 90° and the AI still may) */
  FS.photoLocked = function (p) { return !!(p && p.doc && p.doc.photo && p.doc.photo.lock); };
  FS.lockToast = function () { FS.toast && FS.toast('🔒 התמונה נעולה. "🔓 שחרור" מאפשר להזיז אותה.', 2500); };

  /* ---------- images ---------- */
  var IMGS = FS.IMGS = {};
  FS.loadImg = function (src) {
    if (IMGS[src] && IMGS[src].complete && IMGS[src].naturalWidth) return Promise.resolve(IMGS[src]);
    return new Promise(function (res, rej) {
      var im = new Image();
      if (!/^(data|blob):/.test(src)) im.crossOrigin = 'anonymous';
      im.onload = function () { IMGS[src] = im; res(im); };
      im.onerror = function () { rej(new Error('img')); };
      im.src = src;
    });
  };
  FS.img = function (src) { return IMGS[src] || null; };
  /* a small copy of a photo, made once, for thumbnails and tiles */
  FS.smallOf = function (p, max) {
    var im = FS.img(p.src); if (!im) return null;
    if (p._small && p._small.src === p.src && p._small.max >= max) return p._small.c;
    var k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)); if (k === 1) return im;
    var c = FS.canvas(Math.round(im.naturalWidth * k), Math.round(im.naturalHeight * k)), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height);
    p._small = { src: p.src, max: max, c: c }; return c;
  };
  /* a blob: URL becomes a data URL when it has to leave the page (project files, my designs) */
  /* a canvas to a data URL without blocking the page: toBlob encodes off the main thread (toDataURL freezes it for
     seconds on a big frame). type falls back to PNG when the browser can't write it. */
  FS.canvasURL = function (c, type, q) {
    return new Promise(function (ok) { c.toBlob(function (b) { ok(b); }, type || 'image/png', q); }).then(function (b) {
      if (!b || (type && b.type !== type)) return type && type !== 'image/png' ? FS.canvasURL(c, 'image/png') : c.toDataURL('image/png');
      return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = no; r.readAsDataURL(b); });
    });
  };
  FS.toDataURL = function (src) {
    if (!/^blob:/.test(src)) return Promise.resolve(src);
    return fetch(src).then(function (r) { return r.blob(); }).then(FS.fileToDataURL);
  };
  FS.fileToDataURL = function (file) {
    return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = rej; r.readAsDataURL(file); });
  };
  /* photos are kept as blob URLs (not data URLs), so hundreds of them fit in memory. A big photo is brought down once, on
     arrival, to 2400px on its long side (300dpi on a 15x20 magnet, the biggest) and re-encoded as JPEG: the editor, the AI and the
     print stay fast and light, and the result still prints sharp. */
  FS.PHOTO_MAX = 2400;
  /* The file is read into memory first. A file that can't be read (a cloud copy that isn't on the computer, a removed
     card) fails at once with a clear reason instead of hanging the image decoder, and an iPhone HEIC photo is recognised by
     its header. Each failure carries a Hebrew reason (err.why) that addFiles shows. */
  var SAFARI = /^((?!chrome|chromium|android|edg).)*safari/i.test(navigator.userAgent);
  function why(e, m) { e = e instanceof Error ? e : new Error(String(e)); e.why = m; return e; }
  function readFile(file) {
    if (file.arrayBuffer) return file.arrayBuffer();
    return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = function () { no(r.error); }; r.readAsArrayBuffer(file); });
  }
  /* RAW photos (CR2, CR3, NEF, ARW, DNG, RAF, ORF, RW2, PEF, SRW…): a browser can't develop RAW, but nearly every camera
     stores a full-size JPEG of the same shot inside the file. The biggest JPEG in the file is taken, and the camera's
     orientation (TIFF tag 0x0112) is applied, since the preview inside usually doesn't carry it. */
  FS.RAW_EXT = /\.(cr2|cr3|crw|nef|nrw|arw|srf|sr2|dng|raf|orf|rw2|raw|pef|srw|x3f|3fr|erf|kdc|mrw|mos|iiq|rwl)$/i;
  function rawOrientation(u8) {
    try {
      var le = u8[0] === 0x49 && u8[1] === 0x49, be = u8[0] === 0x4d && u8[1] === 0x4d; if (!le && !be) return 1;
      var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), off = dv.getUint32(4, le), n = dv.getUint16(off, le);
      for (var i = 0; i < n; i++) { var e = off + 2 + i * 12; if (dv.getUint16(e, le) === 0x0112) return dv.getUint16(e + 8, le) || 1; }
    } catch (x) { /* not TIFF-based (RAF, CR3) */ }
    return 1;
  }
  function rawPreview(buf) {
    var u8 = new Uint8Array(buf), best = null, i = 0, n = u8.length;
    while (i < n - 3) {
      if (u8[i] === 0xFF && u8[i + 1] === 0xD8 && u8[i + 2] === 0xFF) {
        /* walk the JPEG's segments to its start-of-scan, then look for its end marker */
        var j = i + 2, ok = false;
        while (j < n - 4 && u8[j] === 0xFF) { var mk = u8[j + 1], len = (u8[j + 2] << 8) | u8[j + 3]; if (mk === 0xDA) { ok = true; j += 2 + len; break; } if (len < 2) break; j += 2 + len; }
        if (ok) {
          var k = j; while (k < n - 1 && !(u8[k] === 0xFF && u8[k + 1] === 0xD9)) k++;
          if (k < n - 1) { var size = k + 2 - i; if (!best || size > best.size) best = { start: i, size: size }; i = k + 2; continue; }
        }
      }
      i++;
    }
    if (!best || best.size < 20000) return null;
    return { blob: new Blob([u8.subarray(best.start, best.start + best.size)], { type: 'image/jpeg' }), orient: rawOrientation(u8) };
  }
  /* a canvas turned by an EXIF orientation value (3 = 180°, 6 = 90° clockwise, 8 = 90° counter-clockwise) */
  function orientCanvas(im, o) {
    var w = im.naturalWidth, h = im.naturalHeight, side = o === 6 || o === 8, c = FS.canvas(side ? h : w, side ? w : h), x = c.getContext('2d');
    if (o === 3) { x.translate(w, h); x.rotate(Math.PI); } else if (o === 6) { x.translate(h, 0); x.rotate(Math.PI / 2); } else if (o === 8) { x.translate(0, w); x.rotate(-Math.PI / 2); }
    x.drawImage(im, 0, 0); return c;
  }
  /* developing a RAW file: LibRaw 0.21 compiled to WebAssembly (libraw-wasm 1.6.0, ISC), loaded on first use, run in its own
     worker. Half size (a 24MP camera gives ~3000px, more than a magnet needs) with the camera's white balance; JPEG out. */
  var rawLib = null;
  FS.decodeRaw = function (buf) {
    if (!rawLib) rawLib = import(new URL('vendor/libraw/index.js', location.href).href).then(function (m) { return m.default; });
    rawLib.catch(function () { rawLib = null; });
    return rawLib.then(function (LibRaw) {
      var lr = new LibRaw();
      var done = function (x) { try { lr.dispose(); } catch (e) { /* gone */ } return x; };
      return lr.open(new Uint8Array(buf), { halfSize: FS.prefs.rawMode !== 'full', useCameraWb: true, outputBps: 8, userQual: 3 })
        .then(function () { return lr.imageData(); })
        .then(function (im) {
          var w = im.width, h = im.height, src = im.data, n = w * h, rgba = new Uint8ClampedArray(n * 4), ch = im.colors || 3;
          for (var i = 0, j = 0; i < n; i++, j += ch) { rgba[i * 4] = src[j]; rgba[i * 4 + 1] = src[j + 1]; rgba[i * 4 + 2] = src[j + 2]; rgba[i * 4 + 3] = 255; }
          var c = FS.canvas(w, h); c.getContext('2d').putImageData(new ImageData(rgba, w, h), 0, 0);
          return new Promise(function (res, rej) { c.toBlob(function (b) { if (b) res(b); else rej(new Error('jpeg')); }, 'image/jpeg', 0.95); });
        }).then(done, function (e) { done(); throw e; });
    });
  };
  FS.addPhotoFile = function (file) {
    var url, fullOf = null;
    return readFile(file).catch(function (e) { throw why(e, 'הקובץ לא נקרא מהמחשב (אולי הוא בענן, OneDrive או Google Drive, ולא הורד)'); }).then(function (buf) {
      if (!buf || !buf.byteLength) throw why('empty', 'הקובץ ריק');
      var h = new Uint8Array(buf, 0, Math.min(32, buf.byteLength)), tag = String.fromCharCode.apply(null, Array.prototype.slice.call(h, 4, 12));
      var isRaw = FS.RAW_EXT.test(file.name || '') || /^ftypcrx/.test(tag);
      if (!isRaw && /^ftyp(heic|heix|hevc|heim|heis|mif1|msf1)/.test(tag) && !SAFARI) throw why('heic', 'תמונת HEIC של אייפון, שהדפדפן הזה לא פותח. באייפון: הגדרות ← מצלמה ← תבניות ← "התאמה מרבית", או לשמור כ־JPG');
      if (isRaw) {
        /* the camera's own full-size JPEG inside the RAW is the fastest and looks like the camera intended; when there is none
           (or it is small, as in many DNG files), the RAW itself is developed with LibRaw (WebAssembly, in a worker) */
        var rp = rawPreview(buf), raw = buf.slice(0);
        var decode = function () { return FS.decodeRaw(raw).then(function (b) { url = URL.createObjectURL(b); return FS.loadImg(url); }); };
        if (!rp || FS.prefs.rawMode === 'full') return decode().catch(function (e) { throw why(e, 'לא הצלחתי לפענח את קובץ ה־RAW (' + ((e && e.message) || 'שגיאה') + ')'); });
        url = URL.createObjectURL(rp.blob);
        return FS.loadImg(url).then(function (im) {
          if (Math.max(im.naturalWidth, im.naturalHeight) < 1500) { URL.revokeObjectURL(url); delete IMGS[url]; return decode().catch(function () { return FS.loadImg(URL.createObjectURL(rp.blob)); }); }
          if (rp.orient !== 3 && rp.orient !== 6 && rp.orient !== 8) return im;
          var c = orientCanvas(im, rp.orient);
          return new Promise(function (res) { c.toBlob(res, 'image/jpeg', 0.95); }).then(function (b) { URL.revokeObjectURL(url); delete IMGS[url]; url = URL.createObjectURL(b); return FS.loadImg(url); });
        }).catch(function (e) { throw e && e.why ? e : why(e, 'לא הצלחתי לפתוח את קובץ ה־RAW'); });
      }
      url = URL.createObjectURL(new Blob([buf], { type: file.type || 'image/jpeg' }));
      return FS.loadImg(url).catch(function (e) { throw why(e, 'הקובץ פגום או בפורמט שלא נתמך'); });
    }).then(function (im) {
      var max = FS.PHOTO_MAX;
      /* v237: the photo's own full size is kept for saving and printing (the file itself, read again only when needed); the work copy
         stays 2400 px so a whole event edits fast. A RAW file keeps its developed copy only. */
      if (Math.max(im.naturalWidth, im.naturalHeight) > max && file && typeof Blob !== 'undefined' && file instanceof Blob && !FS.RAW_EXT.test(file.name || '') && /jpe?g|png|webp/i.test(file.type || file.name || '')) fullOf = { file: file, w: im.naturalWidth, h: im.naturalHeight };
      if (Math.max(im.naturalWidth, im.naturalHeight) > max || (file.size > 4000000 && !/png|webp/.test(file.type))) {
        var k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = FS.canvas(im.naturalWidth * k, im.naturalHeight * k), cx = c.getContext('2d');
        cx.imageSmoothingQuality = 'high'; cx.drawImage(im, 0, 0, c.width, c.height);
        return new Promise(function (res) { c.toBlob(res, 'image/jpeg', 0.9); }).then(function (b) { if (!b) throw why('blob', 'התמונה גדולה מדי לזיכרון של המחשב'); URL.revokeObjectURL(url); delete IMGS[url]; return FS.loadImg(URL.createObjectURL(b)); });
      }
      return im;
    }).then(function (im) {
      var fmt = FS.prefs.fmt || 'magnet';
      var p = { id: FS.uid(), name: (file.name || 'תמונה').replace(/\.[^.]+$/, ''), src: im.src, doc: null, undo: [], redo: [], cache: {}, copies: 1 };
      if (fullOf) p.full = fullOf;
      var my = /^my:/.test(fmt) && FS.sizeOf ? FS.sizeOf(fmt) : null;   /* one of the owner's saved sizes */
      p.doc = FS.newDoc(im, my ? 'magnet' : fmt);
      /* v237: "המקור" as a page is the photo's own full size (up to 6000 px), not the work copy's 2400 */
      if (p.full && p.doc.fmt === 'orig') { var kf = Math.min(1, 6000 / Math.max(p.full.w, p.full.h)); p.doc.w = Math.round(p.full.w * kf); p.doc.h = Math.round(p.full.h * kf); FS.fitPhoto(p.doc, im); }
      if (my) FS.applyFormat(p.doc, 'cm', im, my.w, my.h);
      if (FS.prefs.keepOrient !== false) FS.matchOrient(p.doc, im);   /* a wide photo stays wide, a tall one stays tall */
      if (file) p.srcName = file.name; if (file && file._dir) p.srcDir = file._dir;
      if (file && window.FSDesktop && FSDesktop.files && FSDesktop.files.pathOf) { var sp = FSDesktop.files.pathOf(file); if (sp) p.srcPath = sp; }   /* the desktop program: the file's real place on the disk */   /* opened from a folder: edited copies go back to it (autosave.js) */
      /* the last frame used on a page of this orientation (a tall one and a wide one are kept apart) goes on by itself */
      var land = p.doc.w > p.doc.h, oref = FS.prefs.autoFrame !== false && (land ? FS.prefs.lastFrameLand : FS.prefs.lastFramePort);
      if (!oref && FS.prefs.autoFrame !== false) { var other = land ? FS.prefs.lastFramePort : FS.prefs.lastFrameLand; if (other && other.kind !== 'png') oref = other; }   /* a drawn frame fits any shape */
      if (!oref && FS.prefs.autoFrame !== false && FS.prefs.lastFrame) oref = FS.prefs.lastFrame;   /* a frame used before there were two (or the only one): the photo turns into it */
      if (oref && FS.setFrame) {
        /* the page size used with that frame (a 10×7.5 magnet stays 10×7.5), its long side the same way as this photo */
        var omm = oref === FS.prefs.lastFrameLand ? FS.prefs.lastFrameLandMm : oref === FS.prefs.lastFramePort ? FS.prefs.lastFramePortMm : null;
        if (omm && omm[0] > 0 && omm[1] > 0) { var lo = Math.max(omm[0], omm[1]), sh = Math.min(omm[0], omm[1]); FS.applyFormat(p.doc, 'cm', im, land ? lo : sh, land ? sh : lo); }
        FS.setFrame(p, JSON.parse(JSON.stringify(oref)), { quiet: true, keepPrefs: true });   /* the photo is fitted into the frame's window */
        if (!p.doc.photo.autoTurn) { FS.fitPhoto(p.doc, im, 'cover'); p.fit = 'cover'; }   /* the whole window filled (a photo turned to fit stays whole) */
        p._autoFramed = true;
      }
      /* ✨ automatic editing: light, contrast and colour set by the photo itself (a touch-up afterwards is always possible) */
      var look = FS.prefs.autoEnhance === false ? 'off' : (FS.prefs.autoLook || 'hdr');
      if (look !== 'off' && FS.applyAutoLook) { try { FS.applyAutoLook(p, look); } catch (e) { /* left as shot */ } }
      else if (FS.prefs.frameForAll && FS.prefs.lastFrame) { p.doc.frame = JSON.parse(JSON.stringify(FS.prefs.lastFrame)); FS.fitPhoto(p.doc, im); }
      p._base = JSON.stringify(p.doc);   /* what it looked like when it came in: an edit is anything after this */
      FS.state.photos.push(p);
      (FS.afterAdd || []).forEach(function (f) { try { f(p); } catch (e) { console.warn(e); } });
      return p;
    });
  };
  FS.prefs = (function () { try { return JSON.parse(localStorage.getItem('frame-studio-prefs') || '{}'); } catch (e) { return {}; } })();
  /* v204: the new default automatic edit is 📸 HDR מקצועי; once, 'natural' (the old default) becomes HDR, and a choice made after that stays */
  /* v229: no turning a photo on its side to fit by default (people lying sideways in the frame, and white strips): the photo fills the
     window, the faces centred. The option stays (מסתובבת לבד) for whoever wants it. */
  if (!FS.prefs.turnV228) { FS.prefs.autoTurn = false; FS.prefs.turnV228 = 1; try { localStorage.setItem('frame-studio-prefs', JSON.stringify(FS.prefs)); } catch (e) { /* storage blocked */ } }
  if (!FS.prefs.lookV204) { if (!FS.prefs.autoLook || FS.prefs.autoLook === 'natural') FS.prefs.autoLook = 'hdr'; FS.prefs.lookV204 = 1; try { localStorage.setItem('frame-studio-prefs', JSON.stringify(FS.prefs)); } catch (e) { /* private mode */ } }
  FS.savePrefs = function () { try { localStorage.setItem('frame-studio-prefs', JSON.stringify(FS.prefs)); } catch (e) { /* private mode */ } };

  /* ---------- the photo pipeline ---------- */
  function hueMatrix(deg) {
    var a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    return [0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928,
      0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.140, 0.072 - c * 0.072 - s * 0.283,
      0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072];
  }
  function toneLUT(a) {
    var cl = curveLUT(a.curve), lut = new Float32Array(1024), gam = Math.pow(2, -a.brightness / 100);
    var con = a.contrast >= 0 ? 1 + a.contrast / 60 : 1 + a.contrast / 110;
    for (var i = 0; i < 1024; i++) {
      var v = i / 1023;
      v = Math.pow(v, gam);
      v += (a.shadows / 100) * 2.5 * v * (1 - v) * (1 - v);
      v += (a.highlights / 100) * 2.5 * v * v * (1 - v);
      v = v * (1 + a.whites / 100 * 0.25);
      v = v + (a.blacks / 100) * 0.12 * (1 - v);
      v = (v - 0.5) * con + 0.5;
      v = (a.fade / 100) * 0.18 + v * (1 - (a.fade / 100) * 0.24);
      v = clamp(v, 0, 1) * 255;
      if (cl) { var ci = v | 0, cf = v - ci; v = ci >= 255 ? cl[255] : cl[ci] + (cl[ci + 1] - cl[ci]) * cf; }
      lut[i] = v;
    }
    return lut;
  }
  /* tone curve: points [[x, y], ...] in 0..255 through a monotone cubic (no overshoot), as a 256 table; null when straight */
  function curveLUT(pts) {
    if (!pts || pts.length < 2) return null;
    var P = pts.slice().sort(function (p, q) { return p[0] - q[0]; }), n = P.length, i, straight = true;
    for (i = 0; i < n; i++) if (Math.abs(P[i][0] - P[i][1]) > 0.5) { straight = false; break; }
    if (straight && P[0][0] <= 0 && P[n - 1][0] >= 255) return null;
    var X = P.map(function (p) { return p[0]; }), Y = P.map(function (p) { return p[1]; }), d = [], m = [];
    for (i = 0; i < n - 1; i++) d[i] = (Y[i + 1] - Y[i]) / Math.max(1e-6, X[i + 1] - X[i]);
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
    for (i = 0; i < n - 1; i++) {
      if (!d[i]) { m[i] = m[i + 1] = 0; continue; }
      var al = m[i] / d[i], be = m[i + 1] / d[i], t = al * al + be * be;
      if (t > 9) { t = 3 / Math.sqrt(t); m[i] = t * al * d[i]; m[i + 1] = t * be * d[i]; }
    }
    var out = new Float32Array(257), j = 0;
    for (var x = 0; x <= 256; x++) {
      var xx = Math.min(x, 255);
      if (xx <= X[0]) { out[x] = clamp(Y[0], 0, 255); continue; }
      if (xx >= X[n - 1]) { out[x] = clamp(Y[n - 1], 0, 255); continue; }
      while (j < n - 2 && xx > X[j + 1]) j++;
      var hh = X[j + 1] - X[j], s = (xx - X[j]) / hh, s2 = s * s, s3 = s2 * s;
      out[x] = clamp((2 * s3 - 3 * s2 + 1) * Y[j] + (s3 - 2 * s2 + s) * hh * m[j] + (-2 * s3 + 3 * s2) * Y[j + 1] + (s3 - s2) * hh * m[j + 1], 0, 255);
    }
    return out;
  }
  FS.curveLUT = curveLUT;
  /* colour mixer: per degree of hue the shift (degrees), saturation and luminance factors, eased between band centres */
  function hslTables(hsl) {
    if (!hsl) return null;
    var B = FS.HSL_BANDS, any = false, vals = B.map(function (b) { var v = hsl[b[0]] || {}; if (v.h || v.s || v.l) any = true; return [(v.h || 0) * 0.3, (v.s || 0) / 100, (v.l || 0) / 100]; });
    if (!any) return null;
    var H = new Float32Array(361), S = new Float32Array(361), L = new Float32Array(361), n = B.length;
    for (var dg = 0; dg <= 360; dg++) {
      var d = dg % 360, j = n - 1;
      for (var k = 0; k < n; k++) if (B[k][3] <= d) j = k;
      var c0 = B[j][3], c1 = j === n - 1 ? B[0][3] + 360 : B[j + 1][3], dd = d < c0 ? d + 360 : d, t = (dd - c0) / (c1 - c0), nx = (j + 1) % n;
      t = t * t * (3 - 2 * t);
      H[dg] = vals[j][0] * (1 - t) + vals[nx][0] * t; S[dg] = vals[j][1] * (1 - t) + vals[nx][1] * t; L[dg] = vals[j][2] * (1 - t) + vals[nx][2] * t;
    }
    return { h: H, s: S, l: L };
  }
  /* one pixel through the colour mixer: its hue picks the band; hue turns with the chroma kept, then saturation and luminance */
  function hslPixel(r, g, b, T, o) {
    var mx = r > g ? (r > b ? r : b) : (g > b ? g : b), mn = r < g ? (r < b ? r : b) : (g < b ? g : b), c = mx - mn, hh, di, cw, q, L0, sec, fr;
    if (c > 0.5) {
      hh = mx === r ? (g - b) / c : mx === g ? (b - r) / c + 2 : (r - g) / c + 4; if (hh < 0) hh += 6;
      di = (hh * 60) | 0; if (di > 360) di = 360; cw = c / 76; if (cw > 1) cw = 1;
      if (T.h[di]) {
        hh += T.h[di] * cw / 60; if (hh < 0) hh += 6; else if (hh >= 6) hh -= 6;
        sec = hh | 0; fr = hh - sec;
        if (sec === 0) { r = mx; g = mn + c * fr; b = mn; } else if (sec === 1) { r = mx - c * fr; g = mx; b = mn; } else if (sec === 2) { r = mn; g = mx; b = mn + c * fr; }
        else if (sec === 3) { r = mn; g = mx - c * fr; b = mx; } else if (sec === 4) { r = mn + c * fr; g = mn; b = mx; } else { r = mx; g = mn; b = mx - c * fr; }
      }
      if (T.s[di]) { L0 = 0.299 * r + 0.587 * g + 0.114 * b; q = 1 + T.s[di] * (T.s[di] > 0 ? cw : 1); r = L0 + (r - L0) * q; g = L0 + (g - L0) * q; b = L0 + (b - L0) * q; }
      if (T.l[di]) { q = T.l[di] * 0.6 * cw; if (q > 0) { r += (255 - r) * q * 0.7; g += (255 - g) * q * 0.7; b += (255 - b) * q * 0.7; } else { r *= 1 + q; g *= 1 + q; b *= 1 + q; } }
    }
    o[0] = r; o[1] = g; o[2] = b;
  }
  /* the mixer's change on a 33 x 33 x 33 grid of colours, kept while the mixer stays the same (quick previews add the nearest) */
  var hslGrid = { key: '', d: null };
  function hslDelta(hsl, T) {
    var key = JSON.stringify(hsl); if (hslGrid.key === key) return hslGrid.d;
    var d = new Float32Array(35937 * 3), o = [0, 0, 0], j = 0, ri, gi, bi, r, g, b;
    for (ri = 0; ri < 33; ri++) for (gi = 0; gi < 33; gi++) for (bi = 0; bi < 33; bi++) {
      r = Math.min(255, ri * 7.96875); g = Math.min(255, gi * 7.96875); b = Math.min(255, bi * 7.96875);
      hslPixel(r, g, b, T, o); d[j++] = o[0] - r; d[j++] = o[1] - g; d[j++] = o[2] - b;
    }
    hslGrid = { key: key, d: d }; return d;
  }
  /* the pure colour of a hue (0..360) minus its own luminance: a tint that does not brighten or darken */
  function hueTint(h) {
    var x = ((h % 360) + 360) % 360 / 60, c = 1 - Math.abs(x % 2 - 1), r, g, b;
    if (x < 1) { r = 1; g = c; b = 0; } else if (x < 2) { r = c; g = 1; b = 0; } else if (x < 3) { r = 0; g = 1; b = c; } else if (x < 4) { r = 0; g = c; b = 1; } else if (x < 5) { r = c; g = 0; b = 1; } else { r = 1; g = 0; b = c; }
    var l = 0.299 * r + 0.587 * g + 0.114 * b; return [r - l, g - l, b - l];
  }
  FS.hueTint = hueTint;
  /* colour grading: shadows / midtones / highlights each {h, s}, bal shifts the split; a 256 x rgb table of additions by luminance */
  function gradeLUT(gr) {
    if (!gr) return null;
    var Z = [['sh', 62], ['mid', 52], ['hi', 54]], T = [], any = false;
    Z.forEach(function (z) { var v = gr[z[0]] || {}, t = hueTint(v.h || 0), k = (v.s || 0) / 100 * z[1]; if (k) any = true; T.push([t[0] * k, t[1] * k, t[2] * k]); });
    if (!any) return null;
    var out = new Float32Array(256 * 3), e = Math.pow(2, -(gr.bal || 0) / 60);
    for (var i = 0; i < 256; i++) {
      var u = Math.pow(i / 255, e), ws = (1 - u) * (1 - u), wh = u * u, wm = 1 - ws - wh;
      for (var c = 0; c < 3; c++) out[i * 3 + c] = T[0][c] * ws + T[1][c] * wm * 1.4 + T[2][c] * wh;
    }
    return out;
  }
  /* box blur of RGBA in place, separable, radius r; three passes look like a gaussian */
  function boxBlur(src, w, h, r) {
    if (r < 1) return src;
    var tmp = new Float32Array(src.length), out = new Uint8ClampedArray(src.length), x, y, c, i, acc, n = r * 2 + 1;
    for (y = 0; y < h; y++) {
      for (c = 0; c < 4; c++) {
        var row = y * w * 4; acc = 0;
        for (x = -r; x <= r; x++) acc += src[row + clamp(x, 0, w - 1) * 4 + c];
        for (x = 0; x < w; x++) {
          tmp[row + x * 4 + c] = acc / n;
          acc += src[row + Math.min(x + r + 1, w - 1) * 4 + c] - src[row + Math.max(x - r, 0) * 4 + c];
        }
      }
    }
    for (x = 0; x < w; x++) {
      for (c = 0; c < 4; c++) {
        acc = 0;
        for (y = -r; y <= r; y++) acc += tmp[clamp(y, 0, h - 1) * w * 4 + x * 4 + c];
        for (y = 0; y < h; y++) {
          i = y * w * 4 + x * 4 + c; out[i] = acc / n;
          acc += tmp[Math.min(y + r + 1, h - 1) * w * 4 + x * 4 + c] - tmp[Math.max(y - r, 0) * w * 4 + x * 4 + c];
        }
      }
    }
    return out;
  }
  /* the same blurs on the graphics engine (v165): the canvas's own gaussian blur, 20–40× faster than the box passes above on a
     camera photo (texture + clarity + sharpen of the automatic look took ~3 s a photo, now ~0.1 s). The sigma matches the box
     passes it replaces (n box passes of radius b: sigma² = n·((2b+1)² − 1)/12). Outside the picture counts as transparent, and
     reading back un-premultiplies, so the edge is an average of the picture's own pixels, as the box blur's clamped edge was.
     Without canvas filters (old browsers) the box passes run as before. */
  var GF = (function () { try { var t = document.createElement('canvas').getContext('2d'); return !!t && typeof t.filter === 'string' && typeof ImageData === 'function'; } catch (e) { return false; } })();
  function gBlur(px, w, h, sigma) {
    if (!GF || FS._noGBlur || !(px instanceof Uint8ClampedArray) || px.length !== w * h * 4 || w < 2 || h < 2) return null;
    try {
      var a = FS.canvas(w, h); a.getContext('2d').putImageData(new ImageData(px, w, h), 0, 0);
      var b = FS.canvas(w, h), bx = b.getContext('2d', { willReadFrequently: true }); bx.filter = 'blur(' + sigma.toFixed(2) + 'px)'; bx.drawImage(a, 0, 0);
      return bx.getImageData(0, 0, w, h).data;
    } catch (e) { return null; }
  }
  function boxSigma(b, passes) { var n = 2 * b + 1; return Math.sqrt(passes * (n * n - 1) / 12); }
  FS.gBlur = gBlur;
  FS.blur = function (data, w, h, r) {
    var b = Math.max(1, Math.round(r / 1.7)), g = gBlur(data, w, h, boxSigma(b, 3)); if (g) return g;
    var o = data; for (var k = 0; k < 3; k++) o = boxBlur(o, w, h, b); return o;
  };

  /* the edited photo (in its own pixels, before moving/turning it on the page) at most `max` px long */
  FS.processed = function (p, max, fast) {
    var d = p.doc, a = d.photo.adj, bg = d.photo.bg, im0 = FS.img(p.src), full = p._fullIm && !p.origSrc && im0 ? p._fullIm : null, im = full || im0;
    if (!im) return null;
    var key = max + '|' + (full ? 'full:' : '') + p.src + '|' + JSON.stringify(a) + '|' + JSON.stringify(bg) + '|' + JSON.stringify(d.photo.blurs || 0) + '|' + JSON.stringify(d.photo.local || 0) + '|' + JSON.stringify(d.photo.skin || 0) + '|' + JSON.stringify(d.photo.style || 0) + '|' + (p.maskV || 0) + '|' + (fast ? 1 : 0);
    if (p.cache.key === key) return p.cache.canvas;
    var k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
    var w = Math.round(im.naturalWidth * k), h = Math.round(im.naturalHeight * k);
    /* an untouched photo is only drawn: reading and writing back every pixel is the slow part, so it is skipped */
    var plain = FS.adjPlain(a) && !(d.photo.blurs && d.photo.blurs.length) && !(d.photo.local && d.photo.local.length) && !(d.photo.skin && d.photo.skin.amt) && !(d.photo.style && d.photo.style.id) && !(bg && bg.mode !== 'none' && p.mask);
    var c = FS.canvas(w, h), x = c.getContext('2d', plain ? undefined : { willReadFrequently: true });
    x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, w, h);
    if (plain) { p.cache = { key: key, canvas: c }; return c; }
    var id = x.getImageData(0, 0, w, h);
    FS.adjustPixels(id.data, w, h, a, fast);
    var kp = full ? w / im0.naturalWidth : k;   /* the places of hand edits are in the work copy's pixels */
    if (d.photo.local && d.photo.local.length) FS.applyLocal(id.data, w, h, d.photo.local, fast);
    (d.photo.blurs || []).forEach(function (b) { FS.pixelate(id.data, w, h, b.x * kp, b.y * kp, b.w * kp, b.h * kp); });
    if (d.photo.skin && d.photo.skin.amt && d.photo.skin.faces) FS.smoothSkin(id.data, w, h, d.photo.skin, kp, fast);
    if (d.photo.style && d.photo.style.id && FS.applyStyle) FS.applyStyle(id.data, w, h, d.photo.style, fast);
    if (bg && bg.mode !== 'none' && p.mask) FS.replaceBackground(id.data, w, h, p, bg, a);
    x.putImageData(id, 0, 0);
    p.cache = { key: key, canvas: c };
    return c;
  };

  /* film split toning: [shadows r, g, b, highlights r, g, b] added by luminance */
  var SPLIT = {
    portra: [-4, 2, 8, 10, 4, -6], fuji: [-6, 4, 6, 4, 2, -4], kodak: [2, 0, -6, 14, 7, -8],
    airy: [-2, 2, 8, 4, 2, -2], moody: [-8, 2, 10, 10, 3, -8], bwwarm: [0, -2, -6, 10, 5, -4]
  };
  FS.adjustPixels = function (px, w, h, a, fast) {
    if (FS.adjPlain(a)) return;
    var lut = toneLUT(a), ex = Math.pow(2, a.exposure / 50);
    /* the optional stages build their tables once per call and cost nothing per pixel when unused */
    var HT = hslTables(a.hsl), HD = HT && fast ? hslDelta(a.hsl, HT) : null, HO = [0, 0, 0], GL = gradeLUT(a.grade), dz = (a.dehaze || 0) / 100 * 0.55;
    var c, di, q, TN = { sepia: 1, cool: 2, gold: 3, teal: 4 }[a.tone] || (SPLIT[a.tone] ? 5 : 0), SPT = SPLIT[a.tone];
    var tr = a.temp * 0.32 + a.tint * 0.1 + (a.cr || 0) * 0.45, tg = -a.tint * 0.3 + (a.cg || 0) * 0.45, tb = -a.temp * 0.32 + a.tint * 0.1 + (a.cb || 0) * 0.45;
    var hm = a.hue ? hueMatrix(a.hue) : null, sat = 1 + a.saturation / 100, vib = a.vibrance / 100, mono = a.mono / 100;
    var n = px.length, i, r, g, b, L, mx, mn, f;
    for (i = 0; i < n; i += 4) {
      r = (px[i] + tr) * ex; g = (px[i + 1] + tg) * ex; b = (px[i + 2] + tb) * ex;
      r = lut[clamp(r * 4.0118 | 0, 0, 1023)]; g = lut[clamp(g * 4.0118 | 0, 0, 1023)]; b = lut[clamp(b * 4.0118 | 0, 0, 1023)];
      if (dz > 0) { /* dehaze: the darkest channel stands in for the haze, which is taken off towards a white airlight */
        mn = r < g ? (r < b ? r : b) : (g < b ? g : b); q = 1 - dz * (mn > 0 ? mn / 255 : 0); f = 255 * (1 - q);
        q = 1 / q; r = (r - f) * q; g = (g - f) * q; b = (b - f) * q;
      } else if (dz < 0) { q = -dz * 0.6; r += (212 - r) * q; g += (214 - g) * q; b += (218 - b) * q; }
      if (hm) { var r2 = r * hm[0] + g * hm[1] + b * hm[2], g2 = r * hm[3] + g * hm[4] + b * hm[5]; b = r * hm[6] + g * hm[7] + b * hm[8]; r = r2; g = g2; }
      if (HT) { /* colour mixer: exact per pixel for the final picture, a cached 33^3 table of changes for the quick preview */
        if (HD) { di = ((r <= 0 ? 0 : r >= 255 ? 32 : (r * 0.12549 + 0.5) | 0) * 1089 + (g <= 0 ? 0 : g >= 255 ? 32 : (g * 0.12549 + 0.5) | 0) * 33 + (b <= 0 ? 0 : b >= 255 ? 32 : (b * 0.12549 + 0.5) | 0)) * 3; r += HD[di]; g += HD[di + 1]; b += HD[di + 2]; }
        else { hslPixel(r, g, b, HT, HO); r = HO[0]; g = HO[1]; b = HO[2]; }
      }
      L = 0.299 * r + 0.587 * g + 0.114 * b;
      f = sat;
      if (vib) { mx = r > g ? (r > b ? r : b) : (g > b ? g : b); mn = r < g ? (r < b ? r : b) : (g < b ? g : b); f *= 1 + vib * (1 - (mx - mn) / 255) * 1.2; }
      if (f !== 1) { r = L + (r - L) * f; g = L + (g - L) * f; b = L + (b - L) * f; }
      if (mono) { r += (L - r) * mono; g += (L - g) * mono; b += (L - b) * mono; }
      if (GL) { di = L < 0 ? 0 : L > 255 ? 765 : (L | 0) * 3; r += GL[di]; g += GL[di + 1]; b += GL[di + 2]; }
      if (!TN) { /* no tone */ }
      else if (TN === 1) { var sr = L * 1.07 + 12, sg = L * 0.95 + 4, sb = L * 0.78; r = (r + sr) / 2; g = (g + sg) / 2; b = (b + sb) / 2; }
      else if (TN === 2) { b += 14; r -= 6; }
      else if (TN === 3) { r += 16; g += 8; b -= 10; }
      else if (TN === 4) { var t = L / 255; r += (t - 0.5) * 30 - 6; b += (0.5 - t) * 34 + 4; }
      else { var sp = SPT, u = L / 255, v1 = 1 - u; r += sp[0] * v1 + sp[3] * u; g += sp[1] * v1 + sp[4] * u; b += sp[2] * v1 + sp[5] * u; }
      px[i] = r; px[i + 1] = g; px[i + 2] = b;
    }
    var big = Math.max(w, h);
    if (!fast && (a.clarity || a.sharpen || a.texture)) {
      if (a.texture) { /* texture: fine detail only (a small radius), the large edges clarity works on are left alone */
        var tr0 = Math.max(1, Math.round(big / 700)), bt = gBlur(px, w, h, boxSigma(tr0, 2)) || boxBlur(boxBlur(px, w, h, tr0), w, h, tr0), ta = a.texture / 100;
        for (i = 0; i < n; i += 4) for (c = 0; c < 3; c++) { q = px[i + c] - bt[i + c]; if (ta > 0) q = q > 28 ? 28 : q < -28 ? -28 : q; px[i + c] += q * ta * (ta > 0 ? 1.3 : 0.95); }
      }
      if (a.clarity) {
        var bl = FS.blur(px, w, h, Math.max(2, big / 90)), ca = a.clarity / 100 * 0.7;
        for (i = 0; i < n; i += 4) { px[i] += (px[i] - bl[i]) * ca; px[i + 1] += (px[i + 1] - bl[i + 1]) * ca; px[i + 2] += (px[i + 2] - bl[i + 2]) * ca; }
      }
      if (a.sharpen) {
        var rs = Math.max(1, Math.round(big / 1500)), bs = gBlur(px, w, h, boxSigma(rs, 1)) || boxBlur(px, w, h, rs), sa = a.sharpen / 100 * 1.6;
        for (i = 0; i < n; i += 4) { px[i] += (px[i] - bs[i]) * sa; px[i + 1] += (px[i + 1] - bs[i + 1]) * sa; px[i + 2] += (px[i + 2] - bs[i + 2]) * sa; }
      }
    }
    if (a.vignette || a.grain) {
      var cx = w / 2, cy = h / 2, rr = Math.sqrt(cx * cx + cy * cy), va = a.vignette / 100, ga = a.grain / 100 * 46, seed = 9;
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
        i = (y * w + x) * 4;
        if (va) {
          var dd = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy)) / rr, s = clamp((dd - 0.35) / 0.65, 0, 1); s = s * s * (3 - 2 * s);
          var m = va > 0 ? 1 - va * 0.85 * s : 1; var add = va < 0 ? -va * 200 * s : 0;
          px[i] = px[i] * m + add; px[i + 1] = px[i + 1] * m + add; px[i + 2] = px[i + 2] * m + add;
        }
        if (ga) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; var nz = ((seed >> 8) / 8388608 - 0.5) * ga; px[i] += nz; px[i + 1] += nz; px[i + 2] += nz; }
      }
    }
  };

  /* skin retouch: an edge-keeping blur inside each face oval (eyes, brows and lips keep their detail) */
  FS.smoothSkin = function (px, w, h, sk, k, fast) {
    var a = sk.amt / 100;
    sk.faces.forEach(function (f) {
      var fx = f.x * k, fy = f.y * k, fw = f.w * k, fh = f.h * k, x0 = Math.max(0, (fx - fw * 0.15) | 0), y0 = Math.max(0, (fy - fh * 0.25) | 0), x1 = Math.min(w, (fx + fw * 1.15) | 0), y1 = Math.min(h, (fy + fh * 1.2) | 0);
      var bw = x1 - x0, bh = y1 - y0; if (bw < 8 || bh < 8) return;
      var sub = new Uint8ClampedArray(bw * bh * 4), x, y, i, j;
      for (y = 0; y < bh; y++) sub.set(px.subarray(((y0 + y) * w + x0) * 4, ((y0 + y) * w + x1) * 4), y * bw * 4);
      var bl = FS.blur(sub, bw, bh, Math.max(2, fw / (fast ? 30 : 22))), cx = fx + fw / 2, cy = fy + fh * 0.45, rx = fw * 0.62, ry = fh * 0.78;
      for (y = 0; y < bh; y++) for (x = 0; x < bw; x++) {
        var ex = (x0 + x - cx) / rx, ey = (y0 + y - cy) / ry, e = ex * ex + ey * ey; if (e > 1) continue;
        var m = a * (e > 0.7 ? (1 - e) / 0.3 : 1); i = ((y0 + y) * w + x0 + x) * 4; j = (y * bw + x) * 4;
        for (var c = 0; c < 3; c++) { var dlt = bl[j + c] - px[i + c], keep = Math.max(0, 1 - Math.abs(dlt) / 26); px[i + c] += dlt * m * keep; }
      }
    });
  };

  /* 🎯 local adjustments (v285): a brush, a radial filter and a graduated filter, each with its own light and colour.
     Places are fractions of the photo (u of its width, v of its height; sizes of its longer side), so they fit every
     copy of it (the quick preview, the full picture, the print). A local's mask is drawn once on a canvas (soft edges
     by the canvas's own gradients and blur) and kept while its shape stays the same; its adjustment then runs through
     the same pipeline as the whole photo, on the box the mask covers only, and is blended in by the mask. */
  FS.LOCAL_KEYS = ['exposure', 'contrast', 'highlights', 'shadows', 'temp', 'tint', 'saturation', 'clarity', 'dehaze'];
  var maskCache = {};
  function localShape(L) { return JSON.stringify([L.type, L.u, L.v, L.rx, L.ry, L.ang, L.f, L.inv, L.u2, L.v2, L.strokes]); }
  FS.localMask = function (L, w, h) {
    var key = w + 'x' + h + '|' + localShape(L), hit = maskCache[key]; if (hit) { hit.t = Date.now(); return hit; }
    var c = FS.canvas(w, h), x = c.getContext('2d', { willReadFrequently: true }), big = Math.max(w, h), f = clamp(L.f == null ? 50 : L.f, 0, 100) / 100;
    if (L.type === 'radial') {
      var rx = Math.max(1, L.rx * big), ry = Math.max(1, L.ry * big);
      x.save(); x.translate(L.u * w, L.v * h); x.rotate((L.ang || 0) * Math.PI / 180); x.scale(rx, ry);
      var g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, '#fff'); g.addColorStop(Math.max(0.01, 1 - f * 0.95), '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, Math.PI * 2); x.fill(); x.restore();
      if (L.inv) { x.globalCompositeOperation = 'xor'; x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'source-over'; }
    } else if (L.type === 'grad') {
      var gl = x.createLinearGradient(L.u * w, L.v * h, L.u2 * w, L.v2 * h); gl.addColorStop(0, '#fff'); gl.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = gl; x.fillRect(0, 0, w, h);
    } else {
      (L.strokes || []).forEach(function (st) {
        var r = Math.max(0.5, st.r * big), sf = clamp(st.f == null ? 50 : st.f, 0, 100) / 100, pts = st.p || [];
        if (!pts.length) return;
        x.save(); x.globalCompositeOperation = st.er ? 'destination-out' : 'source-over';
        if ('filter' in x && sf > 0) x.filter = 'blur(' + (r * sf * 0.5).toFixed(1) + 'px)';
        x.strokeStyle = x.fillStyle = '#fff'; x.lineCap = x.lineJoin = 'round'; x.lineWidth = 2 * r * (1 - sf * 0.45);
        if (pts.length === 1) { x.beginPath(); x.arc(pts[0][0] * w, pts[0][1] * h, x.lineWidth / 2, 0, Math.PI * 2); x.fill(); }
        else { x.beginPath(); x.moveTo(pts[0][0] * w, pts[0][1] * h); for (var i = 1; i < pts.length; i++) x.lineTo(pts[i][0] * w, pts[i][1] * h); x.stroke(); }
        x.restore();
      });
    }
    var px = x.getImageData(0, 0, w, h).data, A = new Uint8Array(w * h), x0 = w, y0 = h, x1 = -1, y1 = -1, j = 0;
    for (var yy = 0; yy < h; yy++) for (var xx = 0; xx < w; xx++, j++) { var al = px[j * 4 + 3]; if (al) { A[j] = al; if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; } }
    /* the canvas is kept for small masks only (the on-screen tint); a print-size mask is not kept at all (made once) */
    var out = { a: A, c: w * h <= 1e6 ? c : null, x0: x0, y0: y0, x1: x1, y1: y1, t: Date.now() };
    if (w * h > 6e6) return out;
    var keys = Object.keys(maskCache); if (keys.length > 16) { keys.sort(function (p, q) { return maskCache[p].t - maskCache[q].t; }); keys.slice(0, keys.length - 12).forEach(function (k) { delete maskCache[k]; }); }
    maskCache[key] = out; return out;
  };
  FS.localPlain = function (L) { var a = L && L.adj; if (!a) return true; for (var i = 0; i < FS.LOCAL_KEYS.length; i++) if (a[FS.LOCAL_KEYS[i]]) return false; return true; };
  FS.applyLocal = function (px, w, h, list, fast) {
    list.forEach(function (L) {
      if (!L || L.off || FS.localPlain(L)) return;
      var M = FS.localMask(L, w, h); if (M.x1 < M.x0) return;
      var bx = M.x0, by = M.y0, bw = M.x1 - M.x0 + 1, bh = M.y1 - M.y0 + 1, sub = new Uint8ClampedArray(bw * bh * 4), y, x, i, j, m;
      for (y = 0; y < bh; y++) sub.set(px.subarray(((by + y) * w + bx) * 4, ((by + y) * w + bx + bw) * 4), y * bw * 4);
      var la = Object.assign({}, FS.ADJ0); FS.LOCAL_KEYS.forEach(function (k) { la[k] = Number(L.adj[k]) || 0; });
      FS.adjustPixels(sub, bw, bh, la, fast);
      for (y = 0; y < bh; y++) for (x = 0; x < bw; x++) {
        m = M.a[(by + y) * w + bx + x]; if (!m) continue; m /= 255; i = ((by + y) * w + bx + x) * 4; j = (y * bw + x) * 4;
        px[i] += (sub[j] - px[i]) * m; px[i + 1] += (sub[j + 1] - px[i + 1]) * m; px[i + 2] += (sub[j + 2] - px[i + 2]) * m;
      }
    });
  };
  /* a point on the page → a place on the photo (fractions of its width and height), the inverse of FS.imgToDoc */
  FS.docToUV = function (d, im, x, y) {
    var m = FS.photoMatrix(d, im), dx = x - m.x, dy = y - m.y, c = Math.cos(m.r), s = Math.sin(m.r);
    var lx = (dx * c + dy * s) / (m.s * m.fh), ly = (-dx * s + dy * c) / (m.s * m.fv);
    return { u: lx / m.iw + 0.5, v: ly / m.ih + 0.5 };
  };

  /* privacy: big soft blocks over a rectangle (oval edge) */
  FS.pixelate = function (px, w, h, bx, by, bw, bh) {
    var cell = Math.max(4, Math.round(bw / 9)), x0 = Math.max(0, bx | 0), y0 = Math.max(0, by | 0), x1 = Math.min(w, (bx + bw) | 0), y1 = Math.min(h, (by + bh) | 0);
    for (var cy = y0; cy < y1; cy += cell) for (var cx = x0; cx < x1; cx += cell) {
      var r = 0, g = 0, b = 0, n = 0, x, y, i;
      for (y = cy; y < Math.min(cy + cell, y1); y++) for (x = cx; x < Math.min(cx + cell, x1); x++) { i = (y * w + x) * 4; r += px[i]; g += px[i + 1]; b += px[i + 2]; n++; }
      r /= n; g /= n; b /= n;
      for (y = cy; y < Math.min(cy + cell, y1); y++) for (x = cx; x < Math.min(cx + cell, x1); x++) {
        var ex = (x - (bx + bw / 2)) / (bw / 2), ey = (y - (by + bh / 2)) / (bh / 2); if (ex * ex + ey * ey > 1) continue;
        i = (y * w + x) * 4; px[i] = r; px[i + 1] = g; px[i + 2] = b;
      }
    }
  };

  /* background replace with the person mask from the AI panel (p.mask is a canvas, white = person) */
  FS.replaceBackground = function (px, w, h, p, bg, a) {
    var mc = FS.canvas(w, h), mx = mc.getContext('2d');
    mx.drawImage(p.mask, 0, 0, w, h);
    var m = mx.getImageData(0, 0, w, h).data, back = null, i, n = px.length, al;
    if (bg.mode === 'blur') back = FS.blur(px, w, h, Math.max(4, Math.max(w, h) / (60 - (bg.amount || 30) * 0.4)));
    else if (bg.mode === 'image' && FS.img(bg.src)) {
      var bc = FS.canvas(w, h), bx = bc.getContext('2d'), bi = FS.img(bg.src);
      var s = Math.max(w / bi.naturalWidth, h / bi.naturalHeight);
      bx.drawImage(bi, (w - bi.naturalWidth * s) / 2, (h - bi.naturalHeight * s) / 2, bi.naturalWidth * s, bi.naturalHeight * s);
      var bd = bx.getImageData(0, 0, w, h); FS.adjustPixels(bd.data, w, h, a, true); back = bd.data;
    }
    var col = hexRgb(bg.color || '#ffffff');
    for (i = 0; i < n; i += 4) {
      al = m[i] / 255;
      if (al >= 0.999) continue;
      if (bg.mode === 'remove') { px[i + 3] = px[i + 3] * al; continue; }
      var br, bgc, bb;
      if (back) { br = back[i]; bgc = back[i + 1]; bb = back[i + 2]; }
      else if (bg.mode === 'bw') { br = bgc = bb = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]; }
      else { br = col[0]; bgc = col[1]; bb = col[2]; }
      px[i] = px[i] * al + br * (1 - al); px[i + 1] = px[i + 1] * al + bgc * (1 - al); px[i + 2] = px[i + 2] * al + bb * (1 - al);
    }
  };
  function hexRgb(h) { h = String(h).replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); var v = parseInt(h, 16) || 0; return [v >> 16 & 255, v >> 8 & 255, v & 255]; }
  FS.hexRgb = hexRgb;


  /* ---------- ✨ the automatic edit of every new photo, the way a working photographer does it ----------
     Measured on the people (the middle of the frame counts four times the edges: a dark hall around a flash-lit couple must
     not pull the exposure up), highlights and faces protected first (no exposure up when the bright part is already near
     white; clipped skin is pulled back), small moves only, white balance corrected halfway (the warmth of the hall stays).
     'natural' (טבעי מקצועי): clean, true colour, a little depth and crispness. 'cinema' (קולנועי): the same base with softer
     highlights, deeper contrast, a touch of fade, teal in the shadows and warm skin, and a light vignette.
     Returns only the adjustments it sets (merged into the photo's own, so every one can still be changed by hand). */
  FS.proAdjust = function (p, look) {
    var im = FS.img(p.src); if (!im) return {};
    var W = im.naturalWidth || im.width, H = im.naturalHeight || im.height, k = Math.min(1, 320 / Math.max(W, H));
    var c = FS.canvas(Math.max(1, W * k), Math.max(1, H * k)), x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(im, 0, 0, c.width, c.height);
    var d = x.getImageData(0, 0, c.width, c.height).data, cw = c.width, ch = c.height, hist = new Float64Array(256), tot = 0, clip = 0, sr = 0, sg = 0, sb = 0, ss = 0;
    var skin = new Float64Array(256), skinN = 0, allClip = 0;   /* skin tones (YCbCr): the people's light, for the HDR look */
    for (var i = 0, px = 0; i < d.length; i += 4, px++) {
      var xx = px % cw, yy = (px / cw) | 0, inner = xx > cw * 0.2 && xx < cw * 0.8 && yy > ch * 0.12 && yy < ch * 0.85, w = inner ? 4 : 1;
      var L = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) | 0; hist[L] += w; tot += w;
      if (L >= 250) allClip++;
      var Cb = 128 - 0.1687 * d[i] - 0.3313 * d[i + 1] + 0.5 * d[i + 2], Cr = 128 + 0.5 * d[i] - 0.4187 * d[i + 1] - 0.0813 * d[i + 2];
      if (L > 35 && L < 252 && Cb >= 77 && Cb <= 127 && Cr >= 135 && Cr <= 172 && d[i] > d[i + 2]) { skin[L] += w; skinN += w; }
      if (inner && L >= 250) clip += w;
      sr += d[i] * w; sg += d[i + 1] * w; sb += d[i + 2] * w;
      var mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]); ss += (mx - mn) / 255 * w;
    }
    function pct(q) { var t = tot * q, acc = 0; for (var v = 0; v < 256; v++) { acc += hist[v]; if (acc >= t) return v; } return 255; }
    var lo = pct(0.01), hi = pct(0.99), mid = pct(0.5), clipF = clip / Math.max(1, tot);
    var r = (sr / tot), g = (sg / tot), b = (sb / tot), sat = ss / tot;
    var e = (122 - mid) / 3;
    if (hi > 232) e = Math.min(e, 0);                 /* the bright part is already near white: never brighter */
    if (clipF > 0.015) e = Math.min(e, -6 - clipF * 120);   /* burnt skin or dress: pulled back */
    var a = {
      exposure: clamp(Math.round(e), -25, 14),
      highlights: hi > 230 || clipF > 0.01 ? -38 : -22,
      whites: hi > 245 ? -16 : hi < 212 ? clamp(Math.round((226 - hi) / 2), 0, 14) : 0,
      shadows: lo < 18 && mid < 110 ? 14 : 6,
      blacks: -6,
      contrast: 6,
      temp: clamp(Math.round((b - r) / 4), -12, 12),
      tint: clamp(Math.round((g - (r + b) / 2) / 4), -8, 8),
      vibrance: sat < 0.2 ? 14 : 8,
      clarity: 6, texture: 4, sharpen: 14
    };
    if (look === 'hdr') {
      /* 📸 HDR מקצועי: the exposure from the people's skin (a pleasant ~150 of 255), deep shadows opened, highlights held back so
         nothing is burnt (a soft pull: a strong one greys the faces), local contrast for depth, colour lively but true. Measured
         on test photos (v204): the strong first version darkened and oranged the faces. */
      var skinMid = -1;
      if (skinN > tot * 0.004) { var st = skinN * 0.5, sa = 0; for (var sv = 0; sv < 256; sv++) { sa += skin[sv]; if (sa >= st) { skinMid = sv; break; } } }
      /* v229: brighter for print (owner: the photos came out dark even after editing). A print is darker than the screen it was
         seen on, and event photos are dark halls: the faces now aim at ~162 of 255 (was 150), the exposure may rise to 32 (was
         capped at 18, which 15 of 19 test photos hit), and the shadows open a little more. Burnt faces are still held back. */
      var eh = skinMid > 0 ? (162 - skinMid) / 2.6 : (134 - mid) / 3;
      if (skinMid > 0) { if (skinMid > 168) eh = Math.min(eh, -(skinMid - 158) / 2.6); }   /* faces too bright (flash): down */
      else if (hi > 236 || clipF > 0.006) eh = Math.min(eh, 2);                              /* no faces, already bright: hold */
      if (clipF > 0.02) eh = Math.min(eh, 4 - clipF * 100);                                  /* burnt people: never brighter */
      a.exposure = clamp(Math.round(eh), -24, 32);
      a.highlights = clamp(Math.round(-26 - clipF * 300 - (hi > 242 ? 10 : 0)), -55, -24);
      a.whites = hi > 246 ? -14 : hi > 234 ? -6 : clamp(Math.round((222 - hi) / 2.5), 0, 8);
      a.shadows = clamp(Math.round(24 + (mid < 115 ? (115 - mid) * 0.35 : 0) + (lo < 14 ? 6 : 0)), 20, 50);
      a.blacks = lo > 26 ? -10 : -4;
      a.contrast = 2;
      a.clarity = 16; a.texture = 8; a.dehaze = lo > 30 ? 8 : 3; a.sharpen = 16;
      a.vibrance = sat < 0.2 ? 14 : 8; a.saturation = 0;
      return a;
    }
    if (look === 'cinema') {
      a.contrast = 12; a.highlights = Math.min(a.highlights, -40); a.shadows += 4; a.fade = 6; a.saturation = -6; a.vibrance += 4;
      a.temp = clamp(a.temp + 4, -12, 16); a.vignette = 12;
      a.grade = { sh: { h: 195, s: 20 }, mid: { h: 30, s: 4 }, hi: { h: 36, s: 14 }, bal: 0 };
    }
    return a;
  };
  /* the look put on (or taken off) a photo: only while its adjustments are still what the look left; a photo touched by hand stays */
  FS.applyAutoLook = function (p, look) {
    look = look || FS.prefs.autoLook || 'hdr';
    var adj = p.doc.photo.adj;
    if (p._postAuto && JSON.stringify(adj) !== p._postAuto) return false;
    var base = p._preAuto ? JSON.parse(p._preAuto) : JSON.parse(JSON.stringify(adj));
    p._preAuto = JSON.stringify(base);
    p.doc.photo.adj = look === 'off' ? base : Object.assign({}, base, FS.proAdjust(p, look));
    p._postAuto = JSON.stringify(p.doc.photo.adj); p._autoEnhanced = look !== 'off';
    p.cache = {}; p._pt = null; p._gt = null; p._pv = null;
    return true;
  };

  /* ---------- auto enhance (the ✨ button): levels, white balance and a little colour, from the photo's own histogram ---------- */
  FS.autoAdjust = function (p) {
    var im = FS.img(p.src), k = Math.min(1, 320 / Math.max(im.naturalWidth, im.naturalHeight));
    var c = FS.canvas(im.naturalWidth * k, im.naturalHeight * k), x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(im, 0, 0, c.width, c.height);
    var d = x.getImageData(0, 0, c.width, c.height).data, hist = new Uint32Array(256), sr = 0, sg = 0, sb = 0, n = 0, ss = 0;
    for (var i = 0; i < d.length; i += 4) {
      var L = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) | 0; hist[L]++; sr += d[i]; sg += d[i + 1]; sb += d[i + 2]; n++;
      var mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]); ss += (mx - mn) / 255;
    }
    function pct(q) { var t = n * q, acc = 0; for (var v = 0; v < 256; v++) { acc += hist[v]; if (acc >= t) return v; } return 255; }
    var lo = pct(0.01), hi = pct(0.99), mid = pct(0.5);
    var a = Object.assign({}, FS.ADJ0);
    a.exposure = clamp(Math.round((118 - mid) / 2.2), -40, 45);
    a.whites = clamp(Math.round((245 - hi) / 1.4), -30, 45);
    a.blacks = clamp(Math.round((12 - lo) * 1.2), -35, 25);
    a.contrast = clamp(Math.round(18 - (hi - lo) / 20), -10, 22);
    a.shadows = mid < 100 ? 22 : 8; a.highlights = hi > 248 ? -28 : -10;
    var ar = sr / n, ag = sg / n, ab = sb / n;
    a.temp = clamp(Math.round((ab - ar) / 1.6), -30, 30);
    a.tint = clamp(Math.round((ag - (ar + ab) / 2) / 1.4), -25, 25);
    var avgSat = ss / n;
    a.vibrance = avgSat < 0.25 ? 28 : 14; a.clarity = 12; a.sharpen = 18;
    return a;
  };

  /* ---------- drawing a page ---------- */
  FS.photoMatrix = function (d, im) { /* the photo's transform on the page */
    return { x: d.photo.x, y: d.photo.y, s: d.photo.s, r: d.photo.r * Math.PI / 180, fh: d.photo.fh ? -1 : 1, fv: d.photo.fv ? -1 : 1, iw: im.naturalWidth, ih: im.naturalHeight };
  };
  FS.imgToDoc = function (d, im, ix, iy) {
    var m = FS.photoMatrix(d, im), lx = (ix - m.iw / 2) * m.s * m.fh, ly = (iy - m.ih / 2) * m.s * m.fv;
    return { x: m.x + lx * Math.cos(m.r) - ly * Math.sin(m.r), y: m.y + lx * Math.sin(m.r) + ly * Math.cos(m.r) };
  };

  /* opts: { scale, max (photo pixels), transparent, noPhoto, noLayers, sel, fast } */
  /* v229: never white strips. A photo that does not fill its window (the whole photo kept, "כל התמונה") gets the same photo behind
     it, enlarged to fill and softly blurred, as photographers do: no white bands at the sides (owner). Off: FS.prefs.blurFill = false. */
  function blurFill(ctx, d, m, src) {
    var H = FS.hole(d), rot = Math.abs(Math.round(m.r / (Math.PI / 2))) % 2 === 1, w = (rot ? m.ih : m.iw) * m.s, h = (rot ? m.iw : m.ih) * m.s;
    if (m.x - w / 2 <= H.x + 0.5 && m.x + w / 2 >= H.x + H.w - 0.5 && m.y - h / 2 <= H.y + 0.5 && m.y + h / 2 >= H.y + H.h - 0.5) return;
    var bw = src.naturalWidth || src.width, bh = src.naturalHeight || src.height; if (!bw || !bh) return;
    var key = bw + 'x' + bh, t = src._blurFill;
    if (!t || t.key !== key) {
      var k = 64 / Math.max(bw, bh), c = FS.canvas(Math.max(2, Math.round(bw * k)), Math.max(2, Math.round(bh * k))), x = c.getContext('2d');
      x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height);
      t = src._blurFill = { key: key, c: c };
    }
    var cw = rot ? t.c.height : t.c.width, ch = rot ? t.c.width : t.c.height, sc = Math.max(H.w / cw, H.h / ch) * 1.08;
    ctx.save(); ctx.beginPath(); ctx.rect(H.x, H.y, H.w, H.h); ctx.clip();
    if ('filter' in ctx) ctx.filter = 'blur(' + Math.round(Math.max(H.w, H.h) / 60) + 'px) brightness(0.92)';
    ctx.imageSmoothingQuality = 'high'; ctx.translate(H.x + H.w / 2, H.y + H.h / 2); ctx.rotate(rot ? m.r : 0);
    ctx.drawImage(t.c, -t.c.width * sc / 2, -t.c.height * sc / 2, t.c.width * sc, t.c.height * sc);
    ctx.restore();
  }
  FS.draw = function (ctx, p, opts) {
    var d = p.doc, sc = opts.scale || 1, im = FS.img(p.src);
    ctx.save();
    ctx.clearRect(0, 0, d.w * sc, d.h * sc);
    ctx.scale(sc, sc);
    if (!opts.transparent) { ctx.fillStyle = d.bg; ctx.fillRect(0, 0, d.w, d.h); }
    if (im && !opts.noPhoto) {
      var src = FS.state.showOriginal && !opts.export ? im : FS.processed(p, opts.max || 1600, opts.fast);
      if (src) {
        var m = FS.photoMatrix(d, im);
        ctx.save();
        var fo = d.frame && FS.frameOf(d.frame, d); if (fo && fo.clip) { fo.clip(ctx, FS.hole(d)); ctx.clip(); }
        if (!opts.transparent && FS.prefs.blurFill !== false) blurFill(ctx, d, m, src);
        ctx.translate(m.x, m.y); ctx.rotate(m.r); ctx.scale(m.s * m.fh, m.s * m.fv);
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(src, -m.iw / 2, -m.ih / 2, m.iw, m.ih);
        ctx.restore();
      }
    }
    if (d.frame) FS.drawFrame(ctx, d);
    if (!opts.noLayers) d.layers.forEach(function (L) { if (!L.hidden) FS.drawLayer(ctx, L); });
    if (opts.sel) FS.drawSelection(ctx, d, opts.sel, sc);
    ctx.restore();
  };

  FS.FONTS = [
    ['Heebo', 'היבו'], ['Rubik', 'רוביק'], ['Assistant', 'אסיסטנט'], ['Secular One', 'סקולר'], ['Suez One', 'סואץ'],
    ['Frank Ruhl Libre', 'פרנק רוהל'], ['Amatic SC', 'אמטיק (כתב יד)'], ['Karantina', 'קרנטינה'], ['Bellefair', 'בלפייר'],
    ['Varela Round', 'וראלה עגול'], ['David Libre', 'דוד'], ['Playpen Sans Hebrew', 'פליפן (ילדותי)']
  ];
  function fontStr(L) { return (L.italic ? 'italic ' : '') + (L.weight || 700) + ' ' + L.size + 'px "' + (L.font || 'Heebo') + '", Heebo, sans-serif'; }
  FS.layerBox = function (L, ctx) { /* local, unrotated, centred box */
    if (L.type === 'text') {
      var c = ctx || FS._mctx || (FS._mctx = FS.canvas(4, 4).getContext('2d'));
      c.save(); c.font = fontStr(L);
      var lines = String(L.text || ' ').split('\n'), w = 0;
      lines.forEach(function (t) { w = Math.max(w, c.measureText(t).width + (L.spacing || 0) * t.length); });
      c.restore();
      var lh = L.size * (L.lh || 1.18), pad = L.bgOn ? L.size * 0.35 : L.size * 0.08;
      return { w: w + pad * 2, h: lh * lines.length + pad * 2, lines: lines, lh: lh, pad: pad };
    }
    if (L.type === 'emoji') return { w: L.size * 1.15, h: L.size * 1.15 };
    var im = FS.img(L.src); var iw = im ? im.naturalWidth : 100, ih = im ? im.naturalHeight : 100;
    return { w: iw * L.s, h: ih * L.s };
  };
  FS.drawLayer = function (ctx, L) {
    ctx.save();
    ctx.globalAlpha = L.opacity == null ? 1 : L.opacity;
    ctx.translate(L.x, L.y); ctx.rotate((L.r || 0) * Math.PI / 180);
    if (L.flip) ctx.scale(-1, 1);
    if (L.shadow) { ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = (L.size || 80) * 0.18; ctx.shadowOffsetY = (L.size || 80) * 0.06; }
    var b = FS.layerBox(L, ctx);
    if (L.type === 'text') {
      ctx.font = fontStr(L); ctx.textBaseline = 'middle'; ctx.direction = 'rtl';
      if ('letterSpacing' in ctx) ctx.letterSpacing = (L.spacing || 0) + 'px';
      if (L.bgOn) { ctx.fillStyle = L.bg || '#000'; roundRect(ctx, -b.w / 2, -b.h / 2, b.w, b.h, L.size * 0.25); ctx.fill(); ctx.shadowColor = 'transparent'; }
      var al = L.align || 'center'; ctx.textAlign = al === 'right' ? 'right' : al === 'left' ? 'left' : 'center';
      var tx = al === 'right' ? b.w / 2 - b.pad : al === 'left' ? -b.w / 2 + b.pad : 0;
      var fill = L.color || '#fff';
      if (L.grad) { var g = ctx.createLinearGradient(0, -b.h / 2, 0, b.h / 2); g.addColorStop(0, L.color); g.addColorStop(1, L.grad); fill = g; }
      b.lines.forEach(function (t, i) {
        var y = -b.h / 2 + b.pad + b.lh * (i + 0.5);
        if (L.strokeW) { ctx.lineJoin = 'round'; ctx.lineWidth = L.strokeW; ctx.strokeStyle = L.stroke || '#000'; ctx.strokeText(t, tx, y); ctx.shadowColor = 'transparent'; }
        ctx.fillStyle = fill; ctx.fillText(t, tx, y);
      });
    } else if (L.type === 'emoji') {
      ctx.font = L.size + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(L.ch, 0, L.size * 0.05);
    } else {
      var im = FS.img(L.src); if (im) ctx.drawImage(im, -b.w / 2, -b.h / 2, b.w, b.h);
    }
    ctx.restore();
  };
  function roundRect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  FS.roundRect = roundRect;

  FS.handlePos = function (L) { var b = FS.layerBox(L), a = (L.r || 0) * Math.PI / 180, hx = -b.w / 2 - 14, hy = b.h / 2 + 14;
    return { x: L.x + hx * Math.cos(a) - hy * Math.sin(a), y: L.y + hx * Math.sin(a) + hy * Math.cos(a) }; };
  FS.drawSelection = function (ctx, d, L, sc) {
    if (!L || L === 'photo') return;
    var b = FS.layerBox(L), lw = 2 / sc;
    ctx.save(); ctx.translate(L.x, L.y); ctx.rotate((L.r || 0) * Math.PI / 180);
    ctx.strokeStyle = '#e3c98e'; ctx.lineWidth = lw; ctx.setLineDash([8 / sc, 5 / sc]);
    ctx.strokeRect(-b.w / 2 - 6 / sc, -b.h / 2 - 6 / sc, b.w + 12 / sc, b.h + 12 / sc);
    ctx.restore();
    var hp = FS.handlePos(L), r = 13 / sc;
    ctx.save(); ctx.fillStyle = '#e3c98e'; ctx.strokeStyle = '#fff'; ctx.lineWidth = lw;
    ctx.beginPath(); ctx.arc(hp.x, hp.y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = 'bold ' + (15 / sc) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('⤡', hp.x, hp.y + 1 / sc);
    ctx.restore();
  };
  FS.hitLayer = function (d, x, y) {
    for (var i = d.layers.length - 1; i >= 0; i--) {
      var L = d.layers[i]; if (L.hidden || L.locked) continue;
      var b = FS.layerBox(L), a = -(L.r || 0) * Math.PI / 180, dx = x - L.x, dy = y - L.y;
      var lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
      if (Math.abs(lx) <= b.w / 2 + 8 && Math.abs(ly) <= b.h / 2 + 8) return L;
    }
    return null;
  };

  /* ---------- history (per photo; a step is the page as JSON) ---------- */
  FS.snap = function (p) { p = p || FS.cur(); if (!p) return; var s = JSON.stringify(p.doc); if (p.undo[p.undo.length - 1] === s) return; p.undo.push(s); if (p.undo.length > 60) p.undo.shift(); p.redo = []; FS.emit('history'); };
  /* undo / redo step every photo being edited together (the marked photos in batch editing), or just this one */
  function stepAll(fn) { var c = FS.cur(); if (!c) return; var done = 0; (FS.targets().indexOf(c) >= 0 ? FS.targets() : [c]).forEach(function (p) { if (fn(p)) { p.cache = {}; p._gt = null; done++; } }); if (!done) return; FS.state.sel = null; FS.emit('doc'); FS.emit('history'); FS.refreshStrip && FS.refreshStrip(); }
  FS.undo = function () { stepAll(function (p) { if (p.undo.length < 2) return false; p.redo.push(p.undo.pop()); p.doc = JSON.parse(p.undo[p.undo.length - 1]); return true; }); };
  FS.redo = function () { stepAll(function (p) { if (!p.redo.length) return false; var s = p.redo.pop(); p.undo.push(s); p.doc = JSON.parse(s); return true; }); };
  /* back to the photo as it came in: every edit, frame, text and AI change removed (itself undoable) */
  FS.resetEdits = function () { stepAll(function (p) { if (p.undo.length < 2 && !p.origSrc) return false; if (p.origSrc && FS.unstyle) FS.unstyle(p); if (!p.undo.length) return true; var first = JSON.parse(p.undo[0]); first.photo.bg = { mode: 'none', color: '#ffffff', src: '' }; p.doc = first; FS.snap(p); return true; }); };

  /* ---------- the browser store (IndexedDB): my frames and my designs ---------- */
  var dbp = null;
  FS.db = function () {
    if (dbp) return dbp;
    dbp = new Promise(function (res, rej) {
      if (!window.indexedDB) return rej(new Error('no-idb'));
      var r = indexedDB.open('frame-studio', 3);
      r.onupgradeneeded = function () { var db = r.result; ['frames', 'designs', 'deals', 'mydesigns'].forEach(function (s) { if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' }); }); };
      r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); };
    });
    return dbp;
  };
  function tx(store, mode, fn) { return FS.db().then(function (db) { return new Promise(function (res, rej) { var t = db.transaction(store, mode), s = t.objectStore(store), out = fn(s); t.oncomplete = function () { res(out && out.result !== undefined ? out.result : out); }; t.onerror = function () { rej(t.error); }; }); }); }
  FS.store = {
    all: function (s) { return tx(s, 'readonly', function (st) { return st.getAll(); }); },
    get: function (s, id) { return tx(s, 'readonly', function (st) { return st.get(id); }); },
    put: function (s, v) { return tx(s, 'readwrite', function (st) { st.put(v); }); },
    del: function (s, id) { return tx(s, 'readwrite', function (st) { st.delete(id); }); }
  };
})();
