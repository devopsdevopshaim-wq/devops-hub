// The screens of the English tab-by-tab video series (videos/promo-src/optimus-series/cap/*.png): the guide film's screens
// (cap-guide3.cjs) plus a deeper look inside every tab. Run from the repo root with a static server on :8765:
//   node videos/promo-src/capture/cap-series.cjs
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const URL = 'http://127.0.0.1:8765/frame-studio/';
const LOC = { he: 'he-IL', en: 'en-US', es: 'es-ES', pt: 'pt-BR', fr: 'fr-FR', de: 'de-DE', ar: 'ar', zh: 'zh-CN', ru: 'ru-RU', it: 'it-IT', tr: 'tr-TR' };
(async () => {
  const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  for (const lang of ['en']) {
    const OUT = path.join(__dirname, '..', 'optimus-series', 'cap'); fs.mkdirSync(OUT, { recursive: true });
    const errs = [];
    const ctx = await b.newContext({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 2400 / 1440, locale: LOC[lang] || 'en-US', permissions: ['camera'] });
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.route(/n8n|workers\.dev|pollinations|aihorde/, (r) => r.fulfill({ contentType: 'application/json', body: '{"ok":false}' }));
    const now = Date.now();
    await p.addInitScript(([now, lang]) => {
      localStorage.setItem('fs-lang', lang); localStorage.setItem('fs-eula', JSON.stringify({ v: '1.0', at: new Date().toISOString() }));
      localStorage.setItem('fs-wow-v1', '1'); localStorage.setItem('fs-guide-seen', '1'); sessionStorage.setItem('op-splash', '1');
      localStorage.setItem('frame-session', JSON.stringify({ token: 't', role: 'admin', email: 'owner@example.com' }));
      localStorage.setItem('frame-studio-printer', JSON.stringify({ name: 'MITSUBISHI CP-D90DW', type: 'dye', inkCap: 400, paperCap: 400, inkUsed: 120, paperUsed: 120, learned: now }));
      const jobs = []; for (let i = 0; i < 30; i++) jobs.push({ t: now - (150 - i * 4.8) * 60000, sheets: 2, items: 4, sizes: {}, ids: [], paper: '15x20', printer: 'MITSUBISHI CP-D90DW' });
      localStorage.setItem('frame-studio-printlog', JSON.stringify({ start: now - 3 * 3600e3, name: lang === 'he' ? 'החתונה של נועה ודניאל' : 'Noa & Daniel\'s wedding', jobs }));
      window.FSDesktop = { isDesktop: true, version: '1.0.267', notify() {}, print: { printers: () => Promise.resolve([{ name: 'MITSUBISHI CP-D90DW', label: 'MITSUBISHI CP-D90DW', default: true }]), run: () => Promise.resolve({ ok: true }), status: () => Promise.resolve({ ok: true, printers: {} }), queue: () => Promise.resolve({ ok: true, status: 'Normal', jobs: [] }) } };
    }, [now, lang]);
    const shot = async (n) => { await p.waitForTimeout(900); await p.screenshot({ path: path.join(OUT, n + '.png') }); console.log(lang, 'shot', n); };
    const clean = () => p.evaluate(() => { if (FS.closeIntro) FS.closeIntro(); document.body.classList.remove('gated', 'intro-on'); document.querySelectorAll('#intro').forEach((e) => e.remove()); document.querySelectorAll('#gate, #op-splash, #wow1, .eula').forEach((e) => e.remove()); if (FS.closeDialog) FS.closeDialog(); });
    const esc = () => p.keyboard.press('Escape');
    const run = async (name, fn) => { try { await fn(); } catch (e) { console.log(lang, 'skip', name, String(e.message).slice(0, 120)); } };
    await p.goto(URL + 'studio.html'); await p.waitForTimeout(5000);
    await clean();
    await run('home', async () => { await p.evaluate(() => FS.home.show()); await shot('home'); });
    await p.evaluate(async () => {
      const names = ['wedding-1', 'wedding-2', 'wedding-3', 'engagement-1', 'barmitzvah-1', 'birthday-2', 'brit-1', 'henna-3'];
      for (const n of names) { const r = await fetch('media/real/' + n + '.webp'); await FS.addPhotoFile(new File([await r.blob()], n + '.webp', { type: 'image/webp' })); }
    });
    await run('main', async () => { await p.evaluate(() => FS.home.go('magnets')); await p.waitForTimeout(4000); await clean(); await shot('quick-main'); });
    // mark four photos for the edit grid and the full editor
    await run('mark', async () => { await p.evaluate(() => { (FS.state.photos || []).slice(0, 4).forEach((x) => { x.marked = true; x.sel = true; }); }); });
    for (const v of ['edit', 'design', 'ai']) await run(v, async () => { await p.evaluate((v) => { const b = document.querySelector('#mt [data-v="' + v + '"]'); if (b) b.click(); }, v); await p.waitForTimeout(2500); await shot('quick-' + v); });
    // edit photo: the counts and every tool tab
    await run('edit-deep', async () => {
      await p.evaluate(() => document.querySelector('#mt [data-v="edit"]').click()); await p.waitForTimeout(2000);
      for (const n of ['1', '9', '4']) { await p.evaluate((n) => { const b = document.querySelector('#mt-en [data-n="' + n + '"]'); if (b) b.click(); }, n); await p.waitForTimeout(1800); await shot('edit-n' + n); }
      for (const t of ['color', 'title', 'frames', 'fx', 'clip', 'looks']) { await p.evaluate((t) => { const b = document.querySelector('#mt [data-pt="' + t + '"]'); if (b) b.click(); }, t); await p.waitForTimeout(1500); await shot('edit-pt-' + t); }
      await p.evaluate(() => { const b = document.querySelector('#mt [data-pt="color"]'); if (b) b.click(); });
    });
    // the full editor: every tool tab, a local adjustment open, text on the photo
    await run('design-deep', async () => {
      await p.evaluate(() => document.querySelector('#mt [data-v="design"]').click()); await p.waitForTimeout(2200);
      for (const t of ['gen', 'obj', 'crop', 'ai']) { await p.evaluate((t) => document.querySelector('.mt-dtools [data-dt="' + t + '"]').click(), t); await p.waitForTimeout(1500); await shot('design-dt-' + t); }
      await p.evaluate(() => { document.querySelector('.mt-dtools [data-dt="local"]').click(); }); await p.waitForTimeout(1200); await shot('design-local');
      await p.evaluate(() => document.querySelector('#la-mt [data-add="radial"]').click()); await p.waitForTimeout(1800); await shot('design-local-radial');
      await p.evaluate(() => { const c = document.querySelector('#la-mt .la-show'); c.checked = false; c.dispatchEvent(new Event('change')); }); await p.waitForTimeout(1200); await shot('design-local-radial-result');
      await p.evaluate(() => { document.querySelector('#la-mt .la-done').click(); document.querySelector('#la-mt [data-add="grad"]').click(); }); await p.waitForTimeout(1800); await shot('design-local-grad');
      await p.evaluate(() => { const c = document.querySelector('#la-mt .la-show'); c.checked = true; c.dispatchEvent(new Event('change')); document.querySelector('#la-mt .la-done').click(); document.querySelector('#la-mt [data-add="dodge"]').click(); }); await p.waitForTimeout(800);
      const r = await p.evaluate(() => { const b = document.querySelector('#mt-cv').getBoundingClientRect(); return [b.x, b.y, b.width, b.height]; });
      await p.mouse.move(r[0] + r[2] * 0.3, r[1] + r[3] * 0.35); await p.mouse.down(); await p.mouse.move(r[0] + r[2] * 0.55, r[1] + r[3] * 0.3, { steps: 16 }); await p.mouse.up(); await p.mouse.move(r[0] + r[2] * 0.62, r[1] + r[3] * 0.32);
      await p.waitForTimeout(1200); await shot('design-local-brush');
      await p.evaluate(() => { document.querySelector('#la-mt .la-done').click(); (FS.cur().doc.photo.local || []).length = 0; FS.snap(FS.cur()); document.querySelector('.mt-dtools [data-dt="obj"]').click(); const i = document.querySelector('#mt-otext'); i.value = 'Noa & Daniel'; document.querySelector('#mt-oadd').click(); });
      await p.waitForTimeout(1800); await shot('design-text');
      await p.evaluate(() => document.querySelector('.mt-dtools [data-dt="gen"]').click());
    });
    await run('ai-deep', async () => { await p.evaluate(() => document.querySelector('#mt [data-v="ai"]').click()); await p.waitForTimeout(2000); for (const y of [700, 1500]) { await p.evaluate((y) => { const s = document.querySelector('#mt .mt-view[data-view="ai"]'); if (s) s.scrollTop = y; const a = document.querySelector('#mt .mt-ai'); if (a) a.scrollTop = y; }, y); await p.waitForTimeout(1200); await shot('ai-scroll' + y); } });
    await run('frame-maker', async () => { await p.evaluate(() => FS.frameMaker.open()); await p.waitForTimeout(3000); await shot('frame-maker'); await esc(); await clean(); });
    await run('print', async () => { await p.evaluate(() => { const b = document.querySelector('#mt [data-v="main"]'); if (b) b.click(); FS.mate.print(); }); await p.waitForTimeout(2800); await shot('quick-print'); await esc(); await clean(); });
    await run('send', async () => { const ok = await p.evaluate(() => { const b = document.getElementById('send-btn'); if (b) b.click(); return !!b; }); await p.waitForTimeout(1800); if (ok) await shot('send'); await esc(); await clean(); });
    await run('hub', async () => { await p.evaluate(() => FS.mate.show('hub')); await p.waitForTimeout(2500); await shot('quick-hub'); for (const y of [700]) { await p.evaluate((y) => { document.querySelectorAll('#mt *').forEach((e) => { if (e.offsetParent && e.scrollHeight > e.clientHeight + 40 && getComputedStyle(e).overflowY !== 'visible') e.scrollTop = y; }); }, y); await p.waitForTimeout(1000); await shot('quick-hub-' + y); } });
    await run('booth', async () => { await p.evaluate(() => { FS.mate.close(); FS.booth.open(); }); await p.waitForTimeout(2500); await p.evaluate(() => document.getElementById('bo-last').click()); await p.waitForTimeout(3500); await shot('booth'); await p.evaluate(() => FS.booth.close()); });
    await run('strips', async () => { await p.evaluate(() => FS.strips.open()); await p.waitForTimeout(3000); await shot('strips'); await esc(); await clean(); });
    await run('qr', async () => { await p.evaluate(() => FS.home.go('qr')); await p.waitForTimeout(2500); await shot('qr'); await esc(); await clean(); });
    await run('coloring', async () => { await p.evaluate(() => FS.coloringBook((FS.state.photos || []).slice(0, 4))); await p.waitForTimeout(2500); await shot('coloring'); await esc(); await clean(); });
    await run('settings', async () => { await p.evaluate(() => FS.home.go('settings')); await p.waitForTimeout(2500); await shot('settings');
      for (const y of [600, 1300, 2100]) { await p.evaluate((y) => { document.querySelectorAll('dialog[open] *, .hm-set, #hm-settings, [role=dialog]').forEach((e) => { if (e.scrollHeight > e.clientHeight + 40) e.scrollTop = y; }); }, y); await p.waitForTimeout(1000); await shot('settings-' + y); }
      await esc(); await clean(); });
    await run('studio', async () => { await p.evaluate(() => { if (FS.mate.isOn()) FS.mate.close(); if (FS.home.hide) FS.home.hide(); }); await p.waitForTimeout(1500); await clean(); });
    for (const t of ['photos', 'adjust', 'filters', 'frames', 'styles', 'ai', 'live', 'collage', 'curate', 'customers', 'output']) await run('tab-' + t, async () => {
      await p.evaluate((t) => FS.openTab(t), t); await p.waitForTimeout(2200);
      if (t === 'frames') await p.evaluate(() => { const f = document.querySelectorAll('.frame-grid button, .frames button, [data-frame]')[2]; if (f) f.click(); });
      if (t === 'filters') await p.evaluate(() => { const f = document.querySelectorAll('[data-filter], .filter-grid button')[3]; if (f) f.click(); });
      await shot('tab-' + t);
      if (['adjust', 'ai', 'output', 'live', 'styles'].includes(t)) for (const y of [700, 1500]) { await p.evaluate((y) => { const s = document.querySelector('[data-pane="' + document.querySelector('.tools [aria-selected=true]')?.dataset.tab + '"]') || document.querySelector('.panel'); document.querySelectorAll('.panel, aside, [data-pane]').forEach((e) => { if (!e.hidden && e.scrollHeight > e.clientHeight + 40) e.scrollTop = y; }); }, y); await p.waitForTimeout(900); await shot('tab-' + t + '-' + y); }
    });
    // the guests' phone app and the hall screen
    // the guests' phone app, with a sample event (the server's answer is played here)
    await run('guest', async () => {
      const g = await ctx.newPage(); await g.setViewportSize({ width: 400, height: 860 });
      const he = lang === 'he';
      await g.route(/^https:\/\//, (r) => { let a = ''; try { a = JSON.parse(r.request().postData() || '{}').action; } catch (e) { /* GET */ }
        const body = a === 'guest-info' ? { ok: true, open: true, title: he ? 'החתונה של נועה ודניאל' : "Noa & Daniel's wedding", biz: { name: he ? 'פריים מגנטים' : 'Frame Magnets' }, products: [{ id: 'mag', name: he ? 'מגנט' : 'Magnet', w: 7.6, h: 10.2 }, { id: 'ph', name: he ? 'תמונה 10×15' : 'Photo 10×15', w: 10, h: 15 }, { id: 'col', name: he ? 'דף צביעה' : 'Coloring page', w: 15, h: 20 }] } : { ok: true, items: [] };
        r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) }); });
      await g.goto(URL + 'live.html?e=abc123&k=abcdef12'); await g.waitForTimeout(4000); await g.screenshot({ path: path.join(OUT, 'guest.png') }); await g.close(); console.log(lang, 'shot guest');
    });
    // the hall screen: the pairing code, then the hosts' slideshow with photos dropped on it
    await run('tv', async () => {
      const g = await ctx.newPage(); await g.goto(URL + 'tv.html'); await g.waitForTimeout(3500); await g.screenshot({ path: path.join(OUT, 'tv.png') });
      await g.goto(URL + 'wall.html?host=1'); await g.waitForTimeout(3000);
      await g.evaluate(async () => { const dt = new DataTransfer(); for (const n of ['wedding-1', 'wedding-2', 'wedding-3', 'engagement-1']) { const r = await fetch('media/real/' + n + '.webp'); dt.items.add(new File([await r.blob()], n + '.webp', { type: 'image/webp' })); } document.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true })); });
      await g.waitForTimeout(7000); await g.mouse.move(5, 5); await g.waitForTimeout(4500); await g.screenshot({ path: path.join(OUT, 'hostwall.png') }); await g.close(); console.log(lang, 'shot tv, hostwall');
    });
    console.log(lang, 'errors:', errs.slice(0, 6));
    await ctx.close();
  }
  await b.close();
})();
