// Launches the desktop app (Linux: under xvfb-run) and checks: the bundled site loads offline from harat://app,
// the license agreement shows on first run, the CNC worker plans a toolpath, Web Serial exists, and no external request is made.
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
let electron;
try { electron = require('playwright')._electron; } catch { electron = require(require.resolve('playwright', { paths: ['/usr/lib/node_modules', '/opt/node22/lib/node_modules'] }))._electron; }

(async () => {
  const user = fs.mkdtempSync(path.join(os.tmpdir(), 'harat-smoke-'));
  const exe = process.env.HARAT_EXE; // the packaged program, e.g. dist/linux-unpacked/Harat CAD
  const app = await electron.launch({ executablePath: exe || require('electron'), args: [...(exe ? [] : [path.join(__dirname, '..')]), '--no-sandbox', `--user-data-dir=${user}`], env: { ...process.env, ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } });
  const page = await app.firstWindow();
  const errs = [], ext = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('request', (r) => { if (!/^(harat|data|blob|about):/.test(r.url())) ext.push(r.url()); });
  await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 });
  const out = {};
  out.url = page.url();
  out.desktop = await page.evaluate(() => ({ cls: document.body.classList.contains('desktop'), v: window.haratDesktop && window.haratDesktop.version, dlHidden: getComputedStyle(document.querySelector('[data-act=download]')).display === 'none', serial: 'serial' in navigator }));
  await page.waitForSelector('#eulaDlg[open]', { timeout: 10000 });
  out.eula = true;
  await page.check('#eulaChk'); await page.click('#eulaYes');
  await page.click('[data-kind="box"]');
  await page.click('[role=tab][data-tab="cnc"]');
  await page.click('[data-act="cnc-plan"]');
  await page.waitForFunction(() => window.harat.cnc.plan, null, { timeout: 60000 });
  out.ops = await page.evaluate(() => window.harat.cnc.plan.ops.length);
  out.gcodeLines = await page.evaluate(() => window.harat.cnc.code().split('\n').length);
  // licence: without one, G-code opens the licence window instead; the computer id comes from the main process,
  // and a licence call goes out from the main process (here the server may be unreachable: then it answers 'network')
  await page.click('[data-act="cnc-code"]');
  out.gated = await page.isVisible('#licDlg');
  await page.click('#licClose');
  out.machine = await page.evaluate(async () => { const a = await window.haratDesktop.machineId(), b = await window.haratDesktop.machineId(); return /^[a-f0-9]{64}$/.test(a) && a === b; });
  out.licCall = await page.evaluate(async () => { const r = await window.haratDesktop.license({ action: 'ht-check', email: 'smoke@example.com', token: '0'.repeat(48) }); return r && r.body && (r.body.error || (r.body.ok ? 'ok' : '')); });
  out.licBad = await page.evaluate(async () => (await window.haratDesktop.license({ action: 'login', email: 'x' })).body.error);
  // the STEP reader (WebAssembly) loads from the bundle
  out.occt = await page.evaluate(async () => { const r = await fetch('vendor/occt/occt-import-js.wasm'); return r.ok && r.headers.get('content-type'); });
  await page.screenshot({ path: path.join(__dirname, 'smoke.png') });
  await app.close();
  console.log(JSON.stringify(out, null, 1));
  if (ext.length) console.log('EXTERNAL REQUESTS:\n' + ext.join('\n'));
  if (errs.length) console.log('ERRORS:\n' + errs.join('\n'));
  const ok = out.url.startsWith('harat://app/') && out.desktop.cls && out.desktop.dlHidden && out.desktop.serial && out.ops > 0 && out.gcodeLines > 50 && out.occt === 'application/wasm' && out.gated && out.machine && typeof out.licCall === 'string' && !!out.licCall && out.licBad === 'bad-input' && !ext.length && !errs.length;
  console.log(ok ? 'SMOKE OK' : 'SMOKE FAILED');
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
