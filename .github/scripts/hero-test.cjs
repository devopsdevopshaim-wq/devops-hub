// The studio's own heroes (FS.AI_PREMIUM from js/ai-studio.js) on the sample photos, through the live server: one picture request
// per hero and never a second one (a hard cap, the owner's AI quota). Saves photo | the AI's answer | the finished design to out/.
// STYLE=heroes (all twenty-seven) or heroes:3,7 (some, by number); PHOTO=name.webp puts them all on one photo.
const { chromium } = require('playwright');
const fs = require('fs');
const SITE = 'https://devopsdevopshaim-wq.github.io', WORKER = 'https://spider-auth.devopsdevopshaim.workers.dev';
const MAP = ['brit-1', 'barmitzvah-3', 'company-3', 'holiday-2', 'wedding-3', 'birthday-2', 'henna-3', 'barmitzvah-1', 'wedding-2', 'company-1', 'brit-2', 'engagement-1', 'company-2', 'barmitzvah-2', 'birthday-3', 'wedding-1', 'brit-1', 'barmitzvah-3', 'company-3', 'holiday-2', 'wedding-3', 'birthday-2', 'henna-3', 'barmitzvah-1', 'wedding-2', 'company-1', 'brit-2'];
const only = (process.env.STYLE || '').split(':')[1], pick = only ? only.split(',').map(Number) : MAP.map((x, i) => i);
(async () => {
  const b = await chromium.launch(); fs.mkdirSync('out', { recursive: true });
  let asked = 0; const cap = Math.min(27, pick.length);
  for (const i of pick) {
    const p = await b.newPage({ viewport: { width: 1300, height: 900 } }), logs = []; let first = true, raw = '';
    p.on('console', (m) => { if (/^AI|people|faces|keep/i.test(m.text()) && !/Failed to load/.test(m.text())) logs.push(m.text().slice(0, 160)); }); p.on('pageerror', (e) => logs.push('ERR ' + e));
    await p.route(/hasadna-hubs/, async (r) => {
      let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) { /* not json */ }
      const picture = !!d.image || /restyle|image|photo/i.test(String(d.action));
      if (picture && (!first || asked >= cap)) { logs.push('second request stopped: ' + d.action); return r.abort(); }
      if (picture) { first = false; asked++; }
      try {
        const res = await r.fetch({ url: WORKER + '/hasadna-hubs', headers: { ...r.request().headers(), origin: SITE }, timeout: 120000 });
        if (picture) { try { const j = JSON.parse(await res.text()); if (j.image) raw = 'data:' + (j.mime || 'image/png') + ';base64,' + j.image; else logs.push('no picture: ' + String(j.error || res.status()).slice(0, 120)); } catch (e) { logs.push('answer ' + res.status()); } }
        await r.fulfill({ response: res, headers: { ...res.headers(), 'access-control-allow-origin': '*' } });
      } catch (e) { logs.push('dropped: ' + String(e.message).split('\n')[0]); try { await r.abort(); } catch (x) { /* gone */ } }
    });
    await p.addInitScript(() => { try { localStorage.setItem('fs-ai-suits', '1'); localStorage.setItem('fs-ai-refs', '1'); } catch (e) { /* none */ } });
    await p.goto('' + (process.env.BASE || 'http://localhost:8099') + '/frame-studio/studio.html?skip'); await p.waitForFunction(() => window.FS && FS.restyle && FS.keepFaces && FS.AI_PREMIUM); await p.waitForTimeout(1500);
    const f = '/frame-studio/media/real/' + (process.env.PHOTO || MAP[i] + '.webp');
    const r = await p.evaluate(async ({ i, f }) => {
      const h = FS.AI_PREMIUM.slice(-27)[i], im = await FS.loadImg(f), ph = { id: 't', name: 't', src: f, doc: FS.newDoc(im, 'magnet'), undo: [], redo: [], cache: {} }; FS.aiBatch(true);
      const n = async (x) => FS.mainFaces(await FS.detectFaces(x)).length, before = await n(im), t = performance.now();
      try { await FS.restyle(ph, h[2]); const s = (performance.now() - t) / 1000, o = await FS.loadImg(ph.src), c = FS.canvas(o.naturalWidth, o.naturalHeight); c.getContext('2d').drawImage(o, 0, 0); return { name: h[0], before, after: await n(o), s, img: c.toDataURL('image/jpeg', 0.92) }; }
      catch (e) { return { name: h[0], before, s: (performance.now() - t) / 1000, err: String(e && e.message || e) }; }
    }, { i, f });
    console.log(`#${i} ${r.name} | ${f.split('/').pop()} | faces ${r.before} -> ${r.after} | ${r.s.toFixed(1)}s | ${r.err || 'ok'} | ${logs.join(' ; ')}`);
    const save = (n, u) => u && fs.writeFileSync(`out/${i}-${n}.` + (/png/.test(u.slice(0, 20)) ? 'png' : 'jpg'), Buffer.from(u.split(',')[1], 'base64')); save('ai', raw); save('done', r.img);
    await p.close();
  }
  console.log('picture requests: ' + asked); await b.close();
})();
