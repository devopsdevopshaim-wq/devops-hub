/* 📱 The booth tablet over the hall's Wi-Fi (v288; the server is desktop/booth-lan.js, the tablet's page booth-tab.html).
   In the desktop program only. The owner turns it on in the booth's settings (⚙️, hold): a QR code for the tablet, which must be
   on the same Wi-Fi as this computer. The tablet is only a screen. Everything happens here: the guest's photo joins the studio's
   photos (with the event's magnet template, like the booth), the design is one of the owner's (up to 10, booth.js "🎯"), made on
   this computer's graphics card (the local engine, its fast model when installed) and, when that fails, by the cloud; the print
   goes out only after the guest approved the result on the tablet, at most the copies the owner allows.
   One design at a time (a queue), so two guests never fight over the graphics card. */
(function () {
  'use strict';
  var FS = window.FS, D = window.FSDesktop, L = D && D.boothLan;
  if (!FS || !L || !FS.booth) return;
  function ls(k, v) { try { if (v !== undefined) localStorage.setItem(k, v); return localStorage.getItem(k); } catch (e) { return null; } }
  function copiesMax() { var n = Number(ls('fs-tab-copies')); return n >= 1 && n <= 10 ? n : 2; }
  var S = {}, order = [], queue = Promise.resolve(), info = null, served = 0;

  function preview(p) {
    var r = FS.renderFull(p, Math.min(1, 1200 / Math.max(p.doc.w, p.doc.h)));
    return r.toDataURL('image/jpeg', 0.86);
  }
  function keep(sid, p) { S[sid] = { p: p, at: Date.now(), printed: 0 }; order.push(sid); while (order.length > 30) delete S[order.shift()]; }
  function b64File(b64, mime) {
    var bin = atob(String(b64 || '')), u8 = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return new File([u8], 'טאבלט ' + new Date().toLocaleTimeString(FS.locale || 'he-IL').replace(/:/g, '.') + '.jpg', { type: /^image\/(png|webp|jpeg)$/.test(mime) ? mime : 'image/jpeg' });
  }
  function design(p, d) {
    if (p.origSrc && FS.unstyle) FS.unstyle(p);
    p.doc.photo.style = null;
    if (!d) return Promise.resolve();
    var local = FS.localAI && FS.localAI.isReady && FS.localAI.isReady();
    FS.aiBatch && FS.aiBatch(true);
    /* the graphics card here first (no internet needed, seconds with the fast model), the cloud when it fails */
    var job = local ? FS.restyle(p, d.prompt, 'local').catch(function (e) { if (/lost|extra|not-same/.test(String(e && e.message))) throw e; return FS.restyle(p, d.prompt); }) : FS.restyle(p, d.prompt);
    return job.then(function (r) { FS.aiBatch && FS.aiBatch(false); return r; }, function (e) { FS.aiBatch && FS.aiBatch(false); throw e; });
  }
  function why(e) {
    var m = String(e && e.message || '');
    return /lost|extra|not-same/.test(m) ? 'people' : /offline|network|fetch/i.test(m) ? 'offline' : 'failed';
  }

  /* did it really go to the printer? doPrint says nothing back; the studio's 'print-job' (sent only after the sheets went out)
     does. → 'ok', 'failed' (it ended without one) or 'wait' (45 s without an end: a question or a jam on the computer) */
  var waiting = [];
  FS.on('print-job', function (plan) {
    waiting.slice().forEach(function (w) { if (((plan && plan.pages) || []).some(function (pg) { return pg.some(function (it) { return it.p === w.p; }); })) w.end('ok'); });
  });
  function sent(p, n) {
    return new Promise(function (done) {
      var w = { p: p, end: function (r) { var i = waiting.indexOf(w); if (i < 0) return; waiting.splice(i, 1); clearTimeout(t); done(r); } };
      var t = setTimeout(function () { w.end('wait'); }, 45000); waiting.push(w);
      Promise.resolve().then(function () { return FS.booth.printPhoto(p, n, true); }).then(function () { w.end('failed'); }, function () { w.end('failed'); });
    });
  }

  var OPS = {
    config: function () {
      return { ok: true, designs: FS.booth.picks().map(function (d, i) { return { i: i, label: window.FS_T ? FS_T(d.label) : d.label, icon: d.icon }; }), copiesMax: copiesMax(),
        lang: (FS.i18n && (typeof FS.i18n.lang === 'function' ? FS.i18n.lang() : FS.i18n.lang)) || 'he', local: !!(FS.localAI && FS.localAI.isReady && FS.localAI.isReady()) };
    },
    photo: function (o) {
      if (!o.b64) return { ok: false, error: 'no-photo' };
      return FS.addPhotoFile(b64File(o.b64, o.mime)).then(function (p) {
        p.booth = true; p.tablet = true; p.copies = 1; FS.booth.fitSize(p); if (FS.buildStrip) FS.buildStrip();
        var sid = Math.random().toString(36).slice(2, 12); keep(sid, p);
        return { ok: true, sid: sid, preview: preview(p) };
      });
    },
    design: function (o) {
      var s = S[o.sid]; if (!s) return { ok: false, error: 'gone' };
      var l = FS.booth.picks(), d = o.i === -1 || o.i === undefined ? null : l[Number(o.i)];
      if (o.i !== -1 && o.i !== undefined && !d) return { ok: false, error: 'design' };
      var t0 = Date.now();
      var run = queue.then(function () { return design(s.p, d); });
      queue = run.catch(function () {});
      return run.then(function () { s.p.cache = {}; if (FS.snap) FS.snap(s.p); s.design = d ? d.label : ''; return { ok: true, preview: preview(s.p), ms: Date.now() - t0 }; },
        function (e) { if (s.p.origSrc && FS.unstyle) FS.unstyle(s.p); s.p.cache = {}; return { ok: false, error: why(e), preview: preview(s.p) }; });
    },
    print: function (o) {
      var s = S[o.sid]; if (!s) return { ok: false, error: 'gone' };
      if (s.printed) return { ok: false, error: 'printed' };
      /* without a chosen printer the computer would open its print window, with nobody there to press it */
      if (!FS.booth.printer()) { FS.toast && FS.toast('📱 הטאבלט: אין מדפסת נבחרת. בוחרים מדפסת בתוכנה.', 9000); return { ok: false, error: 'wait' }; }
      var n = Math.max(1, Math.min(copiesMax(), Number(o.copies) || 1));
      s.printed = n;
      return sent(s.p, n).then(function (r) {
        /* failed: the guest may try again; no answer yet (a printer question is open on the computer): not again, so nothing prints twice */
        if (r === 'failed') s.printed = 0;
        if (r !== 'ok') { FS.toast && FS.toast('📱 הטאבלט: ההדפסה מחכה. בודקים את המדפסת.', 9000); return { ok: false, error: r === 'failed' ? 'printer' : 'wait' }; }
        served++; FS.toast && FS.toast('📱 הטאבלט: ' + n + (n > 1 ? ' תמונות' : ' תמונה') + (s.design ? ' · ' + s.design : '') + ' להדפסה', 4000);
        paint(); return { ok: true, copies: n };
      });
    },
    retake: function (o) {
      var s = S[o.sid]; if (!s) return { ok: true };
      if (!s.printed && FS.state && FS.removePhoto) { var i = FS.state.photos.indexOf(s.p); if (i >= 0) FS.removePhoto(i); }
      delete S[o.sid]; return { ok: true };
    }
  };
  L.onRequest(function (op, data) { var f = OPS[op]; return f ? Promise.resolve(f(data || {})) : { ok: false, error: 'op' }; });

  /* the settings card inside the booth's ⚙️ */
  function qr(url) {
    var go = function () { var Q = window.qrcode(0, 'M'); Q.addData(url); Q.make(); return Q.createDataURL(6, 2); };
    if (window.qrcode) return Promise.resolve(go());
    return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = 'vendor/qrcode.js'; s.onload = function () { try { ok(go()); } catch (e) { no(e); } }; s.onerror = no; document.head.appendChild(s); });
  }
  function paint() {
    var box = FS.booth.settingsBox(); if (!box) return; box.hidden = false;
    var on = info && info.on, url = on && info.urls && info.urls[0];
    box.innerHTML = '<h3>📱 טאבלט בעמדה (Wi-Fi)</h3>' +
      '<p class="bo-sethint">האורח מצטלם ומעצב בטאבלט, והעיצוב וההדפסה נעשים במחשב הזה. הטאבלט והמחשב צריכים להיות על אותה רשת Wi-Fi. ההדפסה יוצאת רק אחרי שהאורח מאשר את התוצאה.</p>' +
      (FS.booth.printer() ? '' : '<p class="bo-sethint">⚠️ אין מדפסת נבחרת. בוחרים מדפסת בתוכנה לפני שהאורחים מתחילים.</p>') +
      (on ? (url ? '<div class="bo-tabqr"><img id="bo-tabqrimg" alt="QR"><div><p class="bo-sethint">סורקים במצלמה של הטאבלט, או מקלידים בדפדפן:</p><code>' + FS.esc(url) + '</code>' +
          (info.urls.length > 1 ? '<p class="bo-sethint">כתובות נוספות (אם הראשונה לא נפתחת): ' + info.urls.slice(1).map(function (u) { return '<code>' + FS.esc(u) + '</code>'; }).join(' ') + '</p>' : '') + '</div></div>'
          : '<p class="bo-sethint">⚠️ המחשב לא מחובר לרשת. מחברים ל־Wi-Fi של האולם ולוחצים שוב.</p>') +
        '<p class="bo-tabst">' + (info.seen ? '✅ הטאבלט מחובר' : '⏳ מחכה לטאבלט…') + (served ? ' · ' + served + ' הדפסות' : '') + '</p>'
        : '') +
      '<label class="bo-setf">🧾 עד כמה עותקים אורח יכול להדפיס<select id="bo-tabcopies">' + [1, 2, 3, 4, 5, 6, 8, 10].map(function (k) { return '<option' + (k === copiesMax() ? ' selected' : '') + '>' + k + '</option>'; }).join('') + '</select></label>' +
      '<div class="bo-setrow"><button type="button" class="bo-big' + (on ? '' : ' primary') + '" id="bo-tabgo">' + (on ? '⏹️ לכבות את הטאבלט' : '📱 להפעיל טאבלט') + '</button></div>' +
      (on ? '<p class="bo-sethint">בפעם הראשונה Windows שואל אם לאפשר לתוכנה ברשת: מאשרים "רשתות פרטיות". ⚡ למהירות: במנוע ה־AI המקומי בוחרים "מהיר".</p>' : '');
    if (url) qr(url).then(function (src) { var im = document.getElementById('bo-tabqrimg'); if (im) im.src = src; }, function () {});
    var sel = document.getElementById('bo-tabcopies'); if (sel) sel.addEventListener('change', function () { ls('fs-tab-copies', sel.value); });
    document.getElementById('bo-tabgo').addEventListener('click', function () {
      (on ? L.stop() : L.start()).then(function (r) { info = r; ls('fs-tab-on', r && r.on ? '1' : '0'); ls('fs-tab-key', r && r.on ? r.key : ''); paint(); }, function () { FS.toast('לא הצלחתי להפעיל את הטאבלט. סוגרים ופותחים את התוכנה ומנסים שוב.', 5000); });
    });
  }
  /* the card is drawn when the settings open, and refreshed while they are open (the "connected" line) */
  document.addEventListener('pointerdown', function (e) { if (e.target.closest && e.target.closest('#bo-gear')) setTimeout(function () { L.info().then(function (r) { info = r; paint(); }); }, 1100); }, true);
  setInterval(function () { var box = FS.booth.settingsBox(); if (box && !box.hidden && box.offsetParent && info && info.on) L.info().then(function (r) { var was = info.seen; info = r; if (r.seen !== was) paint(); }); }, 3000);
  /* on again after a restart of the program, when it was on, with the same key: the tablet's page goes on working (turning it
     off by hand makes a new key next time, so an old QR code stops working) */
  if (ls('fs-tab-on') === '1') L.start(ls('fs-tab-key') || '').then(function (r) { info = r; if (r && r.key) ls('fs-tab-key', r.key); }, function () {});
})();
