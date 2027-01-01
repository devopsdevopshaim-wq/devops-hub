// Frame Studio desktop shell.
// The window loads https://devopsdevopshaim-wq.github.io/devops-hub/frame-studio/studio.html, and an https
// protocol handler serves everything under /devops-hub/ on that host: from the live site first (so every update of the
// site reaches the program by itself, without a new installer), and from the bundled copy in ./app/devops-hub when there
// is no internet or the site does not answer. Either way the pages keep the real site's origin (the server checks Origin
// on sign-in and business routes). Every other https request (fonts, the API server, CDNs) goes to the network unchanged.
'use strict';

const { app, BrowserWindow, Menu, protocol, net, session, shell, ipcMain, dialog, safeStorage, Notification } = require('electron');
const L = require('./dialogs-i18n');   // v279: the program's own dialogs in the studio's language
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const { execFile, spawn } = require('node:child_process');

const HOST = 'devopsdevopshaim-wq.github.io';
const ORIGIN = 'https://' + HOST;
const PREFIX = '/devops-hub/';
const APP_URL = ORIGIN + PREFIX + 'frame-studio/';
const START_URL = APP_URL + 'studio.html';
const API_HOST = 'spider-auth.devopsdevopshaim.workers.dev';
const BUNDLE = path.join(__dirname, 'app', 'devops-hub');
const MACHINE_SALT = 'frame-studio-machine-v1';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.webp': 'image/webp', '.avif': 'image/avif', '.ico': 'image/x-icon',
  '.wasm': 'application/wasm', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf',
  '.pdf': 'application/pdf', '.zip': 'application/zip',
};

// The built-in AI (face finding, cut-outs, the quality check) draws through WebGL. On a computer whose graphics driver
// Chromium does not accept, WebGL is simply missing and every one of those tools fails; this lets it fall back to
// software WebGL (slower, but it works). With an accepted driver nothing changes.
app.commandLine.appendSwitch('enable-unsafe-swiftshader');

// ---------- single instance ----------
let quitting = false;
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  // Opening the program again while it runs brings the window back; if the old run has no window left
  // (it was closing), open a new one there instead of leaving the person with nothing.
  app.on('second-instance', () => {
    if (quitting) { app.relaunch(); app.exit(0); return; }
    const w = BrowserWindow.getAllWindows().find((x) => !x.isDestroyed());
    if (w) { if (w.isMinimized()) w.restore(); w.show(); w.focus(); }
    else if (app.isReady()) createWindow();
  });
}

// ---------- serving the bundled site ----------
function bundledFile(pathname) {
  // pathname is under PREFIX; map it into BUNDLE without allowing ../ escapes.
  let rel;
  try { rel = decodeURIComponent(pathname.slice(PREFIX.length)); } catch { return null; }
  if (rel === '' || rel.endsWith('/')) rel += 'index.html';
  const file = path.normalize(path.join(BUNDLE, rel));
  if (file !== BUNDLE && !file.startsWith(BUNDLE + path.sep)) return null;
  return file;
}

function passThrough(request) {
  return net.fetch(request, { bypassCustomProtocolHandlers: true });
}

// The live site first: a fresh copy of the page and its files, with the same isolation headers the bundled copy gets. The
// AI models and libraries (big, never changing) stay bundled. A failed or slow answer (6 s) falls back to the bundled copy,
// and the network is then left alone for a minute, so working offline does not wait on every file.
const LIVE_SKIP = /\/frame-studio\/(models|vendor|media|library)\//;   // the AI kept bundled; videos and the library go straight to the network (range requests)
let liveDownUntil = 0;
async function liveFile(request, url) {
  if (LIVE_SKIP.test(url.pathname) || Date.now() < liveDownUntil) return null;
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 6000);
  try {
    const page = /\.(html|json)$|\/$/.test(url.pathname);
    const res = await net.fetch(request.url, { method: request.method, headers: request.headers, signal: ctl.signal, bypassCustomProtocolHandlers: true, cache: page ? 'no-cache' : 'default' });
    if (res.status !== 200) return null;   // a file only in the bundle (404), or a server error: the bundled copy
    const h = new Headers(res.headers);
    h.delete('content-encoding'); h.delete('content-length');   // the body is already decoded
    h.set('Cache-Control', 'no-cache');
    if (/\/studio\.html$|\.m?js$/.test(url.pathname)) { h.set('Cross-Origin-Opener-Policy', 'same-origin'); h.set('Cross-Origin-Embedder-Policy', 'credentialless'); }
    return new Response(request.method === 'HEAD' ? null : res.body, { status: 200, headers: h });
  } catch {
    liveDownUntil = Date.now() + 60000;
    return null;
  } finally { clearTimeout(timer); }
}

// ---------- what is installed (parts.js): the heavy files of each kind of work, only the ones the owner ticked ----------
let parts = null;
function getParts() {
  if (parts) return parts;
  let manifest = {}; try { manifest = JSON.parse(fs.readFileSync(path.join(__dirname, 'app', 'parts.json'), 'utf8')); } catch { /* started without a bundle */ }
  parts = require('./parts').createParts({
    root: path.join(app.getPath('userData'), 'parts'), ini: path.join(app.getPath('userData'), 'parts.ini'),
    installerIni: app.isPackaged ? path.join(path.dirname(process.execPath), 'parts.ini') : '', manifest,
    fetch: (url, init) => net.fetch(url, Object.assign({}, init, { bypassCustomProtocolHandlers: true })), log: (m) => console.log(m),
  });
  parts.onChange((s) => { for (const w of BrowserWindow.getAllWindows()) { try { if (!w.isDestroyed()) w.webContents.send('parts:change', s); } catch { /* closing */ } } });
  return parts;
}
function registerParts() {
  ipcMain.handle('parts:status', (event) => { fromApp(event); return getParts().status(); });
  ipcMain.handle('parts:set', (event, on) => { fromApp(event); return getParts().set(on && typeof on === 'object' ? on : {}); });
  ipcMain.handle('parts:retry', (event) => { fromApp(event); getParts().sync(); return getParts().status(); });
  // 6 s after the start, and again every 5 minutes while something is missing (the hall had no internet)
  setTimeout(() => getParts().sync(), 6000);
  setInterval(() => { if (getParts().missing()) getParts().sync(); }, 5 * 60000).unref();
}

