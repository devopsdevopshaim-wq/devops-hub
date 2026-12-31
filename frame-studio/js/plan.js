/* אופטימוס plans. A new computer starts a free trial (every feature for 2 events or 30 days, whichever comes last); after it the
   program keeps working as the free tier, which is mostly the AI: a chosen set of the AI designs (the rest show ⭐), FREE_AI
   photos a day; prints and saved files carry a small "made with Optimus" band, and the collage, the pro frame editor and the
   local AI open again with an upgrade (an event pass for 48 hours, a
   month, a year or the full licence; the owner records the payment and the server says so). The owner's own sign-in and licences
   from before plans are always full. The server's word is kept for working offline, and the dates and events count here too. */
(function () {
  'use strict';
  var FS = window.FS, LIC = FS.license, ACC = FS.account;
  if (!LIC) return;
  var FREE_AI = 15, DAY = 86400000, WA = '972544979771', AI_WAIT = 150000;
  /* the AI designs open in the free tier: the first few of every family, and editing in words */
  var FREE_PICK = { AI_PREMIUM: 2, AI_GAMES: 3, AI_HEROES: 4, AI_REAL: 3, AI_EDITS: 5, AI_VIRAL: 3, AI_STYLES: 6 }, FREE_LABELS = null;
  function freeLabels() {
    if (FREE_LABELS) return FREE_LABELS; FREE_LABELS = { 'עריכת AI': 1 };
    Object.keys(FREE_PICK).forEach(function (k) { (FS[k] || []).slice(0, FREE_PICK[k]).forEach(function (v) { FREE_LABELS[k === 'AI_STYLES' ? v[1] : v[0]] = 1; }); });
    return FREE_LABELS;
  }
  function freeStyle(label) { return !!freeLabels()[label]; }
  var LOCKED = { collage: 'הקולאז׳', 'frame-pro': 'עורך המסגרות המקצועי (16 עיצובי AI מההזמנה)', 'local-ai': 'ה־AI המקומי שעובד בלי אינטרנט', ai: 'עוד עיצובי AI היום (' + FREE_AI + ' ביום בגרסה החינמית)', 'ai-style': 'העיצוב הזה' };
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function jget(k, d) { try { return JSON.parse(ls(k) || 'null') || d; } catch (e) { return d; } }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function owner() { return !document.body.classList.contains('studio-licensed') && !!(ACC && ACC.isAdmin && ACC.isAdmin()); }

  /* the tier now: owner, pro, pass, trial or free; what the server said, aged by the clock and by events counted here */
  FS.planTier = function () {
    if (owner()) return 'owner';
    if (!LIC.get()) return 'owner';   /* not signed in: the gate is up, nothing to limit */
    var p = LIC.plan(), now = Date.now();
    if (!p) return 'pro';   /* a licence from before plans */
    if (p.tier === 'pro') return p.until && Date.parse(p.until) < now ? 'free' : 'pro';
    if (p.tier === 'pass') return Date.parse(p.until) > now ? 'pass' : 'free';
    if (p.tier === 'trial') {
      var ev = Math.max(p.events || 0, jget('fs-plan-events', []).length);
      if (now > Date.parse(p.hardEnd)) return 'free';
      return ev >= (p.eventsMax || 2) && now > Date.parse(p.ends) ? 'free' : 'trial';
    }
    return 'free';
  };
  FS.can = function (what) {
    var t = FS.planTier(); if (t !== 'free') return true;
    if (what === 'ai') return aiUsed() < FREE_AI;
    return !(what === 'clean' || LOCKED[what]);
  };
  function aiUsed() { var u = jget('fs-plan-ai', {}); return u.day === today() ? u.n : 0; }
  function aiCount() { var n = aiUsed() + 1; ls('fs-plan-ai', JSON.stringify({ day: today(), n: n })); }

  /* ---------- the upgrade window ---------- */
  var info = null;
  function prices() { if (info) return Promise.resolve(info); return LIC.info().then(function (r) { if (r && r.ok) info = r; return info || {}; }, function () { return {}; }); }
  function wa(text) { return 'https://wa.me/' + WA + '?text=' + encodeURIComponent(text); }
  var upOpen = 0;
  /* the AI design packages a month (cloud designs), as the owner set them */
  function aiPackLine(pr) {
    var P = (pr && pr.aiPacks) || [{ name: 'בסיסי', designs: 1500, price: 0 }, { name: 'פרו', designs: 4000, price: 49 }, { name: 'עסקי', designs: 10000, price: 119 }], cur = (pr && pr.currency) || '₪';
    return P.map(function (x) { return FS.esc(x.name) + ': ' + Number(x.designs).toLocaleString((window.FS && FS.locale || 'he-IL')) + ' עיצובי AI בענן בחודש' + (x.price ? ' (+' + x.price + ' ' + cur + ')' : ' (כלול)'); }).join(' · ');
  }
  FS.upgrade = function (why) {
    if (Date.now() - upOpen < 1500) return; upOpen = Date.now();
    var t = FS.planTier(), L = LIC.get() || {};
    /* v261 📱 in the Android app from Google Play: no prices, no requests and no way to pay (Google's rule for digital goods) */
    if (window.FS_PLAY) {
      FS.dialog('⭐ אופטימוס המלא', '<div class="pl-up">' + (why ? '<p class="pl-why">' + why + '</p>' : '') +
        '<p>האפשרות הזו פתוחה בחשבונות עם תוכנית מלאה. מצב החשבון מתעדכן כאן לבד בכל כניסה.</p><p class="pl-note">באפליקציה אין רכישות.</p></div>');
      return t;
    }
    prices().then(function (pr) {
      var P = { pass: pr.passPrice || 79, month: pr.monthPrice || 89, year: pr.yearPrice || 790, full: pr.price || 1500 }, cur = pr.currency || '₪', h = pr.passHours || 48;
      var cards = [['pass', '🎟️ כרטיס אירוע', P.pass, 'הכל פתוח ל־' + h + ' שעות. מושלם לאירוע אחד.'], ['month', '📅 מנוי חודשי', P.month, 'הכל פתוח לחודש. מתחדש כשמשלמים שוב.'],
        ['year', '📆 מנוי שנתי', P.year, 'הכל פתוח לשנה, במחיר של פחות מ־9 חודשים.'], ['full', '💎 רישיון מלא', P.full, 'קונים פעם אחת, פתוח לתמיד.']];
      var b = FS.dialog('⭐ שדרוג אופטימוס',
        '<div class="pl-up">' + (why ? '<p class="pl-why">' + why + '</p>' : '') +
        '<div class="pl-cmp"><div><h4>גרסה חינמית</h4><ul><li>עריכה, תיקון צבע, מסגרות והדפסה</li><li>פס קטן "נערך באופטימוס" על כל הדפסה וקובץ</li><li>🤖 AI: ' + FREE_AI + ' תמונות ביום, מבחר עיצובים (גיבורי על, על אדם אמיתי, עריכות חכמות, טרנדים, סגנונות, ועריכה במילים)</li><li>בלי קולאז׳, עורך מסגרות מקצועי ו־AI מקומי</li></ul></div>' +
        '<div class="on"><h4>אופטימוס מלא</h4><ul><li>הדפסות וקבצים נקיים, בלי שום סימן</li><li>🤖 ' + aiPackLine(pr) + ', ועיצובי AI על המחשב בלי הגבלה</li><li>קולאז׳, 16 מסגרות AI מההזמנה ועורך מקצועי</li><li>כל העדכונים לתוכנית שלך</li></ul></div></div>' +
        (pr.promo ? '<p class="pl-promo">🏷️ ' + FS.esc(pr.promo) + '</p>' : '') +
        '<div class="pl-cards">' + cards.map(function (c) {
          var O = jget('fs-offers', []).filter(function (o) { return (o.plan === c[0] || o.plan === 'any') && (!o.until || Date.parse(o.until) > Date.now()); });
          var pc = O.filter(function (o) { return o.kind === 'percent'; }).sort(function (a, z) { return z.pct - a.pct; })[0], one = O.filter(function (o) { return o.kind === '1+1'; })[0];
          var price = pc ? '<s style="opacity:.6">' + c[2] + '</s> ' + Math.round(c[2] * (100 - pc.pct) / 100) : c[2];
          var tag = (one ? '<p class="pl-promo">🏷️ 1+1: משלמים על אחד, מקבלים עוד אחד חינם' + (one.title ? ' · ' + FS.esc(one.title) : '') + '</p>' : '') + (pc ? '<p class="pl-promo">🏷️ ' + pc.pct + '% הנחה' + (pc.title ? ' · ' + FS.esc(pc.title) : '') + '</p>' : '');
          return '<div class="pl-card' + (c[0] === 'year' ? ' best' : '') + '"><h4>' + c[1] + '</h4><b>' + price + ' ' + cur + '</b><p>' + c[3] + '</p>' + tag + '<button class="btn" data-want="' + c[0] + '">📩 אני מעוניין/ת</button></div>'; }).join('') + '</div>' +
        (pr.terms ? '<p class="pl-terms">💳 ' + FS.esc(pr.terms) + '</p>' : '') +
        '<p class="pl-note" id="pl-note">לוחצים "אני מעוניין/ת": הבקשה מגיעה ישר לחיים, והוא שולח לך פרטים להעברה בנקאית או הוראת קבע. מיד כשהתשלום מתקבל הכל נפתח לבד בתוכנה, וקבלה נשלחת למייל. אפשר גם ישר <a target="_blank" rel="noopener" href="' + wa('שלום חיים, אני רוצה לשדרג את אופטימוס (' + (L.email || '') + ')') + '">בוואטסאפ</a>.</p></div>', true);
      b.addEventListener('click', function (e) {
        var x = e.target.closest('[data-want]'); if (!x) return;
        var want = x.dataset.want, name = x.closest('.pl-card').querySelector('h4').textContent;
        x.disabled = true; x.textContent = '…';
        LIC.call('plan-request', { token: L.token, want: want }).then(function (r) {
          var n = b.querySelector('#pl-note');
          if (r && r.ok) { x.textContent = '✔ נשלח'; n.innerHTML = '✔ הבקשה ל' + name + ' נשלחה לחיים. הוא ישלח לך פרטים להעברה בנקאית או הוראת קבע, ומיד אחרי התשלום הכל נפתח. רוצה מהר? <a target="_blank" rel="noopener" href="' + wa('שלום חיים, ביקשתי ' + name + ' באופטימוס (' + (L.email || '') + ')') + '">כותבים לו בוואטסאפ</a>.'; }
          else { x.disabled = false; x.textContent = '📩 אני מעוניין/ת'; n.innerHTML = 'הבקשה לא נשלחה (' + (ACC ? ACC.msg(r || {}) : 'שגיאה') + '). אפשר <a target="_blank" rel="noopener" href="' + wa('שלום חיים, אני רוצה ' + name + ' באופטימוס (' + (L.email || '') + ')') + '">בוואטסאפ</a>.'; }
        });
      });
    });
    return t;
  };
  function gate(what) { if (FS.can(what)) return true; FS.upgrade(LOCKED[what] + ' פתוח בניסיון החינמי ובכל תוכנית בתשלום.'); return false; }
  FS.planGate = gate;

  /* ---------- what the free tier changes ---------- */
  /* prints and files: a thin band at the bottom */
  var rf = FS.renderFull;
  if (rf) FS.renderFull = function () { return band(rf.apply(this, arguments)); };
  FS.planBand = band;   /* the big editor's own downloads too (designer.js) */
  function band(c) {
    if (FS.can('clean')) return c;
    var x = c.getContext('2d'), h = Math.max(12, Math.round(Math.min(c.width, c.height) * 0.028)), bh = Math.round(h * 1.7);
    x.save(); x.fillStyle = 'rgba(12,12,14,.62)'; x.fillRect(0, c.height - bh, c.width, bh);
    x.fillStyle = '#F3DDA6'; x.font = '600 ' + h + 'px Heebo, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = 'rtl';
    x.fillText((window.FS_T || String)('נערך באופטימוס · פריים מגנטים · גרסה חינמית'), c.width / 2, c.height - bh / 2); x.restore();
    return c;
  }
  /* the cloud AI: a few photos a day */
  /* every AI call: never hangs (an answer within AI_WAIT, else 'timeout') and never throws; the free tier's daily photos */
  var ask = FS.askServer;
  if (ask) FS.askServer = function (body) {
    var self = this, args = arguments, pic = body && (body.action === 'restyle' || body.action === 'image'), free = pic && FS.planTier() === 'free';
    if (free && !FS.can('ai')) { gate('ai'); return Promise.resolve({ ok: false, error: 'plan-limit' }); }
    var run;
    try { run = Promise.resolve(ask.apply(self, args)); } catch (e) { run = Promise.resolve({ ok: false, error: 'failed' }); }
    /* the engine on this computer, or the studio's computer for a phone, makes pictures one after another (the first one also
       loads the model): a batch waits its turn for many minutes, so their calls get 25 minutes, not 2.5 (v176; the 2.5-minute
       cut made every local design "fail" while the engine was still working on it) */
    var longWait = pic && ((FS.localAI && FS.localAI.isReady && FS.localAI.isReady()) || (FS.relayMode && FS.relayMode() !== 'off'));
    var t, wait = new Promise(function (ok) { t = setTimeout(function () { ok({ ok: false, error: 'timeout' }); }, longWait ? 25 * 60000 : AI_WAIT); });
    return Promise.race([run.catch(function () { return { ok: false, error: 'failed' }; }), wait]).then(function (r) {
      clearTimeout(t); if (r && r.ok && pic) { if (free) aiCount(); use.ai++; keep(); } return r;
    });
  };
  /* the AI designs: in the free tier only the open set runs; the others open the upgrade window */
  var runAI = FS.runAI;
  if (runAI) FS.runAI = function (prompt, label) {
    if (FS.planTier() === 'free' && label && !freeStyle(label)) { FS.upgrade('⭐ "' + label + '" הוא מעיצובי ה־AI המלאים. בגרסה החינמית פתוחים ' + Object.keys(freeLabels()).length + ' עיצובים (מסומנים בלי ⭐), ' + FREE_AI + ' תמונות ביום.'); return Promise.resolve(); }
    try { return Promise.resolve(runAI.apply(this, arguments)).catch(function (e) { console.warn(e); FS.toast('ה־AI לא הצליח הפעם. התמונות נשארו כמו שהיו, ואפשר לנסות שוב.'); }); }
    catch (e) { console.warn(e); FS.toast('ה־AI לא הצליח הפעם. אפשר לנסות שוב.'); return Promise.resolve(); }
  };
  /* ⭐ on the designs the free tier doesn't open */
  function marks() {
    var free = FS.planTier() === 'free';
    Array.prototype.forEach.call(document.querySelectorAll('.ai-style span, #mt .mt-ai-g [data-ai] span'), function (sp) {
      var b = sp.parentNode; if (b.classList.contains('off')) return;
      b.classList.toggle('pl-lock', free && !freeStyle(sp.textContent.trim()));
    });
  }
  /* a click on a ⭐ design opens the upgrade straight away (before anything else checks the photos) */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.pl-lock'); if (!b || FS.planTier() !== 'free') return;
    e.preventDefault(); e.stopImmediatePropagation();
    var sp = b.querySelector('span'); FS.upgrade('⭐ "' + (sp ? sp.textContent.trim() : '') + '" הוא מעיצובי ה־AI המלאים. בגרסה החינמית פתוחים ' + Object.keys(freeLabels()).length + ' עיצובים (בלי ⭐), ' + FREE_AI + ' תמונות ביום.');
  }, true);
  var mq = 0; new MutationObserver(function () { if (!mq) mq = setTimeout(function () { mq = 0; marks(); }, 300); }).observe(document.body, { childList: true, subtree: true });
  /* the collage, the pro frame editor, the local AI */
  var openTab = FS.openTab;
  if (openTab) FS.openTab = function (n) { if (n === 'collage' && !gate('collage')) return; return openTab.apply(this, arguments); };
  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('[data-fm-open]') && !FS.can('frame-pro')) { e.preventDefault(); e.stopImmediatePropagation(); gate('frame-pro'); }
  }, true);
  if (FS.frameMaker) { var fmo = FS.frameMaker.open; FS.frameMaker.open = function () { if (gate('frame-pro')) return fmo.apply(this, arguments); }; }
  if (FS.localAI && FS.localAI.open) { var lao = FS.localAI.open; FS.localAI.open = function () { if (gate('local-ai')) return lao.apply(this, arguments); }; }

  /* ---------- a trial's events: a day with enough prints counts once; told to the server when there is a connection ---------- */
  function report() {
    var L = LIC.get(), p = LIC.plan(), d = jget('fs-plan-day', null);
    if (!L || !p || !d || d.sent || owner() || d.n < (p.eventPrints || 20)) return;   /* every plan: the owner sees each studio's events */
    var evs = jget('fs-plan-events', []); if (evs.indexOf(d.day) < 0) { evs.push(d.day); ls('fs-plan-events', JSON.stringify(evs.slice(-10))); }
    LIC.call('trial-event', { token: L.token, day: d.day, prints: d.n }).then(function (r) {
      if (!r || !r.ok) return;
      d.sent = true; ls('fs-plan-day', JSON.stringify(d)); if (r.plan) LIC.setPlan(r.plan);
      if (r.plan && r.plan.tier === 'trial') FS.toast('🎁 אירוע ' + r.plan.events + ' מתוך ' + r.plan.eventsMax + ' בניסיון החינמי');
    });
  }
  FS.on('printed', function (n) {
    var d = jget('fs-plan-day', null), t = today();
    if (!d || d.day !== t) d = { day: t, n: 0 };
    d.n += Number(n) || 0; ls('fs-plan-day', JSON.stringify(d)); use.prints += Number(n) || 0; keep(); report(); pill();
  });

  /* ---------- usage: a minute counts when the program is in front and was used in the last 2 minutes; kept on the computer and
     sent when there is a connection (every 5 minutes, at start and when the internet comes back) ---------- */
  var use = jget('fs-usage', null) || { days: {}, prints: 0, ai: 0 }, lastAct = Date.now();
  function keep() { ls('fs-usage', JSON.stringify(use)); }
  ['pointerdown', 'keydown', 'wheel', 'pointermove'].forEach(function (k) { document.addEventListener(k, function () { lastAct = Date.now(); }, { passive: true, capture: true }); });
  setInterval(function () {
    if (!LIC.get() || owner() || document.hidden || Date.now() - lastAct > 120000) return;
    var d = today(); use.days[d] = (use.days[d] || 0) + 1; keep();
  }, 60000);
  var sending = false;
  function sendUse() {
    var L = LIC.get(); if (!L || owner() || sending || !navigator.onLine) return;
    var days = use.days, n = Object.keys(days).length; if (!n && !use.prints && !use.ai) return;
    var sent = { days: days, prints: use.prints, ai: use.ai }; sending = true;
    LIC.call('usage', { token: L.token, days: JSON.stringify(days), prints: use.prints, ai: use.ai }).then(function (r) {
      sending = false; if (!r || !r.ok) return;
      Object.keys(sent.days).forEach(function (k) { use.days[k] = Math.max(0, (use.days[k] || 0) - sent.days[k]); if (!use.days[k]) delete use.days[k]; });
      use.prints = Math.max(0, use.prints - sent.prints); use.ai = Math.max(0, use.ai - sent.ai); keep();
      if (r.plan) LIC.setPlan(r.plan);
      if (r.offers) offersNews(r.offers);
    }, function () { sending = false; });
  }
  /* 🎁 the owner's offers for this studio (1+1, a discount): kept, shown in the upgrade window, and told once when new */
  function offersNews(list) {
    ls('fs-offers', JSON.stringify(list || []));
    var seen = jget('fs-offers-seen', []), fresh = (list || []).filter(function (o) { return seen.indexOf(o.id) < 0; });
    if (fresh.length) {
      ls('fs-offers-seen', JSON.stringify(seen.concat(fresh.map(function (o) { return o.id; })).slice(-50)));
      var o = fresh[0], PNm = { month: 'מנוי חודשי', year: 'מנוי שנתי', pass: 'כרטיס אירוע', full: 'רישיון מלא', any: 'כל התוכניות' };
      if (FS.toast) FS.toast('🏷️ מבצע בשבילך: ' + (o.title ? o.title + ' · ' : '') + (o.kind === '1+1' ? '1+1 על ' + PNm[o.plan] : o.pct + '% הנחה על ' + PNm[o.plan]) + (o.until ? ' (עד ' + new Date(o.until).toLocaleDateString((window.FS && FS.locale || 'he-IL')) + ')' : '') + '. ⭐ שדרוג לפרטים', 12000);
    }
  }
  FS.usageSend = sendUse;
  setInterval(sendUse, 5 * 60000); window.addEventListener('online', function () { setTimeout(sendUse, 3000); report(); }); setTimeout(sendUse, 8000);

  /* ---------- the plan pill, and a word when the trial ends ---------- */
  function left(iso) { return Math.max(0, Math.ceil((Date.parse(iso) - Date.now()) / DAY)); }
  function hm(iso) { var d = new Date(iso); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + ' ' + d.getDate() + '.' + (d.getMonth() + 1); }
  function pill() {
    var t = FS.planTier(), p = LIC.plan() || {}, el = document.getElementById('plan-pill');
    var txt = '';
    if (t === 'trial') { var ev = Math.max(0, (p.eventsMax || 2) - Math.max(p.events || 0, jget('fs-plan-events', []).length)), dl = left(p.ends); txt = '🎁 ניסיון חינם · ' + (ev ? (ev === 1 ? 'עוד אירוע אחד' : 'עוד ' + ev + ' אירועים') + (dl ? ' או ' + (dl === 1 ? 'יום אחד' : dl + ' ימים') : '') : dl === 1 ? 'יום אחרון' : 'עוד ' + dl + ' ימים'); }
    else if (t === 'pass') txt = '🎟️ כרטיס אירוע עד ' + hm(p.until);
    else if (t === 'free') txt = 'גרסה חינמית · ⭐ שדרוג';
    else if (t === 'pro' && p.gift) txt = '🎁 מתנה: אופטימוס המלא עוד ' + left(p.until) + ' ימים';
    else if (t === 'pro' && p.until && left(p.until) <= 7) txt = '📅 המנוי נגמר בעוד ' + left(p.until) + ' ימים · חידוש';
    if (!txt) { if (el) el.hidden = true; return; }
    if (!el) { el = document.createElement('button'); el.id = 'plan-pill'; el.type = 'button'; el.addEventListener('click', function () { FS.upgrade(); }); }
    var host = document.querySelector('#mt .mt-acts');
    if (host && el.parentNode !== host) host.insertBefore(el, host.firstChild); else if (!host && el.parentNode !== document.body) document.body.appendChild(el);
    el.classList.toggle('free', t === 'free'); el.classList.toggle('fixed', !host); el.hidden = false; el.textContent = txt;
    var was = ls('fs-plan-was');
    if (was === 'trial' && t === 'free') setTimeout(function () { FS.upgrade('🎁 הניסיון החינמי הסתיים. התוכנה ממשיכה לעבוד בגרסה החינמית, ואפשר לפתוח הכל שוב בכל רגע.'); }, 800);
    if (was !== t) ls('fs-plan-was', t);
  }
  /* ---------- the offers, on the left of the screen while on the trial or the free tier: every plan with its price, the
     promotion and the terms; "אני מעוניין/ת" tells the owner which plan (a lead with the plan in it) ---------- */
  function offers() {
    var t = FS.planTier(), el = document.getElementById('pl-offers'), want = !window.FS_PLAY && (t === 'trial' || t === 'free' || t === 'pass');
    if (document.body.classList.contains('gated')) { if (el) el.hidden = true; clearTimeout(offers._t); offers._t = setTimeout(offers, 1500); return; }   /* again once the sign-in closes */
    if (!want) { if (el) el.hidden = true; return; }
    if (!el) {
      el = document.createElement('aside'); el.id = 'pl-offers'; el.setAttribute('aria-label', 'מבצעים לרכישה'); document.body.appendChild(el);
      el.addEventListener('click', function (e) {
        if (e.target.closest('[data-pl-toggle]')) { var c = !el.classList.contains('min'); el.classList.toggle('min', c); ls('fs-offers-min', c ? '1' : '0'); return; }
        var b = e.target.closest('[data-pl-want]'); if (!b) return;
        var L = LIC.get() || {}, name = b.closest('.plo-card').querySelector('h4').textContent, note = el.querySelector('.plo-note');
        b.disabled = true; b.textContent = '…';
        LIC.call('plan-request', { token: L.token, want: b.dataset.plWant, note: 'מתוך חלון המבצעים בתוכנה' }).then(function (r) {
          if (r && r.ok) { b.textContent = '✔ נשלח'; note.innerHTML = '✔ חיים קיבל את הבקשה ל' + FS.esc(name) + ' וישלח לך פרטים להעברה בנקאית או הוראת קבע. אפשר גם <a target="_blank" rel="noopener" href="' + wa('שלום חיים, אני מעוניין/ת ב' + name + ' של אופטימוס (' + (L.email || '') + ')') + '">בוואטסאפ</a>.'; }
          else { b.disabled = false; b.textContent = 'אני מעוניין/ת'; note.innerHTML = 'לא נשלח כרגע. <a target="_blank" rel="noopener" href="' + wa('שלום חיים, אני מעוניין/ת ב' + name + ' של אופטימוס (' + (L.email || '') + ')') + '">כותבים לחיים בוואטסאפ</a>.'; }
        });
      });
    }
    el.hidden = false; el.classList.toggle('min', ls('fs-offers-min') === '1');
    if (el._drawn) return; el._drawn = true;
    prices().then(function (pr) {
      var P = { pass: pr.passPrice || 79, month: pr.monthPrice || 89, year: pr.yearPrice || 790, full: pr.price || 1500 }, cur = ' ' + (pr.currency || '₪'), h = pr.passHours || 48;
      var cards = [['pass', '🎟️ כרטיס אירוע', P.pass, 'הכל פתוח ל־' + h + ' שעות'], ['month', '📅 מנוי חודשי', P.month, 'הכל פתוח לחודש'], ['year', '📆 מנוי שנתי', P.year, 'הכי משתלם'], ['full', '💎 רישיון מלא', P.full, 'פעם אחת, לתמיד']];
      el.innerHTML = '<button class="plo-tab" data-pl-toggle title="מבצעים לרכישה">💎 מבצעים</button><div class="plo-in"><div class="plo-head"><b>💎 אופטימוס המלא</b><button data-pl-toggle title="הסתרה">✕</button></div>' +
        (pr.promo ? '<p class="plo-promo">🏷️ ' + FS.esc(pr.promo) + '</p>' : '') +
        cards.map(function (c) { return '<div class="plo-card' + (c[0] === 'year' ? ' best' : '') + '"><h4>' + c[1] + '</h4><b>' + Number(c[2]).toLocaleString((window.FS && FS.locale || 'he-IL')) + cur + '</b><small>' + c[3] + '</small>' + '<button data-pl-want="' + c[0] + '">אני מעוניין/ת</button></div>'; }).join('') +
        '<ul class="plo-inc"><li>כל עיצובי ה־AI בלי הגבלה</li><li>הדפסות בלי סימן</li><li>קולאז׳ ועורך מסגרות מקצועי</li><li>AI גם בלי אינטרנט</li></ul>' +
        (pr.terms ? '<p class="plo-terms">💳 ' + FS.esc(pr.terms) + '</p>' : '<p class="plo-terms">🏦 תשלום בהעברה בנקאית או בהוראת קבע: לוחצים "אני מעוניין/ת", וחיים שולח את הפרטים. מיד אחרי התשלום הכל נפתח, וקבלה נשלחת למייל.</p>') +
        '<p class="plo-note"></p></div>';
    });
  }
  FS.on('plan', function () { pill(); report(); marks(); offers(); });
  setTimeout(offers, 2500); setInterval(offers, 60000);
  /* the owner's prices and promotion change: read again every 10 minutes and when the internet comes back */
  function freshOffers() { info = null; var el = document.getElementById('pl-offers'); if (el && !el.querySelector('[data-pl-want]:disabled')) el._drawn = false; offers(); }
  setInterval(freshOffers, 10 * 60000); window.addEventListener('online', freshOffers);
  document.addEventListener('DOMContentLoaded', pill);
  setTimeout(function () { pill(); report(); }, 1500);
  setInterval(pill, 60000);
})();
