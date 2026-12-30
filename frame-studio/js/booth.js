/* 📸 The photo booth (v185, home screen button 3): a screen the guests use themselves. A photo (the camera on this device with
   a 3-2-1, the photographer's latest photo, or a file), then a design the guest chooses: every AI design of the studio in
   tabs (✨ מדהימים, פנטזיה, ילדים, גיבורי על, סגנונות, ויראלי: FS.restyle, on the local engine, the studio's computer or the
   cloud, with the people checks), or "⚡ מהירים", 20 styles that run on this computer at once (15 instant ones of styles.js
   and the 5 of offline-ai.js); then how many copies, and print. The photo joins the studio's
   photos like any other (the event's magnet template comes with it, FS.afterAdd), so it is also in the workspace afterwards.
   Leaving the booth: hold "✕" for a second and a half (a guest's tap does not close it), or Esc. */
(function () {
  'use strict';
  var FS = window.FS;
  if (!FS || !FS.addPhotoFile) return;
  var INSTANT = ['cartoon', 'comic', 'manga', 'pop', 'sketch', 'oil', 'watercolor', 'stained', 'noir', 'duotone', 'oldphoto', 'pastel', 'lomo', 'engrave', 'neon'];
  var ONNX = ['anime', 'candy', 'rain', 'udnie', 'mosaic'];
  function local(id) { return (FS.LOCAL_STYLES || []).filter(function (s) { return s[0] === id; })[0]; }
  function onnx(id) { return (FS.OFFLINE_AI || []).filter(function (s) { return s[0] === id; })[0]; }
  /* [key, name, icon, kind] */
  var STYLES = [['', 'רגיל', '📷', 'none']]
    .concat(ONNX.filter(onnx).map(function (id) { var s = onnx(id); return ['x:' + id, s[1], s[2], 'onnx']; }))
    .concat(INSTANT.filter(local).map(function (id) { var s = local(id); return ['i:' + id, s[1], s[2], 'instant']; }));
  FS.BOOTH_STYLES = STYLES;
  /* v185: the AI designs, the same ones as the workspace's AI tab, chosen by the guest: they run on the AI engine of this
     computer, the studio's computer (a phone or a tablet as the booth) or the cloud (FS.restyle, with every people check) */
  function aiAll() {
    var K = FS.AI_KEEP || '', KF = FS.AI_KEEP_FREE || '';
    var t = [
      ['n7', '🆕 חדש 2027', (FS.AI_2027 || []).map(function (v) { return [v[0], v[1], v[2]]; })],
      ['wow', '✨ מדהימים', (FS.AI_WOW || []).map(function (v) { return [v[1], v[2], v[3] + K]; })],
      ['pr', '✨ פרימיום', (FS.AI_PREMIUM || []).map(function (v) { return [v[0], v[1], v[2]]; })],
      ['gm', '🎮 משחקים וסרטים', (FS.AI_GAMES || []).map(function (v) { return [v[0], v[1], v[2]]; })],
      ['fa', '🐉 פנטזיה', (FS.AI_FANTASY || []).map(function (v) { return [v[0], v[1], v[2]]; })],
      ['ki', '🧸 ילדים', (FS.AI_KIDS || []).map(function (v) { return [v[0], v[1], v[2]]; })],
      ['he', '🦸 גיבורי על', (FS.AI_HEROES || []).map(function (v) { return [v[0], v[1], v[2]]; })],
      ['st', '🎨 סגנונות', (FS.AI_STYLES || []).map(function (v) { return [v[1], v[2], v[3] + K]; })],
      ['vi', '🔥 ויראלי', (FS.AI_VIRAL || []).map(function (v) { return [v[0], v[1], v[2] + '.' + KF]; })]
    ].filter(function (x) { return x[2].length; });
    return t;
  }
  function aiTabs() {
    var mine = picks();
    if (mine.length) return [['mine', '⭐ העיצובים שלנו', mine.map(function (d) { return [d.label, d.icon, d.prompt]; })]];
    var t = aiAll(); t.push(['fast', '⚡ מהירים (בלי המתנה)', null]);
    return t;
  }
  /* 🎯 v288: the owner's designs for the guests (up to 10, from every AI design above), kept on this computer
     ('fs-booth-picks': ids "family|name"). When there are picks, the booth (and the tablet) shows only them. */
  var PICK_MAX = 10;
  function allDesigns() {
    var out = [];
    aiAll().forEach(function (t) { (t[2] || []).forEach(function (v) { out.push({ id: t[0] + '|' + v[0], fam: t[1], label: v[0], icon: v[1], prompt: v[2] }); }); });
    return out;
  }
  function pickIds(v) {
    if (v !== undefined) ls('fs-booth-picks', JSON.stringify(v.slice(0, PICK_MAX)));
    try { var a = JSON.parse(ls('fs-booth-picks') || '[]'); return Array.isArray(a) ? a.slice(0, PICK_MAX) : []; } catch (e) { return []; }
  }
  function picks() { var all = allDesigns(), m = {}; all.forEach(function (d) { m[d.id] = d; }); var seen = {}; return pickIds().map(function (id) { return m[id] || m[(FS.AI_MOVED || {})[id]]; }).filter(function (d) { return d && !seen[d.id] && (seen[d.id] = 1); }); }
  /* the tablet with nothing picked yet: the first designs of each family in turn, ten in all */
  function picksOrDefault() {
    var l = picks(); if (l.length) return l;
    var fams = aiAll().map(function (t) { return (t[2] || []).map(function (v) { return { id: t[0] + '|' + v[0], fam: t[1], label: v[0], icon: v[1], prompt: v[2] }; }); }), out = [];
    for (var i = 0; out.length < PICK_MAX && i < 20; i++) fams.forEach(function (f) { if (f[i] && out.length < PICK_MAX) out.push(f[i]); });
    return out;
  }
  var tab = 'wow';

  var root = document.createElement('div'); root.id = 'booth'; root.hidden = true; root.setAttribute('dir', 'rtl');
  root.innerHTML =
    '<button type="button" class="bo-x" id="bo-x" title="יציאה: להחזיק לחוץ שנייה וחצי">🏠 <span>יציאה לראשי · להחזיק</span></button>' +
    '<button type="button" class="bo-x bo-gear" id="bo-gear" title="הגדרות הצלם: להחזיק לחוץ שנייה">⚙️ <span>מצלמה ומסכים · להחזיק</span></button>' +
    '<div class="bo-set" id="bo-set" hidden><div class="bo-setin"><h2>⚙️ מצלמה ומסכים</h2>' +
      '<label class="bo-setf">📷 המצלמה<select id="bo-camsel"></select></label>' +
      '<p class="bo-sethint">מצלמה חיצונית: מחברים ב־USB (מצלמת רשת, או מצלמת DSLR / מירורלס דרך כרטיס לכידה או תוכנת Webcam של היצרן), והיא מופיעה כאן.</p>' +
      '<label class="bo-setc"><input type="checkbox" id="bo-mirror"> 🪞 תצוגה כמו מראה (התמונה עצמה יוצאת ישרה)</label>' +
      '<div class="bo-setrow"><button type="button" class="bo-big" id="bo-screen">📺 העמדה למסך השני (לאורחים)</button><button type="button" class="bo-big" id="bo-mon">🖥️ מוניטור לצלם (חלון נפרד)</button></div>' +
      '<p class="bo-sethint" id="bo-screens"></p>' +
      '<div class="bo-setrow"><button type="button" class="bo-big" id="bo-picks">🎯 העיצובים לאורחים <small id="bo-picksn"></small></button></div>' +
      '<div class="bo-tabset" id="bo-tabset" hidden></div>' +
      '<button type="button" class="bo-big primary" id="bo-setok">✔ סגירה</button></div></div>' +
    '<section class="bo-step" data-s="cam"><h1>📸 מצטלמים!</h1><div class="bo-cam"><video id="bo-v" playsinline muted></video><div class="bo-count" id="bo-count" hidden></div><p class="bo-nocam" id="bo-nocam" hidden>אין מצלמה במכשיר הזה. בוחרים תמונה מהצלם או מהמחשב.</p></div>' +
      '<div class="bo-row"><button type="button" class="bo-big primary" id="bo-shot">📸 צילום (3, 2, 1)</button><button type="button" class="bo-big" id="bo-last">🖼️ התמונה האחרונה של הצלם</button><label class="bo-big">📂 תמונה מהמחשב<input type="file" id="bo-file" accept="image/*" hidden></label></div></section>' +
    '<section class="bo-step" data-s="style" hidden><h1>בוחרים סגנון וכמה עותקים</h1><div class="bo-main"><div class="bo-pv"><canvas id="bo-pv"></canvas><div class="bo-wait" id="bo-wait" hidden>מעצב…</div></div>' +
      '<div class="bo-side"><div class="bo-tabs" id="bo-tabs"></div><div class="bo-styles" id="bo-styles"></div><div class="bo-sizes" id="bo-sizes"></div><div class="bo-copies"><span>עותקים</span><button type="button" id="bo-minus">−</button><b id="bo-n">1</b><button type="button" id="bo-plus">+</button></div><div class="bo-info" id="bo-info"></div>' +
      '<div class="bo-row"><button type="button" class="bo-big" id="bo-again">↺ צילום חוזר</button><button type="button" class="bo-big primary" id="bo-print">🖨️ להדפסה</button></div></div></div></section>' +
    '<section class="bo-step" data-s="check" hidden><h1>🧾 לפני ההדפסה</h1><div class="bo-main"><div class="bo-pv bo-sheet"><canvas id="bo-sheet"></canvas><div class="bo-sheetnav" id="bo-sheetnav"></div></div>' +
      '<div class="bo-side"><dl class="bo-sum" id="bo-sum"></dl><div class="bo-row"><button type="button" class="bo-big" id="bo-back">↩ חזרה לשינויים</button><button type="button" class="bo-big primary" id="bo-go">✔ להדפיס</button></div></div></div></section>' +
    '<section class="bo-step" data-s="done" hidden><h1>✅ תודה! ההדפסה בדרך</h1><p class="bo-thanks" id="bo-thanks"></p></section>';
  document.body.appendChild(root);
  var $ = function (s) { return root.querySelector(s); };
  var stream = null, p = null, n = 1, cur = '', thumbs = {}, busy = false, back = null;

  function step(s) { Array.prototype.forEach.call(root.querySelectorAll('.bo-step'), function (x) { x.hidden = x.dataset.s !== s; }); stepNow = s; if (typeof tell === 'function') tell({ t: 'step', step: s }); }
  /* v230: the camera chosen by the photographer (an external one: a USB webcam, or a DSLR / mirrorless through a capture card or the
     maker's webcam program), kept on this computer ('fs-booth-cam'); the largest picture it gives. Without it, the default camera. */
  function camId() { return ls('fs-booth-cam') || ''; }
  function mirrorOn() { return ls('fs-booth-mirror') !== '0'; }
  function camOn() {
    if (stream || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { $('#bo-nocam').hidden = !!stream; return; }
    var id = camId(), want = { width: { ideal: 3840 }, height: { ideal: 2160 } };
    if (id) want.deviceId = { exact: id };
    navigator.mediaDevices.getUserMedia({ video: want, audio: false }).catch(function (e) {
      if (!id) throw e; FS.toast('המצלמה שנבחרה לא נמצאה. עוברים למצלמה הרגילה.', 4000); return navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false });
    }).then(function (st) {
      stream = st; var v = $('#bo-v'); v.srcObject = st; v.play().catch(function () {}); v.classList.toggle('bo-mir', mirrorOn()); $('#bo-nocam').hidden = true; $('#bo-shot').disabled = false;
      var tr = st.getVideoTracks()[0], set = tr && tr.getSettings ? tr.getSettings() : {};
      tell({ t: 'cam', name: tr ? tr.label : '', w: set.width || 0, h: set.height || 0, id: set.deviceId || id });
    }, function () { $('#bo-nocam').hidden = false; $('#bo-shot').disabled = true; tell({ t: 'cam', none: true }); });
  }
  /* the photographer's monitor (booth-monitor.html, another window, on the computer's own screen): every step, the countdown,
     each photo taken, the design and the print, through a channel of this site; the monitor can also start a photo or start over */
  var chan = null; try { chan = new BroadcastChannel('fs-booth'); } catch (e) { chan = null; }
  function tell(o) { o.at = Date.now(); try { if (chan) chan.postMessage(o); } catch (e) { /* closed */ } }
  if (chan) chan.onmessage = function (e) {
    var m = e.data || {}; if (root.hidden && m.t !== 'hello') return;
    if (m.t === 'shoot' && !$('#bo-shot').disabled && !$('[data-s="cam"]').hidden) $('#bo-shot').click();
    else if (m.t === 'restart') reset();
    else if (m.t === 'hello') tell({ t: 'state', on: !root.hidden, step: stepNow, cam: stream ? (stream.getVideoTracks()[0] || {}).label : '' });
  };
  var stepNow = '';
  function camOff() { if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; } }
  function open() {
    root.hidden = false; document.body.classList.add('bo-on'); if (FS.mate && FS.mate.isOn()) FS.mate.close();
    reset(); tell({ t: 'opened' });
  }
  function close() { root.hidden = true; document.body.classList.remove('bo-on'); camOff(); clearTimeout(back); p = null; tell({ t: 'closed' }); if (document.fullscreenElement === root && document.exitFullscreen) document.exitFullscreen().catch(function () {}); }
  function reset() { clearTimeout(back); p = null; cur = ''; tab = 'wow'; n = 1; thumbs = {}; step('cam'); camOn(); }

  function thumbData(c) { var k = Math.min(1, 360 / Math.max(c.width, c.height)), t = FS.canvas(Math.round(c.width * k), Math.round(c.height * k)); t.getContext('2d').drawImage(c, 0, 0, t.width, t.height); return t.toDataURL('image/jpeg', 0.75); }
  /* the photo */
  function take(file) {
    if (busy) return; busy = true; FS.busy && FS.busy('מכין את התמונה…');
    FS.addPhotoFile(file).then(function (ph) {
      busy = false; FS.busy && FS.busy(); p = ph; p.booth = true; p.copies = 1;
      if (FS.buildStrip) FS.buildStrip();   /* not 'photos-added': that opens the workspace over the booth */
      styleStep();
    }, function (e) { busy = false; FS.busy && FS.busy(); FS.toast((e && e.why) || 'התמונה לא נפתחה. מנסים שוב.', 4000); });
  }
  $('#bo-shot').addEventListener('click', function () {
    var v = $('#bo-v'); if (!stream || !v.videoWidth) return; var c = $('#bo-count'), k = 3; c.hidden = false; c.textContent = k;
    tell({ t: 'count', k: k });
    var t = setInterval(function () {
      k--; if (k > 0) { c.textContent = k; tell({ t: 'count', k: k }); return; }
      clearInterval(t); c.textContent = '😊';
      /* v230: the photo as the camera sees it (a mirrored photo turned writing and signs backwards); only the screen is a mirror */
      var cv = FS.canvas(v.videoWidth, v.videoHeight), x = cv.getContext('2d'); x.drawImage(v, 0, 0);
      tell({ t: 'shot', thumb: thumbData(cv), w: cv.width, h: cv.height });
      root.classList.add('bo-flash'); setTimeout(function () { root.classList.remove('bo-flash'); c.hidden = true; }, 350);
      cv.toBlob(function (b) { take(new File([b], 'עמדת צילום ' + new Date().toLocaleTimeString((window.FS && FS.locale || 'he-IL')).replace(/:/g, '.') + '.jpg', { type: 'image/jpeg' })); }, 'image/jpeg', 0.95);
    }, 900);
  });
  $('#bo-file').addEventListener('change', function () { if (this.files[0]) take(this.files[0]); this.value = ''; });
  $('#bo-last').addEventListener('click', function () {
    var L = FS.state.photos.filter(function (q) { return !q.booth && !q.collage && !q.strip; }), q = L[L.length - 1];
    if (!q) return FS.toast('עוד אין תמונות מהצלם. מוסיפים תמונות בעריכת מגנטים, או מחברים את תיקיית המצלמה.', 4500);
    p = q; p.copies = p.copies || 1; styleStep();
  });

  /* the styles: small previews of this photo, then the big one */
  function srcImg() { return FS.img(p.origSrc || p.src); }
  function thumbOf(key, size) {
    var im = srcImg(), k = Math.min(1, size / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.round(im.naturalWidth * k), h = Math.round(im.naturalHeight * k);
    var c = FS.canvas(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, w, h);
    if (!key) return Promise.resolve(c);
    if (key.indexOf('i:') === 0) { var d = x.getImageData(0, 0, w, h); FS.applyStyle(d.data, w, h, { id: key.slice(2), amt: 100 }, true); x.putImageData(d, 0, 0); return Promise.resolve(c); }
    return FS.offlineStyleCanvas(key.slice(2), im, size);
  }
  function styleStep() {
    step('style'); n = p.copies || 1; $('#bo-n').textContent = n;
    var T = aiTabs(); if (!T.some(function (x) { return x[0] === tab; })) tab = T[0][0];
    $('#bo-tabs').innerHTML = T.map(function (x) { return '<button type="button" data-tab="' + x[0] + '"' + (x[0] === tab ? ' class="on"' : '') + '>' + x[1] + '</button>'; }).join('');
    var want = ls('fs-booth-size'), m = mmNow();
    if (want) { var v = want.split('x').map(Number); if (Math.abs(v[0] - m[0]) > 2 || Math.abs(v[1] - m[1]) > 2) { setSize(v[0], v[1]); } }
    sizeRow(); grid(); preview(); info();
  }
  function grid() {
    var box = $('#bo-styles'), T = aiTabs(), cur0 = T.filter(function (x) { return x[0] === tab; })[0];
    Array.prototype.forEach.call(root.querySelectorAll('#bo-tabs [data-tab]'), function (b) { b.classList.toggle('on', b.dataset.tab === tab); });
    if (cur0 && cur0[2]) {
      box.className = 'bo-styles bo-ai';
      box.innerHTML = '<button type="button" class="bo-st' + (!cur ? ' on' : '') + '" data-k=""><span class="bo-th">📷</span><b>רגיל</b></button>' +
        cur0[2].map(function (v, i) { var k = 'a:' + tab + ':' + i; return '<button type="button" class="bo-st' + (k === cur ? ' on' : '') + '" data-k="' + k + '"><span class="bo-th">' + v[1] + '</span><b>' + v[0] + '</b></button>'; }).join('');
      return;
    }
    box.className = 'bo-styles';
    box.innerHTML = STYLES.map(function (s) { return '<button type="button" class="bo-st' + (s[0] === cur ? ' on' : '') + '" data-k="' + s[0] + '"><span class="bo-th">' + s[2] + '</span><b>' + s[1] + '</b></button>'; }).join('');
    /* the instant ones at once, the built-in AI ones one after the other (a model is loaded the first time) */
    var q = Promise.resolve(), mine = p;
    STYLES.forEach(function (s) {
      q = q.then(function () { if (p !== mine || root.hidden || tab !== 'fast') return; return thumbOf(s[0], 150).then(function (c) {
        var b = box.querySelector('[data-k="' + s[0] + '"] .bo-th'); if (!b || p !== mine) return; c.className = 'bo-thc'; b.textContent = ''; b.appendChild(c);
      }, function () { var b = box.querySelector('[data-k="' + s[0] + '"]'); if (b) b.classList.add('bo-off'); }); });
    });
  }
  $('#bo-tabs').addEventListener('click', function (e) { var b = e.target.closest('[data-tab]'); if (!b) return; tab = b.dataset.tab; grid(); });
  function preview() {
    var c = $('#bo-pv'), r = FS.renderFull(p, Math.min(1, 900 / Math.max(p.doc.w, p.doc.h)));
    c.width = r.width; c.height = r.height; c.getContext('2d').drawImage(r, 0, 0);
  }
  function apply(key) {
    if (busy) return; busy = true; $('#bo-wait').hidden = false;
    Array.prototype.forEach.call(root.querySelectorAll('.bo-st'), function (b) { b.classList.toggle('on', b.dataset.k === key); });
    if (p.origSrc && FS.unstyle) FS.unstyle(p);
    p.doc.photo.style = null;
    var job;
    if (key.indexOf('a:') === 0) {
      var k = key.split(':'), T = aiTabs().filter(function (x) { return x[0] === k[1]; })[0], v = T && T[2][Number(k[2])];
      $('#bo-wait').textContent = '✨ מעצבים את התמונה… (עד דקה)';
      FS.aiBatch && FS.aiBatch(true);
      job = v ? FS.restyle(p, v[2]).then(function (r) { FS.aiBatch && FS.aiBatch(false); return r; }, function (e) { FS.aiBatch && FS.aiBatch(false); throw e; }) : Promise.reject(new Error('style'));
    } else { $('#bo-wait').textContent = 'מעצב…'; job = !key ? Promise.resolve() : key.indexOf('i:') === 0 ? Promise.resolve(p.doc.photo.style = { id: key.slice(2), amt: 100 }) : FS.restyleOffline(p, key.slice(2)); }
    tell({ t: 'design', name: key ? 'מעצבים…' : 'רגיל', busy: true });
    job.then(function () { p.cache = {}; if (FS.snap) FS.snap(p); cur = key; preview(); tell({ t: 'design', name: styleName(), thumb: thumbData($('#bo-pv')) }); }, function (e) {
      tell({ t: 'design', name: 'העיצוב לא יצא', failed: true });
      var m = String(e && e.message || '');
      FS.toast(/lost|extra|not-same/.test(m) ? 'העיצוב הזה לא שמר על כל האנשים, אז הוא לא הוחל. בוחרים עיצוב אחר 🙂' : key.indexOf('a:') === 0 ? (FS.aiError ? FS.aiError(m) : 'העיצוב לא הצליח. בוחרים עיצוב אחר.') : 'הסגנון הזה לא נטען במכשיר הזה. בוחרים סגנון אחר.', 6000);
      Array.prototype.forEach.call(root.querySelectorAll('.bo-st'), function (b) { b.classList.toggle('on', b.dataset.k === ''); }); cur = ''; preview(); })
      .then(function () { busy = false; $('#bo-wait').hidden = true; });
  }
  /* 📐 the size, the paper and how many: what will come out, before it is printed (v186). The sizes on offer: the instant print's
     magnet size first, then the usual ones; a size is set on the photo's page in the photo's own direction (tall or wide), so
     what is on the screen is what prints. The paper is the instant print's (else the print settings'). */
  var SIZES = [[50, 75, '5×7.5'], [75, 100, '7.5×10'], [100, 150, '10×15'], [130, 180, '13×18'], [150, 200, '15×20']];
  function qp() { try { return JSON.parse(localStorage.getItem('fs-qprint') || 'null'); } catch (e) { return null; } }
  function paperId() { var q = qp(); return (q && q.paper) || FS.prefs.paper || '15x20'; }
  function mmNow() { var m = FS.mmOf(p.doc); return [Math.min(m[0], m[1]), Math.max(m[0], m[1])]; }
  function sizes() {
    var q = qp(), l = SIZES.slice(), m = q && q.msize ? q.msize.split('x').map(Number) : null;
    if (m && m[0] && !l.some(function (s) { return s[0] === Math.min(m[0], m[1]) && s[1] === Math.max(m[0], m[1]); })) l.unshift([Math.min(m[0], m[1]), Math.max(m[0], m[1]), (Math.min(m[0], m[1]) / 10) + '×' + (Math.max(m[0], m[1]) / 10)]);
    var P = (FS.PAPERS || []).filter(function (x) { return x[0] === paperId(); })[0], pw = P ? Math.max(P[2], P[3]) : 999, pm = P ? Math.min(P[2], P[3]) : 999;
    return l.filter(function (s) { return s[0] <= pm + 1 && s[1] <= pw + 1; });
  }
  function sizeOn(ph, w, h) {
    var im = FS.img(ph.src), tall = !im || im.naturalHeight >= im.naturalWidth;
    FS.applyFormat(ph.doc, 'cm', im, tall ? w : h, tall ? h : w); ph.cache = {}; if (FS.snap) FS.snap(ph);
  }
  /* the size last chosen in the booth, on a photo that came from the tablet */
  function fitSize(ph) {
    var want = ls('fs-booth-size'); if (!want) return;
    var v = want.split('x').map(Number), m = FS.mmOf(ph.doc), a = Math.min(m[0], m[1]), b = Math.max(m[0], m[1]);
    if (v[0] > 0 && v[1] > 0 && (Math.abs(v[0] - a) > 2 || Math.abs(v[1] - b) > 2)) sizeOn(ph, v[0], v[1]);
  }
  function setSize(w, h) {
    sizeOn(p, w, h);
    ls('fs-booth-size', w + 'x' + h); sizeRow(); preview(); info();
  }
  function ls(k, v) { try { if (v !== undefined) localStorage.setItem(k, v); return localStorage.getItem(k); } catch (e) { return null; } }
  function sizeRow() {
    var m = mmNow();
    $('#bo-sizes').innerHTML = '<span>גודל התמונה</span>' + sizes().map(function (s) { return '<button type="button" data-sz="' + s[0] + 'x' + s[1] + '"' + (Math.abs(s[0] - m[0]) < 2 && Math.abs(s[1] - m[1]) < 2 ? ' class="on"' : '') + '>' + s[2] + '</button>'; }).join('');
  }
  $('#bo-sizes').addEventListener('click', function (e) { var b = e.target.closest('[data-sz]'); if (!b || busy) return; var v = b.dataset.sz.split('x').map(Number); setSize(v[0], v[1]); });
  function planOf(ph, k) { ph.copies = k; return FS.planPrint({ list: [ph], paper: paperId(), layout: 'fill', margin: 0, gap: 0, size: FS.mmOf(ph.doc) }); }
  function plan() { return planOf(p, n); }
  /* one photo, k copies, on the instant print's printer and paper (the booth here and the tablet, booth-tab.js) */
  function printPhoto(ph, k, seen) {
    ph.copies = k; if (FS.snap) FS.snap(ph);
    var q = qp(); if (window.FSDesktop && FSDesktop.print && q && q.printer) { if (FS.choosePrinter) FS.choosePrinter(q.printer); else if (FS.printerChoice) FS.printerChoice(q.printer); }
    var pl = planOf(ph, k);
    /* seen: the guest approved this very picture on the tablet, so the "not sharp" question does not wait on the computer */
    if (seen) pl._dpiOk = true;
    return FS.doPrint(pl);
  }
  function cm(v) { return String(Math.round(v) / 10).replace(/\.0$/, ''); }
  function info() {
    if (!p) return; var pl = plan(), m = FS.mmOf(p.doc), per = pl.pages[0] ? pl.pages[0].length : 0, P = pl.paper;
    $('#bo-info').innerHTML = '📐 <b>' + cm(m[0]) + '×' + cm(m[1]) + ' ס״מ</b> · 🧾 <b>' + n + '</b> ' + (n > 1 ? 'תמונות' : 'תמונה') + ' · 📄 נייר ' + P[1] + ' · ' + (per > 1 ? per + ' בדף · ' : '') + '<b>' + pl.pages.length + '</b> ' + (pl.pages.length > 1 ? 'דפים' : 'דף');
  }
  var pi = 0, pln = null;
  function sheet() {
    var c = $('#bo-sheet'), pg = FS.pageCanvas(pln, pln.pages[pi], 60); c.width = pg.width; c.height = pg.height; c.getContext('2d').drawImage(pg, 0, 0);
    var x = c.getContext('2d'); x.strokeStyle = 'rgba(0,0,0,.35)'; x.setLineDash([6, 6]); x.lineWidth = 1; pln.pages[pi].forEach(function (it) { var k = 60 / 25.4; x.strokeRect(it.x * k, it.y * k, it.w * k, it.h * k); });
    $('#bo-sheetnav').innerHTML = pln.pages.length > 1 ? '<button type="button" data-pg="-1">▶</button><span>דף ' + (pi + 1) + ' מתוך ' + pln.pages.length + '</span><button type="button" data-pg="1">◀</button>' : '';
  }
  $('#bo-sheetnav').addEventListener('click', function (e) { var b = e.target.closest('[data-pg]'); if (!b) return; pi = Math.max(0, Math.min(pln.pages.length - 1, pi + Number(b.dataset.pg))); sheet(); });
  function check() {
    pln = plan(); pi = 0; var m = FS.mmOf(p.doc), P = pln.paper, per = pln.pages[0] ? pln.pages[0].length : 0, q = qp();
    var printer = (q && q.printer) || (FS.printerChoice && FS.printerChoice()) || 'חלון ההדפסה של המחשב';
    $('#bo-sum').innerHTML = '<dt>🎨 עיצוב</dt><dd>' + styleName() + '</dd><dt>📐 גודל כל תמונה</dt><dd>' + cm(m[0]) + '×' + cm(m[1]) + ' ס״מ</dd><dt>🧾 כמה תמונות</dt><dd>' + n + '</dd>' +
      '<dt>📄 נייר</dt><dd>' + P[1] + ' (' + cm(P[2]) + '×' + cm(P[3]) + ' ס״מ)</dd><dt>▦ בכל דף</dt><dd>' + per + '</dd><dt>🗂️ דפים</dt><dd>' + pln.pages.length + '</dd><dt>🖨️ מדפסת</dt><dd>' + (FS.esc ? FS.esc(printer) : printer) + '</dd>';
    step('check'); sheet();
  }
  function styleName() { var nm = 'רגיל'; if (cur.indexOf('a:') === 0) { var k = cur.split(':'), T = aiTabs().filter(function (x) { return x[0] === k[1]; })[0]; nm = T && T[2][Number(k[2])] ? T[2][Number(k[2])][0] : 'AI'; } else if (cur) nm = (STYLES.filter(function (s) { return s[0] === cur; })[0] || ['', ''])[1]; return nm; }
  $('#bo-back').addEventListener('click', function () { step('style'); });
  $('#bo-styles').addEventListener('click', function (e) { var b = e.target.closest('[data-k]'); if (b && !b.classList.contains('bo-off')) apply(b.dataset.k); });
  $('#bo-minus').addEventListener('click', function () { n = Math.max(1, n - 1); $('#bo-n').textContent = n; info(); });
  $('#bo-plus').addEventListener('click', function () { n = Math.min(10, n + 1); $('#bo-n').textContent = n; info(); });
  $('#bo-again').addEventListener('click', function () { if (p && p.booth) { var i = FS.state.photos.indexOf(p); if (i >= 0 && FS.removePhoto) FS.removePhoto(i); } reset(); });
  $('#bo-print').addEventListener('click', function () { if (!p || busy) return; check(); });
  $('#bo-go').addEventListener('click', function () {
    if (!p) return; printPhoto(p, n);
    tell({ t: 'print', copies: n, design: styleName(), thumb: thumbData($('#bo-pv')) });
    $('#bo-thanks').textContent = n + (n > 1 ? ' תמונות' : ' תמונה') + ' · ' + styleName();
    step('done'); back = setTimeout(reset, 6000);
  });
  root.addEventListener('click', function (e) { if (e.target.closest('[data-s="done"]')) reset(); });

  /* ⚙️ the photographer's settings (hold the gear a second, so a guest's tap does not open them): the camera, the mirror, the
     booth on the second screen, the monitor window */
  var gh = null, gb = $('#bo-gear');
  gb.addEventListener('pointerdown', function () { gb.classList.add('holding'); gh = setTimeout(function () { gb.classList.remove('holding'); openSet(); }, 1000); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { gb.addEventListener(ev, function () { clearTimeout(gh); gb.classList.remove('holding'); }); });
  function openSet() {
    $('#bo-set').hidden = false; $('#bo-mirror').checked = mirrorOn();
    var sel = $('#bo-camsel'); sel.innerHTML = '<option value="">מחפש מצלמות…</option>';
    (navigator.mediaDevices && navigator.mediaDevices.enumerateDevices ? navigator.mediaDevices.enumerateDevices() : Promise.resolve([])).then(function (l) {
      var cams = l.filter(function (d) { return d.kind === 'videoinput'; }), cur = camId() || (stream && stream.getVideoTracks()[0] && stream.getVideoTracks()[0].getSettings().deviceId) || '';
      sel.innerHTML = cams.length ? cams.map(function (d, i) { return '<option value="' + FS.esc(d.deviceId) + '"' + (d.deviceId === cur ? ' selected' : '') + '>' + FS.esc(d.label || 'מצלמה ' + (i + 1)) + '</option>'; }).join('') : '<option value="">לא נמצאה מצלמה. מחברים ובודקים שוב.</option>';
    });
    screensTxt();
  }
  function screensTxt() {
    var el = $('#bo-screens');
    if (!window.getScreenDetails) { el.textContent = 'למסך השני: גוררים את חלון התוכנה אל המסך של האורחים ולוחצים F11 (מסך מלא).'; return; }
    window.getScreenDetails().then(function (d) { el.textContent = d.screens.length > 1 ? '📺 נמצאו ' + d.screens.length + ' מסכים.' : 'נמצא מסך אחד. מחברים מסך או טלוויזיה (HDMI) ומגדירים "הרחבה" (Extend) ב־Windows.'; }, function () { el.textContent = ''; });
  }
  $('#bo-camsel').addEventListener('change', function () { ls('fs-booth-cam', this.value); camOff(); camOn(); });
  $('#bo-mirror').addEventListener('change', function () { ls('fs-booth-mirror', this.checked ? '1' : '0'); $('#bo-v').classList.toggle('bo-mir', this.checked); });
  $('#bo-setok').addEventListener('click', function () { $('#bo-set').hidden = true; });
  /* 📺 the booth full screen on the other screen (the guests'), this computer's screen free for the photographer */
  $('#bo-screen').addEventListener('click', function () {
    if (!root.requestFullscreen) return FS.toast('גוררים את החלון למסך של האורחים ולוחצים F11', 5000);
    var go = function (scr) { return root.requestFullscreen(scr ? { screen: scr } : {}); };
    (window.getScreenDetails ? window.getScreenDetails().then(function (d) { var other = d.screens.filter(function (x) { return x !== d.currentScreen; })[0]; return go(other || null).then(function () { return other; }); }) : go(null).then(function () { return null; }))
      .then(function (other) { $('#bo-set').hidden = true; FS.toast(other ? '📺 העמדה במסך של האורחים. את המוניטור לצלם פותחים מכאן במסך שלכם.' : 'העמדה במסך מלא. למסך השני: מחברים מסך ומגדירים "הרחבה".', 6000); },
        function () { FS.toast('לא הצלחתי לפתוח במסך השני. גוררים את החלון לשם ולוחצים F11.', 6000); });
  });
  $('#bo-mon').addEventListener('click', function () {
    var w = window.open('booth-monitor.html', 'fs-booth-monitor', 'width=1100,height=760');
    if (!w) FS.toast('החלון נחסם. מאפשרים חלונות קופצים לאתר ולוחצים שוב.', 5000);
    else setTimeout(function () { tell({ t: 'state', on: !root.hidden, step: stepNow, cam: stream ? (stream.getVideoTracks()[0] || {}).label : '' }); }, 1500);
  });

  /* leaving: hold ✕ (or Esc on the keyboard) */
  var hold = null, xb = $('#bo-x');
  xb.addEventListener('pointerdown', function () { xb.classList.add('holding'); hold = setTimeout(function () { xb.classList.remove('holding'); close(); if (FS.home) FS.home.show(); }, 1500); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { xb.addEventListener(ev, function () { clearTimeout(hold); xb.classList.remove('holding'); }); });
  document.addEventListener('keydown', function (e) { if (!root.hidden && e.key === 'Escape') { close(); if (FS.home) FS.home.show(); } });
  /* 🎯 choosing the guests' designs: every AI design by family, up to 10 */
  function picksN() { var k = picks().length; $('#bo-picksn').textContent = k ? '(' + k + ' מתוך ' + PICK_MAX + ')' : '(הכול)'; }
  function picker() {
    var box = document.createElement('div'); box.className = 'bo-pick'; box.setAttribute('role', 'dialog'); root.appendChild(box);
    var on = pickIds(), all = allDesigns(), fams = [];
    all.forEach(function (d) { if (fams.indexOf(d.fam) < 0) fams.push(d.fam); });
    function draw() {
      box.innerHTML = '<div class="bo-pickin"><h2>🎯 העיצובים לאורחים <small>' + on.length + ' מתוך ' + PICK_MAX + '</small></h2>' +
        '<p class="bo-sethint">בוחרים עד ' + PICK_MAX + ' עיצובים. האורחים יראו רק אותם, כאן ובטאבלט. בלי בחירה: כל העיצובים כאן, ו־10 מומלצים בטאבלט.</p>' +
        '<div class="bo-pickl">' + fams.map(function (f) {
          return '<h3>' + FS.esc(f) + '</h3><div class="bo-pickg">' + all.filter(function (d) { return d.fam === f; }).map(function (d) {
            var sel = on.indexOf(d.id) >= 0;
            return '<button type="button" class="bo-pk' + (sel ? ' on' : '') + '" data-id="' + FS.esc(d.id) + '"' + (!sel && on.length >= PICK_MAX ? ' disabled' : '') + '><i>' + d.icon + '</i>' + FS.esc(d.label) + '</button>';
          }).join('') + '</div>';
        }).join('') + '</div>' +
        '<div class="bo-setrow"><button type="button" class="bo-big" data-a="clear">🧹 לנקות</button><button type="button" class="bo-big primary" data-a="ok">✔ שמירה</button></div></div>';
    }
    draw();
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-id]');
      if (b) { var id = b.dataset.id, i = on.indexOf(id); if (i >= 0) on.splice(i, 1); else if (on.length < PICK_MAX) on.push(id); var y = box.querySelector('.bo-pickl').scrollTop; draw(); box.querySelector('.bo-pickl').scrollTop = y; return; }
      var a = e.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'clear') { on = []; draw(); return; }
      pickIds(on); box.remove(); picksN(); if (p && stepNow === 'style') { tab = ''; styleStep(); }
      FS.toast(on.length ? '🎯 ' + on.length + ' עיצובים לאורחים' : 'כל העיצובים מוצגים לאורחים', 3500);
    });
  }
  $('#bo-picks').addEventListener('click', picker);
  $('#bo-gear').addEventListener('pointerdown', picksN);
  FS.booth = { open: open, close: close, isOn: function () { return !root.hidden; }, picks: picksOrDefault, printPhoto: printPhoto, fitSize: fitSize, printer: function () { var q = qp(); return (q && q.printer) || (FS.printerChoice && FS.printerChoice()) || ''; }, settingsBox: function () { return $('#bo-tabset'); } };
})();