async function handleHttps(request) {
  const url = new URL(request.url);

  if (url.hostname === HOST && url.pathname.startsWith(PREFIX)) {
    // The service worker is disabled in the desktop app: the program itself keeps the offline copy (the bundle).
    // register() then rejects, and the pages already catch that.
    if (/\/sw\.js$/.test(url.pathname)) return new Response('', { status: 404, headers: { 'Content-Type': 'text/plain' } });

    if (request.method === 'GET' || request.method === 'HEAD') {
      let rel = ''; try { rel = decodeURIComponent(url.pathname.slice(PREFIX.length)); } catch { /* not a file of ours */ }
      const own = rel && getParts().file(rel);      // a part that was downloaded and checked: from the disk, with no internet
      const live = own ? null : await liveFile(request, url);
      if (live) return live;
      const file = own || bundledFile(url.pathname);
      if (file) {
        try {
          const st = await fs.promises.stat(file);
          if (st.isDirectory()) {
            // Same as GitHub Pages: /dir -> /dir/
            return new Response(null, { status: 301, headers: { Location: url.origin + url.pathname + '/' + url.search } });
          }
          const body = request.method === 'HEAD' ? null : await fs.promises.readFile(file);
          return new Response(body, {
            status: 200,
            headers: {
              'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
              'Content-Length': String(st.size),
              'Cache-Control': 'no-cache',
              // the studio is cross-origin isolated, so the built-in AI (onnxruntime) can use every core of the processor;
              // "credentialless" still lets pictures, fonts and the APIs from other sites load (without cookies)
              // (the scripts carry it too: onnxruntime's worker threads are module workers, blocked without it)
              ...(/\/studio\.html$|\.m?js$/.test(url.pathname) ? { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'credentialless' } : {}),
            },
          });
        } catch {
          // Not in the bundle (e.g. the marketing videos, or another site of the hub): use the network.
        }
      }
    }
    return passThrough(request);
  }

  // Calls from the studio to its API server. Requests that reach this handler carry no Origin header
  // (checked with Electron 44), but the server only accepts the site's Origin on sign-in and business routes,
  // so add the one a browser would send from the site.
  if (url.hostname === API_HOST && !request.headers.get('origin')) {
    const headers = new Headers(request.headers);
    headers.set('Origin', ORIGIN);
    const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
    return net.fetch(request.url, {
      method: request.method,
      headers,
      body: hasBody ? request.body : undefined,
      duplex: hasBody ? 'half' : undefined,
      bypassCustomProtocolHandlers: true,
    });
  }

  return passThrough(request);
}

// ---------- machine id (hashed, never the raw value) ----------
function run(cmd, args) {
  return new Promise((resolve) => {
    execFile(cmd, args, { windowsHide: true, timeout: 5000 }, (err, stdout) => resolve(err ? '' : String(stdout || '')));
  });
}

async function rawMachineId() {
  if (process.platform === 'win32') {
    const reg = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'reg.exe');
    const out = await run(fs.existsSync(reg) ? reg : 'reg', ['query', 'HKLM\\SOFTWARE\\Microsoft\\Cryptography', '/v', 'MachineGuid', '/reg:64']);
    const m = /MachineGuid\s+REG_SZ\s+([0-9a-fA-F-]{16,})/.exec(out);
    if (m) return m[1];
  } else if (process.platform === 'darwin') {
    const out = await run('/usr/sbin/ioreg', ['-rd1', '-c', 'IOPlatformExpertDevice']);
    const m = /"IOPlatformUUID"\s*=\s*"([^"]+)"/.exec(out);
    if (m) return m[1];
  } else {
    for (const f of ['/etc/machine-id', '/var/lib/dbus/machine-id']) {
      try { const v = fs.readFileSync(f, 'utf8').trim(); if (v) return v; } catch { /* try next */ }
    }
  }
  // Fallback: a random id kept in the user's profile.
  const store = path.join(app.getPath('userData'), 'machine.json');
  try {
    const j = JSON.parse(fs.readFileSync(store, 'utf8'));
    if (j && typeof j.id === 'string' && j.id) return j.id;
  } catch { /* create below */ }
  const id = crypto.randomUUID();
  try { fs.mkdirSync(path.dirname(store), { recursive: true }); fs.writeFileSync(store, JSON.stringify({ id })); } catch { /* still return it */ }
  return id;
}

let machineIdPromise = null;
function machineId() {
  if (!machineIdPromise) {
    machineIdPromise = rawMachineId().then((raw) =>
      crypto.createHash('sha256').update(MACHINE_SALT + ':' + String(raw).trim().toLowerCase()).digest('hex'));
  }
  return machineIdPromise;
}

// ---------- local AI engine (stable-diffusion.cpp + FLUX.2 klein 4B on this computer) ----------
// The engine logic lives in local-ai.js (plain Node, testable without Electron); here it is only wired to IPC.
let localAI = null;
function getLocalAI() {
  if (!localAI) {
    const { createEngine } = require('./local-ai');
    localAI = createEngine({
      root: path.join(app.getPath('userData'), 'local-ai'),
      // net.fetch uses the system proxy settings; skip our own https handler (it only serves the bundled site)
      fetch: (url, init) => net.fetch(url, Object.assign({}, init, { bypassCustomProtocolHandlers: true })),
      log: (m) => console.log(m),
    });
    gpuInfo().then((g) => localAI.setGpuHint(g.best)).catch(() => {});
  }
  return localAI;
}

function runOut(cmd, args, ms) {
  // like run(), but keeps stdout when the command exits non-zero (reg.exe /s does on access-denied subkeys)
  return new Promise((resolve) => {
    execFile(cmd, args, { windowsHide: true, timeout: ms || 8000, maxBuffer: 4 << 20 }, (_err, stdout) => resolve(String(stdout || '')));
  });
}

let gpuInfoPromise = null;
function gpuInfo() {
  if (gpuInfoPromise) return gpuInfoPromise;
  gpuInfoPromise = (async () => {
    const la = require('./local-ai');
    const list = [];
    try {
      const info = await app.getGPUInfo('complete');
      for (const d of (info && info.gpuDevice) || []) {
        const name = d.deviceString || d.driverDescription || '';
        if (name && !/microsoft basic|swiftshader/i.test(name)) list.push({ name, vramMB: 0, active: !!d.active, vendorId: d.vendorId });
      }
      const gl = info && info.auxAttributes && info.auxAttributes.glRenderer;
      if (!list.length && gl) list.push({ name: String(gl).replace(/^ANGLE \(|\)$/g, ''), vramMB: 0 });
    } catch { /* no GPU info */ }
    if (process.platform === 'win32') {
      const reg = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'reg.exe');
      const out = await runOut(fs.existsSync(reg) ? reg : 'reg', ['query', 'HKLM\\SYSTEM\\ControlSet001\\Control\\Class\\{4d36e968-e325-11ce-bfc1-08002be10318}', '/s']);
      for (const g of la.parseRegGpus(out)) {
        if (/microsoft basic|remote display|virtual/i.test(g.name)) continue;
        const same = list.find((x) => x.name && (x.name === g.name || g.name.includes(x.name) || x.name.includes(g.name)));
        if (same) same.vramMB = Math.max(same.vramMB, g.vramMB); else list.push({ name: g.name, vramMB: g.vramMB });
      }
    }
    if (process.platform !== 'darwin') {
      const smi = process.platform === 'win32'
        ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'nvidia-smi.exe')
        : '/usr/bin/nvidia-smi';
      if (fs.existsSync(smi)) {
        for (const g of la.parseNvidiaSmi(await runOut(smi, ['--query-gpu=name,memory.total', '--format=csv,noheader,nounits']))) {
          const same = list.find((x) => x.name === g.name || x.name.includes(g.name) || g.name.includes(x.name));
          if (same) same.vramMB = g.vramMB; else list.push(g);
        }
      }
    }
    const best = list.slice().sort((a, b) => b.vramMB - a.vramMB)[0] || null;
    const ramMB = Math.round(require('node:os').totalmem() / 1048576);
    return { gpus: list, best, ramMB, speed: la.speedFor(best, 'vulkan') };
  })();
  return gpuInfoPromise;
}

