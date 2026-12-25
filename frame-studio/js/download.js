/* The download page: registering for the free version (full name, phone, email; a 6-digit code to the email proves it, and the
   download opens), and beside it the full purchase: the prices, the promotion and the payment terms as the owner set them. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var WA = '972544979771', who = { n: '', p: '', e: '' }, FS = window.FS || {};   /* FS: the language (js/i18n.js), when the page has it */
  /* v256 🤝 a partner's personal link (download.html?ref=CODE): kept for 60 days, sent with the registration, so the customer is his */
  /* v283 🎬 the guide film in the page's language (media/promo/guide-<lang>.mp4, 11 languages; Hebrew when the page has no language) */
  var FILM_LANGS = ['he', 'en', 'es', 'pt', 'fr', 'de', 'ar', 'zh', 'ru', 'it', 'tr'];
  function film() {
    var v = document.querySelector('.dl-film video'); if (!v) return;
    var l = FILM_LANGS.indexOf(FS.lang) >= 0 ? FS.lang : 'he', src = 'media/promo/guide-' + l + '.mp4?v=4';
    if (v.getAttribute('src') === src) return;
    v.setAttribute('src', src); v.setAttribute('poster', 'media/promo/guide-' + l + '.jpg?v=4');
  }
  film();
  if (FS.i18n && FS.i18n.onChange) FS.i18n.onChange(film);
  var REF = '';
  try {
    var q = (/[?&]ref=([0-9a-fA-F]{6})\b/.exec(location.search) || [])[1];
    if (q) localStorage.setItem('fs-ref', JSON.stringify({ c: q.toUpperCase(), t: Date.now() }));
    var sv = JSON.parse(localStorage.getItem('fs-ref') || 'null');
    if (sv && Date.now() - sv.t < 60 * 864e5) REF = sv.c;
  } catch (e) { REF = (/[?&]ref=([0-9a-fA-F]{6})\b/.exec(location.search) || [])[1] || ''; }
  /* v259 📣 where the visitor came from: ?src=facebook (the owner's links, one per channel) or ?utm_source=, else the ad's own mark
     (fbclid / gclid / ttclid), else the site that sent him (facebook.com, instagram, youtube, google, tiktok…). Kept 60 days (the
     first one wins) and sent with the registration, so the admin shows which advertising brings people. */
  var SRC = '';
  (function () {
    var q = location.search, m = /[?&](?:src|utm_source)=([a-zA-Z0-9_-]{1,24})/.exec(q), s = m ? m[1].toLowerCase() : '';
    if (!s) s = /[?&]fbclid=/.test(q) ? 'facebook-ads' : /[?&]gclid=/.test(q) ? 'google-ads' : /[?&]ttclid=/.test(q) ? 'tiktok-ads' : '';
    if (!s && document.referrer) {
      var h = ''; try { h = new URL(document.referrer).hostname.replace(/^www\.|^m\.|^l\.|^lm\./, ''); } catch (e) { h = ''; }
      var R = [[/facebook\.com|fb\.com|fb\.me/, 'facebook'], [/instagram\.com/, 'instagram'], [/youtube\.com|youtu\.be/, 'youtube'], [/tiktok\.com/, 'tiktok'], [/whatsapp\.com|wa\.me/, 'whatsapp'], [/google\./, 'google'], [/bing\.com/, 'bing'], [/t\.co$|twitter\.com|x\.com/, 'x'], [/linkedin\.com/, 'linkedin']];
      if (h && h.indexOf('github.io') < 0) { s = 'other'; for (var i = 0; i < R.length; i++) if (R[i][0].test(h)) { s = R[i][1]; break; } }
    }
    try {
      var sv = JSON.parse(localStorage.getItem('fs-src') || 'null');
      if (sv && Date.now() - sv.t < 60 * 864e5) SRC = sv.c;
      else if (s) { localStorage.setItem('fs-src', JSON.stringify({ c: s, t: Date.now() })); SRC = s; }
    } catch (e) { SRC = s; }
  })();
  var base = fetch('../portfolio/api.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })
    .then(function (j) { return String((j && j.base) || 'https://spider-auth.devopsdevopshaim.workers.dev').replace(/\/+$/, ''); });
  function call(action, data) {
    var body = new URLSearchParams(data || {}); body.set('action', action);
    return base.then(function (u) { return fetch(u + '/hasadna-auth', { method: 'POST', body: body }); })
      .then(function (r) { return r.json().catch(function () { return { ok: false, error: 'http-' + r.status }; }); }, function () { return { ok: false, error: 'offline' }; });
  }
  /* v260 📈 the funnel: an anonymous visitor id (random, on this browser only, no personal details) and one count per step a day:
     came in, played the film, registered, verified, downloaded. The admin shows, per source, how many got how far. */
  var VID = '';
  try { VID = localStorage.getItem('fs-vid') || ''; if (!/^[a-zA-Z0-9]{8,40}$/.test(VID)) { VID = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('fs-vid', VID); } } catch (e) { VID = Math.random().toString(36).slice(2) + Date.now().toString(36); }
  var sent = {};
  function step(s) { if (sent[s]) return; sent[s] = 1; call('track', { ev: 'funnel', step: s, src: SRC || (REF ? 'partner' : ''), vid: VID }); }
  step('visit');
  Array.prototype.forEach.call(document.querySelectorAll('video'), function (v) { v.addEventListener('play', function () { step('video'); }); });
  var MSG = { 'bad-details': 'שם מלא (פרטי ומשפחה), טלפון ומייל תקינים.', 'rate-limited': 'יותר מדי ניסיונות. נסו שוב בעוד כמה דקות.', offline: 'אין חיבור לאינטרנט.',
    'bad-code': 'הקוד לא נכון.', 'code-expired': 'הקוד פג. שולחים קוד חדש.', 'admin-use-password': 'זו כתובת בעל העסק.' };
  function err(t) { $('dl-err').textContent = t || ''; }
  function wa() { return 'https://wa.me/' + WA + '?text=' + encodeURIComponent('שלום, נרשמתי להורדת אופטימוס ולא קיבלתי קוד. ' + who.n + ' · ' + who.p + ' · ' + who.e); }

  /* on a phone: אופטימוס is a Windows program (too big for a phone, and it does not run there) */
  /* v261 📱 on Android: the app (Google Play once it is listed there, PLAY below; until then the direct download) */
  var PLAY = '', APK = 'https://github.com/devopsdevopshaim-wq/devops-hub/releases/download/android-latest/Optimus.apk';
  if (/Android/i.test(navigator.userAgent)) {
    var an = document.createElement('div'); an.className = 'dl-mobile dl-android';
    an.innerHTML = '<p>📱 <b>אופטימוס לאנדרואיד</b>: האפליקציה לטלפון ולטאבלט. נרשמים בתוך האפליקציה ומקבלים את הניסיון החינמי.</p>' +
      '<a class="btn gold" id="dl-apk" href="' + (PLAY || APK) + '">' + (PLAY ? '▶ להורדה מ־Google Play' : '⬇ הורדת האפליקציה לאנדרואיד') + '</a>' +
      (PLAY ? '' : '<p class="dl-small">אחרי ההורדה פותחים את הקובץ ומאשרים "התקנה ממקור זה" (פעם אחת). בקרוב גם ב־Google Play.</p>') +
      '<p class="dl-small">לעבודה מלאה באירועים (מדפסת, מסך גדול): התוכנה למחשב Windows, למטה.</p>';
    var h0 = document.querySelector('.dl-two'); if (h0) h0.parentNode.insertBefore(an, h0);
  } else if (/iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent)) {
    var note = document.createElement('p'); note.className = 'dl-mobile';
    note.textContent = '📱 אופטימוס מותקנת על מחשב Windows (ויש גם אפליקציה לאנדרואיד). נרשמים כאן מהטלפון, והקישור להורדה מגיע גם למייל, כדי לפתוח אותו מהמחשב.';
    var hero = document.querySelector('.dl-two'); if (hero) hero.parentNode.insertBefore(note, hero);
  }

  /* the purchase: prices, promotion, terms */
  call('lic-info').then(function (r) {
    if (!r || !r.ok) return;
    var cur = ' ' + (r.currency || '₪');
    Array.prototype.forEach.call(document.querySelectorAll('[data-p]'), function (b) { var v = r[b.dataset.p]; if (v) b.textContent = Number(v).toLocaleString(FS.locale || 'he-IL') + cur; });
    if (r.promo) { $('dl-promo').textContent = '🏷️ ' + r.promo; $('dl-promo').hidden = false; }
    if (r.terms) $('dl-terms').textContent = r.terms;
  });

  /* registration: details, code, download */
  var form = $('dl-form'), codef = $('dl-codef');
  function send() {
    var b = $('dl-send'); b.disabled = true; err('');
    return call('trial-code', { name: who.n, phone: who.p, email: who.e, where: 'download', ref: REF, src: SRC }).then(function (r) {
      b.disabled = false;
      if (r.ok || r.error === 'mail-failed') {
        if (r.ok) step('reg');
        form.hidden = true; codef.hidden = false; $('dl-wa').href = wa();
        $('dl-sent').innerHTML = r.ok ? 'שלחנו קוד בן 6 ספרות ל־<b dir="ltr"></b>. מזינים אותו כאן (בודקים גם בספאם ובקידומי מכירות).' : '📵 המייל לא יצא כרגע. לוחצים "קבלת הקוד בוואטסאפ", וחיים שולח את הקוד.';
        var bb = $('dl-sent').querySelector('b'); if (bb) bb.textContent = who.e;
        setTimeout(function () { $('dl-code').focus(); }, 30); return;
      }
      err(MSG[r.error] || (FS.lang && FS.lang !== 'he' && FS.t ? FS.t('dl_err_wa', { e: r.error || '' }) : 'משהו השתבש (' + (r.error || '') + '). נסו שוב, או בוואטסאפ 054-4979771.'));
    });
  }
  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    who.n = $('dl-name').value.trim().replace(/\s+/g, ' '); who.p = $('dl-phone').value.trim(); who.e = $('dl-email').value.trim();
    if (who.n.split(' ').filter(function (w) { return w.length > 1; }).length < 2) return err('שם מלא: שם פרטי ושם משפחה.');
    if (!(function (v) { v = String(v || '').trim(); if (/^(\+|00)/.test(v)) { var d = v.replace(/\D/g, '').replace(/^00/, ''); if (!/^972/.test(d)) return /^[1-9]\d{7,14}$/.test(d); v = d; } return /^0\d{8,11}$/.test(v.replace(/\D/g, '').replace(/^972/, '0')); })(who.p)) return err('מספר טלפון מלא.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(who.e)) return err('כתובת מייל תקינה.');
    send();
  });
  codef.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var c = $('dl-code').value.replace(/\D/g, ''); if (c.length !== 6) return err('קוד בן 6 ספרות.');
    var b = $('dl-check'); b.disabled = true; err('');
    call('trial-verify', { email: who.e, code: c }).then(function (r) {
      b.disabled = false;
      if (r.ok && r.url) {
        step('verify');
        codef.hidden = true; $('dl-ready').hidden = false; $('dl-win').href = r.url;
        if (!/Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent)) step('download');
        if (!/Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent)) { location.href = r.url; return; }
        /* a phone does not download the Windows file by itself: the same page, opened on the computer, does */
        var p = $('dl-ready').querySelector('p'); if (p) p.textContent = '✔ אומת. ההורדה היא למחשב Windows: פותחים את הדף הזה במחשב (או את הקישור מהמייל) ומורידים שם.';
        return;
      }
      if (r.error === 'code-expired') { codef.hidden = true; form.hidden = false; }
      err(r.error === 'bad-code' ? 'הקוד לא נכון' + (r.left != null ? ' (נשארו ' + r.left + ' ניסיונות).' : '.') : MSG[r.error] || 'משהו השתבש. נסו שוב.');
    });
  });
  $('dl-win').addEventListener('click', function () { step('download'); });
  var apk = $('dl-apk'); if (apk) apk.addEventListener('click', function () { step('apk'); });
  $('dl-again').addEventListener('click', function (ev) { ev.preventDefault(); codef.hidden = true; form.hidden = false; send(); });
  $('dl-fix').addEventListener('click', function (ev) { ev.preventDefault(); codef.hidden = true; form.hidden = false; err(''); });
})();
