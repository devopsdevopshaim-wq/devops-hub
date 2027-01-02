/* The 130 looks on the people themselves: the people studio of the big editor (figures.js) and the AI tab of the studio
   (js/ai-studio.js, js/mate.js) show the same list. A row of R: name, two colours of the card until its picture is there, what
   they wear, where they stand. In 'draw': name, colours, the style. Family looks only: dressed, no weapons, no known
   characters or brands. */
(function () {
  'use strict';
  /* the first 24, written one by one: [id, group, name, colours, words, 1 = a drawing] */
  var FIRST = [
    ['f1', 'wear', 'קוטור שנהב', ['#efe6d6', '#b89f7a'], 'Dress each person in sculptural ivory haute couture: each woman in a high-necked gown with folded silk petals and long sleeves, each man in an ivory double-breasted silk suit. Behind them, a seamless warm grey studio wall with soft window light'],
    ['f2', 'wear', 'קטיפה בחצות', ['#1f2552', '#0d0f22'], 'Dress each person in deep midnight-blue velvet evening wear: each woman in a long-sleeved velvet gown, each man in a velvet dinner jacket with satin lapels and a white shirt. Behind them, a dark library lounge with brass lamps'],
    ['f3', 'wear', 'פשתן בפרובנס', ['#b9a6d8', '#e9d6a4'], 'Dress each person in light natural linen summer clothes in cream and pale sage, with soft folds. Behind them, rows of blooming lavender and a stone farmhouse in golden late-afternoon light'],
    ['f4', 'wear', 'רחובות מילאנו', ['#c96b3c', '#5b3a2e'], 'Dress each person in sharp contemporary Italian street style: long camel wool coats, fine knit tops and tailored trousers. Behind them, an elegant stone street in Milan after rain, softly blurred'],
    ['f5', 'wear', 'סריגים וערב חורפי', ['#a8432f', '#f1dcc0'], 'Dress each person in thick hand-knitted cream and burgundy wool sweaters. Behind them, a wooden mountain cabin living room with a lit fireplace and warm lamps'],
    ['f6', 'wear', 'חליפות פסטל', ['#8fd0c5', '#f2b6c0'], 'Dress each person in a perfectly tailored pastel suit, each in a different soft colour: mint, powder pink, sky blue, butter yellow. Behind them, a smooth two-tone pastel studio wall with crisp soft shadows'],
    ['f7', 'event', 'חינה מלכותית', ['#8f1d3a', '#d9a441'], 'Dress each person for a grand henna celebration: long burgundy and gold velvet robes with dense gold embroidery and coin trims. Behind them, brass trays, candles, rose petals and draped silk in warm light'],
    ['f8', 'event', 'חופה בכרם', ['#7f9b62', '#f6efe0'], 'Dress each person in elegant light wedding-guest clothes in ivory, sage and sand. Behind them, a white wedding canopy with olive branches in a green vineyard at sunset with strings of small lights'],
    ['f9', 'event', 'גן מואר בלילה', ['#26463a', '#f0c46b'], 'Dress each person in elegant dark-green and gold evening clothes. Behind them, a lush garden party at night with hundreds of small warm lights in the trees and long set tables, softly blurred'],
    ['f10', 'event', 'רחבת הזהב', ['#d8a63c', '#4a2a12'], 'Dress each person in glittering champagne-gold evening wear with sleeves. Behind them, a dance floor full of golden confetti and warm light beams, softly blurred'],
    ['f11', 'event', 'ים לבן', ['#9ad3e2', '#ffffff'], 'Dress each person in flowing white beach-party clothes of light cotton. Behind them, a white wooden deck by a calm turquoise sea with white drapes moving in the wind and late sun'],
    ['f12', 'event', 'פריחת הדובדבן', ['#f3b7c6', '#8a5a6a'], 'Dress each person in elegant soft-pink and pearl-grey clothes. Behind them, an avenue of blooming cherry trees with petals drifting in the air and soft morning light'],
    ['f13', 'world', 'קפטן הספינה', ['#1c4f7a', '#e7d3a1'], 'Dress each person as the captain of a grand sailing ship: a navy wool coat with brass buttons and gold braid over a white shirt. Behind them, the polished wooden deck of a tall ship, white sails and a bright open sea'],
    ['f14', 'world', 'הספרייה הקסומה', ['#5a3b22', '#d6a95b'], 'Dress each person as a scholar of a magical library: a deep plum long coat with embroidered golden constellations. Behind them, towering old bookshelves, floating candles, open books and golden dust in the light'],
    ['f15', 'world', 'תחנת חלל', ['#16233f', '#7fd3f0'], 'Dress each person as a crew member of a modern space station: a fitted white and pale-grey flight suit with orange seams, the head bare. Behind them, a clean space station cabin with a large round window and the blue Earth outside'],
    ['f16', 'world', 'יער הגחליליות', ['#17382b', '#c9e265'], 'Dress each person as a traveller of an enchanted forest: a moss-green velvet cloak with a leaf-shaped silver clasp over a cream tunic. Behind them, a deep misty forest at dusk with glowing fireflies and mushrooms'],
    ['f17', 'world', 'שוק התבלינים', ['#c4521d', '#f0b429'], 'Dress each person as a travelling merchant of the spice road: layered robes in saffron, turquoise and terracotta with a woven sash. Behind them, a covered old market with cones of colourful spices, lanterns and beams of sun'],
    ['f18', 'world', 'מלכות הקרח', ['#a9d6ee', '#33557d'], 'Dress each person as royalty of a frozen kingdom: a long pale-blue velvet robe with silver embroidery and a white fur collar. Behind them, a hall of clear carved ice with soft blue light and falling snow'],
    ['f19', 'draw', 'צבעי מים', ['#f6c8b4', '#8fb7d3'], 'Turn the whole photo into a delicate hand-painted watercolor illustration on textured white paper, soft washes, fine pencil lines, clean and correct faces', 1],
    ['f20', 'draw', 'קומיקס', ['#f04e3e', '#ffd23f'], 'Turn the whole photo into a modern comic book illustration, confident ink lines, flat bright colours, subtle halftone dots, clean and correct faces, no speech bubbles', 1],
    ['f21', 'draw', 'סרט תלת־ממד', ['#ffa94d', '#4c6ef5'], 'Turn the whole photo into a frame of a polished 3D animated family film, soft studio light, detailed hair and fabric, friendly natural proportions, correct faces', 1],
    ['f22', 'draw', 'ציור שמן', ['#8a5a2b', '#e3c08a'], 'Turn the whole photo into a classical oil painting portrait on canvas, rich warm colours, visible fine brush strokes, glowing light on the faces, correct faces', 1],
    ['f23', 'draw', 'פוסטר נסיעות', ['#e4572e', '#17a398'], 'Turn the whole photo into a vintage travel poster illustration of the 1950s, simplified flat shapes, warm limited colours, grainy print texture, clean correct faces', 1],
    ['f24', 'draw', 'גזירי נייר', ['#f6d6ad', '#d1495b'], 'Turn the whole photo into layered paper-cut art, crisp coloured paper layers with soft shadows, delicate details, clean correct faces', 1]
  ], R = {
    wear: [
      ['ג׳ינס על ג׳ינס', '#4a6fa5', '#c9d6e8', 'layered modern denim: a structured jacket, a crisp white shirt and dark jeans', 'a sunlit white brick loft with large windows'],
      ['שחור לבן קלאסי', '#111', '#eee', 'timeless black and white: a black tuxedo jacket for each man, a long black dress with white collar and cuffs for each woman', 'a white studio with one large soft shadow'],
      ['משי אזמרגד', '#0f6b4f', '#bfe3c9', 'emerald-green silk: a flowing long-sleeved gown for each woman, a green silk dinner jacket for each man', 'a green marble hall with tall plants'],
      ['טרנץ׳ בגשם', '#b79b72', '#5b6b7a', 'classic beige trench coats with the belt tied, over dark knitwear', 'a rainy city boulevard in the evening with glowing shop windows, softly blurred'],
      ['בוהו חופשי', '#c98a5b', '#f2dfc2', 'bohemian clothes: embroidered linen, crochet details, layered necklaces and wide scarves', 'a dry golden field with pampas grass at sunset'],
      ['קולקציית מדבר', '#c9a27a', '#7a4b2e', 'long sand-coloured draped garments with leather belts and light scarves', 'smooth desert dunes under a clear warm sky'],
      ['אדום קרפט', '#b3122a', '#3a0a12', 'deep red couture: a long-sleeved red gown with a sculpted shoulder for each woman, a red velvet jacket for each man', 'a dark red theatre curtain with soft spotlights'],
      ['עור ורוח', '#2b2b2f', '#a5522d', 'a fine brown or black leather jacket over a plain knit, dark trousers and boots', 'an old motorcycle garage with warm lamps'],
      ['סוף שבוע לבן', '#f4f1ea', '#cdb89a', 'soft white and cream cotton loungewear and open cardigans', 'a bright airy living room with linen curtains and morning light'],
      ['מכופתר מבריק', '#2a3f6b', '#d9c08a', 'three-piece tailored suits in navy with fine gold pinstripes for everyone, each cut to the person', 'a panelled hotel lobby with a brass clock'],
      ['ורוד מודרני', '#e88aa8', '#fbe3ea', 'head-to-toe modern pink tailoring, each person in another shade from blush to raspberry', 'a rounded pink set with simple arches'],
      ['מעילי קשמיר', '#8c7a6b', '#e6ded4', 'long grey and oatmeal cashmere coats with soft scarves', 'a quiet winter park with bare trees and pale sun']
    ],
    event: [
      ['חתונה בארמון', '#e9d8b0', '#9a7b3f', 'formal wedding-guest wear in ivory and gold, long gowns with sleeves and classic tuxedos', 'a palace ballroom with crystal chandeliers and tall mirrors'],
      ['בר מצווה חגיגי', '#1f4e8c', '#d8b45a', 'elegant royal-blue and silver family clothes, fine suits and modest long dresses', 'a hall with blue drapes, silver balloons and hundreds of warm lights'],
      ['בת מצווה ורודה', '#f2a9c4', '#c98bdb', 'elegant blush and lilac family clothes, modest dresses with soft tulle and light suits', 'a wall of roses and pearl balloons'],
      ['ברית בלבן ותכלת', '#cfe6f5', '#7fb0d6', 'light blue and white festive family clothes', 'a bright room with white flowers, light-blue drapes and candles'],
      ['ערב אירוסין', '#d98c7a', '#5a2a3a', 'romantic evening clothes in dusty rose and burgundy', 'a rooftop terrace with candles, roses and a city skyline at dusk'],
      ['קוקטייל על הגג', '#34406b', '#f08a5d', 'smart cocktail clothes in deep blue and copper', 'a rooftop lounge at sunset with string lights and a skyline'],
      ['מסיבת דיסקו', '#7a3fd1', '#f2c14e', 'sparkling silver and violet party clothes with sleeves', 'a dance floor with a large mirror ball and beams of coloured light'],
      ['קרנבל ונציאני', '#6a1b3f', '#d4a93c', 'grand Venetian carnival costumes of brocade and lace with a feathered hat, the face completely uncovered', 'a Venetian canal palace lit by lanterns'],
      ['יום הולדת צבעוני', '#ff8a5b', '#4ec5c1', 'cheerful bright party clothes in orange, turquoise and yellow', 'a sea of colourful balloons and paper streamers'],
      ['שטיח אדום', '#a30f1f', '#1b1b1b', 'award-night clothes: a floor-length gown with sleeves for each woman, a black tuxedo with bow tie for each man', 'a red carpet with a plain dark backdrop and camera flashes']
    ],
    job: [
      ['שפים במסעדת יוקרה', '#f5f5f5', '#c0392b', 'a white double-breasted chef jacket and a tall chef hat', 'a gleaming professional kitchen with copper pans'],
      ['טייסים', '#1d3557', '#d9b44a', 'an airline captain uniform: a navy jacket with gold stripes, a white shirt, a tie and a captain cap', 'the front of a passenger plane at sunrise'],
      ['אסטרונאוטים', '#e8ebef', '#e4572e', 'a detailed white astronaut suit with the helmet held away and the head bare', 'the surface of the moon with the Earth above the horizon'],
      ['כבאים', '#b7410e', '#f0c808', 'a firefighter coat with yellow reflective stripes, the head bare', 'a shining red fire engine in a station'],
      ['רופאים', '#d6eef5', '#2a7f9e', 'a clean white doctor coat over light-blue scrubs with a stethoscope', 'a bright modern hospital corridor, softly blurred'],
      ['מדענים', '#dff3e4', '#4059ad', 'a white laboratory coat with safety glasses in the pocket', 'a laboratory with glowing blue and green glass flasks'],
      ['מנצחי תזמורת', '#1a1a1a', '#b08d57', 'black concert tailcoats and long black concert dresses', 'the stage of a grand opera house with golden balconies'],
      ['שדרני חדשות', '#17406d', '#d7263d', 'a sharp television presenter suit', 'a modern news studio with a glass desk and blue screens without text'],
      ['כוכבי רוק', '#2d2d34', '#e01e5a', 'rock stage clothes: a studded jacket, a scarf and dark jeans', 'a concert stage with smoke and beams of light and a cheering blurred crowd'],
      ['נהגי מרוצים', '#d00000', '#f5f5f5', 'a red and white racing driver suit without any text or logos', 'a racing pit lane with a sleek racing car'],
      ['חוקרי ג׳ונגל', '#6b705c', '#cb997e', 'an explorer outfit: a khaki shirt with rolled sleeves, a scarf and a wide-brimmed hat tipped back', 'a jungle with ancient mossy ruins and rays of light'],
      ['אופים', '#f3d9b1', '#a47148', 'a linen baker shirt and a brown apron dusted with flour', 'a rustic bakery with baskets of fresh bread and a glowing oven'],
      ['ציירים בסטודיו', '#e9c46a', '#264653', 'a loose artist shirt with paint stains and a beret', 'a bright painter studio with large colourful canvases'],
      ['כדורגלנים', '#2a9d8f', '#f1faee', 'a plain teal football kit without any text or logos', 'a floodlit stadium with green grass'],
      ['כדורסלנים', '#f77f00', '#003049', 'a plain orange basketball warm-up suit without any text or logos', 'an indoor basketball arena with bright lights'],
      ['קפטנים ביאכטה', '#ffffff', '#1b6ca8', 'white and navy yachting clothes with a captain cap', 'the deck of a white yacht on a blue bay'],
      ['גננים', '#588157', '#dad7cd', 'green gardening clothes, a straw hat and an apron with pockets', 'a glass greenhouse full of flowers'],
      ['קוסמים על הבמה', '#3c096c', '#ffd60a', 'a stage magician costume: a black tailcoat with a purple satin lining and a top hat', 'a theatre stage with floating playing cards and golden sparks']
    ],
    world: [
      ['גיבורי האור', '#f9c74f', '#f3722c', 'an original superhero suit in gold and white with a flowing cape and a plain sun emblem, the face uncovered', 'the sky above a shining city at sunrise'],
      ['גיבורי הלילה', '#14213d', '#5fa8d3', 'an original superhero suit in midnight blue and silver with a dark cape, the face uncovered', 'the rooftop of a night city under a full moon'],
      ['שריון עתידי', '#c1121f', '#e0b04b', 'original high-tech armour in red and gold with glowing lines, the helmet open and the whole face uncovered', 'a workshop with holograms and machines'],
      ['אלופי הזירה', '#d62828', '#003049', 'an original martial-arts tournament outfit with a wide belt', 'a lit arena with a cheering blurred crowd'],
      ['לילות ניאון', '#ff2e93', '#00c2ff', 'futuristic street clothes with glowing pink and blue seams', 'a rainy neon city street at night without readable signs'],
      ['אבירי הממלכה', '#7d8597', '#9d0208', 'polished silver knight armour with a red cloak, the head bare', 'the courtyard of a stone castle with banners'],
      ['מלכי היער', '#386641', '#d4a373', 'royal elven robes of green silk with silver leaf embroidery and a thin silver crown', 'a forest palace among giant trees with soft light'],
      ['ממלכת התת־ים', '#0077b6', '#90e0ef', 'flowing royal clothes of pearl and turquoise scales with long sleeves and a coral crown', 'an underwater palace with rays of light and glowing fish'],
      ['ארץ הענן', '#e0c3fc', '#8ec5fc', 'light robes of white and lilac with golden clasps', 'a palace on pink clouds at sunrise'],
      ['רכבת הקיטור', '#7f5539', '#ddb892', 'steampunk clothes: a brown leather waistcoat, brass goggles on the forehead and a long coat', 'a brass steam locomotive hall with gears'],
      ['לוכדי הדרקונים', '#6a040f', '#ffba08', 'a dragon rider outfit of dark leather and a fur collar, with nothing in the hands', 'a mountain cliff with a large friendly dragon flying behind'],
      ['משחק קופסה חי', '#ef476f', '#06d6a0', 'bright playful costumes like pieces of a board game, each in one strong colour', 'a giant colourful board-game world without text'],
      ['עולם הממתקים', '#ff99c8', '#a9def9', 'pastel clothes with candy-striped details and big buttons', 'a land of giant lollipops, cotton-candy trees and chocolate hills'],
      ['בלון פורח', '#f4a261', '#219ebc', 'early aviator clothes: a sheepskin jacket, a white scarf and goggles on the forehead', 'the basket of a hot-air balloon high above green valleys with many balloons']
    ],
    era: [
      ['שנות העשרים', '#1b1b1b', '#d4af37', 'glamorous 1920s evening clothes: a beaded dress with sleeves for each woman, a tuxedo for each man', 'a golden Art Deco jazz hall'],
      ['שנות החמישים', '#e63946', '#a8dadc', 'cheerful 1950s clothes: a polka-dot dress for each woman, a light short jacket and bow tie for each man', 'an American diner with chrome and red seats without text'],
      ['שנות השבעים', '#bc6c25', '#ffb703', '1970s clothes: flared trousers, patterned shirts and suede vests', 'a living room with orange and brown wallpaper and a record player'],
      ['שנות השמונים', '#ff006e', '#3a86ff', 'bold 1980s clothes: bright windbreakers, big shoulders and big hair accessories', 'a retro arcade with purple light and no readable text'],
      ['שנות התשעים', '#80b918', '#7209b7', '1990s street clothes: a loose flannel shirt, a bucket hat and wide jeans', 'a sunny basketball court with colourful graffiti shapes'],
      ['מצרים העתיקה', '#c9a227', '#1d7874', 'royal ancient Egyptian clothes: white pleated linen covering the shoulders, a wide gold and turquoise collar and a golden headband', 'a temple with painted columns at sunset'],
      ['רומא העתיקה', '#f8f9fa', '#9b2226', 'ancient Roman white togas and long stolas with a crimson border and a laurel wreath', 'a marble forum under a blue sky'],
      ['ימי הביניים', '#5f0f40', '#fb8b24', 'noble medieval clothes: a long velvet robe with wide sleeves and a jewelled belt', 'a castle hall with tapestries and candles'],
      ['הרנסנס', '#6f1d1b', '#bb9457', 'Italian Renaissance clothes of dark velvet and brocade with a white collar', 'a loggia with a view of Tuscan hills'],
      ['חצר ורסאי', '#f1c0e8', '#cfa94a', 'eighteenth-century French court clothes: silk gowns with long lace sleeves, embroidered coats and white cravats', 'a hall of mirrors with golden decorations'],
      ['נשף ויקטוריאני', '#343a40', '#b56576', 'Victorian evening clothes: a high-necked gown with a bustle for each woman, a frock coat and cravat for each man', 'a gas-lit ballroom with heavy drapes'],
      ['המערב הישן', '#a47148', '#583101', 'old West clothes: a leather vest, a neckerchief, a long skirt or jeans, and a wide hat tipped back, with nothing in the hands', 'a wooden frontier street at golden hour'],
      ['עידן הרוק', '#212529', '#adb5bd', '1960s mod clothes: slim dark suits and geometric short coats over long dresses', 'a white studio with large black circles'],
      ['שנת 2100', '#caf0f8', '#5e60ce', 'elegant clothes of the year 2100: smooth white and iridescent fabrics with clean lines', 'a green futuristic city with glass towers and hanging gardens']
    ],
    trip: [
      ['קיוטו', '#d8572a', '#f7b267', 'formal Japanese kimonos with fine seasonal patterns and a wide sash', 'a path of red wooden gates and maple trees'],
      ['הודו חגיגית', '#e85d04', '#9d0191', 'festive Indian clothes: a richly embroidered lehenga with a long blouse for each woman, a sherwani for each man', 'a palace courtyard with marigold garlands and lamps'],
      ['מרקש', '#bc3908', '#0a9396', 'Moroccan caftans and djellabas with fine embroidery', 'a riad courtyard with blue tiles, a fountain and lanterns'],
      ['פריז', '#adb5bd', '#e5989b', 'chic Parisian clothes: a striped top, a long coat, a silk scarf and a beret', 'a Paris street with a café and the Eiffel Tower in soft focus'],
      ['סנטוריני', '#ffffff', '#0077b6', 'airy white and blue Mediterranean clothes', 'white houses with blue domes above the sea'],
      ['ונציה', '#7b9e87', '#e9c46a', 'elegant Italian summer clothes of linen and silk', 'a gondola canal with old palaces at sunset'],
      ['ניו יורק', '#495057', '#ffd000', 'smart city clothes: a long dark coat, a turtleneck and leather gloves', 'a Manhattan avenue with yellow taxis in soft focus and no readable text'],
      ['האלפים', '#e9f5ff', '#d62828', 'stylish alpine clothes: a red and white knitted sweater, a warm jacket and a wool hat', 'snowy mountains with a wooden chalet'],
      ['הוואי', '#06d6a0', '#ef476f', 'bright floral shirts and long floral dresses with flower garlands', 'a tropical beach with palms and turquoise water'],
      ['ספארי באפריקה', '#c8963e', '#606c38', 'light safari clothes in sand and olive with a wide hat tipped back', 'the savanna at golden hour with giraffes and acacia trees far behind'],
      ['אנדלוסיה', '#c1121f', '#fdf0d5', 'flamenco clothes: a long red ruffled dress with sleeves for each woman, a short black embroidered jacket for each man', 'a white courtyard with red geraniums'],
      ['ירושלים', '#d6ccc2', '#7f5539', 'festive modest clothes in white and sand', 'the golden stone alleys of old Jerusalem in warm evening light'],
      ['הזוהר הצפוני', '#2dc653', '#240046', 'warm Nordic clothes: patterned wool sweaters, fur-lined coats and hats', 'a snowy lake under green northern lights'],
      ['מקסיקו', '#ff5400', '#390099', 'festive Mexican clothes with bright flower embroidery, a long skirt or a charro suit', 'a colourful old square with paper flags']
    ],
    feast: [
      ['פורים שמח', '#9b5de5', '#fee440', 'cheerful royal Purim costumes with velvet cloaks and golden crowns', 'a party hall with confetti, masks on the wall and streamers'],
      ['לילות חנוכה', '#1d4e89', '#f7b538', 'festive navy and gold family clothes', 'a window with a glowing Hanukkah menorah and warm lights'],
      ['ראש השנה', '#c1121f', '#f2cc8f', 'festive white clothes with pomegranate-red details', 'a holiday table with pomegranates, apples and honey in warm light'],
      ['סוכות', '#6a994e', '#f2e8cf', 'festive light clothes in green and cream', 'a decorated sukkah with palm leaves, fruit and paper chains'],
      ['פסח באביב', '#a7c957', '#ffffff', 'fresh spring clothes in white and light green', 'a blooming almond orchard'],
      ['שבועות בשדה', '#f4e285', '#8cb369', 'white festive clothes with flower wreaths on the head', 'a golden wheat field with baskets of fruit'],
      ['ל״ג בעומר', '#e36414', '#0f4c5c', 'casual warm evening clothes with light scarves', 'a big bonfire at a safe distance under a starry sky'],
      ['קיץ בים', '#00b4d8', '#ffd166', 'light summer clothes: loose shirts, long summer dresses and straw hats', 'a sunny beach with colourful umbrellas'],
      ['סתיו זהוב', '#bc6c25', '#dda15e', 'warm autumn clothes: rust and mustard knitwear with plaid scarves', 'a park full of golden falling leaves'],
      ['חורף מושלג', '#dee2ff', '#577399', 'elegant white and pale-blue winter coats with fur collars and knitted hats', 'a snowy forest with soft falling snow'],
      ['אביב פורח', '#ffafcc', '#bde0fe', 'pastel spring clothes with small flowers', 'a meadow of wild flowers in the morning'],
      ['ערב שנה חדשה', '#10002b', '#ffd700', 'sparkling black and gold evening clothes with sleeves', 'fireworks above a city at midnight with golden confetti']
    ],
    draw: [
      ['עיפרון', '#e5e5e5', '#333333', 'a fine graphite pencil portrait drawing on white paper with careful shading'],
      ['פחם', '#bdbdbd', '#1c1c1c', 'an expressive charcoal drawing on textured paper'],
      ['פסטל רך', '#ffc6d3', '#bfe1d8', 'a soft chalk pastel drawing with gentle blended colours'],
      ['דיו וקו', '#ffffff', '#0b3954', 'an elegant ink line drawing with a few flat colour washes'],
      ['פופ ארט', '#ff006e', '#ffbe0b', 'a bold pop-art print with flat strong colours, thick outlines and dots'],
      ['אנימה', '#7bdff2', '#f7aef8', 'a high-quality hand-drawn anime film illustration with soft light and a detailed background'],
      ['ספר ילדים', '#ffd6a5', '#9bf6ff', 'a warm children\'s picture-book illustration with gouache textures'],
      ['פסיפס', '#1d7874', '#ee964b', 'a fine mosaic of small coloured glass tiles'],
      ['ויטראז׳', '#5a189a', '#ffb703', 'a glowing stained-glass window with dark lead lines and jewel colours'],
      ['חימר', '#e07a5f', '#81b29a', 'a stop-motion clay animation frame with hand-shaped figures and soft studio light'],
      ['גיאומטרי', '#00b4d8', '#fb5607', 'a modern low-poly illustration of clean coloured facets'],
      ['כחול לבן פורצלן', '#ffffff', '#1d4ed8', 'a blue-and-white porcelain painting with fine floral borders']
    ]
  }, n = 24, ICON = '🤍 🌙 🌾 🛵 🧶 🍦 🪔 🍇 ✨ 🎊 🥂 🌸 ⛵ 📚 🛰️ 🌲 🧺 ❄️ 🖌️ 💬 🎬 🖼️ 🗺️ ✂️ 👖 🎞️ 💚 🌧️ 🪶 🏜️ 💃 🧥 ☁️ 🎩 💗 🧣 🏰 🕍 🎀 👶 💍 🍸 🪩 🎭 🎈 🌟 👨‍🍳 ✈️ 👨‍🚀 🚒 🩺 🔬 🎼 📺 🎸 🏎️ 🧭 🥖 🎨 ⚽ 🏀 🛥️ 🌷 🪄 ☀️ 🦸 🦾 🥋 🌃 🛡️ 🧝 🧜 ⛅ 🚂 🐉 🎲 🍭 🎈 🎷 🍔 🕺 📼 🧢 🏺 🏛️ 👑 📜 🪞 🎻 🤠 🎙️ 🚀 ⛩️ 🪷 🫖 🗼 🏝️ 🛶 🗽 🏔️ 🌺 🦒 🌹 🕊️ 🌌 🌵 🎉 🕎 🍎 🌿 🌱 🌻 🔥 🏖️ 🍂 ⛄ 🌼 🎆 ✏️ ⬛ 🩰 🖋️ 💥 🌠 🧸 🔷 🪟 🧱 🔺 🏺'.split(' '), out = FIRST.map(function (l) { return { id: l[0], cat: l[1], name: l[2], c: l[3], w: l[4], d: l[5] }; });
  Object.keys(R).forEach(function (c) { R[c].forEach(function (r) { n++; out.push({ id: 'f' + n, cat: c, name: r[0], c: [r[1], r[2]], d: c === 'draw' ? 1 : undefined, w: c === 'draw' ? 'Turn the whole photo into ' + r[3] + ', clean and correct faces' : 'Dress each person in ' + r[3] + '. Behind them, ' + r[4] }); }); });
  out.forEach(function (l) { l.i = ICON[+l.id.slice(1) - 1]; });   /* the sign on the card in the studio's AI tab */
  /* looks with a picture on their card (people/looks/<id>.webp, AI-made people); the others show their two colours.
     A new picture is added here, and is then kept offline too (sw.js lists the same files) */
  var PICS = ['f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f13', 'f14', 'f15', 'f16', 'f17', 'f18', 'f7', 'f48', 'f65', 'f79', 'f95', 'f107', 'f8', 'f9', 'f10', 'f11', 'f12', 'f19', 'f20', 'f21', 'f22', 'f24', 'f25', 'f26', 'f27', 'f28', 'f29', 'f30', 'f31', 'f32', 'f33', 'f34', 'f35', 'f36', 'f37', 'f38', 'f39', 'f40', 'f41', 'f42', 'f43', 'f44', 'f45', 'f46', 'f47', 'f49', 'f50', 'f51', 'f52', 'f53', 'f54', 'f55', 'f56', 'f57', 'f58', 'f59', 'f60', 'f61', 'f62', 'f63', 'f64', 'f66', 'f68', 'f69', 'f70', 'f71', 'f72', 'f73', 'f74', 'f75', 'f76', 'f77', 'f78', 'f80', 'f81', 'f82', 'f83', 'f84', 'f85', 'f86', 'f87', 'f88', 'f89', 'f90', 'f91', 'f92', 'f93', 'f94', 'f96', 'f97', 'f98', 'f99', 'f100', 'f101', 'f102', 'f103', 'f104', 'f105', 'f106', 'f108', 'f109', 'f110', 'f111', 'f112', 'f113', 'f114', 'f115', 'f116', 'f117', 'f118', 'f119', 'f120', 'f121', 'f122', 'f123', 'f124', 'f125', 'f126', 'f127', 'f129', 'f130'];
  window.FIGURE_LOOKS = { pics: PICS, list: out, cats: [['wear', 'אופנה'], ['event', 'אירוע'], ['job', 'מקצועות'], ['world', 'עולמות'], ['era', 'תקופות'], ['trip', 'מסביב לעולם'], ['feast', 'חגים ועונות'], ['draw', 'איור']] };
})();
