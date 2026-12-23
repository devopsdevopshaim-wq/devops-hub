// The flyer (optimus.html) in the program's languages: one A4 page per language at 300 dpi, as a JPG (for WhatsApp,
// Facebook, email) and a PDF made of that JPG for print (a few MB; Chromium's own PDF of the page is 30 MB),
// into frame-studio/media/flyer/optimus-flyer-<lang>.jpg / .pdf.
// Run from the repo root with a static server on :8765:  node videos/promo-src/flyer/render-all.cjs [he en ...] [--out dir] [--quick]
// The fonts for Arabic, Chinese, Cyrillic and accented Latin come from npm @fontsource (installed here on the first run).
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs'); const { execSync } = require('child_process');
const args = process.argv.slice(2); const quick = args.includes('--quick');
const oi = args.indexOf('--out'); const OUT = oi >= 0 ? args[oi + 1] : path.join(__dirname, '..', '..', '..', 'frame-studio', 'media', 'flyer');
const LANGS = args.filter((a, i) => !a.startsWith('--') && (oi < 0 || i !== oi + 1));
const FONTS = path.join(__dirname, 'fonts');
if (!fs.existsSync(path.join(FONTS, 'noto-sans-sc'))) {
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'flyer-fonts-'));
  execSync('npm init -y >/dev/null && npm i -s @fontsource/playfair-display @fontsource/noto-sans @fontsource/noto-sans-arabic @fontsource/noto-kufi-arabic @fontsource/noto-sans-sc', { cwd: tmp, stdio: 'inherit' });
  fs.cpSync(path.join(tmp, 'node_modules', '@fontsource'), FONTS, { recursive: true });
}
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  for (const lang of LANGS.length ? LANGS : ['he', 'en', 'es', 'pt', 'fr', 'de', 'ar', 'zh', 'ru', 'it', 'tr']) {
    const p = await b.newPage({ viewport: { width: 794, height: 1123 }, deviceScaleFactor: quick ? 1.5 : 2480 / 794 });
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://127.0.0.1:8765/videos/promo-src/flyer/optimus.html?lang=' + lang, { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready); const fit = await p.evaluate(() => window.FLYER_FIT); await p.waitForTimeout(600);
    const over = await p.evaluate(() => { const pg = document.querySelector('.page').getBoundingClientRect(); const bad = [];
      document.querySelectorAll('.card b, .card .t span, .chips span, .more span, h1, .sec h2, .ltxt p, .foot b, .foot small').forEach((e) => { if (e.scrollWidth > e.clientWidth + 1) bad.push(e.textContent.slice(0, 40)); });
      const more = document.querySelector('.langs').getBoundingClientRect(); const foot = document.querySelector('.foot').getBoundingClientRect();
      if (more.bottom > foot.top - 2) bad.push('the languages strip runs into the foot by ' + Math.round(more.bottom - foot.top) + 'px');
      return bad; });
    const png = path.join(OUT, 'optimus-flyer-' + lang + (quick ? '-quick' : '') + '.png');
    await (await p.$('.page')).screenshot({ path: png });
    if (!quick) {
      const base = path.join(OUT, 'optimus-flyer-' + lang);
      execSync('python3 -c "import sys; from PIL import Image; im = Image.open(sys.argv[1]).convert(\'RGB\'); im.save(sys.argv[2] + \'.jpg\', quality=90, dpi=(300, 300)); im.save(sys.argv[2] + \'.pdf\', resolution=300, quality=90)" ' + JSON.stringify(png) + ' ' + JSON.stringify(base));
      fs.unlinkSync(png);
    }
    console.log(lang, 'fit', fit.fit.toFixed(2), fit.fitH.toFixed(2), errs.length ? 'ERRORS ' + errs.join(' | ') : 'ok', over.length ? 'TOO LONG: ' + over.join(' | ') : '');
    await p.close();
  }
  await b.close();
})();
