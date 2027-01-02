// The written guide as an A4 PDF in each language: frame-studio/media/guide/optimus-guide-<lang>.pdf
// Run from the repo root, after tools/guide-book.py, with a static server on :8765:
//   python3 -m http.server 8765 --bind 127.0.0.1 &   node frame-studio/tools/guide-pdf.cjs [he en ...]
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const LANGS = ['he', 'en', 'es', 'pt', 'fr', 'de', 'ar', 'zh', 'ru', 'it', 'tr'];
const OUT = path.join(__dirname, '..', 'media', 'guide');
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  for (const lang of process.argv.slice(2).length ? process.argv.slice(2) : LANGS) {
    const p = await b.newPage();
    await p.goto('http://127.0.0.1:8765/frame-studio/guide/' + lang + '.html', { waitUntil: 'networkidle' });
    await p.evaluate(async () => {   // lazy images: load them all before printing
      document.querySelectorAll('img[loading="lazy"]').forEach((i) => { i.loading = 'eager'; });
      await Promise.all([...document.images].map((i) => i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; })));
      await document.fonts.ready;
      // the PDF keeps an image as JPEG only if it is one: redraw each screen as a JPEG (the webp would be stored raw, ~1 MB each)
      for (const i of [...document.images]) {
        const w = Math.min(i.naturalWidth, i.closest('.ex') ? 420 : 1200), h = Math.round(i.naturalHeight * w / i.naturalWidth);
        if (!w || !h) continue;
        const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
        x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(i, 0, 0, w, h);
        const u = c.toDataURL('image/jpeg', 0.72); await new Promise((r) => { i.onload = i.onerror = r; i.src = u; });
      }
    });
    const f = path.join(OUT, 'optimus-guide-' + lang + '.pdf');
    await p.pdf({ path: f, format: 'A4', printBackground: true, preferCSSPageSize: true,
      displayHeaderFooter: true, headerTemplate: '<span></span>',
      footerTemplate: '<div style="width:100%;font-size:8px;color:#9a7431;text-align:center;font-family:sans-serif">Optimus · <span class="pageNumber"></span> / <span class="totalPages"></span></div>' });
    console.log(lang, Math.round(fs.statSync(f).size / 1024) + ' KB');
    await p.close();
  }
  await b.close();
})();
