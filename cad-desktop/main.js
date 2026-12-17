// חרט (Harat CAD) — התוכנה למחשב.
// The cad-studio site is bundled in app/cad-studio and served offline under the secure scheme harat://app/,
// so module scripts, the CAM worker, WebAssembly (STEP reader) and localStorage all work without the internet.
// Web Serial (sending G-code to a CNC machine) is enabled with a port chooser.
'use strict';
const { app, BrowserWindow, Menu, protocol, net, session, shell, ipcMain, dialog } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const crypto = require('node:crypto');
const { execFile } = require('node:child_process');

const SCHEME = 'harat';
const ROOT = path.join(__dirname, 'app', 'cad-studio');
const ORIGIN = `${SCHEME}://app`;
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain; charset=utf-8', '.ico': 'image/x-icon'
};

protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true } }]);

if (!app.requestSingleInstanceLock()) { app.quit(); }
// A CAD program needs WebGL. Chromium turns it off on GPU drivers it distrusts; there, software or the GPU anyway is
// better than a blank 3D view (the page still explains what to do if WebGL cannot start at all).
app.commandLine.appendSwitch('ignore-gpu-blocklist');
// No background downloads by Chromium itself: the program works offline. The one thing it contacts is the licence server
// (below), from this process, and only once a trial or licence exists or when the user activates one.
app.commandLine.appendSwitch('disable-component-update');

// Only the bundled files, never a path outside app/cad-studio.
function resolveFile(url) {
  const u = new URL(url);
  if (u.host !== 'app') return null;
  let rel = decodeURIComponent(u.pathname).replace(/^\/+/, '') || 'index.html';
  const file = path.normalize(path.join(ROOT, rel));
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) return null;
  return file;
}
async function handle(req) {
  const file = resolveFile(req.url);
  if (!file || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return new Response('not found', { status: 404 });
  const res = await net.fetch(pathToFileURL(file).toString());
  const headers = new Headers(res.headers);
  headers.set('Content-Type', MIME[path.extname(file).toLowerCase()] || 'application/octet-stream');
  headers.set('Cache-Control', 'no-cache');
  return new Response(res.body, { status: 200, headers });
}

// (compared by scheme and host: Node gives a custom scheme the origin 'null')
const isApp = (url) => { try { const u = new URL(url); return (u.protocol === SCHEME + ':' && u.host === 'app') || url === 'about:blank'; } catch { return false; } };
const fromApp = (event) => { if (!isApp(event.senderFrame?.url || '')) throw new Error('blocked'); };

// ---- licence: the computer's id, and the calls to the licence server
// The id is a hash of the operating system's own machine id (Windows MachineGuid, macOS IOPlatformUUID, Linux machine-id),
// so it survives reinstalling the program; the server keeps only a hash of this hash.
const MACHINE_SALT = 'harat-cad-machine-v1';
const LICENSE_URL = 'https://spider-auth.devopsdevopshaim.workers.dev/hasadna-auth';
const LICENSE_ACTIONS = new Set(['ht-trial', 'ht-activate', 'ht-check']);
function run(cmd, args) {
  return new Promise((resolve) => execFile(cmd, args, { windowsHide: true, timeout: 5000 }, (err, stdout) => resolve(err ? '' : String(stdout || ''))));
}
async function rawMachineId() {
  if (process.platform === 'win32') {
    const reg = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'reg.exe');
    const m = /MachineGuid\s+REG_SZ\s+([0-9a-fA-F-]{16,})/.exec(await run(fs.existsSync(reg) ? reg : 'reg', ['query', 'HKLM\\SOFTWARE\\Microsoft\\Cryptography', '/v', 'MachineGuid', '/reg:64']));
    if (m) return m[1];
  } else if (process.platform === 'darwin') {
    const m = /"IOPlatformUUID"\s*=\s*"([^"]+)"/.exec(await run('/usr/sbin/ioreg', ['-rd1', '-c', 'IOPlatformExpertDevice']));
    if (m) return m[1];
  } else {
    for (const f of ['/etc/machine-id', '/var/lib/dbus/machine-id']) { try { const v = fs.readFileSync(f, 'utf8').trim(); if (v) return v; } catch { /* next */ } }
  }
  const store = path.join(app.getPath('userData'), 'machine.json');
  try { const j = JSON.parse(fs.readFileSync(store, 'utf8')); if (j && typeof j.id === 'string' && j.id) return j.id; } catch { /* create */ }
  const id = crypto.randomUUID();
  try { fs.mkdirSync(path.dirname(store), { recursive: true }); fs.writeFileSync(store, JSON.stringify({ id })); } catch { /* still use it */ }
  return id;
}
let machinePromise = null;
const machineId = () => (machinePromise = machinePromise || rawMachineId().then((raw) => crypto.createHash('sha256').update(MACHINE_SALT + ':' + String(raw).trim().toLowerCase()).digest('hex')));
// Only the three licence actions, only short text fields, and the computer id is always the real one (the page cannot choose it).
async function licenseCall(data) {
  if (!data || typeof data !== 'object' || !LICENSE_ACTIONS.has(data.action)) return { code: 400, body: { ok: false, error: 'bad-input' } };
  const body = new URLSearchParams();
  for (const [k, v] of Object.entries(data)) if (/^[a-z]{1,12}$/.test(k) && ['string', 'number', 'boolean'].includes(typeof v)) body.set(k, String(v).slice(0, 200));
  body.set('machine', await machineId());
  body.set('version', app.getVersion()); body.set('platform', process.platform);
  try {
    const r = await net.fetch(LICENSE_URL, { method: 'POST', body, headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: AbortSignal.timeout(20000) });
    return { code: r.status, body: await r.json().catch(() => ({ ok: false, error: 'network' })) };
  } catch { return { code: 0, body: { ok: false, error: 'network' } }; }
}

