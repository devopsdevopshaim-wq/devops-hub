/* 📡 The phone's AI designs made by the studio's computer (v170; the server side is cloudflare/src/relay.mjs).
   A phone has no AI engine of its own, and the cloud's free allowance runs out at an event. The desktop program with its local
   engine (local-ai.js) answers the phone through the server: the phone leaves a job, the computer takes it, makes the picture on
   its graphics card and leaves the answer; the phone collects it. Same account on both (the owner's sign-in); they do not have
   to be on the same network. Nothing else changes for the owner: a design on the phone goes on as usual.
   - On the computer (FSDesktop + FS.localAI): FS.relayHostOn() ('fs-relay-host', on unless '0') asks the server for a job every
     3 s while the local engine is ready, one at a time; "📱 עיצוב מהטלפון" shows while it works.
   - On the phone (or any device without a ready local engine): FS.relayMode() ('fs-ai-relay'): 'auto' (the cloud first; when it
     cannot — the allowance, a refusal, no answer — the computer, and for 30 minutes the computer first), 'computer' (always the
     computer when it is on), 'off'. The engine "🖥️ מקומי" chosen on a phone means the computer too.
   - v308, living photos from the phone: the computer also offers its Wan2GP (FSDesktop.wan), and FS.wanRemote gives the event film
     (clip/js/host.js) on a phone the same status / run / cancel the program has, over the same road.
   FS.relayCard() / FS.relayBind(box): the lines of "📶 מה עובד בלי אינטרנט" (mate.js). */
