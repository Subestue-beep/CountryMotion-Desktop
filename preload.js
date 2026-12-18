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
  aiAgent: (opts) => ipcRenderer.invoke('ai-agent', opts),
  aiAgentModels: (opts) => ipcRenderer.invoke('ai-agent-models', opts),
  mcpSet: (opts) => ipcRenderer.invoke('mcp-set', opts),
  quit: () => ipcRenderer.send('quit'),
  checkForUpdates: () => ipcRenderer.invoke('check-updates'),
  getPendingUpdate: () => ipcRenderer.invoke('update-pending'),
  installUpdate: () => ipcRenderer.invoke('install-update'),
  onUpdateAvailable: (cb) => { if (typeof cb === 'function') ipcRenderer.on('update-available', (_e, info) => cb(info)); },
  appVersion: () => ipcRenderer.sendSync('app-version'),
  openFolder: () => ipcRenderer.invoke('open-folder'),
  setFullscreen: (on) => ipcRenderer.invoke('set-fullscreen', on),
  getFullscreen: () => ipcRenderer.sendSync('get-fullscreen')
});
