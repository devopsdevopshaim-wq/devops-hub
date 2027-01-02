/* The AI panel (the "סגנונות" tab): real image AI on the hubs server (Gemini, then FLUX on Cloudflare) that redraws the
   photo and keeps the people. A combination builder (style × world × costume × atmosphere, or 🎲 a surprise), ready
   combinations, single styles and free text. Every run can be stopped in the middle (⏹ on the busy sign). */
(function () {
  'use strict';
  var FS = window.FS, $ = FS.$, $$ = FS.$$;
  var KEEP = FS.AI_KEEP || '';
  /* for the viral ideas the scene, framing (and in two of them the age) change on purpose: only the people stay recognisable */
  var KEEP_FREE = ' IMPORTANT: these are real people from an event. Keep every person clearly recognisable to their family (same face features, skin tone, hair and expression) and keep the same number of people. No text, no letters, no watermark. Highly detailed, professional quality.';

  /* [id, Hebrew name, icon, what it adds to the prompt] */
  var STYLE = [
    ['photo', 'צילום אמיתי', '📷', 'Keep it a realistic, high-end photograph with natural skin and real lighting'],
    ['3d', 'סרט אנימציה תלת־ממד', '🧸', 'Render it as a still from a modern 3D animated family movie, soft cinematic light, expressive eyes, smooth stylized characters'],
    ['anime', 'אנימה', '🌸', 'Draw it as a beautiful Japanese anime illustration with clean line art and cel shading'],
    ['ghibli', 'אנימה מצוירת ביד', '🍃', 'Paint it as a hand-painted Japanese animated film frame, soft watercolour backgrounds, warm nostalgic light'],
    ['comic', 'קומיקס', '💥', 'Draw it as a vintage American comic book panel with bold ink outlines, halftone dots and vivid flat colours'],
    ['cartoon', 'מצויר מהטלוויזיה', '📺', 'Draw it as a colourful 2D TV cartoon with simple bold shapes and thick outlines'],
    ['clay', 'פלסטלינה', '🧱', 'Make it a claymation stop-motion scene, characters of modelling clay with fingerprint texture, miniature set'],
    ['bricks', 'לבני צעצוע', '🟥', 'Build the whole scene from colourful plastic toy bricks with minifigure-style people'],
    ['plush', 'בובות פרווה', '🧸', 'Make everyone soft plush toys with fabric and stitching'],
    ['oil', 'ציור שמן', '🖼️', 'Paint it as a classical oil painting with visible brush strokes and rich museum lighting'],
    ['water', 'צבעי מים', '💧', 'Paint it as a delicate watercolour on textured paper with soft washes'],
    ['pixel', 'משחק וידאו רטרו', '👾', 'Draw it as colourful 16-bit pixel art from a retro video game'],
    ['game', 'עטיפת משחק מחשב', '🎮', 'Make it a dramatic open-world video game cover illustration with painterly realism'],
    ['pop', 'פופ־ארט', '🟨', 'Make it bold pop art with flat bright colours, thick outlines and Ben-Day dots'],
    ['neon', 'ניאון', '💡', 'Make it glowing neon line art on a dark background, vivid electric colours'],
    ['paper', 'גזרי נייר', '✂️', 'Make it a layered paper-cut craft diorama with soft shadows between the paper layers'],
    ['lowpoly', 'לואו־פולי', '🔷', 'Make it a low-poly 3D render made of flat-shaded triangles'],
    ['statue', 'פסל שיש', '🏛️', 'Turn everyone into polished white marble statues, museum lighting'],
    ['gold', 'פסל זהב', '🏆', 'Turn everyone into shiny gold statues on a marble plinth'],
    ['chibi', 'סטיקר צ׳יבי', '🍡', 'Draw everyone as cute chibi characters with big heads, as a die-cut sticker with a white border'],
    ['caric', 'קריקטורה', '😜', 'Draw it as a friendly, funny caricature with exaggerated but kind features'],
    ['sketch', 'רישום עיפרון', '✏️', 'Draw it as a realistic graphite pencil drawing with fine shading'],
    ['1920', 'צילום מ־1920', '🎞️', 'Make it an authentic 1920s sepia photograph with film grain and an aged border'],
    ['80s', 'שנות ה־80', '📼', 'Make it an authentic 1980s photo with film colours and retro flash'],
    ['ukiyoe', 'הדפס יפני', '🌊', 'Make it a traditional Japanese ukiyo-e woodblock print'],
    ['glass', 'ויטראז׳', '⛪', 'Make it a glowing stained-glass window with lead lines and jewel colours'],
    ['magazine', 'שער מגזין אופנה', '📰', 'Make it a glossy high-fashion magazine cover photo, studio lighting, editorial retouching, elegant poses (no text)'],
    ['cinema', 'פריים מסרט הוליוודי', '🎞️', 'Make it a still from a big-budget Hollywood movie, anamorphic cinematic light, teal and orange colour grade, shallow depth of field'],
    ['noir', 'קולנוע נואר', '🕵️', 'Make it a 1940s film-noir photograph, dramatic black and white, hard shadows from window blinds, smoky mood'],
    ['polaroid', 'פולארויד וינטג׳', '📸', 'Make it a faded vintage instant-film photograph with soft warm colours, light leaks and gentle grain'],
    ['renaissance', 'ציור רנסנס', '🖼️', 'Paint it as a Renaissance master oil painting, rich chiaroscuro, classical composition, fine cracked varnish'],
    ['impression', 'אימפרסיוניזם', '🌻', 'Paint it in the style of French impressionism, loose visible brush strokes, dappled sunlight, soft pastel colours'],
    ['charcoal', 'פחם על נייר', '✏️', 'Draw it as an expressive charcoal drawing on textured paper, deep blacks and soft smudged shading'],
    ['mosaic', 'פסיפס רומי', '🧩', 'Make it an ancient Roman floor mosaic of small stone tiles with natural earthy colours'],
    ['origami', 'אוריגמי', '🦢', 'Make everything look folded from origami paper, crisp folds, soft studio light, paper texture'],
    ['knit', 'סרוג ביד', '🧶', 'Make everything look hand-knitted from soft wool yarn, cosy stitches, warm light'],
    ['cyber', 'סייברפאנק', '🌆', 'Make it a cyberpunk scene, neon pink and cyan light, rain-soaked reflections, futuristic details'],
    ['fantasy', 'פנטזיה אפית', '🐉', 'Paint it as epic fantasy book-cover art, dramatic light, rich detail, heroic atmosphere'],
    ['wedding', 'צילום חתונה יוקרתי', '💍', 'Make it a luxury fine-art wedding photograph, soft romantic light, creamy bokeh, elegant and timeless'],
    ['bw', 'שחור־לבן אמנותי', '⚫', 'Make it a fine-art black and white portrait photograph with rich tones and soft contrast']
  ];
  var WORLD = [
    ['', 'בלי שינוי רקע', '🖼️', ''],
    ['beach', 'חוף טרופי', '🏝️', 'a sunny tropical beach with turquoise water and palm trees'],
    ['snow', 'חורף מושלג', '❄️', 'a snowy winter wonderland with falling snow and warm lights'],
    ['space', 'החלל', '🚀', 'outer space with Earth, stars and a nebula behind them'],
    ['moon', 'על הירח', '🌕', 'the surface of the Moon with Earth rising in the black sky'],
    ['sea', 'מתחת למים', '🐠', 'an underwater coral reef with tropical fish and sun rays'],
    ['forest', 'יער קסום', '🧚', 'an enchanted glowing forest with fireflies and giant mushrooms'],
    ['castle', 'טירה מימי הביניים', '🏰', 'a grand medieval castle courtyard'],
    ['paris', 'פריז בלילה', '🗼', 'Paris at night with the Eiffel Tower sparkling behind them'],
    ['nyc', 'ניו יורק', '🗽', 'Times Square in New York at night with bright billboards'],
    ['tokyo', 'טוקיו בניאון', '🏮', 'a rainy neon-lit Tokyo street at night'],
    ['venice', 'ונציה', '🛶', 'a gondola on a Venice canal at sunset'],
    ['santorini', 'סנטוריני', '🇬🇷', 'the white and blue houses of Santorini above the sea'],
    ['egypt', 'מצרים העתיקה', '🐫', 'ancient Egypt with the pyramids and the Sphinx'],
    ['jerusalem', 'ירושלים העתיקה', '🕍', 'the Old City of Jerusalem in golden evening light'],
    ['west', 'עיירה במערב הפרוע', '🤠', 'a wild-west desert town at sunset'],
    ['dino', 'ג׳ונגל עם דינוזאורים', '🦖', 'a prehistoric jungle with friendly dinosaurs around them'],
    ['safari', 'ספארי באפריקה', '🦒', 'an African safari with giraffes and elephants at golden hour'],
    ['candy', 'ארץ הממתקים', '🍭', 'a whimsical candy land made of sweets, lollipops and chocolate rivers'],
    ['magic', 'בית ספר לקוסמים', '🪄', 'the great hall of a magic school with floating candles'],
    ['future', 'עיר עתידנית', '🌆', 'a futuristic city with flying cars and glass towers'],
    ['redcarpet', 'השטיח האדום', '🎬', 'a Hollywood red carpet premiere with flashing cameras'],
    ['stage', 'במה של הופעה', '🎤', 'a huge concert stage with lights and a cheering crowd'],
    ['clouds', 'בין העננים', '☁️', 'soft pastel clouds high in the sky at sunrise'],
    ['ice', 'ארמון קרח', '🧊', 'a sparkling ice palace'],
    ['jungle', 'ג׳ונגל טרופי', '🌴', 'a lush rainforest with a waterfall'],
    ['maldives', 'וילה במלדיביים', '🌴', 'an overwater villa in the Maldives with crystal lagoon and sunset sky'],
    ['london', 'לונדון', '💂', 'a London street with red buses, Big Ben and soft drizzle'],
    ['rome', 'רומא', '🏛️', 'the Colosseum and old Roman streets in warm afternoon light'],
    ['dubai', 'דובאי', '🏙️', 'the Dubai skyline at dusk with glittering skyscrapers'],
    ['northern', 'זוהר צפוני', '🌌', 'a snowy landscape under bright green northern lights'],
    ['desert', 'מדבר וגמלים', '🐫', 'golden desert dunes with camels at sunset'],
    ['garden', 'גן פרחים', '🌷', 'a blooming flower garden full of roses and tulips'],
    ['library', 'ספרייה קסומה', '📚', 'a grand old library with towering bookshelves and warm lamps'],
    ['circus', 'קרקס', '🎪', 'a colourful vintage circus tent with lights and performers'],
    ['ballroom', 'אולם נשפים', '🕯️', 'a grand palace ballroom with crystal chandeliers and golden walls'],
    ['underwater', 'עיר אטלנטיס', '🐚', 'the sunken city of Atlantis with glowing coral and fish'],
    ['mountains', 'פסגת הרים', '🏔️', 'a dramatic mountain peak above the clouds at sunrise']
  ];
  var OUTFIT = [
    ['', 'הבגדים שלהם', '👕', ''],
    ['hero', 'גיבורי על', '🦸', 'colourful superhero suits with capes and emblems'],
    ['royal', 'מלכים ומלכות', '👑', 'royal robes and crowns'],
    ['astro', 'אסטרונאוטים', '👩‍🚀', 'astronaut space suits'],
    ['pirate', 'פיראטים', '🏴‍☠️', 'pirate outfits with hats and sashes'],
    ['wizard', 'קוסמים', '🧙', 'wizard robes and pointy hats'],
    ['knight', 'אבירים', '🛡️', 'shining knight armour'],
    ['cowboy', 'קאובויים', '🤠', 'cowboy hats, vests and boots'],
    ['ninja', 'נינג׳ות', '🥷', 'ninja outfits'],
    ['gala', 'ערב גאלה', '🤵', 'elegant black-tie gala outfits: tuxedos and ball gowns'],
    ['gatsby', 'שנות ה־20', '🎩', 'glamorous 1920s outfits with feathers, pearls and bow ties'],
    ['rock', 'כוכבי רוק', '🎸', 'rock-star outfits with leather jackets'],
    ['viking', 'ויקינגים', '🪓', 'viking furs and helmets'],
    ['roman', 'רומאים', '🏛️', 'ancient Roman togas and laurel wreaths'],
    ['samurai', 'סמוראים', '⚔️', 'samurai armour and kimonos'],
    ['steampunk', 'סטימפאנק', '⚙️', 'steampunk outfits with goggles and brass gears'],
    ['hawaii', 'הוואי', '🌺', 'Hawaiian shirts and flower leis'],
    ['chef', 'שפים', '👨‍🍳', 'chef jackets and tall white hats'],
    ['sport', 'נבחרת ספורט', '⚽', 'matching sports team jerseys'],
    ['animals', 'חיות', '🦁', 'cute animal versions of themselves (a fitting animal for each), same clothes'],
    ['angels', 'מלאכים', '🕊️', 'soft white angel wings and glowing halos'],
    ['wedding', 'חתן וכלה', '👰', 'elegant wedding dress and tailored groom suit'],
    ['princess', 'נסיכות ונסיכים', '👸', 'fairy-tale princess gowns and prince outfits with crowns'],
    ['spy', 'סוכנים חשאיים', '🕶️', 'sleek black spy suits and sunglasses'],
    ['fairy', 'פיות', '🧚', 'sparkling fairy outfits with delicate translucent wings'],
    ['80sfit', 'שנות ה־80', '📼', 'colourful 1980s outfits, neon windbreakers and big hair'],
    ['retro50', 'שנות ה־50', '🎙️', '1950s rock-and-roll outfits, polka dots and leather jackets'],
    ['dancers', 'רקדנים', '💃', 'glamorous ballroom dance costumes'],
    ['doctors', 'רופאים', '🩺', 'doctors in white coats and scrubs']
  ];
  var MOOD = [
    ['', 'רגיל', '✨', ''],
    ['golden', 'שעת זהב', '🌅', 'warm golden-hour sunlight'],
    ['fireworks', 'זיקוקים', '🎆', 'colourful fireworks in the sky'],
    ['confetti', 'קונפטי', '🎉', 'confetti and streamers falling'],
    ['sparkle', 'נצנוצי קסם', '✨', 'magical sparkles and glowing particles'],
    ['petals', 'עלי ורדים', '🌹', 'rose petals floating in the air'],
    ['balloons', 'בלונים', '🎈', 'colourful balloons around them'],
    ['snowfall', 'שלג יורד', '🌨️', 'gentle snowfall'],
    ['rainbow', 'קשת', '🌈', 'a bright rainbow'],
    ['lanterns', 'פנסים מרחפים', '🏮', 'glowing floating lanterns'],
    ['cherry', 'פריחת דובדבן', '🌸', 'cherry blossoms'],
    ['storm', 'סערה דרמטית', '⚡', 'a dramatic stormy sky with lightning'],
    ['spot', 'זרקורים ועשן', '🔦', 'stage spotlights and soft smoke'],
    ['bokeh', 'אורות מטושטשים', '✨', 'soft dreamy bokeh lights in the background'],
    ['candle', 'אור נרות', '🕯️', 'warm intimate candlelight'],
    ['moonlight', 'אור ירח', '🌙', 'cool silver moonlight and a starry sky'],
    ['butterflies', 'פרפרים', '🦋', 'colourful butterflies fluttering around'],
    ['bubbles', 'בועות סבון', '🫧', 'floating iridescent soap bubbles'],
    ['hearts', 'לבבות', '💖', 'little floating hearts and a romantic glow']
  ];
  /* ready combinations: style, world, outfit, mood */
  var COMBOS = [
    ['גיבורי על בניו יורק', '🦸', '3d', 'nyc', 'hero', 'fireworks'],
    ['אסטרונאוטים על הירח', '🌕', 'photo', 'moon', 'astro', ''],
    ['מלכים בטירה', '👑', 'oil', 'castle', 'royal', 'golden'],
    ['פיראטים בחוף', '🏴‍☠️', '3d', 'beach', 'pirate', 'golden'],
    ['קוסמים בבית הספר לקסם', '🪄', 'photo', 'magic', 'wizard', 'sparkle'],
    ['אנימה בטוקיו', '🏮', 'anime', 'tokyo', '', 'lanterns'],
    ['ערב גאלה בשטיח האדום', '🎬', 'photo', 'redcarpet', 'gala', 'spot'],
    ['שנות ה־20 בפריז', '🗼', '1920', 'paris', 'gatsby', ''],
    ['כוכבי רוק על הבמה', '🎸', 'photo', 'stage', 'rock', 'spot'],
    ['ספארי עם חיות', '🦒', 'ghibli', 'safari', 'animals', 'golden'],
    ['דינוזאורים בג׳ונגל', '🦖', '3d', 'dino', '', ''],
    ['אבירים מצוירים', '🛡️', 'comic', 'castle', 'knight', 'storm'],
    ['קאובויים במערב', '🤠', 'photo', 'west', 'cowboy', 'golden'],
    ['ארץ הממתקים', '🍭', '3d', 'candy', '', 'confetti'],
    ['מתחת למים', '🐠', 'ghibli', 'sea', '', 'sparkle'],
    ['ויקינגים בשלג', '🪓', 'photo', 'snow', 'viking', 'snowfall'],
    ['סמוראים ביפן', '⚔️', 'ukiyoe', 'tokyo', 'samurai', 'cherry'],
    ['מלאכים בעננים', '🕊️', 'oil', 'clouds', 'angels', 'golden'],
    ['עתידנים בעיר העתיד', '🌆', 'game', 'future', 'steampunk', ''],
    ['לבני צעצוע בחלל', '🟥', 'bricks', 'space', 'astro', ''],
    ['פלסטלינה בהוואי', '🌺', 'clay', 'beach', 'hawaii', ''],
    ['פסלי זהב במצרים', '🏆', 'gold', 'egypt', 'roman', 'golden'],
    ['ונציה רומנטית', '🛶', 'water', 'venice', 'gala', 'golden'],
    ['ירושלים של זהב', '🕍', 'photo', 'jerusalem', '', 'golden'],
    ['סנטוריני בקיץ', '🇬🇷', 'photo', 'santorini', '', 'golden'],
    ['ארמון הקרח', '🧊', '3d', 'ice', 'royal', 'snowfall'],
    ['משחק וידאו רטרו', '👾', 'pixel', 'forest', 'knight', ''],
    ['בובות פרווה ביער', '🧸', 'plush', 'forest', 'animals', 'sparkle'],
    ['נבחרת על הבמה', '⚽', 'photo', 'stage', 'sport', 'confetti'],
    ['שפים בפריז', '👨‍🍳', 'cartoon', 'paris', 'chef', ''],
    ['שער מגזין אופנה', '📰', 'magazine', '', 'gala', 'spot'],
    ['סרט הוליוודי', '🎞️', 'cinema', 'nyc', 'spy', ''],
    ['חתונה במלדיביים', '💍', 'wedding', 'maldives', 'wedding', 'golden'],
    ['נשף בארמון', '🕯️', 'renaissance', 'ballroom', 'princess', 'candle'],
    ['פיות בגן הפרחים', '🧚', 'ghibli', 'garden', 'fairy', 'butterflies'],
    ['זוהר צפוני', '🌌', 'photo', 'northern', '', 'moonlight'],
    ['סייברפאנק בטוקיו', '🌆', 'cyber', 'tokyo', '', ''],
    ['נואר בלונדון', '🕵️', 'noir', 'london', 'spy', ''],
    ['פולארויד בחוף', '📸', 'polaroid', 'beach', '', 'golden'],
    ['אימפרסיוניזם בפריז', '🌻', 'impression', 'paris', '', 'petals'],
    ['רומאים ברומא', '🏛️', 'photo', 'rome', 'roman', 'golden'],
    ['קרקס וינטג׳', '🎪', 'polaroid', 'circus', 'retro50', 'balloons'],
    ['דרקונים ופנטזיה', '🐉', 'fantasy', 'mountains', 'knight', 'storm'],
    ['אוריגמי קסום', '🦢', 'origami', 'garden', '', 'butterflies'],
    ['סרוג ביד בחורף', '🧶', 'knit', 'snow', '', 'snowfall'],
    ['דובאי בלילה', '🏙️', 'cinema', 'dubai', 'gala', 'bokeh'],
    ['שנות ה־80 בניאון', '📼', '80s', 'future', '80sfit', ''],
    ['פסיפס רומי', '🧩', 'mosaic', 'rome', 'roman', ''],
    ['אטלנטיס', '🐚', '3d', 'underwater', 'princess', 'bubbles'],
    ['ספרייה קסומה', '📚', 'ghibli', 'library', 'wizard', 'candle'],
    ['שחור־לבן אמנותי', '⚫', 'bw', '', '', ''],
    ['רקדנים על הבמה', '💃', 'cinema', 'stage', 'dancers', 'spot'],
    ['מדבר וגמלים', '🐫', 'photo', 'desert', '', 'golden'],
    ['רישום פחם', '✏️', 'charcoal', '', '', '']
  ];
  /* the viral ones: whole ideas, not style + place. Each is a complete instruction (the people's faces are kept by KEEP). */
  var VIRAL = [
    ['בובת אקשן בקופסה', '🧸', 'Turn each person into a collectible action figure sealed in a retail blister pack: glossy plastic figure with visible joints, cardboard backing card with bold colourful graphics, a few tiny accessories that match the event in their own plastic slots, shot on a clean studio background with soft reflections'],
    ['בובת ויניל אספנית', '🎁', 'Turn the people into cute collectible vinyl figures with big heads and simple dot eyes, standing in front of their open window-box packaging, studio product shot'],
    ['דמויות לגו', '🧱', 'Rebuild the whole scene from toy bricks, the people as toy-brick minifigures with their hairstyles and outfits, crisp plastic shine, tilt-shift macro photo'],
    ['כדור שלג', '🔮', 'Place the people as tiny figurines inside a glass snow globe on a wooden base, swirling snowflakes inside, warm bokeh lights around, macro photo'],
    ['עולם מיניאטורה', '🏘️', 'Make it a miniature diorama: tiny hand-painted figurines of the people in a detailed model set, tilt-shift macro photography, shallow depth of field'],
    ['כרזת סרט', '🎬', 'Make it a dramatic Hollywood blockbuster movie poster: cinematic lighting, epic sky, the people as the heroes posed in front, lens flare, rich colour grade (leave space at the top, no text)'],
    ['קלף אספנים', '🃏', 'Make it a rare holographic trading card: the people framed in an ornate shiny foil card border with sparkles and a glossy finish, flat front view'],
    ['בובות ראש מתנדנד', '🏆', 'Turn the people into bobblehead dolls with oversized heads on small bodies, standing on a desk, playful product photo'],
    ['פלסטלינה סטופ־מושן', '🎞️', 'Make it a stop-motion claymation scene: everything sculpted from plasticine with visible fingerprints and handmade texture, warm studio light'],
    ['שלט ניאון', '💡', 'Turn the people into a glowing neon-tube sign artwork on a dark brick wall, bright pink and blue neon lines tracing their outlines, soft glow'],
    ['פסל קרח', '🧊', 'Turn the people into a crystal-clear ice sculpture glowing with blue light, frosty details, at a luxury winter gala'],
    ['פסל בלונים', '🎈', 'Recreate the people as a sculpture made of shiny twisted party balloons in bright colours, on a festive background'],
    ['מדבקות', '🏷️', 'Turn the people into a sheet of cute die-cut vinyl stickers with thick white borders, several fun poses and little party icons around them, flat lay'],
    ['רקמה', '🧵', 'Make it an embroidered patch: the people stitched in colourful thread on fabric, satin stitches and a stitched border'],
    ['ציור קיר גרפיטי', '🎨', 'Paint the people as a huge colourful street-art mural on a city wall, spray-paint texture, drips and bold shapes, a ladder and paint cans beside it'],
    ['שער מגזין טיים', '📰', 'Make it a prestigious news-magazine cover portrait: bold red frame border, dramatic studio portrait lighting, serious editorial look (no text)'],
    ['פוסטר וינטג׳ ממסע', '🗺️', 'Make it a 1950s vintage travel poster: flat screen-printed colours, bold simple shapes, retro paper texture, the people as stylized poster figures'],
    ['תמונת תינוקות', '👶', 'Show the same people as cute toddlers of about three years old, keeping each one recognisable, same clothes colours and the same scene, soft natural light'],
    ['בעוד 50 שנה', '👴', 'Show the same people aged about eighty, naturally and warmly, keeping each one recognisable, same pose and scene, gentle portrait light'],
    ['כרטיס ברכה אנימציה', '💌', 'Make it a heart-warming 3D animated-movie greeting card scene, soft pastel colours, sparkles and floating hearts around the people'],
    ['אריזת קורנפלקס', '🥣', 'Put the people on the front of a colourful retro breakfast-cereal box as the cheerful cartoon mascots, studio product shot of the box'],
    ['בובות סרוגות', '🧶', 'Turn the people into adorable hand-crocheted amigurumi dolls with yarn texture, sitting together on a cosy knitted blanket']
  ];
  function find(list, id) { return list.filter(function (x) { return x[0] === id; })[0] || list[0]; }
  function promptOf(c) {
    var st = find(STYLE, c.style), w = find(WORLD, c.world), o = find(OUTFIT, c.outfit), m = find(MOOD, c.mood), parts = ['Transform this photo of real people. The same people stay the main subjects, as large in the frame and in the same poses and places as in the photo; only the look around them changes.'];
    parts.push(st[3] + '.');
    if (w[3]) parts.push('Move the people into ' + w[3] + ', with matching natural lighting on them.');
    if (o[3]) parts.push('Dress every person in ' + o[3] + '.');
    if (m[3]) parts.push('Add ' + m[3] + '.');
    return parts.join(' ') + KEEP;
  }
  function nameOf(c) { return [find(STYLE, c.style), find(WORLD, c.world), find(OUTFIT, c.outfit), find(MOOD, c.mood)].filter(function (x, i) { return i === 0 || x[0]; }).map(function (x) { return x[1]; }).join(' · '); }

  /* run one prompt on the photos, one at a time; ⏹ stops the run (the photos done so far keep their result) */
  /* a design that needs the internet, without the internet (and no local engine): offer the built-in designs right away */
  var noNet = false;
  function localReady() { return !!(FS.localAI && FS.localAI.isReady && FS.localAI.isReady()); }
  FS.offlineChooser = function (label, why) {
    var body = FS.dialog(why ? '⚡ עיצובים מיידיים' : '📴 אין חיבור לאינטרנט', why ? '<p>' + FS.esc(why) + '</p><p><b>אלה עובדים עכשיו על המחשב:</b></p><div class="ai-styles" id="oc-list"></div>' : '<p>' + (label ? 'העיצוב "<b>' + FS.esc(label) + '</b>" ' : 'העיצוב הזה ') + 'נוצר במודל AI גדול, בשרת' + (FS.localAI ? ' או במנוע ה־AI המקומי שעל המחשב.</p><p>עם המנוע המקומי <b>כל</b> עיצובי ה־AI עובדים בלי אינטרנט. מתקינים אותו פעם אחת כשיש אינטרנט (כ־5.5GB).</p><button class="btn primary wide" id="oc-la">📥 מנוע ה־AI המקומי</button>' : ', ולכן צריך אינטרנט.</p>') +
      '<p><b>בינתיים, אלה עובדים עכשיו על המחשב:</b></p><div class="ai-styles" id="oc-list"></div>', true);
    var la = $('#oc-la', body); if (la) la.addEventListener('click', function () { FS.closeDialog(); if (FS.localAI && FS.localAI.open) FS.localAI.open(); });
    (FS.OFFLINE_AI || []).forEach(function (o) { var b = document.createElement('button'); b.className = 'ai-style off'; b.innerHTML = '<i>' + o[2] + '</i><span>' + FS.esc(o[1]) + '</span>'; b.addEventListener('click', function () { FS.closeDialog(); runOffline(o[0], o[1]); }); $('#oc-list', body).appendChild(b); });
  };
  function variantsOn() { try { return localStorage.getItem('fs-ai-variants') === '1'; } catch (e) { return false; } }
  /* "3 versions": the same design from up to three engines at once; the person picks the one they like */
  /* v248: a coloring page of one photo: two free versions at once, FLUX dev (bold, simple) and FLUX 4B (closer faces) */
  var INK_NAMES = { 'flux:dev': '🖍️ פשוט, קווים עבים', 'flux:klein-4b': '✏️ מפורט, דומה יותר' };
  function vName(k) { return INK_NAMES[k] || FS.ENGINE_NAMES[k] || k; }
  function runVariants(p, prompt, label, fixed) {
    return (fixed ? Promise.resolve({}) : FS.aiEngines()).then(function (av) {
      var order = fixed || ['gemini', 'flux', 'free', 'openai', 'horde'].filter(function (k) { return av[k]; }).slice(0, 3);
      if (order.length < 2) return FS.restyle(p, prompt).then(function () { FS.emit('doc'); FS.refreshStrip && FS.refreshStrip(); FS.toast('✨ ' + label + ' (רק מנוע אחד פעיל בשרת, אז גרסה אחת)'); });
      /* v244: the run stood still (owner report): one engine that never answered held all three, and each engine's "not sure"
         dialog opened over the others. Now no dialogs inside the run, 3 minutes at most (40 s more for the rest once one is
         ready), and ⏹ ends it at once; whatever is ready is shown. */
      var stop = false, got = 0, fin = false, end = null, rs = order.map(function (k) { return { k: k, err: new Error('timeout') }; });
      var over = new Promise(function (ok) { end = ok; }), tAll = setTimeout(function () { end(); }, 180000), tRest = 0;
      function msg() { FS.busy('🎯 ' + label + ' · ' + order.length + (fixed ? ' גרסאות · ' : ' גרסאות ממנועים שונים · ') + got + ' מוכנות (עד 3 דקות)', function () { stop = true; FS.aiStop && FS.aiStop(); end(); }); }
      msg(); FS._aiQuiet = true;
      var t0 = Date.now();
      return (fixed ? Promise.resolve() : FS.findFaces(p, true).catch(function () {})).then(function () {
        return Promise.race([over, Promise.all(order.map(function (k, j) { return FS.restyleTry(p, prompt, k).then(function (im) { if (fin) return; got++; rs[j] = { k: k, im: im }; if (!stop) msg(); if (!tRest) tRest = setTimeout(function () { end(); }, 40000); }, function (e) { if (!fin) rs[j] = { k: k, err: e }; }); }))]);
      }).then(function () {
        fin = true; clearTimeout(tAll); clearTimeout(tRest); FS._aiQuiet = false;
        FS.busy(); if (stop) return FS.toast('⏹ נעצר. התמונה לא השתנתה.');
        var ok = rs.filter(function (r) { return r.im; });
        if (fixed && FS.aiLogAdd) FS.aiLogAdd({ at: Date.now(), label: label + ' (2 גרסאות)', n: 1, done: ok.length ? 1 : 0, sec: Math.round((Date.now() - t0) / 1000), eng: 'FLUX' });
        if (got < order.length && rs.some(function (r) { return r.err && r.err.message === 'timeout'; }) && FS.aiStop) FS.aiStop();
        if (!ok.length) { var e = rs[0] && rs[0].err; return FS.toast(FS.aiError(String(e && e.message || 'ai-failed')), 8000); }
        var body = FS.dialog('🎯 ' + FS.esc(label) + ' · בוחרים גרסה', '<p class="hint">' + (fixed ? 'שתי גרסאות של דף הצביעה.' : 'כל גרסה נוצרה במנוע AI אחר.') + ' לוחצים על היפה ביותר והיא נכנסת לתמונה.</p><div class="ai-vars" id="ai-vars"></div>' +
          (ok.length < rs.length ? '<p class="hint">' + rs.filter(function (r) { return !r.im; }).map(function (r) { return vName(r.k) + ': ' + FS.aiError(String(r.err && r.err.message || '')); }).join('<br>') + '</p>' : ''), true);
        ok.forEach(function (r) {
          var b = document.createElement('button'); b.className = 'ai-var'; b.type = 'button';
          b.innerHTML = '<img alt="" src="' + r.im.src + '"><b>' + FS.esc(vName(r.k)) + '</b>';
          b.addEventListener('click', function () { FS.closeDialog(); FS.applyAI(p, r.im); FS.emit('doc'); FS.refreshStrip && FS.refreshStrip(); FS.toast('✨ ' + label + ' · ' + vName(r.k) + '. "↶ ביטול העיצוב האחרון" מחזיר.', 4500); });
          $('#ai-vars', body).appendChild(b);
        });
      });
    });
  }
  /* v227: 📋 the AI's diary on this computer: every batch, how many came out, how long, and why the others did not. The owner
     had a bad evening at an event and nothing was left to tell what failed; now "📋 יומן ה־AI" shows it and copies it to send. */
  var LOGK = 'fs-ai-log';
  function logAll() { try { return JSON.parse(localStorage.getItem(LOGK) || '[]') || []; } catch (e) { return []; } }
  FS.aiLogAdd = function (o) { try { localStorage.setItem(LOGK, JSON.stringify([o].concat(logAll()).slice(0, 80))); } catch (e) { /* storage full */ } };
  function logText(o) {
    var d = new Date(o.at), r = Object.keys(o.why || {}).map(function (k) { return k + ' ×' + o.why[k]; }).join(', ');
    return d.toLocaleDateString((window.FS && FS.locale || 'he-IL')) + ' ' + d.toLocaleTimeString((window.FS && FS.locale || 'he-IL'), { hour: '2-digit', minute: '2-digit' }) + ' · ' + o.label + ' · ' + o.done + ' מתוך ' + o.n + ' יצאו · ' + o.sec + ' שניות' +
      (o.kept ? ' · ' + o.kept + ' לא יצאו' + (r ? ' (' + r + ')' : '') : '') + (o.stop ? ' · נעצר ביד' : '') + (o.fail ? ' · עצר: ' + o.fail : '') + (o.net === false ? ' · בלי אינטרנט' : '') + (o.eng ? ' · מנוע: ' + o.eng : '');
  }
  FS.aiLogShow = function () {
    var all = logAll(), txt = all.map(logText).join('\n');
    var body = FS.dialog('📋 יומן ה־AI', '<p class="hint">כל עריכת AI במחשב הזה: כמה תמונות יצאו, כמה זמן לקח, ולמה השאר לא יצאו. אם משהו לא עבד באירוע, מעתיקים ושולחים.</p>' +
      (all.length ? '<ol class="ax-log">' + all.map(function (o) { return '<li' + (o.kept || o.fail ? ' class="bad"' : '') + '>' + FS.esc(logText(o)) + '</li>'; }).join('') + '</ol>' : '<p>עוד אין רשומות.</p>') +
      '<div class="row2"><button class="btn primary" id="ax-log-copy">📋 העתקה</button><button class="btn" id="ax-log-clear">🗑️ ניקוי</button></div>');
    body.querySelector('#ax-log-copy').addEventListener('click', function () { (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { FS.toast('📋 הועתק'); }, function () { window.prompt('מעתיקים:', txt); }); });
    body.querySelector('#ax-log-clear').addEventListener('click', function () { try { localStorage.removeItem(LOGK); } catch (e) { /* blocked */ } FS.closeDialog(); FS.toast('היומן נוקה'); });
  };
  var rbar = null, rbarT = 0;
  function retryBar(bad, prompt, label) {
    if (!rbar) { rbar = document.createElement('div'); rbar.className = 'fs-undo fs-retry'; rbar.setAttribute('role', 'status'); rbar.innerHTML = '<span></span><button type="button"></button><button type="button" class="x" aria-label="סגירה">✕</button>'; document.body.appendChild(rbar); }
    rbar.querySelector('span').textContent = '🛡️ ' + bad.length + (bad.length === 1 ? ' תמונה לא יצאה' : ' תמונות לא יצאו') + ' ונשארו כמו שצולמו';
    var go = rbar.querySelector('button'); go.textContent = '🔁 עוד ניסיון ל' + (bad.length === 1 ? 'תמונה' : '־' + bad.length);
    go.onclick = function () { rbar.classList.remove('on'); FS.runAI(prompt, label, bad.filter(function (p) { return FS.state.photos.indexOf(p) >= 0; })); };
    rbar.querySelector('.x').onclick = function () { rbar.classList.remove('on'); };
    rbar.classList.add('on'); clearTimeout(rbarT); rbarT = setTimeout(function () { rbar.classList.remove('on'); }, 30000);
  }
  FS.runAI = function (prompt, label, list) {
    list = list || FS.targets(); if (!list.length) return FS.toast('בוחרים תמונה קודם');
    if (FS.aiBatch) FS.aiBatch(list.length > 1);
    if ((navigator.onLine === false || noNet) && !localReady()) return FS.offlineChooser(label);
    if (variantsOn() && list.length === 1 && navigator.onLine !== false) return runVariants(list[0], prompt, label);
    if (/coloring book/i.test(prompt) && list.length === 1 && navigator.onLine !== false && !noNet) return runVariants(list[0], prompt, label, ['flux:dev', 'flux:klein-4b']);
    /* v194: an anime look when the computer would draw it (no internet, the cloud's free allowance used up, the local engine
       chosen or slow): the built-in anime of this computer (AnimeGANv2, offline-ai.js) instead, a few seconds a photo and every
       person kept by construction. The local image model took minutes a photo on a 6 GB laptop card, so a batch of 5 at an event
       came back with 1 done. 'fs-ai-twin' = '0' turns it off. */
    var twin = /anime|animated film/i.test(prompt) && (FS.OFFLINE_AI || []).some(function (o) { return o[0] === 'anime'; }) ? 'anime' : '';
    var computer = navigator.onLine === false || (FS.cloudOff && FS.cloudOff()) || (FS.localSlow && FS.localSlow()) || FS.aiEngine() === 'local' || (FS.localAI && FS.localAI.mode && FS.localAI.mode() === 'local');
    var twinOn = false; try { twinOn = localStorage.getItem('fs-ai-twin') === '1'; } catch (e) { /* off */ }   /* v196: off by default (the owner found the built-in anime ugly on event photos); 'fs-ai-twin' = '1' turns it on */
    if (twin && computer && twinOn) { FS.toast('⚡ ' + label + ' מהירה על המחשב: כמה שניות לתמונה, וכל האנשים נשמרים', 4000); return runOffline(twin, label, list); }
    /* v249: the people check's face model starts loading now, beside the first answer from the cloud, not after it (its first load
       took seconds and held every photo of the batch) */
    if (FS.getLandmarker && FS.aiGuardOn && FS.aiGuardOn()) { try { Promise.resolve(FS.getLandmarker()).catch(function () {}); } catch (e) { /* later */ } }
    var done = 0, stop = false, failed = null, next = 0, kept = 0, lastErr = '', silent = 0, retryLater = [];   /* kept: answers the guard turned down, the photo stays as shot */
    function onStop() { stop = true; FS.aiStop && FS.aiStop(); }
    /* several photos at once (the server answers each on its own), so an event's batch takes the time of a few photos, not of all;
       the engine on this computer runs one picture at a time */
    var inkP = /coloring book/i.test(prompt);   /* v246: online, coloring pages go to the cloud only: this computer's engine takes minutes a photo */
    var local = navigator.onLine === false || (!inkP && !(FS.cloudFirst && FS.cloudFirst()) && (FS.aiEngine() === 'local' || (FS.localAI && FS.localAI.mode && FS.localAI.mode() === 'local')));   /* v198: online, the cloud's six lanes */
    /* auto, online, with the engine installed here: the free cloud (3 at once) and this computer (1) work at the same time */
    var both = !inkP && !(FS.cloudFirst && FS.cloudFirst()) && !local && !FS.aiEngine() && localReady() && list.length > 1 && !(FS.localAI.mode && FS.localAI.mode() === 'cloud') && !(FS.localSlow && FS.localSlow());   /* a slow computer does not hold a photo for minutes (v193) */
    var lanes = local ? 1 : Math.min(6, list.length), engines = [];
    for (var ei = 0; ei < lanes; ei++) engines.push(undefined);
    if (both) { engines.push('local'); lanes++; }
    function msg() { FS.busy('🤖 ' + label + ' · ' + done + ' מתוך ' + list.length + ' מוכנות' + (kept ? ' · 🛡️ ' + kept + ' נשארו מקור' : '') + (lanes > 1 ? ' (' + lanes + ' במקביל' + (both ? ', כולל המחשב' : '') + ')' : ''), onStop); }
    function lane(eng) {
      if (stop || failed || next >= list.length) return Promise.resolve();
      var p = list[next++], tP = Date.now();
      var once = function () { return FS.findFaces(p, true).catch(function () {}).then(function () { if (!stop) return FS.restyle(p, prompt, eng).then(function () { done++; if (!stop) msg(); }); }); };
      return once()
        /* one more try for this photo (a busy engine, a slow answer, a hiccup on the phone), on the next engine in turn */
        .catch(function (e) { if (stop || Date.now() - tP > (FS._aiBudget || 60000) || /not-same|lost-people|extra-people|cancelled|offline|timeout|quota|local-slow/.test(String(e && e.message))) throw e; if (window.console) console.warn('AI: photo ' + (p.name || p.id) + ' again after', e);
          /* v192: the engine on this computer failed (its graphics card, an install): with internet the photo goes to the cloud,
             so an event never stops on it; without internet it is tried once more here */
          eng = /^local-|^relay-/.test(String(e && e.message)) && navigator.onLine !== false ? 'free' : undefined; return once(); })
        .catch(function (e) {
          if (stop) return;
          var m = String(e && e.message || e || '');
          /* only no connection at all stops the event; any other failure leaves that one photo as shot and the rest go on (v167).
             v214: "offline" while the computer is online is a dropped answer (a busy server), not the internet gone: one photo
             with it stopped the whole batch, and 3 of 7 photos were never sent. That photo goes to the second round below. */
          if (/^cancelled$/.test(m) || (/^offline$/.test(m) && navigator.onLine === false) || /^quota|^local-slow$/.test(m)) { failed = e; return; }   /* v294: a finished allowance or a slow computer is the same for every photo: say it at once */
          if (/^offline$|timeout/.test(m)) { if (/timeout/.test(m)) silent++; retryLater.push(p); return; }
          kept++; lastErr = m;
          p.aiBad = m === 'not-same' ? 'ה־AI לא נשמר: פנים שונות מהמקור' : /lost-people|extra-people/.test(m) ? 'ה־AI לא נשמר: אנשים חסרים או נוספים' : 'ה־AI לא הצליח: ' + String(FS.aiError ? FS.aiError(m) : m).replace(/\s+/g, ' ').slice(0, 150) + ' [' + m + ']';   /* v190: the reason itself (local engine error, timeout, not installed…), not a blanket line */
          if (window.console) console.warn('AI failed on ' + (p.name || p.id) + ': ' + m + (FS.lastAiDetail ? ' · ' + FS.lastAiDetail : ''));
        }).then(function () { return lane(eng); });
    }
    msg();
    var lanesP = engines.map(function (eng) { return lane(eng); });
    /* v214: a second round for the photos that did not come out (the owner: "every photo must be edited"): one at a time,
       each with its own three tries again (on the bigger FLUX models), so a busy moment or an unlucky answer does not leave it */
    function secondRound() {
      if (stop || failed) return Promise.resolve();
      var again = list.filter(function (p) { return p.aiBad || retryLater.indexOf(p) >= 0; });
      if (!again.length) return Promise.resolve();
      /* v294: not one answer for any photo (each was asked twice): the server cannot be reached, another round would only keep the event waiting */
      if (!done && !kept && silent >= list.length) { failed = new Error('timeout'); return Promise.resolve(); }
      /* v294: the second round only while the event is not kept waiting (about 25 s a photo, at least 90 s in all), three at a time */
      var till = t0 + Math.max(FS._aiBudget ? FS._aiBudget * 1.5 : 90000, list.length * 25000); if (Date.now() > till) { retryLater.forEach(function (p) { if (!p.aiBad) { kept++; lastErr = 'timeout'; p.aiBad = 'ה־AI לא הצליח: ' + FS.aiError('timeout') + ' [timeout]'; } }); return Promise.resolve(); }
      kept = 0; retryLater = []; var at = 0;
      FS.busy('🔁 ' + label + ' · סבב נוסף ל־' + again.length + ' תמונות שלא יצאו…', onStop);
      function more() {
          if (stop || at >= again.length) return Promise.resolve(); var p = again[at++]; if (Date.now() > till) { kept++; p.aiBad = p.aiBad || 'ה־AI לא הצליח: ' + FS.aiError('timeout') + ' [timeout]'; return more(); }
          return FS.findFaces(p, true).catch(function () {}).then(function () { return FS.restyle(p, prompt); })
            .then(function () { delete p.aiBad; done++; }, function (e) {
              var m = String(e && e.message || e || ''); kept++; lastErr = m;
              p.aiBad = m === 'not-same' ? 'ה־AI לא נשמר: פנים שונות מהמקור' : /lost-people|extra-people/.test(m) ? 'ה־AI לא נשמר: אנשים חסרים או נוספים' : 'ה־AI לא הצליח: ' + String(FS.aiError ? FS.aiError(m) : m).replace(/\s+/g, ' ').slice(0, 80);
            }).then(more);
      }
      return Promise.all([more(), more(), more()]);
    }
    var t0 = Date.now(); FS.aiBatchOn = (FS.aiBatchOn || 0) + 1;   /* v232: the print sharpening waits for the batch (ai-restore.js) */
    return Promise.all(lanesP).then(secondRound).then(function () {
      FS.aiBatchOn = Math.max(0, (FS.aiBatchOn || 1) - 1);
      var why = {}; list.forEach(function (p) { if (p.aiBad) { var k = /פנים שונות/.test(p.aiBad) ? 'פנים שונות' : /חסרים או נוספים/.test(p.aiBad) ? 'אנשים חסרים/נוספים' : (String(p.aiBad).match(/\[([^\]]+)\]$/) || [0, 'שגיאה'])[1]; why[k] = (why[k] || 0) + 1; } });
      FS.aiLogAdd({ at: Date.now(), label: label, n: list.length, done: list.filter(function (p) { return !p.aiBad && p.origSrc; }).length, kept: list.filter(function (p) { return p.aiBad; }).length,
        sec: Math.round((Date.now() - t0) / 1000), why: why, stop: stop, fail: failed ? String(failed.message || failed).slice(0, 60) : '', net: navigator.onLine, eng: FS.aiEngine() || (local ? 'מקומי' : both ? 'שרת + מחשב' : 'שרת') });
      FS.busy(); FS.emit('doc'); FS.refreshStrip && FS.refreshStrip(); FS.buildGrid && FS.gridMode && FS.gridMode() && FS.buildGrid();
      if (stop) FS.toast('⏹ העריכה נעצרה' + (done ? '. ' + done + ' תמונות כבר עודכנו ("↩ החזרת המקור" מבטל).' : '. התמונות לא השתנו.'), 5000);
      else if (kept && !done && /quota|no-free-tier/.test(lastErr)) FS.toast(FS.aiError(/quota-plan/.test(lastErr) ? 'quota-plan' : 'quota'), 12000);
      else if (done || kept) FS.toast('✨ ' + label + ': ' + done + ' תמונות · ⏱ ' + Math.round((Date.now() - t0) / 1000) + ' שניות' + (kept ? ' · ' + kept + ' נשארו כמו שצולמו (מסומנות באדום; אפשר לנסות שוב רק עליהן)' : '') + '. "↩ החזרת המקור" מבטל.', kept ? 8000 : 4500);
      /* v227: the photos that did not come out, one click away from another try (they stay as shot until then) */
      var bad = list.filter(function (p) { return p.aiBad && FS.state.photos.indexOf(p) >= 0; });
      if (bad.length && !stop && list.length > 1) retryBar(bad, prompt, label);
      if (failed && !stop && /^local-slow$/.test(String(failed.message))) FS.offlineChooser(label, FS.aiError('local-slow'));
      else if (failed && !stop && /^quota|^timeout$/.test(String(failed.message)) && (FS.OFFLINE_AI || []).length) FS.offlineChooser(label, FS.aiError(String(failed.message)));
      else if (failed && !stop && /offline/.test(String(failed.message)) && !localReady()) { noNet = true; setTimeout(function () { noNet = false; }, 60000); FS.offlineChooser(label); }
      else if (failed && !stop) FS.toast(FS.aiError(String(failed.message)) + (/timeout/.test(String(failed.message)) ? ' בלי אינטרנט עובדים העיצובים ב"🖥️ מובנה בתוכנה" שבראש הלשונית.' : ''), 9000);
    });
  };

  /* smart edits (Oct 23): the photo stays the photo; one thing changes. Same people, faces, poses, clothes and framing. */
  var SAME = ' Keep everything else exactly as it is: the same people, faces, expressions, poses, clothes and framing. Photorealistic, no text, no watermark.';
  var EDITS = [
    ['שחזור תמונה ישנה', '🧓', 'Restore this old or damaged photo: remove scratches, dust, creases and fading, recover sharp natural detail and faces'],
    ['צביעת שחור־לבן', '🎨', 'Colourise this black and white photo with natural, historically believable colours and skin tones'],
    ['שיפור חדות ופנים', '🔍', 'Enhance this photo like a professional retoucher: sharper detail, clean natural skin, bright eyes, corrected focus and noise'],
    ['תאורת סטודיו', '💡', 'Relight the people with soft, flattering professional studio light, balanced exposure and gentle shadows'],
    ['חיוך טבעי לכולם', '😊', 'Give everyone a natural, relaxed, happy expression with open eyes, subtle and believable'],
    ['פתיחת עיניים עצומות', '👁️', 'Open any closed eyes naturally so everyone looks at the camera with natural eyes matching their face'],
    ['הסרת אנשים ברקע', '🧹', 'Remove the strangers and passers-by in the background and fill the space naturally, keep the main people'],
    ['רקע חופה', '💒', 'Replace only the background with an elegant wedding chuppah decorated with white flowers and soft lights'],
    ['רקע אולם מעוצב', '🥂', 'Replace only the background with a beautifully lit, elegant event hall with warm lights and flowers'],
    ['רקע בלונים', '🎈', 'Replace only the background with a festive wall of pastel balloons and soft party lights'],
    ['רקע ים בשקיעה', '🌅', 'Replace only the background with a calm sea at sunset with a warm golden sky'],
    ['רקע גן פורח', '🌷', 'Replace only the background with a lush blooming garden with soft afternoon light'],
    ['רקע ירושלים', '🕍', 'Replace only the background with a view of Jerusalem\'s golden stone walls at sunset'],
    ['רקע סטודיו לבן', '⬜', 'Replace only the background with a clean seamless white studio backdrop with a soft floor shadow'],
    ['רקע לילה מנצנץ', '🌌', 'Replace only the background with a magical night sky full of stars and soft glowing lights'],
    ['קונפטי וחגיגה', '🎉', 'Add colourful falling confetti and a festive sparkle in the air around the people'],
    ['שלג יורד', '❄️', 'Add gently falling snowflakes and a soft winter glow over the scene'],
    ['הרחבת התמונה', '↔️', 'Extend the scene naturally beyond its edges, giving more room around the people while keeping them the same size in the middle']
  ];
  FS.AI_EDITS = EDITS.map(function (e) { return [e[0], e[1], e[2] + '.' + SAME]; });
  /* on the real person (Oct 25): the result stays a photograph of the same people, only the look, the clothes or the place change */
  var REAL_KEEP = ' This must stay a real photograph of the very same people: identical faces, features, skin tone, age, body and expression, so their family recognises them at once. Photorealistic, natural skin texture, professional camera and lighting. Keep the same framing, camera angle and the people\'s size in the picture; change only the clothes, the look and the surroundings. No cartoon, no painting, no text, no watermark.';
  var REAL = [
    ['חתן וכלה בהוליווד', '🎬', 'Dress the people as glamorous Hollywood stars on a red carpet with flashing cameras and velvet ropes'],
    ['שער מגזין', '📰', 'Make it a professional fashion magazine cover shoot with editorial lighting and elegant styling, no text'],
    ['צילום תדמית עסקי', '💼', 'Make it a professional corporate headshot: smart business clothes, soft studio light, a clean office background'],
    ['שמלת כלה וחליפה', '👰', 'Dress the people in an elegant white wedding gown and a classic black tuxedo, a romantic wedding setting'],
    ['ערב גאלה', '🥂', 'Dress the people in black-tie evening wear at a luxurious gala with chandeliers and warm light'],
    ['שנות ה־20', '🎩', 'Dress the people in 1920s Great Gatsby fashion in an art deco ballroom, as a real photograph'],
    ['שנות ה־50', '🚗', 'Dress the people in 1950s fashion beside a classic car on a sunny retro street, as a real photograph'],
    ['שנות ה־70 דיסקו', '🪩', 'Dress the people in 1970s disco fashion under a glittering mirror ball on a lit dance floor'],
    ['מערב פרוע', '🤠', 'Dress the people as cowboys in the wild west with a dusty town and a golden sunset behind them'],
    ['אבירים ונסיכות', '🏰', 'Dress the people as a medieval knight and royalty in a real stone castle hall, cinematic light'],
    ['טייסים', '✈️', 'Dress the people as airline pilots in uniform in front of a jet on the runway'],
    ['רופאים', '🩺', 'Dress the people as doctors in white coats in a bright modern hospital'],
    ['שפים', '👨‍🍳', 'Dress the people as chefs in white uniforms in a professional restaurant kitchen'],
    ['כדורגלנים', '⚽', 'Dress the people as football players in team kits on a stadium pitch under the floodlights'],
    ['כוכבי רוק', '🎸', 'Make the people rock stars on a concert stage with lights, smoke and a cheering crowd'],
    ['דוגמנות מסלול', '💃', 'Make the people models on a fashion runway with photographers and bright stage lights'],
    ['אסטרונאוטים אמיתיים', '👨‍🚀', 'Dress the people in realistic NASA space suits at a launch pad with a rocket behind them'],
    ['טיול בפריז', '🗼', 'Place the people in Paris with the Eiffel Tower behind them on a golden evening, natural travel photo'],
    ['ניו יורק', '🗽', 'Place the people in Times Square in New York at night with bright billboards, natural travel photo'],
    ['ונציה', '🛶', 'Place the people in a gondola on a canal in Venice at sunset, natural travel photo'],
    ['מלדיביים', '🏝️', 'Place the people on a white sand beach in the Maldives with turquoise water and palm trees'],
    ['הרים מושלגים', '🏔️', 'Place the people in the Swiss Alps with snowy peaks and warm winter clothes'],
    ['ספארי', '🦒', 'Place the people on an African safari with giraffes and an acacia tree at sunset'],
    ['יאכטה', '🛥️', 'Place the people on a luxury yacht on a blue sea on a sunny day'],
    ['הכותל המערבי', '🕍', 'Place the people at the Western Wall in Jerusalem in soft morning light, natural photo'],
    ['שקיעה בים המלח', '🌄', 'Place the people at the Dead Sea at sunset with the mountains of Moab behind them'],
    ['איפור ותסרוקת ערב', '💄', 'Give the people elegant evening makeup and a professional salon hairstyle, flattering beauty light'],
    ['תמונת משפחה בסטודיו', '👨‍👩‍👧', 'Make it a professional family studio portrait with matching outfits and a soft grey backdrop'],
    ['פסטיבל אורות', '🏮', 'Place the people at a night festival full of glowing lanterns and fairy lights, warm bokeh'],
    ['20 שנה אחורה', '⏪', 'Show the same people about 20 years younger, natural and believable, the same setting']
  ];
  /* v305: a street, a market or a stadium behind them came back with passers-by, and the answer was turned down */
  var ALONE = ' Only the people of the photo are in the picture: the place behind them is empty, with no passers-by, no crowd, no faces, no statues and no portraits.';
  FS.lookWords = function (w, drawn) { return drawn ? w + '.' + PREM_KEEP + ALONE + ' ' + KEEP_FREE : w + '.' + PREM_KEEP + ALONE + REAL_KEEP; };   /* the big editor's own looks (designer/js/figures.js) */
  FS.AI_REAL = REAL.map(function (e) { return [e[0], e[1], e[2] + '.' + REAL_KEEP]; });
  /* superheroes on the real people (Oct 25): original costumes of our own (no known characters, logos or brands), a movie-still look */
  var HERO_KEEP = ' Original costume design, no logos of existing characters or brands, the faces uncovered and clearly visible. Like a still from a big-budget superhero movie. Keep the framing of the photo: every head at the same place and size, the same pose, no zooming out. Real human proportions: a natural neck and shoulders about three head-widths wide. Each person keeps their own hair, hair length and beard; a woman stays a woman and a man stays a man. No hats, no helmets and no face paint. Everyone wears the full costume, babies and small children too. The light of the scene falls on the faces and the hair just as on the costumes.' + REAL_KEEP;
  var HEROES = [
    ['גיבור על קלאסי', '🦸', 'Dress each person in a heroic superhero suit with a flowing cape and a bold emblem, standing proudly on a city rooftop at sunset'],
    ['שריון היי־טק', '🤖', 'Dress each person in sleek high-tech metallic armour with glowing blue lines, the helmet open so the face shows, sparks and city lights behind'],
    ['גיבור הלילה', '🦇', 'Dress each person as a dark night vigilante in black tactical armour and a long cape, on a gothic rooftop in the rain with the city lights below'],
    ['כוחות ברק', '⚡', 'Give each person a sleek speedster suit with electric lightning crackling around them, motion streaks of a city street behind'],
    ['כוחות אש', '🔥', 'Give each person a fiery hero suit with flames swirling from their hands, embers in the air, dramatic orange light'],
    ['כוחות קרח', '❄️', 'Give each person an icy hero suit with frost and ice crystals forming around their hands, a frozen landscape and cold blue light'],
    ['עפים מעל העיר', '🌆', 'Show the people flying in hero suits with capes high above a city skyline at golden hour, wind in their hair'],
    ['צוות גיבורים', '👨‍👩‍👧‍👦', 'Make the people a superhero team in matching suits of different colours, posed together heroically with an explosion of light behind them'],
    ['גיבורת על', '🦸‍♀️', 'Dress each person in an elegant warrior-hero suit with armour details and a cape, a glowing shield, a dramatic battlefield of light behind'],
    ['גיבור על קטן', '🧒', 'Dress each person in a cute colourful superhero costume with a little cape and mask pushed up on the forehead, a playful heroic pose in a bright city'],
    ['כרזת סרט גיבורים', '🎬', 'Make it a photorealistic superhero movie poster: the people in hero suits, dramatic sky, lens flares and cinematic colour grade, no text'],
    ['מגן החלל', '🌌', 'Dress each person in a cosmic hero suit with glowing star patterns, floating in space with planets and a nebula behind']
  ];
  /* v293: more heroes of our own, each with its own world; every one tried on the live server on sample photos before it went in */
  var SUIT = '. A premium film-quality hero costume: thick opaque textured fabric and sculpted armour plates, crisp seams, a detailed belt and gauntlets, a heavy cape with natural folds; heroic, elegant and modest, right for a family event, each person\'s real body size unchanged, the neck visible';
  var HEROES_NEW = [
    ['הנשר הזהוב', '🦅', 'Dress each person as an original superhero, in exactly the same pose, head position and facial expression as in the photo: ivory and burnished-bronze armour with huge mechanical golden wings spread behind the back and a small wing emblem on the chest, high above a sea of clouds at sunrise with sun rays bursting through'],
    ['הזאב הכסוף', '🐺', 'Dress each person as an original superhero: dark steel-grey armour with engraved silver lines, a thick silver fur collar and a long charcoal cape, a small silver moon emblem, in a snowy pine forest under a giant full moon with a silver wolf standing behind'],
    ['לב האריה', '🦁', 'Dress each person as an original superhero: deep crimson and gold armour with sculpted golden lion heads on the shoulders and a flowing crimson cape, before a golden citadel with fluttering banners at sunset'],
    ['אדוני הסערה', '⛈️', 'Dress each person as an original superhero, in exactly the same pose, head position and facial expression as in the photo: sculpted storm-grey and pearl-white armour with glowing electric-turquoise veins of lightning, a plain round turquoise gem in the middle of the chest, no letter or symbol on it, and a long dark-teal cape blowing in the wind, on a cliff above a wild ocean with brilliant lightning across the sky'],
    ['שומרי האמרלד', '💚', 'Dress each person as an original superhero, in exactly the same pose, head position and facial expression as in the photo: emerald-green and antique-gold armour set with faceted glowing green crystals on the shoulders and the chest, a dark green velvet cape, in a vast cave of towering luminous crystals'],
    ['שריון החלל הלבן', '🛰️', 'Dress each person as an original superhero: a sleek white ceramic exosuit with rose-gold joints and soft light-blue glowing lines, in the glass observation deck of a space station with the Earth glowing behind'],
    ['מלכי הגלקסיה', '🌌', 'Dress each person as an original superhero: black and deep-violet armour with silver constellations, a magnificent cape that turns into a swirling nebula full of stars, a giant ringed planet and shooting stars behind'],
    ['לוחמי הדרקון', '🐉', 'Dress each person as an original superhero: black and scarlet armour of overlapping polished dragon scales with horned shoulder plates and a dark red cape, on a volcanic ridge with glowing lava and a colossal dragon with open wings behind'],
    ['סמוראי העתיד', '⚔️', 'Dress each person as an original superhero: futuristic lacquered black samurai armour with magenta and cyan light lines and silk cords, a short cape, in a rainy neon city at night with paper lanterns and reflections on the street'],
    ['שומרי ירושלים', '🕍', 'Dress each person as an original superhero, in exactly the same pose, head position and facial expression as in the photo: armour in white and warm gold with royal-blue details, a carved olive branch emblem on the chest and a flowing royal-blue cape, on a high terrace over the golden stone walls of old Jerusalem at sunset with doves in the sky']
  ].map(function (e) { return [e[0], e[1], e[2] + SUIT]; });
  /* the kinds of heroes everybody knows from the cinema, each in a costume of our own: never a copy of a known hero's suit, colours,
     emblem or name (the magnets are sold) */
  var FILM = '. A costume of the highest film quality: a fitted suit of layered textured fabric, leather and sculpted armour panels with fine stitching, worn details and real depth, modest and right for a family event, each person\'s real body size unchanged, the neck visible, tack-sharp focus on the whole costume';
  var HEROES_FILM = [
    ['ליבת הטיטאן', '🔷', 'Dress each person as an original superhero, POSE: powered flight armour of brushed gunmetal and copper plates with fine teal light lines, a glowing hexagonal teal core on the chest, in a high-tech hangar with holograms and floating tools'],
    ['רעם הצפון', '🌩️', 'Dress each person as an original superhero, POSE: dark leather and hammered-steel northern armour with braided cords and glowing white-blue runes, a thick forest-green cloak with a fur edge, on a mountain peak with lightning striking around'],
    ['אשף הממדים', '🔮', 'Dress each person as an original superhero, POSE: an indigo layered tunic with silver embroidery, a wide leather belt and a high-collared teal cloak, large rings of glowing amber geometric patterns floating in the air, a city folding into itself like a kaleidoscope behind'],
    ['אקרובט העיר', '🏙️', 'Dress each person as an original superhero, POSE: an athletic graphite and lime-green suit with a honeycomb texture and thin white seams, high between skyscrapers above a busy avenue at golden hour, strong perspective'],
    ['סופרנובה', '🌟', 'Dress each person as an original superhero, POSE: a black and deep-magenta suit with golden seams, a blazing aura of golden cosmic energy around the shoulders and arms, high above the Earth with a bursting star behind'],
    ['סוכני הצללים', '🕶️', 'Dress each person as an original superhero, POSE: a sleek plain black suit of matte armour with silver panels and thin violet light lines, no writing on it. Behind them, a city at night with soft violet and blue lights']
  ].map(function (e) { return [e[0], e[1], e[2].replace('POSE', 'in exactly the same pose, head position and facial expression as in the photo') + FILM]; });
  function hero(e) { return [e[0], e[1], e[2] + '.' + HERO_KEEP]; }
  FS.AI_HEROES = HEROES.map(hero);
  /* 🧸 kids and 🐉 fantasy (v164): the same children, faces kept, in a world made for them. Original designs only: no existing
     characters, films, brands or logos. 'd' = drawn (a picture-book or animated-film look, the face redrawn in that style but
     still the child); the rest stay a photograph of the very same people. */
  var MAGIC_KEEP = ' Original designs only: no existing characters, films, brands or logos. Joyful, magical and fit for children, rich detail, the faces uncovered and clearly visible.';
  var KIDS = [
    ['נסיכה בארמון', '👑', 'Dress each child as a little princess or prince in a sparkling gown or royal suit with a small crown, in a pastel fairytale palace hall with chandeliers and soft magical light'],
    ['אסטרונאוט קטן', '🚀', 'Dress each child in a white astronaut suit with the helmet held under the arm, standing on the moon with Earth and stars behind'],
    ['חוקר דינוזאורים', '🦖', 'Make each child a young explorer in khaki with a hat and binoculars, friendly giant dinosaurs in a lush jungle behind'],
    ['חד־קרן בענני ורוד', '🦄', 'Place each child riding a gentle white unicorn with a rainbow mane over pink candy clouds, rainbows and sparkles around'],
    ['בתולת ים', '🧜', 'Show each child as a mermaid or merman with a shimmering tail under a turquoise sea, coral, colourful fish and light rays from above'],
    ['פיה בגן הפרחים', '🧚', 'Give each child delicate glowing fairy wings among giant flowers and mushrooms, fireflies and soft golden light'],
    ['פיראט קטן', '🏴‍☠️', 'Dress each child as a little pirate captain with a hat and a toy telescope on a wooden ship deck, a treasure island at sunset behind'],
    ['גיבור על קטן', '🦸', 'Dress each child in a bright colourful superhero costume of original design with a little cape, a playful flying pose over a sunny city'],
    ['בית ספר לקוסמים', '🪄', 'Dress each child in an original wizard school robe with a scarf and a glowing wand, floating candles and an old stone castle hall'],
    ['ספארי בג׳ונגל', '🦁', 'Make each child a safari explorer in a jeep with friendly lions, giraffes and elephants on a golden savanna'],
    ['ארץ הממתקים', '🍭', 'Place each child in a candy land of lollipop trees, chocolate rivers and gingerbread houses, bright and sweet colours'],
    ['רופא חיות', '🐶', 'Make each child a little vet in a white coat cuddling puppies and kittens in a bright cosy clinic'],
    ['כבאי קטן', '🚒', 'Dress each child as a firefighter with a helmet beside a shiny red fire truck, a proud heroic pose'],
    ['רקדנית בלט', '🩰', 'Dress each child as a ballet dancer in a tutu on a grand theatre stage with spotlights and rose petals'],
    ['כוכב כדורגל', '⚽', 'Make each child a football star in an original team kit lifting a golden trophy in a full stadium with confetti'],
    ['סרט מצויר בתלת־ממד', '🎞️', 'd', 'Turn the picture into a still from a modern 3D animated family film: big expressive eyes, soft rounded shapes, glossy colourful rendering, the child clearly recognisable'],
    ['ספר ילדים מאויר', '📖', 'd', 'Turn the picture into a warm watercolour children\'s picture-book illustration, soft pencil lines and gentle colours, the child clearly recognisable'],
    ['בובת פלסטלינה', '🧱', 'd', 'Turn the picture into a claymation scene: the child as a charming plasticine figure with fingerprints in the clay, a handmade miniature set'],
    ['צעצוע מבלוקים', '🟦', 'd', 'Turn the picture into a scene built from toy building bricks: the child as a cheerful brick minifigure in a colourful brick world'],
    ['קומיקס ילדים', '💥', 'd', 'Turn the picture into a bright children\'s comic book panel with bold outlines, halftone dots and a big POW burst, no words']
  ];
  var FANTASY = [
    ['רוכב דרקונים', '🐉', 'Show each person riding a majestic dragon above misty mountains and a castle at sunset, wind in their hair'],
    ['אלף ביער הקסום', '🧝', 'Make each person an elegant elf with pointed ears and leaf-woven clothes in a glowing enchanted forest with floating lights'],
    ['ממלכת הקרח', '❄️', 'Dress each person in royal ice-blue robes with a crown of frost in a palace of ice and snow, snowflakes sparkling'],
    ['אביר ונסיכה', '🏰', 'Dress the people as a noble knight in shining armour and a royal princess before a fairytale castle with banners'],
    ['קוסם עתיק', '🧙', 'Dress each person as a powerful wizard in a starry robe holding a staff with a glowing crystal, magic runes in the air'],
    ['טירה בעננים', '☁️', 'Place the people on a floating island with a castle in the clouds, waterfalls falling into the sky, golden light'],
    ['עולם תת־ימי', '🐚', 'Place the people in a glowing underwater kingdom with a coral palace, sea creatures and shimmering light'],
    ['ציידת כוכבים', '✨', 'Surround each person with swirling stardust and constellations in a deep blue night, a magical cosmic glow on their faces'],
    ['פניקס של אש', '🔥', 'Show a great fiery phoenix spreading its wings behind the people, embers and warm golden light'],
    ['יער פטריות זוהרות', '🍄', 'Place the people in a forest of giant glowing mushrooms, fireflies and soft blue and purple light'],
    ['שומרי הפורטל', '🌀', 'Show the people stepping out of a glowing magic portal into a new world of floating rocks and two moons'],
    ['מלכות המדבר', '🏜️', 'Dress the people in rich desert-kingdom robes with gold jewellery among sand dunes and a palace at dusk, a flying carpet behind'],
    ['גן עדן של פרפרים', '🦋', 'Surround the people with hundreds of glowing butterflies in a blooming magical garden at golden hour'],
    ['לוחמי אגדה', '⚔️', 'Dress each person as a legendary warrior in ornate original armour with a glowing sword, a dramatic stormy sky'],
    ['ציור פנטזיה קלאסי', '🖼️', 'd', 'Turn the picture into an epic fantasy oil painting with rich colours and dramatic light, the people clearly recognisable'],
    ['אנימה פנטזיה', '🌸', 'd', 'Turn the picture into a beautiful hand-drawn fantasy anime film still with lush painted backgrounds, the people clearly recognisable']
  ];
  function magic(e) { var drawn = e[2] === 'd'; return [e[0], e[1], (drawn ? e[3] + '.' + MAGIC_KEEP + ' ' + (KEEP_FREE || '') : e[2] + '.' + MAGIC_KEEP + REAL_KEEP)]; }
  FS.AI_KIDS = KIDS.map(magic); FS.AI_FANTASY = FANTASY.map(magic);
  FS.AI_VIRAL = VIRAL; FS.AI_KEEP_FREE = KEEP_FREE;
  /* ✨ premium (v287): high-end professional looks, a photograph of the very same people (or 'd': a fine-art painting of them) */
  var PREM_KEEP = ' Premium professional quality: like the work of a top portrait photographer, refined colour grade, perfect exposure, natural retouching that keeps the true skin texture.';
  var PREMIUM = [
    ['דיוקן אמנותי בחושך', '🎭', 'Make it a fine-art portrait in the style of the old masters\' light: one soft window light from the side, a deep dark backdrop, rich shadows and glowing skin'],
    ['צילום אופנה אירופאי', '📸', 'Make it a European fashion editorial: elegant tailored outfits on a Paris rooftop at dusk, soft film grain and a muted luxury palette'],
    ['אור חלון רך', '🪟', 'Make it an airy lifestyle editorial in a bright cream-coloured room with soft window light, linen clothes and fresh flowers'],
    ['סטודיו צבע אחד', '🟪', 'Make it a crisp studio portrait on a seamless single-colour backdrop, the outfits in tones of the same colour, clean modern advertising light'],
    ['הוליווד הקלאסית', '🎞️', 'Make it a 1940s Hollywood studio glamour portrait in black and white: sculpted key light, elegant evening wear, satin and pearls'],
    ['פרסומת בושם', '🥂', 'Make it a luxury perfume advertisement: a black backdrop, a warm golden rim light around the people, elegant evening wear, a soft golden haze'],
    ['אור קולנועי', '🎬', 'Make it a cinematic portrait with teal and orange colour grading, warm city lights blurred into bokeh behind, a shallow depth of field'],
    ['כחול של אחרי שקיעה', '🌊', 'Place the people at the water\'s edge at blue hour, flowing light fabrics moving in the wind, a calm sea and soft pastel sky'],
    ['שדות לבנדר', '💐', 'Place the people in a field of purple lavender in Provence at sunset in elegant summer clothes, golden backlight'],
    ['מלון יוקרה', '🏛️', 'Place the people in the marble lobby of a grand luxury hotel with a crystal chandelier, dressed in elegant evening wear, editorial light'],
    ['שחור־לבן דוקומנטרי', '📷', 'Make it a timeless documentary black-and-white photograph with a natural candid moment, true film grain and deep contrast'],
    ['אלבום חתונה יוקרתי', '💍', 'Make it a fine-art wedding photograph: soft pastel tones, a romantic garden with white roses, gentle backlight, an airy film look'],
    ['דיוקן מלכותי בשמן', '🖼️', 'd', 'Turn the picture into a regal oil painting portrait in the manner of the Dutch golden age: velvet, lace and gold, a dark painted background, fine brushwork, the people clearly recognisable'],
    ['פסל שיש במוזיאון', '🗿', 'd', 'Turn the people into a classical white marble sculpture standing in a grand museum hall with soft skylight, the faces carved but clearly recognisable'],
    /* v293: tried on the live server on sample photos */
  ];
  var LOOKS_NEW = [
    ['בתוך גן ענקים', '🌺', 'Place the people surrounded by gigantic blooming peonies, roses and orchids taller than they are, the women in flowing modest gowns of layered blush and ivory petals, the men in elegant ivory linen suits with one small flower on the lapel, dreamy soft light with floating pollen, a surreal luxury fashion campaign'],
    ['זהב נוזלי', '🏆', 'Dress the people in spectacular haute couture that looks like flowing liquid gold, elegant and modest, against a deep black backdrop with swirling ribbons of gold in the air, sculpted golden light, a luxury campaign'],
    ['מסיבה בשנות ה־20', '🥂', 'Dress the people for a dazzling 1920s mansion ball, in exactly the same pose, head position and facial expression as in the photo: modest long-sleeved beaded gowns and pearls for the women, sharp black tuxedos for the men, behind them a golden art deco hall with chandeliers, floating confetti and warm glittering light'],
    ['חתונה הודית מלכותית', '🪷', 'Dress the people, in exactly the same pose, head position and facial expression as in the photo, in magnificent Indian royal wedding attire with rich red, emerald and gold embroidery and fine jewellery, no mark on the forehead, in a palace courtyard with thousands of marigolds, candles and lanterns at dusk'],
    ['נשף בוורסאי', '👑', 'Dress the people in opulent 18th-century court fashion of silk brocade with fine lace in powder blue, rose and gold, in a mirrored palace hall with crystal chandeliers and candlelight'],
    ['אלף לילה ולילה', '🧞', 'Dress the people in sumptuous oriental tale costumes of silk and gold thread, on a palace balcony at night with hanging lanterns, domes, a starry sky and a glowing crescent moon'],
    ['נשף חורף', '❄️', 'Dress the people in elegant modest white and silver evening wear, high-necked gowns for the women and white suits for the men, with velvet capes, outside an illuminated ice palace on a snowy night, sparkling snowflakes and thousands of tiny warm lights'],
    ['על גג העולם', '🌃', 'Dress the people in glamorous modest black evening wear, in exactly the same pose, head position and facial expression as in the photo: long-sleeved gowns for the women and tuxedos for the men, at a luxury rooftop party high above a glittering futuristic skyline at blue hour, an infinity pool, golden lights and fireworks behind'],
    ['התזת צבע', '🎨', 'Make it a spectacular modern colour-splash studio portrait on a clean white background: the clothes of each person dissolve at the edges into vivid flying splashes of glossy paint in turquoise, magenta, orange and gold, more paint bursting in the air behind them, the faces, the hair and the beards completely clean with no paint on them']
  ];
  /* 🎮 games and movies (v287): the feel of a kind of game or film, every design our own. No existing game, film, show,
     character, logo or brand: the names stay out of the prompts and of the labels. */
  var ORIG_KEEP = ' Original design of our own: no existing game, film, show, character, logo or brand, no text or letters, the faces uncovered and clearly visible.';
  var GAMES = [
    ['כרזת משחק פעולה', '🌴', 'd', 'Turn the picture into the painted cover art of an open-world action video game: bold illustrated style, the people posed confidently, a sunset city with palm trees, neon signs and a sports car behind, each person in their own panel of a collage layout'],
    ['מסך קרב ארקייד', '🥊', 'Make it the versus screen of an arcade fighting game: the people facing each other in fighting stances with glowing energy auras, a dramatic arena, a burst of lightning between them'],
    ['משפחה מצוירת בסלון', '📺', 'd', 'Turn the picture into a still from a classic prime-time cartoon sitcom: thick clean outlines, flat bright colours, natural skin tones, the people sitting together on a sofa in a cosy cartoon living room, each person clearly recognisable'],
    ['צוות הגיבורים הגדול', '🛡️', 'Make it the big team shot of an epic superhero movie: the people standing together in original armoured hero suits in a ruined city, dust and sparks, the camera low, a dramatic sky'],
    ['עולם קוביות', '🧊', 'd', 'Turn the picture into a voxel block-building game world: the people as blocky cube characters with their own faces and clothes, a landscape of cube trees, water and hills'],
    ['כוכבי מירוץ', '🏁', 'Make the people racing champions in original racing suits on the podium of a race track, spraying champagne, race cars and cheering crowds behind'],
    ['קרב אנימה', '🌀', 'd', 'Turn the picture into a dramatic battle anime key frame: dynamic poses, swirling energy and speed lines, intense eyes, the people clearly recognisable'],
    ['גיבורי משחק תפקידים', '⚔️', 'Make it the character-select screen of a fantasy role-playing game: each person as a hero class (a knight, a mage, an archer) in detailed original gear, standing on a glowing platform'],
    ['סוכן חשאי', '🕶️', 'Make it a scene from a stylish spy movie: the people in sharp tuxedos and evening dresses in a grand casino at night, a helicopter and city lights in the window'],
    ['אופרת חלל', '🚀', 'Make it a scene from an epic space adventure film: the people in original sleek space armour on the bridge of a starship, a planet and nebula outside'],
    ['משחק רטרו 16 ביט', '👾', 'd', 'Turn the picture into a 16-bit retro platform video game scene in pixel art: the people as pixel characters jumping between floating platforms with coins and clouds'],
    ['הרפתקה בג׳ונגל', '🌋', 'Make it an adventure-game scene: the people as explorers in rugged outdoor gear in an ancient jungle temple, a waterfall, vines and a glowing treasure'],
    ['נינג׳ות על הגגות', '🥷', 'Dress each person as a ninja in an original dark outfit, the face uncovered, crouching on tiled rooftops under a full moon with cherry blossoms'],
    ['כרזת משחק ספורט', '🏀', 'Make it the cover of a sports video game: the people as star athletes in original team kits, dramatic arena lights, sparks and smoke behind']
  ];
  /* 🌍 v295: the festive dress of 14 countries (owner: Moroccan, Egyptian, Greek and more), half-body, true to each tradition */
  var COUNTRIES = [
    ['מרוקו המלכותית', '🕌', "in royal Moroccan festive dress: each woman in a two-layer silk takchita kaftan in deep emerald with dense gold sfifa braid, a row of tiny knotted buttons down the front and a wide engraved gold mdamma belt, each man in an ivory silk jabador with gold braid and a light burnous cloak. Behind them, a palace courtyard in Marrakesh with zellige mosaic, carved plaster arches, a fountain and glowing brass lanterns"],
    ['מצרים הפרעונית', '🏺', "in the ceremonial dress of ancient Egyptian royalty: fine pleated white linen robes with sleeves, a broad usekh collar of gold, turquoise, carnelian and lapis lazuli beads, gold cuffs and an embroidered golden sash. Behind them, a temple hall with giant painted lotus columns and carved walls, bowls of fire and golden light"],
    ['יוון העתיקה', '🏛️', "in classical ancient Greek dress: finely draped ivory chiton and himation with a woven gold key-pattern border, golden shoulder brooches, a golden cord at the waist, a deep Aegean-blue cloak. Behind them, white marble columns on a cliff above the blue Aegean sea, olive trees and bougainvillea in warm late light"],
    ['תימן המסורתית', '🪬', "in traditional Yemenite Jewish festive dress: each woman in a richly embroidered gold brocade coat with many layered necklaces of silver filigree and gilded beads and wide filigree bracelets, each man in a striped silk festive robe with an embroidered front and a woven sash. Behind them, the old stone tower houses of Sanaa with white window patterns, brass trays and lanterns at dusk"],
    ['טורקיה העות׳מאנית', '🌷', "in 16th-century Ottoman court dress: long kaftans of heavy silk brocade with large tulip and carnation patterns in crimson, sapphire and gold, jewelled clasps and a wide jewelled belt. Behind them, a palace hall with blue Iznik tiles, carved arches, silk cushions and a view of the Bosphorus at sunset"],
    ['ספרד בפלמנקו', '💃', "in elegant Andalusian dress: each woman in a deep red flamenco dress with ruffled sleeves and an embroidered silk shawl with long fringes, each man in a fitted short black jacket with fine black embroidery, a white shirt and a red sash. Behind them, a courtyard in Seville with orange trees, painted tiles, flower pots and warm evening lamps"],
    ['איטליה של הרנסנס', '🎻', "in Italian Renaissance dress of the 1500s: velvet and gold brocade with slashed sleeves showing white silk, square necklines filled with fine white linen, pearls and a gold chain, in burgundy, forest green and gold. Behind them, a Florentine loggia with marble arches over cypress hills and terracotta roofs in golden light"],
    ['יפן הקיסרית', '⛩️', "in formal Japanese dress: each woman in a silk kimono with hand-painted cranes and cherry blossoms and a wide woven gold obi, each man in a black silk kimono with a haori jacket and a striped hakama. Behind them, a wooden temple gate, a garden with a red bridge, blooming cherry trees and paper lanterns at dusk"],
    ['מקסיקו החגיגית', '🌺', "in festive Mexican dress: each woman in a black velvet Tehuana blouse and skirt with large hand-embroidered bright flowers and gold filigree jewellery, each man in a black charro suit with silver buttons and embroidery and a wide bow tie. Behind them, a colourful colonial plaza with papel picado banners, marigolds and string lights at dusk"],
    ['גאורגיה ההררית', '⛰️', "in traditional Georgian dress: each man in a dark chokha coat with a row of silver cartridge holders on the chest and a narrow silver belt, each woman in a long kartuli dress of burgundy velvet with gold embroidery and a long embroidered belt. Behind them, stone towers of Svaneti and the snowy peaks of the Caucasus in warm evening light"],
    ['בוכרה ודרך המשי', '🧵', "in festive Bukharan dress: long open robes of velvet covered with dense gold-thread embroidery over bright silk ikat in crimson, violet and turquoise, layered gold necklaces with rubies for each woman, a wide embroidered belt for each man. Behind them, the turquoise domes and tiled gates of Bukhara, silk carpets and lanterns at sunset"],
    ['אתיופיה החגיגית', '🌾', "in festive Ethiopian dress: snow-white handwoven cotton with wide embroidered bands of gold, green and red crosswork geometric patterns down the front and at the sleeves, a light white netela shawl with a woven border on the shoulders, fine gold jewellery. Behind them, green highlands with round stone houses, woven baskets and golden morning light"],
    ['קוריאה הקיסרית', '🏯', "in royal Korean hanbok: each woman in a silk jeogori jacket in jade and a full coral skirt with gold-leaf patterns and a long ribbon, each man in a deep blue silk robe with a round gold embroidered medallion and a jade belt. Behind them, the painted wooden pavilions of a Seoul palace, a lotus pond and red maple trees"],
    ['סקוטלנד של ההיילנדס', '🏴', "in formal Scottish Highland dress: each man in a dark tweed jacket and waistcoat with silver buttons, a tartan kilt and a fly plaid over the shoulder held by a silver brooch, each woman in a deep green velvet gown with a tartan sash held by a silver brooch. Behind them, a stone castle by a misty loch and purple heather hills in dramatic light"]
  ].map(function (e) { return [e[0], e[1], 'Dress the people, in exactly the same pose, head position and facial expression as in the photo, ' + e[2] + '. A half-body portrait: the whole costume from the neck to the waist in focus, authentic museum-quality fabrics, embroidery and jewellery of that tradition, modest and elegant, the hair uncovered, no mark or paint on the face']; });
  /* 🎮 v297: people as the heroes of computer games (owner). The feel of a kind of game, every costume our own: no existing game,
     character, logo or car, no weapons. The faces stay real photographs, a drawn look loses the likeness. */
  var GAMES_2027 = [
    ['לילות החוף', '🌴', "as the stylish lead characters of a modern open-world city game: each man in a pastel linen suit jacket over a dark patterned silk shirt, each woman in a tailored coral blazer over an elegant black top with fine gold jewellery. Behind them, an invented tropical seaside city at sunset with palm trees, thin pink and turquoise light tubes that only outline the roofs and arches of plain pastel houses with bare walls and a low sports car of no known make"],
    ['טורניר הלוחמים', '🥊', "as champions of a modern 3D martial-arts tournament game: sleeved fighting jackets of heavy black and crimson fabric with raised gold dragon embroidery, padded shoulder plates, wrapped wrists and a wide champion's belt. Behind them, a grand torch-lit arena with carved stone pillars, blue and orange energy sparks in the air far from the faces and a blurred crowd"],
    ['חיילי העתיד', '🎖️', "as the elite squad of a near-future science-fiction game: fitted graphite tactical armour with sculpted chest plates, matte fabric, thin glowing amber lines, a high collar and a communication unit on the shoulder, no weapons, helmets off. Behind them, the open bay of a futuristic aircraft at dawn with drifting dust and warm light"],
    ['אבירי האופל', '🐉', "as the heroes of a dark-fantasy role-playing game: engraved blackened steel armour with worn silver edges over deep leather, a heavy wine-red cloak with a dark fur collar and an amber amulet on the chest, no weapons. Behind them, a ruined gothic castle in moonlit mist with blue torches and the far silhouette of a dragon"],
    ['המערב הפרוע', '🤠', "as the heroes of a cinematic Wild West adventure game: long weathered leather duster coats, embroidered waistcoats, a patterned neckerchief worn low at the neck and a silver belt buckle, no weapons, no hats. Behind them, a softly blurred street of wooden frontier houses with bare plank fronts and porches, and red desert cliffs at golden sunset, horses at a rail and dust in the light"],
    ['אי ההישרדות', '🪂', "as colourful heroes of an island adventure game: bold sleeved explorer suits in turquoise, orange and violet with chunky straps, padded shoulders, a bright backpack harness and glowing gadgets on the chest, no weapons. Behind them, a bright tropical island seen from a hill, parachutes, supply crates and a swirling violet storm on the horizon"],
    ['סמוראי הצללים', '🌸', "as the heroes of a cinematic feudal Japan adventure game: finely laced dark lacquered samurai armour with indigo cords and gold crests of simple leaves, layered shoulder guards over a patterned silk robe, no weapons, no helmets. Behind them, a field of tall silver grass and red maple trees, flying leaves and a far pagoda under a huge evening sun"],
    ['מרוץ הרחובות', '🏎️', "as the star drivers of a night street-racing game: fitted racing jackets in black, electric blue and magenta with glossy panels and reflective piping, driving gloves, no logos or numbers. Behind them, a wet city boulevard at night between dark glass towers with long blue and magenta light lines, reflections, light trails and two low custom sports cars of no known make"]
  ].map(function (e) { return [e[0], e[1], 'Dress the people, in exactly the same pose, head position and facial expression as in the photo, ' + e[2] + '. A half-body portrait: the whole costume from the neck to the waist in focus, the rich materials, light and depth of a modern big-budget game trailer, but the people themselves real and photographed, not computer drawn. An original design of our own, no text, letters or logos, the hair and faces uncovered, no mark or paint on the face']; });
  function pro(keep) { return function (e) { var drawn = e[2] === 'd'; return [e[0], e[1], drawn ? e[3] + '.' + keep + ' ' + (KEEP_FREE || '') : e[2] + '.' + keep + REAL_KEEP]; }; }
  /* v289: heroes of our own (names, colours and shapes made for this program), dressed like a big film */
  var OWN_HEROES = [
    ['מגדלור · שומר החוף', '🏮', 'Dress each person as a lighthouse guardian hero: a rounded deep-teal and brushed-copper exosuit like an antique diving suit, small round lantern lamps set in the shoulders, a rope belt with brass buckles, standing on a stormy pier at dusk with a sweeping beam of light behind'],
    ['רוח הגגות', '🪁', 'Dress each person as a rooftop wind-runner hero: layered saffron and charcoal wrapped fabric, wide kite-like sleeves, long flowing ribbons and soft leather boots, balancing on old tiled rooftops with paper kites in a windy golden sky'],
    ['מגיני האלמוג', '🪸', 'Dress each person as a coral guardian hero: a pearl-white and coral-pink suit with shell-shaped shoulder plates, holding a large hexagonal shield of clear turquoise light, on a cliff above a glowing sea'],
    ['ענקי האבן', '⛰️', 'Dress each person as a mountain guardian hero: massive carved sandstone shoulder armour and stone gauntlets with glowing amber cracks, patches of green moss and a woven wool cloak, standing in a rocky canyon at sunrise'],
    ['שליטי הליל', '🌙', 'Dress each person as a grand ruler of the night: a long midnight-violet velvet robe with obsidian feather shoulders and a silver crescent crown, an ornate silver mask held in one hand, in a vast moonlit hall of black glass'],
    ['נווטי הסופה', '🧭', 'Dress each person as a sky-navigator hero: a long cream aviator coat with brass star-map embroidery, a leather harness and a large brass compass on the chest, the head bare, on the deck of a wooden airship above storm clouds lit by the sun'],
    ['שומרי היער', '🌿', 'Dress each person as an ancient forest guardian hero: layered armour of polished bark and bronze leaves, a mantle of living ivy, fireflies circling, in a misty forest of giant trees with shafts of morning light'],
    ['רוכבי האור', '🏍️', 'Dress each person as a night courier hero: a fitted charcoal racing suit with thin lime and magenta light lines, one shoulder cape of reflective fabric, the head bare with the hair showing, a sleek original light motorcycle behind them on a rain-wet neon street'],
    ['אבירי השמש', '☀️', 'Dress each person as a sun-temple hero: ivory and burnished-gold ceremonial armour with a round sunburst collar and long white linen, on the steps of a desert temple at golden hour'],
    ['לוחמי הקרח', '🧊', 'Dress each person as an arctic explorer hero: pale-blue quilted armour with white fur trim and carved ice crystals on the shoulders, holding a glowing ice lantern, under green northern lights'],
    ['סוכני הזמן', '⏳', 'Dress each person as a time agent hero: an elegant burgundy tailcoat over a slim brass clockwork breastplate, floating glowing clock hands around them, in a grand old station hall full of golden light'],
    ['שומרי הכוכבים', '✨', 'Dress each person as a star keeper hero: a close-fitting deep-indigo hero costume with a high collar and a silver star emblem, scattered with tiny real points of light, and a translucent star-dust cape, the same costume for women and men, no jacket, shirt or tie, on the terrace of a mountain observatory under the Milky Way'],
    ['גולשי השחר', '🪶', 'Dress each person as a dawn glider hero: a fitted cream canvas flight suit with rose-copper stitching and broad folding wings of layered cream and copper cloth feathers on the back, high in the air among pink morning clouds and distant hot-air balloons'],
    ['שומרי המעמקים', '🪼', 'Dress each person as a deep-sea keeper hero: a smooth black and pearl diving robe with soft violet glowing lines like a jellyfish and a wide collar shaped like a manta ray, in a calm underwater cave lit by drifting glowing jellyfish, the faces dry and clear'],
    ['מתופפי הרעם', '🥁', 'Dress each person as a thunder drummer hero: a long slate-grey felt coat with bronze drum discs on the shoulders and yellow silk cords, on a high plateau with rolling storm clouds and lightning far behind'],
    ['אבירי הנייר', '📜', 'Dress each person as a paper knight hero: armour of crisp folded white paper plates painted with black ink brush strokes and one red ribbon, in a tall library where paper birds fly through warm light'],
    ['חליפת הברק הסגול', '💜', 'Dress each person as an original superhero: a close-fitting glossy violet bodysuit with thin silver zigzag piping along the arms and sides, a short silver half-cape on one shoulder and a small round silver swirl on the chest, on a skyscraper roof at dusk with city lights below. The suit is a premium film-quality hero costume: thick opaque textured technical fabric, layered raised panels with crisp seams, a solid moulded chest plate that carries the emblem, structured shoulders, a detailed belt and gauntlets, a heavy cape with natural folds; heroic, elegant and modest, right for a family event, each person\'s real body size unchanged, the neck visible'],
    ['חליפת הטורקיז', '🌊', 'Dress each person as an original superhero: a close-fitting matte turquoise bodysuit with flowing white wave lines and pearl shoulder pads, a long white cape and a small white wave on the chest, on wet black rocks with a huge wave breaking far behind. The suit is a premium film-quality hero costume: thick opaque textured technical fabric, layered raised panels with crisp seams, a solid moulded chest plate that carries the emblem, structured shoulders, a detailed belt and gauntlets, a heavy cape with natural folds; heroic, elegant and modest, right for a family event, each person\'s real body size unchanged, the neck visible'],
    ['חליפת הלהבה הכתומה', '🔥', 'Dress each person as an original superhero: a close-fitting charcoal bodysuit with a bright orange gradient rising from the gloves, a high collar, a flowing orange cape and a small flame in a triangle on the chest, on a city bridge at night with warm sparks in the air. The suit is a premium film-quality hero costume: thick opaque textured technical fabric, layered raised panels with crisp seams, a solid moulded chest plate that carries the emblem, structured shoulders, a detailed belt and gauntlets, a heavy cape with natural folds; heroic, elegant and modest, right for a family event, each person\'s real body size unchanged, the neck visible'],
    ['חליפת היהלום', '💎', 'Dress each person as an original superhero: a close-fitting pearl-white bodysuit with faceted ice-blue panels like cut crystal, a transparent shimmering cape and a small diamond shape on the chest, in a bright hall of giant crystals. The suit is a premium film-quality hero costume: thick opaque textured technical fabric, layered raised panels with crisp seams, a solid moulded chest plate that carries the emblem, structured shoulders, a detailed belt and gauntlets, a heavy cape with natural folds; heroic, elegant and modest, right for a family event, each person\'s real body size unchanged, the neck visible'],
    ['חליפת הטכנו', '🤖', 'Dress each person as an original superhero: sleek body-hugging matte graphite armour with lime-green light strips along the ribs and arms, slim angular shoulder plates and a small lime hexagon ring on the chest, no helmet, in a futuristic workshop with floating light panels. The suit is a premium film-quality hero costume: thick opaque textured technical fabric, layered raised panels with crisp seams, a solid moulded chest plate that carries the emblem, structured shoulders, a detailed belt and gauntlets, a heavy cape with natural folds; heroic, elegant and modest, right for a family event, each person\'s real body size unchanged, the neck visible'],
    ['חליפת הזהב השחור', '✨', 'Dress each person as an original superhero: a close-fitting black bodysuit with fine gold art-deco lines, gold gloves, a black cape lined with gold satin and a small gold sunrise fan on the chest, close in front of a deep red theatre curtain with warm spotlights. The suit is a premium film-quality hero costume: thick opaque textured technical fabric, layered raised panels with crisp seams, a solid moulded chest plate that carries the emblem, structured shoulders, a detailed belt and gauntlets, a heavy cape with natural folds; heroic, elegant and modest, right for a family event, each person\'s real body size unchanged, the neck visible'],
    ['חליפת השביט הוורוד', '🌸', 'Dress each person as an original superhero: a close-fitting magenta bodysuit with navy side panels and white athletic seams, a short navy cape with a magenta lining and a small white comet on the chest, in a stadium at night with floodlights and confetti. The suit is a premium film-quality hero costume: thick opaque textured technical fabric, layered raised panels with crisp seams, a solid moulded chest plate that carries the emblem, structured shoulders, a detailed belt and gauntlets, a heavy cape with natural folds; heroic, elegant and modest, right for a family event, each person\'s real body size unchanged, the neck visible'],
    ['חליפת הקומיקס', '💥', 'Dress each person as an original superhero: a close-fitting bodysuit split diagonally into teal and sunny yellow with bold black outlines and printed halftone dots, a short yellow cape and a small black exclamation mark in a circle on the chest, in a street of oversized colourful paper buildings. The suit is a premium film-quality hero costume: thick opaque textured technical fabric, layered raised panels with crisp seams, a solid moulded chest plate that carries the emblem, structured shoulders, a detailed belt and gauntlets, a heavy cape with natural folds; heroic, elegant and modest, right for a family event, each person\'s real body size unchanged, the neck visible'],
    ['חליפת הטווס', '🦚', 'Dress each person as an original superhero: a close-fitting iridescent bodysuit shifting from deep teal to violet with a pattern of fine feather eyes on the shoulders, a flowing cape like a peacock tail and a small gold feather on the chest, in a palace garden in the evening with hanging lanterns. The suit is a premium film-quality hero costume: thick opaque textured technical fabric, layered raised panels with crisp seams, a solid moulded chest plate that carries the emblem, structured shoulders, a detailed belt and gauntlets, a heavy cape with natural folds; heroic, elegant and modest, right for a family event, each person\'s real body size unchanged, the neck visible'],
    ['חליפת השקיעה', '🌅', 'Dress each person as an original superhero: a close-fitting matte bodysuit blending smoothly from golden yellow at the shoulders through coral to deep pink at the waist, a light coral cape and a small white half sun on the chest, on a desert dune with a huge setting sun. The suit is a premium film-quality hero costume: thick opaque textured technical fabric, layered raised panels with crisp seams, a solid moulded chest plate that carries the emblem, structured shoulders, a detailed belt and gauntlets, a heavy cape with natural folds; heroic, elegant and modest, right for a family event, each person\'s real body size unchanged, the neck visible'],
    ['חליפת השחור־לבן', '◼️', 'Dress each person as an original superhero: a close-fitting bodysuit with a bold black and white optical-art pattern of curved stripes, white gloves, a short black cape with a white lining and a small white spiral square on the chest, in a white gallery with giant black circles on the walls. The suit is a premium film-quality hero costume: thick opaque textured technical fabric, layered raised panels with crisp seams, a solid moulded chest plate that carries the emblem, structured shoulders, a detailed belt and gauntlets, a heavy cape with natural folds; heroic, elegant and modest, right for a family event, each person\'s real body size unchanged, the neck visible']
  ].map(function (e) { return [e[0], e[1], e[2] + '.' + ORIG_KEEP + HERO_KEEP]; });
  /* the twelve heroes the owner picked (Dec 30); the others wait until their pictures are good enough: localStorage 'fs-ai-suits' = '1' shows them all */
  var suits = false; try { suits = localStorage.getItem('fs-ai-suits') === '1'; } catch (e) { /* hidden */ }
  FS.AI_PREMIUM = PREMIUM.map(pro(PREM_KEEP)).concat(suits ? OWN_HEROES : OWN_HEROES.filter(function (h, i) { return [0, 3, 10, 11, 12, 13, 14, 15, 17, 20, 23, 26].indexOf(i) >= 0; })); FS.AI_GAMES = GAMES.map(pro(ORIG_KEEP));
  /* 🆕 2027: every new design in one place at the top, and only there: the countries, the new heroes, the new looks */
  /* the people looks of the big editor (designer/js/figure-looks.js), here too, a group each (the owner, v297) */
  var FL = window.FIGURE_LOOKS || { list: [], cats: [] }, FI = { wear: '👗', event: '🎉', job: '🧑‍🍳', world: '🌌', era: '⏳', trip: '🌍', feast: '🎊', draw: '🎨' };
  FS.AI_FIGURES = FL.list.map(function (l) { return [l.name, l.i, FS.lookWords(l.w, l.d), l.cat, l.id, l.c]; });
  /* v306: an example picture on the look's button (figure-looks.js pics); without one, its sign on its two colours */
  FS.hasLookPic = function (v) { return FL.pics.indexOf(v[4]) >= 0; };
  FS.lookPic = function (v) { return FL.pics.indexOf(v[4]) >= 0 ? '<img alt="" loading="lazy" src="designer/people/looks/' + v[4] + '.webp">' : '<i class="vv-c" style="background:linear-gradient(150deg,' + v[5][0] + ',' + v[5][1] + ')">' + v[1] + '</i>'; };
  FS.AI_FIGURE_CATS = FL.cats.map(function (c) { return [c[0], FI[c[0]] + ' על הדמויות: ' + c[1]]; });
  FS.AI_2027 = COUNTRIES.concat(GAMES_2027).map(pro(PREM_KEEP)).concat(HEROES_NEW.concat(HEROES_FILM).map(hero), LOOKS_NEW.map(pro(PREM_KEEP)));

  var pane = $('[data-pane=styles]'); if (!pane) return;
  var cur = { style: '3d', world: '', outfit: '', mood: '' };
  function chips(id, list, key) {
    return '<div class="ax-group"><label>' + id + '</label><div class="ax-chips" data-k="' + key + '">' + list.map(function (x) { return '<button data-v="' + x[0] + '"' + (cur[key] === x[0] ? ' class="on"' : '') + '><i>' + x[2] + '</i>' + FS.esc(x[1]) + '</button>'; }).join('') + '</div></div>';
  }
  pane.innerHTML = '<h2>עריכות AI</h2>' +
    '<p class="hint">AI אמיתי בשרת מצייר את התמונה מחדש ושומר על האנשים. עד דקה לתמונה. חל על התמונה, או על כל המסומנות. אפשר לעצור באמצע עם ⏹.</p>' +
    '<div class="card cr-card-box" id="ax-crafts"></div>' +
    '<div class="card ax-off"><h3>🖥️ מובנה בתוכנה · עובד בלי אינטרנט</h3><p class="hint" id="ax-net"></p>' +
      '<div class="ai-styles" id="ax-offline"></div></div>' +
    '<div class="card ax-eng"><h3>⚙️ מנוע ה־AI <button type="button" class="btn small" id="ax-log" style="float:inline-end">📋 יומן ה־AI</button></h3><div class="ax-chips" id="ax-eng"></div>' +
      '<label class="ax-var"><input type="checkbox" id="ax-one"> 👤 רק על אדם אחד <small>בתמונה עם כמה אנשים בוחרים את מי לעצב, והשאר נשארים כמו בצילום (בכמה תמונות יחד: האדם הגדול בכל תמונה)</small></label>' +
      '<label class="ax-var"><input type="checkbox" id="ax-only"> 🎯 רק על הדמות <small>הרקע והמקום נשארים מהצילום המקורי, ה־AI משנה רק את האדם (מתאים לתלבושות וגיבורי על)</small></label>' +
      '<label class="ax-var"><input type="checkbox" id="ax-keep"> 🙂 שמירת הפנים המקוריות <small>בעיצובים על אדם אמיתי, גיבורי על ועריכות חכמות: הפנים האמיתיות מוחזרות לתוצאה, בלי עיוות (על המחשב)</small></label>' +
      '<label class="ax-var"><input type="checkbox" id="ax-var"> 🎯 3 גרסאות לבחירה <small>אותו עיצוב משלושה מנועים, בוחרים את היפה (לתמונה אחת)</small></label></div>' +
    '<div class="row2 ax-undo"><button class="btn" id="style-back" title="מבטל את עיצוב ה־AI האחרון (בתמונה או בכל המסומנות)">↶ ביטול העיצוב האחרון</button><button class="btn" id="style-orig" title="מחזיר את התמונה המקורית, בלי שום עיצוב AI">↩ חזרה למקור</button></div>' +
    '<div class="card ax-build"><h3>🎛️ שילוב משלך</h3>' + chips('🎨 סגנון', STYLE, 'style') + chips('🌍 איפה', WORLD, 'world') + chips('👗 תלבושת', OUTFIT, 'outfit') + chips('✨ אווירה', MOOD, 'mood') +
    '<p class="ax-name" id="ax-name"></p><div class="row2"><button class="btn" id="ax-random">🎲 הפתעה</button><button class="btn primary" id="ax-go">✨ ליצור</button></div></div>' +
    '<p class="ax-cloud-note">🌐 העיצובים מכאן ולמטה נוצרים בשרת AI וצריכים אינטרנט' + (FS.localAI ? ' (או את מנוע ה־AI המקומי)' : '') + '.</p><h3>🆕 חדש 2027 <small>מדינות, משחקי מחשב, גיבורי על ומראות חדשים, עם הפנים האמיתיות</small></h3><div class="ai-styles" id="ax-2027"></div>' + FS.AI_FIGURE_CATS.map(function (c) { return '<h3>' + c[1] + ' <small>' + FS.AI_FIGURES.filter(function (v) { return v[3] === c[0]; }).length + ' עיצובים, עם הפנים האמיתיות</small></h3><div class="ai-styles" id="ax-f-' + c[0] + '"></div>'; }).join('') + '<h3>✨ פרימיום <small>עיצובים מקצועיים ברמת צלם מוביל</small></h3><div class="ai-styles" id="ax-premium"></div><h3>🎮 משחקים וסרטים <small>האווירה של משחק או סרט, בעיצוב מקורי שלנו</small></h3><div class="ai-styles" id="ax-games"></div><h3>🦸 גיבורי על <small>על האנשים האמיתיים, כמו סצנה מסרט</small></h3><div class="ai-styles" id="ax-heroes"></div><h3>🧑 על אדם אמיתי <small>נשאר צילום אמיתי, משתנים הלבוש והמקום</small></h3><div class="ai-styles" id="ax-real"></div><h3>🪄 עריכות חכמות <small>התמונה נשארת, משתנה דבר אחד</small></h3><div class="ai-styles" id="ax-edits"></div><h3>🔥 טרנדים ויראליים</h3><div class="ai-styles" id="ax-viral"></div>' +
    '<h3>⭐ שילובים מוכנים</h3><div class="ai-styles" id="ax-combos"></div>' +
    '<h3 class="ai-wow-h">✨ אפקטים מהממים <small>עובד גם בלי אינטרנט, במנוע המקומי</small></h3><div class="ai-styles" id="ai-wow"></div>' +
    '<h3>🎨 סגנונות</h3><div class="ai-styles" id="ai-styles"></div>' +
    '<h3>✍️ לתאר במילים</h3><div class="field"><textarea id="ai-custom" rows="2" placeholder="למשל: להלביש את כולם בתחפושות של פיראטים על ספינה בסערה"></textarea></div>' +
    '<button class="btn primary wide" id="ai-custom-go">✨ לעשות</button>';
  /* every category closes; a click on its heading opens it (fold.js), after the buttons are in */
  setTimeout(function () { if (FS.foldify) FS.foldify(pane, 'studio-ai'); }, 0);
  function sync() { $$('.ax-chips', pane).forEach(function (g) { $$('button', g).forEach(function (b) { b.classList.toggle('on', cur[g.dataset.k] === b.dataset.v); }); }); $('#ax-name').textContent = nameOf(cur); }
  $$('.ax-chips', pane).forEach(function (g) { g.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; cur[g.dataset.k] = b.dataset.v; sync(); }); });
  function pick(l) { return l[Math.floor(Math.random() * l.length)][0]; }
  $('#ax-random').addEventListener('click', function () {
    cur = { style: pick(STYLE), world: pick(WORLD.slice(1)), outfit: Math.random() < 0.75 ? pick(OUTFIT.slice(1)) : '', mood: Math.random() < 0.6 ? pick(MOOD.slice(1)) : '' }; sync();
    $$('.ax-chips button.on', pane).forEach(function (b) { b.scrollIntoView({ block: 'nearest', inline: 'center' }); });
  });
  $('#ax-go').addEventListener('click', function () { FS.runAI(promptOf(cur), nameOf(cur)); });
  [['ax-premium', FS.AI_PREMIUM], ['ax-games', FS.AI_GAMES]].forEach(function (g) {
    g[1].forEach(function (v) {
      var b = document.createElement('button'); b.className = 'ai-style hot'; b.title = v[0];
      b.innerHTML = '<i>' + v[1] + '</i><span>' + FS.esc(v[0]) + '</span>';
      b.addEventListener('click', function () { FS.runAI(v[2], v[0]); }); $('#' + g[0]).appendChild(b);
    });
  });
  FS.AI_FIGURES.forEach(function (v) {
    var b = document.createElement('button'); b.className = 'ai-style hot'; b.title = v[0];
    b.classList.add('vv-ex'); b.innerHTML = FS.lookPic(v) + '<span>' + FS.esc(v[0]) + '</span>';
    b.addEventListener('click', function () { FS.runAI(v[2], v[0]); }); $('#ax-f-' + v[3]).appendChild(b);
  });
  (FS.AI_2027 || []).forEach(function (v) {
    var b = document.createElement('button'); b.className = 'ai-style hot'; b.title = v[0];
    b.innerHTML = '<i>' + v[1] + '</i><span>' + FS.esc(v[0]) + '</span>';
    b.addEventListener('click', function () { FS.runAI(v[2], v[0]); }); $('#ax-2027').appendChild(b);
  });
  FS.AI_HEROES.forEach(function (v) {
    var b = document.createElement('button'); b.className = 'ai-style hot'; b.title = v[0];
    b.innerHTML = '<i>' + v[1] + '</i><span>' + FS.esc(v[0]) + '</span>';
    b.addEventListener('click', function () { FS.runAI(v[2], v[0]); }); $('#ax-heroes').appendChild(b);
  });
  FS.AI_REAL.forEach(function (v) {
    var b = document.createElement('button'); b.className = 'ai-style'; b.title = v[0];
    b.innerHTML = '<i>' + v[1] + '</i><span>' + FS.esc(v[0]) + '</span>';
    b.addEventListener('click', function () { FS.runAI(v[2], v[0]); }); $('#ax-real').appendChild(b);
  });
  FS.AI_EDITS.forEach(function (v) {
    var b = document.createElement('button'); b.className = 'ai-style'; b.title = v[0];
    b.innerHTML = '<i>' + v[1] + '</i><span>' + FS.esc(v[0]) + '</span>';
    b.addEventListener('click', function () { FS.runAI(v[2], v[0]); }); $('#ax-edits').appendChild(b);
  });
  VIRAL.forEach(function (v) {
    var b = document.createElement('button'); b.className = 'ai-style hot'; b.title = v[0];
    b.innerHTML = '<i>' + v[1] + '</i><span>' + FS.esc(v[0]) + '</span>';
    b.addEventListener('click', function () { FS.runAI(v[2] + '.' + KEEP_FREE, v[0]); }); $('#ax-viral').appendChild(b);
  });
  COMBOS.forEach(function (c) {
    var o = { style: c[2], world: c[3], outfit: c[4], mood: c[5] }, b = document.createElement('button'); b.className = 'ai-style'; b.title = nameOf(o);
    b.innerHTML = '<i>' + c[1] + '</i><span>' + FS.esc(c[0]) + '</span>';
    b.addEventListener('click', function () { FS.runAI(promptOf(o), c[0]); }); $('#ax-combos').appendChild(b);
  });
  if (FS.craftsCard) FS.craftsCard($('#ax-crafts'), { list: function () { var m = FS.marked(); return m.length ? m : FS.targets(); }, one: function () { return FS.cur(); } });
  (FS.AI_WOW || []).forEach(function (s) {
    var b = document.createElement('button'), box = $('#ai-wow'); if (!box) return; b.className = 'ai-style wow-st'; b.innerHTML = '<i>' + s[2] + '</i><span>' + FS.esc(s[1]) + '</span>';
    b.addEventListener('click', function () { FS.runAI(s[3] + KEEP, s[1]); }); box.appendChild(b);
  });
  (FS.AI_STYLES || []).forEach(function (s) {
    var b = document.createElement('button'); b.className = 'ai-style'; b.innerHTML = '<i>' + s[2] + '</i><span>' + FS.esc(s[1]) + '</span>';
    b.addEventListener('click', function () { FS.runAI(s[3] + KEEP, s[1]); }); $('#ai-styles').appendChild(b);
  });
  /* ---------- built in, no internet: the neural styles (offline-ai.js); the pixel filters are no longer offered here (they distort faces) ---------- */
  (FS.OFFLINE_AI || []).forEach(function (o) {
    var b = document.createElement('button'); b.className = 'ai-style off'; b.title = o[1] + ' · עובד בלי אינטרנט';
    b.innerHTML = '<i>' + o[2] + '</i><span>' + FS.esc(o[1]) + '</span>';
    b.addEventListener('click', function () { runOffline(o[0], o[1]); }); $('#ax-offline').appendChild(b);
  });
  function runOffline(id, label, given) {
    var list = given || FS.targets(); if (!list.length) return FS.toast('בוחרים תמונה קודם');
    /* v195: one photo after another, none in the background; a photo not done in 3 minutes is left as shot (red) and the batch
       goes on, so one stuck photo never holds an event */
    var done = 0, stop = false, bad = 0, lastErr = '';
    if (FS.offlineBatch) FS.offlineBatch(list.length > 1);
    list.reduce(function (ch, p, i) {
      return ch.then(function () {
        if (stop) return;
        var base = '🖥️ ' + label + ' · תמונה ' + (i + 1) + ' מתוך ' + list.length + ' (על המחשב, בלי אינטרנט)', t0 = Date.now();
        FS.busy(base, function () { stop = true; });
        var job = FS.restyleOffline(p, id, function (f) { if (!stop) FS.busy(base + ' · ' + Math.round(f * 100) + '%', function () { stop = true; }); });
        var cap = new Promise(function (ok, no) { setTimeout(function () { no(new Error('timeout')); }, 180000); });
        return Promise.race([job, cap]).then(function () { done++; delete p.aiBad; }, function (e) {
          bad++; lastErr = String(e && e.message || e); if (/timeout/.test(lastErr) && FS.offlineReset) FS.offlineReset(); p.aiBad = 'העיצוב המובנה לא הצליח בתמונה הזאת (' + lastErr.slice(0, 60) + ')';
          if (window.console) console.warn('offline style failed on ' + (p.name || p.id) + ' after ' + Math.round((Date.now() - t0) / 1000) + ' s', e);
        });
      });
    }, Promise.resolve()).then(function () {
      if (FS.offlineBatch) FS.offlineBatch(false);
      FS.busy(); FS.emit('doc'); FS.refreshStrip && FS.refreshStrip();
      if (stop) FS.toast('⏹ נעצר · ' + done + ' תמונות עוצבו', 4000);
      else if (bad) FS.toast('✨ ' + label + ': ' + done + ' תמונות · ' + bad + ' לא הצליחו ונשארו כמו שצולמו (מסומנות באדום). ' + (/timeout/.test(lastErr) ? 'אם זה חוזר: "🔄 רענון מלא".' : ''), 8000);
      else if (done) FS.toast('✨ ' + label + ': ' + done + ' תמונות, בלי אינטרנט. "↩ ביטול AI" מחזיר.', 4500);
    });
  }
  /* the engine bar: auto, the engines this server has, and this computer's engine in the desktop program */
  function engBar() {
    var box = $('#ax-eng'); if (!box) return;
    FS.aiEngines().then(function (av) {
      var cur = FS.aiEngine(), keys = [''].concat(['gemini', 'flux', 'free', 'openai'].filter(function (k) { return av[k]; }));
      if (FS.localAI) keys.push('local');
      if (keys.indexOf(cur) < 0) { cur = ''; FS.aiEngine(''); }
      box.innerHTML = keys.map(function (k) { return '<button data-eng="' + k + '"' + (k === cur ? ' class="on"' : '') + '>' + FS.esc(FS.ENGINE_NAMES[k]) + '</button>'; }).join('');
    });
  }
  $('#ax-eng').addEventListener('click', function (e) {
    var b = e.target.closest('[data-eng]'); if (!b) return;
    if (b.dataset.eng === 'local' && !localReady()) { FS.toast('מנוע ה־AI המקומי עוד לא מותקן. ☰ ← AI מקומי'); if (FS.localAI && FS.localAI.open) FS.localAI.open(); return; }
    FS.aiEngine(b.dataset.eng); $$('#ax-eng button').forEach(function (x) { x.classList.toggle('on', x === b); });
    FS.toast('⚙️ מנוע: ' + FS.ENGINE_NAMES[b.dataset.eng] + (b.dataset.eng ? '' : ' (הכי טוב שזמין, ואם נכשל הבא בתור)'));
  });
  var onebox = $('#ax-one'); if (onebox && FS.aiOnePerson) { onebox.checked = FS.aiOnePerson(); onebox.addEventListener('change', function () { FS.aiOnePerson(onebox.checked); var o2 = document.getElementById('mt-one'); if (o2) o2.checked = onebox.checked; }); }
  var obox = $('#ax-only'); if (obox && FS.aiOnlyPerson) { obox.checked = FS.aiOnlyPerson(); obox.addEventListener('change', function () { FS.aiOnlyPerson(obox.checked); var o2 = document.getElementById('mt-only'); if (o2) o2.checked = obox.checked; }); }
  var kbox = $('#ax-keep'); if (kbox && FS.keepFacesOn) { kbox.checked = FS.keepFacesOn(); kbox.addEventListener('change', function () { FS.keepFacesOn(kbox.checked); FS.toast(kbox.checked ? '🙂 הפנים המקוריות יוחזרו לכל עיצוב על אדם אמיתי' : 'הפנים יישארו כמו שה־AI צייר'); }); }
  var vbox = $('#ax-var'); try { vbox.checked = localStorage.getItem('fs-ai-variants') === '1'; } catch (e) {}
  vbox.addEventListener('change', function () { try { localStorage.setItem('fs-ai-variants', vbox.checked ? '1' : '0'); } catch (e) {} FS.toast(vbox.checked ? '🎯 כל עיצוב יגיע ב־3 גרסאות לבחירה' : 'גרסה אחת לכל עיצוב'); });
  engBar(); window.addEventListener('online', engBar);
  /* how many cloud designs this licence has left (counted on the server; the owner: no limit, nothing shown) */
  function leftBar(a) {
    var eng = $('#ax-eng'); if (!eng || !a) return;
    var el = $('#ax-left'); if (!el) { el = document.createElement('span'); el.id = 'ax-left'; el.className = 'hint'; el.style.marginInlineStart = '8px'; eng.parentNode.insertBefore(el, eng.nextSibling); }
    if (a.unlimited) { el.textContent = ''; el.hidden = true; return; }
    var per = a.per === 'month' ? 'החודש' : a.per === 'day' ? 'היום' : a.per === 'pass' ? 'בכרטיס' : 'בניסיון';
    el.hidden = false; el.textContent = '☁️ נשארו ' + a.left + ' מתוך ' + a.max + ' עיצובים בענן ' + per;
    el.style.color = a.left ? '' : '#e66';
  }
  FS.on('ai-left', leftBar);
  if (FS.aiLeft && navigator.onLine !== false) FS.aiLeft().catch(function () {});
  /* without the internet: say what still works */
  function net() {
    document.body.classList.toggle('no-net', navigator.onLine === false && !localReady());
    var el = $('#ax-net'); if (!el) return;
    var local = FS.localAI && FS.localAI.isReady && FS.localAI.isReady();
    el.innerHTML = navigator.onLine === false
      ? (local ? '📴 אין אינטרנט · מנוע ה־AI המקומי מותקן, אז גם כל העיצובים שלמטה עובדים (לאט יותר).' : '📴 אין אינטרנט · העיצובים כאן עובדים. העיצובים שלמטה צריכים אינטרנט, או את <a href="#" id="ax-la">מנוע ה־AI המקומי</a> (הורדה חד־פעמית).')
      : 'רצים על המחשב שלכם: אין המתנה לשרת ואין מכסה. העיצובים שלמטה (ויראליים, שילובים, סגנונות) עובדים דרך האינטרנט' + (local ? ', או על מנוע ה־AI המקומי כשאין רשת.' : '.');
    var a = $('#ax-la'); if (a) a.addEventListener('click', function (e) { e.preventDefault(); if (FS.localAI && FS.localAI.open) FS.localAI.open(); else FS.toast('מנוע ה־AI המקומי זמין בתוכנה למחשב'); });
  }
  window.addEventListener('online', net); window.addEventListener('offline', net); setTimeout(net, 1500); net();
  var lg = $('#ax-log'); if (lg) lg.addEventListener('click', FS.aiLogShow);

  $('#style-back').addEventListener('click', function () { var n = 0; FS.targets().forEach(function (q) { if (FS.unstyleStep(q)) n++; }); FS.emit('doc'); FS.refreshStrip && FS.refreshStrip(); FS.toast(n ? '↶ עיצוב ה־AI האחרון בוטל ב־' + n + ' תמונות' : 'אין עיצוב AI לבטל'); });
  $('#style-orig').addEventListener('click', function () { var n = 0; FS.targets().forEach(function (q) { if (FS.unstyle(q)) n++; }); FS.emit('doc'); FS.refreshStrip && FS.refreshStrip(); FS.toast(n ? '↩ המקור הוחזר ל־' + n + ' תמונות' : 'אין עריכת AI להחזיר'); });
  $('#ai-custom-go').addEventListener('click', function () { var t = $('#ai-custom').value.trim(); if (!t) return FS.toast('כותבים מה לעשות לתמונה'); FS.runAI('Edit this photo: ' + t + '.' + KEEP, 'עריכת AI'); });
  sync();
  FS.buildStyles = function () {};
  FS.AI_COMBOS = { VIRAL: VIRAL, STYLE: STYLE, WORLD: WORLD, OUTFIT: OUTFIT, MOOD: MOOD, COMBOS: COMBOS, promptOf: promptOf, nameOf: nameOf };
})();
