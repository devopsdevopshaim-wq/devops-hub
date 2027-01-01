/* 🏠 The home screen (v185): six big buttons, one per kind of work, so the studio opens light and each job shows only its own
   tools. The photos and the marks are the studio's own (FS.state): moving between the buttons never loses a photo or a mark.
     magnets  ✂️ עריכת מגנטים     the fast workspace (mate.js) without the AI tab
     ai       🤖 עיצובי AI         the fast workspace on its AI tab
     booth    📸 עמדת צילום        the guests' booth (booth.js): a photo, one of 20 local styles, copies, print
     qr       📱 QR לאפליקציה      the guests' app code, big on the screen, to copy or print
     strips   🎞️ סטריפים 7.5×20    2 or 3 photos in a column (strips.js), two strips on a 15×20 sheet
     settings ⚙️ הגדרות            printer, driver, page size, instant print, summaries, business details
     designer 🖌️ עורך מוגדל        the big editor over the whole window (designer.js), the wide button above the six
     clip     🎬 סרטון לאירוע      photos that come to life, a film of up to 30 seconds (clip.js, clip/), a wide button
   "🏠 ראשי" (fixed, top) or the Home key comes back. The last choice is kept ('fs-home-mode'); body[data-mode] lets the CSS
   hide what a mode does not use. */
