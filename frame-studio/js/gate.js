/* The studio opens for the owner (the admin's sign-in) or for someone with a studio licence: their email and personal activation
   code, which the server binds to one computer. The page starts hidden (body.gated). A device already signed in opens at once,
   even with no internet at an event (a licence checked in the last 7 days), and the server's word is checked in the background:
   a revoked licence, or one moved to another computer, closes the studio. */
(function () {
  'use strict';
  var FS = window.FS || {}, ACC = FS.account, LIC = FS.license, body = document.body, tab = 'trial', typed = { e: '', c: '', n: '', p: '' }, trialStep = 'details', mailFailed = false;
  var WA = '972544979771';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function unlock(kind) {
    body.classList.remove('gated'); var g = document.getElementById('gate'); if (g) g.remove();
    /* a licence holder gets the studio itself; the owner's business screens stay the owner's */
    body.classList.toggle('studio-licensed', kind === 'license');
  }
  /* the trial's code: to the email; when the email can't go out the owner sends it by WhatsApp (he sees it in the admin) */
  function sendCode() {
    LIC.trialCode(typed.n, typed.e, typed.p).then(function (r) {
      if (r.ok || r.error === 'mail-failed') { mailFailed = r.error === 'mail-failed'; trialStep = 'code'; lock(mailFailed ? '' : '📩 הקוד נשלח.'); return; }
      lock(ACC ? ACC.msg(r) : 'שגיאה');
    });
  }
  function lock(note) {
    body.classList.add('gated');
    var g = document.getElementById('gate');
    if (!g) {
      g = document.createElement('div'); g.id = 'gate'; g.setAttribute('role', 'dialog'); g.setAttribute('aria-modal', 'true'); g.setAttribute('aria-labelledby', 'gate-title');
      body.appendChild(g);
    }
    g.innerHTML = '<div class="gate-card"><p class="gate-eyebrow">אופטימוס</p><h1 id="gate-title">' + ({ trial: 'מנסים את אופטימוס בחינם', license: 'הפעלת הסטודיו' }[tab] || 'כניסת בעל העסק') + '</h1>' +
      '<div class="gate-tabs" role="tablist"><button role="tab" data-t="trial" aria-selected="' + (tab === 'trial') + '">🎁 ניסיון חינם</button><button role="tab" data-t="license" aria-selected="' + (tab === 'license') + '">🔑 קוד הפעלה</button><button role="tab" data-t="admin" aria-selected="' + (tab === 'admin') + '">🔐 מנהל</button></div>' +
      (tab === 'trial' && trialStep === 'code'
        ? '<p class="gate-lead">שלחנו קוד בן 6 ספרות למייל <b dir="ltr">' + esc(typed.e) + '</b> (בודקים גם בספאם ובקידומי מכירות). מזינים אותו כאן.</p><div class="acc">' +
          '<label>קוד אימות<input id="tr-code" dir="ltr" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="••••••"></label>' +
          '<label class="gate-agree"><input type="checkbox" id="tr-agree"> קראתי ואני מסכים/ה ל<a href="agreement.html" target="_blank" rel="noopener">הסכם השימוש</a></label>' +
          '<button class="btn" id="tr-ok">✔ אימות וכניסה</button><p class="acc-note" id="tr-note" role="status">' + esc(note || '') + '</p></div>' +
          (mailFailed ? '<p class="gate-lead small">📵 המייל לא יצא כרגע. <a target="_blank" rel="noopener" href="https://wa.me/' + WA + '?text=' + encodeURIComponent('שלום, נרשמתי לניסיון של אופטימוס ולא קיבלתי קוד. ' + typed.n + ' · ' + typed.p + ' · ' + typed.e) + '">שולחים לחיים בוואטסאפ</a> והוא שולח את הקוד בוואטסאפ.</p>' : '<p class="gate-lead small">לא הגיע? <a href="#" id="tr-again">שליחה מחדש</a> · <a href="#" id="tr-back">תיקון הפרטים</a> · <a target="_blank" rel="noopener" href="https://wa.me/' + WA + '?text=' + encodeURIComponent('שלום, נרשמתי לניסיון של אופטימוס ולא קיבלתי קוד. ' + typed.n + ' · ' + typed.p + ' · ' + typed.e) + '">קבלת הקוד בוואטסאפ</a></p>')
        : tab === 'trial'
        ? '<p class="gate-lead">כל האפשרויות פתוחות ל־2 אירועים או 30 יום, מה שמגיע אחרון. בלי סיסמה ובלי כרטיס אשראי: נרשמים עם הפרטים, מאמתים בקוד שמגיע למייל ונכנסים.</p><div class="acc">' +
          '<label>שם מלא<input id="tr-name" autocomplete="name" placeholder="שם פרטי ושם משפחה"></label><label>טלפון<input id="tr-phone" type="tel" dir="ltr" autocomplete="tel" placeholder="' + ((document.documentElement.lang || 'he') === 'he' ? '05X-XXXXXXX' : '+XX XXX XXX XXXX') + '"></label><label>מייל<input id="tr-email" type="email" dir="ltr" autocomplete="email"></label>' +
          '<button class="btn" id="tr-go">📩 שליחת קוד אימות</button><p class="acc-note" id="tr-note" role="status">' + esc(note || '') + '</p></div>' +
          '<p class="gate-lead small">ניסיון אחד לכל מחשב. כבר קניתם? עוברים ל"🔑 קוד הפעלה".</p>'
        : tab === 'license'
        ? '<p class="gate-lead">מזינים את המייל ואת קוד ההפעלה האישי שקיבלתם. הקוד עובד במחשב אחד בלבד.</p><div class="acc">' +
          '<label>מייל<input id="lic-email" type="email" dir="ltr" autocomplete="email"></label><label>קוד הפעלה<input id="lic-code" dir="ltr" autocomplete="off" spellcheck="false" placeholder="FS-XXXX-XXXX-XXXX-XXXX"></label>' +
          '<label class="gate-agree"><input type="checkbox" id="lic-agree"> קראתי ואני מסכים/ה ל<a href="agreement.html" target="_blank" rel="noopener">הסכם הרכישה והשימוש</a></label>' +
          '<button class="btn" id="lic-go">הפעלה</button><p class="acc-note" id="lic-note" role="status">' + esc(note || '') + '</p></div>' +
          '<p class="gate-lead small">אין לכם קוד? פונים לחיים: <a href="https://wa.me/972544979771" target="_blank" rel="noopener">וואטסאפ 054-4979771</a></p>'
        : '<p class="gate-lead">נכנסים עם המייל והסיסמה של מסך הניהול.</p><div id="gate-box"></div>') +
      '<button type="button" class="gate-back gate-install">📲 התקנה כאפליקציה בטלפון</button>' +
      '<a class="gate-back" href="./">← לאתר העסק</a></div>';
    g.querySelector('.gate-install').addEventListener('click', function () { if (window.FS && FS.installHelp) FS.installHelp('אופטימוס'); });
    Array.prototype.forEach.call(g.querySelectorAll('[data-t]'), function (b) { b.addEventListener('click', function () { tab = b.dataset.t; lock(); }); });
    if (tab === 'admin') {
      if (!ACC) { document.getElementById('gate-box').innerHTML = '<p class="gate-lead">אין חיבור לשרת הכניסה. בודקים אינטרנט ומרעננים.</p>'; return; }
      ACC.form(document.getElementById('gate-box'), { adminOnly: true, note: note || '', done: function (s) { if (s && s.role === 'admin') unlock('admin'); else lock('הכניסה הזאת לבעל העסק בלבד.'); } });
      return;
    }
    if (tab === 'trial' && trialStep === 'code') {
      var tc = document.getElementById('tr-code'), tok = document.getElementById('tr-ok');
      var verify = function () {
        var c = String(tc.value || '').replace(/\D/g, '');
        if (c.length !== 6) { document.getElementById('tr-note').textContent = 'קוד בן 6 ספרות.'; return; }
        if (!document.getElementById('tr-agree').checked) { document.getElementById('tr-note').textContent = 'מסמנים את האישור להסכם השימוש.'; return; }
        tok.disabled = true; tok.textContent = '…';
        LIC.trialVerify(typed.e, c).then(function (r) {
          if (r.ok) { trialStep = 'details'; unlock('license'); if (FS.toast) FS.toast(r.plan && r.plan.tier === 'trial' ? '🎁 הניסיון החינמי התחיל: כל האפשרויות פתוחות' : '✔ ברוכים הבאים'); if (FS.helpWelcome) setTimeout(FS.helpWelcome, 900); return; }
          if (r.error === 'code-expired') trialStep = 'details';
          lock(r.error === 'bad-code' ? 'הקוד לא נכון' + (r.left != null ? ' (נשארו ' + r.left + ' ניסיונות)' : '') + '.' : ACC ? ACC.msg(r) : 'שגיאה');
        });
      };
      tok.addEventListener('click', verify);
      tc.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); verify(); } });
      var ag = document.getElementById('tr-again'); if (ag) ag.addEventListener('click', function (ev) { ev.preventDefault(); sendCode(); });
      var bk = document.getElementById('tr-back'); if (bk) bk.addEventListener('click', function (ev) { ev.preventDefault(); trialStep = 'details'; lock(); });
      setTimeout(function () { tc.focus(); }, 30);
      return;
    }
    if (tab === 'trial') {
      var tg = document.getElementById('tr-go'), tn = document.getElementById('tr-name'), te = document.getElementById('tr-email'), tp = document.getElementById('tr-phone');
      tn.value = typed.n; te.value = typed.e; tp.value = typed.p;
      var details = function () {
        var n = String(tn.value || '').trim().replace(/\s+/g, ' '), e = String(te.value || '').trim(), ph = String(tp.value || '').trim(); typed.n = n; typed.e = e; typed.p = ph;
        if (n.split(' ').filter(function (w) { return w.length > 1; }).length < 2) { document.getElementById('tr-note').textContent = 'שם מלא: שם פרטי ושם משפחה.'; return; }
        if (!(function (v) { v = String(v || '').trim(); if (/^(\+|00)/.test(v)) { var d = v.replace(/\D/g, '').replace(/^00/, ''); if (!/^972/.test(d)) return /^[1-9]\d{7,14}$/.test(d); v = d; } return /^0\d{8,11}$/.test(v.replace(/\D/g, '').replace(/^972/, '0')); })(ph)) { document.getElementById('tr-note').textContent = 'מספר טלפון מלא.'; return; }
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) { document.getElementById('tr-note').textContent = 'כתובת מייל תקינה.'; return; }
        tg.disabled = true; tg.textContent = '…'; sendCode();
      };
      tg.addEventListener('click', details);
      [tn, te, tp].forEach(function (i) { i.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); details(); } }); });
      setTimeout(function () { tn.focus(); }, 30);
      return;
    }
    var go = document.getElementById('lic-go'), em = document.getElementById('lic-email'), cd = document.getElementById('lic-code');
    var last = LIC && LIC.get(); em.value = typed.e || (last && last.email) || ''; cd.value = typed.c;
    function submit() {
      var e = String(em.value || '').trim(), c = String(cd.value || '').trim(); typed = { e: e, c: c };
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) || c.replace(/[^A-Za-z0-9]/g, '').length < 10) { document.getElementById('lic-note').textContent = 'מייל וקוד הפעלה מלאים.'; return; }
      if (!document.getElementById('lic-agree').checked) { document.getElementById('lic-note').textContent = 'מסמנים את האישור להסכם הרכישה.'; return; }
      go.disabled = true; go.textContent = '…';
      LIC.activate(e, c).then(function (r) { if (r.ok) { unlock('license'); licWatch(); LIC.check().then(licAnswer, function () {}); return; } lock(ACC ? ACC.msg(r) : 'שגיאה'); if (r.error === 'license-in-use') moveOffer(e, c); });
    }
    go.addEventListener('click', submit);
    [em, cd].forEach(function (i) { i.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); submit(); } }); });
    setTimeout(function () { (em.value ? cd : em).focus(); }, 30);
  }
  /* the licence is on other computers: the holder moves it here by himself (a code to the licence's email; once in 30 days) */
  function moveOffer(e, c) {
    var note = document.getElementById('lic-note'); if (!note || !LIC.moveCode) return;
    note.insertAdjacentHTML('afterend', '<div class="gate-move" id="gate-move"><b>🔄 החלפת מחשב?</b><p>אפשר להעביר את הרישיון למחשב הזה בעצמכם. המחשב שעבד הכי מזמן מתנתק. פעם בחודש, בלי לחכות לנו.</p>' +
      '<button type="button" class="btn gold" id="gm-send">📩 שליחת קוד למייל הרישיון</button><div id="gm-step" hidden><label>הקוד מהמייל<input id="gm-code" inputmode="numeric" maxlength="6" dir="ltr" autocomplete="one-time-code"></label><button type="button" class="btn gold" id="gm-go">🔄 העברת הרישיון למחשב הזה</button></div><p class="acc-note" id="gm-note" role="status"></p></div>');
    var gn = document.getElementById('gm-note');
    document.getElementById('gm-send').addEventListener('click', function () {
      var b = this; b.disabled = true; gn.textContent = 'שולח…';
      LIC.moveCode(e, c).then(function (r) {
        b.disabled = false;
        if (r.ok && r.already) { gn.textContent = 'המחשב הזה כבר רשום. נכנסים שוב.'; return; }
        if (!r.ok) { gn.textContent = r.error === 'move-limit' ? ACC.msg(r) + (r.next ? ' (העברה עצמית אפשרית מ־' + new Date(r.next).toLocaleDateString((window.FS && FS.locale || 'he-IL')) + ')' : '') : ACC.msg(r); return; }
        gn.textContent = '📩 הקוד נשלח ל־' + e + '. תקף ל־15 דקות.'; b.hidden = true; document.getElementById('gm-step').hidden = false; document.getElementById('gm-code').focus();
      });
    });
    document.getElementById('gm-go').addEventListener('click', function () {
      var mc = String(document.getElementById('gm-code').value || '').replace(/\D/g, ''); if (mc.length !== 6) { gn.textContent = 'הקוד בן 6 ספרות.'; return; }
      var b = this; b.disabled = true; gn.textContent = 'מעביר…';
      LIC.move(e, c, mc).then(function (r) {
        if (!r.ok) { b.disabled = false; gn.textContent = ACC.msg(r); return; }
        gn.textContent = '✔ הרישיון הועבר. נכנס…';
        LIC.activate(e, c).then(function (x) { if (x.ok) { unlock('license'); licWatch(); LIC.check().then(licAnswer, function () {}); if (FS.toast) FS.toast('✔ הרישיון הועבר למחשב הזה'); } else { b.disabled = false; gn.textContent = ACC.msg(x); } });
      });
    });
  }
  /* the version, always at the bottom of the screen (also on this sign-in screen): the page's number and the installed program's */
  (function () {
    var D = window.FSDesktop, v = document.createElement('div'); v.id = 'fs-ver'; v.setAttribute('aria-label', 'גרסת התוכנה');
    v.textContent = 'אופטימוס · גרסה ' + (window.FS_V || '?') + (D && D.version ? ' · תוכנה ' + D.version : '');
    body.appendChild(v);
  })();
  if (!ACC || !LIC) { lock('אין חיבור לשרת הכניסה.'); return; }
  /* The first sign-in on this computer stays: the studio opens at once, with or without the internet, and is checked with the
     server in the background when there is a connection. An ended session signs in again by itself (FS.account.relogin with
     the details the desktop program keeps encrypted, the licence with its saved code); only a revoked licence, one moved to
     another computer, a changed password or "🚪 יציאה" close it. */
  function adminCheck() {
    ACC.me().then(function (r) {
      if (r.ok) { if (r.role !== 'admin') { ACC.logout(); lock(); } return; }
      if (!/signed-out|inactive|device-revoked/.test(r.error || '')) return;   /* offline or busy: stay open */
      return ACC.relogin().then(function (x) {
        if (x.ok || x.error === 'offline' || /^http-5|rate-limited/.test(x.error || '')) return;
        tab = 'admin'; lock(x.error === 'no-saved' ? 'החיבור פג. נכנסים שוב.' : 'הכניסה השמורה לא עברה (' + ACC.msg(x) + '). נכנסים שוב.');
      });
    }, function () {});
  }
  /* One licence, two computers (main and backup), one working at a time: the server says which one works now. The other
     one shows this screen; "להפעיל כאן" moves the work here, and the first computer stops at its next check (90 seconds). */
  function away() {
    if (document.getElementById('lic-away')) return;
    /* a modal <dialog>: above every other window (one open as modal would leave a plain overlay unclickable), Escape does not close it */
    var d = document.createElement('dialog'); d.id = 'lic-away'; d.setAttribute('aria-labelledby', 'la-h');
    d.addEventListener('cancel', function (e) { e.preventDefault(); });
    d.innerHTML = '<div class="la-in"><div class="la-ic" aria-hidden="true">💻 ⇄ 💻</div><h2 id="la-h">אופטימוס פעיל עכשיו במחשב השני</h2>' +
      '<p>הרישיון עובד במחשב אחד בכל רגע. אפשר לעבור לעבוד כאן: המחשב השני יינעל תוך דקה וחצי, ומה שפתוח בו נשאר שמור בו.</p>' +
      '<button type="button" class="btn gold" id="la-go">💻 להפעיל כאן</button><p class="la-st" id="la-st" role="status"></p></div>';
    Array.prototype.forEach.call(document.querySelectorAll('dialog[open]'), function (x) { try { x.close(); } catch (e) { /* closed already */ } });
    body.appendChild(d); body.classList.add('lic-away'); try { d.showModal(); } catch (e) { d.setAttribute('open', ''); }
    /* a window that opens later (what's new, a tip) would sit above this one, unseen, and take the clicks: closed while this waits */
    awayT = setInterval(function () { Array.prototype.forEach.call(document.querySelectorAll('dialog[open]'), function (x) { if (x !== d) try { x.close(); } catch (e) { /* closed */ } }); }, 400);
    document.getElementById('la-go').addEventListener('click', function () {
      var st = document.getElementById('la-st'); st.textContent = 'מעביר…';
      LIC.takeover().then(function (r) { if (r.ok) { back(); if (FS.toast) FS.toast('✔ אופטימוס עובד עכשיו במחשב הזה'); } else st.textContent = ACC.msg(r); });
    });
    setTimeout(function () { var g = document.getElementById('la-go'); if (g) g.focus(); }, 30);
  }
  var awayT = null;
  function back() { clearInterval(awayT); awayT = null; var d = document.getElementById('lic-away'); if (d) { try { d.close(); } catch (e) { /* not open */ } d.remove(); } body.classList.remove('lic-away'); }
  function licAnswer(r) {
    if (r.ok) { back(); return; }
    if (r.error === 'license-elsewhere') { away(); return; }
    if (r.error !== 'no-license') { back(); lock(ACC.msg(r)); }
  }
  var licTimer = null;
  function licWatch() { if (licTimer) return; licTimer = setInterval(function () { if (LIC.get() && !ACC.isAdmin()) LIC.check().then(licAnswer, function () {}); }, 90000); }
  if (ACC.isAdmin()) { unlock('admin'); adminCheck(); }
  else if (LIC.get()) {
    unlock('license'); licWatch();
    LIC.check().then(function (r) { if (r.ok) { unlock('license'); back(); } else licAnswer(r); });
  } else {
    /* nothing signed in here, but the desktop program remembers the owner (or a licence): open, and sign in quietly */
    ACC.hasSaved().then(function (has) {
      if (has) { unlock('admin'); return ACC.relogin().then(function (x) { if (!x.ok && x.error !== 'offline' && !/^http-5|rate-limited/.test(x.error || '')) { tab = 'admin'; lock('נכנסים שוב עם המייל והסיסמה.'); } }); }
      return LIC.saved().then(function (v) {
        if (!v || !v.code) return lock();
        LIC.activate(v.email, v.code).then(function (r) {
          if (r.ok) { unlock('license'); licWatch(); LIC.check().then(licAnswer, function () {}); }
          else if (r.error === 'offline' || /^http-5|rate-limited/.test(r.error || '')) unlock('license');
          else lock(ACC.msg(r));
        });
      });
    }, function () { lock(); });
  }
  FS.gateLogout = function () { if (LIC) LIC.forget(); if (ACC) ACC.logout(); if (FS.vault) FS.vault.del('admin'); setTimeout(function () { location.reload(); }, 150); };
})();
