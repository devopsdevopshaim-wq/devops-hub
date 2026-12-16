/* The owner's studio licences: who has אופטימוס, their personal code, which computer it is bound to, when it was last used.
   A code is issued per email and sent by email or WhatsApp; it works on one computer. The owner can free the computer (the
   person moved to a new one), issue a new code (the old one stops at once), cancel or restore, and delete. Every change goes to
   the sign-in server with the admin's session; nothing is decided in this page. */
(function () {
  'use strict';
  var FS = window.FS, $ = FS.$, $$ = FS.$$, LIC = FS.license, ACC = FS.account;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var DL = 'https://devopsdevopshaim-wq.github.io/devops-hub/frame-studio/download.html';
  var when = function (x) { return x ? new Date(x).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—'; };
  function wa(phone, text) { var d = String(phone || '').replace(/\D/g, '').replace(/^0/, '972'); return 'https://wa.me/' + d + '?text=' + encodeURIComponent(text); }
  function codeText(L) { return 'שלום ' + (L.name || '') + ',\nקוד ההפעלה האישי שלך לאופטימוס:\n' + L.code + '\n\nהורדה והתקנה: ' + DL + '\nבהפעלה מזינים את המייל ' + L.email + ' ואת הקוד.\nהקוד אישי ועובד במחשב אחד בלבד.'; }
  function copy(t) { return navigator.clipboard ? navigator.clipboard.writeText(t).then(function () { FS.toast('📋 הועתק'); }, function () { window.prompt('מעתיקים:', t); }) : window.prompt('מעתיקים:', t); }

  function vcmp(a, b) { var x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (var i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0) ? -1 : 1; return 0; }
  var METHODS = ['העברה בנקאית', 'הוראת קבע', 'ביט', 'פייבוקס', 'מזומן', 'צ׳ק', 'אחר'];
  function methodSel(id) { return '<select id="' + id + '">' + METHODS.map(function (x) { return '<option>' + x + '</option>'; }).join('') + '</select>'; }
  var PLAN_NAMES = { full: '💎 רישיון מלא', month: '📅 חודש', year: '📆 שנה', pass: '🎟️ כרטיס אירוע' };
  /* the plan as the owner sees it: trial (events and days left), free, pass, month/year, full */
  function planCell(L) {
    var p = L.plan || {}, d = function (x) { return x ? new Date(x).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' }) : ''; };
    var t = p.tier === 'trial' ? '<span class="lic-st wait">🎁 ניסיון</span><small>' + (p.events || 0) + '/' + (p.eventsMax || 2) + ' אירועים · עד ' + d(p.ends) + '</small>'
      : p.tier === 'pass' ? '<span class="lic-st on">🎟️ כרטיס אירוע</span><small>עד ' + when(p.until) + '</small>'
      : p.tier === 'pro' ? '<span class="lic-st on">' + (p.gift ? '🎁 מתנה' : p.until ? '📅 מנוי' : '💎 מלא') + '</span>' + (p.until ? '<small>עד ' + d(p.until) + '</small>' : '')
      : p.tier === 'free' ? '<span class="lic-st off">חינמי</span><small>' + (p.was === 'trial' ? 'הניסיון הסתיים' : p.was === 'sub' ? 'המנוי הסתיים' : '') + '</small>' : '';
    var off = (L.offers || []).length ? '<small class="lic-req">🏷️ ' + L.offers.map(function (o) { return o.kind === '1+1' ? '1+1' : o.pct + '%'; }).join(', ') + '</small>' : '';
    return t + off + (L.planReq ? '<small class="lic-req">📩 ביקש ' + esc(PLAN_NAMES[L.planReq.want] || L.planReq.want) + ' · ' + when(L.planReq.at) + '</small>' : '');
  }
  /* hours of use: total, the last 7 days, and the day it was last used */
  function hrs(m) { m = Math.round(m || 0); return m < 60 ? m + ' דק׳' : (Math.round(m / 6) / 10).toLocaleString('he-IL') + ' שעות'; }
  /* AI designs in the cloud: used out of how many (the licence's own number a month, or the plan's) */
  var AI_DEF = { free: [15, 'ביום'], trial: [150, 'בניסיון'], pass: [300, 'בכרטיס'], pro: [1500, 'בחודש'] };
  /* what a cloud design costs the owner: about 110 Workers AI neurons (FLUX.2 klein 4B, up to 1024px) at $0.011 per 1,000,
     after the free 10,000 a day. Shown in shekels; an estimate (retries and the bigger models cost more). */
  var AI_COST = 0.0012 * 3.7, PACKS_NOW = [];
  /* a small window of its own (the admin page has no studio dialogs) */
  function popup(title, html) {
    popClose();
    var o = document.createElement('div'); o.id = 'lic-pop'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true');
    o.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px';
    o.innerHTML = '<div class="adm-card" style="max-width:520px;width:100%;max-height:90vh;overflow:auto;position:relative;background:#1d1b22;color:#f3ead7"><button class="btn line small" data-pop-x style="position:absolute;inset-inline-end:10px;top:10px">✕</button><h3>' + title + '</h3>' + html + '</div>';
    o.addEventListener('click', function (e) { if (e.target === o || e.target.closest('[data-pop-x]')) popClose(); });
    document.body.appendChild(o); return o;
  }
  function popClose() { var o = document.getElementById('lic-pop'); if (o) o.remove(); }
  var ymNow = function () { return new Date(Date.now() + 2 * 3600000).toISOString().slice(0, 7); };
  function aiStat(L) {
    var a = L.ai || {}, u = a.use || {}, mo = u.m || {}, ym = ymNow(), ev = L.evDays || [];
    return { month: mo[ym] || 0, total: u.t || 0, evTotal: ev.length, evMonth: ev.filter(function (d) { return d.slice(0, 7) === ym; }).length };
  }
  var ils = function (v) { return '₪' + (v < 10 ? v.toFixed(2) : Math.round(v).toLocaleString('he-IL')); };
  function aiLine(L) {
    var a = L.ai || {}, own = a.max != null, d = AI_DEF[(L.plan || {}).tier] || AI_DEF.free, max = own ? a.max : d[0], per = own ? 'בחודש' : d[1];
    var u = a.use, n = 0, mk = ymNow(), st = aiStat(L);
    if (u) n = own ? (u.p === 'm' + mk ? u.n : 0) : u.n;
    var pk = a.pack && PACKS_NOW.filter(function (x) { return x.id === a.pack; })[0];
    return '<small class="lic-ai" title="עיצובי AI בענן. 🤖 בוחרים חבילה או כמות בחודש">🤖 ' + n + ' / ' + max + ' ' + per + (pk ? ' · ' + esc(pk.name) : own ? ' (הוגדר)' : '') + '</small>' +
      '<small class="lic-ai" title="עלות העיצובים לך (הערכה, לפני המכסה החינמית היומית של Cloudflare) ומספר האירועים (יום עם 20 הדפסות ומעלה)">📊 החודש: ' + st.month + ' עיצובים ≈ ' + ils(st.month * AI_COST) + ' · סה״כ ' + st.total + ' ≈ ' + ils(st.total * AI_COST) + '</small>' +
      '<small class="lic-ai">🎉 אירועים: ' + st.evMonth + ' החודש · ' + st.evTotal + ' סה״כ</small>';
  }
  function useCell(L) {
    var u = L.usage; if (!u || !u.min) return '<small>עוד לא נמדד</small>' + aiLine(L);
    var wk = 0, d = new Date(); for (var i = 0; i < 7; i++) { var k = new Date(d - i * 864e5).toISOString().slice(0, 10); wk += (u.days || {})[k] || 0; }
    return '<b>' + hrs(u.min) + '</b><small>השבוע ' + hrs(wk) + '</small><small>' + (u.prints || 0) + ' הדפסות · ' + (u.ai || 0) + ' AI</small>' + aiLine(L);
  }
  var nis = function (v) { return '₪' + Number(v || 0).toLocaleString('he-IL'); };
  /* how many times the installer was downloaded: GitHub counts every release asset (public, no key) */
  function downloads() {
    return fetch('https://api.github.com/repos/devopsdevopshaim-wq/devops-hub/releases?per_page=100', { headers: { Accept: 'application/vnd.github+json' } }).then(function (r) { return r.ok ? r.json() : []; }).then(function (rels) {
      var n = 0, week = 0, latest = '', builds = [], latestN = 0;
      (rels || []).filter(function (r) { return /^desktop-/.test(r.tag_name); }).forEach(function (r) {
        var m = /^desktop-v(\d+\.\d+\.\d+)$/.exec(r.tag_name); if (m) builds.push({ ver: m[1], at: r.published_at || r.created_at });
        if (r.tag_name === 'desktop-latest') latest = (r.name || '').replace(/^.*latest:\s*/, '').replace(/\)$/, '');
        var c = 0; (r.assets || []).forEach(function (a) { if (/\.exe$/i.test(a.name)) { n += a.download_count || 0; c += a.download_count || 0; } });
        if (m) builds[builds.length - 1].n = c; else if (r.tag_name === 'desktop-latest') latestN = c;
      });
      builds.sort(function (a, z) { return vcmp(z.ver, a.ver); });
      /* the week: a snapshot of the total kept here each day, so the admin sees how many were added in the last 7 days */
      var snaps = {}; try { snaps = JSON.parse(localStorage.getItem('fs-dl-snaps') || '{}'); } catch (e) {}
      var today = new Date().toISOString().slice(0, 10); if (snaps[today] == null) snaps[today] = n;
      Object.keys(snaps).forEach(function (d) { if (Date.now() - Date.parse(d) > 60 * 86400000) delete snaps[d]; });
      try { localStorage.setItem('fs-dl-snaps', JSON.stringify(snaps)); } catch (e) {}
      var old = Object.keys(snaps).filter(function (d) { return Date.now() - Date.parse(d) >= 6.5 * 86400000; }).sort().pop();
      return { n: n, latest: latest, latestN: latestN, builds: builds, week: old != null ? n - snaps[old] : null };
    }).catch(function () { return null; });
  }

  FS.adminLicenses = function (m, c) {
    c.head(m, '🔑 רישיונות סטודיו', 'מי משתמש באופטימוס: קוד הפעלה אישי לכל מייל, נעול למחשב אחד. רק אתה רואה את הקודים.');
    m.insertAdjacentHTML('beforeend',
      '<section class="adm-card lic-tasks" id="lic-tasks"><div class="adm-row"><h3 style="margin:0">📋 משימות לביצוע <span class="lic-badge" id="lic-tasks-n"></span></h3><label class="adm-chk" style="margin-inline-start:auto"><input type="checkbox" id="lic-tasks-done"> להציג גם מה שבוצע</label></div><div id="lic-tasks-body"><p class="hint">טוען…</p></div></section>' +
      '<section class="adm-card" id="lic-sec"><h3>🛡️ אבטחה</h3><div id="lic-sec-body"><p class="hint">טוען…</p></div></section>' +
      '<section class="adm-card lic-now" id="lic-now"><div class="adm-row"><h3 style="margin:0">📊 מצב עכשיו</h3><small id="lic-now-at" class="hint" style="margin-inline-start:auto"></small></div><div id="lic-now-body"><p class="hint">טוען…</p></div></section>' +
      '<section class="adm-card" id="lic-stats"></section><section class="adm-card" id="lic-dls"></section>' +
      '<section class="adm-card"><h3>➕ רישיון חדש</h3><div class="adm-grid lic-new">' +
      '<label class="adm-f"><span>שם</span><div class="adm-in"><input id="ln-name" maxlength="60"></div></label>' +
      '<label class="adm-f"><span>מייל</span><div class="adm-in"><input id="ln-email" type="email" dir="ltr"></div></label>' +
      '<label class="adm-f"><span>טלפון (לשליחה בוואטסאפ)</span><div class="adm-in"><input id="ln-phone" type="tel" dir="ltr"></div></label>' +
      '<label class="adm-f"><span>הערה (לא חובה)</span><div class="adm-in"><input id="ln-note" maxlength="200" placeholder="למשל: צלם, עובד במגנטים, לקוח"></div></label>' +
      '<label class="adm-f"><span>מחיר הרישיון (₪)</span><div class="adm-in"><input id="ln-price" inputmode="decimal" dir="ltr"></div></label></div>' +
      '<div class="adm-row"><label class="adm-chk"><input type="checkbox" id="ln-paid"> כבר שולם</label><span class="ln-pay" hidden><input id="ln-amount" inputmode="decimal" dir="ltr" placeholder="סכום" style="width:90px"> ' + methodSel('ln-method') + ' <input id="ln-ref" placeholder="אסמכתא / קבלה" style="width:140px"></span></div>' +
      '<div class="adm-row"><label class="adm-chk"><input type="checkbox" id="ln-send" checked> לשלוח את הקוד גם למייל</label><button class="btn gold" id="ln-go">🔑 הנפקת קוד</button></div>' +
      '<p class="hint">💡 התוכנה נפתחת רק אחרי שרשמת תשלום. אפשר להנפיק קוד עכשיו ולרשום את התשלום כשמתקבל.</p>' +
      '<p class="hint">הקוד נוצר אקראית בשרת ונשמר רק אצלך. בהפעלה הראשונה הוא ננעל למחשב של אותו אדם, ומחשב נוסף עם אותו קוד נחסם (ואתה מקבל התראה).</p></section>' +
      '<section class="adm-card" id="lic-promo"><h3>🎁 מבצעים ומתנות</h3><p class="hint">מתנה = ימים חינם של התוכנה המלאה (נפתח אצל הלקוח מיד, בחיבור הבא לאינטרנט). מבצע = 1+1 או הנחה באחוזים על תוכנית: הלקוח רואה אותו בחלון השדרוג, ו־1+1 מוחל לבד כשאתה רושם 💰 תשלום.</p>' +
        '<div class="adm-row"><span>למי:</span><label><input type="radio" name="pr-to" value="all" checked> כל הלקוחות</label><label><input type="radio" name="pr-to" value="some"> לקוחות שאבחר</label></div>' +
        '<div id="pr-pick" hidden style="max-height:220px;overflow:auto;border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:8px;margin:6px 0"></div>' +
        '<h4>🎁 מתנה: מנוי חינם</h4><div class="adm-row" style="flex-wrap:wrap;gap:10px;align-items:flex-end"><button class="btn line small" data-gift="7">שבוע חינם</button><button class="btn line small" data-gift="14">שבועיים חינם</button><button class="btn line small" data-gift="30">חודש חינם</button>' +
        '<span style="display:inline-flex;gap:6px;align-items:center">או <input id="pr-days" inputmode="numeric" dir="ltr" placeholder="10" style="width:70px"> ימים <button class="btn small" id="pr-gift">🎁 לתת</button></span>' +
        '<label class="adm-f" style="flex:0 0 260px;max-width:260px"><span>הערה (לא חובה)</span><div class="adm-in"><input id="pr-note" maxlength="120" placeholder="למשל: מבצע פתיחה"></div></label></div>' +
        '<h4>🏷️ מבצע</h4><div class="adm-row" style="flex-wrap:wrap;gap:10px;align-items:flex-end"><label class="adm-f" style="flex:0 0 170px;max-width:170px"><span>סוג</span><div class="adm-in"><select id="pr-kind"><option value="1+1">1+1 (עוד אחד חינם)</option><option value="percent">הנחה באחוזים</option></select></div></label>' +
        '<label class="adm-f" style="flex:0 0 170px;max-width:170px"><span>על</span><div class="adm-in"><select id="pr-plan"><option value="month">מנוי חודשי</option><option value="year">מנוי שנתי</option><option value="pass">כרטיס אירוע</option><option value="full" data-pct>רישיון מלא</option><option value="any" data-pct>כל התוכניות</option></select></div></label>' +
        '<span id="pr-pct-f" hidden style="display:inline-flex;gap:6px;align-items:center"><input id="pr-pct" inputmode="numeric" dir="ltr" placeholder="20" style="width:60px"> %</span>' +
        '<span style="display:inline-flex;gap:6px;align-items:center">עד <input id="pr-until" type="date" dir="ltr" style="width:150px"></span>' +
        '<label class="adm-f" style="flex:0 0 220px;max-width:220px"><span>כותרת ללקוח</span><div class="adm-in"><input id="pr-title" maxlength="80" placeholder="למשל: מבצע חנוכה"></div></label><button class="btn small" id="pr-offer">🏷️ לפרסם מבצע</button></div>' +
        '<div id="pr-list"></div></section>' +
      '<section class="adm-card"><h3>💰 מחיר ותנאים</h3><div class="adm-row"><label class="adm-f" style="max-width:240px"><span>מחיר ברירת מחדל לרישיון (₪)</span><div class="adm-in"><input id="ls-price" inputmode="decimal" dir="ltr"></div></label><label class="adm-f" style="max-width:150px"><span>🎟️ כרטיס אירוע</span><div class="adm-in"><input id="ls-pass" inputmode="decimal" dir="ltr"></div></label><label class="adm-f" style="max-width:150px"><span>📅 חודש</span><div class="adm-in"><input id="ls-month" inputmode="decimal" dir="ltr"></div></label><label class="adm-f" style="max-width:150px"><span>📆 שנה</span><div class="adm-in"><input id="ls-year" inputmode="decimal" dir="ltr"></div></label><button class="btn line small" id="ls-save">שמירה</button></div><div class="adm-grid"><label class="adm-f"><span>🏷️ מבצע (מופיע בדף ההורדה ובחלון השדרוג)</span><div class="adm-in"><input id="ls-promo" maxlength="400" placeholder="למשל: מחיר מייסדים: 20% הנחה ל־100 הרוכשים הראשונים"></div></label><label class="adm-f"><span>💳 תנאי תשלום</span><div class="adm-in"><input id="ls-terms" maxlength="600" placeholder="למשל: העברה בנקאית או הוראת קבע. קבלה למייל על כל תשלום."></div></label></div>' +
      '<h4>🤖 חבילות עיצובי AI בחודש</h4><p class="hint">החבילות שמופיעות ללקוחות בחלון השדרוג, ושבוחרים לכל לקוח ב־🤖. מחיר 0 = כלול במנוי. עלות לך: בערך ₪0.0045 לעיצוב, ועד כ־90 עיצובים ביום בחינם בתוכנית של Cloudflare.</p><div class="adm-grid" id="ls-packs"></div>' +
      '<h4>🏦 פרטי חשבון להעברה בנקאית / הוראת קבע</h4><p class="hint">בלי סליקה ובלי חברת תשלומים: הפרטים האלה לא מוצגים לאף אחד. כשמגיעה בקשת רכישה (📩 במשימות), אתה לוחץ "🏦 פרטי תשלום", והלקוח מקבל במייל (או בוואטסאפ) את הסכום, אסמכתא ואת פרטי החשבון. כשהכסף נכנס, רושמים 💰 תשלום: הכל נפתח אצלו, וקבלה ממוספרת נשלחת אליו (מקור) ואליך (העתק).</p><div class="adm-grid">' +
      [['bank-holder', 'שם בעל החשבון', 'חיים קריספין'], ['bank-bank', 'בנק', 'למשל: לאומי (10)'], ['bank-branch', 'סניף', '123'], ['bank-account', 'מספר חשבון', '123456']].map(function (k) { return '<label class="adm-f"><span>' + k[1] + '</span><div class="adm-in"><input id="ls-' + k[0] + '" maxlength="80" placeholder="' + k[2] + '"></div></label>'; }).join('') +
      '<label class="adm-f" style="grid-column:1/-1"><span>🔁 הוראת קבע (מה הלקוח עושה)</span><div class="adm-in"><input id="ls-bank-standing" maxlength="400" placeholder="למשל: למנוי חודשי: שולחים לי טופס הרשאה לחיוב חשבון חתום, ואני מקים את ההוראה בבנק."></div></label></div>' +
      '<h4>🧾 פרטי העסק על הקבלה</h4><div class="adm-grid">' +
      [['biz-name', 'שם העסק', 'פריים מגנטים'], ['biz-kind', 'סוג העסק', 'עוסק פטור / עוסק מורשה'], ['biz-id', 'מספר עוסק / ת.ז.', ''], ['biz-address', 'כתובת', '']].map(function (k) { return '<label class="adm-f"><span>' + k[1] + '</span><div class="adm-in"><input id="ls-' + k[0] + '" maxlength="120" placeholder="' + k[2] + '"></div></label>'; }).join('') + '</div><div class="adm-row"><div class="adm-row">' +
      '<a class="btn line small" href="agreement.html" target="_blank" rel="noopener">📄 הסכם הרכישה (v1)</a></div><p class="hint">🎁 כל מי שמוריד את התוכנה מקבל ניסיון חינם: הכל פתוח ל־2 אירועים או 30 יום (מה שמגיע אחרון). אחר כך היא עובדת בגרסה חינמית: פס "נערך באופטימוס" על כל הדפסה, 3 עיצובי AI ביום, בלי קולאז׳, עורך מסגרות מקצועי ו־AI מקומי. כל ניסיון חדש מגיע אליך כהתראה (ליד), ובקשות שדרוג מופיעות ברשימה עם 📩. המחירים כאן מופיעים ללקוח בחלון השדרוג. המחיר מופיע בדף ההורדה. כל רוכש מאשר את הסכם הרכישה בהפעלה, והאישור נרשם אצלך עם התאריך.</p></section>' +
      '<section class="adm-card" id="upd-card"><h3>⬆️ עדכוני גרסה לתוכנה</h3><p class="hint">כל גרסה חדשה של התוכנה נבנית לבד, אבל לקוחות לא מקבלים אותה עד שאתה מפרסם אותה כאן. עדכון שפורסם בתשלום נפתח ללקוח רק אחרי שאישרת אותו (עם התשלום). גרסה שהותקנה בלי אישור ננעלת, ומציעה ללקוח לחזור לגרסה המאושרת שלו. עדכון בחינם נפתח לכולם.</p><div id="upd-body"><p class="hint">טוען…</p></div></section>' +
      '<section class="adm-card"><h3>📝 נרשמים להורדה ולניסיון</h3><p class="hint">כל מי שנרשם בדף ההורדה או בתוכנה: שם מלא, טלפון ומייל. "✔ אומת" = הזין את הקוד שהגיע למייל. מי שלא קיבל מייל: הקוד שלו מופיע כאן (30 דקות), ושולחים לו בוואטסאפ בלחיצה.</p><div id="lead-list"><p class="hint">טוען…</p></div></section>' +
      '<section class="adm-card"><div class="adm-row"><h3 style="margin:0">רשימת הרישיונות</h3><input id="lic-q" placeholder="חיפוש שם / מייל / טלפון" style="margin-inline-start:auto"></div><div id="lic-list"><p class="hint">טוען…</p></div></section>');
    var ALL = [], q = '';
    var SET = { price: 1500 }, DLS = null, INST = null, PRICE = { full: 1500, month: 89, year: 790, pass: 79 };
    var PACKS_DEF = [{ id: 'basic', name: 'בסיסי', designs: 1500, price: 0 }, { id: 'pro', name: 'פרו', designs: 4000, price: 49 }, { id: 'biz', name: 'עסקי', designs: 10000, price: 119 }];
    function packsDraw() {
      var box = $('#ls-packs'); if (!box) return; SET.aiPacks = SET.aiPacks && SET.aiPacks.length ? SET.aiPacks : PACKS_DEF; PACKS_NOW = SET.aiPacks;
      box.innerHTML = SET.aiPacks.map(function (x, i) { return '<div class="adm-row" data-pi="' + i + '" data-id="' + esc(x.id) + '"><label class="adm-f"><span>שם</span><div class="adm-in"><input data-k="name" maxlength="30" value="' + esc(x.name) + '"></div></label><label class="adm-f" style="max-width:130px"><span>עיצובים בחודש</span><div class="adm-in"><input data-k="designs" inputmode="numeric" dir="ltr" value="' + x.designs + '"></div></label><label class="adm-f" style="max-width:120px"><span>תוספת לחודש (₪)</span><div class="adm-in"><input data-k="price" inputmode="decimal" dir="ltr" value="' + (x.price || 0) + '"></div></label><small>עלות לך עד ≈ ' + ils(x.designs * AI_COST) + '</small></div>'; }).join('');
    }
    /* ---------- 🎁 gifts and offers ---------- */
    var PN = { month: 'מנוי חודשי', year: 'מנוי שנתי', pass: 'כרטיס אירוע', full: 'רישיון מלא', any: 'כל התוכניות' };
    function prTo() { var all = document.querySelector('[name=pr-to]:checked').value === 'all'; if (all) return 'all'; return JSON.stringify(Array.prototype.map.call(document.querySelectorAll('#pr-pick input:checked'), function (x) { return x.value; })); }
    function prPick() {
      var box = $('#pr-pick'); if (!box) return; var was = {}; Array.prototype.forEach.call(box.querySelectorAll('input:checked'), function (x) { was[x.value] = 1; });
      box.innerHTML = '<label style="display:block;margin-bottom:6px"><input type="checkbox" id="pr-allbox"> <b>בחירת כולם</b></label>' + (ALL || []).map(function (L) {
        var p = L.plan || {}, tier = { pro: L.plan && L.plan.gift ? '🎁 מתנה' : '💎 משלם', pass: '🎟️ כרטיס', trial: '🎁 ניסיון', free: 'חינמי' }[p.tier] || '';
        return '<label style="display:block;padding:2px 0"><input type="checkbox" value="' + esc(L.email) + '"' + (was[L.email] ? ' checked' : '') + '> ' + esc(L.name || L.email) + ' <small class="hint">' + esc(L.email) + ' · ' + tier + '</small></label>';
      }).join('');
    }
    function prList() {
      var box = $('#pr-list'); if (!box) return; var O = (SET.offers || []).filter(function (o) { return !o.until || Date.parse(o.until) > Date.now() - 864e5 * 60; });
      box.innerHTML = !O.length ? '<p class="hint">אין מבצעים עדיין.</p>' : '<h4>מבצעים</h4><ul class="lic-task-list">' + O.slice().reverse().map(function (o) {
        var live = o.active !== false && (!o.until || Date.parse(o.until) > Date.now()), used = (ALL || []).filter(function (L) { return L.offers && false; }).length;
        return '<li><i>' + (o.kind === '1+1' ? '1+1' : o.pct + '%') + '</i><div><b>' + esc(o.title || (o.kind === '1+1' ? '1+1 על ' : o.pct + '% הנחה על ') + PN[o.plan]) + '</b><p>' + (o.kind === '1+1' ? 'משלמים על ' + PN[o.plan] + ', מקבלים עוד אחד חינם' : o.pct + '% הנחה על ' + PN[o.plan]) + ' · ' + (o.to === 'all' ? 'לכל הלקוחות' : 'ל־' + (o.to || []).length + ' לקוחות') + (o.until ? ' · עד ' + esc(o.until.slice(0, 10)) : '') + '</p><small>' + (live ? '🟢 פעיל' : '⏹ הסתיים') + '</small></div><span class="lic-task-act">' +
          (live ? '<button data-pstop="' + esc(o.id) + '">⏹ לעצור</button>' : '') + '<button data-pdel="' + esc(o.id) + '">🗑</button></span></li>';
      }).join('') + '</ul>';
    }
    function prDone(r, msg) { if (!r.ok) return FS.toast(ACC.msg(r), 6000); if (r.licenses) ALL = r.licenses; if (r.settings) SET = r.settings; draw(); prPick(); prList(); FS.toast(msg, 6000); }
    (function () {
      var root = $('#lic-promo'); if (!root) return;
      root.addEventListener('change', function (e) {
        if (e.target.name === 'pr-to') { $('#pr-pick').hidden = e.target.value === 'all'; if (e.target.value !== 'all') prPick(); }
        if (e.target.id === 'pr-allbox') Array.prototype.forEach.call(document.querySelectorAll('#pr-pick input[value]'), function (x) { x.checked = e.target.checked; });
        if (e.target.id === 'pr-kind') { var pct = e.target.value === 'percent'; $('#pr-pct-f').hidden = !pct; $('#pr-pct-f').style.display = pct ? 'inline-flex' : 'none'; Array.prototype.forEach.call(document.querySelectorAll('#pr-plan [data-pct]'), function (o) { o.disabled = !pct; }); if (!pct && /full|any/.test($('#pr-plan').value)) $('#pr-plan').value = 'month'; }
      });
      $('#pr-kind').dispatchEvent(new Event('change', { bubbles: true }));
      function gift(days) {
        var to = prTo(); if (to !== 'all' && to === '[]') return FS.toast('בוחרים לקוחות ברשימה, או "כל הלקוחות".');
        var who = to === 'all' ? 'לכל הלקוחות' : 'ל־' + JSON.parse(to).length + ' לקוחות';
        if (!confirm('לתת ' + days + ' ימים חינם של אופטימוס המלא ' + who + '?\n(רישיון מלא לא צריך מתנה ולא משתנה)')) return;
        LIC.admin('lic-gift', { days: String(days), to: to, note: $('#pr-note').value.trim() }).then(function (r) { prDone(r, '🎁 ניתנו ' + days + ' ימים חינם ל־' + (r.given || 0) + ' לקוחות.'); });
      }
      root.addEventListener('click', function (e) {
        var g = e.target.closest('[data-gift]'); if (g) return gift(Number(g.dataset.gift));
        if (e.target.closest('#pr-gift')) { var d = Math.round(Number($('#pr-days').value)); if (!(d >= 1 && d <= 365)) return FS.toast('כותבים מספר ימים (1 עד 365).'); return gift(d); }
        if (e.target.closest('#pr-offer')) {
          var to = prTo(); if (to !== 'all' && to === '[]') return FS.toast('בוחרים לקוחות ברשימה, או "כל הלקוחות".');
          var k = $('#pr-kind').value, pl = $('#pr-plan').value, pct = $('#pr-pct').value.trim();
          if (k === 'percent' && !(Number(pct) >= 1 && Number(pct) <= 90)) return FS.toast('אחוז הנחה בין 1 ל־90.');
          LIC.admin('lic-offer', { kind: k, plan: pl, pct: pct, to: to, until: $('#pr-until').value, title: $('#pr-title').value.trim() }).then(function (r) { prDone(r, '🏷️ המבצע פורסם. הלקוחות יראו אותו בחלון השדרוג בתוכנה.'); });
        }
        var st = e.target.closest('[data-pstop]'); if (st) LIC.admin('lic-offer', { op: 'stop', id: st.dataset.pstop }).then(function (r) { prDone(r, '⏹ המבצע נעצר.'); });
        var dl = e.target.closest('[data-pdel]'); if (dl && confirm('למחוק את המבצע?')) LIC.admin('lic-offer', { op: 'delete', id: dl.dataset.pdel }).then(function (r) { prDone(r, '🗑 נמחק.'); });
      });
    })();
    function prices() { packsDraw(); prList(); PRICE = { full: SET.price || 1500, month: SET.monthPrice || 89, year: SET.yearPrice || 790, pass: SET.passPrice || 79 }; $('#ls-price').value = PRICE.full; $('#ls-pass').value = PRICE.pass; $('#ls-month').value = PRICE.month; $('#ls-year').value = PRICE.year; $('#ls-promo').value = SET.promo || ''; $('#ls-terms').value = SET.terms || ''; var BI = SET.bankInfo || {}, BZ = SET.biz || {}, P = ((c.settings && c.settings()) || {}).pay || {};   /* empty: what the owner already set in "🏦 תשלום ובנק" */
      if (!BI.account && P.account) BI = { holder: P.holder, bank: [P.bankName, P.bankNo ? '(' + P.bankNo + ')' : ''].filter(Boolean).join(' '), branch: P.branch, account: P.account };
      if (!BZ.id && P.bizId) BZ = { name: '', kind: P.bizType === 'חברה' ? 'חברה בע״מ' : P.bizType ? 'עוסק ' + P.bizType : '', id: P.bizId, address: P.address }; ['holder', 'bank', 'branch', 'account', 'standing'].forEach(function (k) { $('#ls-bank-' + k).value = BI[k] || ''; }); ['name', 'kind', 'id', 'address'].forEach(function (k) { $('#ls-biz-' + k).value = BZ[k] || ''; }); }
    function stats() {
      var wk = Date.now() - 7 * 864e5;
      var n = ALL.length, paid = ALL.filter(function (l) { return l.paid; }).length, bound = ALL.filter(function (l) { return l.bound; }).length, on = ALL.filter(function (l) { return Date.parse(l.lastSeen || 0) > wk; }).length;
      var rev = 0, mon = 0, ym = new Date().toISOString().slice(0, 7);
      ALL.forEach(function (l) { (l.payments || []).forEach(function (p) { rev += p.amount || 0; if (String(p.date || '').slice(0, 7) === ym) mon += p.amount || 0; }); });
      var open = ALL.filter(function (l) { return !l.paid && l.active && !l.trial; }).reduce(function (t, l) { return t + (l.price || 0); }, 0);
      var I = INST || { total: {}, days: {} }, it = I.total || {}, iw = { studio: 0, phone: 0, live: 0 };
      Object.keys(I.days || {}).forEach(function (d) { if (Date.now() - Date.parse(d) < 7 * 86400000) Object.keys(iw).forEach(function (k) { iw[k] += (I.days[d][k] || 0); }); });
      $('#lic-dls').innerHTML = '<h4>⬇️ הורדות והתקנות</h4><div class="vis-stats">' +
        '<div><b>' + (DLS ? DLS.n : '…') + '</b><span>💻 הורדות התוכנה למחשב (סה״כ)</span></div>' +
        '<div><b>' + (DLS && DLS.week != null ? '+' + DLS.week : '—') + '</b><span>השבוע' + (DLS && DLS.week == null ? ' (נספר מהיום)' : '') + '</span></div>' +
        '<div><b>' + (DLS ? (DLS.latestN || 0) : '…') + '</b><span>מהגרסה האחרונה' + (DLS && DLS.latest ? ' ' + esc(DLS.latest) : '') + '</span></div>' +
        '<div><b>' + (it.studio || 0) + '</b><span>📲 התקנות הסטודיו מהדפדפן' + (iw.studio ? ' · השבוע ' + iw.studio : '') + '</span></div>' +
        '<div><b>' + (it.phone || 0) + '</b><span>📱 התקנות אפליקציית הניהול' + (iw.phone ? ' · השבוע ' + iw.phone : '') + '</span></div>' +
        '<div><b>' + (it.live || 0) + '</b><span>🎉 התקנות אפליקציית האורחים' + (iw.live ? ' · השבוע ' + iw.live : '') + '</span></div></div>' +
        (DLS && DLS.builds && DLS.builds.length ? '<details><summary>לפי גרסה</summary><table class="adm-tbl"><tbody>' + DLS.builds.slice(0, 12).map(function (x) { return '<tr><td dir="ltr">' + esc(x.ver) + '</td><td>' + when(x.at) + '</td><td><b>' + (x.n || 0) + '</b> הורדות</td></tr>'; }).join('') + '</tbody></table></details>' : '') +
        '<p class="hint">הורדות מחנויות האפליקציות (כשיעלו לחנות) מופיעות בלוח של החנות עצמה.</p>';
      $('#lic-stats').innerHTML = '<div class="vis-stats">' +
        '<div><b>' + (DLS ? DLS.n : '…') + '</b><span>הורדות של התוכנה' + (DLS && DLS.latest ? ' (גרסה ' + esc(DLS.latest) + ')' : '') + '</span></div>' +
        '<div><b>' + ALL.filter(function (l) { return l.plan && l.plan.tier === 'trial'; }).length + '</b><span>🎁 בניסיון חינם</span></div><div><b>' + ALL.filter(function (l) { return l.planReq; }).length + '</b><span>📩 בקשות שדרוג</span></div>' +
        '<div><b>' + n + '</b><span>רישיונות שהונפקו</span></div><div><b>' + paid + '</b><span>שולמו</span></div><div><b>' + bound + '</b><span>מותקנים במחשב</span></div><div><b>' + on + '</b><span>השתמשו השבוע</span></div>' +
        '<div><b>' + nis(rev) + '</b><span>הכנסות מהתוכנה</span></div><div><b>' + nis(mon) + '</b><span>החודש</span></div><div><b>' + nis(open) + '</b><span>ממתין לתשלום</span></div></div>' +
        '<div class="adm-row"><a class="btn line small" href="download.html" target="_blank" rel="noopener">⬇ דף ההורדה</a><button class="btn line small" id="lic-dl-copy">📋 העתקת קישור ההורדה</button></div>';
      $('#lic-dl-copy').addEventListener('click', function () { copy(DL); });
    }
    function row(L) {
      var st = !L.active ? '<span class="lic-st off">⛔ מבוטל</span>' : L.bound ? '<span class="lic-st on">✔ מותקן</span>' : '<span class="lic-st wait">⏳ ממתין להפעלה</span>';
      return '<tr data-e="' + esc(L.email) + '"><td><b>' + esc(L.name) + '</b><small dir="ltr">' + esc(L.email) + '</small><small>' + esc(L.phone) + '</small>' + (L.note ? '<small class="lic-note">' + esc(L.note) + '</small>' : '') + '</td>' +
        '<td><code class="lic-code">' + esc(L.code) + '</code></td>' +
        '<td>' + planCell(L) + (L.paid ? '<span class="lic-st on">✔ שולם</span><small>' + nis((L.payments || []).reduce(function (t, p) { return t + (p.amount || 0); }, 0)) + ((L.payments || [])[0] ? ' · ' + esc(L.payments[L.payments.length - 1].method || '') : '') + '</small>' : L.trial ? '' : '<span class="lic-st wait">⏳ לא שולם</span><small>מחיר ' + nis(L.price) + '</small>') +
          (L.agreement ? '<small>📄 הסכם ' + esc(L.agreement.ver) + ' אושר ' + when(L.agreement.at) + '</small>' : '') + '</td>' +
        '<td>' + useCell(L) + '</td>' +
        '<td>' + st + (L.session ? '<small><span class="dot on"></span>מחובר</small>' : '') + '</td>' +
        '<td>' + (L.bound ? '<small>' + (L.desktop ? '💻 תוכנה' : '🌐 דפדפן') + (L.platform ? ' · ' + esc(L.platform) : '') + '</small><small>מאז ' + when(L.boundAt) + '</small>' + (L.bound2 ? '<small>➕ מחשב גיבוי מאז ' + when(L.boundAt2) + '</small>' : '') + (L.activeAt && Date.now() - L.activeAt < 4 * 60000 ? '<small>🟢 עובד עכשיו ב' + (L.activeOn === 2 ? 'מחשב הגיבוי' : 'מחשב הראשי') + '</small>' : '') : '—') + (L.appVer ? '<small>⬆️ מאושר עד <span dir="ltr">' + esc(L.appVer) + '</span>' + (L.version && L.version !== L.appVer ? ' · מותקן <span dir="ltr">' + esc(L.version) + '</span>' : '') + '</small>' : '') + (L.updReq ? '<small class="lic-st wait">' + (L.updReq.paid ? '💰 שילם על עדכון ' : '📨 ביקש עדכון ') + esc(L.updReq.ver) + '</small>' : '') + '</td>' +
        '<td>' + when(L.lastSeen) + (L.lastIp ? '<small dir="ltr">' + esc(L.lastIp) + '</small>' : '') + '</td>' +
        '<td class="act lic-act">' +
          '<button data-a="pay" title="רישום תשלום">💰</button><button data-a="upd" title="אישור עדכון גרסה">⬆️</button><button data-a="copy" title="העתקת הקוד וההוראות">📋</button>' +
          (L.phone ? '<a target="_blank" rel="noopener" href="' + esc(wa(L.phone, codeText(L))) + '" title="שליחה בוואטסאפ">💬</a>' : '') +
          '<button data-a="mail" title="שליחה למייל">✉️</button><button data-a="ai" title="כמה עיצובי AI בענן בחודש">🤖</button>' +
          (L.bound ? '<button data-a="release" title="שחרור המחשבים (מעבר למחשב חדש; גם מחשב הגיבוי)">🔓</button>' : '') +
          '<button data-a="rotate" title="קוד חדש (הישן מפסיק לעבוד)">♻️</button>' +
          (L.trial ? '<button data-a="trelease" title="ניסיון חדש מההתחלה (גם במחשב אחר)">🔄</button>' : '') +
          '<button data-a="toggle" title="' + (L.active ? 'ביטול הרישיון' : 'הפעלה מחדש') + '">' + (L.active ? '⛔' : '✅') + '</button>' +
          '<button data-a="history" title="היסטוריה">🕘</button><button data-a="delete" title="מחיקה">🗑</button></td></tr>' +
        '<tr class="lic-pay" data-p="' + esc(L.email) + '" hidden><td colspan="8"><div class="adm-row"><b>💰 רישום תשלום:</b><select class="lp-plan">' + ['full', 'month', 'year', 'pass'].map(function (k) { return '<option value="' + k + '"' + (L.planReq && L.planReq.want === k ? ' selected' : '') + '>' + PLAN_NAMES[k] + '</option>'; }).join('') + '</select><input class="lp-amount" inputmode="decimal" dir="ltr" placeholder="סכום" value="' + (L.planReq ? (PRICE[L.planReq.want] || '') : L.paid ? '' : (L.price || '')) + '" style="width:90px"><input class="lp-date" type="date" value="' + new Date().toISOString().slice(0, 10) + '">' + '<select class="lp-method">' + METHODS.map(function (x) { return '<option>' + x + '</option>'; }).join('') + '</select><input class="lp-ref" placeholder="אסמכתא / קבלה" style="width:140px"><button class="btn gold small lp-go">שמירה</button></div>' + ((L.payments || []).length ? '<ul class="lic-pays">' + L.payments.map(function (p) { return '<li>' + esc(p.date) + ' · ' + nis(p.amount) + ' · ' + esc(p.method || '') + (p.ref ? ' · ' + esc(p.ref) : '') + (p.receipt ? ' · 🧾 קבלה ' + esc(p.receipt) : '') + ' <button class="link lp-undo" data-at="' + esc(p.at) + '">מחיקה</button></li>'; }).join('') + '</ul>' : '') + '</td></tr>' +
        '<tr class="lic-hist" data-h="' + esc(L.email) + '" hidden><td colspan="8"><ul>' + (L.history || []).map(function (h) { return '<li>' + when(h.at) + ' · ' + esc(h.what) + (h.ip ? ' · <span dir="ltr">' + esc(h.ip) + '</span>' : '') + (h.ua ? ' · <small>' + esc(h.ua) + '</small>' : '') + '</li>'; }).join('') + '</ul></td></tr>';
    }
    function draw() {
      stats();
      var l = ALL.filter(function (L) { return !q || (L.name + ' ' + L.email + ' ' + L.phone + ' ' + L.note).toLowerCase().indexOf(q.toLowerCase()) > -1; });
      $('#lic-list').innerHTML = l.length ? '<div class="vis-scroll"><table class="adm-tbl lic-tbl"><thead><tr><th>מי</th><th>קוד</th><th>תשלום</th><th>⏱️ שימוש</th><th>מצב</th><th>מחשב</th><th>שימוש אחרון</th><th></th></tr></thead><tbody>' + l.map(row).join('') + '</tbody></table></div>'
        : '<p class="hint">' + (q ? 'לא נמצא.' : 'עוד אין רישיונות. מנפיקים את הראשון למעלה.') + '</p>';
      $$('#lic-list tr[data-e]').forEach(function (tr) {
        var L = ALL.filter(function (x) { return x.email === tr.dataset.e; })[0];
        $$('[data-a]', tr).forEach(function (b) { b.addEventListener('click', function () { act(b.dataset.a, L); }); });
      });
      $$('#lic-list tr[data-p]').forEach(function (tr) {
        var email = tr.dataset.p;
        $('.lp-go', tr).addEventListener('click', function () {
          var amt = $('.lp-amount', tr).value.trim(); if (!(Number(amt) > 0)) return FS.toast('סכום התשלום.');
          var plan = $('.lp-plan', tr).value;
          LIC.admin('lic-pay', { email: email, plan: plan, amount: amt, date: $('.lp-date', tr).value, method: $('.lp-method', tr).value, ref: $('.lp-ref', tr).value.trim() }).then(function (r) { done(r, '💰 התשלום נרשם (' + PLAN_NAMES[plan] + ').' + (r.receipt ? ' 🧾 קבלה מס׳ ' + r.receipt + ' נשלחה ללקוח, והעתק אליך.' : '') + ' אצל הלקוח הכל נפתח בחיבור הבא לאינטרנט.'); });
        });
        $('.lp-plan', tr).addEventListener('change', function () { $('.lp-amount', tr).value = PRICE[this.value] || ''; });
        $$('.lp-undo', tr).forEach(function (b) { b.addEventListener('click', function () { if (!confirm('למחוק את התשלום הזה? אם לא נשאר תשלום, התוכנה תיחסם אצל הלקוח.')) return; LIC.admin('lic-pay', { email: email, undo: '1', at: b.dataset.at }).then(function (r) { done(r, 'התשלום נמחק.'); }); }); });
      });
    }
    var LEADS = [];
    function leadsDraw() {
      var box = $('#lead-list'); if (!box) return;
      if (!LEADS.length) { box.innerHTML = '<p class="hint">עוד אין נרשמים.</p>'; return; }
      var ver = LEADS.filter(function (x) { return x.verified; }).length;
      box.innerHTML = '<p class="hint">' + LEADS.length + ' נרשמו · ' + ver + ' אומתו · ' + LEADS.filter(function (x) { return x.app; }).length + ' התקינו ונכנסו לתוכנה</p><div class="vis-scroll"><table class="adm-tbl"><thead><tr><th>מי</th><th>טלפון</th><th>איפה</th><th>אימות</th><th>מתי</th><th></th></tr></thead><tbody>' +
        LEADS.map(function (x) {
          var waCode = x.code ? wa(x.phone, 'שלום ' + x.name + ', קוד האימות שלך לאופטימוס: ' + x.code) : '';
          return '<tr><td><b>' + esc(x.name) + '</b><small dir="ltr">' + esc(x.email) + '</small></td><td dir="ltr">' + esc(x.phone) + '</td><td>' + (x.app ? '💻 בתוכנה' : x.where === 'app' ? '💻 בתוכנה' : '⬇ דף ההורדה') + (x.downloads ? '<small>' + x.downloads + ' הורדות</small>' : '') + (x.src || x.ref ? '<small>📣 ' + esc(FS.srcName ? FS.srcName(x.src || 'partner') : (x.src || 'שותף')) + (x.ref ? ' · ' + esc(x.ref) : '') + '</small>' : '') + '</td>' +
            '<td>' + (x.verified ? '<span class="lic-st on">✔ אומת</span><small>' + when(x.verifiedAt) + '</small>' : '<span class="lic-st wait">⏳ לא אומת</span>' + (x.code ? '<small>קוד: <b dir="ltr">' + esc(x.code) + '</b></small>' : '')) + '</td>' +
            '<td>' + when(x.lastAt) + '</td><td class="act">' + (waCode ? '<a target="_blank" rel="noopener" href="' + esc(waCode) + '" title="שליחת הקוד בוואטסאפ">💬 קוד</a>' : '') +
            '<a target="_blank" rel="noopener" href="' + esc(wa(x.phone, 'שלום ' + x.name + ', כאן חיים מאופטימוס. ראיתי שנרשמת לניסיון, אשמח לעזור בהתחלה 🙂')) + '" title="וואטסאפ">💬</a><a href="tel:' + esc(x.phone) + '" title="שיחה">📞</a>' +
            '<button data-ld="' + esc(x.email) + '" title="מחיקה מהרשימה">🗑</button></td></tr>';
        }).join('') + '</tbody></table></div>';
      Array.prototype.forEach.call(box.querySelectorAll('[data-ld]'), function (b) { b.addEventListener('click', function () { if (!confirm('למחוק את ' + b.dataset.ld + ' מרשימת הנרשמים?')) return; LIC.admin('lead-delete', { email: b.dataset.ld }).then(function (r) { if (r.ok) { LEADS = r.leads || []; leadsDraw(); } }); }); });
    }
    /* the to-do list: every lead and customer who needs something from the owner, worked out from the lists; "✔ בוצע" is kept */
    var DONE = {}, BLOCKED = [], SEC = [], SECST = {};
    var SECN = { origin: 'בקשה מאתר זר נחסמה', 'admin-fail': 'סיסמת מנהל שגויה ממכשיר לא מוכר', 'admin-new': 'כניסת מנהל ממכשיר חדש', 'admin-only': 'ניסיון לפעולת מנהל בלי הרשאה', lock: 'נעילה', 'bad-code': 'קודים שגויים' };
    function secDraw() {
      var box = $('#lic-sec-body'); if (!box) return;
      var day = SEC.filter(function (x) { return Date.now() - Date.parse(x.at) < 864e5 && x.kind !== 'admin-new'; }).length;
      box.innerHTML = '<ul class="lic-sec-ok">' +
        '<li>✔ כל התקשורת מוצפנת (HTTPS), והשרת מקבל בקשות רק מהאתר שלך</li><li>✔ סיסמאות נשמרות רק כגיבוב מוצפן; אף אחד, גם לא אתה, לא יכול לקרוא אותן</li>' +
        '<li>✔ ניסיונות ניחוש נחסמים אוטומטית, והמכשירים שלך (' + (SECST.adminDevices || 0) + ') אף פעם לא נחסמים</li><li>✔ קודי הפעלה ואימות נעולים למחשב ולמייל, עם הגבלת ניסיונות</li>' +
        '<li>✔ כל ניסיון חשוד נרשם כאן, ואתה מקבל התראה למייל (פעם בשעה לכל סוג) ובחלון קופץ</li>' +
        (SECST.twoFactor ? '<li>✔ אימות דו־שלבי למנהל פעיל</li>' : '<li class="warn">⚠️ אימות דו־שלבי למנהל עוד לא הופעל. זו ההגנה החשובה ביותר: <a href="../portfolio/admin-2fa.html" target="_blank" rel="noopener">הפעלה (5 דקות) ←</a></li>') + '</ul>' +
        '<h4>אירועים אחרונים ' + (day ? '<span class="lic-badge">' + day + ' היום</span>' : '<small class="hint">(אין היום)</small>') + '</h4>' +
        (SEC.length ? '<ul class="lic-act-feed">' + SEC.slice(0, 30).map(function (x) { return '<li><small>' + when(x.at) + '</small> ' + esc(SECN[x.kind] || x.kind) + ' · ' + esc(x.text) + (x.who ? ' · <span dir="ltr">' + esc(x.who) + '</span>' : '') + ' · <span dir="ltr">' + esc(x.ip) + '</span></li>'; }).join('') + '</ul>' : '<p class="hint">✔ לא נרשמו ניסיונות חשודים.</p>');
    }
    function tasks() {
      var t = Date.now(), DAY = 864e5, out = [], byEmail = {};
      ALL.forEach(function (L) { byEmail[L.email] = L; });
      LEADS.forEach(function (x) {
        var L = byEmail[x.email];
        if (!x.verified && x.code) out.push({ key: 'code:' + x.email + ':' + x.lastAt, at: x.lastAt, icon: '⏳', who: x, what: 'נרשם/ה ולא הזין/ה קוד. לשלוח את הקוד בוואטסאפ: ' + x.code, code: x.code });
        out.push({ key: 'call:' + x.email, at: x.firstAt || x.lastAt, icon: '📞', who: x, what: (x.verified ? 'נרשם/ה ואימת/ה' : 'נרשם/ה') + (x.app || L ? ' והתקין/ה את התוכנה' : ' להורדה') + '. שיחת היכרות ועזרה בהתחלה' });
      });
      BLOCKED.forEach(function (x) {
        out.push({ key: 'blocked:' + x.email + ':' + x.at, at: x.at, icon: '🚫', who: x, hot: true, release: x.email,
          what: 'ניסה/תה להתחיל ניסיון נוסף ונחסם/ה: ' + ({ email: 'המייל כבר קיבל ניסיון במחשב אחר', computer: 'המחשב כבר קיבל ניסיון', phone: 'הטלפון כבר קיבל ניסיון', network: 'מהרשת הזו כבר היה ניסיון' }[x.why] || x.why) + (x.prev && x.prev !== x.email ? ' (' + x.prev + ')' : '') + '. לשחרר?' });
      });
      ALL.forEach(function (L) {
        var p = L.plan || {}, used = L.usage && L.usage.min;
        if (L.updReq) out.push({ key: 'upd:' + L.email + ':' + L.updReq.at, at: L.updReq.at, icon: '⬆️', who: L, what: (L.updReq.paid ? '💰 דיווח/ה ששילם/ה על העדכון לגרסה ' + L.updReq.ver + ' (' + (L.updReq.paid.method || '—') + (L.updReq.paid.ref ? ', אסמכתא ' + L.updReq.paid.ref : '') + '). בודקים שהכסף נכנס ומאשרים: קבלה יוצאת במייל' : L.updReq.agreed ? 'אישר/ה עדכון לגרסה ' + L.updReq.ver + ' ותשלום ' + nis(L.updReq.price) + ' (פרטי התשלום נשלחו אליו). מחכים לתשלום' : 'מבקש/ת עדכון לגרסה ' + L.updReq.ver + ' (מאושר עד ' + (L.appVer || '—') + '). אחרי התשלום: אישור'), upd: L.email, hot: true });
        if (L.planReq) out.push({ key: 'req:' + L.email + ':' + L.planReq.at, at: L.planReq.at, icon: '📩', who: L, what: 'ביקש/ה ' + (PLAN_NAMES[L.planReq.want] || L.planReq.want) + (L.planReq.note ? ' (' + L.planReq.note + ')' : '') + (L.payDetails && L.payDetails.at > L.planReq.at ? '. 🏦 נשלחו פרטי תשלום (' + nis(L.payDetails.amount) + ', אסמכתא ' + L.payDetails.ref + '). כשהכסף נכנס: 💰 רישום תשלום' : '. שולחים פרטי תשלום (🏦), וכשהכסף נכנס רושמים תשלום (💰)'), pay: L.email, bank: L.email, want: L.planReq.want, hot: true });
        if (p.tier === 'trial' && p.ends && Date.parse(p.ends) - t < 3 * DAY && Date.parse(p.ends) > t) out.push({ key: 'end:' + L.email + ':' + p.ends, at: new Date(Date.parse(p.ends) - 3 * DAY).toISOString(), icon: '⌛', who: L, what: 'הניסיון נגמר בעוד ' + Math.max(1, Math.ceil((Date.parse(p.ends) - t) / DAY)) + ' ימים. להציע מבצע' });
        if (p.tier === 'trial' && !used && L.createdAt && t - Date.parse(L.createdAt) > DAY) out.push({ key: 'idle:' + L.email, at: new Date(Date.parse(L.createdAt) + DAY).toISOString(), icon: '😴', who: L, what: 'בניסיון ועוד לא עבד/ה עם התוכנה. לעזור בהתחלה' });
        if (p.tier === 'free' && p.was === 'trial') out.push({ key: 'free:' + L.email, at: L.lastSeen || L.createdAt, icon: '🔁', who: L, what: 'הניסיון הסתיים ועבר/ה לגרסה החינמית. להציע שדרוג' });
        if (p.tier === 'free' && p.was === 'sub') out.push({ key: 'renew:' + L.email + ':' + (L.paidUntil || ''), at: L.paidUntil, icon: '📅', who: L, what: 'המנוי נגמר. להציע חידוש' });
      });
      return out.sort(function (a, z) { return (z.hot ? 1 : 0) - (a.hot ? 1 : 0) || Date.parse(z.at || 0) - Date.parse(a.at || 0); });
    }
    /* v262 📞 what to write and what to say, by the kind of task: a personal message to one person who registered (service, not
       advertising), and a short call script. The owner edits the WhatsApp text before sending, as always. */
    var SAY = {
      call: { m: 'היי {n}, כאן חיים מאופטימוס 🙂 ראיתי שנרשמת. רציתי לוודא שההתקנה עברה בסדר. יש לך אירוע קרוב? אשמח לעזור לך להכין אותו, זה לוקח 10 דקות.',
        s: ['מציגים את עצמכם: "כאן חיים מאופטימוס, יש לך 2 דקות?"', 'שואלים: איזה אירועים אתה עושה? בערך כמה בחודש? איזו מדפסת?', 'מציעים: "בוא נכין יחד את האירוע הקרוב, 10 דקות בטלפון או בזום."', 'קובעים מועד, ומסמנים ✔ בוצע.'] },
      idle: { m: 'היי {n}, כאן חיים מאופטימוס. ראיתי שעוד לא יצא לך לעבוד עם התוכנה. רוצה שנעשה יחד 10 דקות ותראה איך מוציאים מגנט ראשון?',
        s: ['שואלים מה עצר: ההתקנה? המדפסת? לא היה זמן?', 'פותרים את זה בשיחה, או קובעים 10 דקות יחד.', 'מזכירים שהניסיון נספר לפי אירועים, אז כדאי לנסות באירוע אמיתי.'] },
      end: { m: 'היי {n}, כאן חיים מאופטימוס. הניסיון שלך נגמר בעוד כמה ימים. איך היה? אם יש לך אירוע קרוב, אשמח לשלוח לך את האפשרויות להמשך.',
        s: ['שואלים: "איך היה? מה הכי עזר לך?"', 'שואלים כמה אירועים יש לו בחודש הקרוב.', 'אירוע אחד: כרטיס אירוע. שניים ומעלה בחודש: מנוי שנתי משתלם יותר.', 'מציעים לשלוח פרטי תשלום. מיד כשמשלם הכל נפתח לבד.'] },
      free: { m: 'היי {n}, כאן חיים מאופטימוס. הניסיון הסתיים והתוכנה עברה לגרסה החינמית. רוצה להמשיך עם הכל פתוח (בלי הפס בהדפסה, עם כל עיצובי ה־AI)? אשלח לך את האפשרויות.',
        s: ['שואלים אם המשיך לעבוד עם הגרסה החינמית, ומה חסר לו בה.', 'מציעים את התוכנית שמתאימה לכמות האירועים שלו.', 'אם עכשיו לא: שואלים מתי האירוע הבא, ורושמים תזכורת ביומן.'] },
      renew: { m: 'היי {n}, כאן חיים מאופטימוס. המנוי שלך הסתיים. לחדש לך? מיד כשהתשלום מתקבל הכל נפתח בתוכנה.', s: ['שואלים איך היה, ומציעים חידוש לשנה (משתלם מחודשי).'] },
      req: { m: 'היי {n}, כאן חיים מאופטימוס. קיבלתי את הבקשה שלך 🙏 אני שולח לך עכשיו את פרטי התשלום, ומיד כשהוא מתקבל הכל נפתח בתוכנה.', s: ['שולחים פרטי תשלום בכפתור 🏦, ומאשרים בוואטסאפ שהגיעו.'] },
      blocked: { m: 'היי {n}, כאן חיים מאופטימוס. ראיתי שניסית להתחיל ניסיון חדש. במה אפשר לעזור?', s: ['בודקים אם זה לקוח קיים שהחליף מחשב, או מישהו חדש. אם צריך, לוחצים 🔓 שחרור.'] }
    };
    function sayFor(x) { var k = String(x.key || '').split(':')[0], w = x.who || {}, n = String(w.name || '').split(' ')[0];
      if (x.code) return { m: 'שלום ' + (w.name || '') + ', קוד האימות שלך לאופטימוס: ' + x.code, s: null };
      var S = SAY[k]; return S ? { m: S.m.replace('{n}', n), s: S.s } : { m: 'שלום ' + (w.name || '') + ', כאן חיים מאופטימוס 🙂', s: null }; }
    function tasksDraw() {
      var box = $('#lic-tasks-body'); if (!box) return;
      var all = tasks(), showDone = $('#lic-tasks-done').checked, open = all.filter(function (x) { return !DONE[x.key]; }), l = showDone ? all : open;
      $('#lic-tasks-n').textContent = open.length || '';
      box.innerHTML = !l.length ? '<p class="hint">✔ אין משימות פתוחות.</p>' : '<ul class="lic-task-list">' + l.map(function (x) {
        var w = x.who, ph = w.phone || '', done = !!DONE[x.key];
        var say = sayFor(x), msg = say.m;
        return '<li class="' + (done ? 'done' : '') + (x.hot ? ' hot' : '') + '"><i>' + x.icon + '</i><div><b>' + esc(w.name || w.email) + '</b> <small dir="ltr">' + esc(ph) + '</small><p>' + esc(x.what) + '</p>' + (say.s && !done ? '<details class="lic-say"><summary>📋 מה להגיד בשיחה</summary><ol>' + say.s.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ol></details>' : '') + '<small>' + when(x.at) + '</small></div><span class="lic-task-act">' +
          (ph ? '<a target="_blank" rel="noopener" href="' + esc(wa(ph, msg)) + '" title="וואטסאפ">💬</a><a href="tel:' + esc(ph) + '" title="שיחה">📞</a>' : '') +
          (x.bank ? '<button data-tbank="' + esc(x.bank) + '" data-want="' + esc(x.want || '') + '" title="שליחת פרטי העברה בנקאית / הוראת קבע ללקוח במייל">🏦 פרטי תשלום</button>' : '') +
          (x.pay ? '<button data-tpay="' + esc(x.pay) + '" title="רישום תשלום">💰</button>' : '') +
          (x.upd ? '<button data-tupd="' + esc(x.upd) + '" title="אישור העדכון">✔ אישור עדכון</button>' : '') +
          (x.release ? '<button data-trel="' + esc(x.release) + '" title="לאפשר לו ניסיון">🔓 שחרור</button>' : '') +
          '<button data-tdone="' + esc(x.key) + '"' + (done ? ' data-undo="1"' : '') + '>' + (done ? '↩ להחזיר' : '✔ בוצע') + '</button></span></li>';
      }).join('') + '</ul>';
      Array.prototype.forEach.call(box.querySelectorAll('[data-tdone]'), function (b) { b.addEventListener('click', function () {
        var k = b.dataset.tdone, undo = b.dataset.undo; if (undo) delete DONE[k]; else DONE[k] = new Date().toISOString(); tasksDraw();
        LIC.admin('task-done', { key: k, undo: undo ? '1' : '' }).then(function (r) { if (r.ok && r.tasksDone) { DONE = r.tasksDone; tasksDraw(); } });
      }); });
      Array.prototype.forEach.call(box.querySelectorAll('[data-tupd]'), function (b) { b.addEventListener('click', function () { var L = ALL.filter(function (x) { return x.email === b.dataset.tupd; })[0]; if (L) grant(L); }); });
      Array.prototype.forEach.call(box.querySelectorAll('[data-trel]'), function (b) { b.addEventListener('click', function () {
        if (!confirm('לאפשר ל־' + b.dataset.trel + ' ניסיון חינם?')) return;
        LIC.admin('trial-release', { email: b.dataset.trel }).then(function (r) { if (r.ok) { BLOCKED = r.blocked || []; if (r.licenses) ALL = r.licenses; tasksDraw(); FS.toast('🔓 שוחרר. עכשיו הוא יכול להתחיל ניסיון בתוכנה.', 5000); } else FS.toast(ACC.msg(r)); });
      }); });
      Array.prototype.forEach.call(box.querySelectorAll('[data-tbank]'), function (b) { b.addEventListener('click', function () { payDetails(b.dataset.tbank, b.dataset.want); }); });
      Array.prototype.forEach.call(box.querySelectorAll('[data-tpay]'), function (b) { b.addEventListener('click', function () {
        var tr = $('#lic-list tr[data-p="' + b.dataset.tpay.replace(/"/g, '') + '"]'); if (tr) { tr.hidden = false; tr.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
      }); });
    }
    /* the live view: what happens now, refreshed every minute while this screen is open */
    var ACT = [];
    function nowDraw() {
      var box = $('#lic-now-body'); if (!box) return;
      var t = Date.now(), DAY = 864e5, today = new Date().toLocaleDateString('en-CA'), wk = t - 7 * DAY;
      var since = function (iso, ms) { return iso && t - Date.parse(iso) < ms; };
      var tierOf = function (L) { return (L.plan && L.plan.tier) || (L.paid ? 'pro' : 'wait'); };
      var cnt = { trial: 0, free: 0, pass: 0, pro: 0, wait: 0 }; ALL.forEach(function (L) { cnt[tierOf(L)] = (cnt[tierOf(L)] || 0) + 1; });
      var online = ALL.filter(function (L) { return L.session && since(L.lastSeen, 15 * 60000); });
      var todayMin = 0, weekMin = 0; ALL.forEach(function (L) { var d = (L.usage && L.usage.days) || {}; todayMin += d[today] || 0; Object.keys(d).forEach(function (k) { if (Date.parse(k) > wk) weekMin += d[k]; }); });
      var reg24 = LEADS.filter(function (x) { return since(x.firstAt || x.lastAt, DAY); }).length, reg7 = LEADS.filter(function (x) { return since(x.firstAt || x.lastAt, 7 * DAY); }).length;
      var ver7 = LEADS.filter(function (x) { return since(x.verifiedAt, 7 * DAY); }).length, reqs = ALL.filter(function (L) { return L.planReq; });
      var tile = function (n, label, cls) { return '<div' + (cls ? ' class="' + cls + '"' : '') + '><b>' + n + '</b><span>' + label + '</span></div>'; };
      box.innerHTML = '<div class="vis-stats">' +
        tile(online.length, '🟢 מחוברים עכשיו', online.length ? 'on' : '') + tile(reg24 + ' / ' + reg7, '📝 נרשמו היום / השבוע') + tile(ver7, '✔ אימתו השבוע') + tile(DLS ? DLS.n : '…', '⬇ הורדות (סה״כ)') +
        tile(hrs(todayMin) + ' / ' + hrs(weekMin), '⏱️ שימוש היום / השבוע') + tile(cnt.trial, '🎁 בניסיון') + tile(cnt.free, 'חינמי') + tile((cnt.pro || 0) + (cnt.pass || 0), '💎 משלמים') +
        tile(reqs.length, '📩 בקשות שדרוג', reqs.length ? 'warn' : '') + aiTiles(tile) + '</div>' +
        (online.length ? '<p class="hint">🟢 ' + online.map(function (L) { return esc(L.name || L.email); }).join(' · ') + '</p>' : '') +
        (reqs.length ? '<p class="lic-req">📩 מחכים לך: ' + reqs.map(function (L) { return esc(L.name || L.email) + ' (' + esc(PLAN_NAMES[L.planReq.want] || L.planReq.want) + (L.phone ? ', <a href="tel:' + esc(L.phone) + '">' + esc(L.phone) + '</a>' : '') + ')'; }).join(' · ') + '</p>' : '') +
        '<h4>🕘 מה קרה לאחרונה</h4>' + (ACT.length ? '<ul class="lic-act-feed">' + ACT.slice(0, 25).map(function (a) { return '<li><small>' + when(a.at) + '</small> ' + esc(a.what) + (a.who ? ' · <span dir="ltr">' + esc(a.who) + '</span>' : '') + '</li>'; }).join('') + '</ul>' : '<p class="hint">עוד אין פעילות.</p>') +
        '<p class="hint">📧 כל ערב בשמונה מגיע אליך במייל סיכום היום: מי נרשם, מי עבד, בקשות ותשלומים.</p>';
      var at = $('#lic-now-at'); if (at) at.textContent = 'עודכן ' + new Date().toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }) + ' · מתעדכן כל דקה';
    }
    function aiTiles(tile) {
      var m = 0, ev = 0; ALL.forEach(function (L) { var st = aiStat(L); m += st.month; ev += st.evMonth; });
      return tile(m.toLocaleString('he-IL'), '🤖 עיצובי AI של לקוחות החודש') + tile(ils(m * AI_COST), '💸 עלות AI החודש (הערכה)') + tile(ev, '🎉 אירועים של לקוחות החודש');
    }
    function payDetails(email, want) {
      var L = ALL.filter(function (x) { return x.email === email; })[0]; if (!L) return;
      var BI = SET.bankInfo || {}; if (!BI.account) { FS.toast('קודם ממלאים את פרטי החשבון (🏦 למטה, ב"מחיר ותנאים") ושומרים.', 7000); var f = $('#ls-bank-account'); if (f) { f.scrollIntoView({ behavior: 'smooth', block: 'center' }); f.focus(); } return; }
      var amt = window.prompt('הסכום לתשלום (' + (PLAN_NAMES[want] || '') + ') ל־' + (L.name || L.email) + ':', PRICE[want] || ''); if (amt == null) return;
      LIC.admin('pay-details', { email: email, want: want, amount: amt }).then(function (r) {
        if (!r.ok) return FS.toast(r.error === 'no-bank' ? 'קודם ממלאים את פרטי החשבון ושומרים.' : ACC.msg(r), 6000);
        ALL = r.licenses || ALL; draw(); tasksDraw();
        var ph = L.phone, mailed = r.mailed !== false;
        var t = FS.dialog('🏦 פרטי התשלום נשלחו', '<p>' + (mailed ? '✉️ נשלחו במייל ל־<b dir="ltr">' + esc(L.email) + '</b>.' : '📵 המייל לא יצא כרגע: שולחים בוואטסאפ.') + '</p><pre class="lic-paytext" style="white-space:pre-wrap;font:inherit;background:rgba(0,0,0,.04);padding:10px;border-radius:10px;max-height:260px;overflow:auto">' + esc(r.text) + '</pre>' +
          '<div class="adm-row">' + (ph ? '<a class="btn gold small" target="_blank" rel="noopener" href="' + esc(wa(ph, r.text)) + '">💬 לשלוח גם בוואטסאפ</a>' : '') + '<button class="btn line small" data-copy>📋 העתקה</button></div>', true);
        var c = t.querySelector('[data-copy]'); if (c) c.addEventListener('click', function () { copy(r.text); });
      });
    }
    function done(r, okMsg) { if (!r.ok) { FS.toast(ACC.msg(r), 6000); return; } ALL = r.licenses || ALL; if (r.upd) UPD = r.upd; draw(); updDraw(); if (okMsg) FS.toast(okMsg, 5000); }
    /* ---------- updates: publish a build, its price, the requests, approve after the payment ---------- */
    var UPD = { versions: [], price: 49 };
    function latestPub() { return (UPD.versions || [])[0] || null; }
    function updDraw() {
      var box = $('#upd-body'); if (!box) return;
      var pubs = UPD.versions || [], published = {}; pubs.forEach(function (v) { published[v.ver] = 1; });
      var builds = (DLS && DLS.builds || []).filter(function (b) { return !published[b.ver]; }).slice(0, 15);
      var reqs = ALL.filter(function (L) { return L.updReq; });
      box.innerHTML =
        '<div class="adm-row"><label class="adm-f" style="max-width:220px"><span>מחיר עדכון ברירת מחדל (₪)</span><div class="adm-in"><input id="up-price" inputmode="decimal" dir="ltr" value="' + esc(UPD.price || 49) + '"></div></label><button class="btn line small" id="up-price-save">שמירה</button></div>' +
        '<h4>📢 פרסום עדכון</h4><div class="adm-grid"><label class="adm-f"><span>גרסה (מהבניות האחרונות)</span><div class="adm-in"><select id="up-ver">' + (builds.length ? builds.map(function (b) { return '<option value="' + esc(b.ver) + '">' + esc(b.ver) + ' · ' + when(b.at) + '</option>'; }).join('') : '<option value="">אין בניות חדשות</option>') + '</select></div></label>' +
        '<label class="adm-f"><span>מחיר (₪)</span><div class="adm-in"><input id="up-p" inputmode="decimal" dir="ltr" value="' + esc(UPD.price || 49) + '"></div></label></div>' +
        '<label class="adm-f"><span>מה חדש (הלקוח רואה את זה)</span><div class="adm-in"><textarea id="up-notes" rows="3" maxlength="1500" placeholder="למשל: סביבת עבודה מהירה, חלון הדפסה חדש, 18 עיצובי AI חדשים"></textarea></div></label>' +
        '<div class="adm-row"><label class="adm-chk"><input type="checkbox" id="up-free"> עדכון בחינם לכולם</label><button class="btn gold" id="up-go"' + (builds.length ? '' : ' disabled') + '>📢 פרסום העדכון</button></div>' +
        (pubs.length ? '<h4>עדכונים שפורסמו</h4><table class="adm-tbl"><tbody>' + pubs.map(function (v) { return '<tr><td dir="ltr"><b>' + esc(v.ver) + '</b></td><td>' + (v.free ? 'חינם' : nis(v.price)) + '</td><td>' + when(v.at) + '</td><td>' + esc(v.notes || '') + '</td><td class="act"><button data-unpub="' + esc(v.ver) + '" title="ביטול הפרסום">🗑</button></td></tr>'; }).join('') + '</tbody></table>' : '<p class="hint">עוד לא פורסם עדכון. עד אז הלקוחות נשארים בגרסה שהתקינו.</p>') +
        '<h4>📨 בקשות עדכון (' + reqs.length + ')</h4>' + (reqs.length ? '<table class="adm-tbl"><tbody>' + reqs.map(function (L) { return '<tr><td><b>' + esc(L.name) + '</b><small dir="ltr">' + esc(L.email) + '</small></td><td dir="ltr">' + esc(L.appVer || '—') + ' → ' + esc(L.updReq.ver) + '</td><td>' + when(L.updReq.at) + '</td><td class="act">' + (L.phone ? '<a target="_blank" rel="noopener" href="' + esc(wa(L.phone, 'שלום ' + (L.name || '') + ', לגבי עדכון אופטימוס לגרסה ' + L.updReq.ver + ': המחיר ' + nis(UPD.price) + '. אחרי התשלום אאשר והעדכון ייפתח אצלך בתוכנה ("⬆️ עדכון גרסה").')) + '" title="וואטסאפ">💬</a>' : '') + '<button data-grant="' + esc(L.email) + '" title="אישור (אחרי תשלום)">✔ אישור</button></td></tr>'; }).join('') + '</tbody></table>' : '<p class="hint">אין בקשות פתוחות.</p>');
      $('#up-price-save').addEventListener('click', function () { LIC.admin('upd-settings', { price: $('#up-price').value.trim() }).then(function (r) { done(r, '✔ מחיר העדכון נשמר'); }); });
      $('#up-go').addEventListener('click', function () {
        var v = $('#up-ver').value; if (!v) return;
        var free = $('#up-free').checked;
        if (!confirm('לפרסם את גרסה ' + v + ' כעדכון' + (free ? ' בחינם לכולם' : ' במחיר ' + nis($('#up-p').value) + '') + '?')) return;
        LIC.admin('upd-publish', { ver: v, price: $('#up-p').value.trim(), notes: $('#up-notes').value.trim(), free: free ? '1' : '' }).then(function (r) { done(r, '📢 העדכון פורסם. הלקוחות יראו אותו ב"⬆️ עדכון גרסה".'); });
      });
      $$('[data-unpub]', box).forEach(function (b) { b.addEventListener('click', function () { if (!confirm('לבטל את פרסום העדכון ' + b.dataset.unpub + '?')) return; LIC.admin('upd-unpublish', { ver: b.dataset.unpub }).then(function (r) { done(r, 'הפרסום בוטל'); }); }); });
      $$('[data-grant]', box).forEach(function (b) { b.addEventListener('click', function () { grant(ALL.filter(function (x) { return x.email === b.dataset.grant; })[0]); }); });
    }
    function grant(L) {
      var top = latestPub(), v = (L.updReq && L.updReq.ver) || (top && top.ver);
      if (!v) return FS.toast('קודם מפרסמים עדכון');
      v = window.prompt('לאשר ל־' + L.name + ' עדכון לגרסה:', v); if (!v) return;
      var pub = (UPD.versions || []).filter(function (x) { return x.ver === v; })[0];
      var rq = L.updReq || {}, pd = rq.paid || null;
      var amt = window.prompt((pd ? 'הלקוח דיווח: שילם ב' + (pd.method || '—') + (pd.ref ? ', אסמכתא ' + pd.ref : '') + '. בודקים שהכסף נכנס.\n' : '') + 'כמה שולם על העדכון? (₪, 0 = בלי תשלום. עם סכום נשלחת קבלה במייל ללקוח, והעתק אליך)', rq.price != null ? rq.price : (pub && !pub.free ? pub.price : 0)); if (amt == null) return;
      var method = Number(amt) > 0 ? window.prompt('איך שולם? (ביט, פייבוקס, העברה, מזומן…)', (pd && pd.method) || 'העברה בנקאית') || '' : '';
      LIC.admin('upd-grant', { email: L.email, ver: v.trim(), amount: amt, method: method, ref: (pd && pd.ref) || '' }).then(function (r) { done(r, '⬆️ העדכון לגרסה ' + v + ' אושר ל־' + L.name + (r.receipt ? '. 🧾 קבלה מס׳ ' + r.receipt + ' נשלחה אליו במייל, והעתק אליך' : '') + '. אצלו בתוכנה העדכון קופץ מעצמו.'); });
    }
    function act(a, L) {
      if (a === 'pay') { var pr = $('#lic-list tr[data-p="' + L.email.replace(/"/g, '') + '"]'); if (pr) pr.hidden = !pr.hidden; return; }
      if (a === 'upd') return grant(L);
      if (a === 'copy') return copy(codeText(L));
      if (a === 'ai') {
        var cur = L.ai && L.ai.max != null && !L.ai.pack ? String(L.ai.max) : '', P = SET.aiPacks || [];
        var dl = popup('🤖 עיצובי AI בענן ל־' + esc(L.name || L.email),
          '<p class="hint">בוחרים חבילה, או כותבים כמות משלכם בחודש. העיצובים שעל המחשב תמיד עובדים, בלי הגבלה.</p><div class="lic-packs">' +
          P.map(function (x) { return '<button style="display:block;width:100%;margin:6px 0;text-align:start" class="btn' + (L.ai && L.ai.pack === x.id ? '' : ' line') + '" data-pk="' + esc(x.id) + '"><b>' + esc(x.name) + '</b> · ' + Number(x.designs).toLocaleString('he-IL') + ' בחודש' + (x.price ? ' · +₪' + x.price : ' · כלול') + '<br><small>עלות לך עד ≈ ' + ils(x.designs * AI_COST) + ' בחודש</small></button>'; }).join('') +
          '</div><label class="adm-f"><span>או כמות משלכם בחודש (0 = בלי AI בענן)</span><div class="adm-in"><input id="lic-ai-n" inputmode="numeric" dir="ltr" value="' + esc(cur) + '"></div></label>' +
          '<p><button class="btn small" id="lic-ai-go">שמירת הכמות</button> <button class="btn line small" id="lic-ai-def">לפי התוכנית</button></p>');
        var save = function (d, msg) { popClose(); LIC.admin('lic-ai', Object.assign({ email: L.email }, d)).then(function (r) { done(r, '🤖 ' + (L.name || L.email) + ': ' + msg); }); };
        dl.addEventListener('click', function (e) {
          var k = e.target.closest('[data-pk]'); if (k) { var x = P.filter(function (y) { return y.id === k.dataset.pk; })[0]; return save({ pack: x.id }, 'חבילת ' + x.name + ' (' + x.designs + ' בחודש)'); }
          if (e.target.closest('#lic-ai-def')) return save({ aiMax: '' }, 'עיצובי AI לפי התוכנית');
          if (e.target.closest('#lic-ai-go')) { var v = dl.querySelector('#lic-ai-n').value.trim(); if (!/^\d{1,6}$/.test(v)) return FS.toast('כותבים מספר'); save({ aiMax: v }, v + ' עיצובי AI בחודש'); }
        });
        return;
      }
      if (a === 'history') { var h = $('#lic-list tr[data-h="' + L.email.replace(/"/g, '') + '"]'); if (h) h.hidden = !h.hidden; return; }
      if (a === 'mail') return LIC.admin('lic-mail', { email: L.email }).then(function (r) { done(r, '✉️ נשלח למייל ' + L.email + ' (אם שירות המיילים מחובר).'); });
      if (a === 'release') { if (!confirm('לשחרר את המחשב של ' + L.name + '? הקוד יופעל מחדש במחשב הבא שבו יוזן, והמחשב הנוכחי ינותק.')) return; return LIC.admin('lic-release', { email: L.email }).then(function (r) { done(r, '🔓 המחשב שוחרר.'); }); }
      if (a === 'rotate') { if (!confirm('להנפיק ל־' + L.name + ' קוד חדש? הקוד הישן יפסיק לעבוד מיד, והתוכנה תנותק עד שיוזן הקוד החדש.')) return; return LIC.admin('lic-rotate', { email: L.email, send: confirm('לשלוח את הקוד החדש גם למייל?') ? '1' : '' }).then(function (r) { done(r, '♻️ קוד חדש: ' + (r.license ? r.license.code : '')); }); }
      if (a === 'trelease') { if (!confirm('לתת ל־' + L.name + ' ניסיון חינם חדש מההתחלה? (2 אירועים או 30 יום, גם במחשב אחר)')) return; return LIC.admin('trial-release', { email: L.email, fresh: '1' }).then(function (r) { done(r, '🔄 ' + L.name + ' קיבל/ה ניסיון חדש. בפתיחה הבאה של התוכנה הוא מתחיל.'); }); }
      if (a === 'toggle') { if (L.active && !confirm('לבטל את הרישיון של ' + L.name + '? הסטודיו ייסגר אצלו מיד (או בחיבור הבא לאינטרנט).')) return; return LIC.admin('lic-set', { email: L.email, active: L.active ? '' : '1' }).then(function (r) { done(r, L.active ? '⛔ הרישיון בוטל.' : '✅ הרישיון פעיל.'); }); }
      if (a === 'delete') { if (!confirm('למחוק לגמרי את הרישיון של ' + L.name + '? אי אפשר לבטל.')) return; return LIC.admin('lic-delete', { email: L.email }).then(function (r) { done(r, '🗑 נמחק.'); }); }
    }
    $('#ln-go').addEventListener('click', function () {
      var b = this, d = { name: $('#ln-name').value.trim(), email: $('#ln-email').value.trim(), phone: $('#ln-phone').value.trim(), note: $('#ln-note').value.trim(), send: $('#ln-send').checked ? '1' : '', price: $('#ln-price').value.trim() };
      if ($('#ln-paid').checked) { d.paidNow = '1'; d.amount = $('#ln-amount').value.trim() || d.price; d.method = $('#ln-method').value; d.ref = $('#ln-ref').value.trim(); }
      if (d.name.length < 2 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email)) return FS.toast('שם ומייל תקינים.');
      b.disabled = true;
      LIC.admin('lic-create', d).then(function (r) {
        b.disabled = false; if (!r.ok) return FS.toast(ACC.msg(r), 6000);
        ALL = r.licenses; draw(); ['#ln-name', '#ln-email', '#ln-phone', '#ln-note', '#ln-amount', '#ln-ref'].forEach(function (s) { $(s).value = ''; }); $('#ln-paid').checked = false; $('.ln-pay').hidden = true; $('#ln-price').value = SET.price;
        var L = r.license;
        var box = $('#lic-made'); if (!box) { $('.lic-new').closest('.adm-card').insertAdjacentHTML('beforeend', '<div id="lic-made" class="lic-made"></div>'); box = $('#lic-made'); }
        box.innerHTML = '<p>✔ הקוד האישי של <b>' + esc(L.name) + '</b>:</p><p class="lic-big"><code>' + esc(L.code) + '</code></p><p class="hint">' + (d.send ? 'נשלח למייל ' + esc(L.email) + ' (אם שירות המיילים מחובר). ' : '') + 'אפשר גם להעתיק או לשלוח בוואטסאפ:</p>' +
          '<div class="adm-row"><button class="btn gold" id="lc-copy">📋 העתקת הקוד וההוראות</button>' + (L.phone ? '<a class="btn line" target="_blank" rel="noopener" href="' + esc(wa(L.phone, codeText(L))) + '">💬 וואטסאפ</a>' : '') + '</div>';
        var cb = document.getElementById('lc-copy'); if (cb) cb.addEventListener('click', function () { copy(codeText(L)); });
      });
    });
    $('#lic-tasks-done').addEventListener('change', tasksDraw);
    $('#lic-q').addEventListener('input', function () { q = this.value.trim(); draw(); });
    /* the list did not come: say why on every card, and offer to sign in again (an ended admin session) or to try again */
    function failed(r) {
      var out = r && (r.error === 'signed-out' || r.error === 'admin-only'), m = out ? '🔑 החיבור כמנהל פג (למשל אחרי עדכון אבטחה). נכנסים שוב עם המייל והסיסמה, וכל הנתונים חוזרים.' : '⚠️ ' + ACC.msg(r || {});
      $$('#lic-tasks-body, #lic-sec-body, #lic-now-body, #lead-list, #lic-list, #upd-body').forEach(function (el) { el.innerHTML = '<p class="hint">' + esc(m) + ' <button class="btn ' + (out ? 'gold' : 'line') + ' small" data-lic-retry="' + (out ? 'in' : 'again') + '">' + (out ? '🔑 כניסה מחדש' : '↻ לנסות שוב') + '</button></p>'; });
      $$('[data-lic-retry]').forEach(function (b) { b.addEventListener('click', function () { if (b.dataset.licRetry === 'in') { ACC.logout(); location.reload(); } else load(); }); });
    }
    function load(again) {
      var answered = false; setTimeout(function () { if (!answered) failed({ error: 'offline' }); }, 20000);
      LIC.admin('lic-list').then(function (r) { answered = true;
      if (!r.ok && (r.error === 'signed-out' || r.error === 'admin-only') && !again && ACC.relogin) return ACC.relogin().then(function (x) { if (x && x.ok) load(true); else failed(r); }, function () { failed(r); });
      if (!r.ok) return failed(r); ALL = r.licenses; INST = r.installs || null; LEADS = r.leads || []; ACT = r.activity || []; DONE = r.tasksDone || DONE; BLOCKED = r.blocked || []; SEC = r.sec || []; SECST = r.security || {}; secDraw(); leadsDraw(); nowDraw(); tasksDraw(); if (r.upd) UPD = r.upd; if (r.settings) { SET = r.settings; prices(); if (!$('#ln-price').value) $('#ln-price').value = SET.price; } draw(); updDraw(); }, function () { answered = true; failed({ error: 'offline' }); }); }
    $('#ln-paid').addEventListener('change', function () { $('.ln-pay').hidden = !this.checked; if (this.checked && !$('#ln-amount').value) $('#ln-amount').value = $('#ln-price').value; });
    $('#ls-save').addEventListener('click', function () { var d = { price: $('#ls-price').value.trim(), passPrice: $('#ls-pass').value.trim(), monthPrice: $('#ls-month').value.trim(), yearPrice: $('#ls-year').value.trim(), promo: $('#ls-promo').value.trim(), terms: $('#ls-terms').value.trim() };
      d.aiPacks = JSON.stringify(Array.prototype.map.call(document.querySelectorAll('#ls-packs [data-pi]'), function (r) { var g = function (k) { return r.querySelector('[data-k="' + k + '"]').value.trim(); }; return { id: r.dataset.id, name: g('name'), designs: g('designs'), price: g('price') }; }));
      ['holder', 'bank', 'branch', 'account', 'standing'].forEach(function (k) { d['bank_' + k] = $('#ls-bank-' + k).value.trim(); }); ['name', 'kind', 'id', 'address'].forEach(function (k) { d['biz_' + k] = $('#ls-biz-' + k).value.trim(); });
      LIC.admin('lic-settings', d).then(function (r) { if (!r.ok) return FS.toast(ACC.msg(r)); SET = r.settings; prices(); $('#ln-price').value = SET.price; FS.toast('✔ המחירים ופרטי החשבון נשמרו.'); }); });
    downloads().then(function (d) { DLS = d || { n: '—' }; if (ALL) { stats(); updDraw(); nowDraw(); } });
    c.onRefresh(function () { load(); });
    load();
    /* every minute while the licences screen is open (quietly: no "loading" in between) */
    var tick = setInterval(function () { if (!document.getElementById('lic-now')) { clearInterval(tick); return; } var busy = document.querySelector('#lic-list tr.lic-pay:not([hidden]), #lic-list tr.lic-hist:not([hidden])') || (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName));   /* never while the owner types or has a row open */
      if (!document.hidden && !busy) load(); }, 60000);
  };
})();
