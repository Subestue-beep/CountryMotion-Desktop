const { app, BrowserWindow, Menu, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');

// Where your data lives:  <Documents>/Country Motion/{Autosave,Projects}
const dataDir = () => path.join(app.getPath('documents'), 'Country Motion');
const autoDir = () => path.join(dataDir(), 'Autosave');
const projDir = () => path.join(dataDir(), 'Projects');

function writeAtomic(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
}

let lastRotate = 0;
function writeAuto(json) {
  const f = path.join(autoDir(), 'autosave.json');
  // keep one older copy (at most once a minute) in case a save is ever corrupted
  if (Date.now() - lastRotate > 60000 && fs.existsSync(f)) {
    try { fs.copyFileSync(f, path.join(autoDir(), 'autosave-previous.json')); lastRotate = Date.now(); } catch {}
  }
  writeAtomic(f, json);
}

const safeName = (n) => (String(n || 'Untitled').replace(/[^\w\- ]+/g, '_').trim().slice(0, 80) || 'Untitled');

ipcMain.handle('autosave', (e, json) => { writeAuto(String(json)); return true; });
ipcMain.on('autosave-sync', (e, json) => { try { writeAuto(String(json)); e.returnValue = true; } catch { e.returnValue = false; } });
ipcMain.on('read-auto', (e) => {
  try { e.returnValue = fs.readFileSync(path.join(autoDir(), 'autosave.json'), 'utf8'); } catch { e.returnValue = null; }
});
ipcMain.handle('save-project', (e, name, json) => {
  const f = path.join(projDir(), safeName(name) + '.cbanim.json');
  if (fs.existsSync(f)) { try { fs.copyFileSync(f, f + '.bak'); } catch {} }
  writeAtomic(f, String(json));
  return f;
});
// Fish Audio text-to-speech. Done here (not in the page) so there are no browser CORS problems.
ipcMain.handle('fish-tts', async (e, o) => {
  try {
    const key = String((o && o.key) || '').trim(), ref = String((o && o.ref) || '').trim(), text = String((o && o.text) || '').trim();
    if (!key || !ref || !text) return { ok: false, error: 'Missing API key, voice or text.' };
    const res = await fetch('https://api.fish.audio/v1/tts', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', model: 's1' },
      body: JSON.stringify({ text, reference_id: ref, format: 'mp3', mp3_bitrate: 128, normalize: true, latency: 'normal' })
    });
    if (!res.ok) {
      let d = ''; try { d = (await res.text()).slice(0, 200); } catch {}
      const hint = res.status === 401 ? ' (API key was rejected)' : res.status === 402 ? ' (not enough Fish Audio credit)' : '';
      return { ok: false, error: 'Fish Audio error ' + res.status + hint + (d ? ': ' + d : '') };
    }
    return { ok: true, data: Buffer.from(await res.arrayBuffer()) };
  } catch (err) { return { ok: false, error: 'Could not reach Fish Audio: ' + err.message }; }
});
ipcMain.handle('open-folder', () => { fs.mkdirSync(dataDir(), { recursive: true }); return shell.openPath(dataDir()); });

app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

function createWindow() {
  const win = new BrowserWindow({
    width: 1500, height: 940, minWidth: 900, minHeight: 600,
    backgroundColor: '#1d2027', title: 'Country Motion',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, nodeIntegration: false, sandbox: true,
      backgroundThrottling: false   // keeps video export running at full speed if the window is covered
    }
  });
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/i.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file:')) e.preventDefault(); });
  return win;
}

if (!app.requestSingleInstanceLock()) {
  app.quit();   // a second copy would fight over the same save files
} else {
  app.on('second-instance', () => {
    const w = BrowserWindow.getAllWindows()[0];
    if (w) { if (w.isMinimized()) w.restore(); w.focus(); }
  });
  app.whenReady().then(() => {
    const mac = process.platform === 'darwin';
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      ...(mac ? [{ role: 'appMenu' }] : []),
      { label: 'File', submenu: [
        { label: 'Open data folder', click: () => { fs.mkdirSync(dataDir(), { recursive: true }); shell.openPath(dataDir()); } },
        { type: 'separator' }, mac ? { role: 'close' } : { role: 'quit' } ] },
      { role: 'editMenu' },
      { label: 'View', submenu: [
        { role: 'togglefullscreen' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'resetZoom' },
        { type: 'separator' }, { role: 'toggleDevTools' } ] },
      { role: 'windowMenu' }
    ]));
    createWindow();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
