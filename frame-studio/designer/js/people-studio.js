/* The people studio: a window of the big editor for editing the people in one photo. Seven tools on one picture, a strip of
   every version made, and the result goes back into the design. The work itself is in js/figures.js. */
(function () {
  'use strict';
  var TZ = window.TZ, F = TZ.fig, S = null, box = null, KEY = {};
  function $(s) { return box.querySelector(s); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ic(n) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + (TZ.ICONS[n] || '') + '</svg>'; }
  var TOOLS = [['add', 'plus', 'תמונות'], ['look', 'wand-sparkles', 'עיצובי AI'], ['words', 'pencil', 'עריכה במילים'], ['erase', TZ.ICONS['trash-2'] ? 'trash-2' : 'x', 'מחיקה'], ['lift', 'layers', 'הפרדה'], ['bg', 'image', 'רקע'], ['wide', 'maximize', 'הרחבה'], ['face', 'smile', 'ריטוש פנים']], MARK = { words: 1, erase: 1, lift: 1 };
  var HINT = ['חליפה כחולה כהה', 'שמלת ערב ארוכה באדום', 'זר פרחים לבנים', 'שרשרת פנינים עדינה', 'שיער ארוך וגלי', 'זקן מסודר', 'עניבת פרפר'], BGS = [['#ffffff'], ['#f3efe9'], ['#f4c9c4'], ['#cfe0dc'], ['#1d3f72'], ['#2b1d2b'], ['#fff1e0', '#f1583c'], ['#bfe3e0', '#1f7a8c'], ['#f7d9e3', '#8a4fb0'], ['#f2ead3', '#b8923f']], SCN = ['אולם אירועים מפואר עם נרות', 'גן פרחים בשקיעה', 'חוף ים רגוע בבוקר', 'סטודיו צילום אפור חלק', 'רחוב אבן ירושלמי', 'שמיים עם אורות בוקה זהובים'];
  var SL = [['smooth', 'החלקת עור'], ['light', 'הארת פנים'], ['under', 'עיגולים מתחת לעיניים'], ['eyes', 'חידוד העיניים'], ['teeth', 'הלבנת שיניים']], SHAPES = [['1:1', 'ריבוע', 1], ['4:5', 'פוסט', 0.8], ['9:16', 'סטורי', 0.5625], ['3:2', 'לרוחב', 1.5], ['2:3', 'לאורך', 0.6667], ['16:9', 'מסך', 1.7778]];

  /* what belongs to one photo; everything else in S (the tool, the words, the sliders) is shared by all of them */
  var OWN = ['done', 'lift', 'vs', 'at', 'faces', 'who', 'pts', 'cand', 'ci', 'mask', 'base', 'prep', 'ppl', 'live', 'view'], KEEP = 9, GIF = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
  function fresh(it) { return { done: it.done, lift: it.lift, id: it.id, vs: [{ src: it.src, n: 'המקור' }], at: 0, faces: [], who: -1, pts: [], cand: [], ci: 0, mask: null, base: null, prep: null, ppl: null, live: null, view: null }; }
  function stash() { OWN.forEach(function (k) { S.all[S.cur][k] = S[k]; }); }
  function use(i) { S.cur = i; OWN.forEach(function (k) { S[k] = S.all[i][k]; }); }
  /* any number of photos: only the open one (and the ones being worked on) is held as pixels, a photo of 2000 px takes 16 MB.
     A version is { c: canvas, or b: its file, or src: the photo it came from, t: small picture } */
  function get(v) {
    if (v.c) return Promise.resolve(v.c); if (v.ld) return v.ld; var lim = 2600;
    return (v.ld = (v.b ? F.fromBlob(v.b) : F.load(v.src)).then(function (c) { var k = lim / Math.max(c.width, c.height); v.c = !v.b && k < 1 ? F.to(c, c.width * k, c.height * k) : c; v.ld = null; thumb(v); return v.c; }, function (e) { v.ld = null; throw e; }));
  }
  function pack(p) {
    p.mask = p.base = p.prep = p.ppl = p.live = p.view = null; p.pts = []; p.cand = []; p.faces = []; p.who = -1;
    p.vs.forEach(function (v) { if (!v.c) return; thumb(v); if (v.src || v.b) { v.c = null; return; } var c = v.c, clear = hollow0(c); c.toBlob(function (b) { if (!b) return; v.b = b; v.clear = clear; v.w = c.width; v.h = c.height; if (!S || S.vs !== p.vs) v.c = null; }, clear ? 'image/png' : 'image/jpeg', 0.95); });
  }
  /* a version as a file, at its full size */
  /* what leaves for the device carries the plan's band, like every download of the editor */
  function marked(v) { var h = TZ.host; if (!h || !h.mark) return fileOf(v); return get(v).then(function (c) { var o = F.to(c, c.width, c.height), k = h.mark(o) || o; if (!band0(c, k)) return fileOf(v); return new Promise(function (ok, no) { k.toBlob(function (b) { if (b) ok(b); else no(new Error('size')); }, 'image/jpeg', 0.95); }); }); }
  function band0(a, z) { if (a.width !== z.width || a.height !== z.height) return true; var y = Math.floor(a.height * 0.85), h = a.height - y, A = a.getContext('2d').getImageData(0, y, a.width, h).data, B = z.getContext('2d').getImageData(0, y, a.width, h).data; for (var i = 0; i < A.length; i += 44) if (Math.abs(A[i] - B[i]) > 6) return true; return false; }
  function fileOf(v) { if (v.b) return Promise.resolve(v.b); var had = !!v.c; return get(v).then(function (c) { if (!had && S && S.vs.indexOf(v) < 0) v.c = null; return new Promise(function (ok, no) { c.toBlob(function (b) { if (b) ok(b); else no(new Error('size')); }, hollow0(c) ? 'image/png' : 'image/jpeg', 0.95); }); }); }
  /* what the saving is about: the edited photos, or the ticked ones when nothing was edited yet; with every version made, or the shown one */
  function toSave() { stash(); var E = S.all.filter(function (p) { return p.at || p.vs.length > 1; }); return E.length ? E : picked().map(function (i) { return S.all[i]; }); }
  function wanted() { var L = []; toSave().forEach(function (p) { var i = S.all.indexOf(p) + 1; (S.every ? p.vs.slice(p.vs.length > 1 ? 1 : 0) : [p.vs[p.at]]).forEach(function (v, k) { L.push({ v: v, p: p, name: 'תמונה ' + i + ' - ' + v.n.replace(/[\\/:*?"<>|]/g, ' ').slice(0, 40) + (S.every && p.vs.length > 2 ? ' ' + (k + 1) : '') }); }); }); return L; }
  function filed(L, f, band) { var n = 0, R = []; return L.reduce(function (q, x) { return q.then(function () { TZ.busy('שומר ' + (++n) + ' מתוך ' + L.length + '…'); return (band ? marked : fileOf)(x.v); }).then(function (b) { if (S && x.p.vs !== S.vs && (x.v.b || x.v.src)) x.v.c = null; var o = { name: x.name + (b.type === 'image/png' ? '.png' : '.jpg'), blob: b }; R.push(o); return f && f(o); }); }, Promise.resolve()).then(function () { TZ.busy(); return R; }, function (e) { TZ.busy(); throw e; }); }
  /* a version as the page takes it */
  function out(v) {
    if (!v.c && !v.b) return get(v).then(function () { return out(v); });
    if (v.c) { var clear = hollow0(v.c); return Promise.resolve({ src: clear ? v.c.toDataURL('image/png') : v.c.toDataURL('image/jpeg', 0.95), clear: clear, w: v.c.width, h: v.c.height }); }
    return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok({ src: r.result, clear: v.clear, w: v.w, h: v.h }); }; r.onerror = no; r.readAsDataURL(v.b); });
  }
  /* the edited photos back to their pages, one after another */
  function giveBack(L) { var n = 0; return L.reduce(function (q, p) { return q.then(function () { if (L.length > 3) TZ.busy('שומר ' + (++n) + ' מתוך ' + L.length + '…'); return out(p.vs[p.at]).then(function (o) { return p.done(o.src, o.clear, o.w, o.h); }); }); }, Promise.resolve()).then(function () { TZ.busy(); if (L.length > 1) TZ.ui.pages(); }); }
  /* items: [{src, id, done(src, clear, w, h), lift}]; one photo, or as many as one likes to edit together */
  TZ.openPeople = function (items) {
    if (!box) { box = document.createElement('section'); box.id = 'ps'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'סטודיו אנשים'); document.body.appendChild(box); wire(); }
    var all = items.map(fresh), bad = 0; TZ.busy('פותח את התמונה…');
    return (function first() { return all.length ? get(all[0].vs[0]).catch(function () { all.shift(); bad++; return first(); }) : Promise.resolve(); })().then(function () {
      TZ.busy(); if (!all.length) { TZ.ui.say('התמונה לא נפתחה. נסו תמונה אחרת.', 1); return; }
      S = { all: all, on: all.map(function () { return true; }), cur: 0, back: document.activeElement, tool: 'look', cat: '', q: '', mode: 'click', add: true, brush: 46, text: '', free: '', scene: '', keep: true, quick: S0.quick, rt: { smooth: 0.45, light: 0.25, under: 0.3, eyes: 0.35, teeth: 0.4 }, hp: [], last: 0, seq: 0 }; use(0);
      if (TZ.host && TZ.host.warm) TZ.host.warm(); frame(); box.hidden = false; document.body.classList.add('ps-on'); show(); find(); smalls(); $('.ps-x').focus(); if (bad) TZ.ui.say(bad + ' תמונות לא נפתחו.', 1);
    });
  };
  /* more photos into the open studio */
  function more(items) { if (!S || !items.length) return; items.forEach(function (it) { S.all.push(fresh(it)); S.on.push(true); }); S.hp = []; S.tool = 'look'; show(); smalls(); TZ.ui.say(items.length > 1 ? 'נוספו ' + items.length + ' תמונות. הן מסומנות ומוכנות לעריכה יחד.' : 'התמונה נוספה.'); }
  /* the small pictures of the strip, one after another, so the window keeps answering */
  function smalls() {
    var mine = S; if (mine.sm) return; mine.sm = 1;
    (function next() {
      if (S !== mine) return; var i = mine.all.findIndex(function (p) { return !p.vs[p.at].t && !p.dead; }); if (i < 0) { mine.sm = 0; return; } var p = mine.all[i], v = p.vs[p.at], im = new Image(); im.src = v.src;
      im.decode().then(function () { var k = 160 / Math.max(im.naturalWidth, im.naturalHeight), q = TZ.canvas(im.naturalWidth * k, im.naturalHeight * k), x = q.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, q.width, q.height); v.t = q.toDataURL('image/webp', 0.8); var g = S === mine && $('#ps-a [data-p=open][data-v="' + i + '"] img'); if (g) g.src = v.t; }).catch(function () { p.dead = 1; p.job = 'bad'; }).then(function () { setTimeout(next, 0); });
    })();
  }
  var S0 = { quick: false }; try { S0.quick = localStorage.getItem('tz-ps-quick') === '1'; } catch (e) { /* default */ }
  function many() { return S.all.length > 1; }
  function picked() { return S.all.map(function (p, i) { return i; }).filter(function (i) { return S.on[i]; }); }
  function now() { return S.vs[S.at].c; }
  function close() { if (!S) return; stop(); var b = S.back; S = null; box.hidden = true; box.innerHTML = ''; document.body.classList.remove('ps-on'); F.rest(); if (b && b.isConnected) b.focus(); }
  function stop() { S.seq++; S.all.forEach(function (p) { if (p.job === 'busy') p.job = ''; }); if (S.run) { S.run = 0; if (TZ.host && TZ.host.stop && S.online) TZ.host.stop(); F.rest(); } wait(); photos(); }

  /* ---------- frame ---------- */
  var held = false;
  function frame() {
    box.innerHTML = '<header><button type="button" class="ib ps-x" data-p="close" title="סגירה בלי לשמור" aria-label="סגירה בלי לשמור">' + ic('x') + '</button><h2>סטודיו אנשים</h2><i class="sp"></i><button type="button" class="tb" id="ps-cmp" aria-label="לחיצה ארוכה מציגה את המקור">' + ic('eye') + '<span>המקור</span></button><button type="button" class="main" data-p="tool" data-v="save">' + ic('check') + '<span>שמירה</span></button></header>'
      + '<nav aria-label="כלי הסטודיו">' + TOOLS.map(function (t) { return '<button type="button" data-p="tool" data-v="' + t[0] + '">' + ic(t[1]) + '<span>' + t[2] + '</span></button>'; }).join('') + '</nav><div class="ps-mid"><div id="ps-a" aria-label="תמונות" hidden></div><div id="ps-st"><div id="ps-in"><canvas id="ps-c" role="img" aria-label="התמונה"></canvas><canvas id="ps-m" aria-hidden="true"></canvas><i id="ps-b" hidden></i></div></div><div id="ps-w" role="status" hidden></div><div id="ps-v" aria-label="גרסאות"></div></div><aside id="ps-p"></aside>';
    new ResizeObserver(fit).observe($('#ps-st')); var h = $('#ps-cmp'); held = false; function org() { held = true; var v = S.vs[0]; get(v).then(function (c) { if (S && held && S.vs[0] === v) paint(c, true); }); } h.onpointerdown = org; h.onpointerup = h.onpointerleave = h.onblur = h.onkeyup = function () { held = false; if (S) paint(); }; h.onkeydown = function (e) { if (e.key === ' ' || e.key === 'Enter') org(); };
    var m = $('#ps-m'); m.onpointerdown = down; m.onpointermove = move; m.onpointerup = m.onpointercancel = up; m.onpointerleave = function () { $('#ps-b').hidden = true; };
  }
  function fit() { if (!S) return; var a = $('#ps-st').getBoundingClientRect(), c = S.view || now(), k = Math.min((a.width - 24) / c.width, (a.height - 24) / c.height, 1.6), i = $('#ps-in'); i.style.width = c.width * k + 'px'; i.style.height = c.height * k + 'px'; }
  function paint(c, org) { S.view = c || S.live || now(); var q = $('#ps-c'), v = S.view; q.width = v.width; q.height = v.height; q.getContext('2d').drawImage(v, 0, 0); fit(); $('#ps-m').style.visibility = org ? 'hidden' : ''; }
  function drawMask() {
    var q = $('#ps-m'), m = S.mask, c = now(); var k = Math.min(1, 1280 / Math.max(c.width, c.height)); q.width = c.width * k; q.height = c.height * k; var x = q.getContext('2d'); q.classList.toggle('on', !!MARK[S.tool]); if (!MARK[S.tool]) return;
    if (m) { x.globalAlpha = 0.5; x.drawImage(m, 0, 0, q.width, q.height); x.globalAlpha = 1; }
  }
  function versions() { $('#ps-v').innerHTML = S.vs.map(function (v, i) { return '<button type="button" data-p="ver" data-v="' + i + '" aria-pressed="' + (i === S.at) + '"><img alt="" src="' + thumb(v) + '"><span>' + esc(v.n) + '</span></button>'; }).join(''); var on = $('#ps-v [aria-pressed=true]'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  function show() { S.live = null; paint(); drawMask(); versions(); photos(); panel(); }
  function thumb(v) { if (!v.t && !v.c) return GIF; if (!v.t) { var k = 160 / Math.max(v.c.width, v.c.height); v.t = F.to(v.c, v.c.width * k, v.c.height * k).toDataURL('image/webp', 0.8); } return v.t; }
  /* the photos edited together: a tap opens one, the tick says whether the next edit is for it too */
  function photos() {
    var a = $('#ps-a'), at = a.scrollLeft; a.hidden = false; stash(); var n = picked().length, plus = '<button type="button" class="tb ps-add" data-p="tool" data-v="add">' + ic('plus') + '<span>הוספת תמונות</span></button>'; if (!many()) { a.innerHTML = plus; return; }
    a.innerHTML = '<button type="button" class="tb" data-p="allon">' + (n === S.all.length ? 'ביטול הבחירה' : 'בחירת כולן') + '<small>' + n + ' מתוך ' + S.all.length + '</small></button>' + plus + S.all.map(function (p, i) { return '<div class="' + (i === S.cur ? 'cur ' : '') + (p.job || '') + '"><button type="button" data-p="open" data-v="' + i + '" aria-label="תמונה ' + (i + 1) + '" aria-pressed="' + (i === S.cur) + '"><img alt="" src="' + thumb(p.vs[p.at]) + '"></button><button type="button" class="ck" role="checkbox" data-p="tick" data-v="' + i + '" aria-checked="' + S.on[i] + '" aria-label="לערוך גם את תמונה ' + (i + 1) + '">' + (S.on[i] ? ic('check') : '') + '</button></div>'; }).join(''); a.scrollLeft = at;
  }
  function put(p, c, n) { p.vs.push({ c: c, n: n }); if (p.vs.length > KEEP) p.vs.splice(1, 1); p.at = p.vs.length - 1; }
  function push(c, n) { put(S, c, n); clean(); show(); find(); }
  /* one edit for every ticked photo: AI edits side by side, device edits one after the other. A photo that failed stays ticked, the rest are unticked, so one more tap repeats only the failed ones */
  function batch(t, online, f, name, keep, end) {
    texts(); stash(); var L = picked(), me = ++S.seq, mine = S, done = 0, bad = [], last = '', halt = 0, at = 0, t0 = Date.now(); if (S.run) return; if (!L.length) { TZ.ui.say('סמנו לפחות תמונה אחת למעלה.', 1); return; }
    S.run = 1; S.online = online; function alive() { return S === mine && S.seq === me; } function tell() { wait(t + ' ' + done + ' מתוך ' + L.length); }
    L.forEach(function (i) { S.all[i].job = 'busy'; }); photos(); tell();
    function lane() { if (!alive() || at >= L.length) return Promise.resolve(); var i = L[at++], p = S.all[i]; return new Promise(function (r) { setTimeout(r, 20); }).then(function () { return get(p.vs[p.at]); }).then(function (c) { return f(c, p); }).then(function (c) { if (!alive()) return; done++; tell(); p.job = 'ok'; if (keep) { keep(p, c); if (i !== S.cur) pack(p); } else if (i === S.cur) { put(S, c, name); clean(); stash(); S.live = null; paint(); drawMask(); versions(); } else { put(p, c, name); pack(p); } photos(); }, function (x) { if (!alive()) return; if (window.console) console.warn('people studio: photo ' + (i + 1) + ': ' + (x && x.stack || x)); bad.push(i); last = String(x && x.message || x); p.job = 'bad'; if (i !== S.cur) pack(p); if (online && /^(quota|rate-limited|no-free-tier|offline|limit)/.test(last)) { halt = 1; while (at < L.length) { bad.push(L[at]); S.all[L[at++]].job = ''; } }   /* the same answer waits for every other photo */ photos(); }).then(lane); }
    var n = Math.min(L.length, online ? (TZ.host && TZ.host.lanes ? TZ.host.lanes() : 3) : 1), W = []; for (var i = 0; i < n; i++) W.push(lane());
    return Promise.all(W).then(function () {
      if (!alive()) return; S.run = 0; var took = Math.round((Date.now() - t0) / 1000); wait(); if (bad.length && done) S.on = S.on.map(function (o, i) { return bad.indexOf(i) >= 0; }); if (end && done) { end(done, bad.length); return; } show(); find();
      TZ.ui.say(halt && done ? done + ' תמונות מוכנות, ו־' + bad.length + ' מחכות ונשארו מסומנות. ' + why(last, online) : bad.length ? done + ' תמונות מוכנות, ' + bad.length + ' לא הצליחו ונשארו כמו שהיו. ' + (done ? 'הן מסומנות, ולחיצה נוספת תנסה רק אותן.' : why(last, online)) : done + ' תמונות מוכנות, תוך ' + took + ' שניות.', bad.length ? 1 : 0);
    });
  }
  function clean() { S.pts = []; S.cand = []; S.mask = null; S.ci = 0; S.prep = null; S.ppl = null; }

  /* who is in the photo: small pictures to choose one person by */
  function find() { var c = now(), t = S, at = S.cur; if (c.fcs) { S.faces = c.fcs; panel(); return; } F.faces(c).then(function (l) { c.fcs = l.map(function (f) { var s = Math.max(f.w, f.h) * 1.5, q = TZ.canvas(96, 96); q.getContext('2d').drawImage(c, f.x + f.w / 2 - s / 2, f.y + f.h / 2 - s / 2, s, s, 0, 0, 96, 96); f.pic = q.toDataURL('image/webp', 0.85); return f; }); if (S !== t || S.cur !== at || now() !== c) return; S.faces = c.fcs; if (S.who >= S.faces.length) S.who = -1; panel(); }).catch(function () {}); }
  function whoBox(all) { if (all && many() && picked().length > 1) return ''; if (!S.faces.length || (S.faces.length < 2 && all)) return ''; return '<h3>' + (all ? 'על מי?' : 'בחירת אדם') + '</h3><div class="ps-who">' + (all ? '<button type="button" data-p="who" data-v="-1" aria-pressed="' + (S.who < 0) + '">כולם</button>' : '') + S.faces.map(function (f, i) { return '<button type="button" data-p="' + (all ? 'who' : 'person') + '" data-v="' + i + '" aria-pressed="' + (all && S.who === i) + '" aria-label="אדם ' + (i + 1) + ' משמאל"><img alt="" src="' + f.pic + '"></button>'; }).join('') + '</div>'; }

  /* ---------- the side panel ---------- */
  function b(p, icon, t, o) { o = o || {}; return '<button type="button" class="' + (o.c || 'wide') + '" data-p="' + p + '"' + (o.v != null ? ' data-v="' + esc(o.v) + '"' : '') + (o.off ? ' disabled' : '') + (o.on != null ? ' aria-pressed="' + !!o.on + '"' : '') + '>' + (icon ? ic(icon) : '') + '<span>' + t + '</span></button>'; }
  function chips(p, l, v) { return '<div class="chips">' + l.map(function (x) { return '<button type="button" data-p="' + p + '" data-v="' + esc(x[0]) + '"' + (v != null ? ' aria-pressed="' + (x[0] === v) + '"' : '') + '>' + x[1] + '</button>'; }).join('') + '</div>'; }
  function marker(say) {
    return '<p class="hint">' + say + '</p>' + chips('mode', [['click', 'לחיצה'], ['brush', 'מברשת']], S.mode) + chips('sign', [['1', 'הוספה לסימון'], ['0', 'הורדה מהסימון']], S.add ? '1' : '0') + (S.mode === 'brush' ? '<label class="sl"><span>גודל המברשת</span><input type="range" id="ps-bs" min="10" max="160" value="' + S.brush + '"></label>' : '') + (S.mode === 'click' && S.cand.length > 1 ? '<div class="row">' + b('less', 'minus', 'פחות', { c: 'half', off: S.ci < 1 }) + b('more', 'plus', 'יותר', { c: 'half', off: S.ci >= S.cand.length - 1 }) + '</div>' : '') + whoBox(false) + (S.mask ? b('clear', null, 'ניקוי הסימון') : '');
  }
  var CLOUD = 'התמונה נשלחת לשרת ה־AI של הסטודיו לצורך העיצוב. בתוכנה עם מנוע AI מותקן היא יכולה להישאר במחשב.';
  function panel() {
    if (!S) return; var t = S.tool, h = '', P = $('#ps-p'), ta = P.querySelector('textarea,input[type=text]'), foc = ta === document.activeElement, keep = P.dataset.t === t ? P.scrollTop : 0, on = F.can(); box.querySelectorAll('nav button').forEach(function (x) { x.setAttribute('aria-pressed', x.dataset.v === t); });
    var one = many() ? '<p class="hint"><b>הכלי הזה עובד על התמונה הפתוחה</b>, כי בכל תמונה מסמנים מקום אחר.</p>' : '';
    var no = on ? '' : '<p class="hint">הכלי הזה פועל מתוך אופטימוס.</p>';
    if (t === 'add') { var H = TZ.host ? TZ.host.photos(true) : [], D = TZ.ui.studioRest(S.all.map(function (p) { return p.id; })); h = '<h2>תמונות בסטודיו</h2><p class="hint">מוסיפים כמה תמונות שרוצים, בלי הגבלה, ועורכים את כולן יחד. אחר כך מסמנים למעלה על אילו מהן לעבוד.</p>' + b('addup', 'upload', 'העלאת תמונות מהמכשיר', { c: 'wide main' }) + (D.length ? b('adddoc', 'image', D.length > 1 ? 'כל ' + D.length + ' התמונות האחרות שבעיצוב' : 'התמונה הנוספת שבעיצוב') : '') + (H.length ? '<h3>מתוך אופטימוס</h3><div class="row">' + b('hall', null, S.hp.length === H.length ? 'ביטול הבחירה' : 'בחירת כל ' + H.length, { c: 'half' }) + b('hgo', 'plus', 'הוספה', { c: 'half main', off: !S.hp.length }) + '</div>' + TZ.ui.hostPhotos('hp', S.hp, 'p') : ''); }
    if (t === 'save') { var W = toSave(), V = W.reduce(function (n, p) { return n + Math.max(1, p.vs.length - 1); }, 0), n = S.every ? V : W.length, ed = S.all.some(function (p) { return p.at; });
      h = '<h2>שמירה</h2>' + (W.length ? '<p class="hint">' + (W[0].vs.length > 1 ? (W.length > 1 ? W.length + ' תמונות נערכו.' : 'תמונה אחת נערכה.') : 'עוד לא נערכה תמונה. נשמרות התמונות המסומנות כמו שהן.') + ' הכול נשמר בגודל המלא.</p>' + (V > W.length ? '<label class="chk"><input type="checkbox" id="ps-ev"' + (S.every ? ' checked' : '') + '> לשמור את כל העריכות שעשיתי, ' + V + ' תמונות, ולא רק את האחרונה</label>' : '')
        + (S.share ? b('shr', 'download', 'התמונות מוכנות: לשמור בטלפון', { c: 'wide main' }) : b('savedev', 'download', n > 1 ? 'שמירת ' + n + ' תמונות במכשיר' : 'שמירה במכשיר', { c: 'wide main' }))
        + (TZ.host && TZ.host.take ? b('saveopt', 'plus', n > 1 ? 'הוספת ' + n + ' לאופטימוס, להדפסה' : 'הוספה לאופטימוס, להדפסה') : '') + b('save', 'check', 'שמירה בתוך העיצוב', { off: !ed }) + '<p class="hint">במחשב בוחרים תיקייה, וכל תמונה נשמרת בה כקובץ נפרד. "בתוך העיצוב" מחזיר את התמונות לדפים של העורך.</p>' : '<p class="hint">סמנו למעלה תמונה אחת לפחות.</p>'); }
    if (t === 'look') h = '<h2>עיצובי AI על האנשים</h2>' + no + (many() ? '<p class="hint">' + (picked().length > 1 ? 'העיצוב ייעשה על ' + picked().length + ' התמונות המסומנות יחד.' : 'העיצוב ייעשה על התמונה המסומנת.') + (picked().length > 15 ? ' המכסה החינמית היא כמה עשרות ציורים ביום. אם היא תיגמר באמצע, מה שהוכן נשאר, והשאר יחכו מסומנות.' : '') + '</p>' : '') + whoBox(true) + '<input type="search" id="ps-q" placeholder="חיפוש מתוך ' + F.LOOKS.length + ' עיצובים" aria-label="חיפוש עיצוב" value="' + esc(S.q) + '">' + chips('cat', F.CATS, S.cat) + '<div class="ps-looks" id="ps-l">' + looks(on) + '</div>' + '<label class="chk"><input type="checkbox" id="ps-qk"' + (S.quick ? ' checked' : '') + '> מהיר יותר, פחות חד. להדפסה עדיף כבוי.</label><div></div><h3>במילים שלכם</h3><label class="fld">איך הם ייראו ואיפה?<textarea id="ps-t" rows="3" maxlength="400" placeholder="טייסים משנות השלושים ליד מטוס ישן">' + esc(S.free) + '</textarea></label>' + b('free', 'wand-sparkles', 'עיצוב לפי התיאור', { c: 'wide main', off: !on }) + (F.hollow(now()) ? (on ? b('whole', 'user', 'השלמת הדמות: בלי ידיים של אחרים') : '') : b('splitall', 'layers', group() ? 'כל דמות לשכבה, בכל המסומנות' : 'כל דמות לשכבה נפרדת') + b('cutfig', 'scissors', 'רק הדמויות, בלי רקע')) + '<p class="hint">' + CLOUD + ' הפנים נבדקות מול המקור, ותוצאה לא דומה לא מוחלת.</p>';
    if (t === 'words') h = '<h2>עריכה במילים</h2>' + no + one + marker('סמנו את מה שרוצים לשנות: לחיצה על הבגד, השיער או החפץ. רק המקום המסומן משתנה.') + '<label class="fld">מה יהיה שם במקום?<textarea id="ps-t" rows="3" maxlength="400" placeholder="חליפה כחולה כהה עם חולצה לבנה">' + esc(S.text) + '</textarea></label>' + chips('hint', HINT.map(function (x) { return [x, x]; })) + '<label class="chk"><input type="checkbox" id="ps-k"' + (S.keep ? ' checked' : '') + '> לא לגעת בפנים</label>' + b('words', 'wand-sparkles', 'שינוי המקום המסומן', { c: 'wide main', off: !on }) + '<p class="hint">' + CLOUD + '</p>';
    if (t === 'erase') h = '<h2>מחיקת אנשים וחפצים</h2>' + one + marker('לחצו על מה שמיותר. הרקע שמאחוריו מושלם במכשיר, גם בלי אינטרנט.') + b('erase', 'x', 'מחיקת המסומן', { c: 'wide main', off: !S.mask }) + (on ? b('eraseai', 'wand-sparkles', 'מחיקה והשלמה ב־AI', { off: !S.mask }) + '<p class="hint">כשמישהו חיבק את מי שנמחק, ההשלמה ב־AI מציירת את היד שנחתכה. ' + CLOUD + '</p>' : '');
    if (t === 'lift') h = '<h2>הפרדה לשכבות</h2>' + ((S.faces.length || group()) && !F.hollow(now()) ? b('splitall', 'users', group() ? 'כל הדמויות ב־' + picked().length + ' התמונות המסומנות' : S.faces.length > 1 ? 'כל ' + S.faces.length + ' הדמויות לשכבות נפרדות' : 'הדמות לשכבה נפרדת', { c: 'wide main' }) + '<p class="hint">כל דמות נעשית פריט משלה: מזיזים, מגדילים, מעבירים קדימה ואחורה, ומעצבים אותה לבד ב־AI.</p><h3>או רק חלק אחד</h3>' : '') + marker('לחצו על אדם או חפץ. הוא הופך לפריט נפרד שאפשר להזיז ולהגדיל, והרקע שמאחוריו מושלם.') + b('lift', 'layers', 'הפרדת המסומן', { c: 'wide', off: !S.mask });
    if (t === 'bg') h = '<h2>רקע</h2><p class="hint">האנשים נשארים מהצילום, והרקע מתחלף מאחוריהם.</p>' + b('bgno', 'scissors', 'בלי רקע') + '<h3>טשטוש</h3>' + chips('blur', [['0.12', 'עדין'], ['0.4', 'בינוני'], ['0.9', 'חזק']]) + '<h3>צבע</h3><div class="ps-bg">' + BGS.map(function (g, i) { return '<button type="button" data-p="bgc" data-v="' + i + '" aria-label="רקע ' + (i + 1) + '" style="background:' + (g[1] ? 'linear-gradient(' + g + ')' : g[0]) + '"></button>'; }).join('') + '<label title="צבע אחר"><input type="color" id="ps-col" value="#c5283d" aria-label="צבע אחר"></label></div>' + b('bgup', 'upload', 'תמונה שלי כרקע') + '<h3>מקום חדש מתיאור</h3><label class="fld">איפה הם עומדים?<textarea id="ps-t" rows="2" maxlength="300" placeholder="גן פרחים בשקיעה">' + esc(S.scene) + '</textarea></label>' + chips('scn', SCN.map(function (x) { return [x, x]; })) + b('scene', 'wand-sparkles', 'ציור הרקע', { c: 'wide main' }) + '<p class="hint">לציור הרקע נשלח רק התיאור, לא התמונה.</p>';
    if (t === 'wide') h = '<h2>הרחבת התמונה</h2>' + (group() ? '<p class="hint">ההרחבה תיעשה על ' + picked().length + ' התמונות המסומנות.</p>' : '') + '<p class="hint">מוסיפים מקום מסביב, וה־AI ממשיך את הרקע. האנשים לא נחתכים ולא משתנים.</p><h3>לצורה חדשה</h3>' + chips('shape', SHAPES.map(function (s) { return [s[0], s[1] + ' ' + s[0]]; })) + '<h3>להוסיף מקום</h3>' + chips('side', [['t', 'למעלה'], ['b', 'למטה'], ['l', 'משמאל'], ['r', 'מימין'], ['a', 'מכל הצדדים']]) + '<p class="hint">' + (on ? 'עם אינטרנט ההרחבה מצוירת בשרת ה־AI של הסטודיו. בלי אינטרנט היא נעשית במכשיר, ומתאימה לרקע פשוט.' : 'ההרחבה נעשית במכשיר ומתאימה לרקע פשוט.') + '</p>';
    if (t === 'face') h = '<h2>ריטוש פנים</h2>' + (S.faces.length || group() ? '<p class="hint">נעשה במכשיר, בלי AI שמצייר מחדש. מרקם העור נשמר.</p>' + whoBox(true) + SL.map(function (s) { return '<label class="sl"><span>' + s[1] + '</span><input type="range" min="0" max="100" value="' + Math.round(S.rt[s[0]] * 100) + '" data-rt="' + s[0] + '"><output>' + Math.round(S.rt[s[0]] * 100) + '</output></label>'; }).join('') + b('rtok', 'check', group() ? 'החלה על התמונות המסומנות' : 'החלה', { c: 'wide main', off: !S.live && !group() }) + b('rtno', 'undo-2', 'איפוס') : '<p class="hint">לא נמצאו פנים ברורות בתמונה הזו.</p>');
    P.dataset.t = t; P.innerHTML = h; P.scrollTop = keep; if (t === 'add') TZ.ui.hostThumbs(P); if (foc) { ta = P.querySelector('textarea'); if (ta) { ta.focus(); ta.selectionStart = ta.value.length; } }
  }
  function looks(on) { var q = S.q.trim(), L = F.LOOKS.filter(function (l) { return q ? l.name.indexOf(q) >= 0 : !S.cat || l.cat === S.cat; }); /* the looks with an example come first */ var ex = function (l) { return F.PICS && F.PICS.indexOf(l.id) >= 0 ? 0 : 1; }; L = L.slice().sort(function (a, b) { return ex(a) - ex(b); }); return L.map(function (l) { return '<button type="button" data-p="go" data-v="' + l.id + '"' + (on ? '' : ' disabled') + '><i style="background:linear-gradient(150deg,' + l.c[0] + ',' + l.c[1] + ')">' + (F.PICS && F.PICS.indexOf(l.id) >= 0 ? '<img alt="" loading="lazy" src="people/looks/' + l.id + '.webp">' : '<em aria-hidden="true">' + l.i + '</em>') + '</i><span>' + l.name + '</span></button>'; }).join('') || '<p class="hint">אין עיצוב בשם הזה. אפשר לכתוב אותו למטה במילים.</p>'; }
  function texts() { var t = $('#ps-t'); if (t) S[S.tool === 'look' ? 'free' : S.tool === 'words' ? 'text' : 'scene'] = t.value.trim(); }

  /* ---------- long work ---------- */
  var wT = 0, wI = 0;
  /* the sign in the middle of the picture, with the seconds that passed */
  function wait(t) {
    var w = $('#ps-w'); if (!w) return; box.classList.toggle('wait', !!t); w.hidden = !t; if (!t) { clearInterval(wI); wI = 0; return; }
    if (!w.firstChild) w.innerHTML = '<div class="ps-ring"><i></i><b>0</b><small>שניות</small></div><span></span><button type="button" class="tb" data-p="stop">עצירה</button>';
    w.querySelector('span').textContent = t; if (wI) return; wT = Date.now(); function tell() { var q = $('#ps-w .ps-ring'); if (!S || !q) { clearInterval(wI); wI = 0; return; } var s = Math.floor((Date.now() - wT) / 1000); q.children[1].textContent = s < 60 ? s : Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); q.children[2].textContent = s < 60 ? 'שניות' : 'דקות'; } tell(); wI = setInterval(tell, 250);
  }
  function tick(t) { var me = S && S.seq; return function (p) { if (!S || S.seq !== me) return; wait(p >= 2 ? t : p < 1 ? 'מוריד את מנוע ה־AI, פעם אחת בלבד… ' + Math.round(p * 100) + '%' : t); }; }
  function job(t, online, f, then) {
    if (S.run) return; texts(); var me = ++S.seq, t0 = Date.now(), mine = S; S.run = 1; S.online = online; wait(t);
    return new Promise(function (r) { setTimeout(r, 30); }).then(f).then(function (r) { if (S !== mine || S.seq !== me) return; S.run = 0; wait(); if (online) TZ.ui.say('מוכן, תוך ' + Math.max(1, Math.round((Date.now() - t0) / 1000)) + ' שניות.'); then(r); }, function (x) { if (S !== mine || S.seq !== me) return; S.run = 0; wait(); if (window.console) console.warn('people studio: ' + (x && x.stack || x)); TZ.ui.say(why(String(x && x.message || x), online), 1); });
  }
  function why(m, online) {
    if (m === 'bad-words') return 'את התיאור הזה לא מעצבים. נסו תיאור שמתאים לאירוע משפחתי.'; if (m === 'empty') return 'לא נשאר מקום לשינוי. סמנו אזור גדול יותר, או כבו את "לא לגעת בפנים".'; if (m === 'bad-body') return 'ה־AI צייר יד או זרוע מיותרת, אז התוצאה לא הוחלה. כדאי לנסות שוב.'; if (m === 'none') return 'לא נמצא שם אדם ברור. נסו לסמן במברשת.';
    if (online && TZ.host && TZ.host.why) return TZ.host.why(m).replace('כדאי לנסות שוב, או להדליק "🎯 רק על הדמות".', 'כדאי לנסות שוב.');
    return /^http|size|sha|fetch|network/i.test(m) ? 'מנוע ה־AI לא ירד עד הסוף. בדקו את האינטרנט ונסו שוב.' : 'הפעולה לא הצליחה במכשיר הזה. סגרו תוכנות אחרות ונסו שוב, או השתמשו במחשב.';
  }

  /* ---------- marking ---------- */
  var drag = null;
  function at(e) { var r = $('#ps-m').getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; }
  function down(e) { if (!S || S.run || !MARK[S.tool] || e.button) return; e.preventDefault(); var p = at(e); if (S.mode === 'click') { p.on = S.add && !e.altKey; if (!p.on && !S.pts.length) return; S.pts.push(p); look2(); return; } $('#ps-m').setPointerCapture(e.pointerId); if (!S.mask) S.mask = F.maskFor(now()); drag = p; dab(p, p); }
  function move(e) { if (!S) return; var i = $('#ps-b'); if (MARK[S.tool] && S.mode === 'brush') { var r = $('#ps-in').getBoundingClientRect(); i.hidden = false; i.style.cssText = 'width:' + S.brush + 'px;height:' + S.brush + 'px;left:' + (e.clientX - r.left - S.brush / 2) + 'px;top:' + (e.clientY - r.top - S.brush / 2) + 'px'; } if (drag) { var p = at(e); dab(drag, p); drag = p; } }
  function up() { if (!drag) return; drag = null; S.pts = []; S.cand = []; S.base = null; if (F.size(S.mask) < 0.00003) S.mask = null; drawMask(); panel(); }
  function dab(a, z) { var m = S.mask, x = m.getContext('2d'), R = S.brush / 2 * m.width / $('#ps-m').getBoundingClientRect().width; x.globalCompositeOperation = S.add ? 'source-over' : 'destination-out'; x.strokeStyle = '#c5283d'; x.lineCap = 'round'; x.lineWidth = R * 2; x.beginPath(); x.moveTo(a.x * m.width, a.y * m.height); x.lineTo(z.x * m.width + 0.01, z.y * m.height); x.stroke(); x.globalCompositeOperation = 'source-over'; drawMask(); }
  function look2() { var c = now(), n = S.pts.length, t = 'מזהה מה סומן…'; if (n === 1) S.base = S.mask; job(t, false, function () { return F.pick(c, S.pts, tick(t)); }, function (L) { if (!L.length) { S.pts.pop(); return; } S.cand = L; var best = 0; L.forEach(function (m, i) { if (m.score > L[best].score + 0.02) best = i; }); S.ci = best; useCand(); }); }
  function useCand() { var m = F.fine(now(), S.cand[S.ci]); S.mask = S.base ? F.join(S.base, m) : m; drawMask(); panel(); }

  function figures(c) { if (S.ppl && S.ppl.c === c) return Promise.resolve(S.ppl.m); return F.everyone(c).then(function (m) { if (!m) throw new Error('none'); if (S) S.ppl = { c: c, m: m }; return m; }); }
  /* several ticked, or one ticked that is not the open one */
  function group() { var l = picked(); return many() && (l.length !== 1 || l[0] !== S.cur); }
  function backdrop(bg, n, t) { var c = now(); if (group()) { batch(t || 'מחליף את הרקע:', false, function (c) { return F.everyone(c).then(function (m) { if (!m) throw new Error('none'); return F.backdrop(c, m, bg); }); }, n); return; } job(t || 'מחליף את הרקע…', false, function () { return figures(c).then(function (m) { return F.backdrop(c, m, bg); }); }, function (r) { push(r, n); }); }
  function looked(l, face) { return function (r) { push(r, l + (face ? ' · אדם אחד' : '')); }; }
  function face() { return S.who >= 0 && S.faces.length > 1 ? S.faces[S.who] : null; }
  var rq = 0;
  function retouch() {
    var c = now(), me = ++S.seq; cancelAnimationFrame(rq); function run() { rq = requestAnimationFrame(function () { if (!S || !S.prep || now() !== c) return; S.live = F.retouch(c, S.who < 0 ? S.prep.l : [S.prep.l[S.who]], S.rt); paint(); var ok = $('[data-p=rtok]'); if (ok) ok.disabled = false; }); }
    if (S.prep && S.prep.c === c) return run(); if (!S.faces.length) return; wait('קורא את תווי הפנים…'); F.readFaces(c, S.faces).then(function (l) { if (!S || S.seq !== me) return; wait(); S.prep = { c: c, l: l.map(function (q) { return F.prepFace(c, q); }) }; if (!S.prep.l.some(Boolean)) { TZ.ui.say('לא הצלחתי לקרוא את תווי הפנים בתמונה הזו.', 1); return; } run(); }).catch(function () { if (S) { wait(); TZ.ui.say('רכיב הפנים לא נטען. נסו שוב.', 1); } });
  }
  /* f(c) says how much to add on each side: left, top, right, bottom */
  function widen(f, n) {
    var on = F.can() && navigator.onLine !== false, s = on ? 'ממשיך את הרקע…' : 'משלים את הרקע במכשיר…'; function sum(a) { return a[0] + a[1] + a[2] + a[3]; } function go(c, tk) { var a = f(c).map(Math.round); return sum(a) < 8 ? Promise.resolve(c) : F.widen(c, a[0], a[1], a[2], a[3], tk, on); }
    if (group()) { batch('מרחיב:', on, function (c) { return go(c, function () {}); }, n); return; }
    var c = now(); if (sum(f(c)) < 8) { TZ.ui.say('התמונה כבר בצורה הזו.'); return; } job(s, on, function () { return go(c, tick(s)); }, function (o) { push(o, n); if (on && !o.ai) TZ.ui.say('ההרחבה הושלמה במכשיר, כי ציור הרקע בשרת לא הצליח הפעם.'); });
  }

  KEY = {
    close: function () { stash(); if (S.all.some(function (p) { return p.at && p.kept !== p.vs[p.at]; }) && !S.sure) { S.sure = 1; TZ.ui.say('השינויים לא נשמרו. לחיצה נוספת סוגרת בלי לשמור.', 1); setTimeout(function () { if (S) S.sure = 0; }, 5000); return; } close(); },
    /* to the device: a folder of one's choice with a file for each photo; where there is no such choice, the phone's own share sheet or one ZIP */
    savedev: function () {
      if (S.live) { put(S, S.live, 'ריטוש'); S.live = null; } var L = wanted(), mine = S; function kept(t) { L.forEach(function (x) { x.p.kept = x.p.vs[x.p.at]; }); TZ.ui.say(t); } function bad(e) { if (e && e.name === 'AbortError') return; if (window.console) console.warn('people studio: save ' + (e && e.stack || e)); TZ.ui.say('השמירה לא הצליחה. נסו שוב.', 1); }
      if (L.length > 1 && window.showDirectoryPicker) { window.showDirectoryPicker({ id: 'optimus-studio', mode: 'readwrite' }).then(function (d) { return filed(L, function (o) { return d.getFileHandle(o.name, { create: true }).then(function (h) { return h.createWritable(); }).then(function (w) { return w.write(o.blob).then(function () { return w.close(); }); }); }, true).then(function (R) { kept(R.length + ' תמונות נשמרו בתיקייה "' + d.name + '".'); }); }).catch(bad); return; }
      filed(L, null, true).then(function (R) {
        var F1 = R.map(function (o) { return new File([o.blob], o.name, { type: o.blob.type }); }), touch = matchMedia('(pointer:coarse)').matches;
        if (touch && navigator.canShare && navigator.canShare({ files: F1 })) { S.share = F1; S.shareL = L; if (S === mine) panel(); return; }
        return (R.length > 1 ? TZ.zip(R) : Promise.resolve(R[0].blob)).then(function (b) { TZ.saveFile(b, R.length > 1 ? 'תמונות מהסטודיו.zip' : R[0].name); kept(R.length > 1 ? R.length + ' תמונות ירדו בקובץ ZIP אחד לתיקיית ההורדות.' : 'התמונה ירדה לתיקיית ההורדות.'); });
      }).catch(bad);
    },
    shr: function () { var L = S.shareL; navigator.share({ files: S.share }).then(function () { L.forEach(function (x) { x.p.kept = x.p.vs[x.p.at]; }); if (S) { S.share = null; panel(); } TZ.ui.say('התמונות נמסרו לטלפון.'); }, function () {}); },
    /* to Optimus, each photo at its full size and ready to print; the design keeps them too */
    saveopt: function () { if (S.live) { put(S, S.live, 'ריטוש'); S.live = null; } var L = wanted(), D = S.all.filter(function (p) { return p.at; }); filed(L).then(function (R) { close(); return giveBack(D).then(function () { R.forEach(function (o) { o.photo = 1; }); return TZ.host.take(R); }); }).catch(function (e) { if (window.console) console.warn(e); TZ.ui.say('ההוספה לאופטימוס לא הצליחה. נסו שוב.', 1); }); },
    save: function () {
      if (S.live) { put(S, S.live, 'ריטוש'); S.live = null; } stash(); var L = S.all.filter(function (p) { return p.at; }); if (!L.length) { close(); return; } close(); giveBack(L).then(function () { TZ.ui.say(L.length > 1 ? L.length + ' תמונות עודכנו בעיצוב.' : 'התמונה עודכנה בעיצוב.'); });
    },
    stop: function () { stop(); }, ver: function (v) { var x = S.vs[v], a = S.vs; get(x).then(function () { if (!S || S.vs !== a) return; S.at = a.indexOf(x); clean(); show(); find(); if (S.tool === 'face') retouch(); }); },
    tool: function (v) { texts(); S.share = null; S.tool = v; S.live = null; if (v !== 'face') S.seq++; show(); if (v === 'face') retouch(); }, cat: function (v) { S.cat = v; S.q = ''; texts(); panel(); }, who: function (v) { S.who = +v; texts(); panel(); if (S.tool === 'face') retouch(); },
    mode: function (v) { texts(); S.mode = v; $('#ps-b').hidden = true; panel(); }, sign: function (v) { texts(); S.add = v === '1'; panel(); }, clear: function () { texts(); clean(); S.base = null; drawMask(); panel(); }, less: function () { S.ci--; useCand(); }, more: function () { S.ci++; useCand(); },
    person: function (v) { var c = now(), f = S.faces[v], t = 'מסמן את האדם…'; job(t, false, function () { return F.one(c, f, S.faces, tick(t)); }, function (m) { S.mask = S.mask ? F.join(S.mask, m, !S.add) : m; S.pts = []; S.cand = []; drawMask(); panel(); }); },
    go: function (v) { var l = F.LOOKS.find(function (x) { return x.id === v; }), c = now(), f = face(), k = S.quick; if (group()) { batch(l.name + ':', true, function (c) { return F.look(c, l, null, k); }, l.name); return; } job('מעצב: ' + l.name + '…', true, function () { return F.look(c, l, f, k); }, looked(l.name, f)); },
    free: function () { texts(); if (S.free.length < 3) { TZ.ui.say('כתבו איך האנשים ייראו.', 1); $('#ps-t').focus(); return; } var c = now(), f = face(), t = S.free, k = S.quick; if (group()) { batch('מעצב:', true, function (c) { return F.free(c, t, null, k); }, 'לפי תיאור'); return; } job('מעצב לפי התיאור…', true, function () { return F.free(c, t, f, k); }, looked('לפי תיאור', f)); },
    cutfig: function () { backdrop({ none: 1 }, 'בלי רקע', 'גוזר את הדמויות…'); }, hint: function (v) { S.text = v; $('#ps-t').value = v; },
    words: function () { texts(); if (!S.mask) { TZ.ui.say('סמנו קודם מה לשנות: לחצו עליו בתמונה.', 1); return; } if (S.text.length < 2) { TZ.ui.say('כתבו מה יהיה שם במקום.', 1); $('#ps-t').focus(); return; } S.keep = $('#ps-k').checked; var c = now(), m = S.mask, t = S.text, k = S.keep; job('משנה את המקום המסומן…', true, function () { return F.words(c, m, t, k); }, function (r) { push(r, t); }); },
    erase: function () { var c = now(), m = S.mask, t = 'מוחק ומשלים את הרקע…'; job(t, false, function () { return F.erase(c, m, tick(t)); }, function (r) { push(r, 'מחיקה'); }); },
    eraseai: function () { var c = now(), m = S.mask, t = 'מוחק ומשלים ב־AI…'; job(t, true, function () { return F.eraseAI(c, m, tick(t)); }, function (r) { push(r, 'מחיקה ב־AI'); }); },
    lift: function () { var c = now(), m = S.mask, t = 'מפריד ומשלים את הרקע…'; job(t, false, function () { return F.erase(c, m, tick(t)); }, function (r) { var cut = F.cutout(c, m), q = F.roomy(F.bounds(cut, 20)), hol = F.hollow(c); saveOthers(); var me1 = S; SAVE.then(function () { me1.lift({ back: hol ? r.toDataURL('image/png') : r.toDataURL('image/jpeg', 0.95), clear: hol, w: c.width, h: c.height, parts: [F.piece(cut, q)] }); }); close(); TZ.ui.say('הופרד. עכשיו אפשר להזיז ולהגדיל את החלק שנבחר.'); }); },
    splitall: function () {
      if (group()) {
        var got = []; batch('מפריד לשכבות:', false, function (c) { return F.faces(c).then(function (l) { if (!l.length) throw new Error('none'); return F.splitAll(c, l, function () {}, function () {}); }).then(function (r) { return { back: r.back.toDataURL('image/jpeg', 0.95), w: c.width, h: c.height, parts: r.parts }; }); }, '', function (p, r) { got.push([p, r]); }, function (n, bad) {
          var G = got.map(function (g) { return g[0]; }); saveOthers(G); close();
          SAVE.then(function () { return got.reduce(function (q, g) { return q.then(function () { return g[0].lift(g[1]); }); }, Promise.resolve()); }).then(function () { TZ.ui.pages(); TZ.ui.say('הדמויות ב־' + n + ' תמונות נמצאות בשכבות נפרדות, כל תמונה בדף שלה.' + (bad ? ' ב־' + bad + ' תמונות לא נמצאו דמויות ברורות.' : '')); });
        }); return;
      }
      var c = now(), l = S.faces, t = 'מפריד את הדמויות…'; if (!l.length) { TZ.ui.say('לא נמצאו פנים ברורות. סמנו את הדמות בלחיצה או במברשת.', 1); return; } job(t, false, function () { return F.splitAll(c, l, tick(t), function (x) { t = x; if (S && S.run) wait(x); }); }, function (r) { saveOthers(); var me2 = S; SAVE.then(function () { me2.lift({ back: r.back.toDataURL('image/jpeg', 0.95), w: c.width, h: c.height, parts: r.parts }); }); close(); TZ.ui.say(r.parts.length > 1 ? r.parts.length + ' דמויות בשכבות נפרדות. לוחצים על דמות ומזיזים, או מעבירים אותה קדימה ואחורה.' : 'הדמות בשכבה נפרדת.'); }); },
    whole: function () { var c = now(); job('משלים את הדמות…', true, function () { return F.complete(c); }, function (r) { push(r, 'הושלמה'); }); },
    bgno: function () { KEY.cutfig(); }, bgc: function (v) { var g = BGS[v]; backdrop(g[1] ? { g: g } : { c: g[0] }, 'רקע צבע'); }, bgup: function () { var i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = function () { if (i.files[0]) F.fromBlob(i.files[0]).then(function (p) { backdrop({ pic: p }, 'רקע שלי'); }).catch(function () { TZ.ui.say('התמונה לא נפתחה.', 1); }); }; i.click(); }, scn: function (v) { S.scene = v; $('#ps-t').value = v; },
    blur: function (v) { if (group()) { backdrop({ blur: +v }, 'טשטוש', 'מטשטש את הרקע:'); return; } var c = now(), t = 'מטשטש את הרקע…'; job(t, false, function () { return figures(c).then(function (m) { return F.backdrop(c, m, { blur: +v }); }); }, function (r) { push(r, 'טשטוש'); }); },
    scene: function () { texts(); if (S.scene.length < 3) { TZ.ui.say('כתבו איפה הם עומדים.', 1); $('#ps-t').focus(); return; } if (F.bad(S.scene)) { TZ.ui.say(why('bad-words'), 1); return; } var c = now(), t = S.scene, a = c.width / c.height, w = a >= 1 ? 1216 : Math.round(1216 * a / 16) * 16, h = a >= 1 ? Math.round(1216 / a / 16) * 16 : 1216; if (group()) { job('מצייר רקע חדש…', true, function () { return TZ.imagine(t, 0, 1216, 1216, false, true).then(function (p) { return F.load(p.src); }); }, function (p) { backdrop({ pic: p }, t); }); return; } job('מצייר רקע חדש…', true, function () { return Promise.all([figures(c), TZ.imagine(t, 0, w, h, false, true).then(function (p) { return F.load(p.src); })]).then(function (q) { return F.backdrop(c, q[0], { pic: q[1] }); }); }, function (r) { push(r, t); }); },
    open: function (v) {
      v = +v; var mine = S, p = S.all[v]; texts(); stash(); S.next = v; get(p.vs[p.at]).then(function () { if (S !== mine || S.next !== v || S.run) return; stash(); var was = S.cur; use(v); if (was !== v) pack(S.all[was]); show(); find(); if (S.tool === 'face') retouch(); }, function () { if (S === mine) TZ.ui.say('התמונה הזו לא נפתחה.', 1); });
    },
    /* with Shift: everything from the last tick to this one */
    tick: function (v, e) { v = +v; var to = !S.on[v], a = e && e.shiftKey ? Math.min(v, S.last) : v, z = e && e.shiftKey ? Math.max(v, S.last) : v; for (; a <= z; a++) S.on[a] = to; S.last = v; texts(); photos(); panel(); }, allon: function () { var all = picked().length === S.all.length; S.on = S.on.map(function () { return !all; }); texts(); photos(); panel(); },
    shape: function (v) { var a = SHAPES.find(function (s) { return s[0] === v; })[2]; widen(function (c) { var W = Math.max(c.width, c.height * a), H = Math.max(c.height, c.width / a), x = (W - c.width) / 2, y = H - c.height; return [x, y * 0.6, x, y * 0.4]; }, v); },
    side: function (v) { widen(function (c) { var w = c.width * 0.25, h = c.height * 0.25; return [/[la]/.test(v) ? w : 0, /[ta]/.test(v) ? h : 0, /[ra]/.test(v) ? w : 0, /[ba]/.test(v) ? h : 0]; }, 'הרחבה'); },
    addup: function () { TZ.ui.studioFiles(more); }, adddoc: function () { more(TZ.ui.studioRest(S.all.map(function (p) { return p.id; }))); },
    hp: function (v) { var i = S.hp.indexOf(v), H = TZ.host.photos(true).length; if (i < 0) S.hp.push(v); else S.hp.splice(i, 1); box.querySelectorAll('[data-p=hp]').forEach(function (x) { x.setAttribute('aria-pressed', S.hp.indexOf(x.dataset.v) >= 0); }); var g = $('[data-p=hgo]'); g.disabled = !S.hp.length; g.querySelector('span').textContent = S.hp.length ? 'הוספת ' + S.hp.length : 'הוספה'; $('[data-p=hall] span').textContent = S.hp.length === H ? 'ביטול הבחירה' : 'בחירת כל ' + H; },
    hall: function () { var H = TZ.host.photos(true).map(function (p) { return String(p.id); }), last = H[H.length - 1]; if (S.hp.length === H.length) { S.hp = [last]; } else { S.hp = H.slice(0, -1); } KEY.hp(last); }, hgo: function () { TZ.ui.studioHost(S.hp.slice(), more); },
    rtok: function () { if (group()) { var v = Object.assign({}, S.rt); batch('מרטש:', false, function (c) { return F.faces(c).then(function (l) { return F.readFaces(c, l); }).then(function (l) { if (!l.some(Boolean)) throw new Error('none'); return F.retouch(c, l.map(function (q) { return F.prepFace(c, q); }), v); }); }, 'ריטוש'); return; } if (S.live) push(S.live, 'ריטוש'); }, rtno: function () { S.live = null; S.seq++; Object.keys(S.rt).forEach(function (k) { S.rt[k] = 0; }); paint(); panel(); }
  };
  /* a separated photo goes back to the page and closes the window: the other photos keep what was done to them */
  var SAVE = Promise.resolve();
  function saveOthers(skip) { stash(); var cur = S.all[S.cur]; SAVE = giveBack(S.all.filter(function (p) { return p.at && (skip ? skip.indexOf(p) < 0 : p !== cur); })); }
  function hollow0(c) { var d = F.to(c, 64, 64).getContext('2d').getImageData(0, 0, 64, 64).data; for (var i = 3; i < d.length; i += 4) if (d[i] < 245) return true; return false; }
  function wire() {
    box.addEventListener('click', function (e) { var x = e.target.closest('[data-p]'); if (!x || !S || x.disabled) return; var p = x.dataset.p; if (S.run && p !== 'stop' && p !== 'close') return; KEY[p](x.dataset.v, e); });
    box.addEventListener('input', function (e) { var x = e.target; if (x.dataset.rt) { S.rt[x.dataset.rt] = x.value / 100; x.nextElementSibling.textContent = x.value; retouch(); } else if (x.id === 'ps-bs') S.brush = +x.value; else if (x.id === 'ps-ev') { S.every = x.checked; S.share = null; panel(); } else if (x.id === 'ps-k') S.keep = x.checked; else if (x.id === 'ps-q') { S.q = x.value; $('#ps-l').innerHTML = looks(F.can()); } else if (x.id === 'ps-qk') { S.quick = S0.quick = x.checked; try { localStorage.setItem('tz-ps-quick', x.checked ? '1' : '0'); } catch (y) { /* this time only */ } } });
    box.addEventListener('change', function (e) { if (e.target.id === 'ps-col' && !S.run) backdrop({ c: e.target.value }, 'רקע צבע'); });
    document.addEventListener('keydown', function (e) {
      if (!S) return; if (e.key === 'Tab') { var L = Array.from(box.querySelectorAll('button:not(:disabled),input,textarea')).filter(function (x) { return x.offsetParent; }), a = L[0], z = L[L.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } else if (!box.contains(document.activeElement)) { e.preventDefault(); a.focus(); } }
      e.stopPropagation(); if (e.key === 'Escape') { if (S.run) stop(); else KEY.close(); } else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ' && !/TEXTAREA|INPUT/.test(e.target.tagName) && !S.run) { e.preventDefault(); if (e.shiftKey ? S.at < S.vs.length - 1 : S.at) KEY.ver(S.at + (e.shiftKey ? 1 : -1)); }
    }, true);
  }
})();
