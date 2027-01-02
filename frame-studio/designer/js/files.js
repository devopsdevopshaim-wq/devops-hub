/* Keeping designs in this browser (IndexedDB), pictures coming in, and files going out: PNG, JPG, PDF, ZIP, project file. */
(function () {
  'use strict';
  var TZ = window.TZ, mem = { designs: {}, photos: {} };
  /* ---------- storage ---------- */
  var dbp = new Promise(function (ok) { try { var q = indexedDB.open('tzivon', 1); q.onupgradeneeded = function () { q.result.createObjectStore('designs', { keyPath: 'id' }); q.result.createObjectStore('photos', { keyPath: 'id' }); }; q.onsuccess = function () { ok(q.result); }; q.onerror = q.onblocked = function () { ok(null); }; } catch (e) { ok(null); } });
  function run(store, mode, f) { return dbp.then(function (db) { if (!db) throw new Error('no storage'); return new Promise(function (ok, no) { var t = db.transaction(store, mode), q = f(t.objectStore(store)); t.oncomplete = function () { ok(q && q.result); }; t.onerror = t.onabort = function () { no(t.error); }; }); }); }
  TZ.store = {
    lasting: true,
    put: function (s, v) { return run(s, 'readwrite', function (o) { return o.put(v); }).catch(function (e) { mem[s][v.id] = v; TZ.store.lasting = false; TZ.store.why = e && e.name; }); },
    all: function (s) { return run(s, 'readonly', function (o) { return o.getAll(); }).then(function (a) { return a.concat(Object.values(mem[s])); }).catch(function () { return Object.values(mem[s]); }); },
    del: function (s, id) { delete mem[s][id]; return run(s, 'readwrite', function (o) { return o.delete(id); }).catch(function () {}); }
  };
  TZ.pref = function (k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem('tzivon_' + k)); localStorage.setItem('tzivon_' + k, JSON.stringify(v)); } catch (e) { return null; } };

  /* ---------- pictures coming in: kept at up to 2600 px ---------- */
  TZ.readPhoto = function (file) {
    return new Promise(function (ok, no) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        var w = im.naturalWidth || 1200, h = im.naturalHeight || 1200, k = Math.min(1, 2600 / Math.max(w, h)); if (/svg/.test(file.type)) k = 1600 / Math.max(w, h);
        var c = TZ.canvas(w * k, h * k), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
        var alpha = false; if (!/jpe?g|heic|heif/.test(file.type)) { var q = TZ.canvas(64, 64), y = q.getContext('2d'); y.drawImage(c, 0, 0, 64, 64); var a = y.getImageData(0, 0, 64, 64).data; for (var i = 3; i < a.length; i += 4) if (a[i] < 250) { alpha = true; break; } }
        ok({ id: TZ.uid(), src: c.toDataURL(alpha ? 'image/png' : 'image/jpeg', 0.92), w: c.width, h: c.height, at: Date.now() });
      };
      im.onerror = function () { URL.revokeObjectURL(u); no(new Error('photo')); }; im.src = u;
    });
  };
  /* takes away an even background: spreads from the edges over colours close to the edge colour next to them, then softens the rim */
  TZ.cutOut = function (src, tol) {
    var r = TZ.image(src); return r.p.then(function () {
      var im = r.im, k = Math.min(1, 1800 / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.round(im.naturalWidth * k), h = Math.round(im.naturalHeight * k), c = TZ.canvas(w, h), x = c.getContext('2d'); x.drawImage(im, 0, 0, w, h);
      var D = x.getImageData(0, 0, w, h), p = D.data, n = w * h, out = new Uint8Array(n), Q = new Int32Array(n), from = new Int32Array(n), a = 0, b = 0, T = tol * tol * 3, S = Math.pow(tol * 0.42, 2) * 3, i;
      function push(i, seed) { if (out[i]) return; out[i] = 1; Q[b] = i; from[b++] = seed; }
      for (i = 0; i < w; i++) { push(i, i); push(n - w + i, n - w + i); } for (i = 0; i < h; i++) { push(i * w, i * w); push(i * w + w - 1, i * w + w - 1); }
      function near(i, j, t) { var d = p[i * 4] - p[j * 4], e = p[i * 4 + 1] - p[j * 4 + 1], f = p[i * 4 + 2] - p[j * 4 + 2]; return d * d + e * e + f * f <= t; }
      while (a < b) { i = Q[a]; var s = from[a++], X = i % w; if (X && !out[i - 1] && near(i - 1, i, S) && near(i - 1, s, T)) push(i - 1, s); if (X < w - 1 && !out[i + 1] && near(i + 1, i, S) && near(i + 1, s, T)) push(i + 1, s); if (i >= w && !out[i - w] && near(i - w, i, S) && near(i - w, s, T)) push(i - w, s); if (i < n - w && !out[i + w] && near(i + w, i, S) && near(i + w, s, T)) push(i + w, s); }
      var gone = 0; for (i = 0; i < n; i++) gone += out[i];
      for (i = 0; i < n; i++) { if (out[i]) { p[i * 4 + 3] = 0; continue; } var X2 = i % w, m = 0; if (X2) m += out[i - 1]; if (X2 < w - 1) m += out[i + 1]; if (i >= w) m += out[i - w]; if (i < n - w) m += out[i + w]; if (m) p[i * 4 + 3] = [255, 170, 110, 60, 0][m]; }
      x.putImageData(D, 0, 0); return { src: c.toDataURL('image/png'), part: gone / n };
    });
  };

  /* ---------- files going out ---------- */
  function blobOf(c, type, q) { return new Promise(function (ok, no) { c.toBlob(function (b) { if (b) ok(b); else no(new Error('size')); }, type, q); }); }
  var claudeDl = window.claude && window.claude.use ? window.claude.use('downloads').catch(function () { return null; }) : null;
  TZ.saveFile = function (blob, name) {
    if (claudeDl) return claudeDl.then(function (d) { if (d) return d.save({ filename: name, data: blob }); return plain(); }); return Promise.resolve(plain());
    function plain() { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000); }
  };
  var CRC = (function () { var t = [], i, j, c; for (i = 0; i < 256; i++) { c = i; for (j = 0; j < 8; j++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
  function crc(u) { var c = 0xffffffff; for (var i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  TZ.zip = function (files) {
    return Promise.all(files.map(function (f) { return f.blob.arrayBuffer(); })).then(function (B) {
      var parts = [], dir = [], off = 0, en = new TextEncoder(); function head(sig, len, w) { var b = new Uint8Array(len), v = new DataView(b.buffer); v.setUint32(0, sig, true); w(v); return b; }
      B.forEach(function (buf, i) { var u = new Uint8Array(buf), nm = en.encode(files[i].name), c = crc(u), at = off;
        parts.push(head(0x04034b50, 30, function (v) { v.setUint16(4, 20, true); v.setUint16(6, 0x800, true); v.setUint16(12, 33, true); v.setUint32(14, c, true); v.setUint32(18, u.length, true); v.setUint32(22, u.length, true); v.setUint16(26, nm.length, true); }), nm, u); off += 30 + nm.length + u.length;
        dir.push(head(0x02014b50, 46, function (v) { v.setUint16(4, 20, true); v.setUint16(6, 20, true); v.setUint16(8, 0x800, true); v.setUint16(14, 33, true); v.setUint32(16, c, true); v.setUint32(20, u.length, true); v.setUint32(24, u.length, true); v.setUint16(28, nm.length, true); v.setUint32(42, at, true); }), nm); });
      var dl = dir.reduce(function (a, b) { return a + b.length; }, 0); return new Blob(parts.concat(dir, head(0x06054b50, 22, function (v) { v.setUint16(8, B.length, true); v.setUint16(10, B.length, true); v.setUint32(12, dl, true); v.setUint32(16, off, true); })), { type: 'application/zip' });
    });
  };
  /* PDF: each page a high quality picture at its true size; with bleed also a trim box and cut marks */
  TZ.pdf = function (pages) {
    var en = new TextEncoder(), parts = [], len = 0, xref = [], n = pages.length;
    function put(x) { var u = typeof x === 'string' ? en.encode(x) : x; parts.push(u); len += u.length; } function obj(i, s) { xref[i] = len; put(i + ' 0 obj\n' + s + '\nendobj\n'); }
    put('%PDF-1.4\n%âãÏÓ\n'); obj(1, '<</Type/Catalog/Pages 2 0 R>>'); obj(2, '<</Type/Pages/Count ' + n + '/Kids[' + pages.map(function (_, i) { return (3 + i * 3) + ' 0 R'; }).join(' ') + ']>>');
    pages.forEach(function (p, i) { var a = 3 + i * 3, m = p.off || 0, b = p.bleed || 0, f = function (x) { return x.toFixed(3); }, W = p.w + 2 * (b + m), H = p.h + 2 * (b + m), t = b + m, s = 'q ' + f(p.w + 2 * b) + ' 0 0 ' + f(p.h + 2 * b) + ' ' + f(m) + ' ' + f(m) + ' cm /I Do Q\n';
      if (m) { s += '0.35 w 0 G '; [t, W - t].forEach(function (x) { s += f(x) + ' 0 m ' + f(x) + ' ' + f(m - 3) + ' l S ' + f(x) + ' ' + f(H) + ' m ' + f(x) + ' ' + f(H - m + 3) + ' l S '; }); [t, H - t].forEach(function (y) { s += '0 ' + f(y) + ' m ' + f(m - 3) + ' ' + f(y) + ' l S ' + f(W) + ' ' + f(y) + ' m ' + f(W - m + 3) + ' ' + f(y) + ' l S '; }); }
      obj(a, '<</Type/Page/Parent 2 0 R/MediaBox[0 0 ' + f(W) + ' ' + f(H) + ']/TrimBox[' + f(t) + ' ' + f(t) + ' ' + f(W - t) + ' ' + f(H - t) + ']/BleedBox[' + f(m) + ' ' + f(m) + ' ' + f(W - m) + ' ' + f(H - m) + ']/Resources<</XObject<</I ' + (a + 1) + ' 0 R>>>>/Contents ' + (a + 2) + ' 0 R>>');
      xref[a + 1] = len; put((a + 1) + ' 0 obj\n<</Type/XObject/Subtype/Image/Width ' + p.pw + '/Height ' + p.ph + '/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ' + p.jpg.length + '>>\nstream\n'); put(p.jpg); put('\nendstream\nendobj\n'); obj(a + 2, '<</Length ' + s.length + '>>\nstream\n' + s + '\nendstream'); });
    var at = len, N = 3 + n * 3; put('xref\n0 ' + N + '\n0000000000 65535 f \n'); for (var i = 1; i < N; i++) put(String(xref[i]).padStart(10, '0') + ' 00000 n \n'); put('trailer\n<</Size ' + N + '/Root 1 0 R>>\nstartxref\n' + at + '\n%%EOF'); return new Blob(parts, { type: 'application/pdf' });
  };
  /* the largest scale that a phone's canvas can still hold */
  function cap(d, s, B) { var w = (d.w + 2 * B) * s, h = (d.h + 2 * B) * s, k = Math.min(1, 8000 / Math.max(w, h), Math.sqrt(32e6 / (w * h))); return s * k; }
  TZ.dpiScale = function (d) { return d.mm ? d.mm[0] / 25.4 * 300 / d.w : 2; };
  function sheet(d, p, s, B, clear) {
    s = cap(d, s, B); var c = TZ.canvas((d.w + 2 * B) * s, (d.h + 2 * B) * s), x = c.getContext('2d'); if (!clear) { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); }
    if (B) { /* the outermost line of dots is stretched outwards, so whatever reaches the edge carries on into the part that is cut off */
      var b = Math.round(B * s), t = TZ.canvas(c.width - 2 * b, c.height - 2 * b), W = t.width, H = t.height, y = t.getContext('2d'); y.fillStyle = '#fff'; y.fillRect(0, 0, W, H); TZ.drawPage(y, d, p, s); x.imageSmoothingEnabled = false; x.drawImage(t, b, b);
      [[0, 0, W, 1, b, 0, W, b], [0, H - 1, W, 1, b, b + H, W, b], [0, 0, 1, H, 0, b, b, H], [W - 1, 0, 1, H, b + W, b, b, H], [0, 0, 1, 1, 0, 0, b, b], [W - 1, 0, 1, 1, b + W, 0, b, b], [0, H - 1, 1, 1, 0, b + H, b, b], [W - 1, H - 1, 1, 1, b + W, b + H, b, b]].forEach(function (q) { x.drawImage.apply(x, [t].concat(q)); }); t.width = t.height = 1;
    } else TZ.drawPage(x, d, p, s, { clear: clear }); return c;
  }
  /* o: kind png|jpg|pdf, scale, clear, bleed (true: 3 mm and marks), pages: list of indexes */
  TZ.output = function (d, o, tick) {
    var ix = o.pages, nm = (d.name || 'עיצוב').replace(/[\\/:*?"<>|]/g, ' ').trim() || 'עיצוב', out = [], pdf = o.kind === 'pdf', B = pdf && o.bleed && d.mm ? 3 / d.mm[0] * d.w : 0;
    return TZ.ready(d).then(function () { return ix.reduce(function (pr, i, n) { return pr.then(function () { if (tick) tick(n + 1, ix.length); return new Promise(function (ok) { setTimeout(ok, 0); }); }).then(function () { var c = sheet(d, d.pages[i], pdf ? TZ.dpiScale(d) : o.scale || 1, B, o.clear && o.kind === 'png'); if (TZ.host && !o.raw) TZ.host.mark(c); return blobOf(c, o.kind === 'png' ? 'image/png' : 'image/jpeg', pdf ? 0.95 : 0.93).then(function (b) { out.push({ blob: b, pw: c.width, ph: c.height }); c.width = c.height = 1; }); }); }, Promise.resolve()); }).then(function () {
      if (pdf) { var u = d.mm ? 72 / 25.4 : 0.75, W = (d.mm ? d.mm[0] : d.w) * u, H = (d.mm ? d.mm[1] : d.h) * u; return Promise.all(out.map(function (q) { return q.blob.arrayBuffer(); })).then(function (A) { return { name: nm + '.pdf', blob: TZ.pdf(out.map(function (q, i) { return { jpg: new Uint8Array(A[i]), pw: q.pw, ph: q.ph, w: W, h: H, bleed: B ? 3 * 72 / 25.4 : 0, off: B ? 5 * 72 / 25.4 : 0 }; })) }; }); }
      var ext = '.' + o.kind; if (out.length === 1) return { name: nm + ext, blob: out[0].blob }; return TZ.zip(out.map(function (q, i) { return { name: nm + ' ' + (ix[i] + 1) + ext, blob: q.blob }; })).then(function (z) { return { name: nm + '.zip', blob: z }; });
    });
  };
  /* only what a design file is made of; anything else in the file is dropped */
  function clean(v, key) {
    if (typeof v === 'number') return isFinite(v) ? v : 0; if (typeof v === 'boolean') return v;
    if (typeof v === 'string') return /^(txt|rows|data)$/.test(key) ? v.slice(0, 5000) : /^[\w\u0590-\u05ff #.\-]{0,60}$/.test(v) ? v : '';
    if (Array.isArray(v)) return v.slice(0, 200).map(function (x) { return clean(x, key); }); if (!v) return null; var o = {}; Object.keys(v).forEach(function (k) { if (/^\w{1,12}$/.test(k) && k !== '__proto__') o[k] = clean(v[k], k); }); return o;
  }
  function whole(e) { return e && (e.t === 'orn' ? TZ.ORN[e.k] && Array.isArray(e.cols) : e.t === 'chart' ? Array.isArray(e.data) && e.data.every(Array.isArray) && Array.isArray(e.cols) : e.t === 'table' ? Array.isArray(e.rows) && e.rows.every(Array.isArray) : e.t === 'text' ? e.size > 0 && e.fill : true); }
  TZ.openFile = function (text) {
    var d = JSON.parse(text), num = function (x) { return typeof x === 'number' && isFinite(x); }; if (!d || d.app !== 'tzivon' || !num(d.w) || !num(d.h) || !Array.isArray(d.pages) || !d.pages.length) throw new Error('file');
    var as = {}; Object.keys(d.assets || {}).forEach(function (k) { if (/^[a-z0-9]+$/.test(k) && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(d.assets[k])) as[k] = d.assets[k]; });
    var pages = d.pages.map(function (p) { return { id: TZ.uid(), bg: clean(p.bg, 'bg') || {}, els: (p.els || []).filter(function (e) { return e && num(e.x) && num(e.y) && num(e.w) && num(e.h) && /^(text|shape|img|icon|orn|line|table|chart|qr)$/.test(e.t); }).map(function (e) { return clean(e, 'el'); }).filter(whole).map(function (e) { e.id = TZ.uid(); if (e.t === 'text' && typeof e.txt !== 'string') e.txt = ''; return e; }) }; });
    return { v: 1, id: TZ.uid(), name: String(d.name || 'עיצוב').slice(0, 80), w: Math.min(8000, Math.max(20, d.w)), h: Math.min(8000, Math.max(20, d.h)), mm: Array.isArray(d.mm) && num(d.mm[0]) && num(d.mm[1]) ? d.mm : null, pages: pages, assets: as };
  };
})();
