// An event's batch, end to end on the live server: the studio's own FS.runAI (6 at once, the people check, the second round)
// on every event photo of media/real with one AI style. Prints how many came out, why the others did not, how long it took,
// and saves a sheet of the results (a red edge = left as shot) to out/.
const { chromium } = require('playwright');
const fs = require('fs');
const SITE = 'https://devopsdevopshaim-wq.github.io', WORKER = 'https://spider-auth.devopsdevopshaim.workers.dev';
const STYLE = process.env.STYLE || 'big-head';
const PHOTOS = fs.readdirSync('frame-studio/media/real').filter((f) => /\.(webp|jpe?g|png)$/.test(f)).sort();
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1300, height: 900 } });
  const logs = []; p.on('console', (m) => { const t = m.text(); if (/^AI|AI guard|AI:|failed|again after/i.test(t)) logs.push(t.slice(0, 220)); });
  p.on('pageerror', (e) => logs.push('PAGE ERROR ' + e.message));
  let calls = 0, drops = 0;
  await p.route(/hasadna-hubs/, async (r) => {
    calls++;
    try {
      const res = await r.fetch({ url: WORKER + '/hasadna-hubs', headers: { ...r.request().headers(), origin: SITE }, timeout: 150000 });
      await r.fulfill({ response: res, headers: { ...res.headers(), 'access-control-allow-origin': '*' } });
    } catch (e) { drops++; try { await r.abort('connectionreset'); } catch (x) { /* page gone */ } }
  });
  if (process.env.FULL === '1') await p.addInitScript(() => { window.__keepFull = true; });
  if (process.env.PHOTOS) PHOTOS.splice(0, PHOTOS.length, ...process.env.PHOTOS.split(','));
  if (process.env.SHARP === '0') await p.addInitScript(() => { try { const k = 'frame-studio-prefs', v = JSON.parse(localStorage.getItem(k) || '{}'); v.aiSharp = false; localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} });
  await p.goto('http://localhost:8099/frame-studio/studio.html'); await p.waitForTimeout(4000);
  const r = await p.evaluate(async ({ PHOTOS, STYLE }) => {
    const st = (FS.AI_WOW || []).concat(FS.AI_STYLES || []).find((x) => x[0] === STYLE); if (!st) return { err: 'no style ' + STYLE };
    const list = [];
    for (const f of PHOTOS) {
      const bl = await (await fetch('/frame-studio/media/real/' + f)).blob();
      list.push(await FS.addPhotoFile(new File([bl], f, { type: bl.type })));
    }
    FS.toast = function (t) { window.__toast = t; };
    const t0 = Date.now();
    await FS.runAI(st[3] + (FS.AI_KEEP || ''), st[1], list);
    const out = list.map((ph) => ({ name: ph.name, ok: !!ph.origSrc && !ph.aiBad, bad: ph.aiBad || '' }));
    const sheet = await (async () => {
      const W = 6, cw = 220, ch = 290, c = FS.canvas(W * cw, Math.ceil(list.length / W) * ch), x = c.getContext('2d'); x.fillStyle = '#222'; x.fillRect(0, 0, c.width, c.height);
      for (let i = 0; i < list.length; i++) {
        const im = await FS.loadImg(list[i].src), s = Math.min((cw - 10) / im.naturalWidth, (ch - 10) / im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s;
        const X = (i % W) * cw + (cw - w) / 2, Y = Math.floor(i / W) * ch + (ch - h) / 2;
        x.drawImage(im, X, Y, w, h); if (!out[i].ok) { x.strokeStyle = '#f33'; x.lineWidth = 6; x.strokeRect(X, Y, w, h); }
      }
      return c.toDataURL('image/jpeg', 0.85);
    })();
    const full = {};
    if (window.__keepFull) for (const ph of list) { if (!ph.origSrc || ph.aiBad) continue; const im = await FS.loadImg(ph.src), c = FS.canvas(im.naturalWidth, im.naturalHeight); c.getContext('2d').drawImage(im, 0, 0); full[ph.name] = c.toDataURL('image/jpeg', 0.9); }
    return { ms: Date.now() - t0, out, toast: window.__toast || '', sheet, full };
  }, { PHOTOS, STYLE });
  if (r.err) { console.log(r.err); process.exit(1); }
  fs.mkdirSync('out', { recursive: true }); fs.writeFileSync('out/batch-' + STYLE + '.jpg', Buffer.from(r.sheet.split(',')[1], 'base64'));
  Object.entries(r.full || {}).forEach(([n, d]) => fs.writeFileSync('out/full-' + n.replace(/\.\w+$/, '') + '.jpg', Buffer.from(d.split(',')[1], 'base64')));
  const ok = r.out.filter((x) => x.ok).length;
  console.log('STYLE ' + STYLE + ': ' + ok + ' of ' + r.out.length + ' came out, ' + Math.round(r.ms / 1000) + 's, server calls ' + calls + ', dropped ' + drops);
  r.out.filter((x) => !x.ok).forEach((x) => console.log('  NOT: ' + x.name + ' | ' + (x.bad || 'not changed')));
  console.log('TOAST: ' + r.toast);
  const tm = logs.filter((l) => /AI timing/.test(l)).map((l) => { const m = /server ([\d.]+)s, (\S+), try (\d)/.exec(l); return m ? { s: Number(m[1]), model: m[2], tr: m[3] } : null; }).filter(Boolean);
  const by = {}; tm.forEach((x) => { const k = x.model + ' (try ' + x.tr + ')'; (by[k] = by[k] || []).push(x.s); });
  Object.entries(by).forEach(([k, v]) => console.log('  TIMING ' + k + ': ' + v.length + ' calls, avg ' + (v.reduce((a, b) => a + b, 0) / v.length).toFixed(1) + 's, max ' + Math.max(...v).toFixed(1) + 's'));
  console.log('  SHARP ' + (process.env.SHARP === '0' ? 'off' : 'on'));
  const counts = {}; logs.forEach((l) => { if (/AI timing/.test(l)) return; const k = l.replace(/photo \S+|on \S+\.webp|\(score \d+\)|\d+ faces → \d+|\d+ of \d+|\d+ added/g, '#').slice(0, 120); counts[k] = (counts[k] || 0) + 1; });
  Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 25).forEach(([k, n]) => console.log('  LOG x' + n + ': ' + k));
  await b.close();
})();
