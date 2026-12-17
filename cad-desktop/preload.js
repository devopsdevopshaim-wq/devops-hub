// Exposes only what the page needs: the program version, quit (when the license agreement is declined),
// and the licence: the computer's id and the three licence calls, made by the main process.
'use strict';
const { contextBridge, ipcRenderer } = require('electron');
const arg = process.argv.find((a) => a.startsWith('--harat-version='));
contextBridge.exposeInMainWorld('haratDesktop', Object.freeze({
  version: arg ? arg.split('=')[1] : '',
  platform: process.platform,
  quit: () => ipcRenderer.send('app:quit'),
  machineId: () => ipcRenderer.invoke('license:machine'),
  license: (data) => ipcRenderer.invoke('license:call', data)
}));
