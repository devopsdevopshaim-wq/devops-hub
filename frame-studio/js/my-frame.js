/* The customer designs the event's frame alone (v289, my-frame.html?k=<the studio's link key>#n=<name>&p=<phone>).
   1. picks a frame from the studio's library, by category; 2. on a 10×15 page (300 dpi: 1181×1772, or lying) adds words
   anywhere: drag, a corner handle for size and turn, two fingers, fonts, colours; also a picture or a logo; 3. details, an
   approval, and it goes to the studio (cloudflare/src/framelink.mjs) under the customer's name.
   The work is kept in this browser until sent, and the same browser can send a fix. Hebrew and English. */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); }, Q = new URLSearchParams(location.search), H = new URLSearchParams(location.hash.slice(1));
  var K = Q.get('k') || '', EN = Q.get('lang') === 'en' || (!Q.get('lang') && !/^(he|iw|ar)/i.test(navigator.language || 'he')), SK = 'my-frame-' + K.slice(0, 12);
  if (EN) { document.documentElement.lang = 'en'; document.documentElement.dir = 'ltr'; }
  var T = EN ? {
    s1: '1. Frame', s2: '2. Words', s3: '3. Send', load: 'Opening the frames…', pickH: 'Choose a frame for your event', pickP: 'You add your own words in the next step.', all: 'All', none: 'There are no frames here yet. Please ask the studio.',
    bad: 'This link no longer works. Please ask the studio for a new one.', net: 'No connection. Check the internet and reload the page.', tip: 'Drag words to move them. Drag the round handle to resize and turn.', add: '＋ Add words', pic: 'Add a picture or logo', undo: 'Undo', text: 'Words', font: 'Font', color: 'Colour',
    bold: 'Bold', edge: 'Outline', shadow: 'Shadow', arc: 'Curve', size: 'Size', rot: 'Turn', mid: 'Centre', dup: 'Duplicate', del: 'Delete', back1: 'Another frame', ph: 'Try with my photo', next: 'Continue', newT: 'Your words', empty: 'Add some words first.',
    sendH: 'Approve and send', name: 'Full name', phone: 'Phone', mail: 'Email (optional)', date: 'Event date', note: 'A note to the studio (optional)', ok: 'I checked the names, the date and the spelling. I approve this design, and sending it with my details to the studio for my event.',
    back2: 'Back to editing', send: 'Approve and send', sending: 'Sending…', eName: 'Please write your name.', ePhone: 'Please write a full phone number.', eMail: 'The email address does not look right.', eOk: 'Please tick that you checked and approve.', eCard: 'Please do not write a card number here.', eFail: 'It was not sent. Your design is kept here, please try again.', eRate: 'Too many attempts. Please try again in an hour.', priv: 'Privacy',
    doneH: 'Your frame was sent', doneP: 'The studio got it and will contact you if anything is needed. Reference: ', save: 'Save the picture', again: 'Fix something', sample: 'Your photo here', abc: 'Abc 123', out: 'Part of the words is close to the edge and may be cut in print.'
  } : {
    s1: '1. מסגרת', s2: '2. כיתוב', s3: '3. שליחה', load: 'פותחים את המסגרות…', pickH: 'בוחרים מסגרת לאירוע', pickP: 'את הכיתוב שלכם מוסיפים בשלב הבא.', all: 'הכול', none: 'עוד אין כאן מסגרות. פנו לסטודיו.',
    bad: 'הקישור הזה כבר לא פעיל. בקשו מהסטודיו קישור חדש.', net: 'אין חיבור. בודקים את האינטרנט וטוענים שוב את הדף.', tip: 'גוררים כיתוב כדי להזיז. הידית העגולה משנה גודל וסיבוב.', add: '＋ הוספת כיתוב', pic: 'הוספת תמונה או לוגו', undo: 'ביטול פעולה', text: 'הכיתוב', font: 'גופן', color: 'צבע',
    bold: 'מודגש', edge: 'קו מתאר', shadow: 'צל', arc: 'קשת', size: 'גודל', rot: 'סיבוב', mid: 'למרכז', dup: 'שכפול', del: 'מחיקה', back1: 'מסגרת אחרת', ph: 'לנסות עם תמונה שלי', next: 'המשך', newT: 'הכיתוב שלכם', empty: 'מוסיפים קודם כיתוב.',
    sendH: 'אישור ושליחה', name: 'שם מלא', phone: 'טלפון', mail: 'מייל (לא חובה)', date: 'תאריך האירוע', note: 'הערה לסטודיו (לא חובה)', ok: 'בדקתי את השמות, התאריך והאיות. אני מאשר/ת את העיצוב, ואת שליחתו עם הפרטים שלי לסטודיו לצורך האירוע.',
    back2: 'חזרה לעריכה', send: 'אישור ושליחה', sending: 'שולחים…', eName: 'כותבים שם.', ePhone: 'כותבים מספר טלפון מלא.', eMail: 'כתובת המייל לא נראית תקינה.', eOk: 'מסמנים שבדקתם ושאתם מאשרים.', eCard: 'לא כותבים כאן מספר כרטיס אשראי.', eFail: 'זה לא נשלח. העיצוב שמור כאן, נסו שוב.', eRate: 'יותר מדי ניסיונות. נסו שוב בעוד שעה.', priv: 'פרטיות',
    doneH: 'המסגרת נשלחה', doneP: 'הסטודיו קיבל אותה וייצור קשר אם צריך משהו. מספר לבירור: ', save: 'שמירת התמונה', again: 'לתקן משהו', sample: 'כאן התמונה שלכם', abc: 'אבג 123', out: 'חלק מהכיתוב קרוב לקצה ועלול להיחתך בהדפסה.'
  };
  [['#load-t', 'load'], ['#pick-h', 'pickH'], ['#pick-p', 'pickP'], ['#tip', 'tip'], ['#add', 'add'], ['#pic-l span', 'pic'], ['#undo', 'undo'], ['#l-text', 'text'], ['#l-font', 'font'], ['#l-color', 'color'], ['#bold', 'bold'], ['#edge', 'edge'], ['#shadow', 'shadow'], ['#arc', 'arc'], ['#l-size', 'size'], ['#l-rot', 'rot'], ['#mid', 'mid'], ['#dup', 'dup'], ['#del', 'del'], ['#back1', 'back1'], ['#ph-l span', 'ph'], ['#next', 'next'], ['#send-h', 'sendH'], ['#l-name', 'name'], ['#l-phone', 'phone'], ['#l-mail', 'mail'], ['#l-date', 'date'], ['#l-note', 'note'], ['#l-ok', 'ok'], ['#back2', 'back2'], ['#send', 'send'], ['#l-priv', 'priv'], ['#done-h', 'doneH'], ['#save', 'save'], ['#again', 'again'], ['[data-s=pick]', 's1'], ['[data-s=edit]', 's2'], ['[data-s=send]', 's3']].forEach(function (x) { $(x[0]).textContent = T[x[1]]; });
  document.title = T.pickH;

  /* Hebrew fonts from Google Fonts (all with Hebrew letters): [family, heavier weight or 0] */
  var FONTS = [['Heebo', 800], ['Gveret Levin', 0], ['Solitreo', 0], ['Amatic SC', 700], ['Frank Ruhl Libre', 700], ['Bellefair', 0], ['Suez One', 0], ['Secular One', 0], ['Karantina', 700], ['Playpen Sans Hebrew', 700], ['Fredoka', 600], ['Varela Round', 0], ['Noto Serif Hebrew', 700], ['Noto Rashi Hebrew', 700], ['David Libre', 700], ['Bona Nova SC', 700], ['Miriam Libre', 700], ['Rubik', 800], ['Assistant', 700], ['Alef', 700], ['IBM Plex Sans Hebrew', 700], ['M PLUS Rounded 1c', 800], ['Cardo', 0], ['Tinos', 700], ['Handjet', 700], ['Rubik Bubbles', 0], ['Rubik Doodle Shadow', 0], ['Rubik Gemstones', 0], ['Rubik Wet Paint', 0], ['Rubik Spray Paint', 0], ['Rubik Dirt', 0], ['Rubik Vinyl', 0], ['Rubik Marker Hatch', 0], ['Rubik 80s Fade', 0]];
  var COLORS = ['#2B2420', '#FFFFFF', '#B8904F', '#E3C27A', '#8C8C8C', '#7A1F2B', '#C2566B', '#E9A7B4', '#1F3A5F', '#4F86B8', '#2F5D46', '#8FAE8B', '#6A4A8C', '#D9732F'];
  var fontsOn = false;
  function loadFonts() {
    if (fontsOn) return; fontsOn = true;
    FONTS.slice(1).forEach(function (f) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=' + f[0].replace(/ /g, '+') + (f[1] ? ':wght@400;' + f[1] : '') + '&display=swap'; l.onload = function () { FONT_V++; draw(); }; document.head.appendChild(l); });
  }
  var FONT_V = 0;
  function fontReady(L) { var s = weight(L) + ' 40px "' + L.font + '"'; return document.fonts && document.fonts.load ? Promise.race([document.fonts.load(s, L.text || 'אב'), new Promise(function (ok) { setTimeout(ok, 6000); })]).catch(function () {}) : Promise.resolve(); }
  function weight(L) { var f = FONTS.filter(function (x) { return x[0] === L.font; })[0]; return L.bold && f && f[1] ? f[1] : 400; }

  /* ---------- the server ---------- */
  var base = window.FS_API ? Promise.resolve(window.FS_API) : fetch('../portfolio/api.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : {}; }).then(function (j) { var b = String((j && j.base) || '').replace(/\/+$/, ''); return /^https:\/\/[\w.-]+$/.test(b) ? b : 0; }).catch(function () { return 0; }).then(function (b) { return b || 'https://spider-auth.devopsdevopshaim.workers.dev'; });
  function call(action, data) {
    return base.then(function (u) { return fetch(u + '/frame-link', { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(Object.assign({ action: action, k: K }, data || {})) }); })
      .then(function (r) { return r.json(); }).catch(function () { return { ok: false, error: 'offline' }; });
  }

  /* ---------- the state: the frame, the layers (sizes are shares of the page, so they fit any drawing size) ---------- */
  var LIB = null, D = null, frameIm = null, photo = null, hole = null, sel = -1, hist = [], images = {}, cat = '';
  function sidNew() { var a = new Uint8Array(16); crypto.getRandomValues(a); return Array.from(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function keep() { try { localStorage.setItem(SK, JSON.stringify(D)); } catch (e) { /* a big picture: the design stays in this page only */ } }
  function snap() { hist.push(JSON.stringify(D.layers)); if (hist.length > 40) hist.shift(); }
  function step(n) { ['load', 'pick', 'edit', 'send', 'done'].forEach(function (x) { $('#s-' + x).classList.toggle('on', x === n); }); document.querySelectorAll('#steps li').forEach(function (l) { l.classList.toggle('on', l.dataset.s === n); }); window.scrollTo(0, 0); }
  function img(src) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = src; }); }
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; }
  function dim() { return D && D.land ? [1772, 1181] : [1181, 1772]; }

  /* the frame's see-through window (from a small copy), for the sample photo behind it; null when the frame is a full page */
  function findHole(im) {
    var w = 90, h = Math.round(w * im.naturalHeight / im.naturalWidth), c = canvas(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h);
    var d = x.getImageData(0, 0, w, h).data, x0 = w, y0 = h, x1 = 0, y1 = 0, n = 0;
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) if (d[(j * w + i) * 4 + 3] < 60) { n++; x0 = Math.min(x0, i); y0 = Math.min(y0, j); x1 = Math.max(x1, i + 1); y1 = Math.max(y1, j + 1); }
    return n > w * h * 0.03 ? { x: x0 / w, y: y0 / h, w: (x1 - x0) / w, h: (y1 - y0) / h } : null;
  }

  /* ---------- drawing ---------- */
  function lines(L) { return String(L.text || '').split('\n'); }
  function setFont(x, L, W) { var px = L.size / 100 * W; x.font = weight(L) + ' ' + px + 'px "' + L.font + '", Heebo, sans-serif'; return px; }
  var mc = canvas(4, 4).getContext('2d');
  function boxOf(L, W) {
    if (L.t === 'img') { var im = images[L.src], w = L.size / 100 * W; return { w: w, h: im ? w * im.naturalHeight / im.naturalWidth : w }; }
    var px = setFont(mc, L, W), w2 = 0; lines(L).forEach(function (s) { w2 = Math.max(w2, mc.measureText(s || ' ').width); });
    return { w: Math.max(px * 0.6, w2) + px * 0.2, h: lines(L).length * px * 1.2 + (L.arc ? w2 * 0.16 : 0), px: px };
  }
  function ink(hex) { var n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 150 ? '#2B2420' : '#FFFFFF'; }
  function drawLayer(x, L, W, H) {
    var b = boxOf(L, W); x.save(); x.translate(L.x * W, L.y * H); x.rotate(L.r * Math.PI / 180);
    if (L.t === 'img') { var im = images[L.src]; if (im) x.drawImage(im, -b.w / 2, -b.h / 2, b.w, b.h); x.restore(); return; }
    var px = setFont(x, L, W), ls = lines(L); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.direction = /[\u0590-\u05FF\u0600-\u06FF]/.test(L.text) ? 'rtl' : 'ltr';
    function put(s, X, Y) {
      if (L.edge) { x.strokeStyle = ink(L.color); x.lineWidth = px * 0.12; x.strokeText(s, X, Y); }
      if (L.shadow) { x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = px * 0.14; x.shadowOffsetY = px * 0.05; }
      x.fillStyle = L.color; x.fillText(s, X, Y); x.shadowColor = 'transparent';
    }
    ls.forEach(function (s, i) {
      var Y = (i - (ls.length - 1) / 2) * px * 1.2;
      if (!L.arc || s.length < 2) return put(s, 0, Y);
      /* on a curve: the whole line drawn once, laid out in thin upright strips along the arc, so joined letters stay joined */
      var w = x.measureText(s).width + px * 0.4, hh = px * 1.7, k = Math.max(1, Math.abs(x.getTransform().a) || 1), c = canvas(w * 1, hh), y = c.getContext('2d');
      y.font = x.font; y.textAlign = 'center'; y.textBaseline = 'middle'; y.lineJoin = 'round'; y.direction = x.direction; var keepX = x; x = y; put(s, w / 2, hh / 2); x = keepX;
      var R = w / 1.25, st = Math.max(1, w / 240);
      for (var q = 0; q < w; q += st) { var a = (q + st / 2 - w / 2) / R; x.save(); x.translate(Math.sin(a) * R, Y + R - Math.cos(a) * R - w * 0.08); x.rotate(a); x.drawImage(c, q, 0, st + 0.8, hh, -st / 2, -hh / 2, st + 0.8, hh); x.restore(); }
    });
    x.restore();
  }
  function paint(c, W, H, o) {
    var x = c.getContext('2d'); x.clearRect(0, 0, W, H); x.imageSmoothingQuality = 'high';
    if (o.photo && hole) {
      var X = hole.x * W, Y = hole.y * H, w = hole.w * W, h = hole.h * H;
      if (photo && !o.sample) { var s = Math.max(w / photo.naturalWidth, h / photo.naturalHeight), pw = photo.naturalWidth * s, ph = photo.naturalHeight * s; x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip(); x.drawImage(photo, X + (w - pw) / 2, Y + (h - ph) * 0.35, pw, ph); x.restore(); }
      else { var g = x.createLinearGradient(X, Y, X, Y + h); g.addColorStop(0, '#DCD5CA'); g.addColorStop(1, '#BDB3A5'); x.fillStyle = g; x.fillRect(X, Y, w, h); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '600 ' + Math.min(w, h) * 0.075 + 'px Heebo, sans-serif'; x.fillText(T.sample, X + w / 2, Y + h * 0.3); }
    }
    if (frameIm) x.drawImage(frameIm, 0, 0, W, H);
    D.layers.forEach(function (L) { drawLayer(x, L, W, H); });
  }
  var cv = $('#cv'), VW = 0, VH = 0, soon = 0;
  function draw() { if (soon) return; soon = requestAnimationFrame(function () { soon = 0; draw0(); }); }
  function draw0() {
    if (!D || !$('#s-edit').classList.contains('on')) return;
    var d = dim(), small = window.innerWidth <= 860, mw = Math.min($('.stage').clientWidth, 640), mh = window.innerHeight * (small ? 0.44 : 0.8), k = Math.min(mw / d[0], mh / d[1]), dpr = Math.min(2, window.devicePixelRatio || 1);
    VW = d[0] * k; VH = d[1] * k; if (cv.width !== Math.round(VW * dpr)) { cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr); cv.style.width = VW + 'px'; cv.style.height = VH + 'px'; }
    paint(cv, cv.width, cv.height, { photo: true });
    var L = D.layers[sel], x = cv.getContext('2d'); if (L) {
      var b = boxOf(L, cv.width); x.save(); x.translate(L.x * cv.width, L.y * cv.height); x.rotate(L.r * Math.PI / 180); x.strokeStyle = '#B8904F'; x.lineWidth = 1.5 * dpr; x.setLineDash([6 * dpr, 5 * dpr]); x.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h); x.setLineDash([]);
      x.beginPath(); x.arc(b.w / 2, b.h / 2, 9 * dpr, 0, 7); x.fillStyle = '#8F6B2F'; x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2 * dpr; x.stroke(); x.restore();
    }
    $('#tip').textContent = D.layers.some(nearEdge) ? '⚠ ' + T.out : T.tip;
  }
  /* 3 mm from the page's edge: the cut can move that much */
  function nearEdge(L) { if (L.t !== 'text' || !L.text.trim()) return false; var d = dim(), b = boxOf(L, d[0]), a = L.r * Math.PI / 180, w = (Math.abs(Math.cos(a)) * b.w + Math.abs(Math.sin(a)) * b.h) / 2, h = (Math.abs(Math.sin(a)) * b.w + Math.abs(Math.cos(a)) * b.h) / 2, m = 35, px = (b.px || 0) * 0.15; return L.x * d[0] - w + px < m || L.x * d[0] + w - px > d[0] - m || L.y * d[1] - h + px < m || L.y * d[1] + h - px > d[1] - m; }

  /* ---------- moving on the page: one finger drags, the handle or two fingers size and turn ---------- */
  var ptr = {}, act = null;
  function at(e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function local(L, p) { var a = -L.r * Math.PI / 180, x = p.x - L.x * VW, y = p.y - L.y * VH; return { x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) }; }
  function hit(p) { for (var i = D.layers.length - 1; i >= 0; i--) { var b = boxOf(D.layers[i], VW), q = local(D.layers[i], p), g = 8; if (Math.abs(q.x) <= b.w / 2 + g && Math.abs(q.y) <= b.h / 2 + g) return i; } return -1; }
  function lim(L) { L.size = Math.max(L.t === 'img' ? 4 : 2, Math.min(L.t === 'img' ? 100 : 60, L.size)); L.r = Math.round(((L.r + 540) % 360 - 180) * 10) / 10; if (Math.abs(L.r) < 3) L.r = 0; }
  cv.addEventListener('pointerdown', function (e) {
    e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) { /* a synthetic pointer */ } var p = at(e); ptr[e.pointerId] = p; var ids = Object.keys(ptr), L = D.layers[sel];
    if (ids.length === 2 && L) { var a = ptr[ids[0]], b = ptr[ids[1]]; act = { k: 'two', d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x), s: L.size, r: L.r }; return; }
    if (L) { var bb = boxOf(L, VW), q = local(L, p); if (Math.hypot(q.x - bb.w / 2, q.y - bb.h / 2) < 24) { snap(); act = { k: 'h', d: Math.hypot(p.x - L.x * VW, p.y - L.y * VH), a: Math.atan2(p.y - L.y * VH, p.x - L.x * VW), s: L.size, r: L.r }; return; } }
    var i = hit(p); if (i >= 0) { snap(); act = { k: 'm', x: p.x - D.layers[i].x * VW, y: p.y - D.layers[i].y * VH }; } select(i);
  });
  cv.addEventListener('pointermove', function (e) {
    if (!ptr[e.pointerId]) return; var p = ptr[e.pointerId] = at(e), L = D.layers[sel]; if (!act || !L) return;
    if (act.k === 'm') { L.x = Math.max(0, Math.min(1, (p.x - act.x) / VW)); L.y = Math.max(0, Math.min(1, (p.y - act.y) / VH)); if (Math.abs(L.x - 0.5) < 0.012) L.x = 0.5; }
    else { var d, a, ids = Object.keys(ptr); if (act.k === 'two') { if (ids.length < 2) return; var A = ptr[ids[0]], B = ptr[ids[1]]; d = Math.hypot(A.x - B.x, A.y - B.y); a = Math.atan2(B.y - A.y, B.x - A.x); } else { d = Math.hypot(p.x - L.x * VW, p.y - L.y * VH); a = Math.atan2(p.y - L.y * VH, p.x - L.x * VW); }
      L.size = act.s * d / Math.max(1, act.d); L.r = act.r + (a - act.a) * 180 / Math.PI; lim(L); $('#size').value = L.size; $('#rot').value = L.r; }
    draw();
  });
  function up(e) { delete ptr[e.pointerId]; if (!Object.keys(ptr).length) { if (act) keep(); act = null; } else if (act && act.k === 'two') act = null; }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); window.addEventListener('resize', draw);

  /* ---------- the panel ---------- */
  function select(i) {
    sel = i; var L = D.layers[i]; $('#ed').hidden = !L;
    if (L) { var t = L.t === 'text'; $('#ed-text').hidden = !t; $('#text').parentNode.hidden = !t; if (t) { $('#text').value = L.text; } $('#size').max = t ? 40 : 100; $('#size').value = L.size; $('#rot').value = L.r; marks(); }
    draw();
  }
  function marks() { var L = D.layers[sel]; if (!L || L.t !== 'text') return; document.querySelectorAll('#fonts button').forEach(function (b) { b.classList.toggle('on', b.dataset.f === L.font); }); document.querySelectorAll('#colors button').forEach(function (b) { b.classList.toggle('on', b.dataset.c === L.color); }); ['bold', 'edge', 'shadow', 'arc'].forEach(function (k) { $('#' + k).classList.toggle('on', !!L[k]); $('#' + k).setAttribute('aria-pressed', String(!!L[k])); }); var f = FONTS.filter(function (x) { return x[0] === L.font; })[0]; $('#bold').disabled = !(f && f[1]); }
  function edit(fn) { var L = D.layers[sel]; if (!L) return; snap(); fn(L); lim(L); keep(); marks(); draw(); }
  FONTS.forEach(function (f) { var b = document.createElement('button'); b.type = 'button'; b.dataset.f = f[0]; b.textContent = T.abc; b.title = f[0]; b.setAttribute('aria-label', f[0]); b.style.fontFamily = '"' + f[0] + '", Heebo'; b.addEventListener('click', function () { edit(function (L) { L.font = f[0]; }); fontReady(D.layers[sel]).then(draw); }); $('#fonts').appendChild(b); });
  COLORS.forEach(function (c) { var b = document.createElement('button'); b.type = 'button'; b.dataset.c = c; b.style.background = c; b.setAttribute('aria-label', c); b.addEventListener('click', function () { edit(function (L) { L.color = c; }); }); $('#colors').appendChild(b); });
  var any = document.createElement('label'); any.innerHTML = '<input type="color" aria-label="' + T.color + '">'; $('#colors').appendChild(any); any.firstChild.addEventListener('input', function () { var v = this.value.toUpperCase(), L = D.layers[sel]; if (L) { L.color = v; marks(); draw(); keep(); } });
  $('#text').addEventListener('focus', snap); $('#text').addEventListener('input', function () { var L = D.layers[sel]; if (L) { L.text = this.value; draw(); keep(); } });
  ['bold', 'edge', 'shadow', 'arc'].forEach(function (k) { $('#' + k).addEventListener('click', function () { edit(function (L) { L[k] = !L[k]; }); fontReady(D.layers[sel]).then(draw); }); });
  ['size', 'rot'].forEach(function (k) { $('#' + k).addEventListener('pointerdown', snap); $('#' + k).addEventListener('input', function () { var L = D.layers[sel]; if (L) { L[k === 'size' ? 'size' : 'r'] = Number(this.value); draw(); keep(); } }); });
  $('#mid').addEventListener('click', function () { edit(function (L) { L.x = 0.5; }); });
  $('#dup').addEventListener('click', function () { var L = D.layers[sel]; if (!L || D.layers.length >= 20) return; snap(); var c = JSON.parse(JSON.stringify(L)); c.y = Math.min(0.95, c.y + 0.07); D.layers.push(c); keep(); select(D.layers.length - 1); });
  $('#del').addEventListener('click', function () { if (sel < 0) return; snap(); D.layers.splice(sel, 1); keep(); select(-1); });
  $('#undo').addEventListener('click', function () { if (!hist.length) return; D.layers = JSON.parse(hist.pop()); keep(); select(-1); });
  function addText(text, y, size, font) { if (D.layers.length >= 20) return; D.layers.push({ t: 'text', text: text, x: 0.5, y: y, size: size, r: 0, font: font || 'Heebo', color: '#2B2420', bold: false, edge: false, shadow: false, arc: false }); }
  $('#add').addEventListener('click', function () { snap(); addText(T.newT, freeY(), 8); keep(); select(D.layers.length - 1); var t = $('#text'); t.focus(); t.select(); });
  function pick(input, max, type, fn) { var f = input.files[0]; input.value = ''; if (!f) return; var u = URL.createObjectURL(f); img(u).then(function (im) { var k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = canvas(im.naturalWidth * k, im.naturalHeight * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); fn(c.toDataURL(type, 0.9)); }, function () { $('#tip').textContent = T.eFail; }); }
  $('#pic').addEventListener('change', function () { pick(this, 900, 'image/png', function (src) { img(src).then(function (im) { if (D.layers.length >= 20) return; images[src] = im; snap(); D.layers.push({ t: 'img', src: src, x: 0.5, y: 0.5, size: 30, r: 0 }); keep(); select(D.layers.length - 1); }); }); });
  /* the customer's photo is only to see how it looks: it stays in this browser and is not sent */
  $('#ph').addEventListener('change', function () { pick(this, 1400, 'image/jpeg', function (src) { img(src).then(function (im) { photo = im; draw(); }); }); });

  /* ---------- choosing ---------- */
  function library() {
    var cs = LIB.cats; $('#cats').innerHTML = ''; if (cs.length > 1) [''].concat(cs).forEach(function (c) { var b = document.createElement('button'); b.textContent = c || T.all; b.className = c === cat ? 'on' : ''; b.addEventListener('click', function () { cat = c; library(); }); $('#cats').appendChild(b); });
    var box = $('#frames'); box.innerHTML = ''; LIB.frames.filter(function (f) { return !cat || f.cat === cat; }).forEach(function (f) { var b = document.createElement('button'); b.className = 'fr'; b.dataset.id = f.id; var i = new Image(); i.alt = ''; i.src = f.thumb; b.appendChild(i); b.appendChild(document.createTextNode(f.name)); b.addEventListener('click', function () { choose(f); }); box.appendChild(b); });
    if (!LIB.frames.length) $('#pick-p').textContent = T.none;
  }
  /* where new words go: the empty band under the window, else low in the page, each one above the last */
  function freeY() { var end = hole ? hole.y + hole.h : 0, y = hole && end < 0.88 ? (end + 1) / 2 : hole ? end - 0.1 : 0.5; function taken() { return D.layers.some(function (L) { return Math.abs(L.y - y) < 0.07; }); } for (var i = 0; i < 9 && taken(); i++) y -= 0.09; return Math.max(0.1, y); }
  function choose(f) { step('load'); return open(f).then(function (ok) { if (!ok) { step('pick'); $('#pick-p').textContent = T.net; } }); }
  function open(f) {
    return call('fl-frame', { id: f.id }).then(function (r) { return r.ok ? img(r.data) : null; }).then(function (im) {
      if (!im) return false; frameIm = im; hole = findHole(im); hist = [];
      if (!D) { D = { sid: sidNew(), layers: [] }; }
      var fresh = !D.layers.length; D.frame = f.id; D.fname = f.name; D.land = !!f.land;
      if (fresh) { addText(T.newT, freeY(), 8, 'Heebo'); }
      loadFonts(); keep(); step('edit'); return Promise.all(D.layers.map(function (L) { return L.t === 'img' ? img(L.src).then(function (i) { images[L.src] = i; }, function () {}) : fontReady(L); })).then(function () { select(D.layers.length ? 0 : -1); return true; });
    }, function () { return false; });
  }
  $('#back1').addEventListener('click', function () { step('pick'); });

  /* ---------- approving and sending ---------- */
  function render(w, o) { var d = dim(), k = w / Math.max(d[0], d[1]), c = canvas(d[0] * k, d[1] * k); paint(c, c.width, c.height, o); return c; }
  function used() { return D.layers.filter(function (L) { return L.t === 'text' && L.text.trim() && L.text !== T.newT; }); }
  $('#next').addEventListener('click', function () {
    D.layers = D.layers.filter(function (L) { return L.t === 'img' || (L.text.trim() && L.text !== T.newT); }); if (!D.layers.length) { addText(T.newT, 0.5, 8); select(0); $('#tip').textContent = T.empty; return; }
    keep(); Promise.all(D.layers.filter(function (L) { return L.t === 'text'; }).map(fontReady)).then(function () { $('#final').src = render(1100, { photo: true }).toDataURL('image/jpeg', 0.9); step('send'); });
  });
  $('#back2').addEventListener('click', function () { step('edit'); select(-1); });
  $('#name').value = H.get('n') || ''; $('#phone').value = H.get('p') || '';
  function png() { var c = render(1772, {}), u = c.toDataURL('image/png'); [1500, 1250, 1000].forEach(function (w) { if (u.length > 4150000) u = render(w, {}).toDataURL('image/png'); }); return u.split(',')[1]; }
  $('#form').addEventListener('submit', function (e) {
    e.preventDefault(); var v = function (i) { return $('#' + i).value.trim(); }, err = v('name').length < 2 ? ['name', T.eName] : (v('phone').match(/\d/g) || []).length < 9 ? ['phone', T.ePhone] : v('mail') && !/^\S+@\S+\.\S+$/.test(v('mail')) ? ['mail', T.eMail] : !$('#ok').checked ? ['ok', T.eOk] : null;
    $('#err').textContent = err ? err[1] : ''; if (err) { $('#' + err[0]).focus(); return; }
    var b = $('#send'); b.disabled = true; b.textContent = T.sending;
    setTimeout(function () {
      call('fl-send', { sid: D.sid, ok: true, name: v('name'), phone: v('phone'), email: v('mail'), date: v('date'), note: v('note'), website: v('website'), texts: used().map(function (L) { return L.text; }), frameName: D.fname, land: D.land, png: png(), preview: render(1100, { photo: true, sample: true }).toDataURL('image/jpeg', 0.86).split(',')[1] }).then(function (r) {
        b.disabled = false; b.textContent = T.send;
        if (!r.ok) { $('#err').textContent = { 'rate-limited': T.eRate, 'card-number': T.eCard, 'bad-link': T.bad, 'bad-contact': T.ePhone, 'bad-email': T.eMail }[r.error] || T.eFail; return; }
        $('#done-p').textContent = T.doneP + r.ref; step('done');
      });
    }, 30);
  });
  $('#save').addEventListener('click', function () { var a = document.createElement('a'); a.href = render(1772, { photo: true }).toDataURL('image/jpeg', 0.93); a.download = 'my-frame.jpg'; a.click(); });
  $('#again').addEventListener('click', function () { $('#ok').checked = false; step('edit'); select(-1); });

  /* ---------- start ---------- */
  call('fl-open').then(function (r) {
    if (!r.ok) { $('#load-t').textContent = r.error === 'bad-link' ? T.bad : T.net; $('.spin').hidden = true; return; }
    LIB = r; $('#biz').textContent = r.biz || ''; library();
    try { D = JSON.parse(localStorage.getItem(SK) || 'null'); } catch (e) { D = null; } if (D && (!Array.isArray(D.layers) || !D.sid)) D = null;
    var f = D && r.frames.filter(function (x) { return x.id === D.frame; })[0];
    if (f) open(f).then(function (ok) { if (!ok) step('pick'); }); else step('pick');
  });
  window.MYF = { state: function () { return D; }, png: png };
})();
