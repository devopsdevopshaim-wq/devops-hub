/* v259 📣 Where the registrations come from, in the owner's admin. The owner gives every channel its own link to the download
   page (download.html?src=facebook, ?src=tiktok, ?src=flyer…); the page also works the source out by itself from an ad's mark
   (fbclid, gclid, ttclid) or from the site that sent the visitor. Here: the link for each channel, and per source how many
   registered, verified, started a trial, paid and how much, so it is clear where advertising pays. */
(function () {
  'use strict';
  var FS = window.FS, $ = FS.$, $$ = FS.$$;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var DL = 'https://devopsdevopshaim-wq.github.io/devops-hub/frame-studio/download.html';
  var NAMES = { facebook: '📘 פייסבוק', 'facebook-ads': '📘 מודעה בפייסבוק', instagram: '📸 אינסטגרם', tiktok: '🎵 טיקטוק', 'tiktok-ads': '🎵 מודעה בטיקטוק', youtube: '▶️ יוטיוב',
    whatsapp: '💬 וואטסאפ', google: '🔎 חיפוש בגוגל', 'google-ads': '🔎 מודעה בגוגל', bing: '🔎 בינג', x: '𝕏 X', linkedin: 'in לינקדאין', flyer: '🧾 פלייר / QR', partner: '🤝 שותף',
    direct: '🔗 ישיר (בלי מקור)', other: '🌐 אתר אחר', site: '🌐 האתר שלי', event: '🎉 באירוע' };
  FS.srcName = function (k) { return NAMES[k] || k; };
  var CH = ['facebook', 'instagram', 'tiktok', 'youtube', 'whatsapp', 'google', 'flyer', 'event'];
  var ils = function (n) { return (Math.round(Number(n) || 0)).toLocaleString('he-IL') + ' ₪'; };
  var pct = function (a, b) { return b ? Math.round(a / b * 100) + '%' : '—'; };
  function copy(t) { if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { FS.toast('📋 הקישור הועתק'); }, function () { window.prompt('מעתיקים:', t); }); else window.prompt('מעתיקים:', t); }
  function admin(a, d) { var f = (FS.license && FS.license.admin) || (FS.account && FS.account.admin); return f ? f(a, d) : Promise.resolve({ ok: false }); }
  var today = function () { return new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10); };

  FS.adminSources = function (m, c) {
    c.head(m, '📣 מאיפה הגיעו הנרשמים', 'קישור נפרד לכל ערוץ פרסום, וכמה נרשמו, התחילו ניסיון ושילמו מכל אחד. ככה יודעים איפה הפרסום משתלם.');
    m.insertAdjacentHTML('beforeend',
      '<section class="adm-card"><h3>🔗 קישור לכל ערוץ</h3><p class="hint">בכל פרסום שמים את הקישור של אותו ערוץ. גם בלי קישור מיוחד, הדף מזהה לבד מודעות ואתרים מוכרים (פייסבוק, אינסטגרם, גוגל, יוטיוב, טיקטוק).</p>' +
        '<div class="src-links">' + CH.map(function (k) { return '<div class="adm-row src-l"><b style="min-width:130px">' + esc(NAMES[k]) + '</b><input readonly dir="ltr" value="' + esc(DL + '?src=' + k) + '" style="flex:1"><button class="btn line small" data-copy="' + esc(DL + '?src=' + k) + '">📋 העתקה</button></div>'; }).join('') + '</div>' +
        '<div class="adm-row" style="margin-top:8px"><input id="src-own" dir="ltr" placeholder="שם משלך, באנגלית: למשל group-photographers" style="flex:1"><button class="btn gold small" id="src-make">🔗 יצירת קישור</button></div></section>' +
      '<section class="adm-card"><div class="adm-row"><h3 style="margin:0">📊 התוצאות לפי מקור</h3><button class="btn line small" id="src-re" style="margin-inline-start:auto">↻ רענון</button></div><div id="src-tbl"><p class="hint">טוען…</p></div></section>' +
      '<section class="adm-card"><h3>📈 המשפך: כמה נכנסו, צפו, נרשמו והורידו (30 יום)</h3><p class="hint">כל מבקר נספר פעם אחת ביום בכל שלב, בלי פרטים אישיים. נספר מגרסה 260 והלאה.</p><div id="src-fn"><p class="hint">טוען…</p></div><div id="src-days"></div></section>' +
      '<section class="adm-card"><h3>💸 כמה שילמתי על פרסום</h3><p class="hint">רושמים כל תשלום על מודעה או קידום (מקור, סכום, תאריך). כאן מחושב כמה עולה נרשם, כמה עולה לקוח משלם, וכמה חזר על כל שקל.</p>' +
        '<div class="adm-row" style="flex-wrap:wrap;gap:6px"><select id="sp-src">' + CH.concat(['facebook-ads', 'google-ads', 'tiktok-ads', 'other']).map(function (k) { return '<option value="' + k + '">' + esc(NAMES[k] || k) + '</option>'; }).join('') + '</select>' +
        '<input id="sp-amt" type="number" min="1" step="1" placeholder="סכום ₪" style="width:110px"><input id="sp-date" type="date" style="width:150px"><input id="sp-note" placeholder="הערה (לא חובה): קמפיין, קבוצה…" style="flex:1;min-width:160px"><button class="btn gold small" id="sp-add">➕ רישום</button></div>' +
        '<div id="sp-roi" style="margin-top:10px"></div><div id="sp-list"></div></section>' +
      '<section class="adm-card"><h3>🕑 הנרשמים האחרונים</h3><div id="src-last"><p class="hint">טוען…</p></div></section>');
    $$('[data-copy]', m).forEach(function (b) { b.addEventListener('click', function () { copy(b.dataset.copy); }); });
    $('#src-make').addEventListener('click', function () {
      var v = $('#src-own').value.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9_-]/g, '').slice(0, 24);
      if (!v) return FS.toast('שם באנגלית, אותיות ומספרים');
      copy(DL + '?src=' + v); $('#src-own').value = v;
    });
    $('#sp-date').value = today();
    var last = null;
    function money(r) {
      last = r;
      var S = r.sources || [], F = (r.funnel && r.funnel.bySrc) || [], A = r.adSpend || [], by = {};
      var at = function (k) { return by[k] = by[k] || { src: k, f: {}, regs: 0, paying: 0, revenue: 0, spend: 0 }; };
      F.forEach(function (x) { at(x.src).f = x.d30 || {}; });
      S.forEach(function (x) { var o = at(x.src); o.regs = x.regs; o.paying = x.paying; o.revenue = x.revenue; });
      A.forEach(function (x) { at(x.src).spend += Number(x.amount) || 0; });
      var R = Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, z) { return ((z.f.visit || 0) + z.regs * 10) - ((a.f.visit || 0) + a.regs * 10); });
      $('#src-fn').innerHTML = F.length ? '<div class="vis-scroll"><table class="adm-tbl"><thead><tr><th>מקור</th><th>נכנסו</th><th>צפו בסרטון</th><th>נרשמו</th><th>אימתו</th><th>הורידו</th><th>אנדרואיד</th><th>נכנס ← נרשם</th><th>דף שותפים</th><th>הצטרפו כשותפים</th></tr></thead><tbody>' +
        R.filter(function (x) { return Object.keys(x.f).length; }).map(function (x) { var f = x.f; return '<tr><td><b>' + esc(FS.srcName(x.src)) + '</b></td><td>' + (f.visit || 0) + '</td><td>' + (f.video || 0) + '</td><td>' + (f.reg || 0) + '</td><td>' + (f.verify || 0) + '</td><td><b>' + (f.download || 0) + '</b></td><td>' + (f.apk || 0) + '</td><td>' + pct(f.reg || 0, f.visit || 0) + '</td><td>' + (f.pvisit || 0) + '</td><td>' + (f.pjoin || 0) + '</td></tr>'; }).join('') +
        '</tbody></table></div>' : '<p class="hint">עוד אין כניסות מאז שהמשפך נוסף. מחר בבוקר כבר יהיו כאן מספרים.</p>';
      var D = (r.funnel && r.funnel.daily) || [];
      $('#src-days').innerHTML = D.length ? '<details style="margin-top:8px"><summary>📅 לפי יום</summary><div class="vis-scroll"><table class="adm-tbl"><thead><tr><th>יום</th><th>נכנסו</th><th>סרטון</th><th>נרשמו</th><th>הורידו</th></tr></thead><tbody>' +
        D.slice().reverse().map(function (d) { return '<tr><td>' + esc(d.day.split('-').reverse().join('/')) + '</td><td>' + (d.visit || 0) + '</td><td>' + (d.video || 0) + '</td><td>' + (d.reg || 0) + '</td><td>' + (d.download || 0) + '</td></tr>'; }).join('') + '</tbody></table></div></details>' : '';
      var P = R.filter(function (x) { return x.spend; });
      $('#sp-roi').innerHTML = P.length ? '<div class="vis-scroll"><table class="adm-tbl"><thead><tr><th>מקור</th><th>הוצאה</th><th>נרשמו</th><th>עלות לנרשם</th><th>משלמים</th><th>עלות ללקוח</th><th>הכנסות</th><th>החזר על כל ₪</th></tr></thead><tbody>' +
        P.map(function (x) { var roi = x.revenue / x.spend; return '<tr><td><b>' + esc(FS.srcName(x.src)) + '</b></td><td>' + ils(x.spend) + '</td><td>' + x.regs + '</td><td>' + (x.regs ? ils(x.spend / x.regs) : '—') + '</td><td>' + x.paying + '</td><td>' + (x.paying ? ils(x.spend / x.paying) : '—') + '</td><td>' + ils(x.revenue) + '</td><td><b style="color:' + (roi >= 1 ? '#1e8a4c' : '#b3261e') + '">' + roi.toFixed(2) + '</b></td></tr>'; }).join('') +
        '</tbody></table></div><p class="hint">החזר מעל 1 = הפרסום הכניס יותר ממה שעלה. ההכנסות הן כל מה ששילמו הלקוחות מאותו מקור (גם אחרי תקופת המודעה).</p>' : '<p class="hint">עוד לא נרשמה הוצאה על פרסום.</p>';
      $('#sp-list').innerHTML = A.length ? '<details style="margin-top:6px"><summary>🧾 כל ההוצאות (' + A.length + ')</summary>' + A.slice().reverse().map(function (x) { return '<div class="adm-row"><small>' + esc(String(x.date).split('-').reverse().join('/')) + '</small><b>' + esc(FS.srcName(x.src)) + '</b><span>' + ils(x.amount) + '</span><small style="flex:1">' + esc(x.note || '') + '</small><button class="btn line small" data-sp-del="' + esc(x.id) + '">🗑️</button></div>'; }).join('') + '</details>' : '';
      $$('[data-sp-del]', m).forEach(function (b) { b.addEventListener('click', function () {
        if (!window.confirm('למחוק את ההוצאה הזו?')) return;
        admin('ad-spend', { op: 'delete', id: b.dataset.spDel }).then(function (x) { if (x && x.ok) { last.adSpend = x.adSpend; last.funnel = x.funnel; last.sources = x.sources; money(last); } });
      }); });
    }
    $('#sp-add').addEventListener('click', function () {
      var a = Math.round(Number($('#sp-amt').value) || 0); if (a <= 0) return FS.toast('סכום בשקלים');
      var b = $('#sp-add'); b.disabled = true;
      admin('ad-spend', { op: 'add', src: $('#sp-src').value, amount: a, date: $('#sp-date').value, note: $('#sp-note').value.trim() }).then(function (x) {
        b.disabled = false;
        if (!x || !x.ok) return FS.toast('לא נשמר (' + ((x && x.error) || '') + ')');
        $('#sp-amt').value = ''; $('#sp-note').value = ''; FS.toast('✔ נרשם');
        last = last || {}; last.adSpend = x.adSpend; last.funnel = x.funnel; last.sources = x.sources; money(last);
      });
    });
    function load() {
      admin('lic-list').then(function (r) {
        if (r && r.ok) money(r); else $('#src-fn').innerHTML = '';
        if (!r || !r.ok) { $('#src-tbl').innerHTML = $('#src-last').innerHTML = '<p class="hint">לא נטען עכשיו (' + esc(FS.account && FS.account.msg ? FS.account.msg(r || {}) : (r && r.error) || '') + ').</p>'; return; }
        var S = r.sources || [], T = S.reduce(function (t, x) { return { regs: t.regs + x.regs, paying: t.paying + x.paying, revenue: t.revenue + x.revenue }; }, { regs: 0, paying: 0, revenue: 0 });
        $('#src-tbl').innerHTML = S.length ? '<p class="hint">סך הכל: ' + T.regs + ' נרשמו · ' + T.paying + ' משלמים · ' + ils(T.revenue) + '</p><div class="vis-scroll"><table class="adm-tbl"><thead><tr><th>מקור</th><th>נרשמו</th><th>אימתו</th><th>התחילו ניסיון</th><th>משלמים</th><th>הכנסות</th><th>נרשם ← משלם</th><th>אחרון</th></tr></thead><tbody>' +
          S.map(function (x) { return '<tr><td><b>' + esc(FS.srcName(x.src)) + '</b></td><td>' + x.regs + '</td><td>' + x.verified + '</td><td>' + x.trials + '</td><td><b>' + x.paying + '</b></td><td>' + ils(x.revenue) + '</td><td>' + pct(x.paying, x.regs) + '</td><td><small>' + (x.last ? new Date(x.last).toLocaleDateString('he-IL') : '—') + '</small></td></tr>'; }).join('') +
          '</tbody></table></div><p class="hint">"ישיר" = נכנסו לדף בלי קישור של ערוץ ובלי אתר שהפנה (למשל הקלידו את הכתובת). המקורות נספרים מגרסה 259 והלאה; מי שנרשם לפני כן מופיע כ"ישיר".</p>' : '<p class="hint">עוד אין נרשמים.</p>';
        var L = (r.leads || []).slice(0, 30);
        $('#src-last').innerHTML = L.length ? '<div class="vis-scroll"><table class="adm-tbl"><thead><tr><th>מי</th><th>מקור</th><th>מתי</th></tr></thead><tbody>' +
          L.map(function (x) { return '<tr><td><b>' + esc(x.name) + '</b> <small dir="ltr">' + esc(x.phone) + '</small></td><td>' + esc(FS.srcName(x.src || (x.ref ? 'partner' : 'direct'))) + (x.ref ? ' <small dir="ltr">' + esc(x.ref) + '</small>' : '') + '</td><td><small>' + new Date(x.firstAt || x.lastAt).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) + '</small></td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="hint">עוד אין נרשמים.</p>';
      });
    }
    $('#src-re').addEventListener('click', load);
    load();
  };
})();
