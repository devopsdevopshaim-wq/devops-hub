/* 🎬 The event owners' screen (wall.html?host=1[&e=…&v=…]): the photos of the couple / the bar or bat mitzvah child run large
   as a slideshow, and every photo a guest sends through the QR comes into a strip at the bottom of the screen and travels
   along it (to the right by default) all evening long. A new guest photo goes ahead of the line and enters next, marked "חדש".
   The owners' photos are kept on this computer only (IndexedDB 'fs-host-wall'); they come from a file / folder picked here,
   or from the studio ("🎬 מסך בעלי השמחה" sends the marked photos with postMessage). The guests' photos come from the live
   event's feed (the viewing key in the link). Without the internet it keeps going with what it already has. */
(function () {
  'use strict';
  if (!/[?&]host=1/.test(location.search)) return;
  var L = window.FL, esc = L.esc, EV = L.e || '_', hasFeed = !!(L.e && L.v);
  var KS = 'fs-hostwall', KT = 'fs-hostwall-title-' + EV;
  var cfg = Object.assign({ sec: 7, order: 'seq', strip: 26, speed: 'mid', dir: 'right', names: true, studio: false, qr: true, title: true, layout: 'strip', popOld: true,
    popSize: 45, popEvery: 4, popStay: 8, popMax: 3, popWhere: 'sides', popBeat: true, popGlow: true, popVary: true,
    mainZoom: 100, mainX: 0, mainY: 0, mainFit: 'contain', mainBg: 'blur', mainFrame: 'none', mainFx: 'mix', mainKb: true, orient: 'auto' }, read(KS));
  var title = read(KT).t || '';
  var LAYOUTS = ['strip', 'sides', 'pop'], PREVIEW = /[?&]preview=1/.test(location.search);
  if (PREVIEW) document.documentElement.classList.add('hw-preview');
  var SPEED = { slow: 0.16, mid: 0.28, fast: 0.42 };   /* strip heights per second */
  function read(k) { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; } }
  function keep() { try { localStorage.setItem(KS, JSON.stringify(cfg)); localStorage.setItem(KT, JSON.stringify({ t: title })); } catch (e) { /* private mode */ } }
  function $(s, r) { return (r || document).querySelector(s); }

  /* ---------- storage of the owners' photos (this computer only) ---------- */
  var dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise(function (ok, no) {
      try { var q = indexedDB.open('fs-host-wall', 1); q.onupgradeneeded = function () { q.result.createObjectStore('p', { keyPath: 'id' }); }; q.onsuccess = function () { ok(q.result); }; q.onerror = function () { no(q.error); }; } catch (e) { no(e); }
    });
    return dbp;
  }
  function tx(mode, fn) { return db().then(function (d) { return new Promise(function (ok, no) { var t = d.transaction('p', mode), s = t.objectStore('p'), r = fn(s); t.oncomplete = function () { ok(r && r.result); }; t.onerror = function () { no(t.error); }; }); }); }
  function listPhotos() { return tx('readonly', function (s) { return s.getAll(); }).then(function (a) { return (a || []).filter(function (x) { return x.ev === EV; }).sort(function (a, b) { return a.n - b.n; }); }).catch(function () { return []; }); }
  function putPhoto(o) { return tx('readwrite', function (s) { return s.put(o); }); }
  function delPhoto(id) { return tx('readwrite', function (s) { return s.delete(id); }); }

  /* a photo shrunk to the screen's needs (2560 px, JPEG) */
  function shrink(blob) {
    return new Promise(function (ok, no) {
      var u = URL.createObjectURL(blob), im = new Image();
      im.onload = function () {
        var k = Math.min(1, 2560 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
        c.toBlob(function (b) { b ? ok(b) : no(new Error('encode')); }, 'image/jpeg', 0.9);
      };
      im.onerror = function () { URL.revokeObjectURL(u); no(new Error('decode')); };
      im.src = u;
    });
  }
  var adding = Promise.resolve();
  function addBlobs(items) {   /* items: [{blob, name}] */
    adding = adding.then(function () {
      return listPhotos().then(function (have) {
        var names = {}, n = have.reduce(function (m, x) { names[x.name] = 1; return Math.max(m, x.n); }, 0), done = 0, bad = 0;
        var list = items.filter(function (it) { return it.blob && /^image\//.test(it.blob.type || 'image/') && !names[it.name]; });
        if (!list.length) return 0;
        toast('⏳ מוסיפים ' + list.length + ' תמונות…', 60000);
        return list.reduce(function (p, it) {
          return p.then(function () { return shrink(it.blob); }).then(function (b) {
            names[it.name] = 1; done++;
            return putPhoto({ id: EV + ':' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), ev: EV, n: ++n, name: it.name, blob: b, at: Date.now() });
          }).catch(function () { bad++; });
        }, Promise.resolve()).then(function () { toast('✔ נוספו ' + done + ' תמונות' + (bad ? ' · ' + bad + ' לא נפתחו' : ''), 3500); return done; });
      });
    }).then(function (d) { return loadMain().then(function () { if (setDlg.open) drawSet(); return d; }); });
    return adding;
  }

  /* ---------- the screen ---------- */
  document.body.classList.add('host');
  var root = document.createElement('div'); root.className = 'hw'; root.id = 'hw';
  root.innerHTML = '<div class="hw-main" id="hw-main"></div>' +
    '<header class="hw-title" id="hw-title"><p class="hw-biz" id="hw-biz"></p><h1 id="hw-t"></h1></header>' +
    '<section class="hw-strip" id="hw-strip" aria-label="התמונות שהאורחים שולחים"><div class="hw-track" id="hw-track"></div>' +
      '<aside class="hw-qr" id="hw-qr" hidden><canvas id="hw-qrc" aria-hidden="true"></canvas><p><b>צלמו ושלחו</b><br>ותופיעו כאן 📸</p></aside>' +
      '<p class="hw-empty" id="hw-sempty"></p><span class="hw-cnt" id="hw-cnt"></span></section>' +
    '<div class="hw-ctl" id="hw-ctl"><button type="button" id="hw-set-b" title="הגדרות (S)">⚙️ הגדרות</button><button type="button" id="hw-pause" title="עצירה / המשך (רווח)">❚❚</button><button type="button" id="hw-full" title="מסך מלא (F)">⛶</button></div>';
  document.body.appendChild(root);
  var main = $('#hw-main'), track = $('#hw-track'), strip = $('#hw-strip');
  var setDlg = document.createElement('dialog'); setDlg.className = 'hw-set'; setDlg.id = 'hw-set'; document.body.appendChild(setDlg);
  var toastEl = document.getElementById('toast');
  function toast(t, ms) { if (L.toast) L.toast(t, ms); else if (toastEl) toastEl.textContent = t; }
  function applyCfg() {
    var lay = LAYOUTS.indexOf(cfg.layout) >= 0 ? cfg.layout : 'strip', noStrip = cfg.strip === 0 || lay !== 'strip';
    root.style.setProperty('--strip', noStrip ? '0px' : 'calc(' + Math.max(14, Math.min(40, cfg.strip)) + ' * var(--vh, 1vh))');
    /* the screen's direction: turned by the app (the TV's picture stays landscape), or as the device reports it */
    var o = cfg.orient || 'auto';
    if (PREVIEW && (o === 'portR' || o === 'portL')) o = 'auto';   /* the preview in Optimus is already a portrait frame */
    var rot = o === 'portR' || o === 'portL';
    root.classList.toggle('rot', rot); root.classList.toggle('rot-r', o === 'portR'); root.classList.toggle('rot-l', o === 'portL');
    root.classList.toggle('portrait', rot || (o === 'auto' && window.innerHeight > window.innerWidth));
    /* the couple's photos: zoom, position, fit, motion, background, frame */
    root.style.setProperty('--mz', (cfg.mainZoom || 100) / 100);
    root.style.setProperty('--mx', (cfg.mainX || 0) + '%'); root.style.setProperty('--my', (cfg.mainY || 0) + '%');
    root.classList.toggle('fit-cover', cfg.mainFit === 'cover');
    root.classList.toggle('no-kb', cfg.mainKb === false);
    ['dark', 'gold'].forEach(function (b) { root.classList.toggle('bg-' + b, cfg.mainBg === b); });
    ['gold', 'white'].forEach(function (f) { root.classList.toggle('frame-' + f, cfg.mainFrame === f); });
    root.classList.toggle('no-beat', cfg.popBeat === false); root.classList.toggle('no-glow', cfg.popGlow === false);
    Array.prototype.forEach.call(main.querySelectorAll('.hw-img'), fitImg);
    root.classList.toggle('no-strip', noStrip);
    LAYOUTS.forEach(function (x) { root.classList.toggle('lay-' + x, x === lay); });
    if (lay !== curLay) { curLay = lay; layoutStart(); }
    var q2 = $('#hw-qr2'); if (q2) q2.hidden = !cfg.qr || !qrReady || lay === 'strip';
    root.classList.toggle('dir-left', cfg.dir === 'left');
    root.classList.toggle('no-names', !cfg.names);
    $('#hw-title').hidden = !cfg.title || !($('#hw-t').textContent);
    root.classList.toggle('has-title', !$('#hw-title').hidden);
    $('#hw-qr').hidden = !cfg.qr || !qrReady;
  }

  /* ---------- the owners' slideshow ---------- */
  var slides = [], si = -1, sTimer = 0, cur = null, paused = false, urls = [], remote = [];   /* remote: the owners' photos the studio put on the server */
  /* a frame has to hug the photo itself, not the screen-wide box around it: with a frame (and 'contain'), the photo's box is
     sized to the photo as it shows */
  function fitImg(im) {
    if (!im || !im.naturalWidth) return;
    var framed = cfg.mainFrame && cfg.mainFrame !== 'none' && cfg.mainFit !== 'cover' && !im.classList.contains('cutfig');
    im.classList.toggle('framed', !!framed);
    if (!framed) { im.style.width = im.style.height = im.style.left = im.style.top = ''; return; }
    var box = im.parentNode, W = box.clientWidth, H = box.clientHeight, pad = 0.06, k = Math.min(W * (1 - pad * 2) / im.naturalWidth, H * (1 - pad * 2) / im.naturalHeight);
    var w = Math.round(im.naturalWidth * k), h = Math.round(im.naturalHeight * k);
    im.style.width = w + 'px'; im.style.height = h + 'px'; im.style.left = Math.round((W - w) / 2) + 'px'; im.style.top = Math.round((H - h) / 2) + 'px';
  }
  var FX = ['fx-fade', 'fx-zoom', 'fx-slide', 'fx-rise'];   /* no blur: a filter on a big moving layer goes blank on weak graphics */
  function loadMain() {
    return listPhotos().then(function (a) {
      urls.forEach(function (u) { URL.revokeObjectURL(u); });
      urls = []; slides = (cfg.local === false ? [] : a).map(function (x) { var u = URL.createObjectURL(x.blob); urls.push(u); return { id: x.id, src: u }; });
      return L.base.then(function (b) { remote.forEach(function (id) { slides.push({ id: 'o:' + id, src: b + '/frame-live-img?e=' + L.e + '&p=' + id + '&v=' + L.v + '&o=1' }); }); });
    }).then(function () {
      if (cfg.order === 'mix') for (var i = slides.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = slides[i]; slides[i] = slides[j]; slides[j] = t; }
      si = -1; restart(); precut();
    });
  }
  function restart() {
    clearInterval(sTimer); sTimer = 0;
    if (!slides.length) return emptyMain();
    nextSlide(1); if (!paused) sTimer = setInterval(function () { nextSlide(1); }, Math.max(3, cfg.sec) * 1000);
  }
  function emptyMain() {
    main.innerHTML = '<div class="hw-none"><p class="hw-none-t">🎬 כאן ירוצו התמונות של בעלי השמחה</p><p>החתן והכלה, בר או בת המצווה: מוסיפים את התמונות שלהם, והן ירוצו כאן בגדול כל האירוע.</p>' +
      '<div class="hw-none-b"><button type="button" class="hw-btn gold" data-add="files">➕ הוספת תמונות</button><button type="button" class="hw-btn" data-add="dir">📁 תיקייה שלמה</button></div>' +
      '<p class="hw-none-s">או מאופטימוס: מסמנים את התמונות ← ״🎉 אירוע חי״ ← ״📺 שליטה במסך״ ← ״⬆️ שליחת המסומנות למסך״. כך הן מגיעות לכל מסך שמחובר לאירוע.</p></div>';
    cur = null;
  }
  /* a tiny copy of a photo (32 px wide): stretched over the screen it is a soft blur with no filter at all */
  var tiny = {};
  function tinyOf(src) {
    if (tiny[src]) return tiny[src];
    tiny[src] = new Promise(function (ok) {
      var im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = function () {
        try { var w = 32, h = Math.max(8, Math.round(32 * im.naturalHeight / im.naturalWidth)), c = document.createElement('canvas'); c.width = w; c.height = h;
          var x = c.getContext('2d'); x.drawImage(im, 0, 0, w, h); ok(c.toDataURL('image/jpeg', 0.8)); } catch (e) { ok(src); }
      };
      im.onerror = function () { ok(''); }; im.src = src;
    });
    return tiny[src];
  }
  /* the couple cut out of their own background (cutout.js, large), one photo after another, ahead of time */
  var cuts = {}, cutting = false, bgUrls = [], bgI = 0, LIVE = ['aurora', 'bokeh', 'royal', 'stars', 'blush'], liveI = 0;
  function precut() {
    if (cutting || !cfg.mainCut || !window.FLCut) return;
    var s0 = slides.filter(function (x) { return !(x.id in cuts); })[0]; if (!s0) return;
    cutting = true;
    window.FLCut.cut(s0.src, 1400).then(function (u) { cuts[s0.id] = u || ''; }, function () { cuts[s0.id] = ''; })
      .then(function () { cutting = false; setTimeout(precut, 300); });
  }
  function nextSlide(step) {
    if (!slides.length) return;
    si = (si + step + slides.length) % slides.length;
    var s = slides[si], fx = cfg.mainFx && cfg.mainFx !== 'mix' ? 'fx-' + cfg.mainFx : FX[Math.floor(Math.random() * FX.length)], el = document.createElement('div');
    el.className = 'hw-slide ' + fx;
    /* behind the couple: the photo itself blurred (a tiny copy stretched: no CSS blur, which draws black on weak TVs), an AI
       background (they change with every photo), a built-in moving one, dark or gold. With 'mainCut' the couple is cut out of
       their own background and stands on it. */
    var mode = cfg.mainBg || 'blur'; if (mode === 'ai' && !bgUrls.length) mode = 'live';
    var cut = cfg.mainCut && mode !== 'blur' && cuts[s.id], bg;
    if (mode === 'ai') bg = '<div class="hw-bg hw-aibg"><div class="hw-aiimg kb' + (Math.random() < 0.5 ? ' kb2' : '') + '" style="background-image:url(\'' + bgUrls[(bgI++) % bgUrls.length] + '\')"></div></div>';
    else if (mode === 'live') bg = '<div class="hw-bg hw-live live-' + LIVE[(liveI++) % LIVE.length] + '"><i></i><i></i><i></i></div>';
    else bg = '<div class="hw-bg"></div>';
    el.innerHTML = bg + '<div class="hw-pic' + (cut ? ' cut' : '') + '"><img class="hw-img kb' + (Math.random() < 0.5 ? ' kb2' : '') + (cut ? ' cutfig' : '') + '" src="' + (cut || s.src) + '" alt=""></div>';
    if (mode === 'blur') tinyOf(s.src).then(function (u) { var b = el.querySelector('.hw-bg'); if (b && u) b.style.backgroundImage = 'url(' + u + ')'; });
    var pim = el.querySelector('.hw-img'); pim.style.animationDuration = (Math.max(3, cfg.sec) + 2) + 's';
    if (pim.complete) setTimeout(function () { fitImg(pim); }, 0); else pim.onload = function () { fitImg(pim); };
    var none = main.querySelector('.hw-none'); if (none) none.remove();
    main.appendChild(el);
    requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add('in'); }); });
    var old = cur; cur = el;
    if (old) { old.classList.add('out'); setTimeout(function () { old.remove(); }, 1600); }
    Array.prototype.slice.call(main.querySelectorAll('.hw-slide'), 0, -2).forEach(function (x) { x.remove(); });
    if (slides.length > 1) { var nx = new Image(); nx.src = slides[(si + 1) % slides.length].src; }
  }

  /* ---------- the guests' strip ---------- */
  var items = {}, vis = [], loopQ = [], newQ = [], last = 0, since = 0, total = 0, qrReady = false, curLay = '';
  function H() { return track.clientHeight || 200; }
  function W() { return track.clientWidth || 1000; }
  function gap() { return Math.round(H() * 0.12); }
  function want(p) { return p.src === 'guest' || (cfg.studio && p.src === 'studio'); }
  function addGuest(p, isNew) {
    if (items[p.id] || !want(p)) return;
    var it = items[p.id] = { p: p, w: 0, x: 0, el: null, ok: false, isNew: isNew };
    L.img(p.id).then(function (src) {
      var im = new Image(); im.decoding = 'async';
      im.onload = function () {
        it.src = src; it.ar = Math.max(0.5, Math.min(2.2, im.naturalWidth / im.naturalHeight)); it.ok = true;
        total++; count();
        (isNew ? newQ : loopQ).push(it);
        if (isNew) { layoutNew(it); toast((curLay === 'strip' ? '📸 תמונה חדשה בדרך לפס' : '📸 תמונה חדשה על המסך') + (p.name ? ' · ' + p.name : ''), 3000); }
      };
      im.onerror = function () { delete items[p.id]; };   /* hidden by the studio, or gone */
      im.src = src;
    });
  }
  function count() {
    $('#hw-cnt').textContent = total ? '📸 ' + total + ' תמונות מהאורחים' : '';
    var e = $('#hw-sempty');
    e.textContent = total ? '' : hasFeed ? '📸 התמונות שהאורחים שולחים בקוד ה־QR יופיעו כאן' : 'פותחים את המסך מהסטודיו (🎉 אירוע חי ← 🎬 מסך בעלי השמחה) כדי לראות כאן את תמונות האורחים';
  }
  function makeEl(it) {
    var h = H() - Math.round(H() * 0.14), el = document.createElement('figure');
    it.w = Math.round(h * it.ar);
    el.className = 'hw-it' + (it.isNew ? ' new' : '');
    el.style.width = it.w + 'px';
    el.innerHTML = '<img src="' + it.src + '" alt="">' + (it.p.name ? '<figcaption>' + esc(it.p.name) + '</figcaption>' : '') + (it.isNew ? '<span class="hw-newb">✨ חדש</span>' : '');
    if (it.isNew) setTimeout(function () { el.classList.remove('new'); var b = el.querySelector('.hw-newb'); if (b) b.remove(); it.isNew = false; }, 30000);
    track.appendChild(el); it.el = el;
  }
  function place(it) { var x = cfg.dir === 'left' ? W() - it.x - it.w : it.x; it.el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,0,0)'; }
  function frame(t) {
    var dt = last ? Math.min(0.1, (t - last) / 1000) : 0; last = t;
    var v = paused ? 0 : SPEED[cfg.speed] * H(), w = W(), g = gap();
    for (var i = vis.length - 1; i >= 0; i--) {
      var it = vis[i]; it.x += v * dt;
      if (it.x > w + 4) { it.el.remove(); it.el = null; vis.splice(i, 1); loopQ.push(it); }
    }
    var lead = vis.length ? vis.reduce(function (m, x) { return Math.min(m, x.x); }, Infinity) : w + g;
    var guard = 0;
    while (lead >= g && guard++ < 6) {   /* room at the entry: the next photo comes in (new ones first) */
      var nx = newQ.shift() || loopQ.shift(); if (!nx) break;
      makeEl(nx); nx.x = (vis.length ? lead - g : 0) - nx.w; vis.push(nx); lead = nx.x;
      if (nx.isNew) nx.el.classList.add('pop');
    }
    vis.forEach(place);
    requestAnimationFrame(frame);
  }
  function relayout() { vis.forEach(function (it) { var x = it.x; it.el.remove(); makeEl(it); it.x = x; }); }

  /* the event's feed: the title, the QR for the guests, and the photos */
  var firstFeed = true;
  function poll() {
    if (!hasFeed) return Promise.resolve();
    return L.call({ action: 'feed', e: L.e, v: L.v, since: since }).then(function (r) {
      if (!r || !r.ok) { if (firstFeed && r && r.error !== 'offline') toast(L.msg(r), 6000); return; }
      $('#hw-t').dataset.ev = r.title || '';
      if (!title && !remoteTitle && r.title) { $('#hw-t').textContent = r.title; document.title = r.title + ' · מסך בעלי השמחה'; applyCfg(); }
      $('#hw-biz').textContent = r.biz && r.biz.name ? r.biz.name : '';
      if (firstFeed) qr(r.k);
      (r.photos || []).slice().sort(function (a, b) { return a.at - b.at; }).forEach(function (p) { since = Math.max(since, p.at || 0); addGuest(p, !firstFeed); });
      firstFeed = false; count();
    });
  }
  function qr(k) {
    if (!k) return;
    L.qr(L.site('live.html?e=' + L.e + '&k=' + k), 360).then(function (c) { var t = $('#hw-qrc'); t.width = c.width; t.height = c.height; t.getContext('2d').drawImage(c, 0, 0); var t2 = $('#hw-qrc2'); if (t2) { t2.width = c.width; t2.height = c.height; t2.getContext('2d').drawImage(c, 0, 0); } qrReady = true; applyCfg(); }).catch(function () {});
  }

  /* ---------- settings ---------- */
  function drawSet() {
    listPhotos().then(function (a) {
      setDlg.innerHTML = '<form method="dialog" class="hw-sf"><header><h2>⚙️ מסך בעלי השמחה</h2><button class="hw-x" value="x" aria-label="סגירה">✕</button></header>' +
        '<section><h3>🎬 התמונות של בעלי השמחה <small>(' + a.length + ')</small></h3><div class="hw-row"><button type="button" class="hw-btn gold" data-add="files">➕ הוספת תמונות</button><button type="button" class="hw-btn" data-add="dir">📁 תיקייה שלמה</button>' + (a.length ? '<button type="button" class="hw-btn" id="hw-clear">🗑 למחוק את כולן</button>' : '') + '</div>' +
        '<div class="hw-thumbs">' + a.map(function (x) { return '<figure data-id="' + esc(x.id) + '"><img alt="" data-blob="' + esc(x.id) + '"><button type="button" data-del="' + esc(x.id) + '" aria-label="הסרה">✕</button></figure>'; }).join('') + '</div>' +
        '<p class="hw-note">התמונות נשמרות רק במחשב הזה, לא באינטרנט.</p></section>' +
        '<section><h3>🖼️ התצוגה</h3><label>כותרת על המסך<input type="text" id="hw-ft" maxlength="80" placeholder="שם האירוע, למשל: מזל טוב נועה ודניאל" value="' + esc(title) + '"></label>' +
        '<label class="hw-ck"><input type="checkbox" id="hw-ftt"' + (cfg.title ? ' checked' : '') + '> להציג את הכותרת</label>' +
        '<label>שניות לכל תמונה: <b id="hw-secv">' + cfg.sec + '</b><input type="range" id="hw-sec" min="3" max="20" value="' + cfg.sec + '"></label>' +
        '<label>סדר<select id="hw-ord"><option value="seq"' + (cfg.order === 'seq' ? ' selected' : '') + '>לפי הסדר</option><option value="mix"' + (cfg.order === 'mix' ? ' selected' : '') + '>מעורבב</option></select></label></section>' +
        '<section><h3>📸 הפס של האורחים</h3><label>גובה הפס: <b id="hw-stv">' + cfg.strip + '%</b><input type="range" id="hw-st" min="16" max="38" value="' + cfg.strip + '"></label>' +
        '<label>מהירות<select id="hw-sp"><option value="slow"' + (cfg.speed === 'slow' ? ' selected' : '') + '>איטית</option><option value="mid"' + (cfg.speed === 'mid' ? ' selected' : '') + '>רגילה</option><option value="fast"' + (cfg.speed === 'fast' ? ' selected' : '') + '>מהירה</option></select></label>' +
        '<label>כיוון<select id="hw-dir"><option value="right"' + (cfg.dir === 'right' ? ' selected' : '') + '>זזות ימינה ➡️</option><option value="left"' + (cfg.dir === 'left' ? ' selected' : '') + '>⬅️ זזות שמאלה</option></select></label>' +
        '<label class="hw-ck"><input type="checkbox" id="hw-nm"' + (cfg.names ? ' checked' : '') + '> שם השולח מתחת לתמונה</label>' +
        '<label class="hw-ck"><input type="checkbox" id="hw-qrk"' + (cfg.qr ? ' checked' : '') + '> קוד QR בקצה הפס (התמונות יוצאות ממנו)</label>' +
        '<label>איך מוצגות תמונות האורחים<select id="hw-lay"><option value="strip"' + (cfg.layout === 'strip' ? ' selected' : '') + '>פס בתחתית המסך</option><option value="sides"' + (cfg.layout === 'sides' ? ' selected' : '') + '>בשני הצדדים, בעלי השמחה במרכז</option><option value="pop"' + (cfg.layout === 'pop' ? ' selected' : '') + '>קופצות בצדדים, בעלי השמחה על כל המסך</option></select></label>' +
        '<label class="hw-ck"><input type="checkbox" id="hw-po"' + (cfg.popOld !== false ? ' checked' : '') + '> כשאין תמונות חדשות, להקפיץ גם תמונות קודמות</label>' +
        '<label class="hw-ck"><input type="checkbox" id="hw-sd"' + (cfg.studio ? ' checked' : '') + '> גם המגנטים שהודפסו בעמדה</label>' +
        (hasFeed ? '' : '<p class="hw-note">⚠️ המסך נפתח בלי אירוע חי, ולכן אין בו תמונות אורחים. פותחים אותו מהסטודיו: 🎉 אירוע חי ← 🎬 מסך בעלי השמחה.</p>') + '</section>' +
        '<p class="hw-keys">מקשים: רווח עצירה · ← → תמונה הבאה/הקודמת · F מסך מלא · S הגדרות</p></form>';
      a.forEach(function (x) { var im = setDlg.querySelector('img[data-blob="' + CSS.escape(x.id) + '"]'); if (im) { var u = URL.createObjectURL(x.blob); im.onload = function () { URL.revokeObjectURL(u); }; im.src = u; } });
      var on = function (id, ev, fn) { var el = setDlg.querySelector(id); if (el) el.addEventListener(ev, fn); };
      on('#hw-ft', 'input', function () { title = this.value.trim(); $('#hw-t').textContent = title || $('#hw-t').dataset.ev || ''; keep(); applyCfg(); });
      on('#hw-ftt', 'change', function () { cfg.title = this.checked; keep(); applyCfg(); });
      on('#hw-sec', 'input', function () { cfg.sec = +this.value; setDlg.querySelector('#hw-secv').textContent = cfg.sec; keep(); });
      on('#hw-sec', 'change', restart);
      on('#hw-ord', 'change', function () { cfg.order = this.value; keep(); loadMain(); });
      on('#hw-st', 'input', function () { cfg.strip = +this.value; setDlg.querySelector('#hw-stv').textContent = cfg.strip + '%'; keep(); applyCfg(); relayout(); });
      on('#hw-sp', 'change', function () { cfg.speed = this.value; keep(); });
      on('#hw-dir', 'change', function () { cfg.dir = this.value; keep(); applyCfg(); });
      on('#hw-nm', 'change', function () { cfg.names = this.checked; keep(); applyCfg(); });
      on('#hw-qrk', 'change', function () { cfg.qr = this.checked; keep(); applyCfg(); });
      on('#hw-lay', 'change', function () { cfg.layout = this.value; keep(); applyCfg(); });
      on('#hw-po', 'change', function () { cfg.popOld = this.checked; keep(); });
      on('#hw-sd', 'change', function () { cfg.studio = this.checked; keep(); since = 0; firstFeed = true; poll(); });
      on('#hw-clear', 'click', function () { if (!confirm('למחוק את כל התמונות של בעלי השמחה מהמסך?')) return; Promise.all(a.map(function (x) { return delPhoto(x.id); })).then(loadMain).then(drawSet); });
      Array.prototype.forEach.call(setDlg.querySelectorAll('[data-del]'), function (b) { b.addEventListener('click', function () { delPhoto(b.dataset.del).then(loadMain).then(drawSet); }); });
    });
  }
  function openSet() { drawSet(); if (!setDlg.open) setDlg.showModal(); }

  /* picking files / a folder */
  var pick = document.createElement('input'); pick.type = 'file'; pick.accept = 'image/*'; pick.multiple = true; pick.hidden = true; document.body.appendChild(pick);
  pick.addEventListener('change', function () {
    var fs = Array.prototype.filter.call(pick.files || [], function (f) { return /^image\//.test(f.type) || /\.(jpe?g|png|webp)$/i.test(f.name); })
      .sort(function (a, b) { return (a.webkitRelativePath || a.name).localeCompare(b.webkitRelativePath || b.name, 'he', { numeric: true }); });
    if (fs.length) addBlobs(fs.map(function (f) { return { blob: f, name: (f.webkitRelativePath || f.name) + ':' + f.size }; })); else toast('לא נמצאו תמונות');
    pick.value = '';
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-add]'); if (!b) return;
    if (b.dataset.add === 'dir') pick.setAttribute('webkitdirectory', ''); else pick.removeAttribute('webkitdirectory');
    pick.click();
  });
  /* drop photos anywhere on the screen */
  document.addEventListener('dragover', function (e) { e.preventDefault(); });
  document.addEventListener('drop', function (e) {
    e.preventDefault(); var fs = Array.prototype.filter.call(e.dataTransfer.files || [], function (f) { return /^image\//.test(f.type); });
    if (fs.length) addBlobs(fs.map(function (f) { return { blob: f, name: f.name + ':' + f.size }; }));
  });
  /* the studio sends the marked photos (it opened this window) */
  var gotBatch = {};
  window.addEventListener('message', function (e) {
    if (!window.opener || e.source !== window.opener) return;
    var d = e.data || {}; if (!d.hostPhotos || gotBatch[d.batch]) return;
    gotBatch[d.batch] = 1;
    if (d.title && !title) { title = String(d.title).slice(0, 80); $('#hw-t').textContent = title; keep(); applyCfg(); }
    addBlobs((d.hostPhotos || []).filter(function (x) { return x && x.blob instanceof Blob; }).map(function (x) { return { blob: x.blob, name: String(x.name || '') }; }));
    try { e.source.postMessage({ hostGot: d.batch }, '*'); } catch (er) { /* closed */ }
  });
  if (window.opener) try { window.opener.postMessage({ hostReady: 1 }, '*'); } catch (e) { /* closed */ }

  /* ---------- controls ---------- */
  function setPaused(v) {
    paused = v; $('#hw-pause').textContent = paused ? '▶' : '❚❚';
    root.classList.toggle('paused', paused);
    clearInterval(sTimer); sTimer = 0; if (!paused && slides.length) sTimer = setInterval(function () { nextSlide(1); }, Math.max(3, cfg.sec) * 1000);
  }
  function full() { var d = document.documentElement; if (document.fullscreenElement) document.exitFullscreen(); else if (d.requestFullscreen) d.requestFullscreen().catch(function () {}); }
  $('#hw-set-b').addEventListener('click', openSet);
  $('#hw-pause').addEventListener('click', function () { setPaused(!paused); });
  $('#hw-full').addEventListener('click', full);
  document.addEventListener('keydown', function (e) {
    if (setDlg.open || /INPUT|SELECT|TEXTAREA/.test((e.target || {}).tagName || '')) return;
    var k = e.key;
    if (k === ' ' || k === 'Enter') { e.preventDefault(); setPaused(!paused); }   /* Enter = the TV remote's OK */
    else if (k === 'ArrowLeft' || k === 'ArrowRight') { if (slides.length) { nextSlide(k === 'ArrowLeft' ? 1 : -1); setPaused(paused); } }
    else if (/^[fFכ]$/.test(k)) full();
    else if (/^[sSד]$/.test(k)) openSet();
  });
  var idle; function wake() { document.body.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(function () { document.body.classList.add('idle'); }, 3500); }
  document.addEventListener('mousemove', wake); document.addEventListener('touchstart', wake, { passive: true }); wake();
  /* the screen does not go to sleep during the event */
  var lock = null; function wakeLock() { if (navigator.wakeLock && document.visibilityState === 'visible') navigator.wakeLock.request('screen').then(function (l) { lock = l; }).catch(function () {}); }
  document.addEventListener('visibilitychange', wakeLock); wakeLock();
  var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { applyCfg(); relayout(); }, 200); });

  /* ---------- 🖼️ how the guests' photos show: the strip at the bottom (default), on both sides with the owners in the
     middle ('sides': four cards that change one at a time, new photos first), or popping up at the sides over the owners'
     photos on the whole screen ('pop': each new photo pops in, and when it is quiet an earlier one, if popOld) ---------- */
  var sides = document.createElement('div'); sides.className = 'hw-sides'; sides.setAttribute('aria-hidden', 'true');
  sides.innerHTML = '<div class="hw-col l"><div class="hw-slot"></div><div class="hw-slot"></div><div class="hw-qr2" id="hw-qr2" hidden><canvas id="hw-qrc2"></canvas><p><b>צלמו ושלחו</b> ותופיעו כאן 📸</p></div></div>' +
    '<div class="hw-col r"><div class="hw-slot"></div><div class="hw-slot"></div><p class="hw-sidecnt" id="hw-sidecnt"></p></div>';
  root.appendChild(sides);
  var pops = document.createElement('div'); pops.className = 'hw-pops'; pops.setAttribute('aria-hidden', 'true'); root.appendChild(pops);
  var slots = Array.prototype.slice.call(sides.querySelectorAll('.hw-slot')), ORDER = [0, 3, 1, 2];
  var sideNew = [], popQ = [], layT = 0, turn = 0, cyc = 0, lastPop = 0, popSide = 0;
  function pool() { return Object.keys(items).map(function (k) { return items[k]; }).filter(function (it) { return it.ok; }); }
  function card(it, isNew) {
    var f = document.createElement('figure'); f.className = 'hw-card' + (isNew ? ' new' : '');
    f.innerHTML = '<img src="' + it.src + '" alt="">' + (it.p.name ? '<figcaption>' + esc(it.p.name) + '</figcaption>' : '') + (isNew ? '<span class="hw-newb">✨ חדש</span>' : '');
    return f;
  }
  function layoutNew(it) { if (curLay === 'sides') sideNew.push(it); else if (curLay === 'pop') popQ.push(it); }
  function shown() { return slots.map(function (s) { var c = s.querySelector('.hw-card:not(.out)'); return c && c.dataset.id; }); }
  function nextOld() {
    var all = pool(); if (!all.length) return null;
    var on = shown();
    for (var i = 0; i < all.length; i++) { var it = all[(cyc++) % all.length]; if (on.indexOf(it.p.id) < 0) return it; }
    return all[(cyc++) % all.length];
  }
  function sideStep() {
    if (paused) return;
    var it = sideNew.shift(), isNew = !!it; it = it || nextOld();
    var slot = slots[ORDER[turn++ % 4]];
    if (!it) { if (!slot.firstChild) slot.innerHTML = '<p class="hw-slotempty">📸</p>'; return; }
    var c = card(it, isNew); c.dataset.id = it.p.id; slot.appendChild(c);
    requestAnimationFrame(function () { requestAnimationFrame(function () { c.classList.add('in'); }); });
    Array.prototype.forEach.call(slot.children, function (x) { if (x !== c) { x.classList.add('out'); setTimeout(function () { x.remove(); }, 1100); } });
    if (isNew) setTimeout(function () { c.classList.remove('new'); var b = c.querySelector('.hw-newb'); if (b) b.remove(); }, 20000);
  }
  /* 'pop': the people of each guest photo, cut out (cutout.js: no frame, no background), pulse in at a random spot at the
     sides over the couple's photos, beat gently for a few seconds and fade. A photo with nobody in it comes with soft
     edges instead. The cut is made once per photo, ahead of time when possible. */
  var popBusy = false;
  function figOf(it) {
    if (it.fig) return Promise.resolve(it.fig);
    var C = window.FLCut;
    if (!C) return Promise.resolve(it.src);
    return C.cut(it.src).then(function (u) { return u || C.soft(it.src).then(function (s) { it.soft = true; return s; }); })
      .then(function (u) { it.fig = u || it.src; return it.fig; }, function () { it.fig = it.src; return it.fig; });
  }
  /* where a figure pops: its height (the chosen size, ±25% when 'popVary'), its distance from the side and its top, all in
     screen percents; 'sides' keeps the middle (the couple) clear, 'corners' the four corners, 'all' anywhere. In portrait
     the bands are above and below the middle instead. */
  /* a few candidate spots; the one that covers the figures already on screen the least wins */
  function freeSpot(side) {
    var on = Array.prototype.map.call(pops.querySelectorAll('.hw-fig:not(.out)'), function (f) { return f._spot; }).filter(Boolean), best = null, bestO = Infinity;
    for (var t = 0; t < 8; t++) {
      var c = spot(side), w = c.h * 0.7, o = 0;
      on.forEach(function (q) { if (q.side !== side && (cfg.popWhere || 'sides') === 'sides') return; var qw = q.h * 0.7;
        var dx = Math.max(0, Math.min(c.x + w, q.x + qw) - Math.max(c.x, q.x)), dy = Math.max(0, Math.min(c.y + c.h, q.y + q.h) - Math.max(c.y, q.y)); o += dx * dy; });
      if (o < bestO) { bestO = o; best = c; } if (!o) break;
    }
    best.side = side; return best;
  }
  function spot(side) {
    var size = cfg.popSize || 45, h = size * (cfg.popVary === false ? 1 : 0.75 + Math.random() * 0.5), port = root.classList.contains('portrait');
    h = Math.min(h, 88); var where = cfg.popWhere || 'sides', R = Math.random, x, y, room = Math.max(0, 96 - h);
    if (port) h = Math.min(h, 40), room = Math.max(0, 96 - h);
    if (where === 'corners') { x = 1 + R() * 6; y = R() < 0.5 ? 2 + R() * 6 : Math.max(2, 96 - h - R() * 6); }
    else if (where === 'all') { x = 1 + R() * 40; y = 2 + R() * room; }
    else if (port) { x = 2 + R() * 30; y = R() < 0.5 ? 2 + R() * 8 : Math.max(2, 96 - h - R() * 8); }
    else { x = 1.5 + R() * 14; y = 2 + R() * Math.min(room, 44); }
    return { h: h, x: x, y: y };
  }
  function popStep() {
    if (paused || popBusy) return;
    var now = Date.now(), live = pops.querySelectorAll('.hw-fig:not(.out)').length;
    if (live >= (cfg.popMax || 3)) return;
    var every = Math.max(1, cfg.popEvery || 4) * 1000;
    if (now - lastPop < (popQ.length ? Math.min(every, 1500) : every)) return;    /* new photos come sooner */
    var it = popQ.shift(), isNew = !!it;
    if (!it) {
      if (cfg.popOld === false) return;
      var shownIds = Array.prototype.map.call(pops.querySelectorAll('.hw-fig:not(.out)'), function (f) { return f.dataset.id; });
      var all = pool().filter(function (x) { return shownIds.indexOf(x.p.id) < 0; });   /* never the same photo twice at once */
      if (!all.length) return; it = all[Math.floor(Math.random() * all.length)];
    }
    popBusy = true;
    figOf(it).then(function (url) {
      popBusy = false; lastPop = Date.now();
      if (curLay !== 'pop') return;
      var side = (popSide++) % 2 ? 'r' : 'l', f = document.createElement('figure'), P = freeSpot(side);
      f._spot = P; f.dataset.id = it.p.id;
      f.className = 'hw-fig ' + side + (isNew ? ' new' : '') + (it.soft ? ' soft' : '');
      f.style.setProperty('--h', 'calc(' + P.h.toFixed(1) + ' * var(--vh, 1vh))');
      f.style.setProperty('--x', 'calc(' + P.x.toFixed(1) + ' * var(--vw, 1vw))');
      f.style.top = 'calc(' + P.y.toFixed(1) + ' * var(--vh, 1vh))';
      f.innerHTML = '<span class="hw-glow"></span><img src="' + url + '" alt="">' + (cfg.names && it.p.name ? '<figcaption>' + esc(it.p.name) + (isNew ? ' ✨' : '') + '</figcaption>' : '');
      pops.appendChild(f);
      requestAnimationFrame(function () { requestAnimationFrame(function () { f.classList.add('in'); }); });
      var stay = Math.max(3, cfg.popStay || 8) * 1000; if (isNew) stay += 2000;
      setTimeout(function () { f.classList.add('out'); setTimeout(function () { f.remove(); }, 1000); }, stay);
    }, function () { popBusy = false; });
  }
  /* while 'pop' runs, cut the next photos ahead of time, one every few seconds, so a pop never waits */
  setInterval(function () {
    if (curLay !== 'pop' || !window.FLCut) return;
    var next = popQ.filter(function (x) { return !x.fig; })[0] || pool().filter(function (x) { return !x.fig; })[0];
    if (next) figOf(next);
  }, 2500);
  function layoutStart() {
    clearInterval(layT); layT = 0; sideNew = []; popQ = [];
    slots.forEach(function (s) { s.innerHTML = ''; }); pops.innerHTML = '';
    if (curLay === 'sides') { turn = 0; [0, 1, 2, 3].forEach(function (i) { setTimeout(sideStep, 300 + i * 450); }); layT = setInterval(sideStep, 3500); }
    else if (curLay === 'pop') { lastPop = 0; popBusy = false; if (window.FLCut) window.FLCut.warm(); layT = setInterval(popStep, 1000); }
  }
  function sideCount() { var e = $('#hw-sidecnt'); if (e) e.textContent = total ? '📸 ' + total + ' תמונות מהאורחים' : '📸 התמונות של האורחים יופיעו כאן'; }
  setInterval(sideCount, 3000);

  /* ---------- 📺 run from the studio (tv-remote.js) ---------- */
  var say = document.createElement('div'); say.className = 'hw-say'; say.hidden = true; root.appendChild(say);
  var big = document.createElement('div'); big.className = 'hw-big'; big.hidden = true; root.appendChild(big);
  var sayT = 0, bigT = 0, remoteTitle = '', bgKey = '';
  function showSay(text, sec) { clearTimeout(sayT); say.innerHTML = '<p>' + esc(text) + '</p>'; say.hidden = false; requestAnimationFrame(function () { say.classList.add('on'); }); sayT = setTimeout(hideSay, sec * 1000); }
  function hideSay() { clearTimeout(sayT); say.classList.remove('on'); setTimeout(function () { if (!say.classList.contains('on')) say.hidden = true; }, 700); }
  function showBig(p, sec) {
    var it = items[p]; if (!it || !it.src) return;
    clearTimeout(bigT); big.innerHTML = '<div class="hw-bg"></div><img src="' + it.src + '" alt="">' + (it.p.name || it.p.text ? '<p>' + (it.p.text ? '“' + esc(it.p.text) + '” ' : '') + (it.p.name ? '<b>' + esc(it.p.name) + '</b>' : '') + '</p>' : '');
    tinyOf(it.src).then(function (u) { var b = big.querySelector('.hw-bg'); if (b && u) b.style.backgroundImage = 'url(' + u + ')'; });
    big.hidden = false; requestAnimationFrame(function () { big.classList.add('on'); });
    bigT = setTimeout(function () { big.classList.remove('on'); setTimeout(function () { big.hidden = true; }, 800); }, sec * 1000);
  }
  if (window.FLTV) window.FLTV.on(function (r, cmd, only) {
    if (only) return runCmd(cmd);
    var S = r.set || {}, old = JSON.stringify([cfg.sec, cfg.order, cfg.local]), oldStudio = cfg.studio;
    ['sec', 'order', 'strip', 'speed', 'dir', 'names', 'qr', 'studio', 'title', 'local', 'layout', 'popOld', 'popSize', 'popEvery', 'popStay', 'popMax', 'popWhere', 'popBeat', 'popGlow', 'popVary', 'mainZoom', 'mainX', 'mainY', 'mainFit', 'mainBg', 'mainFrame', 'mainFx', 'mainKb', 'orient', 'mainCut'].forEach(function (k) { if (k in S) cfg[k] = S[k]; });
    remoteTitle = S.text || '';
    if (remoteTitle) { $('#hw-t').textContent = remoteTitle; } else if (!title) $('#hw-t').textContent = $('#hw-t').dataset.ev || '';
    keep(); applyCfg(); relayout();
    if (oldStudio !== cfg.studio && cfg.studio) { since = 0; firstFeed = true; poll(); }
    if ('paused' in S && !!S.paused !== paused) setPaused(!!S.paused);
    var ids = (r.owners || []).join(','), changed = ids !== remote.join(',');
    remote = r.owners || [];
    var bgIds = (r.bgs || []).join(',');
    if (bgIds !== bgKey) { bgKey = bgIds; L.base.then(function (b) { bgUrls = (r.bgs || []).map(function (id) { return b + '/frame-live-img?e=' + L.e + '&p=' + id + '&v=' + L.v + '&b=1'; }); bgUrls.forEach(function (u) { var im = new Image(); im.src = u; }); }); }
    if (cfg.mainCut) precut();
    if (changed || old !== JSON.stringify([cfg.sec, cfg.order, cfg.local])) loadMain();
  });
  function runCmd(cmd) {
    if (cmd.c === 'next' || cmd.c === 'prev') { if (slides.length) { nextSlide(cmd.c === 'next' ? 1 : -1); setPaused(paused); } }
    else if (cmd.c === 'say' && cmd.text) showSay(cmd.text, cmd.sec || 15);
    else if (cmd.c === 'unsay') hideSay();
    else if (cmd.c === 'show' && cmd.p) showBig(cmd.p, cmd.sec || 12);
  }

  $('#hw-t').textContent = title; document.title = (title || 'מסך בעלי השמחה') + ' · פריים מגנטים';
  applyCfg(); count();
  loadMain();
  poll().then(function () { if (hasFeed) setInterval(poll, 5000); });
  requestAnimationFrame(frame);
  window.FSHost = { add: addBlobs, list: listPhotos, cfg: cfg, state: function () { return { slides: slides.length, guests: total, vis: vis.length, queued: loopQ.length + newQ.length }; } };
})();
