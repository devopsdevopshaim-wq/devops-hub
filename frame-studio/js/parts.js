/* ⬇️ What is installed (v313). In the program for Windows (window.FSDesktop.parts, desktop/parts.js) the installer asks which kinds of
   work to install. The program downloads only those, and this file makes the studio show only those. Loaded before home.js and
   local-ai.js, which read the two keys it writes:
     fs-hide            the modes that are hidden (home.js); written once for every new run of the installer ("stamp")
     fs-ai-local-auto   'off' when the local AI engine was not ticked, so it is not downloaded by itself
   In a browser, and in programs older than this, there is no FSDesktop.parts and the file does nothing. */
(function () {
  'use strict';
  var FS = window.FS, API = window.FSDesktop && window.FSDesktop.parts; if (!FS || !API) return;
  function ls(k, v) { try { if (v !== undefined) localStorage.setItem(k, v); return localStorage.getItem(k); } catch (e) { return null; } }
  var HOME = ['magnets', 'ai', 'designer', 'clip', 'booth', 'strips', 'qr', 'frames'], WORK = ['t-edit', 't-design', 't-customers', 't-hub'];
  var asked = API.asked || {}, on = asked.on, st = null, subs = [];
  if (on && asked.stamp && ls('fs-parts-stamp') !== asked.stamp) {
    /* without magnet editing the tabs inside its workspace are not needed either */
    ls('fs-hide', JSON.stringify(HOME.filter(function (k) { return on[k] === false; }).concat(on.magnets === false ? WORK : [])));
    ls('fs-ai-local-auto', on.engine === false ? 'off' : 'on'); ls('fs-parts-stamp', asked.stamp);
  }
  function mb(n) { return Math.max(1, Math.round(n / 1048576)) + 'MB'; }
  function said(s) {
    var was = st && st.busy; st = s; subs.forEach(function (f) { try { f(s); } catch (e) { /* a window that closed */ } });
    if (was && !s.busy && !s.error && left(s) === 0 && FS.toast) FS.toast('כל מה שבחרת מותקן במחשב ועובד גם בלי אינטרנט.', 6000);
  }
  function left(s) { var n = 0; Object.keys(s.parts).forEach(function (k) { var p = s.parts[k]; if (p.wanted) n += p.total - p.done; }); return n; }
  API.onChange(said); API.status().then(function (s) { if (!st) said(s); }, function () { /* an older program */ });
  FS.parts = {
    /* what stands next to a mode in the "what is installed" window */
    text: function (k) {
      var p = st && st.parts[k]; if (!p) return '';
      return p.ready && p.wanted ? mb(p.total) + ' · מותקן' : !p.wanted ? mb(p.total) : p.done ? 'מוריד ' + Math.floor(p.done / p.total * 100) + '%' : mb(p.total) + (st.error ? ' · מחכה לאינטרנט' : ' · בתור להורדה');
    },
    /* one line for the home screen, or '' */
    line: function () { if (!st || !left(st)) return ''; var t = 0, d = 0; Object.keys(st.parts).forEach(function (k) { var p = st.parts[k]; if (p.wanted) { t += p.total; d += p.done; } });
      return st.busy ? '⬇️ מוריד את מה שבחרת: ' + Math.floor(d / t * 100) + '% · אפשר לעבוד בינתיים' : st.error === 'disk-full' ? 'אין מספיק מקום בדיסק להורדת מה שבחרת.' : st.error ? 'ההורדה תמשיך לבד כשיהיה אינטרנט.' : ''; },
    watch: function (f) { subs.push(f); return function () { subs = subs.filter(function (x) { return x !== f; }); }; },
    wanted: function (k) { return !(st && st.parts[k] && !st.parts[k].wanted); },
    set: function (o) { return API.set(o).then(said); }
  };
})();
