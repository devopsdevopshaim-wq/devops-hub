/* 📺 Running the hall's TV from Optimus (🎉 אירוע חי ← 📺 שליטה במסך). The TV is any screen with a browser: it opens
   …/frame-studio/tv.html, shows a 6-digit code, and the owner types it here. From then on everything is set from this
   panel through the server (action 'screen'): which screen runs (the owners' screen, the guests' slideshow, the live
   mosaic), pause / next / previous, a message across the screen, one guest's photo shown large, the owners' photos (the
   marked photos go up to the server, so the TV shows them wherever it is), and the strip's settings. The TV looks every
   2 seconds (tv-remote.js), so a change shows within about 2 seconds. */
(function () {
  'use strict';
  var FS = window.FS; if (!FS) return;
  var esc = FS.esc, st = null, open = false, timer = 0, sendT = 0, busy = false, pend = {};
  function ev() { return FS.liveCurrent && FS.liveCurrent(); }
  function api(op, data) { var e = ev(); return FS.liveApi('screen', Object.assign({ e: e && e.id, op: op }, data || {})); }
  function site() { return FS.liveSiteBase ? FS.liveSiteBase() : new URL('.', location.href).href; }
  function err(r) { return r && r.error === 'offline' ? 'אין חיבור לאינטרנט' : r && r.error === 'tv-code' ? 'הקוד לא נמצא. בודקים את הקוד שעל הטלוויזיה (הוא מתחלף כל 20 דקות).' : r && r.error === 'signed-out' ? 'צריך להיכנס לאופטימוס מחדש' : r && r.error === 'full' ? 'הגעתם ל־150 תמונות של בעלי השמחה' : 'משהו השתבש, מנסים שוב'; }
  /* the screen's line: connected or not, its browser, and a warning when the browser is too old (the screen then shows
     blank) or when no owners' photos were sent */
  function stLine(r) {
    var on = r && r.tvAt && Date.now() - r.tvAt < 30000, ua = r && r.tvUa || '', v = +(ua.match(/Chrome (\d+)/) || [])[1] || 0;
    var s = on ? '🟢 מסך מחובר: <b>' + esc(r.tv || 'מסך') + '</b> · ' + ago(r.tvAt) : r && r.tvAt ? '🟠 המסך האחרון (' + esc(r.tv || '') + ') נראה ' + ago(r.tvAt) : '⚪ עוד לא מחובר מסך לאירוע הזה';
    if (ua) s += ' · <small dir="ltr">' + esc(ua) + '</small>';
    if (v && v < 70) s += '<br>⚠️ הדפדפן של המסך ישן מאוד (' + esc(ua) + '). אם המסך ריק: בחנות של הטלוויזיה מעדכנים את <b>Android System WebView</b>, או מחברים סטרימר.';
    if (r && r.tvAt && !(r.owners || []).length) s += '<br>💡 עוד לא נשלחו למסך תמונות של בעלי השמחה: מסמנים אותן בתוכנה ולוחצים "⬆️ שליחת המסומנות למסך" (למטה). תמונות שנוספו ב־⚙️ של מסך אחר נשמרות רק שם.';
    return s;
  }
  function ago(t) { var s = Math.round((Date.now() - t) / 1000); return s < 60 ? 'עכשיו' : s < 3600 ? 'לפני ' + Math.round(s / 60) + ' דק׳' : 'לפני ' + Math.round(s / 3600) + ' שע׳'; }

  /* a photo for the TV: at most 2000 px, JPEG */
  function jpeg(p) {
    return new Promise(function (ok, no) {
      var im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = function () {
        var k = Math.min(1, 2000 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        var q = 0.86, d = c.toDataURL('image/jpeg', q); while (d.length > 1650000 && q > 0.5) { q -= 0.1; d = c.toDataURL('image/jpeg', q); }
        ok(d.split(',')[1]);
      };
      im.onerror = no; im.src = p.src;
    });
  }

  /* a slider: its value shows next to the label and goes to the screen as you drag */
  var UNIT = { popSize: '%', popEvery: ' שנ׳', popStay: ' שנ׳', popMax: '', mainZoom: '%', mainX: '%', mainY: '%' };
  var DEF = { popSize: 45, popEvery: 4, popStay: 8, popMax: 3, mainZoom: 100, mainX: 0, mainY: 0 };
  function rng(S, k, label, min, max, step) {
    var v = k in S ? S[k] : DEF[k];
    return '<label class="tvc-f">' + label + ': <b data-rv="' + k + '">' + v + UNIT[k] + '</b><input type="range" data-rng="' + k + '" min="' + min + '" max="' + max + '" step="' + (step || 1) + '" value="' + v + '"></label>';
  }
  function ck(S, k, label, d) { var v = k in S ? S[k] : d; return '<label class="tvc-ck"><input type="checkbox" data-ck="' + k + '"' + (v ? ' checked' : '') + '> ' + label + '</label>'; }
  /* ready-made looks: one click sets the couple's photos and the pop-ups together */
  var LOOKS = {
    magic: ['🤖 קסם AI', { layout: 'pop', mainBg: 'ai', mainCut: true, mainFit: 'contain', mainFrame: 'none', mainKb: true, mainFx: 'fade', mainZoom: 100, mainX: 0, mainY: 0, popSize: 38, popEvery: 6, popStay: 8, popMax: 2, popWhere: 'sides', popBeat: true, popGlow: true }],
    elegant: ['✨ אלגנטי', { layout: 'pop', mainFit: 'contain', mainFrame: 'gold', mainBg: 'blur', mainKb: true, mainFx: 'fade', mainZoom: 100, mainX: 0, mainY: 0, popSize: 40, popEvery: 6, popStay: 9, popMax: 2, popWhere: 'sides', popBeat: true, popGlow: true, popVary: false }],
    party: ['🎉 מסיבה', { layout: 'pop', mainFit: 'cover', mainFrame: 'none', mainBg: 'blur', mainKb: true, mainFx: 'mix', popSize: 55, popEvery: 2, popStay: 6, popMax: 5, popWhere: 'all', popBeat: true, popGlow: true, popVary: true }],
    calm: ['🤍 מינימלי', { layout: 'pop', mainFit: 'contain', mainFrame: 'none', mainBg: 'dark', mainKb: false, mainFx: 'fade', popSize: 35, popEvery: 9, popStay: 8, popMax: 1, popWhere: 'corners', popBeat: false, popGlow: false, popVary: false }],
    album: ['📷 אלבום', { layout: 'sides', mainFit: 'contain', mainFrame: 'white', mainBg: 'gold', mainKb: true, mainFx: 'slide' }],
    reset: ['↺ ברירת מחדל', { mainFit: 'contain', mainFrame: 'none', mainBg: 'blur', mainKb: true, mainFx: 'mix', mainZoom: 100, mainX: 0, mainY: 0, popSize: 45, popEvery: 4, popStay: 8, popMax: 3, popWhere: 'sides', popBeat: true, popGlow: true, popVary: true, orient: 'auto' }]
  };
  function seg(name, cur, opts) { return '<div class="seg tvc-seg" data-set="' + name + '">' + opts.map(function (o) { return '<button type="button" data-v="' + o[0] + '"' + (String(cur) === String(o[0]) ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + o[1] + '</button>'; }).join('') + '</div>'; }
  function draw(body) {
    var e = ev(), S = (st && st.set) || {}, on = st && st.tvAt && Date.now() - st.tvAt < 30000, marked = FS.marked().filter(function (p) { return !p.craft && !p.strip; });
    var mode = S.mode || 'host', strip = 'strip' in S ? S.strip : 26;
    body.innerHTML = '<div class="tvc">' +
      '<div class="tvc-st ' + (on ? 'on' : '') + '">' + stLine(st) + '</div>' +
      '<section><h4>🔗 חיבור טלוויזיה</h4><p class="hint">באפליקציה "אופטימוס מסך" (או בדפדפן של הטלוויזיה בכתובת הזו) מופיע קוד של 6 ספרות:</p>' +
        '<p class="tvc-url"><b dir="ltr">' + esc(site().replace(/^https?:\/\//, '') + 'tv.html') + '</b> <button type="button" class="btn small" id="tvc-copy">📋 העתקה</button></p>' +
        '<div class="lv-row"><input id="tvc-code" inputmode="numeric" maxlength="7" placeholder="הקוד מהמסך, למשל 482 913" dir="ltr" autocomplete="off"><button type="button" class="btn primary" id="tvc-pair">חיבור</button></div>' +
        '<div class="tvc-row"><button type="button" class="btn small" id="tvc-here">🖥️ לפתוח את המסך במחשב הזה (מסך שני / מקרן)</button>' +
        '<a class="btn small" href="' + esc(site()) + 'screen.html" target="_blank" rel="noopener">📲 אפליקציית המסך לטלוויזיה / סטרימר / USB</a></div></section>' +
      '<section><h4>🎬 מה רץ על המסך</h4>' + seg('mode', mode, [['host', '🎬 בעלי השמחה + פס אורחים'], ['wall', '📸 מצגת האורחים'], ['mosaic', '🧩 פסיפס חי']]) +
        '<div class="tvc-f">בעלי השמחה: איפה מופיעות תמונות האורחים ' + seg('layout', S.layout || 'strip', [['strip', '⬇️ פס בתחתית'], ['sides', '◧◨ בשני הצדדים'], ['pop', '✨ קופצות בצדדים']]) + '</div>' +
        '<div class="tvc-play"><button type="button" class="btn" data-cmd="prev" title="הקודמת">⏮</button><button type="button" class="btn primary" data-cmd="' + (S.paused ? 'play' : 'pause') + '">' + (S.paused ? '▶ המשך' : '⏸ עצירה') + '</button><button type="button" class="btn" data-cmd="next" title="הבאה">⏭</button><button type="button" class="btn" data-cmd="reload" title="טעינה מחדש של המסך">🔄</button></div></section>' +
      '<section><h4>👁 תצוגה חיה <small>(מה שרואים עכשיו על המסך)</small></h4><div class="tvc-row"><button type="button" class="btn small" id="tvc-pv">' + (pvOn ? '✕ לסגור את התצוגה' : '👁 להציג כאן את המסך') + '</button></div><div class="tvc-pvbox" id="tvc-pvbox"></div></section>' +
      '<section><h4>🎨 סגנון מוכן</h4><div class="tvc-row">' + Object.keys(LOOKS).map(function (k) { return '<button type="button" class="btn small" data-look="' + k + '">' + LOOKS[k][0] + '</button>'; }).join('') + '</div></section>' +
      '<section><h4>📐 כיוון המסך</h4>' + seg('orient', S.orient || 'auto', [['auto', 'אוטומטי'], ['land', '▭ לרוחב'], ['portR', '▯ לאורך (מסובב ימינה)'], ['portL', '▯ לאורך (מסובב שמאלה)']]) +
        '<p class="hint">טלוויזיה שתלויה לאורך: בוחרים את הכיוון שבו התמונה עומדת ישר. המסך מסתובב בלי לגעת בהגדרות של הטלוויזיה.</p></section>' +
      '<section><h4>💞 התמונות המרכזיות (בעלי השמחה)</h4>' +
        rng(S, 'mainZoom', 'גודל', 40, 200, 5) + rng(S, 'mainX', 'הזזה לצדדים', -50, 50) + rng(S, 'mainY', 'הזזה למעלה / למטה', -50, 50) +
        '<div class="tvc-row"><button type="button" class="btn small" id="tvc-center">⊙ למרכז ולגודל המקורי</button></div>' +
        '<div class="tvc-f">התאמה ' + seg('mainFit', S.mainFit || 'contain', [['contain', 'כל התמונה'], ['cover', 'ממלאת את המסך']]) + '</div>' +
        '<div class="tvc-f">מסגרת ' + seg('mainFrame', S.mainFrame || 'none', [['none', 'בלי'], ['gold', 'קו זהב'], ['white', 'לבנה (פולארויד)']]) + '</div>' +
        '<div class="tvc-f">רקע מאחורי הזוג ' + seg('mainBg', S.mainBg || 'blur', [['ai', '🤖 רקעי AI מתחלפים'], ['live', '✨ רקע חי'], ['blur', 'התמונה מטושטשת'], ['gold', 'זהב'], ['dark', 'כהה']]) + '</div>' +
        ck(S, 'mainCut', 'הזוג חתוך ועומד על הרקע (בלי הרקע המקורי של התמונה)', false) +
        '<div class="tvc-f">מעבר בין תמונות ' + seg('mainFx', S.mainFx || 'mix', [['mix', 'מתחלף'], ['fade', 'עמעום'], ['zoom', 'זום'], ['slide', 'החלקה']]) + '</div>' +
        ck(S, 'mainKb', 'תנועה איטית על התמונה (זום עדין)', true) + '</section>' +
      '<section><h4>🤖 רקעים ב־AI מאחורי הזוג <small>(' + ((st && st.bgs) || []).length + ' על המסך)</small></h4>' +
        '<p class="hint">בוחרים סגנונות, וה־AI יוצר רקע לכל אחד. על המסך הם מתחלפים עם כל תמונה של הזוג. כל רקע הוא עיצוב AI אחד מהמכסה.</p>' +
        '<div class="tvc-chips">' + AIBG.map(function (b) { return '<button type="button" class="tvc-chip' + (bgPick[b[0]] ? ' on' : '') + '" data-bgs="' + b[0] + '" aria-pressed="' + !!bgPick[b[0]] + '">' + b[1] + '</button>'; }).join('') + '</div>' +
        '<div class="tvc-row"><button type="button" class="btn primary" id="tvc-bgmake">🤖 ליצור ' + Object.keys(bgPick).filter(function (k) { return bgPick[k]; }).length + ' רקעים</button>' +
        '<label class="btn small tvc-file">📁 רקע משלי<input type="file" accept="image/*" multiple id="tvc-bgfile" hidden></label>' +
        (((st && st.bgs) || []).length ? '<button type="button" class="btn small" id="tvc-bgclear">🗑 למחוק את כל הרקעים</button>' : '') + '</div>' +
        '<p class="hint" id="tvc-bgst"></p><div class="tvc-bgs" id="tvc-bgs"></div></section>' +
      '<section><h4>✨ התמונות הקופצות</h4><p class="hint">במצב "קופצות בצדדים".</p>' +
        rng(S, 'popSize', 'גודל', 15, 85) + rng(S, 'popEvery', 'זמן בין תמונה לתמונה', 1, 30) + rng(S, 'popStay', 'כמה זמן כל תמונה נשארת', 3, 30) + rng(S, 'popMax', 'כמה תמונות יחד על המסך', 1, 8) +
        '<div class="tvc-f">איפה ' + seg('popWhere', S.popWhere || 'sides', [['sides', 'בצדדים'], ['corners', 'בפינות'], ['all', 'בכל המסך']]) + '</div>' +
        ck(S, 'popVary', 'גדלים מגוונים (קצת גדול, קצת קטן)', true) + ck(S, 'popBeat', 'פעימה', true) + ck(S, 'popGlow', 'אור זהב מאחורי הדמות', true) + '</section>' +
      '<section><h4>📣 הודעה על המסך</h4><div class="lv-row"><input id="tvc-say" maxlength="160" placeholder="למשל: כולם לרחבה! 💃"><select id="tvc-sec"><option value="10">10 שנ׳</option><option value="20" selected>20 שנ׳</option><option value="60">דקה</option><option value="300">5 דק׳</option></select></div>' +
        '<div class="tvc-row"><button type="button" class="btn primary" id="tvc-say-go">📣 להציג</button><button type="button" class="btn" data-cmd="unsay">✕ להסתיר</button>' +
        ['🎉 מזל טוב!', '💃 כולם לרחבה!', '📸 סורקים את ה־QR ומצטלמים', '🍰 עוגה בעוד 5 דקות'].map(function (t) { return '<button type="button" class="btn small" data-quick="' + esc(t) + '">' + esc(t) + '</button>'; }).join('') + '</div></section>' +
      '<section><h4>💞 התמונות של בעלי השמחה <small>(' + ((st && st.owners) || []).length + ' על המסך)</small></h4>' +
        '<div class="tvc-row"><button type="button" class="btn primary" id="tvc-up"' + (marked.length ? '' : ' disabled') + '>⬆️ שליחת ' + marked.length + ' המסומנות למסך</button>' + ((st && st.owners || []).length ? '<button type="button" class="btn" id="tvc-clear">🗑 להוריד את כולן מהמסך</button>' : '') + '</div>' +
        '<p class="hint" id="tvc-upst">' + (marked.length ? '' : 'מסמנים בתוכנה את התמונות של החתן והכלה / בר־בת המצווה, ואז שולחים.') + '</p></section>' +
      '<section><h4>📸 להציג בגדול תמונה של אורח</h4><div class="tvc-guests" id="tvc-guests"><p class="hint">טוען…</p></div></section>' +
      '<section><h4>⚙️ הגדרות המסך</h4>' +
        '<label class="tvc-f">כותרת<input id="tvc-title" maxlength="80" placeholder="ריק = שם האירוע" value="' + esc(S.text || '') + '"></label>' +
        '<label class="tvc-f">שניות לכל תמונה: <b id="tvc-secv">' + (S.sec || 7) + '</b><input type="range" min="3" max="30" id="tvc-isec" value="' + (S.sec || 7) + '"></label>' +
        '<label class="tvc-f">גובה הפס: <b id="tvc-stv">' + (strip ? strip + '%' : 'בלי פס') + '</b><input type="range" min="0" max="40" step="2" id="tvc-strip" value="' + strip + '"></label>' +
        '<div class="tvc-f">מהירות הפס ' + seg('speed', S.speed || 'mid', [['slow', 'איטית'], ['mid', 'רגילה'], ['fast', 'מהירה']]) + '</div>' +
        '<div class="tvc-f">כיוון ' + seg('dir', S.dir || 'right', [['right', 'ימינה ➡️'], ['left', '⬅️ שמאלה']]) + '</div>' +
        '<div class="tvc-f">סדר ' + seg('order', S.order || 'seq', [['seq', 'לפי הסדר'], ['mix', 'מעורבב']]) + '</div>' +
        [['names', 'שם השולח מתחת לתמונה', true], ['popOld', 'במצב קופצות: כשאין חדשות, להקפיץ גם קודמות', true], ['qr', 'קוד QR בקצה הפס', true], ['title', 'להציג כותרת', true], ['studio', 'גם המגנטים שהודפסו בעמדה', false], ['local', 'גם תמונות שנוספו במחשב של המסך עצמו', true]].map(function (x) {
          var v = x[0] in S ? S[x[0]] : x[2]; return '<label class="tvc-ck"><input type="checkbox" data-ck="' + x[0] + '"' + (v ? ' checked' : '') + '> ' + x[1] + '</label>';
        }).join('') + '</section></div>';
    bind(body);
    guests(body);
  }
  function set(patch) {
    /* only the changes go (the server merges them), so an answer that arrives in between never undoes a change */
    st = st || {}; st.set = Object.assign({}, st.set || {}, patch); pend = Object.assign(pend, patch);
    clearTimeout(sendT); sendT = setTimeout(function () { var p = pend; pend = {}; api('set', { set: p }).then(function (r) { if (r.ok) { st = r; st.set = Object.assign({}, r.set, pend); } else { pend = Object.assign(p, pend); FS.toast(err(r)); } }); }, 350);
  }
  function cmd(c, extra) { return api('cmd', Object.assign({ cmd: c }, extra || {})).then(function (r) { if (!r.ok) { FS.toast(err(r)); return r; } st = r; return r; }); }
  /* 🤖 AI backgrounds for behind the couple: one per chosen style, made with the studio's own AI (each counts once), resized
     to a JPEG and kept on the server for this event; the screen changes them with every photo */
  var AIBG = [
    ['ballroom', '🏰 אולם נשפים', 'a luxurious wedding ballroom with crystal chandeliers, warm golden lights and soft bokeh'],
    ['gold', '✨ אורות זהב', 'abstract soft golden bokeh lights and glitter sparkles on a deep warm background, elegant'],
    ['flowers', '💐 קשת פרחים', 'a romantic arch of white and blush roses with greenery, soft dreamy light, wedding decor'],
    ['stars', '🌌 שמי כוכבים', 'a magical starry night sky with the milky way and soft glowing clouds'],
    ['paris', '🗼 פריז בלילה', 'Paris at night with the Eiffel tower lit up, romantic, soft city bokeh'],
    ['beach', '🏝️ שקיעה בים', 'a tropical beach at golden sunset, calm sea, palm trees, warm light'],
    ['jerusalem', '🕍 ירושלים', 'the old city walls of Jerusalem at golden hour, warm stone, soft sky'],
    ['garden', '🏮 גן קסום', 'an enchanted garden at dusk with fairy lights and paper lanterns'],
    ['neon', '🎉 מסיבת ניאון', 'a vibrant festive party background with neon lights, confetti and colorful bokeh'],
    ['clouds', '☁️ עננים', 'heavenly pastel clouds with golden sun rays, dreamy and soft'],
    ['watercolor', '🎨 צבעי מים', 'an elegant abstract watercolor background in blush pink, gold and ivory'],
    ['fireworks', '🎆 זיקוקים', 'colorful fireworks in the night sky over a glowing city, a celebration']
  ];
  var bgPick = (function () { try { return JSON.parse(localStorage.getItem('fs-tv-aibg') || 'null') || { ballroom: 1, gold: 1, flowers: 1, stars: 1 }; } catch (e) { return { ballroom: 1, gold: 1, flowers: 1, stars: 1 }; } })();
  var bgBusy = false;
  function toJpeg(src) {
    return new Promise(function (ok, no) {
      var im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = function () {
        var k = Math.min(1, 1920 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        var q = 0.86, d = c.toDataURL('image/jpeg', q); while (d.length > 1650000 && q > 0.45) { q -= 0.1; d = c.toDataURL('image/jpeg', q); }
        ok(d.split(',')[1]);
      };
      im.onerror = no; im.src = src;
    });
  }
  function bgThumbs(body) {
    var box = body.querySelector('#tvc-bgs'), e = ev(), ids = (st && st.bgs) || []; if (!box || !e) return;
    FS.account.apiBase().then(function (base) {
      box.innerHTML = ids.map(function (id) { return '<figure><img loading="lazy" alt="" src="' + base + '/frame-live-img?e=' + e.id + '&p=' + id + '&v=' + e.v + '&b=1"><button type="button" data-bgdel="' + id + '" aria-label="מחיקת הרקע">✕</button></figure>'; }).join('');
      Array.prototype.forEach.call(box.querySelectorAll('[data-bgdel]'), function (b) { b.onclick = function () { api('bg-del', { id: b.dataset.bgdel }).then(function (r) { if (!r.ok) return FS.toast(err(r)); st = r; draw(body); }); }; });
    });
  }
  function bgUpload(body, list, label) {
    var out = body.querySelector('#tvc-bgst'), done = 0, bad = 0, i = 0;
    bgBusy = true;
    return list.reduce(function (pr, make) {
      return pr.then(function () { i++; out.textContent = '⏳ ' + label + ' ' + i + ' מתוך ' + list.length + '…'; return make(); })
        .then(function (b64) { return api('bg-put', { img: b64 }); })
        .then(function (r) { if (r && r.ok) { done++; st = r; } else { bad++; if (r && r.error === 'full') throw r; } }, function (e) { bad++; if (window.console) console.warn('background', e); });
    }, Promise.resolve()).catch(function () { FS.toast('הגעתם ל־40 רקעים'); }).then(function () {
      bgBusy = false;
      if (done && (!st.set || st.set.mainBg !== 'ai')) set({ mainBg: 'ai' });
      FS.toast('🤖 ' + done + ' רקעים על המסך' + (bad ? ' · ' + bad + ' לא הצליחו' : ''), 4000);
      if (open) draw(body);
    });
  }
  /* the live preview: the screen itself in a small frame (it reads the same settings, so it shows what the TV shows);
     ?preview=1 so it never counts as the connected TV */
  var pvOn = false;
  function preview(box, S) {
    var e = ev(); if (!box || !e) return;
    var port = S.orient === 'portR' || S.orient === 'portL', W = port ? 900 : 1600, H = port ? 1600 : 900, f = document.createElement('iframe');
    f.src = site() + 'wall.html?e=' + e.id + '&v=' + e.v + '&host=1&preview=1';
    f.title = 'תצוגה חיה של המסך'; f.width = W; f.height = H;
    box.innerHTML = ''; box.appendChild(f);
    var fit = function () { var k = Math.min(1, (box.clientWidth || 600) / W, port ? 520 / H : 1); f.style.transform = 'scale(' + k + ')'; box.style.height = Math.round(H * k) + 'px'; box.style.width = Math.round(W * k) + 'px'; };
    fit(); setTimeout(fit, 50);
  }
  function bind(body) {
    var $ = function (s) { return body.querySelector(s); }, all = function (s) { return Array.prototype.slice.call(body.querySelectorAll(s)); };
    $('#tvc-copy').onclick = function () { var u = site() + 'tv.html'; (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(function () { FS.toast('📋 הכתובת הועתקה'); }, function () { window.prompt('הכתובת:', u); }); };
    $('#tvc-pair').onclick = function () {
      var c = $('#tvc-code').value.replace(/\D/g, ''); if (c.length !== 6) return FS.toast('מקלידים את 6 הספרות שעל המסך');
      api('pair', { code: c }).then(function (r) { if (!r.ok) return FS.toast(err(r), 6000); st = r; FS.toast('📺 המסך מתחבר… בעוד כמה שניות הוא יעבור לאירוע', 5000); setTimeout(refresh, 4000); });
    };
    $('#tvc-code').onkeydown = function (e) { if (e.key === 'Enter') $('#tvc-pair').click(); };
    $('#tvc-here').onclick = function () { var e = ev(); window.open(site() + 'wall.html?e=' + e.id + '&v=' + e.v + '&host=1', '_blank'); };
    all('.tvc-seg').forEach(function (g) { g.querySelectorAll('button').forEach(function (b) { b.onclick = function () { var o = {}; o[g.dataset.set] = b.dataset.v; set(o); if (g.dataset.set === 'orient' && pvOn) preview(body.querySelector('#tvc-pvbox'), st.set); g.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); }; }); });
    all('[data-cmd]').forEach(function (b) { b.onclick = function () { cmd(b.dataset.cmd).then(function (r) { if (r.ok && /pause|play/.test(b.dataset.cmd)) draw(body); if (r.ok) FS.toast('📺 נשלח למסך', 1500); }); }; });
    var say = function (t) { t = String(t || '').trim(); if (!t) return FS.toast('כותבים את ההודעה'); cmd('say', { text: t, sec: +$('#tvc-sec').value }).then(function (r) { if (r.ok) FS.toast('📣 ההודעה על המסך', 2000); }); };
    $('#tvc-say-go').onclick = function () { say($('#tvc-say').value); };
    $('#tvc-say').onkeydown = function (e) { if (e.key === 'Enter') say(this.value); };
    all('[data-quick]').forEach(function (b) { b.onclick = function () { $('#tvc-say').value = b.dataset.quick; say(b.dataset.quick); }; });
    $('#tvc-title').oninput = function () { set({ text: this.value }); };
    $('#tvc-isec').oninput = function () { $('#tvc-secv').textContent = this.value; set({ sec: +this.value }); };
    $('#tvc-strip').oninput = function () { $('#tvc-stv').textContent = +this.value ? this.value + '%' : 'בלי פס'; set({ strip: +this.value }); };
    all('[data-ck]').forEach(function (c) { c.onchange = function () { var o = {}; o[c.dataset.ck] = c.checked; set(o); }; });
    all('[data-rng]').forEach(function (r) { r.oninput = function () { var k = r.dataset.rng, o = {}; o[k] = +r.value; var b = body.querySelector('[data-rv="' + k + '"]'); if (b) b.textContent = r.value + UNIT[k]; set(o); }; });
    $('#tvc-center').onclick = function () { set({ mainZoom: 100, mainX: 0, mainY: 0 }); draw(body); FS.toast('⊙ התמונה במרכז ובגודל המקורי', 1500); };
    all('[data-look]').forEach(function (b) { b.onclick = function () { var L = LOOKS[b.dataset.look]; set(L[1]); draw(body); FS.toast(L[0] + ' על המסך', 1800); }; });
    $('#tvc-pv').onclick = function () { pvOn = !pvOn; draw(body); };
    all('[data-bgs]').forEach(function (b) { b.onclick = function () { bgPick[b.dataset.bgs] = !bgPick[b.dataset.bgs]; try { localStorage.setItem('fs-tv-aibg', JSON.stringify(bgPick)); } catch (e) { /* private */ } draw(body); }; });
    $('#tvc-bgmake').onclick = function () {
      if (bgBusy) return;
      var picks = AIBG.filter(function (b) { return bgPick[b[0]]; }); if (!picks.length) return FS.toast('בוחרים קודם סגנון אחד לפחות');
      var port = st && st.set && (st.set.orient === 'portR' || st.set.orient === 'portL'), w = port ? 896 : 1600, h = port ? 1600 : 896;
      bgUpload(body, picks.map(function (b) {
        return function () {
          return FS.askServer({ action: 'image', prompt: 'A background only, with absolutely no people, no person, no text and no watermark: ' + b[2] + '. Cinematic, rich detail, beautiful light, the middle calm and open.', w: w, h: h }).then(function (r) {
            if (!r || !r.ok || !r.image) throw new Error((r && r.error) || 'ai-failed');
            return toJpeg('data:' + (r.mime || 'image/png') + ';base64,' + r.image);
          });
        };
      }), 'יוצרים רקע');
    };
    $('#tvc-bgfile').onchange = function () {
      var fs = Array.prototype.slice.call(this.files || []); this.value = ''; if (!fs.length) return;
      bgUpload(body, fs.map(function (f) { return function () { var u = URL.createObjectURL(f); return toJpeg(u).then(function (b) { URL.revokeObjectURL(u); return b; }); }; }), 'שולחים רקע');
    };
    var bgc = $('#tvc-bgclear'); if (bgc) bgc.onclick = function () { if (!confirm('למחוק את כל הרקעים מהמסך?')) return; api('bg-del', { id: '*' }).then(function (r) { if (!r.ok) return FS.toast(err(r)); st = r; draw(body); }); };
    bgThumbs(body);
    if (pvOn) preview($('#tvc-pvbox'), (st && st.set) || {});
    var clr = $('#tvc-clear'); if (clr) clr.onclick = function () { if (!confirm('להוריד מהמסך את כל התמונות של בעלי השמחה?')) return; api('owner-del', { id: '*' }).then(function (r) { if (!r.ok) return FS.toast(err(r)); st = r; draw(body); }); };
    $('#tvc-up').onclick = function () {
      if (busy) return; var list = FS.marked().filter(function (p) { return !p.craft && !p.strip; }); if (!list.length) return;
      busy = true; var done = 0, bad = 0, out = $('#tvc-upst');
      list.reduce(function (pr, p, i) {
        return pr.then(function () { out.textContent = '⬆️ שולחים ' + (i + 1) + ' מתוך ' + list.length + '…'; return jpeg(p); })
          .then(function (b64) { return api('owner-put', { img: b64 }); })
          .then(function (r) { if (r && r.ok) { done++; st = r; } else { bad++; if (r && r.error === 'full') throw r; } }, function (r) { bad++; if (r && r.error === 'full') throw r; });
      }, Promise.resolve()).catch(function (r) { FS.toast(err(r)); }).then(function () {
        busy = false; FS.toast('💞 ' + done + ' תמונות על המסך' + (bad ? ' · ' + bad + ' לא נשלחו' : ''), 4000); if (open) draw(body);
      });
    };
  }
  function guests(body) {
    var box = body.querySelector('#tvc-guests'); if (!box || !FS.liveGet) return;
    Promise.all([FS.liveGet(), FS.account.apiBase()]).then(function (a) {
      var r = a[0], base = a[1], e = ev(); if (!r || !r.ok || !e) { box.innerHTML = '<p class="hint">לא נטען</p>'; return; }
      var list = (r.photos || []).filter(function (p) { return p.src === 'guest' && p.st !== 'hidden'; }).sort(function (x, y) { return y.at - x.at; }).slice(0, 18);
      if (!list.length) { box.innerHTML = '<p class="hint">עוד אין תמונות מאורחים.</p>'; return; }
      box.innerHTML = list.map(function (p) { return '<button type="button" data-show="' + esc(p.id) + '" title="' + esc(p.name || '') + '"><img loading="lazy" alt="" src="' + base + '/frame-live-img?e=' + e.id + '&p=' + p.id + '&v=' + e.v + '"><span>' + esc(p.name || '') + '</span></button>'; }).join('');
      Array.prototype.forEach.call(box.querySelectorAll('[data-show]'), function (b) { b.onclick = function () { cmd('show', { p: b.dataset.show, sec: 15 }).then(function (x) { if (x.ok) FS.toast('📸 על המסך בגדול ל־15 שניות', 2000); }); }; });
    });
  }
  function refresh() {
    if (!open || !ev()) return;
    api('state').then(function (r) {
      if (!r.ok || !open) return; st = r; st.set = Object.assign({}, r.set, pend);
      var box = document.querySelector('#dlg-body .tvc-st'); if (!box) return;
      var on = r.tvAt && Date.now() - r.tvAt < 30000;
      box.className = 'tvc-st' + (on ? ' on' : ''); box.innerHTML = stLine(r);
    });
  }
  FS.tvControl = function () {
    var e = ev(); if (!e) return FS.toast('פותחים קודם אירוע (🎉 אירוע חי)');
    var body = FS.dialog('📺 שליטה במסך · ' + e.title, '<p class="hint">טוען…</p>', true); open = true;
    api('state').then(function (r) { if (!r.ok) { body.innerHTML = '<p class="hint">' + esc(err(r)) + '</p>'; return; } st = r; draw(body); });
    clearInterval(timer); timer = setInterval(refresh, 5000);
  };
  FS.on && FS.on('dialog-closed', function () { open = false; clearInterval(timer); });
})();