// Only the studio's own pages may use these, and only with plain values; paths and arguments are built in local-ai.js.
function fromApp(event) {
  const frameUrl = event.senderFrame ? event.senderFrame.url : '';
  if (!isAppUrl(frameUrl)) throw new Error('not allowed');
}
function jobId(v) { return typeof v === 'string' && /^[a-z0-9]{6,40}$/i.test(v) ? v : ''; }
function sendTo(event, channel, id, data) {
  try { if (!event.sender.isDestroyed()) event.sender.send(channel, { id, data }); } catch { /* window closed */ }
}

function registerLocalAI() {
  ipcMain.handle('local-ai:status', (event) => { fromApp(event); return getLocalAI().status(); });
  // the local AI's model files into the file cache, 30 s after start (and again after an install), so pictures start sooner
  setTimeout(() => { try { getLocalAI().warm().catch(() => {}); } catch { /* no engine */ } }, 30 * 1000);
  ipcMain.handle('local-ai:gpu', async (event) => { fromApp(event); const g = await gpuInfo(); return { gpus: g.gpus.slice(0, 6), best: g.best, ramMB: g.ramMB, speed: g.speed }; });
  ipcMain.handle('local-ai:install', (event, o) => {
    fromApp(event);
    const id = jobId(o && o.id);
    const variant = o && (o.variant === 'cpu' || o.variant === 'vulkan' || o.variant === 'cuda') ? o.variant : undefined;
    return getLocalAI().install((p) => sendTo(event, 'local-ai:install-progress', id, p), { variant });
  });
  // ⚡ the fast model (DreamShaper XL Lightning): its own install and removal; FLUX stays as it is
  ipcMain.handle('local-ai:install-fast', (event, o) => {
    fromApp(event);
    const id = jobId(o && o.id);
    return getLocalAI().installFast((p) => sendTo(event, 'local-ai:install-progress', id, p));
  });
  ipcMain.handle('local-ai:remove-fast', (event) => { fromApp(event); return getLocalAI().removeFast(); });
  ipcMain.handle('local-ai:cancel-install', (event) => { fromApp(event); return getLocalAI().cancelInstall(); });
  ipcMain.handle('local-ai:remove', (event) => { fromApp(event); return getLocalAI().remove(); });
  ipcMain.handle('local-ai:run', (event, o) => {
    fromApp(event);
    const id = jobId(o && o.id);
    const input = o && typeof o === 'object' ? { mode: o.mode, prompt: o.prompt, imageB64: o.imageB64, w: o.w, h: o.h, seed: o.seed, fast: o.fast === true } : null;
    return getLocalAI().run(input, (p) => sendTo(event, 'local-ai:run-progress', id, p));
  });
  ipcMain.handle('local-ai:cancel', (event) => { fromApp(event); return getLocalAI().cancel(); });
  ipcMain.handle('local-ai:release', (event) => { fromApp(event); return getLocalAI().release(); });
}

// ---------- living photos with the person's own Wan2GP (the event film) ----------
// wan.js does the work. The Python program comes from the installer's own copy, never from the live site or the page.
let wan = null;
function getWan() {
  return wan || (wan = require('./wan').createWan({ root: path.join(app.getPath('userData'), 'wan'), home: app.getPath('home'),
    script: () => fs.promises.readFile(path.join(BUNDLE, 'frame-studio', 'clip', 'tools', 'animate_wan2gp.py')), log: (m) => console.log(m) }));
}
function registerWan() {
  ipcMain.handle('wan:status', (event) => { fromApp(event); return getWan().status(); });
  ipcMain.handle('wan:choose', async (event) => {
    fromApp(event);
    const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(event.sender), { title: 'Wan2GP', properties: ['openDirectory'] });
    return r.canceled || !r.filePaths[0] ? { ok: false, error: 'cancelled' } : getWan().choose(r.filePaths[0]);
  });
  ipcMain.handle('wan:run', async (event, o) => {
    fromApp(event);
    if (localAI) { try { await localAI.release(); } catch { /* nothing was loaded */ } }   // both need the graphics card's memory
    return getWan().run(o && { size: o.size, jobs: o.jobs }, (p) => sendTo(event, 'wan:progress', jobId(o && o.id), p));
  });
  ipcMain.handle('wan:cancel', (event) => { fromApp(event); return getWan().cancel(); });
}

// ---------- navigation guards ----------
function isAppUrl(u) { return typeof u === 'string' && u.startsWith(APP_URL); }

function openOutside(u) {
  try {
    const p = new URL(u).protocol;
    if (p === 'https:' || p === 'http:' || p === 'mailto:' || p === 'tel:') shell.openExternal(u);
  } catch { /* ignore malformed */ }
}

// what the page must know before its first line runs: which kinds of work the installer was asked for
function partsArg() { const s = getParts().status(); return encodeURIComponent(JSON.stringify(s.choice ? { stamp: s.stamp, on: s.choice } : {})); }

function windowOptions() {
  return {
    width: 1400,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    title: L.t('appName'),
    backgroundColor: '#1d1633',
    icon: path.join(__dirname, 'build', 'icon.png'),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: !app.isPackaged,
      spellcheck: false,
      additionalArguments: ['--fs-desktop-version=' + app.getVersion(), '--fs-parts=' + partsArg()],
    },
  };
}

app.on('web-contents-created', (_e, contents) => {
  // The studio asks "leave without saving?" before closing (beforeunload). A browser shows that question itself;
  // Electron silently cancels the close, so the X did nothing. Ask here, and close when the answer is yes.
  contents.on('will-prevent-unload', (event) => {
    const w = BrowserWindow.fromWebContents(contents);
    const choice = dialog.showMessageBoxSync(w || undefined, {
      type: 'question',
      buttons: [L.t('exit'), L.t('cancel')],
      defaultId: 0,
      cancelId: 1,
      title: L.t('appName'),
      message: L.t('closeQ'),
      detail: L.t('closeDetail'),
      noLink: true,
    });
    if (choice === 0) event.preventDefault();
  });
  contents.on('will-navigate', (event, url) => {
    if (!isAppUrl(url)) { event.preventDefault(); openOutside(url); }
  });
  contents.on('will-redirect', (event, url) => {
    if (!isAppUrl(url) && contents.getType() === 'window') { event.preventDefault(); openOutside(url); }
  });
  contents.setWindowOpenHandler(({ url }) => {
    if (isAppUrl(url) || url === 'about:blank' || url.startsWith('blob:' + ORIGIN + '/')) {
      return { action: 'allow', overrideBrowserWindowOptions: { ...windowOptions(), show: true } };
    }
    openOutside(url);
    return { action: 'deny' };
  });
  contents.on('page-title-updated', (event) => {
    // Keep the program's own name in the title bar.
    if (contents.getType() === 'window') {
      event.preventDefault();
      const w = BrowserWindow.fromWebContents(contents);
      if (w) w.setTitle(L.t('appName'));
    }
  });
});

