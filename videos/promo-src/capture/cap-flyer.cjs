// The program in several languages, for the flyer's "in your language" strip: the studio's home screen and the guests'
// phone app, per language (videos/promo-src/flyer/cap/<lang>-home.png, <lang>-guest.png).
// Run from the repo root with a static server on :8765:   node videos/promo-src/capture/cap-flyer.cjs es ar zh ru
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const URL = 'http://127.0.0.1:8765/frame-studio/';
const OUT = path.join(__dirname, '..', 'flyer', 'cap');
const EVENT = { he: 'החתונה של נועה ודניאל', en: "Noa & Daniel's wedding", es: 'La boda de Noa y Daniel', pt: 'O casamento de Noa e Daniel', fr: 'Le mariage de Noa et Daniel', de: 'Die Hochzeit von Noa und Daniel', ar: 'زفاف نوعا ودانيال', zh: 'Noa 和 Daniel 的婚礼', ru: 'Свадьба Ноа и Даниэля', it: 'Il matrimonio di Noa e Daniel', tr: 'Noa ve Daniel\'in düğünü' };
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  for (const lang of process.argv.slice(2)) {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 1.5, locale: 'en-US' });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.route(/n8n|workers\.dev|pollinations|aihorde/, (r) => r.fulfill({ contentType: 'application/json', body: '{"ok":false}' }));
    await p.addInitScript((lang) => {
      localStorage.setItem('fs-lang', lang); localStorage.setItem('fs-eula', JSON.stringify({ v: '1.0', at: new Date().toISOString() }));
      localStorage.setItem('fs-wow-v1', '1'); localStorage.setItem('fs-guide-seen', '1'); sessionStorage.setItem('op-splash', '1');
      localStorage.setItem('frame-session', JSON.stringify({ token: 't', role: 'admin', email: 'owner@example.com' }));
      window.FSDesktop = { isDesktop: true, version: '1.0.268', notify() {}, print: { printers: () => Promise.resolve([{ name: 'MITSUBISHI CP-D90DW', label: 'MITSUBISHI CP-D90DW', default: true }]), run: () => Promise.resolve({ ok: true }), status: () => Promise.resolve({ ok: true, printers: {} }), queue: () => Promise.resolve({ ok: true, status: 'Normal', jobs: [] }) } };
    }, lang);
    await p.goto(URL + 'studio.html'); await p.waitForTimeout(5000);
    await p.evaluate(() => { if (FS.closeIntro) FS.closeIntro(); document.body.classList.remove('gated', 'intro-on'); document.querySelectorAll('#intro, #gate, #op-splash, #wow1, .eula').forEach((e) => e.remove()); if (FS.closeDialog) FS.closeDialog(); FS.home.show(); });
    await p.waitForTimeout(1500); await p.screenshot({ path: path.join(OUT, lang + '-home.png') });
    const g = await ctx.newPage(); await g.setViewportSize({ width: 400, height: 860 });
    await g.route(/^https:\/\//, (r) => { let a = ''; try { a = JSON.parse(r.request().postData() || '{}').action; } catch (e) { /* GET */ }
      const body = a === 'guest-info' ? { ok: true, open: true, title: EVENT[lang], biz: { name: 'Frame Magnets' }, products: [{ id: 'mag', name: 'Magnet', w: 7.6, h: 10.2 }] } : { ok: true, items: [] };
      r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) }); });
    await g.goto(URL + 'live.html?e=abc123&k=abcdef12&lang=' + lang); await g.waitForTimeout(4000);
    await g.screenshot({ path: path.join(OUT, lang + '-guest.png') });
    console.log(lang, 'home, guest', errs.length ? 'ERRORS ' + errs.join(' | ') : 'ok');
    await ctx.close();
  }
  await b.close();
})();
