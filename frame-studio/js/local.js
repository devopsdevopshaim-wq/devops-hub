/* 🎯 local adjustments (v285): the panel and the drawing on the photo, for both editors (the full editor on the main
   screen, mate.js, and the classic studio's edit pane, ui.js).
   Four ways in: a lighten brush (dodge), a darken brush (burn), a radial filter (light on a face) and a graduated filter
   (a sky). Each local keeps its own light and colour (FS.LOCAL_KEYS) and its shape in fractions of the photo, in
   p.doc.photo.local, so undo, autosave and print carry it like every other edit. The engine is FS.applyLocal /
   FS.localMask in core.js. While a local is open, a drag on the photo shapes it (paints, moves the circle, sets the
   gradient) instead of moving the photo. A local belongs to one photo (its places are that photo's), so it is never
   copied to the other marked photos. */
(function () {
  'use strict';
  var FS = window.FS; if (!FS || !FS.applyLocal) return;
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  var LABELS = { exposure: 'חשיפה', contrast: 'ניגודיות', highlights: 'אזורים בהירים', shadows: 'צללים', temp: 'טמפרטורה', tint: 'גוון', saturation: 'רוויה', clarity: 'בהירות פרטים', dehaze: 'הסרת אובך' };
  var COLS = { temp: 'temp', tint: 'tint' };
  var NAMES = { brush: 'מברשת', radial: 'מסנן עגול', grad: 'מסנן מדורג' };
  var HOW = {
    brush: 'מציירים על התמונה את האזור לשינוי. ״מחיקה״ מורידה אזור שצויר.',
    radial: 'גוררים בתוך העיגול כדי להזיז אותו, ואת הנקודות שעל הקו כדי לשנות את הגודל. גרירה מחוץ לעיגול מציירת עיגול חדש.',
    grad: 'גוררים על התמונה מהמקום שבו השינוי מלא אל המקום שבו הוא נעלם. את הנקודות אפשר להזיז.'
  };
  function adj(o) { var a = {}; FS.LOCAL_KEYS.forEach(function (k) { a[k] = o[k] || 0; }); return a; }
  var ADD = {
    dodge: function () { return { type: 'brush', strokes: [], adj: adj({ exposure: 30, shadows: 10 }) }; },
    burn: function () { return { type: 'brush', strokes: [], adj: adj({ exposure: -30, highlights: -10 }) }; },
    radial: function () { return { type: 'radial', u: 0.5, v: 0.42, rx: 0.2, ry: 0.24, ang: 0, f: 65, inv: false, adj: adj({ exposure: 22, shadows: 15, clarity: 8 }) }; },
    grad: function () { return { type: 'grad', u: 0.5, v: 0, u2: 0.5, v2: 0.45, adj: adj({ exposure: -25, highlights: -20, dehaze: 18, saturation: 12, temp: -8 }) }; }
  };
  /* the brush's size and edge are the owner's, shared by both editors */
  var size = FS.prefs.laSize || 30, feather = FS.prefs.laFeather == null ? 60 : FS.prefs.laFeather;
  function shapeKey(L) { return JSON.stringify([L.type, L.u, L.v, L.rx, L.ry, L.ang, L.f, L.inv, L.u2, L.v2, L.strokes]); }
  function fill(r) {
    var mn = Number(r.min), mx = Number(r.max), v = Number(r.value), z = mn < 0 ? -mn / (mx - mn) : 0, t = (v - mn) / (mx - mn);
    r.style.setProperty('--a', (Math.min(z, t) * 100).toFixed(1) + '%'); r.style.setProperty('--b', (Math.max(z, t) * 100).toFixed(1) + '%');
  }
  function setRow(r, v) { r.value = v; fill(r); var n = r.parentNode.querySelector('.num'); if (n && document.activeElement !== n) n.value = Math.round(v); }
  /* a stroke's radius, as a fraction of the photo's longer side: the slider is a share of the page, whatever the zoom */
  function brushR(d, m, B) { return Math.max(0.003, size / 100 * 0.22 * (1 / Math.max(0.2, m.s * B / Math.max(d.w, d.h)))); }

  /* h: { id, mount(box), photo(), scale() (page px → css px), render(fast), commit(p), shown(), canvas } */
  FS.localPanel = function (h) {
    var view = h.canvas, P = h.id, sel = -1, tool = 'paint', drag = null, cursor = null, tintC = { key: '', c: null };
    function row(k, label, mn, mx, attr, cls) {
      var id = P + '-' + k;
      return '<div class="sr' + (cls ? ' ' + cls : '') + '"><label for="' + id + '">' + label + '</label><input type="range" id="' + id + '" ' + attr + ' min="' + mn + '" max="' + mx + '" value="0" step="1" />' +
        '<input type="number" class="num" data-for="' + id + '" min="' + mn + '" max="' + mx + '" value="0" step="1" aria-label="' + label + '" /></div>';
    }
    var box = document.createElement('div'); box.className = 'la'; box.id = P;
    box.innerHTML = '<p class="hint la-hint">עריכה של אזור אחד בתמונה בלבד: להבהיר פנים, להחשיך רקע, להעמיק שמיים.</p>' +
      '<div class="cv-pre la-add">' +
      '<button type="button" data-add="dodge" title="מברשת שמבהירה את מה שמציירים">🌕 מברשת הבהרה</button>' +
      '<button type="button" data-add="burn" title="מברשת שמחשיכה את מה שמציירים">🌑 מברשת החשכה</button>' +
      '<button type="button" data-add="radial" title="אור עגול ורך, למשל על הפנים">⭕ מסנן עגול</button>' +
      '<button type="button" data-add="grad" title="שינוי שנעלם בהדרגה, למשל בשמיים">🌅 מסנן מדורג</button></div>' +
      '<div class="cv-pre la-list"></div>' +
      '<div class="la-edit" hidden>' +
      '<p class="hint la-how"></p>' +
      '<div class="la-brush"><div class="cv-pre la-tool" role="radiogroup" aria-label="מצב המברשת"><button type="button" data-tool="paint" class="on">🖌️ ציור</button><button type="button" data-tool="erase">🧽 מחיקה</button></div>' +
      row('size', 'גודל מברשת', 2, 100, 'data-opt="size"') + row('feather', 'ריכוך קצה', 0, 100, 'data-opt="feather"') + '</div>' +
      '<div class="la-radial">' + row('f', 'ריכוך קצה', 0, 100, 'data-shape="f"') +
      '<label class="la-chk"><input type="checkbox" class="la-inv" /> השינוי מחוץ לעיגול</label></div>' +
      FS.LOCAL_KEYS.map(function (k) { return row(k, LABELS[k], -100, 100, 'data-la="' + k + '"', COLS[k] ? 'col ' + COLS[k] : ''); }).join('') +
      '<label class="la-chk"><input type="checkbox" class="la-show" checked /> הצגת האזור בצבע</label>' +
      '<div class="row2"><button type="button" class="btn la-done">✓ סיום</button><button type="button" class="btn la-del">🗑️ מחיקת השינוי</button></div>' +
      '</div>';
    h.mount(box);
    function q(s) { return $(s, box); }

    function list() { var p = h.photo(); return p ? (p.doc.photo.local || (p.doc.photo.local = [])) : []; }
    function cur() { var l = list(); return sel >= 0 && sel < l.length ? l[sel] : null; }
    var lastP = null;
    function active() { return !!(cur() && h.shown() && h.photo() === lastP); }
    function sync() {
      var p0 = h.photo(); if (p0 !== lastP) { lastP = p0; sel = -1; drag = null; }   /* another photo: nothing is open on it */
      var l = list(); if (sel >= l.length) sel = -1;
      q('.la-list').innerHTML = l.map(function (L, i) { return '<button type="button" data-i="' + i + '" class="' + (i === sel ? 'on' : '') + '">' + (i + 1) + ' · ' + NAMES[L.type] + '</button>'; }).join('');
      var L = cur(); q('.la-edit').hidden = !L; box.classList.toggle('editing', !!L);
      if (h.mod) h.mod(l.some(function (x) { return !FS.localPlain(x); }));
      if (view) view.classList.toggle('la-on', active());
      if (!L) return;
      q('.la-how').textContent = HOW[L.type];
      q('.la-brush').hidden = L.type !== 'brush'; q('.la-radial').hidden = L.type !== 'radial';
      $$('[data-tool]', box).forEach(function (b) { b.classList.toggle('on', b.dataset.tool === tool); });
      FS.LOCAL_KEYS.forEach(function (k) { setRow(q('#' + P + '-' + k), L.adj[k] || 0); });
      setRow(q('#' + P + '-size'), size); setRow(q('#' + P + '-feather'), feather);
      if (L.type === 'radial') { setRow(q('#' + P + '-f'), L.f == null ? 50 : L.f); q('.la-inv').checked = !!L.inv; }
    }
    function changed(fast) { var p = h.photo(); if (!p) return; if (fast) h.render(true); else h.commit(p); }
    function open(i) { sel = i; tool = 'paint'; sync(); h.render(); }
    function done() { if (sel < 0) return; sel = -1; drag = null; sync(); h.render(); }

    $$('[data-add]', box).forEach(function (b) {
      b.addEventListener('click', function () {
        var p = h.photo(); if (!p) { FS.toast && FS.toast('קודם בוחרים תמונה'); return; }
        var l = list(); l.push(ADD[b.dataset.add]()); open(l.length - 1); h.commit(p);
        if (b.dataset.add === 'dodge' || b.dataset.add === 'burn') FS.toast && FS.toast('🖌️ מציירים על התמונה את האזור לשינוי');
      });
    });
    q('.la-list').addEventListener('click', function (e) { var b = e.target.closest('[data-i]'); if (!b) return; var i = Number(b.dataset.i); if (i === sel) done(); else open(i); });
    $$('[data-tool]', box).forEach(function (b) { b.addEventListener('click', function () { tool = b.dataset.tool; sync(); }); });
    q('.la-done').addEventListener('click', done);
    q('.la-del').addEventListener('click', function () { var l = list(), p = h.photo(); if (!cur()) return; l.splice(sel, 1); sel = -1; sync(); h.commit(p); });
    q('.la-show').addEventListener('change', function () { h.render(); });
    q('.la-inv').addEventListener('change', function () { var L = cur(); if (!L) return; L.inv = this.checked; changed(); });
    $$('input[type=range]', box).forEach(function (r) {
      fill(r);
      r.addEventListener('input', function () {
        fill(r); var n = r.parentNode.querySelector('.num'); if (n) n.value = r.value;
        var L = cur(), v = Number(r.value);
        if (r.dataset.opt === 'size') { size = v; FS.prefs.laSize = v; return; }
        if (r.dataset.opt === 'feather') { feather = v; FS.prefs.laFeather = v; return; }
        if (!L) return;
        if (r.dataset.la) L.adj[r.dataset.la] = v; else if (r.dataset.shape) L[r.dataset.shape] = v;
        changed(true);
      });
      r.addEventListener('change', function () { if (r.dataset.opt) { FS.savePrefs(); return; } if (cur()) changed(); });
      r.addEventListener('dblclick', function () { if (r.dataset.opt) return; r.value = r.dataset.shape ? 50 : 0; r.dispatchEvent(new Event('input')); r.dispatchEvent(new Event('change')); });
    });
    $$('.num', box).forEach(function (n) {
      var r = $('#' + n.dataset.for, box);
      n.addEventListener('change', function () { var v = FS.clamp(Math.round(Number(n.value) || 0), Number(r.min), Number(r.max)); n.value = v; r.value = v; r.dispatchEvent(new Event('input')); r.dispatchEvent(new Event('change')); });
      n.addEventListener('keydown', function (e) { if (e.key === 'Enter') n.blur(); });
    });
    FS.on('doc', sync); FS.on('history', sync);

    /* ---------- the photo: shapes and painting ---------- */
    function ph() { var p = h.photo(); return p ? { p: p, d: p.doc, im: FS.img(p.src) } : null; }
    function scr(o, u1, v1, u2, v2) { var a = FS.imgToDoc(o.d, o.im, u1 * o.im.naturalWidth, v1 * o.im.naturalHeight), b = FS.imgToDoc(o.d, o.im, u2 * o.im.naturalWidth, v2 * o.im.naturalHeight); return Math.hypot(a.x - b.x, a.y - b.y); }
    function big(o) { return Math.max(o.im.naturalWidth, o.im.naturalHeight); }
    function handles(L, im) {
      var W = im.naturalWidth, H = im.naturalHeight, B = Math.max(W, H), a = (L.ang || 0) * Math.PI / 180;
      return [[L.u + Math.cos(a) * L.rx * B / W, L.v + Math.sin(a) * L.rx * B / H, 'rx'], [L.u - Math.sin(a) * L.ry * B / W, L.v + Math.cos(a) * L.ry * B / H, 'ry']];
    }
    /* a pointer on the photo; true when the open local took it (the editor then leaves the photo alone) */
    function ptr(kind, e, pt) {
      if (!active()) return false;
      var o = ph(), L = cur(); if (!o || !o.im || !L) return false;
      var hitR = 14 / h.scale();
      if (kind === 'down') {
        var u = FS.docToUV(o.d, o.im, pt.x, pt.y);
        if (L.type === 'brush') {
          var st = { r: +brushR(o.d, FS.photoMatrix(o.d, o.im), big(o)).toFixed(5), f: feather, er: tool === 'erase', p: [[+u.u.toFixed(4), +u.v.toFixed(4)]] };
          L.strokes.push(st); drag = { mode: 'paint', st: st };
        } else if (L.type === 'radial') {
          var hh = null; handles(L, o.im).forEach(function (x) { if (scr(o, x[0], x[1], u.u, u.v) < hitR) hh = x[2]; });
          var W = o.im.naturalWidth, H = o.im.naturalHeight, B = big(o), a = (L.ang || 0) * Math.PI / 180, du = (u.u - L.u) * W, dv = (u.v - L.v) * H;
          var lu = (du * Math.cos(a) + dv * Math.sin(a)) / (L.rx * B), lv = (-du * Math.sin(a) + dv * Math.cos(a)) / (L.ry * B);
          if (hh) drag = { mode: hh };
          else if (lu * lu + lv * lv <= 1) drag = { mode: 'move', du: u.u - L.u, dv: u.v - L.v };
          else { L.u = u.u; L.v = u.v; L.rx = L.ry = 0.01; drag = { mode: 'new' }; }
        } else {
          if (scr(o, L.u, L.v, u.u, u.v) < hitR) drag = { mode: 'p1' };
          else if (scr(o, L.u2, L.v2, u.u, u.v) < hitR) drag = { mode: 'p2' };
          else { L.u = L.u2 = u.u; L.v = L.v2 = u.v; drag = { mode: 'p2' }; }
        }
        h.render(true); return true;
      }
      if (kind === 'move') {
        cursor = pt;
        if (!drag) { if (L.type === 'brush') h.render(true); return true; }
        var u2 = FS.docToUV(o.d, o.im, pt.x, pt.y);
        if (drag.mode === 'paint') {
          var ps = drag.st.p, last = ps[ps.length - 1];
          if (scr(o, last[0], last[1], u2.u, u2.v) > 2 / h.scale()) ps.push([+u2.u.toFixed(4), +u2.v.toFixed(4)]);
        } else if (drag.mode === 'move') { L.u = u2.u - drag.du; L.v = u2.v - drag.dv; }
        else if (drag.mode === 'rx' || drag.mode === 'ry' || drag.mode === 'new') {
          var W2 = o.im.naturalWidth, H2 = o.im.naturalHeight, B2 = big(o), a2 = (L.ang || 0) * Math.PI / 180, du2 = (u2.u - L.u) * W2, dv2 = (u2.v - L.v) * H2;
          var lu2 = Math.abs(du2 * Math.cos(a2) + dv2 * Math.sin(a2)) / B2, lv2 = Math.abs(-du2 * Math.sin(a2) + dv2 * Math.cos(a2)) / B2;
          if (drag.mode === 'rx') L.rx = Math.max(0.01, lu2); else if (drag.mode === 'ry') L.ry = Math.max(0.01, lv2); else L.rx = L.ry = Math.max(0.01, Math.hypot(lu2, lv2));
        } else if (drag.mode === 'p1') { L.u = u2.u; L.v = u2.v; }
        else if (drag.mode === 'p2') { L.u2 = u2.u; L.v2 = u2.v; }
        h.render(true); return true;
      }
      if (kind === 'up') {
        if (!drag) return true;
        if (L.type === 'grad' && Math.hypot(L.u2 - L.u, L.v2 - L.v) < 0.01) L.v2 = Math.min(1, L.v + 0.3);
        if (L.type === 'radial' && drag.mode === 'new' && L.rx < 0.03) { L.rx = 0.2; L.ry = 0.24; }
        drag = null; h.commit(o.p); return true;
      }
      return false;
    }
    if (view) view.addEventListener('pointerleave', function () { if (cursor) { cursor = null; if (active()) h.render(true); } });

    /* ---------- what is drawn over the photo while a local is open ---------- */
    function overlay(ctx, p, sc) {
      if (!active() || p !== h.photo()) return;
      var L = cur(), im = FS.img(p.src); if (!L || !im) return;
      var d = p.doc, m = FS.photoMatrix(d, im), W = m.iw, H = m.ih, B = Math.max(W, H), u = 1 / (sc * m.s);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.scale(sc, sc);
      ctx.save();
      var fo = d.frame && FS.frameOf && FS.frameOf(d.frame, d); if (fo && fo.clip) { fo.clip(ctx, FS.hole(d)); ctx.clip(); }
      ctx.translate(m.x, m.y); ctx.rotate(m.r); ctx.scale(m.s * m.fh, m.s * m.fv); ctx.translate(-W / 2, -H / 2);
      if (q('.la-show').checked) { /* the mask in a soft red, from a small copy */
        var k = Math.min(1, 520 / B), mw = Math.max(1, Math.round(W * k)), mh = Math.max(1, Math.round(H * k)), key = mw + 'x' + mh + shapeKey(L);
        if (tintC.key !== key) {
          var M = FS.localMask(L, mw, mh), c = FS.canvas(mw, mh), x = c.getContext('2d');
          x.fillStyle = 'rgb(255,20,110)'; x.fillRect(0, 0, mw, mh); x.globalCompositeOperation = 'destination-in'; x.drawImage(M.c, 0, 0);
          tintC = { key: key, c: c };
        }
        ctx.globalAlpha = 0.55; ctx.drawImage(tintC.c, 0, 0, W, H); ctx.globalAlpha = 1;
      }
      ctx.restore();
      /* the handles in page space, so a flipped photo still shows them where they are */
      function at(uu, vv) { return FS.imgToDoc(d, im, uu * W, vv * H); }
      ctx.lineWidth = 1.5 / sc; ctx.strokeStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,.75)'; ctx.shadowBlur = 3 / sc;
      function dot(pt) { ctx.beginPath(); ctx.arc(pt.x, pt.y, 6 / sc, 0, Math.PI * 2); ctx.fillStyle = '#D6B77E'; ctx.fill(); ctx.stroke(); }
      function ring(k) { ctx.beginPath(); for (var i = 0; i <= 64; i++) { var t = i / 64 * Math.PI * 2, a = (L.ang || 0) * Math.PI / 180, ex = Math.cos(t) * L.rx * B * k, ey = Math.sin(t) * L.ry * B * k, pt = FS.imgToDoc(d, im, L.u * W + ex * Math.cos(a) - ey * Math.sin(a), L.v * H + ex * Math.sin(a) + ey * Math.cos(a)); if (i) ctx.lineTo(pt.x, pt.y); else ctx.moveTo(pt.x, pt.y); } ctx.stroke(); }
      if (L.type === 'radial') {
        ring(1); var f = (L.f == null ? 50 : L.f) / 100; if (f > 0.05) { ctx.setLineDash([6 / sc, 6 / sc]); ring(1 - f * 0.95); ctx.setLineDash([]); }
        handles(L, im).forEach(function (x) { dot(at(x[0], x[1])); }); dot(at(L.u, L.v));
      } else if (L.type === 'grad') {
        var a1 = at(L.u, L.v), a2 = at(L.u2, L.v2), dx = a2.x - a1.x, dy = a2.y - a1.y, len = Math.hypot(dx, dy) || 1, nx = -dy / len * Math.max(d.w, d.h) * 2, ny = dx / len * Math.max(d.w, d.h) * 2;
        [[a1.x, a1.y, []], [(a1.x + a2.x) / 2, (a1.y + a2.y) / 2, [6 / sc, 6 / sc]], [a2.x, a2.y, []]].forEach(function (l) { ctx.setLineDash(l[2]); ctx.beginPath(); ctx.moveTo(l[0] - nx, l[1] - ny); ctx.lineTo(l[0] + nx, l[1] + ny); ctx.stroke(); });
        ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(a1.x, a1.y); ctx.lineTo(a2.x, a2.y); ctx.stroke(); dot(a1); dot(a2);
      } else if (cursor) { /* the brush's size where the pointer is */
        var r = brushR(d, m, B) * B * m.s;
        ctx.strokeStyle = tool === 'erase' ? '#ff9a9a' : '#fff';
        ctx.beginPath(); ctx.arc(cursor.x, cursor.y, r, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([4 / sc, 4 / sc]); ctx.beginPath(); ctx.arc(cursor.x, cursor.y, r * (1 - feather / 100 * 0.45), 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }
    sync();
    return { ptr: ptr, overlay: overlay, done: done, sync: sync, active: active, box: box };
  };

  /* ---------- the classic studio: a section under the sliders of the edit pane ---------- */
  if (document.getElementById('sliders') && document.getElementById('view')) {
    var det = null;
    FS.studioLocal = FS.localPanel({
      id: 'la-st', canvas: document.getElementById('view'),
      mount: function (box) {
        var w = document.createElement('div'); w.className = 'ax la-wrap';
        w.innerHTML = '<details class="ax-sec" data-sec="local"' + ((FS.prefs.adjOpen || {}).local ? ' open' : '') + '><summary><span class="ax-t">🎯 התאמות מקומיות</span><i class="ax-mod" aria-hidden="true"></i></summary><div class="ax-b"></div></details>';
        $('.ax-b', w).appendChild(box); var s = document.getElementById('sliders'); s.parentNode.insertBefore(w, s.nextSibling);
        det = $('details', w);
        det.addEventListener('toggle', function () { var o = FS.prefs.adjOpen || {}; if (det.open) o.local = 1; else delete o.local; FS.prefs.adjOpen = o; FS.savePrefs(); if (!det.open && FS.studioLocal) FS.studioLocal.done(); });
      },
      mod: function (on) { if (det) det.classList.toggle('mod', on); },
      photo: function () { return FS.cur(); },
      scale: function () { return FS.viewScale || 1; },
      render: function (fast) { FS.render(fast); },
      commit: function () { FS.changed(); },
      shown: function () { var pane = $('[data-pane=adjust]'); return !!(pane && !pane.hidden && det && det.open && !document.body.classList.contains('mt-on')); }
    });
    $$('.tools [role=tab]').forEach(function (b) { b.addEventListener('click', function () { if (b.dataset.tab !== 'adjust') FS.studioLocal.done(); }); });
  }
})();