(function () {
  'use strict';
  var FS = window.FS;
  if (!FS || !FS.account || !FS.askServer) return;
  function ls(k, v) { try { if (v !== undefined) localStorage.setItem(k, v); return localStorage.getItem(k); } catch (e) { return null; } }
  var D = window.FSDesktop, HOST = !!(D && FS.localAI);
  var call = function (a, d) { return FS.account.call(a, d || {}).catch(function () { return { ok: false, error: 'offline' }; }); };
  FS.relayMode = function (v) { if (v !== undefined) ls('fs-ai-relay', v); var m = ls('fs-ai-relay'); return m === 'computer' || m === 'off' ? m : 'auto'; };
  FS.relayHostOn = function (v) { if (v !== undefined) ls('fs-relay-host', v ? '1' : '0'); return ls('fs-relay-host') !== '0'; };
  var hostName = function () { return ls('fs-relay-name') || 'המחשב בעמדה'; };

  /* ---------- the computer: answers the phone ---------- */
  var served = 0, hostBusy = false, hostSeen = '';
  function hostLoop() {
    var later = function (ms) { setTimeout(hostLoop, ms); };
    if (!HOST || !FS.relayHostOn() || !(FS.account.signedIn && FS.account.signedIn())) return later(15000);
    var ready = !!(FS.localAI.isReady && FS.localAI.isReady());
    if (hostBusy) return later(3000);
    wanOK().then(function (wan) {
    if (!ready && !wan) { call('relay-beat', { name: hostName(), ready: false }); return later(15000); }
    call('relay-take', { name: hostName(), ready: ready, wan: wan, kinds: [ready && 'picture', wan && 'animate'].filter(Boolean) }).then(function (r) {
      hostSeen = r && r.ok ? 'ok' : (r && r.error) || '';
      if (!r || !r.ok || !r.job) return later(r && r.error === 'signed-out' ? 30000 : ready ? 3000 : 8000);
      hostBusy = true; var job = r.job;
      if (job.body && job.body.action === 'animate') return serveWan(job).then(function () { hostBusy = false; later(400); }, function () { hostBusy = false; later(3000); });
      FS.toast && FS.toast('📱 עיצוב AI מהטלפון: המחשב עובד עליו…', 3500);
      Promise.resolve().then(function () { return FS.localAI.run(job.body); })
        .then(function (res) { return res; }, function (e) { return { ok: false, error: 'local-failed', detail: String(e && e.message || e) }; })
        .then(function (res) { return call('relay-done', { id: job.id, result: res }).then(function () { if (res && res.ok) served++; }); })
        .then(function () { hostBusy = false; later(400); }, function () { hostBusy = false; later(3000); });
    });
    });
  }
  /* is there a Wan2GP here that is free? Looking in the folders costs little, but not every 3 seconds */
  var wanAt = 0, wanWas = false;
  function wanOK() {
    if (!D || !D.wan) return Promise.resolve(false); if (Date.now() - wanAt < 20000) return Promise.resolve(wanWas);
    return Promise.resolve().then(function () { return D.wan.status(); }).then(function (s) { return !!(s && s.found && s.ready && !s.busy); }, function () { return false; }).then(function (v) { wanAt = Date.now(); wanWas = v; return v; });
  }
  /* the photos that wait and have the same shape go in one run: loading the model is the slow part */
  function serveWan(first) {
    var L = [first], size = first.body.size, left = {}, now = { id: first.id, pct: 0, k: 'load' }, timer = 0;
    function more() { return L.length >= 8 ? Promise.resolve() : call('relay-take', { name: hostName(), ready: false, wan: true, kinds: ['animate'], size: size }).then(function (r) { if (r && r.ok && r.job) { L.push(r.job); return more(); } }); }
    function done(id, result) { if (!left[id]) return Promise.resolve(); delete left[id]; return call('relay-done', { id: id, result: result }).then(function (r) { return r && r.ok ? r : r && r.error === 'too-big' ? call('relay-done', { id: id, result: { ok: false, error: 'local-failed', detail: 'הקטע יצא כבד מדי לשליחה לטלפון. אפשר ליצור אותו מתוך אופטימוס במחשב.' } }) : r && r.error === 'offline' ? new Promise(function (ok) { setTimeout(ok, 4000); }).then(function () { return call('relay-done', { id: id, result: result }); }) : r; }); }
    function beat() {
      var ids = Object.keys(left); if (!ids.length) return;
      call('relay-beat', { name: hostName(), ready: false, wan: true, run: ids.map(function (id) { return id === now.id ? now : { id: id, pct: 0, k: 'wait' }; }) }).then(function (r) { ((r && r.gone) || []).forEach(function (id) { delete left[id]; }); if (ids.length && !Object.keys(left).length) D.wan.cancel(); });
    }
    return more().then(function () {
      L.forEach(function (j) { left[j.id] = 1; }); var sends = [];
      if (FS.toast) FS.toast(L.length > 1 ? '📱 ' + L.length + ' תמונות מהטלפון: המחשב מחיה אותן…' : '📱 תמונה מהטלפון: המחשב מחיה אותה…', 5000);
      timer = setInterval(beat, 9000); beat();
      return D.wan.run({ size: size, jobs: L.map(function (j) { return { name: j.id, prompt: j.body.prompt, photo: j.body.image }; }) }, function (e) {
        if (e.k === 'clip') sends.push(done(e.name, { ok: true, image: e.clip, mime: 'video/mp4', model: 'Wan2GP' }).then(function (r) { if (r && r.ok) served++; }));
        else if (e.k === 'failed' && e.name) sends.push(done(e.name, { ok: false, error: 'local-failed' }));
        else { if (e.name) now = { id: e.name, pct: 0, k: 'load' }; if (e.pct != null) now.pct = e.pct; now.k = e.k === 'start' ? 'load' : e.k; }
      }).catch(function (e) { return { ok: false, detail: String(e && e.message || e) }; }).then(function (r) {
        return Promise.all(sends).then(function () { return Promise.all(Object.keys(left).map(function (id) { return done(id, { ok: false, error: r && r.error === 'busy' ? 'wan-busy' : 'local-failed', detail: (r && (r.why || r.detail)) || '' }); })); });
      });
    }).then(function () { clearInterval(timer); wanAt = 0; }, function (e) { clearInterval(timer); wanAt = 0; throw e; });
  }
  if (HOST) setTimeout(hostLoop, 4000);

  /* ---------- the phone: sends to the computer ---------- */
  var stP = null, stAt = 0, relayFirst = 0, relayLast = null;
  FS.relayState = function (fresh) {
    if (HOST) return Promise.resolve({ online: false, host: true });
    if (!stP || fresh || Date.now() - stAt > 10000) { stAt = Date.now(); stP = call('relay-state').then(function (r) { return r && r.ok ? r : { online: false }; }); }
    return stP;
  };
  FS.relayRun = function (body) {
    var b = Object.assign({}, body); delete b.engine;
    return call('relay-put', { body: b }).then(function (r) {
      if (!r || !r.ok) return { ok: false, error: r && r.error === 'busy' ? 'relay-busy' : 'relay-failed', detail: r && r.error };
      var id = r.id, t0 = Date.now(), quiet = 0;
      return new Promise(function (done) {
        (function poll() {
          call('relay-get', { id: id }).then(function (g) {
            if (g && g.ok && g.result) return done(g.result);
            if (!g || !g.ok) { if (++quiet > 8) return done({ ok: false, error: 'relay-failed' }); return setTimeout(poll, 3000); }
            quiet = g.online === false ? quiet + 1 : 0;
            if (FS.busy && document.getElementById('busy-msg')) { var m = document.getElementById('busy-msg'); if (/המחשב|🖥️/.test(m.textContent) || !m.textContent) m.textContent = '🖥️ המחשב בעמדה מעצב' + (g.ahead ? ' · ' + g.ahead + ' לפניה בתור' : '…'); }
            if (quiet > 20) return done({ ok: false, error: 'relay-offline' });
            if (Date.now() - t0 > 14 * 60000) return done({ ok: false, error: 'relay-timeout' });
            setTimeout(poll, 2500);
          });
        })();
      });
    });
  };
  /* ---------- living photos on the phone: the event film asks here, the computer works ---------- */
  var mine = [], halt = false; try { mine = (JSON.parse(ls('fs-wan-jobs')) || []).filter(function (x) { return Date.now() - x.at < 3 * 3600000; }); } catch (e) { mine = []; }
  function keep() { ls('fs-wan-jobs', JSON.stringify(mine)); }
  function drop(x) { mine = mine.filter(function (y) { return y !== x; }); keep(); return call('relay-drop', { id: x.id }); }
  if (!HOST) FS.wanRemote = {
    remote: true,
    status: function () {
      if (!(FS.account.signedIn && FS.account.signedIn())) return Promise.resolve({ found: false, ready: false, signed: false });
      return call('relay-state').then(function (r) { r = r || {}; return { found: !!r.wan, ready: !!r.wan, signed: r.error !== 'signed-out', on: !!(r.seen && Date.now() - r.seen < 40000), name: r.name || '', seen: r.seen || 0, net: r.error !== 'offline' }; });
    },
    /* photos sent before the page was closed: their clips are made, or waiting, and can still be collected */
    pending: function () { return mine.map(function (x) { return x.key; }); },
    cancel: function () { halt = true; return Promise.resolve({ ok: true }); },
    run: function (o, on) {
      var L = [], why = '', made = 0, seen = ''; halt = false;
      function key(n) { return n.replace(/^\d+_/, ''); }
      function put(i) {
        if (i >= o.jobs.length || halt) return Promise.resolve(); var j = o.jobs[i], k = key(j.name), x = mine.find(function (y) { return y.key === k; });
        if (x) { L.push({ x: x, name: j.name }); return put(i + 1); }
        return call('relay-put', { body: { action: 'animate', size: o.size, prompt: j.prompt, image: j.photo } }).then(function (r) {
          if (r && r.ok) { x = { id: r.id, key: k, at: Date.now() }; mine.push(x); keep(); L.push({ x: x, name: j.name }); }
          else { on({ k: 'failed', name: j.name }); why = why || (r && r.error === 'busy' ? 'המחשב כבר קיבל 12 תמונות. שלחו את השאר כשהן יסתיימו.' : r && r.error === 'bad-input' ? 'השרת עוד לא עודכן. נסו שוב בעוד כמה דקות.' : r && r.error === 'signed-out' ? 'צריך להתחבר שוב לחשבון באופטימוס.' : 'השליחה למחשב לא הצליחה. בדקו את החיבור לאינטרנט ונסו שוב.'); }
          return put(i + 1);
        });
      }
      return put(0).then(function () {
        var of = L.length, at = 0; if (!of) return { ok: false, error: halt ? 'stopped' : 'failed', why: why };
        return new Promise(function (end) {
          function out(j) { L.splice(L.indexOf(j), 1); return drop(j.x); }
          (function poll() {
            if (halt) return void Promise.all(L.slice().map(out)).then(function () { end({ ok: false, error: 'stopped' }); });
            if (!L.length) return end(made ? { ok: !why, error: why ? 'failed' : undefined, why: why } : { ok: false, error: 'failed', why: why });
            var j = L[at++ % L.length];
            call('relay-get', { id: j.x.id }).then(function (g) {
              if (halt) return;
              if (g && g.error === 'not-found') { out(j); on({ k: 'failed', name: j.name }); why = why || 'חלק מהתמונות חיכו יותר משלוש שעות ונמחקו. שלחו אותן שוב.'; return; }
              if (!g || !g.ok) return;
              if (g.result) {
                if (seen !== j.name) { seen = j.name; on({ k: 'start', name: j.name, n: of - L.length + 1, of: of }); }
                if (g.result.ok) { made++; on({ k: 'clip', name: j.name, clip: g.result.image }); } else { on({ k: 'failed', name: j.name }); why = why || (g.result.error === 'wan-busy' ? 'Wan2GP תפוס במחשב. נסו שוב כשהוא יסיים.' : /[\u05d0-\u05ea]/.test(g.result.detail || '') ? g.result.detail : 'המחשב לא הצליח ליצור את הקטע. בדקו בו ש־Wan2GP עולה לבד, ונסו שוב.'); }
                return out(j);
              }
              if (!g.online) { on({ k: 'off', name: j.name }); return; }
              if (g.state === 'run' && g.k !== 'wait') { if (seen !== j.name) { seen = j.name; on({ k: 'start', name: j.name, n: of - L.length + 1, of: of }); } on({ k: g.k === 'step' || g.k === 'download' ? g.k : 'load', name: j.name, pct: g.pct }); }
              else on({ k: 'queue', name: j.name });
            }).then(function () { setTimeout(poll, L.length ? 4000 : 0); });
          })();
        });
      });
    }
  };
  var ask0 = FS.askServer;
  FS.askServer = function (body) {
    var pic = body && (body.action === 'restyle' || body.action === 'image');
    var localHere = FS.localAI && FS.localAI.isReady && FS.localAI.isReady();
    if (!pic || HOST || localHere || FS.relayMode() === 'off' || navigator.onLine === false) return ask0(body);
    var mode = FS.relayMode(), wantLocal = body.engine === 'local';
    /* v172: the studio's computer first whenever it is on (free, no daily limit, a graphics card); the cloud's small free
       allowance is kept for when the computer is off. A cloud engine chosen by name still goes to the cloud. */
    if (mode === 'auto' && !body.engine) {
      return FS.relayState().then(function (s) {
        if (!s.online) return cloudThenComputer();
        return FS.relayRun(body).then(function (r) { return r && r.ok ? r : /relay-offline|relay-failed|relay-busy/.test(String(r && r.error)) ? ask0(body) : r; });
      });
    }
    if (mode === 'computer' || wantLocal || relayFirst > Date.now()) {
      return FS.relayState(true).then(function (s) { return s.online ? FS.relayRun(body) : wantLocal ? { ok: false, error: 'relay-offline' } : ask0(body); });
    }
    return cloudThenComputer();
    function cloudThenComputer() { return ask0(body).then(function (r) {
      if ((r && r.ok && r.image) || (r && r.error === 'cancelled')) return r;
      var er = String((r && r.error) || '');
      if (!/quota|no-free-tier|rate-limited|ai-failed|engine-off|timeout|http-5/.test(er)) return r;
      return FS.relayState(true).then(function (s) {
        relayLast = s;
        if (!s.online) return r;
        if (/quota|no-free-tier|rate-limited/.test(er)) relayFirst = Date.now() + 30 * 60000;   /* the cloud is done for a while */
        return FS.relayRun(body);
      });
    }); }
  };
  var aiError = FS.aiError;
  FS.aiError = function (m) {
    if (m === 'relay-offline') return '🖥️ המחשב בעמדה לא עונה: בודקים שהתוכנה פתוחה בו, מחוברת לאינטרנט, ומנוע ה־AI המקומי מותקן.';
    if (m === 'relay-busy') return '🖥️ המחשב בעמדה עמוס (24 עיצובים בתור). מחכים כמה דקות.';
    if (m === 'relay-timeout') return '🖥️ המחשב בעמדה לא סיים בזמן. מנסים שוב.';
    if (m === 'relay-failed') return '🖥️ השליחה למחשב בעמדה לא הצליחה. מנסים שוב.';
    var t = aiError ? aiError(m) : m;
    /* on a phone, when the cloud could not: say why the studio's computer did not take over */
    if (!HOST && relayLast && !relayLast.online && FS.relayMode() !== 'off' && /quota|no-free-tier|rate-limited/.test(String(m))) {
      var seen = relayLast.seen ? Math.round((Date.now() - relayLast.seen) / 60000) : -1;
      t = 'המכסה החינמית של ה־AI בענן נגמרה, ו📡 המחשב בעמדה לא מחובר' + (seen >= 0 ? ' (נראה לאחרונה לפני ' + seen + ' דקות)' : ' (עוד לא התחבר אף פעם)') +
        '. במחשב: פותחים את התוכנה (גרסה 170 ומעלה) באותו חשבון, ומתקינים את מנוע ה־AI המקומי (🤖 AI ← "⬇️ התקנת מנוע ה־AI המקומי"). אחרי זה העיצובים מהטלפון נעשים שם.';
    }
    return t;
  };

  /* ---------- the lines in "📶 מה עובד בלי אינטרנט" ---------- */
  FS.relayCard = function () {
    if (HOST) {
      var ready = FS.localAI.isReady && FS.localAI.isReady();
      return '<div class="mt-relay"><b>📡 עיצובים מהטלפון:</b> ' + (ready ? (FS.relayHostOn() ? '✅ המחשב הזה מקבל עיצובי AI מהטלפון (אותו חשבון) ומכין אותם במנוע שלו' + (served ? ' · ' + served + ' עד עכשיו' : '') + '.' : 'כבוי.') : 'אחרי התקנת מנוע ה־AI המקומי, המחשב הזה יוכל להכין גם את עיצובי ה־AI של הטלפון.') +
        (ready ? ' <label class="mt-chk-l"><input type="checkbox" id="mt-relay-host"' + (FS.relayHostOn() ? ' checked' : '') + '> פעיל</label>' : '') + '</div>';
    }
    var m = FS.relayMode();
    return '<div class="mt-relay"><b>📡 המחשב בעמדה:</b> <span id="mt-relay-st">בודק…</span>' +
      '<label class="mt-chk-l">עיצובי AI <select id="mt-relay-mode"><option value="auto"' + (m === 'auto' ? ' selected' : '') + '>מהמחשב כשהוא מחובר, אחרת מהענן (מומלץ)</option><option value="computer"' + (m === 'computer' ? ' selected' : '') + '>תמיד מהמחשב בעמדה</option><option value="off"' + (m === 'off' ? ' selected' : '') + '>רק מהענן</option></select></label></div>';
  };
  FS.relayBind = function (box) {
    var hb = box.querySelector('#mt-relay-host'); if (hb) hb.addEventListener('change', function () { FS.relayHostOn(hb.checked); });
    var ms = box.querySelector('#mt-relay-mode'); if (ms) ms.addEventListener('change', function () { FS.relayMode(ms.value); });
    var st = box.querySelector('#mt-relay-st');
    if (st) FS.relayState(true).then(function (s) {
      st.textContent = s.online ? '✅ מחובר (' + (s.name || 'המחשב') + '): עיצובי ה־AI נעשים שם, בחינם ובלי הגבלה' : '⬜ לא מחובר. פותחים את התוכנה במחשב עם מנוע ה־AI המקומי, באותו חשבון.';
    });
  };
})();
