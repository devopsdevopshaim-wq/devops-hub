// Exposes only what the page needs: the program version and quit (when the license agreement is declined).
'use strict';
const { contextBridge, ipcRenderer } = require('electron');
const arg = process.argv.find((a) => a.startsWith('--harat-version='));
contextBridge.exposeInMainWorld('haratDesktop', Object.freeze({
  version: arg ? arg.split('=')[1] : '',
  platform: process.platform,
  quit: () => ipcRenderer.send('app:quit')
}));
