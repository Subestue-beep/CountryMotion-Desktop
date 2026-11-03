const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  isDesktop: true,
  autosave: (json) => ipcRenderer.invoke('autosave', json),
  autosaveSync: (json) => ipcRenderer.sendSync('autosave-sync', json),
  readAuto: () => ipcRenderer.sendSync('read-auto'),
  saveProject: (name, json) => ipcRenderer.invoke('save-project', name, json),
  fishTTS: (options) => ipcRenderer.invoke('fish-tts', options),
  openFolder: () => ipcRenderer.invoke('open-folder')
});