(function () {
  'use strict';
  var FS = window.FS;
  if (!FS || !FS.mate) return;
  function ls(k, v) { try { if (v !== undefined) localStorage.setItem(k, v); return localStorage.getItem(k); } catch (e) { return null; } }
  var esc = FS.esc || function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var MODES = [
    ['magnets', '✂️', 'עריכת מגנטים', 'גודל, חיתוך, מסגרת, עותקים והדפסה מהירה'],
    ['ai', '🤖', 'עיצובי AI', 'עיצוב התמונות המסומנות בסגנונות AI'],
    ['booth', '📸', 'עמדת צילום', 'האורח מצטלם, בוחר סגנון מתוך 20 וכמה עותקים'],
    ['qr', '📱', 'QR לאפליקציה', 'הקוד של האורחים: על המסך, להעתקה או להדפסה'],
    ['strips', '🎞️', 'סטריפים 7.5×20', '2 או 3 תמונות בעמודה, שני סטריפים בדף 15×20'],
    ['settings', '⚙️', 'הגדרות', 'מדפסת, דרייבר, גודל דף, סיכומים ועוד'],
    ['designer', '🖌️', 'עורך מוגדל', 'תבניות, טקסט, שכבות והסרת רקע על כל המסך'],
    ['clip', '🎬', 'סרטון לאירוע', 'התמונות קמות לחיים: סרטון של עד דקה וחצי עם מוזיקה וכיתוב']
  ];
  var el = document.createElement('div'); el.id = 'fs-home'; el.setAttribute('dir', 'rtl'); el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'מסך הבית');
  /* v306: every kind of work is a picture of what comes out of it (media/home/, AI-made people), the two used most are large.
     The look and the movement are in css/vivid.css and js/vivid.js */
  var ICO = {
    home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', magnets: 'M4 4h11v11H4zM9 19h11V8M4 12l3-3 4 4', ai: 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 16v5M16.5 18.5h5', booth: 'M3 7h4l2-3h6l2 3h4v13H3zM12 17a4 4 0 100-8 4 4 0 000 8z', qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2M20 14v6h-6',
    strips: 'M7 3h10v18H7zM7 9h10M7 15h10', settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM9 19.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z', designer: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4', clip: 'M3 9h18v11H3zM3 9l2-5 16 2v3M10 12.5v4l4-2z', frames: 'M3 3h18v18H3zM7 7h10v10H7z' };
  function ico(m) { return '<svg class="hm-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + ICO[m] + '"/></svg>'; }
  FS.modeIcon = ico;
  function bg(m) { return '<span class="hm-bg" aria-hidden="true">' + (m === 'ai' ? [0, 1, 2, 3, 0].map(function (i) { return '<img src="media/home/ai-' + i + '.webp" alt="" decoding="async">'; }).join('') : '<img src="media/home/' + m + '.webp" alt="" decoding="async">') + '</span>'; }
  var ORDER = ['magnets', 'ai', 'designer', 'clip', 'booth', 'strips', 'qr', 'frames', 'settings'], FRAMES = ['frames', '🔗', 'מסגרות מלקוחות', 'שולחים קישור, הלקוח מעצב מסגרת לבד, והיא מגיעה לכאן'];
  el.innerHTML = '<div class="hm-in"><header class="hm-head"><h1>מה עושים עכשיו?</h1><p class="hm-sub" id="hm-sub"></p><button type="button" class="hm-pick" id="hm-pick">☑️ <span>' + (FS.parts ? 'מה מותקן' : 'מה מופיע כאן') + '</span></button></header><div class="hm-grid">' + ORDER.map(function (k) {
    var n = MODES.map(function (x) { return x[0]; }).indexOf(k), m = n < 0 ? FRAMES : MODES[n];
    return '<button type="button" class="hm-tile" data-mode="' + k + '">' + bg(k) + '<span class="hm-tx"><b>' + ico(k) + '<span>' + m[2] + '</span></b><small>' + m[3] + '</small></span>' + (n < 0 ? '<em id="hm-fl-n" hidden></em>' : '<kbd>' + (n + 1) + '</kbd>') + '</button>';
  }).join('') + '</div>' + '<p class="hm-foot">המקשים 1–8 בוחרים · <kbd>Home</kbd> חוזר לכאן · התמונות והסימונים נשמרים בין המצבים</p></div>';
  document.body.appendChild(el);
  var btn = document.createElement('button'); btn.type = 'button'; btn.id = 'fs-home-btn'; btn.title = 'מסך הבית (Home)'; btn.innerHTML = '🏠 <span>ראשי</span> <em id="hm-mode-name"></em>';
  document.body.appendChild(btn);

  var mode = ls('fs-home-mode') || '';
  function nameOf(m) { var r = MODES.filter(function (x) { return x[0] === m; })[0]; return r ? r[1] + ' ' + r[2] : ''; }
  function sub() {
    var n = FS.state.photos.length, k = FS.marked().length;
    var dl = FS.parts && FS.parts.line(); if (dl) { document.getElementById('hm-sub').textContent = dl; return; }
    document.getElementById('hm-sub').textContent = n ? n + ' תמונות בעבודה' + (k ? ' · ' + k + ' מסומנות' : '') + ' · הן נשארות בכל מצב' : 'בוחרים מצב עבודה. אפשר לעבור ביניהם בכל רגע.';
  }
  /* v310: the owner chooses what the program shows (fs-hide: a list of what is hidden). Nothing is removed or uninstalled, so a
     mode is back the moment it is ticked. Loading photos, printing and the settings always stay. */
  var TABS = [['edit', 'ערוך תמונה'], ['design', 'עורך מלא'], ['customers', 'תמונות לקוחות'], ['hub', 'מרכז האירוע']];
  var hid = {}; try { (JSON.parse(ls('fs-hide') || '[]') || []).forEach(function (k) { hid[k] = 1; }); } catch (e) { hid = {}; }
  delete hid.settings;
  var css = document.createElement('style'); document.head.appendChild(css);
  function shown(k) { return !hid[k] && !(k === 'clip' && document.documentElement.lang && document.documentElement.lang !== 'he'); }
  function open8() { return (ORDER.some(function (k) { return hid[k]; }) ? ORDER.filter(function (k) { return k !== 'frames'; }) : MODES.map(function (m) { return m[0]; })).filter(shown); }
  function fit() {
    css.textContent = ORDER.filter(function (k) { return !shown(k); }).concat(Object.keys(hid).filter(function (k) { return /^t-/.test(k); })).map(function (k) {
      return /^t-/.test(k) ? '#mt .mt-tabs [data-v="' + k.slice(2) + '"]{display:none!important}' : '#fs-home .hm-tile[data-mode="' + k + '"],#fs-modebar [data-go="' + k + '"],.mb-pop [data-go="' + k + '"]{display:none!important}' + (k === 'ai' ? '#mt .mt-tabs [data-v="ai"]{display:none!important}' : '');
    }).join('');
    var n = ORDER.filter(shown).length, some = ORDER.some(function (k) { return hid[k]; }), g = el.querySelector('.hm-grid'), c = n <= 5 ? 2 : 3;
    g.classList.toggle('hm-some', some); g.classList.toggle('hm-few', some && n <= 5);
    /* the settings tile, always last, fills what is left of its row */
    g.style.setProperty('--cols', c); g.style.setProperty('--rest', c - (n - 1) % c); g.style.setProperty('--rest2', 2 - (n - 1) % 2);
    var v = open8(); Array.prototype.forEach.call(el.querySelectorAll('.hm-tile'), function (t) { var i = v.indexOf(t.dataset.mode), kb = t.querySelector('kbd'); if (kb && i >= 0) kb.textContent = i + 1; });
    el.querySelector('.hm-foot').hidden = some;
  }
  function saveHid() { ls('fs-hide', JSON.stringify(Object.keys(hid))); fit(); home1(); }
  /* the mode the program works in may have just been hidden */
  function home1() { if ((mode === 'magnets' || mode === 'booth' || mode === 'strips' || mode === 'ai') && hid[mode]) setMode(!hid.ai ? 'ai' : 'magnets'); }
  function choose() {
    var P = FS.parts;      /* the program for Windows: a tick also installs, and no tick also frees the space (js/parts.js) */
    var row = function (k, name, ic) { return '<label class="hm-ck"><input type="checkbox" data-k="' + k + '">' + ic + '<span>' + name + (P && P.text(k) ? '<small data-part="' + k + '">' + P.text(k) + '</small>' : '') + '</span></label>'; };
    var body = FS.dialog(P ? '☑️ מה מותקן' : '☑️ מה מופיע בתוכנה', '<p class="hint">' + (P ? 'מה שמסומן יורד ומותקן. מה שלא מסומן מוסר מהמחשב כדי לפנות מקום, ואפשר להוסיף אותו שוב בכל רגע כשיש אינטרנט.' : 'מה שלא מסומן רק מוסתר. אפשר להחזיר אותו בכל רגע, בלי להתקין מחדש.') + '</p>' +
      '<div class="hm-pre"><button type="button" class="btn" data-pre="all">הכול</button><button type="button" class="btn" data-pre="ai">רק עיצובי AI ועורך מוגדל</button></div>' +
      '<h4>מסך הבית</h4><div class="hm-cks">' + ORDER.filter(function (k) { return k !== 'settings' && (k !== 'clip' || shown('clip') || hid.clip); }).map(function (k) { var m = MODES.filter(function (x) { return x[0] === k; })[0] || FRAMES; return row(k, m[2], ico(k)); }).join('') + '</div>' +
      '<h4>לשוניות בסביבת העבודה</h4><div class="hm-cks">' + TABS.map(function (t) { return row('t-' + t[0], t[1], ''); }).join('') + '</div>' +
      (P ? '<h4>עבודה בלי אינטרנט</h4><div class="hm-cks">' + row('guide', 'מדריך למשתמש', '') + '</div>' + (FS.localAI ? '<button type="button" class="btn" id="hm-eng">מנוע ה־AI במחשב (כ־5.5GB)…</button>' : '') : '') +
      '<p class="hint">טעינת תמונות, הדפסה והגדרות מופיעות תמיד. הבחירה נשמרת במכשיר הזה.</p><button type="button" class="btn primary" id="hm-ok">סיום</button>');
    var all = Array.prototype.slice.call(body.querySelectorAll('[data-k]'));
    function draw() { all.forEach(function (c) { c.checked = c.dataset.k === 'guide' ? P.wanted('guide') : !hid[c.dataset.k]; }); }
    /* the files follow the ticks a few seconds after the last one, or when the window is done: a tick by mistake costs no download */
    var late = 0, off = P ? P.watch(function () { if (!body.isConnected) return off(); Array.prototype.forEach.call(body.querySelectorAll('[data-part]'), function (x) { x.textContent = P.text(x.dataset.part); }); }) : null;
    function files(now) { if (!P) return; clearTimeout(late); var o = {}; all.forEach(function (c) { if (!/^t-/.test(c.dataset.k)) o[c.dataset.k] = c.checked; }); late = setTimeout(function () { late = 0; P.set(o); }, now ? 0 : 5000); }
    function homes() { return all.filter(function (c) { return !/^t-|^guide$/.test(c.dataset.k) && c.checked; }).length; }
    draw();
    all.forEach(function (c) { c.addEventListener('change', function () {
      if (c.dataset.k === 'guide') return files();
      if (!homes()) { c.checked = true; FS.toast('משאירים לפחות מצב אחד במסך הבית.'); return; }
      if (c.checked) delete hid[c.dataset.k]; else hid[c.dataset.k] = 1; saveHid(); files();
    }); });
    Array.prototype.forEach.call(body.querySelectorAll('[data-pre]'), function (b) { b.addEventListener('click', function () {
      hid = {}; if (b.dataset.pre === 'ai') ORDER.concat(TABS.map(function (t) { return 't-' + t[0]; })).forEach(function (k) { if (k !== 'ai' && k !== 'designer' && k !== 'settings') hid[k] = 1; }); draw(); saveHid(); files();
    }); });
    if (body.querySelector('#hm-eng')) body.querySelector('#hm-eng').addEventListener('click', function () { if (late) files(true); FS.localAI.open(); });
    body.querySelector('#hm-ok').addEventListener('click', function () { if (late) files(true); FS.closeDialog(); });
  }
  function show() { sub(); fit(); el.hidden = false; document.body.classList.add('hm-on'); if (FS.homeIn) FS.homeIn(el); var t = !hid[mode] && el.querySelector('[data-mode="' + mode + '"]') || el.querySelector('[data-mode="' + (open8()[0] || 'settings') + '"]'); t.focus({ preventScroll: true }); }
  function hide() { el.hidden = true; document.body.classList.remove('hm-on'); }
  function setMode(m) {
    mode = m; ls('fs-home-mode', m); document.body.dataset.mode = m;
    document.getElementById('hm-mode-name').textContent = nameOf(m); if (typeof lit === 'function') lit();
  }
  function go(m) {
    if (m === 'magnets' && hid.magnets && !hid.ai) m = 'ai';
    if (m === 'designer') { if (FS.designer) FS.designer.open(); return; }
    if (m === 'clip') { if (FS.clip) FS.clip.open(); return; }
    if (m === 'booth' && FS.isBusy && FS.isBusy()) return FS.toast('עמדת הצילום נפתחת אחרי שהעבודה על התמונות תסתיים.', 4000);
    hide(); if (FS.tabs && /^(magnets|ai|booth)$/.test(m)) FS.tabs.clear();
    if (m === 'magnets' || m === 'ai') { setMode(m); if (FS.booth && FS.booth.isOn()) FS.booth.close(); FS.mate.show(m === 'ai' ? 'ai' : 'main'); return; }
    if (m === 'booth') { setMode(m); if (FS.booth) FS.booth.open(); return; }
    if (m === 'strips') { if (!mode || mode === 'strips') setMode('magnets'); if (!FS.mate.isOn()) FS.mate.open('main'); if (FS.strips) FS.strips.open(); return; }
    if (m === 'qr') { qr(); return; }
    if (m === 'settings') { settings(); return; }
    if (m === 'frames') { if (FS.frameLink) FS.frameLink.open(); return; }
  }
  el.addEventListener('click', function (e) { var t = e.target.closest('[data-mode]'); if (t) go(t.dataset.mode); });
  btn.addEventListener('click', show);
  el.querySelector('#hm-pick').addEventListener('click', choose);
  /* v187: the modes bar, always at the top (over the workspace and the studio): 🏠 and the six, the current one lit, so the
     owner moves between them in one click and always sees how to get back */
  var bar = document.createElement('nav'); bar.id = 'fs-modebar'; bar.setAttribute('dir', 'rtl'); bar.setAttribute('aria-label', 'מצבי עבודה');
  bar.innerHTML = '<button type="button" data-go="home" class="mb-home">' + ico('home') + '<span>ראשי</span></button>' + MODES.map(function (m) { return '<button type="button" data-go="' + m[0] + '">' + ico(m[0]) + '<span>' + m[2] + '</span></button>'; }).join('');
  document.body.appendChild(bar); document.body.classList.add('has-modebar');
  bar.addEventListener('click', function (e) { var b = e.target.closest('[data-go]'); if (!b) return; if (b.dataset.go === 'home') show(); else go(b.dataset.go); });
  /* v255: one top row in the workspace. The owner: "תאחד את השורה העליונה עם השורה הראשית". In the workspace the modes bar is
     hidden and its buttons sit in one "mode" button in the main row, next to the logo: it shows the current mode, and opens a
     menu with 🏠 ראשי and the six. Outside the workspace (studio) the bar stays as it was. */
  var mpill = null, mpop = null;
  function pill() {
    var top = document.querySelector('#mt .mt-top'); if (!top) return setTimeout(pill, 800);
    if (document.getElementById('mb-pill')) return;
    var w = document.createElement('div'); w.className = 'mb-pillw';
    w.innerHTML = '<button type="button" id="mb-pill" class="mb-pill" aria-haspopup="true" aria-expanded="false" title="מעבר בין מצבי העבודה"></button>';
    var mark = top.querySelector('.mt-mark'); if (mark) mark.after(w); else top.prepend(w);
    mpill = w.querySelector('#mb-pill');
    mpop = document.createElement('div'); mpop.className = 'mb-pop'; mpop.setAttribute('role', 'menu'); mpop.hidden = true; mpop.setAttribute('dir', 'rtl');
    mpop.innerHTML = '<button type="button" data-go="home">' + ico('home') + '<span>ראשי</span></button>' + MODES.map(function (m) { return '<button type="button" data-go="' + m[0] + '">' + ico(m[0]) + '<span>' + m[2] + '</span></button>'; }).join('') + '<button type="button" data-go="frames">' + ico('frames') + '<span>מסגרות מלקוחות</span></button>';
    (document.getElementById('mt') || document.body).appendChild(mpop);
    function close() { mpop.hidden = true; mpill.setAttribute('aria-expanded', 'false'); }
    mpill.addEventListener('click', function (e) {
      e.stopPropagation(); mpop.hidden = !mpop.hidden; mpill.setAttribute('aria-expanded', String(!mpop.hidden));
      if (!mpop.hidden) { var r = mpill.getBoundingClientRect(); mpop.style.top = (r.bottom + 6) + 'px';
        /* a left-to-right language: the pill is on the left, so the menu opens from its left edge (and stays on screen) */
        if (document.documentElement.dir === 'ltr') { mpop.style.right = 'auto'; mpop.style.left = Math.max(8, Math.min(r.left, window.innerWidth - (mpop.offsetWidth || 240) - 8)) + 'px'; }
        else mpop.style.right = Math.max(8, window.innerWidth - r.right) + 'px'; }
    });
    mpop.addEventListener('click', function (e) { var b = e.target.closest('[data-go]'); if (!b) return; close(); if (b.dataset.go === 'home') show(); else go(b.dataset.go); });
    document.addEventListener('click', function (e) { if (mpop && !mpop.hidden && !mpop.contains(e.target) && e.target !== mpill) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && mpop && !mpop.hidden) close(); });
    lit();
  }
  setTimeout(pill, 300);
  function lit() {
    Array.prototype.forEach.call(bar.querySelectorAll('[data-go]'), function (b) { b.classList.toggle('on', b.dataset.go === mode); });
    if (mpill) {
      var m = MODES.filter(function (x) { return x[0] === mode; })[0] || MODES[0];
      mpill.innerHTML = '<i>' + ico(m[0]) + '</i><span>' + m[2] + '</span><b>▾</b>';
      Array.prototype.forEach.call(mpop.querySelectorAll('[data-go]'), function (b) { b.classList.toggle('on', b.dataset.go === mode); });
    }
  }
  document.addEventListener('keydown', function (e) {
    if (document.body.classList.contains('gated') || (document.getElementById('intro') && !document.getElementById('intro').hidden && document.body.classList.contains('intro-on'))) return;
    var tag = (e.target && e.target.tagName) || '';
    if (/INPUT|TEXTAREA|SELECT/.test(tag) || e.target.isContentEditable) return;
    if (e.key === 'Home' && !(FS.booth && FS.booth.isOn())) { e.preventDefault(); show(); return; }
    if (!el.hidden && /^[1-8]$/.test(e.key) && !document.querySelector('dialog[open]') && open8()[+e.key - 1]) { e.preventDefault(); go(open8()[+e.key - 1]); }
    else if (!el.hidden && e.key === 'Escape' && mode) { hide(); }
  });
  if (FS.parts) FS.parts.watch(function () { if (!el.hidden) sub(); });
  FS.home = { choose: choose, show: show, hide: hide, go: go, mode: function () { return mode; } };
  if (mode === 'strips') mode = 'magnets';   /* since v311 a tab of its own */
  if (mode && mode !== 'booth') setMode(mode); else if (mode === 'booth') setMode('magnets');
  home1();
  /* the studio opens on the home screen */
  show();

  /* ---------- 📱 the guests' app QR ---------- */
  function qr() {
    var L = FS.liveLinks ? FS.liveLinks() : {};
    var body = FS.win('qr', '📱 QR לאפליקציה של האורחים', '<div class="hm-qr"><div class="hm-qr-c" id="hm-qr-c"><p class="hint">מכין את הקוד…</p></div>' +
      '<div class="hm-qr-side"><p id="hm-qr-what" class="hint"></p><div class="hm-qr-btns">' +
      '<button class="btn primary" id="hm-qr-full">🖥️ על כל המסך (לסריקה)</button><button class="btn" id="hm-qr-print">🖨️ שלט להדפסה</button><button class="btn" id="hm-qr-copy">🔗 העתקת הקישור</button><button class="btn" id="hm-qr-live">🎉 לאירוע החי (הגדרות)</button>' +
      '</div><p class="hint">האורחים סורקים, מתקינים את "התמונות שלי" ומעלים תמונות וברכות לאירוע.</p></div></div>');
    var url = '';
    function draw(u, what) {
      url = u; var box = body.querySelector('#hm-qr-c');
      if (!u) { box.innerHTML = '<p class="hint">עוד אין אירוע חי. פותחים אירוע בלשונית 🎉 אירוע חי, ומשם הקוד מוכן.</p>'; body.querySelector('#hm-qr-what').textContent = ''; return; }
      var mine = u; Promise.resolve(FS.qrCanvas ? FS.qrCanvas(u, 520) : null).then(function (c) { if (!c || url !== mine) return; box.innerHTML = ''; c.className = 'hm-qr-img'; box.appendChild(c); }, function () { box.innerHTML = '<p class="hint">הקוד לא נטען (אין אינטרנט?). אפשר להעתיק את הקישור.</p>'; });
      body.querySelector('#hm-qr-what').innerHTML = esc(what);
    }
    var first = L.main || L.guest;
    draw(first, L.main ? '🔁 הקוד הראשי של הסטודיו' + (L.event ? ' · מוביל עכשיו אל "' + L.event + '"' : '') : L.guest ? '🎉 האורחים של "' + L.event + '"' : '');
    if (!L.main && FS.liveMainGet) FS.liveMainGet().then(function (u) { if (u) draw(u, '🔁 הקוד הראשי של הסטודיו'); });
    body.querySelector('#hm-qr-copy').addEventListener('click', function () { if (!url) return; (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { FS.toast('🔗 הקישור הועתק'); }, function () { window.prompt('העתקה:', url); }); });
    body.querySelector('#hm-qr-full').addEventListener('click', function () { if (url) full(url); });
    body.querySelector('#hm-qr-print').addEventListener('click', function () { if (url) sign(url); });
    body.querySelector('#hm-qr-live').addEventListener('click', function () { FS.tabs.go('work'); if (FS.mate.isOn()) FS.mate.close(); var t = document.querySelector('[data-tab="live"]'); if (t) t.click(); });
  }
  function full(u) {
    var o = document.createElement('div'); o.className = 'hm-qrfull'; o.setAttribute('dir', 'rtl');
    var name = (FS.business && FS.business.name) || ''; o.innerHTML = '<h2>📸 סורקים ומקבלים את התמונות</h2><div class="hm-qrbig"></div><p>' + esc(name) + '</p><small>לחיצה בכל מקום סוגרת</small>';
    FS.qrCanvas(u, 900).then(function (c) { o.querySelector('.hm-qrbig').appendChild(c); }); o.addEventListener('click', function () { o.remove(); });
    document.body.appendChild(o);
  }
  function sign(u) {
    var w = window.open('', '_blank'); if (!w) return FS.toast('הדפדפן חסם חלון. מאשרים חלונות קופצים ומנסים שוב.');
    FS.qrCanvas(u, 800).then(function (c) {
      var src = c.toDataURL('image/png');
      w.document.write('<!doctype html><html dir="rtl"><head><meta charset="utf-8"><title>QR לאורחים</title><style>@page{size:A5;margin:12mm}body{font-family:Assistant,Arial,sans-serif;text-align:center;color:#222}h1{font-size:30px;margin:6mm 0}img{width:105mm;height:105mm}p{font-size:18px}</style></head><body><h1>📸 סורקים ומקבלים את התמונות</h1><img src="' + src + '"><p>מתקינים את "התמונות שלי", מעלים תמונות ומשאירים ברכה</p></body></html>');
      w.document.close(); setTimeout(function () { w.focus(); w.print(); }, 400);
    }, function () { w.close(); FS.toast('הקוד לא נטען. בודקים חיבור לאינטרנט.'); });
  }

  /* ---------- ⚙️ settings in one place ---------- */
  function settings() {
    var items = [
      ['show', '☑️', 'מה מופיע בתוכנה', 'בוחרים אילו מצבים ולשוניות יופיעו'],
      ['printer', '🖨️', 'מדפסת ודרייבר', 'בחירת המדפסת, הנייר בדרייבר'],
      ['quick', '⚡', 'הדפסה מיידית', 'נייר, גודל מגנט ופריסה להדפסה בלחיצה'],
      ['doctor', '🩺', 'בדיקת מדפסת', 'למה לא מדפיס, דף ריק, גודל לא נכון'],
      ['size', '📐', 'גודל דף ומגנט', 'גודל התמונות החדשות וההתאמה'],
      ['summary', '📊', 'סיכומי הדפסות', 'כמה הודפס, באיזה אירוע'],
      ['biz', '🏷️', 'פרטי העסק', 'שם, טלפון ולוגו על המגנטים'],
      ['ai', '🤖', 'מנוע AI ועבודה בלי אינטרנט', 'מנוע מקומי, המחשב בעמדה'],
      ['studio', '🎨', 'הסטודיו המלא', 'כל הכלים, כמו קודם']
    ];
    var body = FS.dialog('⚙️ הגדרות', '<div class="i18n-row" id="hm-lang"><b>🌐 שפה · Language</b></div><div class="hm-set">' + items.map(function (t) { return '<button type="button" class="hm-st" data-st="' + t[0] + '"><span>' + t[1] + '</span><b>' + t[2] + '</b><small>' + t[3] + '</small></button>'; }).join('') + '</div>');
    var lr = body.querySelector('#hm-lang'); if (lr && FS.i18n && FS.i18n.picker) lr.appendChild(FS.i18n.picker());
    body.addEventListener('click', function (e) {
      var b = e.target.closest('[data-st]'); if (!b) return; var k = b.dataset.st; FS.closeDialog();
      var bar = function (name) { FS.mate.show('main'); var t = document.querySelector('#mt .mt-sub [data-bar="' + name + '"]'); if (t) t.click(); };
      if (k === 'show') choose();
      else if (k === 'printer') { if (FS.printerSetup) FS.printerSetup(); else FS.mate.print(); }
      else if (k === 'quick') FS.mate.qpSetup();
      else if (k === 'doctor') { if (FS.printDoctor && FS.printDoctor.show) FS.printDoctor.show(); else FS.toast('הבדיקה זמינה בתוכנה במחשב'); }
      else if (k === 'size') { setMode('magnets'); bar('size'); }
      else if (k === 'summary') { if (FS.printSummary) FS.printSummary(); }
      else if (k === 'biz') { setMode('magnets'); bar('biz'); }
      else if (k === 'ai') { setMode('ai'); FS.mate.show('ai'); }
      else if (k === 'studio') { if (FS.mate.isOn()) FS.mate.close(); }
    });
  }
})();
