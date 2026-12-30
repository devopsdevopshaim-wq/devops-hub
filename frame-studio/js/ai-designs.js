/* 🎨 New magnet designs from a description, with no invitation (v293). The user describes the event (or picks directions);
   the image AI paints four different frames, each in its own design direction, and every one is shown as a finished magnet
   with a photo and the names. "עוד כמו זה" makes three more from a frame the user liked.
   - The model is sent a layout guide drawn here (the magnet's exact shape, paper colour, a flat green window, a calm band for
     the names), as a 'restyle': every engine then answers in the right shape with the window in the right place. The green is
     cut out by FS.keyGreenWindow (inv-frame.js), and when the model painted over it, the guide's own window is cut instead.
   - The names and the date are never drawn by the AI (image models spoil Hebrew): FS.buildMagnet sets them as text layers,
     in a colour that reads on the band (frame.ink, kept with the frame).
   - Every picture is one design from the licence's allowance; the buttons say how many they use. */
(function () {
  'use strict';
  var FS = window.FS, $ = FS.$, $$ = FS.$$, esc = FS.esc, EF = FS.eventForm;
  if (!EF || !FS.keyGreenWindow) return;

  /* [id, Hebrew name, icon, events it suits, paper colour, font, the direction for the image model] */
  FS.DESIGN_DIRS = [
    ['boho', 'בוהו ופמפס', '🌾', 'wedding engagement', '#f4ebdd', 'Amatic SC', 'boho chic: dried pampas grass, eucalyptus and small ivory flowers sweeping up one side and over a corner, warm natural paper'],
    ['white-roses', 'ורדים לבנים וזהב', '🤍', 'wedding engagement', '#fbf8f1', 'Frank Ruhl Libre', 'classic romance: lush white and blush garden roses with soft green leaves gathered in two opposite corners, joined by a fine gold line'],
    ['marble', 'שיש וזהב', '🏛️', 'wedding company', '#f3f1ee', 'Bellefair', 'modern luxury: white marble with thin flowing gold veins and a slim polished gold geometric line around the window'],
    ['tuscany', 'גן ים־תיכוני', '🍋', 'wedding engagement holiday', '#fbf6e6', 'Frank Ruhl Libre', 'Mediterranean garden: painted olive branches, lemons and small blue flowers, fresh watercolour on cream paper'],
    ['rustic', 'כפרי ונורות', '💡', 'wedding birthday', '#ead9c0', 'Amatic SC', 'rustic evening: warm light wood, delicate greenery and a string of small glowing bulbs along the top'],
    ['night-gold', 'לילה מוזהב', '🌙', 'wedding engagement birthday', '#14182b', 'Bellefair', 'starry night: deep midnight blue with fine gold constellations, a slender crescent moon in the top corner and gold dust, elegant and calm'],
    ['hearts', 'לבבות בצבעי מים', '💞', 'engagement wedding', '#fdf1f0', 'Amatic SC', 'tender watercolour hearts in blush, coral and rose drifting along the edges, airy and romantic'],
    ['moroccan', 'חינה מרוקאית', '🪔', 'henna', '#6d1420', 'Frank Ruhl Libre', 'Moroccan henna night: rich burgundy with intricate gold arabesque and zellige tile patterns, hanging brass lanterns at the top corners'],
    ['yemenite', 'חינה תימנית', '📿', 'henna', '#3a1410', 'Suez One', 'Yemenite henna: dark red velvet with fine silver and gold filigree jewellery patterns, coral beads and small embroidered bands'],
    ['mandala', 'מנדלות וטורקיז', '🧿', 'henna birthday', '#0d4a50', 'Frank Ruhl Libre', 'oriental celebration: deep turquoise with delicate gold mandala lace in the corners and tiny tassels'],
    ['jerusalem', 'אבן ירושלמית', '🕍', 'barmitzvah holiday', '#f1e4c8', 'David Libre', 'Jerusalem stone: warm carved golden limestone border with pomegranate and olive reliefs, soft sunlight'],
    ['tallit', 'תכלת וכסף', '✡️', 'barmitzvah', '#f7f9fd', 'David Libre', 'festive blue and silver: white textured fabric with clean sky-blue and silver stripes and a refined embroidered border'],
    ['urban', 'גרפיטי עירוני', '🎧', 'barmitzvah birthday', '#1b1b22', 'Karantina', 'urban street art: spray paint splashes, bold abstract strokes and neon drips in blue, orange and magenta on dark concrete, no letters'],
    ['butterflies', 'פרפרים וורוד', '🦋', 'barmitzvah brit birthday', '#fdeef3', 'Playpen Sans Hebrew', 'dreamy pink: delicate butterflies, tiny blossoms and rose-gold sparkles floating around the edges'],
    ['clouds', 'ירח ועננים', '☁️', 'brit', '#e8f1fa', 'Varela Round', 'sleepy baby sky: soft pastel blue clouds, a smiling-free simple crescent moon, little stars and a hot air balloon, gentle paper-cut style'],
    ['bunny', 'ארנבים ופרחים', '🐰', 'brit birthday', '#fbf3ea', 'Varela Round', 'nursery storybook: small watercolour bunnies among wild flowers and leaves at the bottom corners, soft peach and sage'],
    ['safari', 'ספארי', '🦒', 'birthday brit', '#eef3df', 'Playpen Sans Hebrew', 'children safari: friendly watercolour giraffe, lion, elephant and zebra peeking from tropical leaves at the sides'],
    ['space', 'חלל', '🚀', 'birthday barmitzvah', '#151b45', 'Secular One', 'space adventure: colourful planets, rockets and stars on deep navy, playful children illustration'],
    ['unicorn', 'קשת וקסם', '🦄', 'birthday', '#f6efff', 'Playpen Sans Hebrew', 'magical pastel: a rainbow, soft clouds, sparkles and a cute unicorn in one corner, lilac, mint and pink'],
    ['candy', 'ממתקים', '🍭', 'birthday', '#fff0f5', 'Secular One', 'candy land: glossy lollipops, macarons, sprinkles and candy stripes along the edges, cheerful bright colours'],
    ['balloons', 'בלונים ושחור־זהב', '🎈', 'birthday company', '#141210', 'Secular One', 'glamorous party: glossy black, gold and champagne balloons rising from the lower corners with gold confetti'],
    ['modern', 'עסקי נקי', '🏢', 'company', '#f5f7fa', 'Rubik', 'clean corporate: generous white space, crisp geometric shapes and smooth gradients in one confident brand colour'],
    ['tech', 'הייטק', '💻', 'company', '#0c1424', 'Rubik', 'technology conference: dark background with fine glowing circuit lines, dots and flowing light waves in blue and cyan'],
    ['pomegranate', 'רימונים ודבש', '🍎', 'holiday', '#fbf3e4', 'Frank Ruhl Libre', 'Jewish new year: watercolour pomegranates, red apples, honey drops and green leaves, rich and fresh'],
    ['lights', 'חג האורות', '🕯️', 'holiday', '#122046', 'Suez One', 'festival of lights: warm glowing candle lights, golden dreidels and olive leaves on deep blue, soft bokeh'],
    ['spring', 'אביב ופסח', '🌿', 'holiday', '#f4f8ea', 'David Libre', 'spring festival: almond blossom, wheat ears, vine leaves and soft green watercolour, light and airy'],
    ['orchid', 'סחלבים ואמרלד', '🌺', 'wedding engagement', '#0f3b30', 'Bellefair', 'opulent botanical: deep emerald green velvet background with large white orchids and glossy dark leaves in two opposite corners, fine gold leaf edges, dramatic soft light'],
    ['peony', 'אדמוניות בציור שמן', '🌷', 'wedding engagement', '#f6e6e1', 'Frank Ruhl Libre', 'fine art oil painting: lavish blush, coral and cream peonies with visible rich brush strokes, Dutch master still life, soft painterly background'],
    ['deco', 'ארט דקו', '🥂', 'wedding company birthday', '#101418', 'Bellefair', 'Art Deco, 1920s grandeur: black lacquer with symmetrical fan shapes, stepped geometric lines and sunbursts in polished gold inlay'],
    ['lavender', 'לבנדר מפרובאנס', '💜', 'wedding engagement', '#f3eef8', 'Frank Ruhl Libre', 'Provence: fresh lavender sprigs, sage leaves and tiny white flowers in delicate botanical watercolour along both sides, soft lilac wash on textured paper'],
    ['blossom', 'פריחת הדובדבן', '🌸', 'engagement wedding birthday', '#fbeef0', 'Bellefair', 'Japanese elegance: graceful cherry blossom branches entering from the top corners, falling petals, subtle gold mist, refined and airy'],
    ['wax', 'נייר עתיק ופרחים מיובשים', '✉️', 'wedding engagement', '#efe3cf', 'David Libre', 'vintage stationery: layered handmade deckled paper, real pressed dried flowers, silk ribbon and a small plain burgundy wax seal in a top corner, soft natural shadows, photographed from above'],
    ['peacock', 'טווס מלכותי', '🦚', 'henna engagement', '#0b3a4a', 'Suez One', 'royal peacock: iridescent teal, emerald and violet peacock feathers fanning along both sides with fine gold filigree, jewel tones, luxurious'],
    ['carpet', 'שטיח מזרחי', '🧶', 'henna', '#7a1f1f', 'Suez One', 'antique oriental carpet: intricately woven border in ruby, indigo and saffron with medallions and small tassels, visible rich wool texture'],
    ['disco', 'דיסקו', '🪩', 'barmitzvah birthday', '#24103d', 'Karantina', 'glamorous disco night: shining mirror balls in the top corners, light beams, silver sparkles and purple and pink reflections, glossy 3D render'],
    ['gaming', 'גיימינג ניאון', '🎮', 'barmitzvah birthday', '#0b0d1e', 'Karantina', 'futuristic gaming: glowing neon tubes in cyan and magenta, hexagon panels, floating controllers and joystick icons, sleek dark 3D render'],
    ['football', 'כדורגל', '⚽', 'barmitzvah birthday', '#123d1c', 'Secular One', 'football stadium: textured green pitch with white field lines, a football and a golden trophy in the lower corners, bright stadium lights at the top'],
    ['ballet', 'בלט ורוז גולד', '🩰', 'barmitzvah birthday', '#f9e9e6', 'Bellefair', 'ballet elegance: satin blush ribbons, pearls, soft tulle folds and white feathers, rose gold details, luxurious studio photograph look'],
    ['teddy', 'דובי ובלונים', '🧸', 'brit birthday', '#f5ebdd', 'Varela Round', 'adorable nursery: one small fluffy teddy bear sitting in each lower corner, pastel balloons with strings in the top corners, cosy cream and beige background with tiny stars, high quality 3D render'],
    ['forest', 'חיות היער', '🦊', 'brit birthday', '#eef0e2', 'Playpen Sans Hebrew', 'woodland storybook: a red fox in one lower corner and a little owl on a branch in a top corner, mushrooms, ferns and berries along the edges, detailed warm gouache illustration'],
    ['dino', 'דינוזאורים', '🦕', 'birthday', '#e6f2dc', 'Secular One', 'dinosaur adventure: cute colourful dinosaurs peeking from jungle leaves at the sides, volcano in a top corner, playful high quality 3D animation render'],
    ['mermaid', 'בת הים', '🧜', 'birthday', '#d8f1f2', 'Playpen Sans Hebrew', 'under the sea: pearls, iridescent shells, corals, little fish and shimmering mermaid scales along the edges, turquoise, lilac and pink, magical light'],
    ['circus', 'קרקס', '🎪', 'birthday', '#f8ecd2', 'Suez One', 'vintage circus: red and cream striped tent drapes at the top, golden stars, small lights and balloons at the sides, elegant retro poster illustration'],
    ['comic', 'קומיקס', '💥', 'birthday barmitzvah', '#ffe04a', 'Karantina', 'comic book energy: bold bursts, halftone dots, lightning bolts and speed lines in red, blue and yellow with thick black ink outlines, no letters'],
    ['cars', 'מכוניות מרוץ', '🏎️', 'birthday', '#2a2c31', 'Secular One', 'racing party for children: shiny red and blue toy racing cars in the lower corners, black and white checkered flags waving in the top corners, bright red and white kerb stripes along the edges, glossy colourful 3D render'],
    ['tropical', 'מסיבה טרופית', '🌴', 'birthday company wedding', '#0e3d3a', 'Secular One', 'tropical night party: large monstera and palm leaves layered along all edges, vivid pink hibiscus flowers in the corners, tiny golden lights, deep teal background'],
    ['glass', 'גלי זכוכית', '🔷', 'company', '#eaf0fb', 'Rubik', 'premium modern brand: flowing translucent 3D glass waves in blue and violet along the edges, soft studio light, clean light background'],
    ['skyline', 'עיר בלילה', '🌃', 'company barmitzvah', '#0d1530', 'Rubik', 'glamorous city night: tall glittering skyscrapers with hundreds of golden windows rising along both sides, fireworks and gold bokeh in a deep blue sky at the top, luxurious and detailed'],
    ['purim', 'פורים ומסכות', '🎭', 'holiday birthday', '#3a1450', 'Suez One', 'Venetian carnival: ornate golden masks with feathers in the top corners, colourful ribbons, confetti and jewels on deep purple'],
    ['sukkot', 'סוכה וארבעת המינים', '🍃', 'holiday', '#f6f0dc', 'David Libre', 'Sukkot harvest: palm branches along the top, colourful paper chains in the top corners, citrons, grapes, figs, pomegranates and myrtle leaves along the sides, warm detailed watercolour on cream paper']
  ];
  var DIRS = FS.DESIGN_DIRS, EN = { wedding: 'wedding', barmitzvah: 'bar or bat mitzvah', brit: 'baby naming celebration', birthday: 'birthday party', henna: 'henna party', company: 'company event', engagement: 'engagement party', holiday: 'Jewish holiday celebration' };
  function dir(id) { return DIRS.filter(function (d) { return d[0] === id; })[0]; }

  /* ---------- the plan: what the event is and which four directions suit it ---------- */
  function seedOf(t) { var h = 7; for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0; return h; }
  /* four different directions: the ones asked for first, then the ones that suit the event, then the others */
  FS.pickDirs = function (type, want, n, seed) {
    var out = [], add = function (d) { if (d && out.length < n && out.indexOf(d) < 0) out.push(d); };
    (want || []).forEach(function (id) { add(dir(id)); });
    var fit = DIRS.filter(function (d) { return d[3].split(' ').indexOf(type) > -1; }), k = fit.length ? (seed || 0) % fit.length : 0;
    fit.slice(k).concat(fit.slice(0, k)).forEach(add); DIRS.forEach(add);
    return out;
  };
  function hex(v) { return /^#[0-9a-f]{6}$/i.test(v || '') ? v : ''; }
  /* the words of the description read here: colours, directions and names. The text AI may take half a minute when it is busy,
     so it gets TEXT_WAIT and then this reading is used */
  var TEXT_WAIT = 12000, HUE = { 'זית': 'olive green', 'ירוק': 'green', 'מנטה': 'mint', 'זהב': 'gold', 'זהוב': 'gold', 'כסף': 'silver', 'כסוף': 'silver', 'בורדו': 'burgundy', 'אדום': 'red', 'אדומ': 'red', 'ורוד': 'blush pink', 'אפרסק': 'peach', 'כתום': 'orange', 'צהוב': 'yellow', 'שמנת': 'cream', 'בז': 'beige', 'לבן': 'white', 'לבנ': 'white', 'שחור': 'black', 'אפור': 'grey', 'תכלת': 'sky blue', 'כחול': 'blue', 'נייבי': 'navy', 'טורקיז': 'turquoise', 'סגול': 'purple', 'לילך': 'lilac', 'חום': 'brown', 'טבעי': 'natural earthy' };
  var WORDS = { 'בוהו': 'boho', 'פמפס': 'boho', 'ורדים': 'white-roses', 'פרחונ': 'white-roses', 'קלאסי': 'white-roses', 'רומנטי': 'hearts', 'שיש': 'marble', 'יוקר': 'marble', 'אלגנט': 'marble', 'לימונ': 'tuscany', 'גן': 'tuscany', 'זיתים': 'tuscany', 'כפרי': 'rustic', 'עץ': 'rustic', 'נורות': 'rustic', 'כוכבים': 'night-gold', 'לילה': 'night-gold', 'לבבות': 'hearts', 'מרוק': 'moroccan', 'תימנ': 'yemenite', 'מנדל': 'mandala', 'הוד': 'mandala',
    'ירושלי': 'jerusalem', 'תכלת': 'tallit', 'גרפיטי': 'urban', 'רחוב': 'urban', 'ניאון': 'urban', 'פרפר': 'butterflies', 'עננ': 'clouds', 'ירח': 'clouds', 'ארנב': 'bunny', 'ספארי': 'safari', 'חיות': 'safari', 'ג׳ונגל': 'safari', 'חלל': 'space', 'חד קרן': 'unicorn', 'חד־קרן': 'unicorn', 'קשת': 'unicorn', 'ממתק': 'candy', 'בלונ': 'balloons', 'נקי': 'modern', 'מינימל': 'modern', 'הייטק': 'tech', 'טכנולוג': 'tech', 'ראש השנה': 'pomegranate', 'רימונ': 'pomegranate', 'חנוכה': 'lights', 'פסח': 'spring', 'אביב': 'spring' };
  function said(map, t) { var o = []; Object.keys(map).forEach(function (w) { if (new RegExp('(^|[^\\u05d0-\\u05ea])[ובהל]?' + w).test(t) && o.indexOf(map[w]) < 0) o.push(map[w]); }); return o; }
  function readHere(t) {
    var l = EF.local(t), names = l.names || '', plain = function (w) { return !said(HUE, w).length && !said(WORDS, w).length; };
    if (!names) t.split(/[,.;\n]/).reverse().some(function (part) {
      var m = part.trim().match(/(?:^|\sשל\s+)([\u05d0-\u05ea]{2,})\s+ו([\u05d0-\u05ea]{2,})$/), one = part.trim().match(/\sשל\s+([\u05d0-\u05ea]{2,})$/);
      if (m && plain(m[1]) && plain(m[2])) names = m[1] + ' & ' + m[2]; else if (one && plain(one[1])) names = one[1]; return !!names;
    });
    return { type: l.type, names: names, colors: said(HUE, t).slice(0, 4).join(', '), directions: said(WORDS, t) };
  }
  FS.readDescription = readHere;
  function plan(text, chosen) {
    var form = EF.read(), base = { type: form.type, names: form.names, hashtag: form.hashtag, date: form.date, greeting: '', colors: '', theme: '', font: '' };
    if (!text) return Promise.resolve(Object.assign(base, { want: chosen, seed: Date.now() % 997 }));
    var types = FS.EVENTS.map(function (e) { return e.id + '=' + e.name; }).join(', '), prompt = 'You are the art director of an event photo-magnet studio. The customer describes the event (Hebrew): "' + text.replace(/"/g, "'") + '". Answer ONLY JSON: ' +
      '{"type":"one of: ' + types + '","names":"the celebrants\' names or title in Hebrew exactly as given, or empty","hashtag":"or empty","greeting":"short Hebrew greeting","colors":"the palette in English, 2-4 colours; empty if not said","theme":"the visual theme in English, up to 25 words: motifs, style, mood; no names and no words to write",' +
      '"font":"one of: ' + FS.FONTS.map(function (f) { return f[0]; }).join(', ') + '","directions":["4 different ids that suit best, from: ' + DIRS.map(function (d) { return d[0]; }).join(', ') + '"]}';
    var here = readHere(text), slow = new Promise(function (ok, no) { setTimeout(function () { no(new Error('slow')); }, TEXT_WAIT); });
    return Promise.race([FS.askServer({ action: 'ai', tag: 'photo', prompt: prompt }), slow]).then(function (r) {
      if (!r || !r.ok) throw new Error('ai-failed');
      return JSON.parse(String(r.text).replace(/^[^{]*/, '').replace(/[^}]*$/, ''));
    }).catch(function () { return here; }).then(function (j) {
      var str = function (v, n) { return typeof v === 'string' ? v.trim().slice(0, n) : ''; };
      return Object.assign(base, { type: (FS.EVENTS.filter(function (e) { return e.id === j.type || e.name === j.type; })[0] || { id: here.type }).id, names: str(j.names, 60) || here.names || base.names, hashtag: str(j.hashtag, 40) || base.hashtag, greeting: str(j.greeting, 80), colors: str(j.colors, 120) || here.colors, theme: str(j.theme, 240),
        font: FS.FONTS.some(function (f) { return f[0] === j.font; }) ? j.font : '', want: chosen.length ? chosen : (Array.isArray(j.directions) ? j.directions : []), seed: seedOf(text) });
    });
  }

  /* ---------- the layout guide and the prompt ---------- */
  /* the magnet's page in pixels (long side 1500) and its photo window: even margins, and a band under it for the names */
  FS.designBox = function (o) {
    var f = o.fmt === 'cm' ? { w: o.cmw || 5, h: o.cmh || 7.5 } : FS.fmt(o.fmt) || FS.fmt('magnet'), k = 1500 / Math.max(f.w, f.h), W = Math.round(f.w * k), H = Math.round(f.h * k), m = Math.min(W, H);
    var s = Math.round(m * 0.115), b = Math.round(m * (H > W ? 0.3 : 0.25));
    return { W: W, H: H, win: { x: s, y: s, w: W - 2 * s, h: H - s - b } };
  };
  function b64(c) { return c.toDataURL('image/jpeg', 0.92).split(',')[1]; }
  function scaled(c, long) { var k = Math.min(1, long / Math.max(c.width, c.height)), o = FS.canvas(Math.round(c.width * k), Math.round(c.height * k)), x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, o.width, o.height); return o; }
  function guide(box, paper) {
    var c = FS.canvas(box.W, box.H), x = c.getContext('2d'); x.fillStyle = paper; x.fillRect(0, 0, box.W, box.H);
    x.fillStyle = '#00ff00'; x.fillRect(box.win.x, box.win.y, box.win.w, box.win.h); return c;
  }
  var RULES = 'The flat pure green (#00FF00) rectangle is the photo window: keep it exactly where it is, the same size, perfectly flat green, with nothing over it. No text, letters, numbers, logos, people or photo anywhere. ';
  FS.newFramePrompt = function (d, p) {
    return 'This picture is the layout of a fridge photo-magnet frame. Paint the finished decorative frame on the plain border around the green window, on all sides, out to the edges of the picture. ' + RULES +
      'Design: ' + d[6] + '. ' + (p.theme ? 'The event: ' + p.theme + '. ' : 'For a ' + (EN[p.type] || 'celebration') + '. ') + (p.colors ? 'Use this colour palette: ' + p.colors + '. ' : '') +
      'The strip under the window is an empty name plate: plain background only, no ornament, line, moon or flower in it. Ornaments stay in the top and side edges and the far corners, and nothing hangs over the green window. ' +
      'Flat front view, print quality, crisp fine detail, balanced composition, the work of a top stationery designer.';
  };
  var MORE = [
    ['גרסה קרובה', 'Keep the same style, motifs and colours, and arrange the ornaments in a new way.'],
    ['צבעים אחרים', 'Keep the same style and motifs, and change the whole palette to a different harmonious one.'],
    ['עדין יותר', 'Keep the same motifs and colours in a lighter, more minimal version with fewer and finer ornaments and more calm space.']
  ];
  FS.moreFramePrompt = function (k) { return 'This picture is a decorative photo-magnet frame. Design a new frame of the same family. ' + RULES + MORE[k][1] + ' The strip under the window is an empty name plate: plain background only. Nothing hangs over the green window. Flat front view, edge to edge, print quality, crisp fine detail.'; };

  /* leaves over the window leave dark green shadows of it: those next to the cut are cut too, and a green edge loses its green */
  function noGreen(c, w) {   /* w: the window that was found; green outside it belongs to the design */
    var x = c.getContext('2d'), W = c.width, H = c.height, d = x.getImageData(0, 0, W, H), p = d.data, q = [], i, m = 2;
    var X0 = Math.max(1, w.x - m), Y0 = Math.max(1, w.y - m), X1 = Math.min(W - 2, w.x + w.w + m), Y1 = Math.min(H - 2, w.y + w.h + m);
    function spill(k) { var r = p[k], g = p[k + 1], b = p[k + 2]; return p[k + 3] > 0 && g > 28 && g > 1.75 * r && g > 1.75 * b; }
    for (var y = Y0; y <= Y1; y++) for (var xx = X0; xx <= X1; xx++) { var a0 = (y * W + xx) * 4; if (p[a0 + 3] && p[a0 + 1] > 120 && spill(a0)) p[a0 + 3] = 0; if (!p[a0 + 3]) q.push(y * W + xx); }
    var edge = [];
    while (q.length) {
      i = q.pop(); var ix = i % W, iy = (i / W) | 0; if (ix < X0 || ix > X1 || iy < Y0 || iy > Y1) continue;
      [i - 1, i + 1, i - W, i + W].forEach(function (n) { var k = n * 4; if (!p[k + 3]) return; if (spill(k)) { p[k + 3] = 0; q.push(n); } else edge.push(n); });
    }
    /* the pixels around the cut: no green over the other two colours when they are clearly tinted by the window */
    edge.forEach(function (n) { for (var dy = -3; dy <= 3; dy++) for (var dx = -3; dx <= 3; dx++) { var k = (n + dy * W + dx) * 4; if (k < 0 || k >= p.length || !p[k + 3]) continue; var top = Math.max(p[k], p[k + 2]); if (p[k + 1] > top * 1.35) p[k + 1] = Math.round(top * 1.1); } });
    /* a design with no green of its own: what is green over the window (light through feathers, a glow) is the window's colour */
    var out = 0, tint = 0, G = function (k) { return p[k + 3] > 0 && p[k + 1] > 40 && p[k + 1] > 1.06 * Math.max(p[k], p[k + 2]); };
    for (y = 0; y < H; y += 3) for (xx = 0; xx < W; xx += 3) if (y < Y0 || y > Y1 || xx < X0 || xx > X1) { out++; if (G((y * W + xx) * 4)) tint++; }
    if (out && tint / out < 0.015) for (y = Y0; y <= Y1; y++) for (xx = X0; xx <= X1; xx++) { i = (y * W + xx) * 4; if (G(i)) p[i + 1] = Math.max(p[i], p[i + 2]); }
    x.putImageData(d, 0, 0);
  }
  /* where the names stand: when the model drew something there, its own average colour is laid softly over it, so they read */
  function calmBand(c, h) {
    var y = h.y + h.h, bh = c.height - y, x = c.getContext('2d'); if (bh < c.height * 0.06) return;
    var X = Math.round(c.width * 0.2), Y = Math.round(y + bh * 0.18), w = Math.round(c.width * 0.6), hh = Math.round(bh * 0.66), d = x.getImageData(X, Y, w, hh).data, n = 0, s = [0, 0, 0], l = 0, l2 = 0;
    for (var i = 0; i < d.length; i += 16) if (d[i + 3] > 200) { var v = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]; s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; l += v; l2 += v * v; n++; }
    var dev = n ? Math.sqrt(Math.max(0, l2 / n - (l / n) * (l / n))) : 0; if (dev < 9) return;
    var o = FS.canvas(c.width, c.height), z = o.getContext('2d'); z.filter = 'blur(' + Math.round(bh * 0.13) + 'px)'; z.globalAlpha = dev > 40 ? 1 : 0.9;
    z.fillStyle = 'rgb(' + s.map(function (v) { return Math.round(v / n); }).join(',') + ')'; z.beginPath(); z.ellipse(c.width / 2, y + bh * 0.5, c.width * (dev > 40 ? 0.37 : 0.33), bh * (dev > 40 ? 0.42 : 0.36), 0, 0, 7); z.fill();
    x.save(); x.globalCompositeOperation = 'source-atop'; x.drawImage(o, 0, 0); x.restore();
  }
  /* the frame cut out of the answer; the colour of the names from the band they stand on */
  /* a frame with nothing drawn around the window (the model put its drawing inside the window, and it was cut away) */
  function bare(c, h) {
    var S = 96, o = FS.canvas(S, S), x = o.getContext('2d'); x.drawImage(c, 0, 0, S, S); var d = x.getImageData(0, 0, S, S).data, n = 0, l = [0, 0, 0], l2 = [0, 0, 0], end = Math.round((h.y + h.h) / c.height * S), m = [Math.round(h.x / c.width * S), Math.round((h.x + h.w) / c.width * S), Math.round(h.y / c.height * S)];
    for (var y = 0; y < end; y++) for (var i = 0; i < S; i++) { if (y > m[2] - 2 && i > m[0] - 2 && i < m[1] + 2) continue; var k = (y * S + i) * 4; for (var q = 0; q < 3; q++) { l[q] += d[k + q]; l2[q] += d[k + q] * d[k + q]; } n++; }
    var most = n ? Math.max.apply(null, l.map(function (v, z) { return Math.sqrt(Math.max(0, l2[z] / n - (v / n) * (v / n))); })) : 99; return most < 9;
  }
  function cut(img, box) {
    var k = FS.keyGreenWindow(img, box.W, box.H), want = box.win.w * box.win.h, c, h;
    if (k && k.hole.w * k.hole.h > want * 0.55 && k.hole.w * k.hole.h < want * 1.35) { c = k.canvas; h = k.hole; noGreen(c, h); }
    else {
      c = FS.canvas(box.W, box.H); var x = c.getContext('2d'), iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, s = Math.max(box.W / iw, box.H / ih);
      x.imageSmoothingQuality = 'high'; x.drawImage(img, (box.W - iw * s) / 2, (box.H - ih * s) / 2, iw * s, ih * s); h = box.win; x.clearRect(h.x, h.y, h.w, h.h);
    }
    if (bare(c, h)) throw new Error('bare');
    calmBand(c, h);
    /* the photo reaches a little under the frame, so no thin line shows between them */
    var B = Math.round(Math.min(box.W, box.H) * 0.009);
    return { canvas: c, ink: FS.inkOn(c, h), hole: { x: (h.x - B) / box.W, y: (h.y - B) / box.H, w: (h.w + 2 * B) / box.W, h: (h.h + 2 * B) / box.H } };
  }
  function lum(r, g, b) { return [r, g, b].map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce(function (s, v, i) { return s + v * [0.2126, 0.7152, 0.0722][i]; }, 0); }
  FS.inkOn = function (c, hole) {
    var y = hole.y + hole.h, bh = c.height - y; if (bh < 8) return '#ffffff';
    var d = c.getContext('2d').getImageData(Math.round(c.width * 0.2), Math.round(y + bh * 0.2), Math.round(c.width * 0.6), Math.max(1, Math.round(bh * 0.6))).data, s = [0, 0, 0], n = 0;
    for (var i = 0; i < d.length; i += 64) if (d[i + 3] > 200) { s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; n++; }
    if (!n) return '#ffffff'; var L = lum(s[0] / n, s[1] / n, s[2] / n);
    return (L + 0.05) / (lum(43, 33, 24) + 0.05) > (lum(255, 248, 234) + 0.05) / (L + 0.05) ? '#2b2118' : '#fff8ea';
  };
  /* a drawing that went into the window is asked for once more, with the point said again */
  FS.aiNewFrame = function (o) {
    return askFrame(o).catch(function (e) { if (!e || e.message !== 'bare') throw e; return askFrame(Object.assign({}, o, { prompt: o.prompt + ' Important: draw all the ornaments on the border OUTSIDE the green rectangle, all around it; the green rectangle itself stays empty green.' })); });
  };
  function askFrame(o) {
    var box = o.box, src = o.from || guide(box, o.paper), W = box.W, H = box.H, gw = W >= H ? 1024 : Math.round(1024 * W / H / 16) * 16, gh = W >= H ? Math.round(1024 * H / W / 16) * 16 : 1024;
    return FS.askServer({ action: 'restyle', prompt: o.prompt, image: b64(scaled(src, 1280)), small: b64(scaled(src, 496)), mime: 'image/jpeg', w: gw, h: gh }).then(function (r) {
      if (!r || !r.ok || !r.image) throw new Error(r && r.error || 'ai-failed');
      return FS.loadImg('data:' + (r.mime || 'image/png') + ';base64,' + r.image);
    }).then(function (im) { return cut(im, box); });
  }

  /* ---------- the window ---------- */
  var root = document.createElement('div'); root.id = 'ad'; root.hidden = true; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-labelledby', 'ad-h');
  root.innerHTML = '<div class="ad-box"><header><h2 id="ad-h">🎨 עיצוב מגנט חדש עם AI</h2><button type="button" class="ad-x" id="ad-close" aria-label="סגירה">✕</button></header>' +
    '<div class="ad-form"><label class="ad-l" for="ad-text">מתארים את האירוע: סוג, צבעים, סגנון ושמות</label>' +
    '<textarea id="ad-text" rows="2" maxlength="600" placeholder="למשל: חתונה בוהו בגן, צבעי ירוק זית ושמנת, נועה ודניאל"></textarea>' +
    '<div class="ad-row"><label>אירוע <select id="ad-type"></select></label><label>גודל <select id="ad-fmt"></select></label></div>' +
    '<details class="ad-dirs"><summary>🧭 בחירת כיווני עיצוב <small id="ad-dn"></small></summary><p class="ad-hint">עד 4. בלי בחירה, ה־AI בוחר ארבעה כיוונים שונים שמתאימים לאירוע.</p><div id="ad-chips"></div></details>' +
    '<div class="ad-row"><button type="button" class="ad-go" id="ad-go">✨ לעצב 4 מגנטים</button><span class="ad-hint" id="ad-left"></span></div></div>' +
    '<p class="ad-st" id="ad-st" role="status"></p><div class="ad-grid" id="ad-grid"></div></div>';
  document.body.appendChild(root);
  var jobs = [], chosen = [], run = 0, busy = false, last = null, back = null;
  $('#ad-type', root).innerHTML = $('#ev-type').innerHTML;
  $('#ad-fmt', root).innerHTML = $('#ev-fmt').innerHTML;

  function count() { return chosen.length || 4; }
  function chips() {
    var type = $('#ad-type', root).value, l = DIRS.slice().sort(function (a, b) { return (b[3].split(' ').indexOf(type) > -1) - (a[3].split(' ').indexOf(type) > -1); });
    $('#ad-chips', root).innerHTML = l.map(function (d) { var on = chosen.indexOf(d[0]) > -1; return '<button type="button" data-d="' + d[0] + '" aria-pressed="' + on + '"' + (on ? ' class="on"' : '') + '><i>' + d[2] + '</i> <span>' + esc(d[1]) + '</span></button>'; }).join('');
    head();
  }
  function head() {
    $('#ad-dn', root).textContent = chosen.length ? '(' + chosen.length + ')' : '';
    $('#ad-go', root).textContent = busy ? '⏹ עצירה' : ['', '✨ לעצב מגנט אחד', '✨ לעצב 2 מגנטים', '✨ לעצב 3 מגנטים', '✨ לעצב 4 מגנטים'][count()];
    var a = FS.aiLeftInfo; $('#ad-left', root).textContent = 'כל עיצוב הוא יצירה אחת מהמכסה' + (a && !a.unlimited && a.left != null ? ' · נשארו ' + a.left : '');
    $$('[data-more]', root).forEach(function (b) { b.disabled = busy; });
  }
  function status(t) { $('#ad-st', root).textContent = t || ''; }
  function btn(k, i, text, tip, cls) { return '<button type="button" data-' + k + '="' + i + '"' + (tip ? ' title="' + esc(tip) + '"' + (text === '💾' ? ' aria-label="' + esc(tip) + '"' : '') : '') + (cls === 'off' ? ' disabled' : cls ? ' class="' + cls + '"' : '') + '>' + text + '</button>'; }
  function cards() {
    var g = $('#ad-grid', root);
    g.innerHTML = jobs.map(function (j, i) {
      var a = 'style="aspect-ratio:' + j.box.W + '/' + j.box.H + '"';
      return '<figure class="ad-c ' + j.st + '"><div class="ad-pic" ' + a + '>' + (j.st === 'ok' ? '' : '<span>' + (j.st === 'wait' ? '🎨 מעצב…' : '⚠️ ' + esc(j.err || 'לא הצליח')) + '</span>') + '</div><figcaption>' + esc(j.name) + '</figcaption>' +
        (j.st === 'ok' ? '<div class="ad-b">' + btn('use', i, '✔ בחירה', '', 'ad-use') + btn('more', i, '🔁 עוד 3 כמו זה', 'שלוש גרסאות חדשות של העיצוב הזה: קרובה, בצבעים אחרים ועדינה יותר. 3 יצירות מהמכסה.') + btn('keep', i, '💾', 'שמירה למסגרות שלי', j.id ? 'off' : '') + '</div>'
          : j.st === 'err' ? '<div class="ad-b">' + btn('again', i, '↻ לנסות שוב') + '</div>' : '') + '</figure>';
    }).join('');
    $$('.ad-pic', g).forEach(function (el, i) { if (jobs[i].pic) el.appendChild(jobs[i].pic); });
    head();
  }
  /* the finished magnet for the card: a photo of the user's (or a sample), the frame, the names */
  function preview(j) {
    return FS.addUserFrame(j.src, j.name, false, { hole: j.hole }).then(function (u) {
      var p = FS.cur(), o = magnet(j, u.id); o.keepPrefs = true; if (p) o.photo = p.src;
      return FS.magnetCanvas(o, 620).then(function (c) { delete FS.USER_FRAMES[u.id]; return c; }, function (e) { delete FS.USER_FRAMES[u.id]; throw e; });
    }).then(function (c) { c.setAttribute('role', 'img'); c.setAttribute('aria-label', j.name); j.pic = c; });
  }
  function magnet(j, id) {
    var p = j.plan, f = j.size; return { type: p.type, names: p.names, hashtag: p.hashtag, date: p.date, fmt: f.fmt, cmw: f.cmw, cmh: f.cmh, frame: 'u:' + id, frameRef: { kind: 'png', id: id, opacity: 1, tint: '#d4a843', tintAmt: 0, clip: false }, ink: j.ink, color: j.ink, font: p.font || j.font, logo: FS.prefs.event && FS.prefs.event.logo || '' };
  }
  function make(j) {
    j.st = 'wait'; j.err = ''; cards();
    var ready = j.from ? FS.loadImg(j.from.src).then(function (im) { var c = guide(j.box, '#ffffff'); c.getContext('2d').drawImage(im, 0, 0, j.box.W, j.box.H); return c; }) : Promise.resolve(null);
    return ready.then(function (from) { return FS.aiNewFrame({ box: j.box, paper: j.paper, prompt: j.prompt, from: from }); }).then(function (r) {
      j.src = r.canvas.toDataURL('image/png'); j.ink = r.ink; j.hole = r.hole; return preview(j);
    }).then(function () { j.st = 'ok'; }, function (e) { j.st = 'err'; j.code = e && e.message; j.err = j.code === 'bare' ? 'לא הצליח' : j.code === 'plan-limit' ? 'נגמרו עיצובי ה־AI להיום' : FS.aiError(j.code); }).then(cards);
  }
  /* two at a time; an allowance that ran out, or the stop button, ends the rest without asking for them */
  function go(list, again) {
    var me = ++run, next = 0; busy = true; jobs = list.concat(jobs.filter(function (j) { return j.st === 'ok' || again; })).slice(0, 24); cards(); status('🎨 מעצב… כל עיצוב מופיע ברגע שהוא מוכן.');
    function lane() {
      if (me !== run || next >= list.length) return Promise.resolve();
      var j = list[next++]; return make(j).then(function () { if (/^(plan-limit|quota|quota-plan|no-key)$/.test(j.code || '')) next = list.length; return lane(); });
    }
    return Promise.all([lane(), lane()]).then(function () {
      if (me !== run) return; busy = false;
      list.forEach(function (j) { if (j.st === 'wait') { j.st = 'err'; j.err = 'לא נוצר'; } }); cards();
      var ok = list.filter(function (j) { return j.st === 'ok'; }).length;
      status(ok ? '✔ מוכן. בוחרים עיצוב, או מבקשים עוד כמו עיצוב שאהבתם.' : 'אף עיצוב לא נוצר. ' + (list[0] && list[0].err || ''));
    });
  }
  function stop() {
    run++; busy = false; if (FS.aiStop) FS.aiStop();
    jobs = jobs.filter(function (j) { return j.st !== 'wait'; }); cards(); status('⏹ נעצר. העיצובים שכבר מוכנים נשארו.');
  }
  function sizeNow() { var f = EF.read(); return { fmt: $('#ad-fmt', root).value || 'magnet', cmw: f.cmw, cmh: f.cmh }; }
  function start() {
    if (busy) return stop();
    var text = $('#ad-text', root).value.trim(), type = $('#ad-type', root).value, n = count();
    if (!text && !chosen.length) { $('#ad-text', root).focus(); return status('מתארים את האירוע במשפט, או בוחרים כיווני עיצוב.'); }
    if (FS.can && !FS.can('ai')) return FS.planGate('ai');
    var me = ++run; busy = true; head(); status('🧭 קורא את התיאור ובוחר כיוונים…');
    var size = sizeNow();
    plan(text, chosen.slice()).then(function (p) {
      if (me !== run) return; if (!text) p.type = type; last = p;
      if (text) { $('#ad-type', root).value = p.type; chips(); }
      var logo = p.type === 'company' && FS.prefs.event && FS.prefs.event.logo; if (logo && !p.colors) p.colors = 'the brand colour ' + (hex(EF.read().color) || '#2563eb') + ' with matching neutrals';
      var box = FS.designBox(size);
      return go(FS.pickDirs(p.type, p.want, n, p.seed).map(function (d) { return { name: d[2] + ' ' + d[1], paper: d[4], font: d[5], prompt: FS.newFramePrompt(d, p), plan: p, size: size, box: box, st: 'wait' }; }));
    }).catch(function (e) { if (me !== run) return; busy = false; head(); status('⚠️ ' + FS.aiError(e && e.message)); });
  }
  function more(j) {
    if (busy) return; if (FS.can && !FS.can('ai')) return FS.planGate('ai');
    $('.ad-box', root).scrollTop = 0;
    go(MORE.map(function (m, k) { return { name: j.name.split(' · ')[0] + ' · ' + m[0], paper: j.paper, font: j.font, prompt: FS.moreFramePrompt(k), from: j, plan: j.plan, size: j.size, box: j.box, st: 'wait' }; }));
  }
  function keep(j) {
    if (j.id && FS.USER_FRAMES[j.id]) return Promise.resolve(j.id);
    return FS.addUserFrame(j.src, j.name, true, { ink: j.ink, hole: j.hole }).then(function (u) { j.id = u.id; FS.emit('frames'); return u.id; });
  }
  /* the chosen design goes into the event form (every word can be changed there) and on the marked photos, or the current one */
  function use(j) {
    status('🧲 מחיל את העיצוב…');
    return keep(j).then(function (id) {
      EF.write(magnet(j, id)); EF.save(); if (j.plan.greeting) EF.greets([j.plan.greeting]);
      var m = FS.marked(), list = m.length > 1 ? m : FS.cur() ? [FS.cur()] : null;
      return (list ? Promise.resolve(list) : EF.demo(FS.event(j.plan.type)).then(function (p) { return [p]; })).then(function (l) {
        var o = EF.read(); return l.reduce(function (ch, p) { return ch.then(function () { return FS.applyEvent(p, o, true); }); }, Promise.resolve());
      });
    }).then(function () {
      close(); FS.emit('doc'); if (FS.refreshStrip) FS.refreshStrip();
      if (!(FS.mate && FS.mate.isOn && FS.mate.isOn())) FS.openTab('event');
      FS.toast('🎨 העיצוב הוחל ונשמר במסגרות שלי. את השמות והתאריך עורכים כמו כל טקסט.', 5000);
    }).catch(function (e) { status('⚠️ ' + FS.aiError(e && e.message)); });
  }

  function open(text) {
    back = document.activeElement; var f = EF.read();
    if (text) $('#ad-text', root).value = text;
    if (!busy && !jobs.length) { $('#ad-type', root).value = f.type; $('#ad-fmt', root).value = f.fmt || 'magnet'; }
    root.hidden = false; document.body.classList.add('ad-on'); chips(); $('#ad-text', root).focus();
    if (text) start();
  }
  function close() { root.hidden = true; document.body.classList.remove('ad-on'); if (back && back.focus) back.focus(); }
  $('#ad-type', root).addEventListener('change', chips);
  $('#ad-go', root).addEventListener('click', start);
  $('#ad-close', root).addEventListener('click', close);
  root.addEventListener('click', function (e) {
    if (e.target === root) return close();
    var b = e.target.closest('button'); if (!b) return; var s = b.dataset;
    if (s.d) { var i = chosen.indexOf(s.d); if (i > -1) chosen.splice(i, 1); else if (chosen.length < 4) chosen.push(s.d); else return status('אפשר לבחור עד 4 כיוונים.'); b.classList.toggle('on', i < 0); b.setAttribute('aria-pressed', i < 0); head(); }
    else if (s.use) use(jobs[s.use]); else if (s.more) more(jobs[s.more]);
    else if (s.keep) { b.disabled = true; keep(jobs[s.keep]).then(function () { FS.toast('💾 נשמר במסגרות שלי'); }); }
    else if (s.again && !busy) { var j = jobs[s.again]; if (FS.can && !FS.can('ai')) return FS.planGate('ai'); jobs.splice(s.again, 1); j.code = ''; go([j], true); }
  });
  /* the studio's shortcuts stay quiet under the window; Tab stays inside it */
  window.addEventListener('keydown', function (e) {
    if (root.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'Tab') { var l = $$('button:not(:disabled), textarea, select, summary', root).filter(function (x) { return x.offsetParent; }), a = document.activeElement; if (e.shiftKey && (a === l[0] || !root.contains(a))) { e.preventDefault(); l[l.length - 1].focus(); } else if (!e.shiftKey && (a === l[l.length - 1] || !root.contains(a))) { e.preventDefault(); l[0].focus(); } }
    e.stopImmediatePropagation();
  }, true);
  FS.on('ai-left', head);
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-ad-open]')) { e.preventDefault(); open(); } });
  $('#mg-make').addEventListener('click', function () { open($('#mg-prompt').value.trim()); });
  FS.aiDesigns = { open: open, close: close, jobs: function () { return jobs; }, plan: function () { return last; } };
})();
