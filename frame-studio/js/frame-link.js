/* 🔗 The customer designs the event's frame alone (v289): the studio's side of my-frame.html (server: cloudflare/src/framelink.mjs).
   One window with three tabs: the frames that came back, under each customer's name; the library (upload by category, or take
   from the program's own frames); and the link to send. Every signed-in studio has its own library and link. FS.frameLink.open(tab). */
(function () {
  'use strict';
  var FS = window.FS; if (!FS || !FS.dialog || !FS.account) return;
  var ACC = FS.account, esc = FS.esc, CATS = ['חתונה', 'בר מצווה', 'בת מצווה', 'ברית', 'חינה', 'יום הולדת', 'אירוע חברה', 'כללי'];
  var M = null, tab = 'got', cat = 'חתונה', body = null, fresh = 0;
  var PAGE = window.FSDesktop || /^(localhost|127\.)/.test(location.hostname) ? 'https://devopsdevopshaim-wq.github.io/devops-hub/frame-studio/my-frame.html' : new URL('my-frame.html', location.href).href.split(/[?#]/)[0];
  function $(s) { return body && body.querySelector(s); }
  function err(r) { return r.error === 'signed-out' ? 'צריך להיכנס לחשבון' : r.error === 'too-many' ? 'הספרייה מלאה (150 מסגרות)' : r.error === 'offline' ? 'אין חיבור לאינטרנט' : ACC.msg(r); }
  function call(a, d, quiet) { return ACC.call(a, d).then(function (r) { if (r.ok) { if (r.frames) M = Object.assign({ thumbs: (M && M.thumbs) || {} }, r); badge(); } else if (!quiet) FS.toast('⚠️ ' + err(r), 6000); return r; }); }
  function badge() { if (M) fresh = M.got.filter(function (g) { return !g.done; }).length; var b = document.getElementById('hm-fl-n'); if (b) { b.hidden = !fresh; b.textContent = fresh; } }
  function url(n, p) { var h = new URLSearchParams(); if (n) h.set('n', n); if (p) h.set('p', p); return PAGE + '?k=' + M.key + (String(h) ? '#' + h : ''); }
  function wa(phone, text) { var n = String(phone || '').replace(/[^\d+]/g, ''); n = n[0] === '+' ? n.slice(1) : n.replace(/^0/, '972'); return 'https://wa.me/' + n + (text ? '?text=' + encodeURIComponent(text) : ''); }
  function go(u) { window.open(u, '_blank', 'noopener'); }
  function dateOf(d) { return d ? d.split('-').reverse().join('.') : ''; }

  function open(t) {
    tab = t || tab; body = FS.dialog('🔗 מסגרות מלקוחות', '<div class="fl"><p class="hint">טוען…</p></div>', true);
    if (!ACC.signedIn()) { $('.fl').innerHTML = '<p>צריך להיכנס לחשבון כדי שהספרייה והקישור יהיו שלכם.</p>'; return; }
    call('fl-mine').then(function (r) { if (!$('.fl')) return; if (!r.ok) { $('.fl').innerHTML = '<p>⚠️ ' + esc(err(r)) + '</p>'; return; } if (!t && !M.frames.length) tab = 'lib'; draw(); });
  }
  function draw() {
    var box = $('.fl'); if (!box) return;
    box.innerHTML = '<div class="fl-tabs" role="tablist">' + [['got', '📥 התקבלו' + (fresh ? ' (' + fresh + ')' : '')], ['lib', '🖼️ ספריית המסגרות'], ['send', '📤 שליחת קישור']].map(function (x) { return '<button role="tab" class="btn' + (tab === x[0] ? ' primary' : '') + '" data-t="' + x[0] + '" aria-selected="' + (tab === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div><div class="fl-b"></div>';
    box.querySelectorAll('[data-t]').forEach(function (b) { b.addEventListener('click', function () { tab = b.dataset.t; draw(); }); });
    ({ got: got, lib: lib, send: send })[tab]($('.fl-b'));
  }

  /* ---------- 📥 what came back ---------- */
  function got(el) {
    if (!M.got.length) { el.innerHTML = '<p class="empty">עוד לא התקבלו מסגרות. שולחים קישור ללקוח, וכשהלקוח מאשר המסגרת מופיעה כאן וגם נשלחת למייל.</p>'; return; }
    el.innerHTML = M.got.map(function (g) {
      return '<article class="fl-g' + (g.done ? ' done' : '') + '" data-id="' + esc(g.id) + '"><div class="fl-pv"></div><div><h4>' + esc(g.name) + (g.n > 1 ? ' <small>גרסה ' + g.n + '</small>' : '') + '</h4><p><bdi dir="ltr">' + esc(g.phone) + '</bdi>' + (g.email ? ' · <bdi dir="ltr">' + esc(g.email) + '</bdi>' : '') + (g.date ? ' · ' + dateOf(g.date) : '') + '</p><p class="fl-tx">' + g.texts.map(esc).join('<br>') + '</p>' + (g.note ? '<p>💬 ' + esc(g.note) + '</p>' : '') +
        '<div class="fl-a"><button class="btn primary small" data-a="use">➕ לתוכנה</button><button class="btn small" data-a="png">⬇️ קובץ להדפסה</button><button class="btn small" data-a="wa">💬 וואטסאפ</button><button class="btn small" data-a="done">' + (g.done ? '↩ לא טופל' : '✔ טופל') + '</button><button class="btn small danger" data-a="del" aria-label="מחיקה">🗑</button></div></div></article>';
    }).join('');
    /* the previews one after another, as they come into view */
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (!e.isIntersecting) return; io.unobserve(e.target); ACC.call('fl-got', { id: e.target.dataset.id }).then(function (r) { if (r.ok) { var i = new Image(); i.alt = ''; i.src = 'data:image/jpeg;base64,' + r.preview; e.target.querySelector('.fl-pv').appendChild(i); } }); }); });
    el.querySelectorAll('.fl-g').forEach(function (a) {
      io.observe(a); var g = M.got.filter(function (x) { return x.id === a.dataset.id; })[0], name = 'מסגרת · ' + g.name;
      a.querySelectorAll('[data-a]').forEach(function (b) { b.addEventListener('click', function () {
        var k = b.dataset.a;
        if (k === 'wa') return go(wa(g.phone));
        if (k === 'done') return call('fl-done', { id: g.id, done: !g.done }).then(draw);
        if (k === 'del') { if (confirm('למחוק את המסגרת של ' + g.name + '?')) call('fl-remove', { id: g.id }).then(draw); return; }
        b.disabled = true; call('fl-got', { id: g.id }).then(function (r) {
          b.disabled = false; if (!r.ok) return; var src = 'data:image/png;base64,' + r.png;
          if (k === 'png') { var l = document.createElement('a'); l.href = src; l.download = 'מסגרת-' + g.name.replace(/[\\/:*?"<>|\s]+/g, '-') + '.png'; l.click(); return; }
          return FS.loadImg(src).then(function (im) {
            /* with a window for a photo: one of "my frames"; a full page (words on a background): a picture ready to print */
            if (FS.detectHole(im)) return FS.addUserFrame(src, name).then(function () { FS.emit('frames'); FS.toast('✔ נוספה ל"המסגרות שלי"', 5000); });
            return fetch(src).then(function (x) { return x.blob(); }).then(function (bl) { FS.addFiles([new File([bl], name + '.png', { type: 'image/png' })]); FS.toast('✔ נוספה לתמונות, מוכנה להדפסה', 5000); });
          });
        });
      }); });
    });
  }

  /* ---------- 🖼️ the library ---------- */
  function lib(el) {
    var cs = M.frames.map(function (f) { return f.cat; }).concat(CATS).filter(function (c, i, a) { return a.indexOf(c) === i; });
    el.innerHTML = '<div class="fl-up"><label>קטגוריה<input id="fl-cat" list="fl-cats" maxlength="30" value="' + esc(cat) + '"><datalist id="fl-cats">' + cs.map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') + '</datalist></label>' +
      '<label class="btn primary">⬆️ העלאת מסגרות<input type="file" id="fl-file" accept="image/png,image/jpeg,image/webp" multiple hidden></label><button class="btn" id="fl-own">🧲 מהמסגרות של התוכנה</button></div>' +
      '<p class="hint">גודל 10×15, עומד או שוכב. PNG עם חלון שקוף מקבל תמונה, ותמונה מלאה היא דף רקע לכיתוב.</p><div id="fl-pick" hidden></div>' +
      (M.frames.length ? M.frames.map(function (f) { return f.cat; }).filter(function (c, i, a) { return a.indexOf(c) === i; }).map(function (c) {
        return '<h4>' + esc(c) + '</h4><div class="fl-grid">' + M.frames.filter(function (f) { return f.cat === c; }).map(function (f) { return '<figure class="' + (f.hidden ? 'off' : '') + '" data-id="' + esc(f.id) + '"><img alt="" src="' + esc(M.thumbs[f.id] || '') + '"><input class="fl-nm" value="' + esc(f.name) + '" maxlength="40" aria-label="שם המסגרת"><div><button class="btn small" data-a="hide">' + (f.hidden ? '👁 להציג' : '🙈 להסתיר') + '</button><button class="btn small danger" data-a="del" aria-label="מחיקה">🗑</button></div></figure>'; }).join('') + '</div>';
      }).join('') : '<p class="empty">הספרייה ריקה. מעלים מסגרות, או בוחרים מהמסגרות של התוכנה.</p>');
    $('#fl-cat').addEventListener('change', function () { cat = this.value.trim() || 'כללי'; });
    $('#fl-cat').addEventListener('focus', function () { this.select(); });
    $('#fl-file').addEventListener('change', function () { var fs = Array.prototype.slice.call(this.files); this.value = ''; cat = $('#fl-cat').value.trim() || 'כללי'; upload(fs.map(function (f) { return { name: f.name.replace(/\.\w+$/, ''), get: function () { var u = URL.createObjectURL(f); return raw(u); } }; })); });
    $('#fl-own').addEventListener('click', own);
    el.querySelectorAll('figure').forEach(function (f) {
      var id = f.dataset.id, x = M.frames.filter(function (y) { return y.id === id; })[0];
      f.querySelector('.fl-nm').addEventListener('change', function () { call('fl-set', { id: id, name: this.value }); });
      f.querySelector('[data-a=hide]').addEventListener('click', function () { call('fl-set', { id: id, hidden: !x.hidden }).then(draw); });
      f.querySelector('[data-a=del]').addEventListener('click', function () { if (confirm('למחוק את "' + x.name + '" מהספרייה?')) call('fl-del', { id: id }).then(draw); });
    });
  }
  function raw(u) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = u; }); }
  function b64(c, type, q) { return new Promise(function (ok) { c.toBlob(function (b) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.readAsDataURL(b); }, type, q); }); }
  /* onto a 10×15 page at 300 dpi: a close shape is fitted to it, another shape is cut to fill it (and said so) */
  function page(im) {
    var w0 = im.naturalWidth || im.width, h0 = im.naturalHeight || im.height, land = w0 > h0, W = land ? 1772 : 1181, H = land ? 1181 : 1772, c = FS.canvas(W, H), x = c.getContext('2d'), off = Math.abs(w0 / h0 / (W / H) - 1);
    x.imageSmoothingQuality = 'high'; if (off < 0.13) x.drawImage(im, 0, 0, W, H); else { var s = Math.max(W / w0, H / h0); x.drawImage(im, (W - w0 * s) / 2, (H - h0 * s) / 2, w0 * s, h0 * s); }
    return { c: c, land: land, cut: off >= 0.13 };
  }
  function upload(list) {
    var i = 0, good = 0, cut = 0, stop = false, last = null;
    function next() {
      if (i >= list.length || stop) { FS.busy(); if (good) FS.toast('✔ נוספו ' + good + ' מסגרות לקטגוריה ' + cat + (cut ? ' · ' + cut + ' נחתכו לצורת 10×15, כדאי לבדוק' : ''), 7000); if (last && !stop) FS.toast('⚠️ ' + last, 7000); draw(); return; }
      var it = list[i++]; FS.busy('⬆️ מעלה מסגרת ' + i + ' מתוך ' + list.length);
      return it.get().then(function (im) {
        var p = page(im), t = FS.canvas(p.land ? 360 : 240, p.land ? 240 : 360); t.getContext('2d').drawImage(p.c, 0, 0, t.width, t.height);
        return Promise.all([b64(p.c, 'image/webp', 0.93), b64(t, 'image/webp', 0.8)]).then(function (r) { return r[0].length < 4100000 ? r : b64(p.c, 'image/webp', 0.75).then(function (u) { return [u, r[1]]; }); }).then(function (r) {
          return call('fl-add', { name: it.name.slice(0, 40), cat: cat, land: p.land, data: r[0].split(',')[1], thumb: r[1] }, true).then(function (z) { if (z.ok) { M.thumbs[z.id] = r[1]; good++; if (p.cut) cut++; } else { stop = true; FS.toast('⚠️ ' + err(z), 7000); } });
        });
      }).catch(function () { last = 'קובץ שלא נפתח: ' + it.name; }).then(next);
    }
    if (list.length) next();
  }
  /* the program's own frames and the owner's "my frames": a tick on each, and up they go */
  function own() {
    var el = $('#fl-pick'); if (!el.hidden) { el.hidden = true; return; } el.hidden = false; cat = $('#fl-cat').value.trim() || 'כללי';
    FS.store.all('frames').catch(function () { return []; }).then(function (mine) {
      var all = (mine || []).map(function (f) { return { name: f.name, get: function () { return raw(f.src); } }; }).concat(FS.GEN_FRAMES.map(function (f) { return { name: f.name, get: function () { var c = FS.canvas(1181, 1772); f.draw(c.getContext('2d'), 1181, 1772, f.color, 1); return Promise.resolve(c); } }; }));
      el.innerHTML = '<div class="fl-grid pick"></div><button class="btn primary" id="fl-addown" disabled>הוספת המסומנות לספרייה</button>'; var g = el.firstChild;
      all.forEach(function (f) { var b = document.createElement('button'); b.type = 'button'; b.className = 'fl-p'; b.setAttribute('aria-pressed', 'false'); g.appendChild(b); f.get().then(function (im) { var w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, c = FS.canvas(120, Math.round(120 * h / w)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); b.appendChild(c); var s = document.createElement('small'); s.textContent = f.name; b.appendChild(s); }).catch(function () { b.remove(); });
        b.addEventListener('click', function () { f.on = !f.on; b.classList.toggle('on', f.on); b.setAttribute('aria-pressed', String(f.on)); $('#fl-addown').disabled = !all.some(function (x) { return x.on; }); }); });
      $('#fl-addown').addEventListener('click', function () { cat = $('#fl-cat').value.trim() || 'כללי'; upload(all.filter(function (x) { return x.on; })); });
    });
  }

  /* ---------- 📤 the link ---------- */
  function send(el) {
    var n = M.frames.filter(function (f) { return !f.hidden; }).length;
    el.innerHTML = (n ? '' : '<p class="fl-warn">⚠️ הספרייה ריקה, והלקוח לא יראה מסגרות. מוסיפים קודם מסגרות.</p>') + '<div class="fl-send"><div>' +
      '<label>שם העסק (הלקוח רואה אותו)<input id="fl-biz" maxlength="60" value="' + esc(M.biz || (FS.business && FS.business.name) || '') + '"></label><label>שם הלקוח<input id="fl-n" maxlength="60"></label><label>טלפון הלקוח<input id="fl-ph" type="tel" dir="ltr" maxlength="24"></label>' +
      '<div class="fl-a"><button class="btn primary" id="fl-wa">💬 שליחה בוואטסאפ</button><button class="btn" id="fl-copy">🔗 העתקת הקישור</button><button class="btn" id="fl-see">👁 כך הלקוח רואה</button></div>' +
      '<p class="hint">הלקוח בוחר מסגרת, כותב מה שרוצה ואיפה שרוצה, ומאשר. בלי הרשמה ובלי סיסמה.</p><button class="btn small" id="fl-new">🔄 החלפת הקישור</button></div><div id="fl-qr"></div></div>';
    var biz = $('#fl-biz'); function saveBiz() { return biz.value.trim() === (M.biz || '') ? Promise.resolve() : call('fl-biz', { biz: biz.value }); }
    function link() { return url($('#fl-n').value.trim(), $('#fl-ph').value.trim()); }
    biz.addEventListener('change', saveBiz);
    $('#fl-wa').addEventListener('click', function () { var name = $('#fl-n').value.trim(); go(wa($('#fl-ph').value, (FS.lang && FS.lang !== 'he' ? '👋' : 'היי') + (name ? ' ' + name : '') + (window.FS_T || String)('! כאן מעצבים את המסגרת לאירוע: בוחרים מסגרת, מוסיפים את הכיתוב שלכם ומאשרים.') + '\n' + link())); saveBiz(); });
    $('#fl-copy').addEventListener('click', function () { var u = link(); saveBiz(); navigator.clipboard.writeText(u).then(function () { FS.toast('🔗 הקישור הועתק'); }, function () { window.prompt('🔗', u); }); });
    $('#fl-see').addEventListener('click', function () { saveBiz(); go(url()); });
    $('#fl-new').addEventListener('click', function () { if (confirm('הקישור הקודם יפסיק לעבוד אצל כל מי שקיבל אותו. להחליף?')) call('fl-newkey').then(draw); });
    Promise.resolve(FS.qrCanvas ? FS.qrCanvas(url(), 320) : null).then(function (c) { var q = $('#fl-qr'); if (c && q) { q.innerHTML = ''; q.appendChild(c); } }, function () {});
  }

  /* a new frame from a customer: counted a little after the start and every ten minutes */
  function watch() { if (!ACC.signedIn() || navigator.onLine === false) return; ACC.call('fl-count').then(function (r) { if (!r.ok) return; if (r.fresh > fresh) FS.toast('🖼️ מסגרת חדשה מלקוח מחכה: מסך הבית ← "מסגרות מלקוחות"', 8000); fresh = r.fresh; var b = document.getElementById('hm-fl-n'); if (b) { b.hidden = !fresh; b.textContent = fresh; } }); }
  setTimeout(watch, 12000); setInterval(watch, 600000);
  FS.frameLink = { open: open };
})();
