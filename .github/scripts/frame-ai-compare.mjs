// Compares coloring-page prompts and picture engines on the sample event photos, and writes each result (with its time and model)
// to <out>/<look>-<variant>.jpg plus report.json, for a person to look at. Nothing here is secret: it calls the public hubs server
// like the studio does. (v247: coloring pages; the earlier "on the real person" looks are in git history.)
//   node .github/scripts/frame-ai-compare.mjs <out>
import fs from 'node:fs';
import path from 'node:path';
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const S = 'https://spider-auth.devopsdevopshaim.workers.dev/hasadna-hubs';
const O = { Origin: 'https://devopsdevopshaim-wq.github.io', 'Content-Type': 'text/plain' };
const img = (n) => fs.readFileSync(path.join('.github/ai-compare', n)).toString('base64');
const port = img('wedding-1024.jpg'), land = img('land-1024.jpg');
const people = (n) => n ? ' There are exactly ' + n + ' people in the photo. The result must show exactly these ' + n + ' people: do not add or remove anyone, no extra figures or faces.' : '';
// A: the studio's prompt as v246 sends it
const A = 'Turn this photo into a page from a children\'s coloring book: a clean black line drawing of these same people in the same pose, with the same faces, hair, glasses and clothes and the same number of people, so their family recognizes them, drawn in a friendly, simple cartoon line style. Bold smooth black outlines of even thickness on a pure white background, every shape closed so it can be colored in, large open areas, and a simple background of the same place with only a few big shapes. Absent: no color, no grey, no shading, no hatching, no gradients, no solid black areas, no photo parts, no text, no letters, no frame, no border. The same aspect ratio; nobody added or removed.';
const A_END = ' Professional coloring book quality: clean, confident, uniform black outlines like a printed coloring book, simplified details, plenty of white space, only black and white.';
// B: a published coloring book page
const B = 'Redraw this photo as a page from a professionally published children\'s coloring book. Thick, clean, perfectly uniform black ink outlines, like a vector illustration, with simplified cartoon shapes and big closed areas that a child can color with crayons. The same people in the same pose, cute and friendly, still clearly the same people: the same hairstyle, glasses, beard, and clothes. Replace the background with a few big, simple decorative shapes (balloons, stars, hearts, flowers, bunting). Pure white paper. Absent: no grey, no shading, no hatching, no texture, no tiny details, no filled black areas, no color, no text, no frame.';
// C: cute big-head style
const C = 'Redraw this photo as a cute children\'s coloring book page in a sweet cartoon style with slightly bigger heads and big friendly eyes, thick clean uniform black outlines, simple rounded shapes and large closed areas to color. The same people in the same pose: the same hairstyle, glasses, beard and clothes, so they recognize themselves. Around them, a few big simple party shapes (balloons, stars, hearts, confetti). Pure white background. Absent: no grey, no shading, no hatching, no small details, no filled black areas, no color, no text, no frame.';
// D: B without naming glasses or a beard (every engine drew glasses on people without them), and the studio's people line
const D = 'Redraw this photo as a page from a professionally published children\'s coloring book. Thick, clean, perfectly uniform black ink outlines, like a vector illustration, with simplified cartoon shapes and big closed areas that a child can color with crayons. The same people in the same pose, cute and friendly, still clearly the same people: the same hairstyle, face shape and clothes. Draw on each face only what the photo shows: nothing added to a face or head that is not in the photo. Replace the background with a few big, simple decorative shapes (balloons, stars, hearts, flowers, bunting). Pure white paper. Absent: no grey, no shading, no hatching, no texture, no tiny details, no filled black areas, no color, no text, no frame.';
const LOOKS = { T: 'Redraw this photo as a still from a modern 3D animated family movie: soft cinematic light, expressive eyes, smooth stylized characters, rich colours. Keep every person of the photo with the same faces, hair and clothes.' };
// v249 timing: how long each FLUX model and picture size takes on the server, for event speed
const VARIANTS = {
  'k4-1024-port': { image: port, w: 688, h: 1024, land: false, n: 2, engine: 'flux', fluxModel: 'klein-4b' },
  'k4-1024-land': { image: land, w: 1024, h: 688, land: true, n: 3, engine: 'flux', fluxModel: 'klein-4b' },
  'k4-1536-land': { image: land, w: 1536, h: 1024, land: true, n: 3, engine: 'flux', fluxModel: 'klein-4b', hd: 1536 },
  'k9-1536-land': { image: land, w: 1536, h: 1024, land: true, n: 3, engine: 'flux', fluxModel: 'klein-9b', hd: 1536 },
  'dev-1024-land': { image: land, w: 1024, h: 688, land: true, n: 3, engine: 'flux', fluxModel: 'dev' },
  'dev-1536-land': { image: land, w: 1536, h: 1024, land: true, n: 3, engine: 'flux', fluxModel: 'dev', hd: 1536 },
};
const report = [];
for (const [look, prompt] of Object.entries(LOOKS)) {
  for (const [v, extra] of Object.entries(VARIANTS)) {
    const t0 = Date.now();
    let r = {};
    try {
      const { land: L, n, image, ...rest } = extra;
      const p = prompt + ' The output image must have the same ' + (L ? 'landscape' : 'portrait') + ' aspect ratio.' + people(n);
      const res = await fetch(S, { method: 'POST', headers: O, body: JSON.stringify({ action: 'restyle', prompt: p, image, small: image, mime: 'image/jpeg', ...rest }) });
      r = await res.json().catch(() => ({ ok: false, error: 'http-' + res.status }));
    } catch (e) { r = { ok: false, error: String(e.message || e) }; }
    const s = Math.round((Date.now() - t0) / 100) / 10;
    if (r.ok && r.image) fs.writeFileSync(path.join(out, `${look}-${v}.jpg`), Buffer.from(r.image, 'base64'));
    const row = { look, variant: v, ok: !!(r.ok && r.image), seconds: s, model: r.model || '', source: r.source || '', error: r.error || '', detail: String(r.detail || r.skipped || '').slice(0, 300) };
    report.push(row); console.log(JSON.stringify(row));
  }
}
fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2));
