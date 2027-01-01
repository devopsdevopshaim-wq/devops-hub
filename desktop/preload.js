// Runs in the sandboxed renderer before the page. Exposes a small, read-only API as window.FSDesktop.
'use strict';

const { contextBridge, ipcRenderer, webUtils } = require('electron');

const arg = (process.argv || []).find((a) => a.startsWith('--fs-desktop-version='));
const version = arg ? arg.slice('--fs-desktop-version='.length) : '';

// what the installer was asked for, known before the page's first line (main.js partsArg)
let asked = {}; try { const a = (process.argv || []).find((x) => x.startsWith('--fs-parts=')); asked = a ? JSON.parse(decodeURIComponent(a.slice(11))) : {}; } catch { asked = {}; }

// Calls with progress: the page passes a callback, the main process sends progress events tagged with a job id.
function withProgress(channel, progressChannel, payload, onProgress) {
  const id = Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
  const listener = (_e, msg) => {
    if (msg && msg.id === id && typeof onProgress === 'function') { try { onProgress(msg.data); } catch { /* page error */ } }
  };
  ipcRenderer.on(progressChannel, listener);
  return ipcRenderer.invoke(channel, Object.assign({}, payload, { id }))
    .finally(() => ipcRenderer.removeListener(progressChannel, listener));
}

// Local AI engine (stable-diffusion.cpp + FLUX.2 klein 4B). Only plain values cross; files and arguments stay in main.
const localAI = Object.freeze({
  status: () => ipcRenderer.invoke('local-ai:status'),
  gpuInfo: () => ipcRenderer.invoke('local-ai:gpu'),
  install: (onProgress, opts) => withProgress('local-ai:install', 'local-ai:install-progress',
    { variant: opts && (opts.variant === 'cpu' || opts.variant === 'vulkan' || opts.variant === 'cuda') ? opts.variant : undefined }, onProgress),
  installFast: (onProgress) => withProgress('local-ai:install-fast', 'local-ai:install-progress', {}, onProgress),
  removeFast: () => ipcRenderer.invoke('local-ai:remove-fast'),
  // the engine builds this program can install (cuda: NVIDIA's own, from this version on)
  variants: Object.freeze(['cpu', 'vulkan', 'cuda']),
  cancelInstall: () => ipcRenderer.invoke('local-ai:cancel-install'),
  remove: () => ipcRenderer.invoke('local-ai:remove'),
  run: (o, onProgress) => withProgress('local-ai:run', 'local-ai:run-progress', {
    mode: o && o.mode, prompt: o && o.prompt, imageB64: o && o.imageB64, w: o && o.w, h: o && o.h, seed: o && o.seed, fast: !!(o && o.fast),
  }, onProgress),
  cancel: () => ipcRenderer.invoke('local-ai:cancel'),
  // the model kept loaded between pictures, out of memory now
  release: () => ipcRenderer.invoke('local-ai:release'),
});

// Living photos with the Wan2GP that is installed on this computer (wan.js). Texts and photos go in, finished clips come back.
const wan = Object.freeze({
  status: () => ipcRenderer.invoke('wan:status'),
  choose: () => ipcRenderer.invoke('wan:choose'),
  run: (o, onProgress) => withProgress('wan:run', 'wan:progress', {
    size: String((o && o.size) || ''), jobs: (o && Array.isArray(o.jobs) ? o.jobs : []).slice(0, 40).map((j) => ({ name: String(j.name), prompt: String(j.prompt), photo: String(j.photo) })),
  }, onProgress),
  cancel: () => ipcRenderer.invoke('wan:cancel'),
});

// v279: tell the main process which language the studio shows, so its own dialogs (close, uninstall, save folder) match
window.addEventListener('DOMContentLoaded', () => {
  const root = document.documentElement; let sent = '';
  const send = () => { const l = root.getAttribute('lang') || ''; if (l && l !== sent) { sent = l; ipcRenderer.send('ui:lang', l); } };
  send(); new MutationObserver(send).observe(root, { attributes: true, attributeFilter: ['lang'] });
});