// ---------- startup ----------
function createWindow() {
  const win = new BrowserWindow(windowOptions());
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  // before the window closes, the studio writes its edited photos (autosave.js answers app:flush with app:flushed);
  // a page that does not answer within 25 s does not hold the close
  let flushed = false;
  win.on('close', (e) => {
    if (flushed || quitting) return;
    e.preventDefault();
    try { win.webContents.send('app:flush'); } catch { flushed = true; win.close(); return; }
    setTimeout(() => { flushed = true; if (!win.isDestroyed()) win.close(); }, 25000);
  });
  win.__flushed = () => { flushed = true; if (!win.isDestroyed()) win.close(); };
  win.loadURL(START_URL);
  return win;
}

app.whenReady().then(() => {
  L.setLang(app.getLocale());   // until the studio says which language it shows
  // Windows shows notifications only for a program with its app id (the installer registers the same one)
  if (process.platform === 'win32') app.setAppUserModelId('il.frame-magnets.studio');
  Menu.setApplicationMenu(null);

  protocol.handle('https', handleHttps);

  // Files the studio saves (PNG, PDF, ZIP): no save path is set, so Electron shows the normal "Save as" dialog.
  session.defaultSession.on('will-download', (_event, item) => {
    item.setSaveDialogOptions({ title: L.t('saveFile'), defaultPath: path.join(app.getPath('downloads'), item.getFilename()) });
  });

  ipcMain.handle('machine-id', (event) => {
    const frameUrl = event.senderFrame ? event.senderFrame.url : '';
    if (!isAppUrl(frameUrl)) throw new Error('not allowed');
    return machineId();
  });

  registerWan();
  registerParts();
  registerLocalAI();

  // printing straight to a chosen printer, at the sheet's exact size and without margins (the page lays the sheets out in
  // #print-root and calls print:run). With no printer named, Windows' own print window opens, as before.
  ipcMain.handle('print:printers', async (event) => {
    fromApp(event);
    const list = await event.sender.getPrintersAsync();
    return list.map((x) => ({ name: String(x.name || ''), label: String(x.displayName || x.name || ''), default: !!x.isDefault, status: Number(x.status) || 0 }));
  });
  ipcMain.handle('print:run', (event, o) => {
    fromApp(event);
    const mm = (v) => Math.max(20, Math.min(1200, Number(v) || 0));
    const opts = { silent: !!(o && o.deviceName), printBackground: true, margins: { marginType: 'none' }, copies: Math.max(1, Math.min(99, Number(o && o.copies) || 1)),
      pageSize: { width: Math.round(mm(o && o.wMm) * 1000), height: Math.round(mm(o && o.hMm) * 1000) }, dpi: { horizontal: 300, vertical: 300 } };
    if (o && o.deviceName) opts.deviceName = String(o.deviceName).slice(0, 200);
    // "לפי הדרייבר": the paper size the printer's own settings hold (photo printers such as the Mitsubishi CP-D90 refuse a size
    // that does not match the ribbon loaded, "Paper size of printer driver and Ink Ribbon type do not match")
    if (o && o.driverSize) delete opts.pageSize;
    return new Promise((ok) => { event.sender.print(opts, (success, reason) => ok({ ok: !!success, reason: success ? '' : String(reason || 'failed') })); });
  });
  // v238: one laid-out sheet as a 300 dpi JPEG, printed by Windows' own drawing (System.Drawing) with high-quality scaling, edge
  // to edge. Printing the sheet as a web page went through the browser's print engine, which on some photo printer drivers
  // scaled the photos with no smoothing (stair-step, blocky edges on the print). The file and the printer's name reach
  // PowerShell in environment variables, never inside the command.
  const SHEET_PS = [
    "$ErrorActionPreference = 'Stop'",
    'Add-Type -AssemblyName System.Drawing',
    '$script:img = [System.Drawing.Image]::FromFile($env:FS_IMG)',
    'try {',
    '  $doc = New-Object System.Drawing.Printing.PrintDocument',
    '  $doc.PrinterSettings.PrinterName = $env:FS_PRN',
    "  if (-not $doc.PrinterSettings.IsValid) { throw 'printer-not-found' }",
    "  $doc.DocumentName = 'Frame Studio'",
    '  $doc.PrinterSettings.Copies = [int16]$env:FS_COPIES',
    '  $doc.OriginAtMargins = $false',
    '  $doc.DefaultPageSettings.Margins = New-Object System.Drawing.Printing.Margins(0, 0, 0, 0)',
    '  $wmm = [double]$env:FS_W; $hmm = [double]$env:FS_H; $paper = $null',
    "  if ($env:FS_DRV -ne '1') {",
    '    $best = $null; $bestD = 1e9; $turn = $false',
    '    foreach ($ps in $doc.PrinterSettings.PaperSizes) {',
    '      $pw = $ps.Width * 0.254; $ph = $ps.Height * 0.254',
    '      $d1 = [Math]::Abs($pw - $wmm) + [Math]::Abs($ph - $hmm); $d2 = [Math]::Abs($pw - $hmm) + [Math]::Abs($ph - $wmm)',
    '      if ($d1 -lt $bestD) { $bestD = $d1; $best = $ps; $turn = $false }',
    '      if ($d2 -lt $bestD) { $bestD = $d2; $best = $ps; $turn = $true }',
    '    }',
    '    if ($best -and $bestD -lt 14) { $doc.DefaultPageSettings.PaperSize = $best; $doc.DefaultPageSettings.Landscape = $turn; $paper = $best.PaperName }',
    "    else { $doc.DefaultPageSettings.PaperSize = New-Object System.Drawing.Printing.PaperSize('Custom', [int]($wmm / 0.254), [int]($hmm / 0.254)); $paper = 'Custom' }",
    '  }',
    '  $doc.add_PrintPage({',
    '    param($s, $e)',
    '    $g = $e.Graphics',
    '    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic',
    '    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality',
    '    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality',
    '    $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality',
    '    $b = $e.PageBounds',
    '    if (($b.Width -gt $b.Height) -ne ($script:img.Width -gt $script:img.Height)) { $script:img.RotateFlip([System.Drawing.RotateFlipType]::Rotate90FlipNone) }',
    '    $hx = $e.PageSettings.HardMarginX; $hy = $e.PageSettings.HardMarginY',
    '    $g.DrawImage($script:img, (New-Object System.Drawing.RectangleF((-$hx), (-$hy), $b.Width, $b.Height)))',
    '    $e.HasMorePages = $false',
    '  })',
    '  $doc.Print(); $doc.Dispose()',
    '  ConvertTo-Json -Compress -InputObject @{ ok = $true; paper = $paper }',
    "} catch { ConvertTo-Json -Compress -InputObject @{ ok = $false; reason = [string]$_.Exception.Message } } finally { $script:img.Dispose() }",
  ].join('\n');
  ipcMain.handle('print:sheet', async (event, o) => {
    fromApp(event);
    if (process.platform !== 'win32') return { ok: false, reason: 'not-windows' };
    const n = await knownPrinter(event, o && o.deviceName); if (!n) return { ok: false, reason: 'unknown-printer' };
    const buf = o && o.jpeg ? Buffer.from(o.jpeg) : null;
    if (!buf || buf.length < 1000 || buf.length > 60 * 1048576 || buf[0] !== 0xff || buf[1] !== 0xd8) return { ok: false, reason: 'bad-image' };
    const mm = (v) => Math.max(20, Math.min(1200, Number(v) || 0));
    const file = path.join(app.getPath('temp'), 'fs-sheet-' + crypto.randomBytes(6).toString('hex') + '.jpg');
    fs.writeFileSync(file, buf);
    return new Promise((resolve) => {
      execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', SHEET_PS],
        { windowsHide: true, timeout: 120000, env: Object.assign({}, process.env, { FS_IMG: file, FS_PRN: n, FS_W: String(mm(o.wMm)), FS_H: String(mm(o.hMm)), FS_COPIES: String(Math.max(1, Math.min(99, Number(o.copies) || 1))), FS_DRV: o.driverSize ? '1' : '0' }) },
        (err, stdout) => {
          fs.unlink(file, () => {});
          let r = null; try { r = JSON.parse(String(stdout || '').trim().split('\n').pop() || 'null'); } catch { r = null; }
          resolve(r && typeof r.ok === 'boolean' ? { ok: r.ok, reason: r.ok ? '' : String(r.reason || 'failed').slice(0, 200), paper: r.paper || '' } : { ok: false, reason: err ? 'powershell-failed' : 'no-answer' });
        });
    });
  });
  // the printer's own settings window (Windows "Printing preferences": paper size, ribbon, quality), for the printer named;
  // the name must be one of the installed printers, and it goes to Windows as one argument (no shell)
  async function knownPrinter(event, name) {
    const n = String(name || '').slice(0, 200);
    const list = await event.sender.getPrintersAsync();
    return list.some((x) => x.name === n) ? n : '';
  }
  ipcMain.handle('print:settings', async (event, name) => {
    fromApp(event);
    const n = await knownPrinter(event, name); if (!n) return { ok: false, error: 'unknown-printer' };
    if (process.platform !== 'win32') return { ok: false, error: 'not-windows' };
    spawn('rundll32.exe', ['printui.dll,PrintUIEntry', '/e', '/n', n], { detached: true, stdio: 'ignore', windowsHide: false }).unref();
    return { ok: true };
  });
  // the printer's queue and state, read from Windows (PowerShell; the printer's name goes in an environment variable, never
  // into the command): the jobs with their status (Error, Blocked, Paused…) and the printer's own status
  function psJson(script, name) {
    return new Promise((resolve) => {
      execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script],
        { windowsHide: true, timeout: 12000, env: Object.assign({}, process.env, { FS_PRN: name }) },
        (err, stdout) => { if (err) return resolve(null); try { resolve(JSON.parse(String(stdout || 'null'))); } catch { resolve(null); } });
    });
  }
  ipcMain.handle('print:queue', async (event, name) => {
    fromApp(event);
    const n = await knownPrinter(event, name); if (!n || process.platform !== 'win32') return { ok: false, jobs: [], status: '' };
    const r = await psJson("$p = Get-Printer -Name $env:FS_PRN -ErrorAction SilentlyContinue; $j = @(Get-PrintJob -PrinterName $env:FS_PRN -ErrorAction SilentlyContinue | ForEach-Object { @{ id = $_.Id; status = [string]$_.JobStatus; name = [string]$_.DocumentName } }); @{ status = [string]$p.PrinterStatus; jobs = $j } | ConvertTo-Json -Depth 3 -Compress", n);
    if (!r) return { ok: false, jobs: [], status: '' };
    const jobs = Array.isArray(r.jobs) ? r.jobs : r.jobs ? [r.jobs] : [];
    return { ok: true, status: String(r.status || ''), jobs: jobs.map((j) => ({ id: Number(j.id) || 0, status: String(j.status || ''), name: String(j.name || '').slice(0, 80) })) };
  });
  // the state of up to four printers in one pass, as Windows and their drivers report it: Get-Printer's status, WMI's
  // detected error (3 low paper, 4 no paper, 5 low ink, 6 no ink, 7 door open, 8 jam, 9 offline, 10 service, 11 output full),
  // whether it is set to work offline, the driver and port, the paper names the driver offers, and the driver's own properties
  // about ribbon, media, ink, paper or counts (photo printers such as Mitsubishi and DNP publish some of these). The names
  // pass in an environment variable, one per line, never into the command.
  ipcMain.handle('print:status', async (event, names) => {
    fromApp(event);
    if (process.platform !== 'win32') return { ok: false, printers: {} };
    const list = await event.sender.getPrintersAsync(), known = new Set(list.map((x) => x.name));
    const want = (Array.isArray(names) ? names : [names]).map((n) => String(n || '').slice(0, 200)).filter((n) => known.has(n)).slice(0, 4);
    if (!want.length) return { ok: true, printers: {} };
    const script = "$out = @{}; foreach ($n in ($env:FS_PRN -split \"`n\")) { if (-not $n) { continue }; " +
      "$w = Get-CimInstance Win32_Printer -ErrorAction SilentlyContinue | Where-Object { $_.Name -eq $n } | Select-Object -First 1; " +
      "$g = Get-Printer -Name $n -ErrorAction SilentlyContinue; " +
      "$pr = @(Get-PrinterProperty -PrinterName $n -ErrorAction SilentlyContinue | Where-Object { $_.PropertyName -match 'ribbon|media|paper|ink|remain|count|life|kit' } | Select-Object -First 15 | ForEach-Object { @{ k = [string]$_.PropertyName; v = [string]$_.Value } }); " +
      "$out[$n] = @{ status = [string]$g.PrinterStatus; detected = [int]$w.DetectedErrorState; offline = [bool]$w.WorkOffline; driver = [string]$g.DriverName; port = [string]$g.PortName; papers = @($w.PrinterPaperNames | Select-Object -First 14); props = $pr } }; " +
      "$out | ConvertTo-Json -Depth 4 -Compress";
    const r = await psJson(script, want.join('\n'));
    const ERR = { 3: 'low-paper', 4: 'no-paper', 5: 'low-ink', 6: 'no-ink', 7: 'door-open', 8: 'jam', 9: 'offline', 10: 'service', 11: 'output-full' };
    const out = {};
    for (const n of want) {
      const x = (r && r[n]) || null; if (!x) continue;
      const st = String(x.status || ''), det = Number(x.detected) || 0;
      let error = ERR[det] || '';
      if (!error) error = /paperout/i.test(st) ? 'no-paper' : /notoner/i.test(st) ? 'no-ink' : /tonerlow/i.test(st) ? 'low-ink' : /dooropen/i.test(st) ? 'door-open' : /paperjam/i.test(st) ? 'jam' : /offline|notavailable/i.test(st) || x.offline ? 'offline' : /paperproblem/i.test(st) ? 'paper-problem' : /error/i.test(st) ? 'error' : '';
      const props = (Array.isArray(x.props) ? x.props : x.props ? [x.props] : []).map((p) => ({ k: String(p.k || '').slice(0, 60), v: String(p.v || '').slice(0, 80) })).filter((p) => p.k && p.v);
      out[n] = { status: st, error, state: error === 'offline' ? 'offline' : /printing|busy|processing/i.test(st) ? 'printing' : 'ready', driver: String(x.driver || '').slice(0, 80), port: String(x.port || '').slice(0, 60),
        papers: (Array.isArray(x.papers) ? x.papers : x.papers ? [x.papers] : []).map((v) => String(v).slice(0, 40)).slice(0, 14), props };
    }
    return { ok: true, printers: out };
  });
  // printer drivers: what is installed (drivers, and which printer uses which), and Windows' own tools for adding a printer or a
  // driver. Fixed commands only; a driver file the owner picks goes to Windows as one argument through an environment variable.
  ipcMain.handle('print:drivers', async (event) => {
    fromApp(event);
    if (process.platform !== 'win32') return { ok: false, error: 'not-windows', drivers: [], printers: [] };
    const r = await psJson("$d = @(Get-PrinterDriver -ErrorAction SilentlyContinue | ForEach-Object { @{ name = [string]$_.Name; maker = [string]$_.Manufacturer; ver = [string]$_.DriverVersion; env = [string]$_.PrinterEnvironment } }); " +
      "$p = @(Get-Printer -ErrorAction SilentlyContinue | ForEach-Object { @{ name = [string]$_.Name; driver = [string]$_.DriverName; port = [string]$_.PortName; status = [string]$_.PrinterStatus } }); @{ d = $d; p = $p } | ConvertTo-Json -Depth 3 -Compress", '');
    if (!r) return { ok: false, error: 'read-failed', drivers: [], printers: [] };
    const arr = (v) => Array.isArray(v) ? v : v ? [v] : [];
    // a driver version from Windows is a 64-bit number (four 16-bit parts)
    const ver = (v) => { try { const n = BigInt(String(v || '0')); return n ? [48n, 32n, 16n, 0n].map((k) => String((n >> k) & 0xFFFFn)).join('.') : ''; } catch { return String(v || '').slice(0, 30); } };
    return { ok: true,
      drivers: arr(r.d).map((x) => ({ name: String(x.name || '').slice(0, 120), maker: String(x.maker || '').slice(0, 60), ver: ver(x.ver), env: String(x.env || '').slice(0, 30) })).filter((x) => x.name).slice(0, 80),
      printers: arr(r.p).map((x) => ({ name: String(x.name || '').slice(0, 120), driver: String(x.driver || '').slice(0, 120), port: String(x.port || '').slice(0, 60), status: String(x.status || '').slice(0, 30) })).filter((x) => x.name).slice(0, 40) };
  });
  ipcMain.handle('print:tool', async (event, kind) => {
    fromApp(event);
    if (process.platform !== 'win32') return { ok: false, error: 'not-windows' };
    const run = (args) => { spawn('rundll32.exe', ['printui.dll,PrintUIEntry'].concat(args), { detached: true, stdio: 'ignore', windowsHide: false }).unref(); return { ok: true }; };
    if (kind === 'add-printer') return run(['/il']);          // Windows' "Add a printer" wizard
    if (kind === 'add-driver') return run(['/id']);           // the "Add Printer Driver" wizard (a driver from Windows Update or a disk)
    if (kind === 'drivers') return run(['/s', '/t2']);        // Print Server Properties, on the Drivers tab (installed drivers, remove)
    if (kind === 'settings') { await shell.openExternal('ms-settings:printers'); return { ok: true }; }
    // the screen's colour: Windows' Display Color Calibration, Color Management (monitor and printer profiles), display settings
    if (kind === 'calibrate' || kind === 'colormgmt') { spawn(kind === 'calibrate' ? 'dccw.exe' : 'colorcpl.exe', [], { detached: true, stdio: 'ignore', windowsHide: false }).unref(); return { ok: true }; }
    if (kind === 'display') { await shell.openExternal('ms-settings:display'); return { ok: true }; }
    if (kind === 'file') {
      // a driver the owner downloaded: an .inf is installed with pnputil (Windows asks for permission), an installer is opened
      const w = BrowserWindow.fromWebContents(event.sender);
      const pick = await dialog.showOpenDialog(w || undefined, { title: L.t('pickDriver'), properties: ['openFile'], filters: [{ name: L.t('driverFilter'), extensions: ['inf', 'exe', 'msi'] }] });
      if (pick.canceled || !pick.filePaths[0]) return { ok: false, error: 'cancelled' };
      const f = pick.filePaths[0];
      if (/\.inf$/i.test(f)) {
        spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', "Start-Process -FilePath 'pnputil.exe' -ArgumentList @('/add-driver', ('\"' + $env:FS_DRV + '\"'), '/install') -Verb RunAs"],
          { detached: true, stdio: 'ignore', windowsHide: true, env: Object.assign({}, process.env, { FS_DRV: f }) }).unref();
        return { ok: true, kind: 'inf', file: require('path').basename(f) };
      }
      const e = await shell.openPath(f);
      return e ? { ok: false, error: 'open-failed' } : { ok: true, kind: 'setup', file: require('path').basename(f) };
    }
    return { ok: false, error: 'unknown' };
  });
  // clears the printer's queue (stuck jobs after an error)
  ipcMain.handle('print:clear', async (event, name) => {
    fromApp(event);
    const n = await knownPrinter(event, name); if (!n || process.platform !== 'win32') return { ok: false };
    await psJson("Get-PrintJob -PrinterName $env:FS_PRN -ErrorAction SilentlyContinue | Remove-PrintJob -ErrorAction SilentlyContinue; 'true'", n);
    return { ok: true };
  });

  // the local AI engine's download, shown on the program's taskbar button (a number 0..1, or -1 to clear it)
  // the language the studio shows (preload.js, on load and on every switch)
  ipcMain.on('ui:lang', (event, l) => { if (isAppUrl(event.senderFrame ? event.senderFrame.url : '')) L.setLang(l); });
  ipcMain.on('app:progress', (event, f) => {
    const frameUrl = event.senderFrame ? event.senderFrame.url : '';
    if (!isAppUrl(frameUrl)) return;
    const w = BrowserWindow.fromWebContents(event.sender); if (!w || w.isDestroyed()) return;
    const v = Number(f);
    try {
      if (v === 2) w.setProgressBar(1, { mode: 'error' });
      else w.setProgressBar(Number.isFinite(v) && v >= 0 && v <= 1 ? v : -1);
    } catch { /* old Windows */ }
  });
  // a Windows notification (the local AI engine is ready); plain short text only, and the button flashes when the window is in the background
  ipcMain.on('app:notify', (event, title, body) => {
    const frameUrl = event.senderFrame ? event.senderFrame.url : '';
    if (!isAppUrl(frameUrl)) return;
    const t = String(title || '').slice(0, 80), b = String(body || '').slice(0, 240);
    try { if (Notification.isSupported()) new Notification({ title: t, body: b }).show(); } catch { /* no notifications */ }
    const w = BrowserWindow.fromWebContents(event.sender); if (w && !w.isDestroyed() && !w.isFocused()) w.flashFrame(true);
  });

  // "remove the program" from the studio's ☰ menu: start Windows' own uninstaller and close, so nothing holds its files
  ipcMain.handle('app:uninstall', async (event) => {
    const frameUrl = event.senderFrame ? event.senderFrame.url : '';
    if (!isAppUrl(frameUrl)) throw new Error('not allowed');
    if (process.platform !== 'win32' || !app.isPackaged) return { ok: false, error: 'not-installed' };
    const dir = path.dirname(process.execPath);
    const exe = fs.readdirSync(dir).find((f) => /^Uninstall .*\.exe$/i.test(f));
    if (!exe) return { ok: false, error: 'no-uninstaller' };
    const w = BrowserWindow.fromWebContents(event.sender);
    const { response } = await dialog.showMessageBox(w || undefined, {
      type: 'warning', buttons: [L.t('remove'), L.t('cancel')], defaultId: 1, cancelId: 1, noLink: true, title: L.t('appName'),
      message: L.t('removeQ'),
      detail: L.t('removeDetail'),
    });
    if (response !== 0) return { ok: false, error: 'cancelled' };
    spawn(path.join(dir, exe), [], { detached: true, stdio: 'ignore', cwd: app.getPath('temp') }).unref();
    quitting = true;
    if (localAI) { try { localAI.shutdown(); } catch { /* closing anyway */ } }
    setTimeout(() => app.exit(0), 300);
    return { ok: true };
  });

  // 📱 the booth tablet over the hall's Wi-Fi (booth-lan.js): on only while the owner has it on in the booth's settings. The
  // tablet's requests go to the studio window (js/booth-tab.js), which takes the photo, makes the design and prints.
  const pending = new Map();
  let boothLan = null;
  const getBoothLan = () => boothLan || (boothLan = require('./booth-lan').createBoothLan({
    page: async () => { const r = await net.fetch(APP_URL + 'booth-tab.html'); if (!r.ok) throw new Error('page ' + r.status); return Buffer.from(await r.arrayBuffer()); },
    ask: (op, data) => new Promise((resolve) => {
      const w = BrowserWindow.getAllWindows().find((x) => !x.isDestroyed());
      if (!w) return resolve({ ok: false, error: 'closed' });
      const id = crypto.randomBytes(8).toString('hex');
      const t = setTimeout(() => { pending.delete(id); resolve({ ok: false, error: 'timeout' }); }, 4 * 60 * 1000);
      pending.set(id, (out) => { clearTimeout(t); pending.delete(id); resolve(out); });
      try { w.webContents.send('booth-lan:req', { id, op, data }); } catch { pending.delete(id); clearTimeout(t); resolve({ ok: false, error: 'closed' }); }
    }),
    log: (m) => console.log(m),
  }));
  ipcMain.handle('booth-lan:start', (event, k) => { fromApp(event); return getBoothLan().start(typeof k === 'string' ? k : ''); });
  ipcMain.handle('booth-lan:stop', (event) => { fromApp(event); return boothLan ? boothLan.stop() : { ok: true, on: false }; });
  ipcMain.handle('booth-lan:info', (event) => { fromApp(event); return boothLan ? boothLan.info() : { ok: true, on: false }; });
  ipcMain.handle('booth-lan:res', (event, id, out) => {
    fromApp(event);
    const f = typeof id === 'string' && pending.get(id);
    if (f) f(out && typeof out === 'object' ? out : { ok: false, error: 'no-answer' });
    return true;
  });
  app.on('will-quit', () => { if (boothLan) boothLan.stop(); });

  // what the studio keeps so the first sign-in stays (the owner's email and password, a licence code): encrypted with the
  // operating system's key (DPAPI on Windows) in vault.json in the user's profile; nothing is kept when encryption is missing
  const vaultFile = () => path.join(app.getPath('userData'), 'vault.json');
  const vaultRead = () => { try { return JSON.parse(fs.readFileSync(vaultFile(), 'utf8')) || {}; } catch { return {}; } };
  const vaultKey = (k) => (typeof k === 'string' && /^[a-z]{2,12}$/.test(k) ? k : '');
  ipcMain.handle('vault:get', (event, k) => {
    fromApp(event); k = vaultKey(k); const v = k && vaultRead()[k];
    if (!v || !safeStorage.isEncryptionAvailable()) return null;
    try { return safeStorage.decryptString(Buffer.from(v, 'base64')); } catch { return null; }
  });
  ipcMain.handle('vault:set', (event, k, value) => {
    fromApp(event); k = vaultKey(k);
    if (!k || typeof value !== 'string' || value.length > 4000 || !safeStorage.isEncryptionAvailable()) return false;
    const all = vaultRead(); all[k] = safeStorage.encryptString(value).toString('base64');
    fs.mkdirSync(path.dirname(vaultFile()), { recursive: true }); fs.writeFileSync(vaultFile(), JSON.stringify(all), { mode: 0o600 });
    return true;
  });
  ipcMain.handle('vault:del', (event, k) => {
    fromApp(event); k = vaultKey(k); const all = vaultRead();
    if (k && all[k]) { delete all[k]; try { fs.writeFileSync(vaultFile(), JSON.stringify(all), { mode: 0o600 }); } catch { /* gone */ } }
    return true;
  });

  // the studio's own ✕ button: the same as the window's X (the "not saved" question above still applies)
  // an approved update: the studio asks for a version ("1.0.N"); only that version's installer from this project's GitHub releases is
  // downloaded (never a link from the page), checked to be a Windows program, started as an update (settings and the local AI stay),
  // and the program closes so the installer can replace it
  ipcMain.handle('app:update', async (event, ver) => {
    const frameUrl = event.senderFrame ? event.senderFrame.url : '';
    if (!isAppUrl(frameUrl)) throw new Error('not allowed');
    if (!/^\d{1,4}\.\d{1,4}\.\d{1,6}$/.test(String(ver || ''))) return { ok: false, error: 'bad-version' };
    if (process.platform !== 'win32' || !app.isPackaged) return { ok: false, error: 'not-installed' };
    const url = `https://github.com/devopsdevopshaim-wq/devops-hub/releases/download/desktop-v${ver}/FrameStudio-Setup-${ver}.exe`;
    const file = path.join(app.getPath('temp'), `FrameStudio-Setup-${ver}.exe`);
    const send = (p) => { try { event.sender.send('app:update-progress', p); } catch { /* window closed */ } };
    try {
      const res = await net.fetch(url, { cache: 'no-store' });
      if (!res.ok || !res.body) return { ok: false, error: 'http-' + res.status };
      const total = Number(res.headers.get('content-length')) || 0, out = fs.createWriteStream(file), reader = res.body.getReader();
      let done = 0, last = 0;
      for (;;) {
        const { done: end, value } = await reader.read(); if (end) break;
        done += value.length; if (!out.write(Buffer.from(value))) await new Promise((r) => out.once('drain', r));
        if (Date.now() - last > 250) { last = Date.now(); send({ done, total }); }
      }
      await new Promise((r, j) => out.end((e) => (e ? j(e) : r())));
      send({ done, total: total || done });
      const head = Buffer.alloc(2), fd = fs.openSync(file, 'r'); fs.readSync(fd, head, 0, 2, 0); fs.closeSync(fd);
      if (done < 5e6 || head.toString('latin1') !== 'MZ') { try { fs.unlinkSync(file); } catch { /* ignore */ } return { ok: false, error: 'bad-file' }; }
    } catch (e) { return { ok: false, error: 'download-failed', detail: String(e && e.message || e).slice(0, 200) }; }
    spawn(file, ['--updated'], { detached: true, stdio: 'ignore', cwd: app.getPath('temp') }).unref();
    quitting = true;
    if (localAI) { try { localAI.shutdown(); } catch { /* closing anyway */ } }
    setTimeout(() => app.exit(0), 400);
    return { ok: true };
  });

  ipcMain.on('app:flushed', (event) => {
    const frameUrl = event.senderFrame ? event.senderFrame.url : '';
    if (!isAppUrl(frameUrl)) return;
    const w = BrowserWindow.fromWebContents(event.sender);
    if (w && w.__flushed) w.__flushed();
  });

  // 💾 the edited photos written by the program itself (no browser folder permission): next to the photo, in "ערוכות", or in
  // the one folder the owner chose here. Writes go only into a folder named ערוכות beside a photo, or the chosen folder;
  // only JPEG data; the name is cleaned. Copies: "name.jpg", "name (2).jpg" … one file for each print, and extra ones left
  // from a higher count are removed.
  const editedPref = () => path.join(app.getPath('userData'), 'edited-dir.json');
  function chosenDir() { try { const j = JSON.parse(fs.readFileSync(editedPref(), 'utf8')); return j && typeof j.dir === 'string' && path.isAbsolute(j.dir) ? j.dir : ''; } catch { return ''; } }
  ipcMain.handle('files:choose-dir', async (event, o) => {
    fromApp(event);
    const want = o && typeof o.defaultPath === 'string' && path.isAbsolute(o.defaultPath) && fs.existsSync(o.defaultPath) ? o.defaultPath : '';
    const w = BrowserWindow.fromWebContents(event.sender);
    const last = chosenDir();
    const r = await dialog.showOpenDialog(w || undefined, { title: L.t('pickSaveDir'), buttonLabel: L.t('saveHere'), properties: ['openDirectory', 'createDirectory'], ...(want ? { defaultPath: want } : last && fs.existsSync(last) ? { defaultPath: last } : {}) });
    if (r.canceled || !r.filePaths[0]) return { ok: false };
    try { fs.writeFileSync(editedPref(), JSON.stringify({ dir: r.filePaths[0] })); } catch { /* kept for this run only */ }
    return { ok: true, dir: r.filePaths[0], name: path.basename(r.filePaths[0]) };
  });
  // the folder the edited photos were just saved to, opened in Windows Explorer (only the folder chosen here)
  ipcMain.handle('files:open-dir', async (event, o) => { fromApp(event); let d = chosenDir(); if (!d) return { ok: false }; if (o && o.sub) d = path.join(d, 'ערוכות'); const e = await shell.openPath(d); return { ok: !e }; });
  ipcMain.handle('files:edited-dir', (event) => { fromApp(event); const d = chosenDir(); return { dir: d, name: d ? path.basename(d) : '' }; });
  ipcMain.handle('files:save-edited', async (event, o) => {
    fromApp(event);
    o = o || {};
    let dir = '';
    if (o.mode === 'custom') { dir = chosenDir(); if (dir && o.sub) dir = path.join(dir, 'ערוכות'); }   // a click: a new folder ערוכות in the place chosen
    else if (typeof o.srcPath === 'string' && path.isAbsolute(o.srcPath)) dir = path.join(path.dirname(o.srcPath), 'ערוכות');
    if (!dir) return { ok: false, error: o.mode === 'custom' ? 'no-dir' : 'no-path' };
    const data = o.data instanceof Uint8Array ? o.data : o.data ? new Uint8Array(o.data) : null;
    if (!data || data.length < 100 || data[0] !== 0xFF || data[1] !== 0xD8) return { ok: false, error: 'bad-data' };   // a JPEG only
    const base = String(o.name || 'תמונה').replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|\x00-\x1f]+/g, '_').replace(/^\.+/, '').slice(0, 80) || 'תמונה';
    const n = Math.max(1, Math.min(50, Math.round(Number(o.copies) || 1)));
    try {
      await fs.promises.mkdir(dir, { recursive: true });
      for (let i = 1; i <= n; i++) await fs.promises.writeFile(path.join(dir, i === 1 ? base + '.jpg' : base + ' (' + i + ').jpg'), data);
      for (let i = n + 1; i <= 50; i++) { const f = path.join(dir, base + ' (' + i + ').jpg'); if (!fs.existsSync(f)) break; await fs.promises.unlink(f).catch(() => {}); }
      return { ok: true, dir, files: n };
    } catch (e) { return { ok: false, error: 'write-failed', detail: String(e && e.message || e).slice(0, 160) }; }
  });

  ipcMain.on('app:close', (event) => {
    const frameUrl = event.senderFrame ? event.senderFrame.url : '';
    if (!isAppUrl(frameUrl)) return;
    const w = BrowserWindow.fromWebContents(event.sender);
    if (w) w.close();
  });

  createWindow();

  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => { app.quit(); });
// a running picture or download must not outlive the program, and nothing may keep it alive in the background:
// a run that stays behind holds the single-instance lock, and the program would not open again until a restart
// (will-quit comes after every window agreed to close; before-quit would also fire when the person then says "ביטול")
app.on('will-quit', () => {
  quitting = true;
  if (wan) { try { wan.shutdown(); } catch { /* closing anyway */ } }
  if (parts) { try { parts.shutdown(); } catch { /* closing anyway */ } }
  if (localAI) { try { localAI.shutdown(); } catch { /* closing anyway */ } }
  setTimeout(() => app.exit(0), 4000).unref();
});
