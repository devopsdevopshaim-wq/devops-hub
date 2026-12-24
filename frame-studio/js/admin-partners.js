/* v256 🤝 Partners and candidates, in the owner's admin.
   Partners: whoever joined on partners.html. Each has a personal link (download.html?ref=CODE); the customers who registered
   through it, what they paid, the partner's 30%, what was paid out and what is still owed. The owner records a payout, stops a
   partner, or sends him the month's summary on WhatsApp.
   Candidates: businesses the owner wants to reach (photographers, magnet businesses, booths, producers). The law (the spam law,
   section 30A) allows one personal question to a business, asking if it wants to hear; only after a yes do the film and the
   links go out. So every candidate has "💬 לשאול" (the question only), then "✔ אמר כן" (the details) or "✖ לא" (never again).
   Finding them: quick searches in Google Maps and Facebook, and a pasted list (one business a line). Nothing is sent by itself. */
(function () {
  'use strict';
  var FS = window.FS, $ = FS.$, $$ = FS.$$, ACC = FS.account;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var SITE = 'https://devopsdevopshaim-wq.github.io/devops-hub/frame-studio/';
  var DL = SITE + 'download.html', JOIN = SITE + 'partners.html', FILM = SITE + 'media/promo/guide-he.mp4';
  var ils = function (n) { return (Math.round((Number(n) || 0) * 100) / 100).toLocaleString('he-IL') + ' ₪'; };
  var day = function (x) { return x ? new Date(x).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: '2-digit' }) : '—'; };
  function wa(phone, text) { var d = String(phone || '').replace(/\D/g, '').replace(/^0/, '972'); return 'https://wa.me/' + d + '?text=' + encodeURIComponent(text); }
  var KINDS = ['צלם אירועים', 'מגנטים לאירועים', 'עמדת צילום', 'מפיק אירועים', 'אולם / גן אירועים', 'יזם / משווק', 'אחר'];
  var ST = { new: ['חדש', 'wait'], asked: ['נשאל', 'wait'], yes: ['אמר כן', 'on'], no: ['לא מעוניין', 'off'], partner: ['שותף', 'on'], customer: ['לקוח', 'on'] };
  var ASK = function (x) { return 'שלום' + (x.name ? ' ' + x.name : '') + ', כאן חיים קריספין מפריים מגנטים. פיתחתי תוכנה לעריכה והדפסת מגנטים באירועים, ויש לה גם תוכנית שותפים שמשלמת 30% מכל מכירה. מתאים לך שאשלח פרטים וסרטון קצר? (אם לא, פשוט תכתוב "לא" ולא אפנה שוב)'; };
  var YES = function (x) { return 'תודה' + (x.name ? ' ' + x.name : '') + '! הנה הפרטים:\n🎬 סרטון הסבר: ' + FILM + '\n⬇️ הורדה וניסיון חינם: ' + DL + '\n🤝 להצטרפות לתוכנית השותפים (30% מכל מכירה): ' + JOIN + '\nאשמח לענות על כל שאלה.'; };
  var PCT = 0.3, PARTNERS = [], PROS = [], FILTER = 'open';

  FS.adminPartners = function (m, c) {
    c.head(m, '🤝 שותפים ומועמדים', 'שותפים שמוכרים את אופטימוס ומקבלים 30%, ועסקים שאפשר לפנות אליהם. שום הודעה לא יוצאת לבד: כל פנייה היא לחיצה שלך.');
    m.insertAdjacentHTML('beforeend',
      '<section class="adm-card"><div class="adm-row"><h3 style="margin:0">🔗 הקישורים</h3></div>' +
        '<p class="hint">דף ההצטרפות לשותפים: <a href="' + JOIN + '" target="_blank" rel="noopener">partners.html</a>. מי שנרשם שם מקבל מיד במייל את הסרטון, דף ההורדה וקישור אישי.</p>' +
        '<div class="adm-row"><button class="btn line small" id="pt-copy-join">📋 העתקת קישור ההצטרפות</button><a class="btn line small" target="_blank" rel="noopener" href="' + JOIN + '">↗ פתיחת הדף</a></div></section>' +
      '<section class="adm-card"><div class="adm-row"><h3 style="margin:0">🤝 השותפים <span class="lic-badge" id="pt-n"></span></h3><span class="hint" id="pt-sum" style="margin-inline-start:auto"></span></div><div id="pt-list"><p class="hint">טוען…</p></div></section>' +
      '<section class="adm-card"><div class="adm-row"><h3 style="margin:0">🎯 מועמדים <span class="lic-badge" id="pr-n"></span></h3>' +
        '<select id="pr-filter" style="margin-inline-start:auto"><option value="open">לטיפול (חדש, נשאל, אמר כן)</option><option value="all">כולם</option><option value="no">לא מעוניינים</option></select></div>' +
        '<p class="hint">חוק הספאם מתיר לשאול עסק פעם אחת אם הוא רוצה לשמוע. לכן: 💬 לשאול (רק שאלה), ורק אחרי "כן" שולחים את הסרטון והקישורים. מי שאמר "לא" לא נשאל שוב.</p>' +
        '<details class="pr-find"><summary>🔎 איפה מוצאים עסקים</summary><div class="adm-row" style="flex-wrap:wrap;gap:6px;margin-top:8px">' +
          '<input id="pr-city" placeholder="עיר או אזור" style="max-width:160px">' +
          ['צלם אירועים', 'מגנטים לאירועים', 'עמדת צילום לאירועים', 'הפקת אירועים', 'גן אירועים'].map(function (q) { return '<button class="btn line small" data-find="' + esc(q) + '">🗺️ ' + esc(q) + '</button>'; }).join('') +
          '<button class="btn line small" data-fb="1">📘 קבוצות צלמים בפייסבוק</button></div>' +
          '<p class="hint">החיפוש נפתח בכרטיסייה חדשה. מעתיקים משם שם וטלפון לרשימה למטה (שורה לכל עסק).</p></details>' +
        '<div class="pr-add"><div class="adm-row" style="flex-wrap:wrap;gap:6px"><input id="pr-name" placeholder="שם העסק / האיש"><input id="pr-phone" dir="ltr" placeholder="טלפון"><select id="pr-kind">' + KINDS.map(function (k) { return '<option>' + k + '</option>'; }).join('') + '</select><input id="pr-cityin" placeholder="עיר"><button class="btn gold small" id="pr-add">➕ הוספה</button></div>' +
        '<details><summary>📋 הדבקת רשימה (שורה לכל עסק: שם, טלפון, עיר)</summary><textarea id="pr-paste" rows="5" style="width:100%" placeholder="סטודיו אור, 050-1234567, חיפה"></textarea><button class="btn line small" id="pr-import">הוספת כולם</button></details></div>' +
        '<div id="pr-list"><p class="hint">טוען…</p></div></section>');
    function call(action, data) { return ACC.admin(action, data || {}).then(function (r) { if (r && r.ok) { PARTNERS = r.partners || []; PROS = r.prospects || []; PCT = r.pct || PCT; draw(); } else FS.toast(ACC.msg ? ACC.msg(r || {}) : 'לא נשמר', 6000); return r; }); }
    function draw() {
      $('#pt-n').textContent = PARTNERS.length || '';
      var owed = PARTNERS.reduce(function (t, P) { return t + (P.owed || 0); }, 0), sales = PARTNERS.reduce(function (t, P) { return t + (P.sales || 0); }, 0);
      $('#pt-sum').textContent = PARTNERS.length ? 'מכירות דרך שותפים: ' + ils(sales) + ' · מגיע לשותפים: ' + ils(owed) : '';
      $('#pt-list').innerHTML = PARTNERS.length ? '<div class="vis-scroll"><table class="adm-tbl"><thead><tr><th>שותף</th><th>קוד</th><th>נרשמו</th><th>לקוחות משלמים</th><th>מכירות</th><th>30%</th><th>שולם</th><th>מגיע</th><th></th></tr></thead><tbody>' +
        PARTNERS.map(function (P) {
          return '<tr data-pe="' + esc(P.email) + '"' + (P.active ? '' : ' style="opacity:.55"') + '><td><b>' + esc(P.name) + '</b><br><small>' + esc(P.phone) + ' · ' + esc(P.email) + (P.area ? ' · ' + esc(P.area) : '') + '</small>' + (P.how ? '<br><small class="hint">' + esc(P.how) + '</small>' : '') + '<br><small class="hint">הצטרף ' + day(P.joinedAt) + (P.active ? '' : ' · ⏸ מושהה') + '</small></td>' +
            '<td dir="ltr"><b>' + esc(P.code) + '</b></td><td>' + (P.regs || 0) + '</td><td>' + (P.paying || 0) + ' / ' + (P.customers || 0) + '</td><td>' + ils(P.sales) + '</td><td>' + ils(P.earned) + '</td><td>' + ils(P.paidOut) + '</td><td><b>' + ils(P.owed) + '</b></td>' +
            '<td class="adm-row" style="gap:4px;flex-wrap:wrap"><a class="btn line small" target="_blank" rel="noopener" href="' + esc(wa(P.phone, summary(P))) + '">💬 סיכום</a>' +
            (P.owed > 0 ? '<button class="btn gold small" data-pay="1">💸 תשלום</button>' : '') +
            '<button class="btn line small" data-stop="1">' + (P.active ? '⏸ השהיה' : '▶ הפעלה') + '</button><button class="btn line small" data-del="1" title="מחיקה">🗑️</button></td></tr>';
        }).join('') + '</tbody></table></div>' : '<p class="hint">עוד אין שותפים. שולחים את קישור ההצטרפות למי שאמר "כן", או למכרים שמכירים צלמים ועסקי אירועים.</p>';
      $$('#pt-list tr[data-pe]').forEach(function (tr) {
        var P = PARTNERS.filter(function (x) { return x.email === tr.dataset.pe; })[0]; if (!P) return;
        var b = tr.querySelector('[data-pay]'); if (b) b.addEventListener('click', function () { var v = window.prompt('כמה שילמת ל' + P.name + '? (מגיע: ' + ils(P.owed) + ')', String(P.owed)); if (!v) return; call('partner-payout', { email: P.email, amount: v, note: 'העברה' }).then(function (r) { if (r && r.ok) FS.toast('💸 נרשם תשלום לשותף'); }); });
        tr.querySelector('[data-stop]').addEventListener('click', function () { call('partner-set', { email: P.email, active: P.active ? '0' : '1' }); });
        tr.querySelector('[data-del]').addEventListener('click', function () { if (window.confirm('למחוק את השותף ' + P.name + '? הלקוחות שהביא נשארים, אבל בלי שותף.')) call('partner-delete', { email: P.email }); });
      });
      var list = PROS.filter(function (x) { return FILTER === 'all' ? true : FILTER === 'no' ? x.status === 'no' : ['new', 'asked', 'yes'].indexOf(x.status) >= 0; });
      $('#pr-n').textContent = PROS.length || '';
      $('#pr-list').innerHTML = list.length ? '<div class="vis-scroll"><table class="adm-tbl"><thead><tr><th>עסק</th><th>סוג</th><th>מצב</th><th></th></tr></thead><tbody>' +
        list.map(function (x) {
          var s = ST[x.status] || ST.new, ph = x.phone;
          return '<tr data-pid="' + esc(x.id) + '"><td><b>' + esc(x.name || '—') + '</b><br><small dir="ltr">' + esc(ph || '') + '</small>' + (x.city ? '<small> · ' + esc(x.city) + '</small>' : '') + (x.note ? '<br><small class="hint">' + esc(x.note) + '</small>' : '') + '</td>' +
            '<td><small>' + esc(x.kind || '') + '</small></td><td><span class="lic-st ' + s[1] + '">' + s[0] + '</span>' + (x.askedAt ? '<br><small class="hint">נשאל ' + day(x.askedAt) + '</small>' : '') + '</td>' +
            '<td class="adm-row" style="gap:4px;flex-wrap:wrap">' +
              (ph && x.status === 'new' ? '<a class="btn gold small" target="_blank" rel="noopener" data-ask="1" href="' + esc(wa(ph, ASK(x))) + '">💬 לשאול</a>' : '') +
              (ph && (x.status === 'asked' || x.status === 'yes') ? '<a class="btn gold small" target="_blank" rel="noopener" data-yes="1" href="' + esc(wa(ph, YES(x))) + '">✔ אמר כן: לשלוח פרטים</a>' : '') +
              (x.status === 'asked' || x.status === 'new' ? '<button class="btn line small" data-st="no">✖ לא</button>' : '') +
              (x.status === 'yes' ? '<button class="btn line small" data-st="partner">🤝 הצטרף</button><button class="btn line small" data-st="customer">💎 קנה</button>' : '') +
              (ph ? '<a class="btn line small" href="tel:' + esc(ph) + '">📞</a>' : '') +
              '<button class="btn line small" data-note="1" title="הערה">📝</button><button class="btn line small" data-rm="1" title="מחיקה">🗑️</button></td></tr>';
        }).join('') + '</tbody></table></div>' : '<p class="hint">' + (PROS.length ? 'אין כאן מועמדים במצב הזה.' : 'עוד אין מועמדים. מוסיפים עסק למעלה, או מדביקים רשימה.') + '</p>';
      $$('#pr-list tr[data-pid]').forEach(function (tr) {
        var x = PROS.filter(function (y) { return y.id === tr.dataset.pid; })[0]; if (!x) return;
        var save = function (extra) { return call('prospect-save', Object.assign({ id: x.id, name: x.name, phone: x.phone, kind: x.kind, city: x.city, src: x.src, note: x.note }, extra)); };
        var a = tr.querySelector('[data-ask]'); if (a) a.addEventListener('click', function () { setTimeout(function () { save({ status: 'asked' }); }, 400); });
        var y = tr.querySelector('[data-yes]'); if (y) y.addEventListener('click', function () { setTimeout(function () { save({ status: 'yes' }); }, 400); });
        $$('[data-st]', tr).forEach(function (b) { b.addEventListener('click', function () { save({ status: b.dataset.st }); }); });
        tr.querySelector('[data-note]').addEventListener('click', function () { var v = window.prompt('הערה על ' + (x.name || 'העסק') + ':', x.note || ''); if (v != null) save({ note: v }); });
        tr.querySelector('[data-rm]').addEventListener('click', function () { if (window.confirm('למחוק את ' + (x.name || 'המועמד') + '?')) call('prospect-delete', { id: x.id }); });
      });
    }
    function summary(P) {
      return 'שלום ' + P.name + ', סיכום תוכנית השותפים של אופטימוס:\nנרשמו דרכך: ' + (P.regs || 0) + '\nלקוחות משלמים: ' + (P.paying || 0) + '\nמכירות: ' + ils(P.sales) + '\nהעמלה שלך (30%): ' + ils(P.earned) + '\nשולם לך: ' + ils(P.paidOut) + '\nמגיע לך: ' + ils(P.owed) + '\n\nהקישור האישי שלך: ' + DL + '?ref=' + P.code + '\nתודה!';
    }
    $('#pr-filter').addEventListener('change', function () { FILTER = this.value; draw(); });
    $('#pt-copy-join').addEventListener('click', function () { if (navigator.clipboard) navigator.clipboard.writeText(JOIN).then(function () { FS.toast('📋 הועתק'); }); else window.prompt('מעתיקים:', JOIN); });
    $$('[data-find]', m).forEach(function (b) { b.addEventListener('click', function () { var q = b.dataset.find + ' ' + ($('#pr-city').value.trim() || ''); window.open('https://www.google.com/maps/search/' + encodeURIComponent(q.trim()), '_blank', 'noopener'); }); });
    $$('[data-fb]', m).forEach(function (b) { b.addEventListener('click', function () { window.open('https://www.facebook.com/search/groups/?q=' + encodeURIComponent('צלמי אירועים'), '_blank', 'noopener'); }); });
    $('#pr-add').addEventListener('click', function () {
      var n = $('#pr-name').value.trim(), p = $('#pr-phone').value.trim();
      if (n.length < 2 && !p) return FS.toast('שם או טלפון');
      call('prospect-save', { name: n, phone: p, kind: $('#pr-kind').value, city: $('#pr-cityin').value.trim(), src: 'ידני' }).then(function (r) { if (r && r.ok) { $('#pr-name').value = ''; $('#pr-phone').value = ''; FS.toast('➕ נוסף'); } });
    });
    $('#pr-import').addEventListener('click', function () {
      var rows = $('#pr-paste').value.split(/\n+/).map(function (l) { return l.split(/[,\t;]+/).map(function (x) { return x.trim(); }); }).filter(function (r) { return r[0]; }).slice(0, 200);
      if (!rows.length) return;
      var have = {}; PROS.forEach(function (x) { if (x.phone) have[String(x.phone).replace(/\D/g, '')] = 1; });
      var i = 0, added = 0;
      (function next() {
        if (i >= rows.length) { $('#pr-paste').value = ''; FS.toast('📋 נוספו ' + added + ' מועמדים' + (rows.length - added ? ' (' + (rows.length - added) + ' כבר היו או בלי פרטים)' : ''), 6000); return; }
        var r = rows[i++], ph = (r.filter(function (x) { return /\d{7,}/.test(x.replace(/\D/g, '')); })[0] || ''), nm = r.filter(function (x) { return x !== ph; })[0] || '', city = r.filter(function (x) { return x !== ph && x !== nm; })[0] || '';
        if (ph && have[ph.replace(/\D/g, '')]) return next();
        if (ph) have[ph.replace(/\D/g, '')] = 1;
        ACC.admin('prospect-save', { name: nm, phone: ph, city: city, kind: $('#pr-kind').value, src: 'רשימה' }).then(function (res) { if (res && res.ok) { added++; PARTNERS = res.partners || PARTNERS; PROS = res.prospects || PROS; draw(); } next(); }, next);
      })();
    });
    call('partner-list').then(function (r) { if (!r || !r.ok) { $('#pt-list').innerHTML = $('#pr-list').innerHTML = '<p class="hint">לא נטען עכשיו (' + esc(ACC.msg ? ACC.msg(r || {}) : (r && r.error) || '') + ').</p>'; } });
  };
})();
