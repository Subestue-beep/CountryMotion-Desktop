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
// AI assistant (Google Gemini or Groq). Done here (not in the page) so there are no browser CORS problems.
// The API key is passed in per request and is never written to disk by this process.
async function aiFetch(url, init, ms) {
  const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), ms || 240000);
  try { return await fetch(url, { ...init, signal: ac.signal }); } finally { clearTimeout(tm); }
}
function aiErr(provider, res, body) {
  let msg = ''; try { const j = JSON.parse(body); msg = (j.error && (j.error.message || j.error)) || ''; } catch {}
  if (typeof msg !== 'string') msg = JSON.stringify(msg);
  const hint = res.status === 401 || res.status === 403 ? ' (the API key was rejected)' : res.status === 429 ? ' (rate limit or quota reached, wait a moment and try again)' : res.status === 404 ? ' (that model name does not exist for this key, use "List models")' : '';
  return provider + ' error ' + res.status + hint + (msg ? ': ' + String(msg).slice(0, 300) : (body ? ': ' + body.slice(0, 200) : ''));
}
async function aiCall(o) {
  const provider = o.provider === 'groq' ? 'groq' : 'gemini';
  const key = String(o.key || '').trim(), model = String(o.model || '').trim().replace(/^models\//, '');
  if (!key) return { ok: false, error: 'Paste your ' + (provider === 'groq' ? 'Groq' : 'Gemini') + ' API key first.' };
  if (!model) return { ok: false, error: 'Choose a model name first.' };
  let maxOut = Math.max(1024, Math.min(65000, +o.maxTokens || (provider === 'groq' ? 12000 : 32000)));
  for (let attempt = 0; attempt < 3; attempt++) {
    let res, body;
    try {
      if (provider === 'gemini') {
        res = await aiFetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: String(o.system || '') }] },
            contents: [{ role: 'user', parts: [{ text: String(o.prompt || '') }] }],
            generationConfig: { responseMimeType: 'application/json', temperature: o.temperature ?? 0.8, maxOutputTokens: maxOut }
          })
        });
      } else {
        const b = { model, temperature: o.temperature ?? 0.8, max_tokens: maxOut,
          messages: [{ role: 'system', content: String(o.system || '') }, { role: 'user', content: String(o.prompt || '') }] };
        if (attempt === 0) b.response_format = { type: 'json_object' };
        res = await aiFetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key }, body: JSON.stringify(b)
        });
      }
      body = await res.text();
    } catch (err) {
      return { ok: false, error: err && err.name === 'AbortError' ? 'The AI took too long (4 minutes). Try a shorter animation.' : 'Could not reach ' + provider + ': ' + err.message };
    }
    if (!res.ok) {
      // some models reject a big token limit or JSON mode: retry with safer settings
      if (res.status === 400 && attempt < 2 && /max.*token|token.*limit|context|response_format|json/i.test(body)) { maxOut = Math.min(maxOut, 8000); continue; }
      return { ok: false, error: aiErr(provider, res, body) };
    }
    let j; try { j = JSON.parse(body); } catch { return { ok: false, error: 'The AI sent back something unreadable.' }; }
    if (provider === 'gemini') {
      const c = j.candidates && j.candidates[0];
      if (!c) return { ok: false, error: 'Gemini returned nothing' + (j.promptFeedback && j.promptFeedback.blockReason ? ' (blocked: ' + j.promptFeedback.blockReason + ')' : '') + '. Try rewording the idea.' };
      const text = ((c.content && c.content.parts) || []).map(p => p.text || '').join('');
      return text ? { ok: true, text, finish: c.finishReason || '' } : { ok: false, error: 'Gemini returned an empty answer (' + (c.finishReason || 'no reason given') + '). Try again or reword the idea.' };
    }
    const c = j.choices && j.choices[0];
    const text = c && c.message && c.message.content || '';
    return text ? { ok: true, text, finish: c.finish_reason === 'length' ? 'MAX_TOKENS' : (c.finish_reason || '') } : { ok: false, error: 'Groq returned an empty answer. Try again.' };
  }
  return { ok: false, error: 'The AI request failed.' };
}
ipcMain.handle('ai-chat', async (e, o) => { try { return await aiCall(o || {}); } catch (err) { return { ok: false, error: String(err && err.message || err) }; } });
ipcMain.handle('ai-models', async (e, o) => {
  try {
    const provider = o && o.provider === 'groq' ? 'groq' : 'gemini', key = String((o && o.key) || '').trim();
    if (!key) return { ok: false, error: 'Paste your API key first.' };
    if (provider === 'gemini') {
      const res = await aiFetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': key } }, 30000);
      const body = await res.text(); if (!res.ok) return { ok: false, error: aiErr('Gemini', res, body) };
      const list = (JSON.parse(body).models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name.replace(/^models\//, ''))
        .filter(n => /^gemini/i.test(n) && !/embed|tts|image|live|audio|robotics|vision|aqa/i.test(n));
      return { ok: true, models: list };
    }
    const res = await aiFetch('https://api.groq.com/openai/v1/models', { headers: { Authorization: 'Bearer ' + key } }, 30000);
    const body = await res.text(); if (!res.ok) return { ok: false, error: aiErr('Groq', res, body) };
    const list = (JSON.parse(body).data || []).map(m => m.id).filter(n => !/whisper|guard|tts|playai|embed|orpheus/i.test(n));
    return { ok: true, models: list };
  } catch (err) { return { ok: false, error: 'Could not load the model list: ' + (err && err.message || err) }; }
});
// Window preferences (remembers whether you left the app in full screen)
const prefFile = () => path.join(app.getPath('userData'), 'window-prefs.json');
const readPrefs = () => { try { return JSON.parse(fs.readFileSync(prefFile(), 'utf8')); } catch { return {}; } };
const writePrefs = (p) => { try { fs.mkdirSync(path.dirname(prefFile()), { recursive: true }); fs.writeFileSync(prefFile(), JSON.stringify(p)); } catch {} };
ipcMain.handle('set-fullscreen', (e, on) => { const w = BrowserWindow.fromWebContents(e.sender); if (w) w.setFullScreen(!!on); return !!on; });
ipcMain.on('get-fullscreen', (e) => { const w = BrowserWindow.fromWebContents(e.sender); e.returnValue = !!(w && w.isFullScreen()); });
ipcMain.handle('open-folder', () => { fs.mkdirSync(dataDir(), { recursive: true }); return shell.openPath(dataDir()); });

app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

function createWindow() {
  const prefs = readPrefs();
  const win = new BrowserWindow({
    width: 1500, height: 940, minWidth: 900, minHeight: 600,
    fullscreen: prefs.fullscreen !== false,   // full screen by default: no title bar, no menu, covers the taskbar
    autoHideMenuBar: false,
    backgroundColor: '#1d2027', title: 'Country Motion',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, nodeIntegration: false, sandbox: true,
      backgroundThrottling: false   // keeps video export running at full speed if the window is covered
    }
  });
  win.setMenuBarVisibility(false);            // File / Edit / View / Window bar stays hidden (Windows + Linux)
  const saveFS = () => writePrefs({ ...readPrefs(), fullscreen: win.isFullScreen() });
  win.on('enter-full-screen', saveFS);
  win.on('leave-full-screen', saveFS);
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') { e.preventDefault(); win.setFullScreen(!win.isFullScreen()); }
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
        { label: 'Toggle Full Screen (F11)', click: () => { const w = BrowserWindow.getFocusedWindow(); if (w) w.setFullScreen(!w.isFullScreen()); } }, { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'resetZoom' },
        { type: 'separator' }, { role: 'toggleDevTools' } ] },
      { role: 'windowMenu' }
    ]));
    createWindow();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
