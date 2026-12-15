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
  function admin(a) { var f = (FS.license && FS.license.admin) || (FS.account && FS.account.admin); return f ? f(a) : Promise.resolve({ ok: false }); }

  FS.adminSources = function (m, c) {
    c.head(m, '📣 מאיפה הגיעו הנרשמים', 'קישור נפרד לכל ערוץ פרסום, וכמה נרשמו, התחילו ניסיון ושילמו מכל אחד. ככה יודעים איפה הפרסום משתלם.');
    m.insertAdjacentHTML('beforeend',
      '<section class="adm-card"><h3>🔗 קישור לכל ערוץ</h3><p class="hint">בכל פרסום שמים את הקישור של אותו ערוץ. גם בלי קישור מיוחד, הדף מזהה לבד מודעות ואתרים מוכרים (פייסבוק, אינסטגרם, גוגל, יוטיוב, טיקטוק).</p>' +
        '<div class="src-links">' + CH.map(function (k) { return '<div class="adm-row src-l"><b style="min-width:130px">' + esc(NAMES[k]) + '</b><input readonly dir="ltr" value="' + esc(DL + '?src=' + k) + '" style="flex:1"><button class="btn line small" data-copy="' + esc(DL + '?src=' + k) + '">📋 העתקה</button></div>'; }).join('') + '</div>' +
        '<div class="adm-row" style="margin-top:8px"><input id="src-own" dir="ltr" placeholder="שם משלך, באנגלית: למשל group-photographers" style="flex:1"><button class="btn gold small" id="src-make">🔗 יצירת קישור</button></div></section>' +
      '<section class="adm-card"><div class="adm-row"><h3 style="margin:0">📊 התוצאות לפי מקור</h3><button class="btn line small" id="src-re" style="margin-inline-start:auto">↻ רענון</button></div><div id="src-tbl"><p class="hint">טוען…</p></div></section>' +
      '<section class="adm-card"><h3>🕑 הנרשמים האחרונים</h3><div id="src-last"><p class="hint">טוען…</p></div></section>');
    $$('[data-copy]', m).forEach(function (b) { b.addEventListener('click', function () { copy(b.dataset.copy); }); });
    $('#src-make').addEventListener('click', function () {
      var v = $('#src-own').value.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9_-]/g, '').slice(0, 24);
      if (!v) return FS.toast('שם באנגלית, אותיות ומספרים');
      copy(DL + '?src=' + v); $('#src-own').value = v;
    });
    function load() {
      admin('lic-list').then(function (r) {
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
