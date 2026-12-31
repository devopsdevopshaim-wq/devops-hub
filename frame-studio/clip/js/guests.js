// Who and what can join a picture. The video model creates each one inside the picture itself: same style, same light, touching the people.
// What was learned from real clips: the guest must be large and apart from the hair, and the people keep facing the camera, or their faces change.
const PEOPLE = 'while the people stay in front, keep facing the camera with the same faces and smile warmly, their hands and arms resting exactly where they are';
const HOW = {
  hug: (a) => `one big friendly ${a} rises up right behind them, its head in the open space above and between their heads, its whole face seen, both eyes, nose and mouth, never hidden behind a head, it stays there, lays its two front paws gently on their shoulders, looks at the camera and blinks happily`,
  head: (a) => `one big friendly ${a} walks in close behind them and stops, its head in the open space above and between their heads, its whole face seen, both eyes, nose and mouth, never hidden behind a head, it turns its head to the camera, blinks and gently nudges them`,
  side: (a) => `one friendly ${a} walks in from the side, large and fully in view, stops right beside them, leans against them and looks up at the camera`,
  climb: (a) => `one cute ${a} climbs up onto a shoulder, sits there large and clear, holds on and looks around curiously, then at the camera`,
  land: (a) => `one ${a} flies in with wide flapping wings, lands on a shoulder, folds its wings and turns its head to the camera`,
  sea: (a) => `one big friendly ${a} leaps up beside them out of a splash of sparkling water, large and fully in view, and dives back, drops of water shine in the light`,
  tame: (a) => `one big friendly ${a} comes in slowly beside them, large and fully in view, and looks at the camera, calm and playful`,
};
const make = (l) => Object.fromEntries(l.map(([he, how, en]) => [he, `${HOW[how] ? HOW[how](en) : how}, ${PEOPLE}`]));
export const GUESTS = {
  'חיות בר': make([
    ['אריה', 'a friendly lion with a golden mane rises up right behind them, its head in the open space above and between their heads, its whole face seen, both eyes, nose and mouth, never hidden behind a head, it shakes its mane softly, blinks and looks at the camera, gentle and calm, mouth closed'],
    ['טיגריס', 'hug', 'tiger with orange and black stripes'], ['נמר', 'hug', 'spotted leopard'],
    ['פיל', 'one big friendly elephant walks in close behind them and stops, its head with wide ears in the open space above and between their heads, its whole face seen, both eyes, nose and mouth, never hidden behind a head, it raises its trunk and curls it over them'],
    ['ג׳ירפה', 'one tall friendly giraffe bends its long spotted neck down from above, its head stops in the open space above and between their heads, its whole face seen, both eyes, nose and mouth, never hidden behind a head, and it blinks and nuzzles them'],
    ['זברה', 'head', 'black and white zebra'], ['היפופוטם', 'tame', 'hippopotamus that opens its huge mouth in a yawn'], ['קרנף', 'tame', 'rhinoceros'],
    ['גורילה', 'hug', 'gorilla'], ['קוף', 'climb', 'little brown monkey'], ['אורנגאוטן', 'hug', 'orange orangutan'],
    ['דוב', 'hug', 'fluffy brown bear'], ['דוב קוטב', 'hug', 'fluffy white polar bear'], ['פנדה', 'hug', 'fluffy black and white giant panda'], ['קואלה', 'climb', 'fluffy grey koala'],
    ['קנגורו', 'side', 'kangaroo with a baby in its pouch that hops'], ['שועל', 'side', 'red fox with a big bushy tail'], ['זאב', 'side', 'fluffy grey wolf'], ['אייל', 'head', 'deer with big antlers'],
    ['דביבון', 'climb', 'raccoon with a striped tail'], ['עצלן', 'climb', 'smiling sloth'], ['סנאי', 'climb', 'red squirrel with a bushy tail'], ['גמל', 'head', 'camel that chews'],
  ]),
  'חיות בית וחווה': make([
    ['כלב', 'one happy golden dog jumps up beside them with its paws on them, large and fully in view, tail wagging, and licks a cheek'],
    ['חתול', 'climb', 'fluffy orange cat that purrs'], ['ארנב', 'one fluffy white rabbit hops up into their arms, large and fully in view, and wiggles its nose and long ears'],
    ['סוס', 'head', 'brown horse with a flowing mane'], ['פרה', 'head', 'black and white cow'], ['כבשה', 'side', 'woolly white sheep'], ['עז', 'side', 'little goat that jumps'], ['למה', 'head', 'fluffy white llama'],
    ['חזרזיר', 'side', 'pink piglet'], ['אפרוחים', 'a row of fluffy yellow chicks walks in from the side along the front of the picture, chirping and flapping tiny wings'], ['ברווזים', 'a white duck and its yellow ducklings waddle in a row along the front of the picture'],
  ]),
  'ציפורים ופרפרים': make([
    ['תוכי', 'land', 'large red, yellow and blue parrot'], ['ינשוף', 'land', 'large brown owl with big yellow eyes'], ['נשר', 'land', 'majestic eagle'], ['יונים לבנות', 'a flock of white doves flies up behind them with flapping wings, and one lands on a shoulder'],
    ['טווס', 'one peacock steps in behind them and opens its huge shining blue and green tail like a fan that fills the background'], ['פלמינגו', 'side', 'tall pink flamingo'], ['פינגווינים', 'three penguins waddle in from the side, stop in front of them, large and fully in view, and flap their little wings in a dance'],
    ['פרפרים', 'many large colourful butterflies fly in and flutter all around them, and one lands on a shoulder and opens its wings'],
  ]),
  'ים ומים': make([
    ['דולפין', 'sea', 'dolphin'], ['לווייתן', 'sea', 'blue whale, far behind them'], ['כריש ידידותי', 'sea', 'smiling shark'], ['כלב ים', 'side', 'seal that claps its flippers'], ['צב ים', 'tame', 'sea turtle that swims through the air'],
    ['דגים טרופיים', 'a school of bright tropical fish swims through the air around them as if the picture were under water, light ripples move over everything'],
  ]),
  'דינוזאורים ודמיון': make([
    ['טי־רקס', 'a big cute green tyrannosaurus rex with a large head, round snout and small teeth rises up behind them, high between their heads, clearly separate from their hair, tilts its head and roars happily'],
    ['דינוזאור ארוך צוואר', 'one friendly long-necked dinosaur lowers its long neck from above behind them, its head comes between their heads and gently nudges them'], ['ממותה', 'head', 'woolly mammoth with long tusks'],
    ['דרקון', 'a friendly dragon with large wings lands behind them, its head high between their heads, and breathes a puff of golden sparks up into the air'],
    ['חד קרן', 'head', 'shining white unicorn with a golden horn and a rainbow mane'],
    ['פיות קטנות', 'three tiny glowing fairies with shining wings fly circles around them and leave trails of golden light'],
  ]),
};
export const GIMMICKS = {
  'אנשים שמצטרפים': make([
    ['שחקני כדורגל', 'two soccer players in red and blue jerseys and shorts run in and pass a round black and white soccer ball to each other with their feet'],
    ['שחקני כדורסל', 'a basketball player runs in behind them, jumps high and spins an orange basketball on one finger'],
    ['רקדנים', 'a group of dancers in glittering clothes dances in step behind them'], ['להקה', 'a band with a guitar, a drum and a trumpet plays with energy behind them'], ['ליצן ולהטוטן', 'a cheerful juggler in a colourful suit steps in beside them and juggles shining balls'],
    ['אסטרונאוט', 'an astronaut in a white space suit floats in slowly beside them, waves a hand and gives a thumbs up'], ['רובוט', 'a friendly shiny robot rolls in beside them, puts an arm around their shoulders and waves'],
    ['קוסם', 'a magician in a top hat steps in beside them, waves a wand, and white doves and golden sparks fly out of the hat'],
  ]),
  'מסיבה': make([
    ['קונפטי זהב', 'a rain of shiny golden confetti falls all around them and on their shoulders'], ['בלונים', 'dozens of colourful balloons rise from below behind them and fill the background'], ['עוגה ענקית', 'a giant birthday cake with burning candles rises in front of them, and they blow the candles out'],
    ['זיקוקים', 'big fireworks burst in the sky behind them and light their faces with changing colours'], ['כדור דיסקו', 'a shining disco ball comes down behind them and spots of coloured light sweep over everything, they dance in place'], ['צלמים ופלאשים', 'photographers behind them take pictures and camera flashes sparkle like on a red carpet'],
    ['בועות סבון', 'many big shining soap bubbles float around them, and one lands on a hand and pops'], ['כתרים', 'golden crowns come down slowly from above and settle on their heads, sparkling'],
  ]),
  'רומנטי': make([
    ['עלי ורדים', 'red rose petals fall slowly all around them in warm light and rest on their shoulders'], ['לבבות זוהרים', 'large glowing hearts of light rise all around them'], ['אלפי נרות', 'hundreds of candles light up one after another behind them, warm light flickers on their faces'], ['אבק כוכבים', 'a stream of golden magic dust swirls around them and sparkles'], ['פריחה', 'flowers grow and open all around them and frame the picture'],
  ]),
  'טבע ושמיים': make([
    ['שלג', 'soft snow falls around them and settles on their hair'], ['קשת בענן', 'a bright rainbow spreads in the sky behind them'], ['כוכבים נופלים', 'the sky behind them turns to night and shooting stars cross it'], ['זריחה בים', 'the sun rises over a glittering sea behind them and golden light touches their faces'], ['סתיו', 'golden autumn leaves whirl around them in the wind'],
  ]),
  'כלי רכב': make([
    ['כדור פורח', 'a big colourful hot air balloon rises close behind them'], ['מכונית מרוץ', 'a red racing car drives in behind them, drifts and stops, wind moves their hair'], ['עב״ם', 'a shining flying saucer comes down behind them and a beam of light sweeps over them'], ['חללית ממריאה', 'a rocket lifts off far behind them with bright fire and white smoke'], ['גלגל ענק', 'a lit ferris wheel turns behind them, its lights blinking'],
  ]),
};
export const JOIN = Object.assign({}, ...Object.values(GUESTS), ...Object.values(GIMMICKS));
/** The same directions for a picture of one person: the guest stands beside the head, since there is no gap between two. */
export const forOne = (t) => t.replaceAll('in the open space above and between their heads', 'right beside the head of the person, close and at the same height').replaceAll('high between their heads', 'high beside the head of the person').replaceAll('the people stay in front, keep facing the camera with the same faces and smile', 'the person stays in front, keeps facing the camera with the same face and smiles').replaceAll('gently on their shoulders', 'gently on the shoulders of the person');
