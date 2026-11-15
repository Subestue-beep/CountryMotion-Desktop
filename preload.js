const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  isDesktop: true,
  autosave: (json) => ipcRenderer.invoke('autosave', json),
  autosaveSync: (json) => ipcRenderer.sendSync('autosave-sync', json),
  readAuto: () => ipcRenderer.sendSync('read-auto'),
  saveProject: (name, json) => ipcRenderer.invoke('save-project', name, json),
  fishTTS: (opts) => ipcRenderer.invoke('fish-tts', opts),
  aiChat: (opts) => ipcRenderer.invoke('ai-chat', opts),
  aiModels: (opts) => ipcRenderer.invoke('ai-models', opts),
  quit: () => ipcRenderer.send('quit'),
  openFolder: () => ipcRenderer.invoke('open-folder'),
  setFullscreen: (on) => ipcRenderer.invoke('set-fullscreen', on),
  getFullscreen: () => ipcRenderer.sendSync('get-fullscreen')
});