let win = null;
function createWindow() {
  win = new BrowserWindow({
    width: 1480, height: 920, minWidth: 980, minHeight: 640, show: false,
    title: 'חרט — סטודיו CAD ו-CAM', backgroundColor: '#17202e',
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false,
      spellcheck: false, devTools: !app.isPackaged,
      additionalArguments: [`--harat-version=${app.getVersion()}`]
    }
  });
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  const wc = win.webContents;
  wc.on('will-navigate', (e, url) => { if (!isApp(url)) { e.preventDefault(); if (/^https:\/\//.test(url)) shell.openExternal(url); } });
  wc.setWindowOpenHandler(({ url }) => {
    if (url === 'about:blank' || url === '' || isApp(url)) return { action: 'allow', overrideBrowserWindowOptions: { width: 980, height: 800, autoHideMenuBar: true, webPreferences: { devTools: !app.isPackaged } } };
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  wc.on('page-title-updated', (e) => e.preventDefault());
  win.loadURL(`${ORIGIN}/index.html`);
  win.on('close', async (e) => {
    if (win.__closing) return;
    e.preventDefault();
    let busy = false;
    try { busy = await wc.executeJavaScript('!!(document.querySelector("#machineDlg[open]"))'); } catch { /* */ }
    if (busy) {
      const r = await dialog.showMessageBox(win, { type: 'warning', buttons: ['ביטול', 'יציאה'], defaultId: 0, cancelId: 0, title: 'חרט', message: 'חלון השליחה למכונה פתוח.', detail: 'יציאה עכשיו תנתק את המכונה ותעצור שליחה שנמצאת בתהליך.' });
      if (r.response !== 1) return;
    }
    win.__closing = true; win.close();
  });
}

function act(name) { win?.webContents.executeJavaScript(`window.harat && window.harat.ACTIONS[${JSON.stringify(name)}] && window.harat.ACTIONS[${JSON.stringify(name)}]()`).catch(() => {}); }
function menu() {
  const t = [
    { label: 'קובץ', submenu: [
      { label: 'פתיחת קובץ…', accelerator: 'CmdOrCtrl+O', click: () => act('import') },
      { label: 'שמירת הפרויקט', accelerator: 'CmdOrCtrl+S', click: () => act('save-proj') },
      { label: 'פרויקט חדש', click: () => act('new-proj') },
      { type: 'separator' },
      { label: 'חבילה ל-SolidWorks', click: () => act('x-pack') },
      { label: 'ייצוא STEP', click: () => act('x-step') },
      { type: 'separator' },
      { label: 'יציאה', role: 'quit' }
    ] },
    { label: 'עריכה', submenu: [
      { label: 'ביטול', accelerator: 'CmdOrCtrl+Z', click: () => act('undo') },
      { label: 'חזרה', accelerator: 'CmdOrCtrl+Y', click: () => act('redo') },
      { type: 'separator' }, { label: 'גזירה', role: 'cut' }, { label: 'העתקה', role: 'copy' }, { label: 'הדבקה', role: 'paste' }
    ] },
    { label: 'CNC', submenu: [
      { label: 'חישוב מסלול', click: () => act('cnc-plan') }, { label: 'סימולציה', click: () => act('cnc-sim') },
      { label: 'G-code', click: () => act('cnc-code') }, { label: 'דף הכנה', click: () => act('cnc-sheet') },
      { type: 'separator' }, { label: 'שליחה למכונה…', click: () => act('cnc-send') }, { label: 'ספריית כלים', click: () => act('cnc-tools') }
    ] },
    { label: 'תצוגה', submenu: [
      { label: 'התאמה למסך', accelerator: 'F', registerAccelerator: false, click: () => act('fit') },
      { label: 'הגדלה', role: 'zoomIn' }, { label: 'הקטנה', role: 'zoomOut' }, { label: 'גודל רגיל', role: 'resetZoom' },
      { type: 'separator' }, { label: 'מסך מלא', role: 'togglefullscreen' },
      ...(app.isPackaged ? [] : [{ type: 'separator' }, { label: 'כלי פיתוח', role: 'toggleDevTools' }, { label: 'טעינה מחדש', role: 'reload' }])
    ] },
    { label: 'עזרה', submenu: [
      { label: 'איך עובדים', click: () => act('help') }, { label: 'הסכם הרישיון', click: () => act('eula') },
      { type: 'separator' }, { label: 'אודות חרט', click: () => act('about') }
    ] }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(t));
}

// Web Serial: the page asks navigator.serial.requestPort(); here the user picks the port.
function serial(ses) {
  ses.setPermissionCheckHandler((wc, permission, origin) => (permission === 'serial' ? origin === ORIGIN : ['clipboard-sanitized-write', 'fullscreen'].includes(permission)));
  ses.setPermissionRequestHandler((wc, permission, cb) => cb(['clipboard-sanitized-write', 'fullscreen'].includes(permission)));
  ses.setDevicePermissionHandler((d) => d.deviceType === 'serial' && d.origin === ORIGIN);
  ses.on('select-serial-port', async (event, ports, wc, callback) => {
    event.preventDefault();
    if (!ports.length) {
      await dialog.showMessageBox(BrowserWindow.fromWebContents(wc), { type: 'info', title: 'חרט', message: 'לא נמצאה יציאה טורית.', detail: 'חברו את המכונה ב-USB, ודאו שהיא דלוקה ושמותקן הדרייבר שלה (למשל CH340 או FTDI), ונסו שוב.' });
      return callback('');
    }
    const names = ports.map((p) => p.displayName ? `${p.displayName} (${p.portName})` : p.portName);
    const r = await dialog.showMessageBox(BrowserWindow.fromWebContents(wc), { type: 'question', title: 'חרט', message: 'לאיזו יציאה מחוברת המכונה?', buttons: [...names, 'ביטול'], cancelId: names.length, noLink: true });
    callback(r.response < ports.length ? ports[r.response].portId : '');
  });
}

app.whenReady().then(() => {
  protocol.handle(SCHEME, handle);
  serial(session.defaultSession);
  ipcMain.on('app:quit', (event) => { try { fromApp(event); } catch { return; } app.quit(); });
  ipcMain.handle('license:machine', (event) => { fromApp(event); return machineId(); });
  ipcMain.handle('license:call', (event, data) => { fromApp(event); return licenseCall(data); });
  menu();
  createWindow();
});
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());
app.on('web-contents-created', (e, contents) => {
  contents.on('will-attach-webview', (ev) => ev.preventDefault());
});