contextBridge.exposeInMainWorld('FSDesktop', Object.freeze({
  isDesktop: true,
  version,
  platform: process.platform,
  // SHA-256 of this computer's id (with a fixed salt), 64 hex characters. The raw id never reaches the page.
  machineId: () => ipcRenderer.invoke('machine-id'),
  localAI,
  wan,
  // what is installed on this computer (parts.js): the choice, the downloads, a new choice
  parts: Object.freeze({
    asked: Object.freeze({ stamp: String(asked.stamp || ''), on: asked.on ? Object.freeze(Object.assign({}, asked.on)) : null }),
    status: () => ipcRenderer.invoke('parts:status'),
    set: (on) => ipcRenderer.invoke('parts:set', Object.fromEntries(Object.entries(on || {}).map(([k, v]) => [String(k), v === true]))),
    retry: () => ipcRenderer.invoke('parts:retry'),
    onChange: (fn) => { ipcRenderer.removeAllListeners('parts:change'); ipcRenderer.on('parts:change', (_e, s) => { try { fn(s); } catch { /* page error */ } }); },
  }),
  // the first sign-in, kept encrypted by the operating system (see main.js vault:*)
  vault: Object.freeze({
    get: (k) => ipcRenderer.invoke('vault:get', k),
    set: (k, v) => ipcRenderer.invoke('vault:set', k, v),
    del: (k) => ipcRenderer.invoke('vault:del', k),
  }),
  // the printers installed on this computer, and printing the laid-out sheets to one of them at the exact paper size
  print: Object.freeze({
    printers: () => ipcRenderer.invoke('print:printers'),
    settings: (name) => ipcRenderer.invoke('print:settings', String(name || '')),
    queue: (name) => ipcRenderer.invoke('print:queue', String(name || '')),
    status: (names) => ipcRenderer.invoke('print:status', (Array.isArray(names) ? names : [names]).map((n) => String(n || '')).slice(0, 4)),
    clear: (name) => ipcRenderer.invoke('print:clear', String(name || '')),
    drivers: () => ipcRenderer.invoke('print:drivers'),
    tool: (kind) => ipcRenderer.invoke('print:tool', ['add-printer', 'add-driver', 'drivers', 'settings', 'file', 'calibrate', 'colormgmt', 'display'].indexOf(kind) >= 0 ? kind : ''),
    sheet: (o) => ipcRenderer.invoke('print:sheet', { deviceName: o && o.deviceName ? String(o.deviceName) : '', wMm: Number(o && o.wMm) || 0, hMm: Number(o && o.hMm) || 0, copies: Number(o && o.copies) || 1, driverSize: !!(o && o.driverSize), jpeg: o && o.jpeg instanceof Uint8Array ? o.jpeg : null }),
    run: (o) => ipcRenderer.invoke('print:run', { deviceName: o && o.deviceName ? String(o.deviceName) : '', wMm: Number(o && o.wMm) || 0, hMm: Number(o && o.hMm) || 0, copies: Number(o && o.copies) || 1 , driverSize: !!(o && o.driverSize) }),
  }),
  // 📱 the booth tablet over the hall's Wi-Fi (booth-lan.js): turn it on and off, and answer the tablet's requests
  boothLan: Object.freeze({
    start: (key) => ipcRenderer.invoke('booth-lan:start', typeof key === 'string' ? key : ''),
    stop: () => ipcRenderer.invoke('booth-lan:stop'),
    info: () => ipcRenderer.invoke('booth-lan:info'),
    // fn(op, data) -> Promise<answer>; one handler (a new one replaces the old)
    onRequest: (fn) => {
      ipcRenderer.removeAllListeners('booth-lan:req');
      ipcRenderer.on('booth-lan:req', (_e, m) => {
        const id = m && typeof m.id === 'string' ? m.id : '';
        Promise.resolve().then(() => fn(String(m.op || ''), m.data || {})).then(
          (out) => ipcRenderer.invoke('booth-lan:res', id, out),
          (e) => ipcRenderer.invoke('booth-lan:res', id, { ok: false, error: String((e && e.message) || e).slice(0, 200) }));
      });
    },
  }),
  // the taskbar button's progress (0..1, -1 clears, 2 = failed) and a Windows notification
  progress: (f) => ipcRenderer.send('app:progress', Number(f)),
  notify: (title, body) => ipcRenderer.send('app:notify', String(title || ''), String(body || '')),
  // closes the program (same as the window's X; unsaved photos are asked about first)
  close: () => ipcRenderer.send('app:close'),
  // 💾 edited photos written by the program: the real path of a picked file, the folder choice, the write, and the close hand-shake
  files: Object.freeze({
    pathOf: (file) => { try { return webUtils && webUtils.getPathForFile ? webUtils.getPathForFile(file) || '' : ''; } catch { return ''; } },
    chooseDir: (o) => ipcRenderer.invoke('files:choose-dir', { defaultPath: String((o && o.defaultPath) || '') }),
    editedDir: () => ipcRenderer.invoke('files:edited-dir'),
    openDir: (o) => ipcRenderer.invoke('files:open-dir', { sub: !!(o && o.sub) }),
    saveEdited: (o) => ipcRenderer.invoke('files:save-edited', { sub: !!(o && o.sub), mode: o && o.mode === 'custom' ? 'custom' : 'source', srcPath: String((o && o.srcPath) || ''), name: String((o && o.name) || ''), copies: Number(o && o.copies) || 1, data: o && o.data }),
  }),
  onFlush: (fn) => { ipcRenderer.removeAllListeners('app:flush'); ipcRenderer.on('app:flush', () => { try { fn(); } catch { ipcRenderer.send('app:flushed'); } }); },
  flushed: () => ipcRenderer.send('app:flushed'),
  // removes the program from this computer (asks first, then opens Windows' uninstaller and closes)
  uninstall: () => ipcRenderer.invoke('app:uninstall'),
  // installs an approved update (a version "1.0.N"): downloads its installer with progress {done, total}, starts it and closes
  update: (ver, onProgress) => {
    const listener = (_e, p) => { if (typeof onProgress === 'function') onProgress({ done: Number(p && p.done) || 0, total: Number(p && p.total) || 0 }); };
    ipcRenderer.on('app:update-progress', listener);
    return ipcRenderer.invoke('app:update', String(ver || '')).finally(() => ipcRenderer.removeListener('app:update-progress', listener));
  },
}));
