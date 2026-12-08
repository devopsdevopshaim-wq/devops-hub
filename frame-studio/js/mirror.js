/* 🪞 The magic mirror (mirror.html): a tablet or a laptop with a camera at the event. Guests see themselves live inside the
   event's magnet, the background swapped as they like (the person cut live, on this device), then a 3-2-1 and the photo goes
   to the print queue like any guest's photo. Opened from the studio (the event's guests' key in the link; the magnet's frame
   from the studio, kept in this browser). The camera never leaves this device until the guest presses "להדפסה". */
(function () {
  'use strict';
  var L = window.FL, $ = function (id) { return document.getElementById(id); };
  var cv = $('cv'), ctx = cv.getContext('2d'), video = document.createElement('video'), seg = null, maskC = document.createElement('canvas'), bgImg = null, bg = 'gold', shot = null, t0 = performance.now();
  var over = null, W = 1200, H = 1800, hole = { x: 0, y: 0, w: W, h: H };
  /* the event's magnet frame: from the studio in this browser, or sent by the desktop program's window */
  function setFrame(F) {
    if (!F || !F.w || !F.h) return;
    W = Math.round(F.w); H = Math.round(F.h); hole = F.hole || { x: 0, y: 0, w: W, h: H }; cv.width = W; cv.height = H;
    if (F.src && /^data:image\/png;base64,/.test(F.src)) { over = new Image(); over.src = F.src; }
  }
  try { setFrame(JSON.parse(localStorage.getItem('fs-mirror-frame') || 'null')); } catch (e) { /* no frame */ }
  window.addEventListener('message', function (e) { if (e.data && e.data.mirrorFrame) { setFrame(e.data.mirrorFrame); try { localStorage.setItem('fs-mirror-frame', JSON.stringify(e.data.mirrorFrame)); } catch (er) { /* full */ } } });
  cv.width = W; cv.height = H;
  var dots = Array.from({ length: 60 }, function () { return { x: Math.random(), y: Math.random(), r: 0.01 + Math.random() * 0.03, s: 0.03 + Math.random() * 0.08, ph: Math.random() * 6.28 }; });
  var BGS = [['real', '📷 בלי'], ['blur', '🌫️ מטושטש'], ['gold', '✨ אורות זהב'], ['night', '🌌 לילה'], ['pastel', '🌸 פסטל'], ['own', '🖼️ תמונה משלי']];
  function msg(t) { $('msg').hidden = !t; $('msg').textContent = t || ''; }
  /* v242: 📸 the photo booth on a tablet. Paired once by the QR from the studio (mirror.html?e=…&bk=…, the event's own booth key),
     kept on the tablet, so the app on the home screen (booth.webmanifest, mirror.html?booth=1) opens straight into the event.
     The photo is taken from the camera at its full size and goes into the event's print queue; the computer's station prints it. */
  var Q = new URLSearchParams(location.search), PAIR = 'fs-booth-pair', SETK = 'fs-booth-tab';
  function lsj(k, d) { try { return JSON.parse(localStorage.getItem(k) || 'null') || d; } catch (e) { return d; } }
  function lss(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private */ } }
  var B = { e: (Q.get('e') || '').replace(/[^a-z0-9]/g, ''), bk: (Q.get('bk') || '').replace(/[^a-f0-9]/g, '') };
  if (B.e && B.bk) lss(PAIR, B); else if (Q.get('booth') === '1') B = lsj(PAIR, { e: '', bk: '' });
  var BOOTH = !!(B.e && B.bk), SET = Object.assign({ cam: '', count: 3, mirror: true, product: '' }, lsj(SETK, {})), info = null, sent = [];
  if (BOOTH) { bg = 'real'; document.title = '📸 עמדת צילום'; document.body.classList.add('booth'); }
  if (!BOOTH && (!L.e || !L.k)) { msg(Q.get('booth') === '1' ? 'הטאבלט עוד לא מחובר לאירוע: סורקים את ה־QR של "📸 עמדת צילום בטאבלט" מהסטודיו (לשונית אירוע חי).' : 'פותחים את המראה מתוך הסטודיו (לשונית אירוע חי ← 🪞 מראה קסם).'); return; }
  function bcall(body) { return L.call(Object.assign({ e: B.e, bk: B.bk }, body)); }
  /* the event's frame from the server, and the window in it (its transparent part) where the photo shows */
  function holeOf(im) {
    var w = im.naturalWidth, h = im.naturalHeight, k = Math.min(1, 400 / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
    var x = c.getContext('2d'); x.drawImage(im, 0, 0, c.width, c.height); var d = x.getImageData(0, 0, c.width, c.height).data, x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
    for (var y = 0; y < c.height; y++) for (var i = 0; i < c.width; i++) if (d[(y * c.width + i) * 4 + 3] < 40) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0 || (x1 - x0) * (y1 - y0) < c.width * c.height * 0.08) return { x: 0, y: 0, w: w, h: h };
    return { x: x0 / k, y: y0 / k, w: (x1 - x0 + 1) / k, h: (y1 - y0 + 1) / k };
  }
  function boothInfo() {
    return bcall({ action: 'booth-info' }).then(function (r) {
      var st = $('bstat'); if (st) st.hidden = false;
      if (!r.ok) { if (st) { st.textContent = r.error === 'not-found' ? '⚠️ הצימוד בוטל או שהאירוע נמחק: סורקים QR חדש מהסטודיו' : '📶 אין חיבור לשרת'; st.className = 'mr-stat bad'; } return r; }
      info = r; if (st) { st.textContent = '🟢 ' + (r.title || 'האירוע') + (r.open === false ? ' · סגור' : ''); st.className = 'mr-stat'; }
      return r;
    });
  }
  if (BOOTH) {
    boothInfo().then(function (r) {
      if (!r.ok || !r.frame) return;
      L.base.then(function (u) { return fetch(u + '/frame-live-img?e=' + B.e + '&fr=1&v=' + B.bk + '&t=' + (r.frameAt || 0)); }).then(function (res) { if (!res.ok) throw new Error(res.status); return res.blob(); })
        .then(function (bl) { var im = new Image(); im.onload = function () { W = im.naturalWidth; H = im.naturalHeight; hole = holeOf(im); cv.width = W; cv.height = H; over = im; }; im.src = URL.createObjectURL(bl); })
        .catch(function () { /* no frame: the photo alone */ });
    });
    setInterval(boothInfo, 60000);
    /* the screen stays on, and the first touch makes it full screen */
    var wl = null; function wake() { if (navigator.wakeLock && document.visibilityState === 'visible') navigator.wakeLock.request('screen').then(function (l) { wl = l; }, function () {}); }
    wake(); document.addEventListener('visibilitychange', wake);
    document.addEventListener('pointerdown', function fs() { document.removeEventListener('pointerdown', fs); var el = document.documentElement; if (el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen().catch(function () {}); });
  }

  /* the camera and the live person cut (MediaPipe, shipped with the site) */
  var camQ = BOOTH ? Object.assign({ width: { ideal: 3840 }, height: { ideal: 2160 } }, /^(user|environment)$/.test(SET.cam || 'user') ? { facingMode: SET.cam || 'user' } : { deviceId: { exact: SET.cam } })
    : { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } };
  navigator.mediaDevices.getUserMedia({ video: camQ, audio: false }).catch(function (e) {
    if (BOOTH && SET.cam && !/^(user|environment)$/.test(SET.cam)) return navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 3840 }, height: { ideal: 2160 } }, audio: false });   /* the chosen camera is gone */
    throw e;
  }).then(function (st) {
    video.srcObject = st; video.muted = true; video.playsInline = true; return video.play();
  }).then(function () {
    if (BOOTH) { $('bar').hidden = false; chips(); requestAnimationFrame(loop); msg(''); }
    msg(BOOTH ? '' : 'טוען את הקסם…');
    var MP = new URL('vendor/mediapipe', location.href).href;
    return import(MP + '/vision_bundle.mjs').then(function (m) { return m.FilesetResolver.forVisionTasks(MP + '/wasm').then(function (fs) {
      var opt = function (d) { return { baseOptions: { modelAssetPath: new URL('models/selfie_segmenter.tflite', location.href).href, delegate: d }, runningMode: 'VIDEO', outputConfidenceMasks: true, outputCategoryMask: false }; };
      return m.ImageSegmenter.createFromOptions(fs, opt('GPU')).catch(function () { return m.ImageSegmenter.createFromOptions(fs, opt('CPU')); });
    }); });
  }).then(function (s) { seg = s; if (BOOTH) return; msg(''); $('bar').hidden = false; chips(); requestAnimationFrame(loop); })
    .catch(function (e) { msg(String(e && e.name) === 'NotAllowedError' ? 'צריך לאשר גישה למצלמה.' : 'המצלמה או רכיב הקסם לא נטענו (' + ((e && e.message) || '') + ').'); if (video.srcObject) { $('bar').hidden = false; chips(); requestAnimationFrame(loop); } });

  function chips() {
    $('bgs').innerHTML = BGS.map(function (b) { return '<button data-bg="' + b[0] + '"' + (b[0] === bg ? ' class="on"' : '') + '>' + b[1] + '</button>'; }).join('');
  }
  $('bgs').addEventListener('click', function (e) {
    var b = e.target.closest('[data-bg]'); if (!b) return;
    if (b.dataset.bg === 'own') return $('bgfile').click();
    bg = b.dataset.bg; chips();
  });
  $('bgfile').addEventListener('change', function () { var f = this.files[0]; if (!f) return; var i = new Image(); i.onload = function () { bgImg = i; bg = 'own'; chips(); }; i.src = URL.createObjectURL(f); });

  /* the video, cover-fitted into the frame's window; mirrored on the screen like a mirror, straight in the photo */
  function cover(x, w, h, mirror) {
    var vw = video.videoWidth || 4, vh = video.videoHeight || 3, s = Math.max(w / vw, h / vh), dw = vw * s, dh = vh * s;
    x.save(); if (mirror) { x.translate(hole.x * 2 + w, 0); x.scale(-1, 1); }
    x.drawImage(video, hole.x + (w - dw) / 2, hole.y + (h - dh) / 2, dw, dh); x.restore();
  }
  function backdrop(x, t, mirror) {
    var w = hole.w, h = hole.h;
    if (bg === 'real' || bg === 'blur') { x.save(); if (bg === 'blur') x.filter = 'blur(' + Math.round(w / 45) + 'px)'; cover(x, w, h, mirror); x.restore(); return; }
    if (bg === 'own' && bgImg) { var s = Math.max(w / bgImg.width, h / bgImg.height); x.drawImage(bgImg, hole.x + (w - bgImg.width * s) / 2, hole.y + (h - bgImg.height * s) / 2, bgImg.width * s, bgImg.height * s); return; }
    var g = x.createLinearGradient(hole.x, hole.y, hole.x, hole.y + h);
    if (bg === 'night') { g.addColorStop(0, '#0b1030'); g.addColorStop(1, '#2a1f45'); } else if (bg === 'pastel') { g.addColorStop(0, '#fde2e4'); g.addColorStop(1, '#cddafd'); } else { g.addColorStop(0, '#2a1d0e'); g.addColorStop(1, '#6b4a1e'); }
    x.fillStyle = g; x.fillRect(hole.x, hole.y, w, h);
    x.save(); x.globalCompositeOperation = bg === 'pastel' ? 'source-over' : 'screen';
    dots.forEach(function (o) {
      var px = hole.x + o.x * w, py = hole.y + (((o.y - t * o.s) % 1 + 1) % 1) * h, r = o.r * Math.min(w, h), a = 0.35 + 0.35 * Math.sin(t * 3 + o.ph);
      var gr = x.createRadialGradient(px, py, 0, px, py, r), c = bg === 'night' ? '200,215,255' : bg === 'pastel' ? '255,255,255' : '255,220,150';
      gr.addColorStop(0, 'rgba(' + c + ',' + a + ')'); gr.addColorStop(1, 'rgba(' + c + ',0)'); x.fillStyle = gr; x.beginPath(); x.arc(px, py, r, 0, 6.29); x.fill();
    });
    x.restore();
  }
  /* the person, cut by the live mask */
  function person(x, mirror) {
    var w = hole.w, h = hole.h, pc = document.createElement('canvas'); pc.width = W; pc.height = H;
    var p = pc.getContext('2d'); cover(p, w, h, mirror);
    var vw = video.videoWidth || 4, vh = video.videoHeight || 3, s = Math.max(w / vw, h / vh), dw = vw * s, dh = vh * s;
    p.globalCompositeOperation = 'destination-in'; p.save(); if (mirror) { p.translate(hole.x * 2 + w, 0); p.scale(-1, 1); }
    p.filter = 'blur(2px)'; p.drawImage(maskC, hole.x + (w - dw) / 2, hole.y + (h - dh) / 2, dw, dh); p.restore();
    x.drawImage(pc, 0, 0);
  }
  function compose(x, t, mirror, withFrame) {
    x.clearRect(0, 0, W, H); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
    x.save(); x.beginPath(); x.rect(hole.x, hole.y, hole.w, hole.h); x.clip();
    backdrop(x, t, mirror);
    if (bg !== 'real' && seg) person(x, mirror); else if (bg !== 'real') cover(x, hole.w, hole.h, mirror);
    x.restore();
    if (withFrame && over && over.complete) x.drawImage(over, 0, 0, W, H);
  }
  function loop(now) {
    if (shot) return;
    if (seg && video.readyState >= 2 && bg !== 'real') {
      try {
        var r = seg.segmentForVideo(video, now), m = r.confidenceMasks[0], mw = m.width, mh = m.height, f = m.getAsFloat32Array();
        if (maskC.width !== mw) { maskC.width = mw; maskC.height = mh; }
        var mx = maskC.getContext('2d'), id = mx.createImageData(mw, mh);
        for (var i = 0; i < f.length; i++) { var v = Math.max(0, Math.min(1, (f[i] - 0.25) / 0.5)); id.data[i * 4 + 3] = v * 255; }
        mx.putImageData(id, 0, 0); if (r.close) r.close();
      } catch (e) { /* a dropped frame */ }
    }
    compose(ctx, (now - t0) / 1000, !BOOTH || SET.mirror !== false, true);
    requestAnimationFrame(loop);
  }

  /* 3-2-1, the flash, and the photo (without the frame: the station puts the event's design on it, like every guest photo) */
  $('shoot').addEventListener('click', function () {
    $('bar').hidden = true; var n = BOOTH ? (Number(SET.count) || 3) : 3, c = $('count');
    (function tick() {
      if (n === 0) {
        c.hidden = true; var f = $('flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
        var out = document.createElement('canvas');
        if (BOOTH && bg === 'real' && video.videoWidth) {
          /* the camera's own pixels, cut to the frame's window (a 4K camera gives about 1600×2160 for a magnet): sharp in print */
          var vw = video.videoWidth, vh = video.videoHeight, sc = Math.max(hole.w / vw, hole.h / vh), cw = Math.round(hole.w / sc), ch = Math.round(hole.h / sc);
          out.width = cw; out.height = ch; out.getContext('2d').drawImage(video, (vw - cw) / 2, (vh - ch) / 2, cw, ch, 0, 0, cw, ch);
        } else { out.width = hole.w; out.height = hole.h; var ox = out.getContext('2d'); ox.translate(-hole.x, -hole.y); compose(ox, (performance.now() - t0) / 1000, false, false); }
        shot = out; shot0 = out; look = 'none'; looks(); idle();
        ctx.save(); ctx.drawImage(out, hole.x, hole.y); if (over && over.complete) ctx.drawImage(over, 0, 0, W, H); ctx.restore();
        $('after').hidden = false; return;
      }
      c.hidden = false; c.textContent = n; c.style.animation = 'none'; void c.offsetWidth; c.style.animation = ''; n--; setTimeout(tick, 900);
    })();
  });
  /* after the photo: real edits on it before it goes to print (the funny effects on the faces, and the built-in AI styles) */
  var shot0 = null, look = 'none', working = false;
  var LOOKS = [['none', '✨ כמו שזה']].concat((window.FS && FS.FUN_FX) || []).concat([['anime', '🌸 אנימה'], ['candy', '🍬 פופ צבעוני'], ['rain', '🌧️ ציור גשם'], ['mosaic', '🔷 פסיפס']]);
  function looks() { $('looks').innerHTML = LOOKS.map(function (l) { return '<button type="button" data-look="' + l[0] + '"' + (l[0] === look ? ' class="on"' : '') + '>' + l[1] + '</button>'; }).join(''); }
  function showShot() { ctx.save(); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.drawImage(shot, hole.x, hole.y, hole.w, hole.h); if (over && over.complete) ctx.drawImage(over, 0, 0, W, H); ctx.restore(); }
  $('looks').addEventListener('click', function (e) {
    var b = e.target.closest('[data-look]'); if (!b || working || !shot0) return;
    var id = b.dataset.look; look = id; looks();
    if (id === 'none') { shot = shot0; showShot(); return; }
    working = true; $('send').disabled = true; msg('✨ מעצב…');
    var job = FS.funFx && FS.FUN_FX.some(function (x) { return x[0] === id; }) ? FS.funFx(id, shot0)
      : FS.offlineStyleCanvas(id, shot0, 1100).then(function (c) { var o = document.createElement('canvas'); o.width = shot0.width; o.height = shot0.height; var x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, o.width, o.height); return o; });
    job.then(function (c) { shot = c; showShot(); msg(''); }, function (er) { look = 'none'; looks(); shot = shot0; showShot(); msg(FS.funFxMsg ? FS.funFxMsg(er) : 'העיצוב לא הצליח'); setTimeout(function () { msg(''); }, 2500); })
      .then(function () { working = false; $('send').disabled = false; });
  });
  var idleT = 0; function idle() { clearTimeout(idleT); if (BOOTH) idleT = setTimeout(function () { if (shot && !$('after').hidden) $('again').click(); }, 60000); }
  $('after').addEventListener('pointerdown', idle);
  /* the last photos sent and where they are: in the queue, printing, printed (the station on the computer) */
  function strip() {
    var el = $('bq'); if (!el) return;
    el.innerHTML = sent.map(function (x) { return '<span title="' + (x.st === 'printed' ? 'הודפס' : x.st === 'claimed' ? 'בהדפסה' : 'בתור') + '">' + (x.st === 'printed' ? '✅' : x.st === 'claimed' ? '🖨️' : '⏳') + '</span>'; }).join('');
    el.hidden = !sent.length;
  }
  if (BOOTH) setInterval(function () {
    var open = sent.filter(function (x) { return x.st !== 'printed'; }); if (!open.length) return;
    L.call({ action: 'guest-status', e: B.e, k: B.bk, items: open.map(function (x) { return { id: x.id, gk: x.gk }; }) }).then(function (r) {
      if (!r.ok) return; (r.items || []).forEach(function (it) { sent.forEach(function (x) { if (x.id === it.id) x.st = it.st; }); }); strip();
    });
  }, 5000);
  /* ⚙️ the booth's settings, for the photographer: hold the gear 1.5 seconds (a guest's tap does nothing) */
  if (BOOTH) {
    var gear = $('bset'), holdT = 0;
    gear.hidden = false;
    gear.addEventListener('pointerdown', function () { holdT = setTimeout(openSet, 1500); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { gear.addEventListener(ev, function () { clearTimeout(holdT); }); });
  }
  function openSet() {
    var pnl = $('bpanel'), esc = L.esc;
    (navigator.mediaDevices.enumerateDevices ? navigator.mediaDevices.enumerateDevices() : Promise.resolve([])).then(function (ds) {
      var cams = ds.filter(function (d) { return d.kind === 'videoinput'; });
      var prods = (info && info.products) || [];
      pnl.innerHTML = '<h3>⚙️ הגדרות עמדת הצילום</h3>' +
        '<label>מצלמה<select id="bs-cam"><option value="user">קדמית (סלפי)</option><option value="environment">אחורית (איכות גבוהה יותר)</option>' + cams.map(function (c, i) { return '<option value="' + esc(c.deviceId) + '">' + esc(c.label || 'מצלמה ' + (i + 1)) + '</option>'; }).join('') + '</select></label>' +
        '<label>ספירה לאחור<select id="bs-count"><option value="3">3 שניות</option><option value="5">5 שניות</option><option value="10">10 שניות</option></select></label>' +
        '<label class="chk"><input type="checkbox" id="bs-mirror"> המסך כמו מראה (התמונה עצמה תמיד ישרה)</label>' +
        (prods.length > 1 ? '<label>מה מדפיסים<select id="bs-prod">' + prods.map(function (x) { return '<option value="' + esc(x.id) + '">' + esc(x.name) + '</option>'; }).join('') + '</select></label>' : '') +
        '<p class="mr-stat">' + esc(info ? '🟢 מחובר: ' + (info.title || '') : '📶 לא מחובר') + ' · נשלחו מהטאבלט: ' + sent.length + '</p>' +
        '<div class="row"><button type="button" id="bs-save" class="mr-send">שמירה</button><button type="button" id="bs-close">סגירה</button><button type="button" id="bs-unpair">ניתוק מהאירוע</button></div>';
      $('bs-cam').value = SET.cam || 'user'; if (!$('bs-cam').value) $('bs-cam').value = 'user';
      $('bs-count').value = String(SET.count || 3); $('bs-mirror').checked = SET.mirror !== false; if ($('bs-prod')) $('bs-prod').value = SET.product || prods[0].id;
      pnl.hidden = false;
      $('bs-close').onclick = function () { pnl.hidden = true; };
      $('bs-save').onclick = function () {
        var camWas = SET.cam;
        SET = { cam: $('bs-cam').value, count: Number($('bs-count').value) || 3, mirror: $('bs-mirror').checked, product: $('bs-prod') ? $('bs-prod').value : '' }; lss(SETK, SET);
        if (camWas !== SET.cam) location.reload(); else pnl.hidden = true;
      };
      $('bs-unpair').onclick = function () { if (!confirm('לנתק את הטאבלט מהאירוע? כדי לחבר שוב סורקים את ה־QR מהסטודיו.')) return; lss(PAIR, null); location.replace('mirror.html?booth=1'); };
    });
  }
  $('again').addEventListener('click', function () { shot = null; shot0 = null; look = 'none'; $('after').hidden = true; $('bar').hidden = false; requestAnimationFrame(loop); });
  $('send').addEventListener('click', function () {
    var b = this; b.disabled = true; b.textContent = 'שולח…';
    var data = '';
    [2400, 2000, 1600].some(function (Lm) {
      var k = Math.min(1, Lm / Math.max(shot.width, shot.height)), c = document.createElement('canvas'); c.width = Math.round(shot.width * k); c.height = Math.round(shot.height * k);
      var x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(shot, 0, 0, c.width, c.height);
      return [0.92, 0.86, 0.8].some(function (q) { data = c.toDataURL('image/jpeg', q); return data.length < 1650000; });
    });
    var body = BOOTH ? { action: 'booth-up', e: B.e, bk: B.bk, img: data.split(',')[1], product: SET.product || '' } : { action: 'guest-up', e: L.e, k: L.k, img: data.split(',')[1], name: '🪞 מראה קסם' };
    L.call(body).then(function (r) {
      b.disabled = false; b.textContent = '✔ להדפסה';
      if (!r.ok) { msg(r.error === 'not-found' && BOOTH ? 'הצימוד לאירוע בוטל: סורקים QR חדש מהסטודיו.' : L.msg(r)); return; }
      if (BOOTH && r.id) { sent.unshift({ id: r.id, gk: r.gk, st: 'new' }); sent = sent.slice(0, 6); strip(); }
      msg('✨ המגנט בדרך להדפסה!'); setTimeout(function () { msg(''); $('again').click(); }, 2500);
    });
  });
})();
