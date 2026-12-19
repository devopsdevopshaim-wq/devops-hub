/* v256 🤝 The partners page: someone who wants to sell אופטימוס joins (full name, phone, email, a clear yes to getting the
   details), and the server mails him the explainer film, the download page and his personal link (download.html?ref=CODE).
   The page shows the link at once, to copy or to send by WhatsApp to one person he knows. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var base = fetch('../portfolio/api.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })
    .then(function (j) { return String((j && j.base) || 'https://spider-auth.devopsdevopshaim.workers.dev').replace(/\/+$/, ''); });
  function call(action, data) {
    var body = new URLSearchParams(data || {}); body.set('action', action);
    return base.then(function (u) { return fetch(u + '/hasadna-auth', { method: 'POST', body: body }); })
      .then(function (r) { return r.json().catch(function () { return { ok: false, error: 'http-' + r.status }; }); }, function () { return { ok: false, error: 'offline' }; });
  }
  /* v260 📈 the funnel: an anonymous visitor id, one count a day for entering the page and one for joining */
  var VID = '';
  try { VID = localStorage.getItem('fs-vid') || ''; if (!/^[a-zA-Z0-9]{8,40}$/.test(VID)) { VID = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('fs-vid', VID); } } catch (e) { VID = Math.random().toString(36).slice(2) + Date.now().toString(36); }
  var SRC = ((/[?&](?:src|utm_source)=([a-zA-Z0-9_-]{1,24})/.exec(location.search) || [])[1] || '').toLowerCase();
  function step(s) { call('track', { ev: 'funnel', step: s, src: SRC, vid: VID }); }
  step('pvisit');
  var MSG = { 'bad-details': 'שם מלא (פרטי ומשפחה), טלפון ומייל תקינים.', 'agree-needed': 'צריך לסמן שאתם מסכימים לקבל את הפרטים.',
    'rate-limited': 'יותר מדי ניסיונות. נסו שוב מחר, או כתבו לחיים בוואטסאפ 054-4979771.', offline: 'אין חיבור לאינטרנט.', 'too-many': 'התוכנית מלאה כרגע. כתבו לחיים בוואטסאפ.' };
  function err(t) { $('pt-err').textContent = t || ''; }
  $('pt-form').addEventListener('submit', function (ev) {
    ev.preventDefault(); err('');
    var n = $('pt-name').value.trim().replace(/\s+/g, ' '), p = $('pt-phone').value.trim(), e = $('pt-email').value.trim();
    if (n.split(' ').filter(function (w) { return w.length > 1; }).length < 2) return err('שם מלא: שם פרטי ושם משפחה.');
    if (!/^0\d{8,11}$/.test(p.replace(/\D/g, '').replace(/^972/, '0'))) return err('מספר טלפון מלא.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return err('כתובת מייל תקינה.');
    if (!$('pt-agree').checked) return err(MSG['agree-needed']);
    var b = $('pt-send'); b.disabled = true;
    call('partner-join', { name: n, phone: p, email: e, area: $('pt-area').value.trim(), how: $('pt-how').value.trim(), agree: '1' }).then(function (r) {
      b.disabled = false;
      if (!r || !r.ok) return err(MSG[r && r.error] || 'משהו השתבש (' + ((r && r.error) || '') + '). נסו שוב, או בוואטסאפ 054-4979771.');
      step('pjoin');
      $('pt-form').hidden = true; $('pt-done').hidden = false;
      $('pt-link').value = r.link; $('pt-code').textContent = r.code;
      $('pt-wa').href = 'https://wa.me/?text=' + encodeURIComponent('היי, ראיתי תוכנה לעריכה והדפסת מגנטים באירועים שיכולה להתאים לך. יש סרטון הסבר וניסיון חינם: ' + r.link);
    });
  });
  $('pt-copy').addEventListener('click', function () {
    var i = $('pt-link'); i.select();
    var done = function () { $('pt-copy').querySelector('b').textContent = '✔ הועתק'; };
    if (navigator.clipboard) navigator.clipboard.writeText(i.value).then(done, function () { document.execCommand('copy'); done(); }); else { document.execCommand('copy'); done(); }
  });
})();
