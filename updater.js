// Country Motion updater.
// Your builds are uploaded as .zip files that contain the installer .exe, so the standard
// electron-updater (which needs a bare installer + latest.yml) can't be used. This does the same job:
//   1. ask the website's feed for the newest build        2. compare with the running version
//   3. download the zip (with progress, optional sha512)   4. unzip it, find the installer .exe
//   5. run the installer silently and relaunch the app
'use strict';
const { app, BrowserWindow, dialog, shell } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn, execFile } = require('child_process');
const { Readable } = require('stream');
const { pipeline } = require('stream/promises');
const { isNewer, pickLatest } = require('./update-core');

let cfg = { feedUrl: '', githubRepo: '', checkOnStartup: true, checkEveryHours: 6, silentInstall: true, autoInstall: true };
try { cfg = { ...cfg, ...JSON.parse(fs.readFileSync(path.join(__dirname, 'update-config.json'), 'utf8')) }; } catch {}
if (process.env.CM_UPDATE_FEED) cfg.feedUrl = process.env.CM_UPDATE_FEED;   // handy for testing

const platform = process.platform === 'win32' ? 'win' : process.platform === 'darwin' ? 'mac' : 'linux';
const stateFile = () => path.join(app.getPath('userData'), 'update-state.json');
const readState = () => { try { return JSON.parse(fs.readFileSync(stateFile(), 'utf8')); } catch { return {}; } };
const writeState = (s) => { try { fs.writeFileSync(stateFile(), JSON.stringify(s)); } catch {} };

let busy = false;
let getWin = () => BrowserWindow.getAllWindows().find(w => !w.isDestroyed() && !w.__cmProgress) || null;

async function fetchFeed() {
  const gh = /^[\w.-]+\/[\w.-]+$/.test(String(cfg.githubRepo || '').trim()) ? cfg.githubRepo.trim() : '';
  const feedUrl = cfg.feedUrl || (gh ? 'https://api.github.com/repos/' + gh + '/releases/latest' : '');
  if (!feedUrl) throw new Error('NOFEED');
  const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), 20000);
  try {
    const res = await fetch(feedUrl, { headers: { Accept: 'application/vnd.github+json, application/json', 'User-Agent': 'CountryMotion-Updater' }, signal: ac.signal, cache: 'no-store' });
    if (res.status === 404 && gh) throw new Error('No published release was found on GitHub. The repository must be public and have a release.');
    if (!res.ok) throw new Error('The update server answered ' + res.status + '.');
    return await res.json();
  } finally { clearTimeout(tm); }
}

/* ---------- small progress window ---------- */
function openProgress(parent, title) {
  const w = new BrowserWindow({
    width: 420, height: 150, resizable: false, minimizable: false, maximizable: false, fullscreenable: false,
    parent: parent || undefined, modal: !!parent, show: false, autoHideMenuBar: true, title: 'Country Motion',
    backgroundColor: '#1d2027', webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false }
  });
  w.__cmProgress = true; w.setMenuBarVisibility(false);
  const html = `<!doctype html><meta charset=utf-8><body style="margin:0;padding:22px;background:#1d2027;color:#eee;font:14px system-ui,sans-serif">
  <div id=t style="font-weight:600;margin-bottom:14px">${title}</div>
  <div style="height:10px;background:#333a46;border-radius:6px;overflow:hidden"><div id=b style="height:100%;width:0;background:#4da3ff;transition:width .15s"></div></div>
  <div id=s style="margin-top:10px;color:#9aa3b2;font-size:12px">Starting…</div>`;
  w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  w.once('ready-to-show', () => w.show());
  w.on('close', (e) => { if (!w.__allowClose) e.preventDefault(); });   // no closing mid-download
  const set = (pct, text, title2) => {
    if (w.isDestroyed()) return;
    w.webContents.executeJavaScript(`document.getElementById('b').style.width=${JSON.stringify(Math.max(0, Math.min(100, pct)) + '%')};document.getElementById('s').textContent=${JSON.stringify(text || '')};${title2 ? `document.getElementById('t').textContent=${JSON.stringify(title2)};` : ''}`).catch(() => {});
    const p = getWin(); if (p) p.setProgressBar(pct >= 100 ? -1 : pct / 100);
  };
  const close = () => { w.__allowClose = true; if (!w.isDestroyed()) w.close(); const p = getWin(); if (p) p.setProgressBar(-1); };
  return { set, close };
}

/* ---------- download + unzip ---------- */
const mb = (n) => (n / 1048576).toFixed(1) + ' MB';
async function download(url, dest, onProgress, expectedSha512, expectedSha256) {
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok || !res.body) throw new Error('Download failed (' + res.status + ').');
  const total = +res.headers.get('content-length') || 0; let got = 0;
  const hash = crypto.createHash('sha512'), hash256 = crypto.createHash('sha256');
  const src = Readable.fromWeb(res.body);
  src.on('data', (c) => { got += c.length; hash.update(c); hash256.update(c); onProgress(got, total); });
  await pipeline(src, fs.createWriteStream(dest));
  if (expectedSha256 && expectedSha256.trim().toLowerCase() !== hash256.digest('hex')) throw new Error('The downloaded file is damaged or was changed (checksum does not match).');
  if (expectedSha512) {
    const hex = hash.digest('hex'), b64 = Buffer.from(hex, 'hex').toString('base64');
    const want = expectedSha512.trim();
    if (want.toLowerCase() !== hex && want !== b64) throw new Error('The downloaded file is damaged or was changed (checksum does not match).');
  }
}
function unzip(zip, outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  return new Promise((resolve, reject) => {
    const [cmd, args] = platform === 'win'
      ? ['powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', `Expand-Archive -LiteralPath '${zip.replace(/'/g, "''")}' -DestinationPath '${outDir.replace(/'/g, "''")}' -Force`]]
      : platform === 'mac' ? ['ditto', ['-x', '-k', zip, outDir]] : ['unzip', ['-o', zip, '-d', outDir]];
    execFile(cmd, args, { windowsHide: true, timeout: 600000 }, (err, so, se) => err ? reject(new Error('Could not unzip the update. ' + (se || err.message).toString().slice(0, 200))) : resolve());
  });
}
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}
function findInstaller(dir) {
  const ext = platform === 'win' ? /\.exe$/i : platform === 'mac' ? /\.dmg$/i : /\.(appimage|deb)$/i;
  const files = walk(dir).filter(f => ext.test(f));
  const score = (f) => { const n = path.basename(f).toLowerCase(); return (/setup|install/.test(n) ? 10 : 0) + (/portable/.test(n) ? -20 : 0) + (/uninstall/.test(n) ? -50 : 0); };
  files.sort((a, b) => score(b) - score(a));
  return files[0] || null;
}

/* ---------- the flow ---------- */
let pending = null;                 // newest build found by the background check
let checking = false, installing = false;
const pendingInfo = () => pending ? { version: pending.version, notes: pending.notes } : null;
function notifyRenderer() {
  for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed() && !w.__cmProgress) w.webContents.send('update-available', pendingInfo());
}

// Asks the feed; returns the newer build or null. Throws on network errors.
async function findUpdate() {
  const latest = pickLatest(await fetchFeed(), platform, process.arch);
  writeState({ ...readState(), lastCheck: Date.now() });
  if (!latest || !isNewer(latest.version, app.getVersion())) return null;
  if (!/^https:\/\//i.test(latest.url)) throw new Error('The update link is not secure (not https), so it was not used.');
  return latest;
}

// Background check (startup / every few hours): never interrupts, only lights up the button in the side menu.
// Manual check (File menu / Settings): tells the person the result and offers to update.
async function checkNow({ manual = false } = {}) {
  const win = getWin();
  const say = (type, message, detail) => manual && dialog.showMessageBox(win, { type, title: 'Country Motion', message, detail, buttons: ['OK'] });
  if (checking || installing) return { status: 'busy' };
  checking = true;
  let latest;
  try {
    latest = await findUpdate();
  } catch (err) {
    if (err.message === 'NOFEED') { await say('info', 'Updates are not set up yet.', 'The app has no update address (update-config.json).'); return { status: 'nofeed' }; }
    await say('warning', 'Could not check for updates.', 'Check your internet connection and try again.\n\n' + (err.message || ''));
    return { status: 'error', error: err.message };
  } finally { checking = false; }

  if (!latest) { pending = null; notifyRenderer(); await say('info', 'You are up to date.', 'Country Motion v' + app.getVersion() + ' is the newest version.'); return { status: 'uptodate', version: app.getVersion() }; }
  pending = latest; notifyRenderer();
  if (!manual) {
    // Public releases are trusted through the GitHub feed and checksum. Installed Windows copies
    // update without making someone find and click the queued-update button.
    if (cfg.autoInstall && process.platform === 'win32' && !process.env.PORTABLE_EXECUTABLE_FILE) return installPending();
    return { status: 'available', version: latest.version };
  }

  const portable = !!process.env.PORTABLE_EXECUTABLE_FILE;
  const r = await dialog.showMessageBox(win, {
    type: 'info', title: 'Update available', noLink: true, cancelId: 1, defaultId: 0,
    message: 'Country Motion v' + latest.version + ' is available.',
    detail: 'You have v' + app.getVersion() + '.' + (latest.notes ? '\n\n' + latest.notes.slice(0, 600) : '') + (portable ? '\n\nYou use the portable version, so the new installer will be downloaded and shown in its folder.' : '\n\nYour projects and settings are kept.'),
    buttons: [portable ? 'Download' : 'Update now', 'Later']
  });
  return r.response === 0 ? installPending() : { status: 'later', version: latest.version };
}

// Called when the person clicks "New Update Queued" (or "Update now" in the dialog).
async function installPending() {
  if (installing) return { status: 'busy' };
  if (!pending) return { status: 'none' };
  installing = true;
  const latest = pending, win = getWin();
  try {
    const portable = !!process.env.PORTABLE_EXECUTABLE_FILE;
    const work = path.join(os.tmpdir(), 'country-motion-update-' + latest.version);
    fs.rmSync(work, { recursive: true, force: true }); fs.mkdirSync(work, { recursive: true });
    const ui = openProgress(win, 'Downloading Country Motion v' + latest.version);
    try {
      // The file is either a .zip with the installer inside (your website) or the installer itself (GitHub release)
      const direct = /\.(exe|dmg|appimage|deb)$/i.test(new URL(latest.url).pathname);
      const files = path.join(work, 'files'); fs.mkdirSync(files, { recursive: true });
      const saveAs = direct ? path.join(files, decodeURIComponent(path.basename(new URL(latest.url).pathname))) : path.join(work, 'update.zip');
      await download(latest.url, saveAs, (got, total) => ui.set(total ? got / total * 90 : 45, total ? mb(got) + ' of ' + mb(total) : mb(got)), latest.sha512, latest.sha256);
      if (!direct) { ui.set(92, 'Unpacking…', 'Preparing the update'); await unzip(saveAs, files); }
      const installer = findInstaller(files);
      if (!installer) throw new Error('No installer (' + (platform === 'win' ? '.exe' : '.dmg') + ') was found inside the download.');
      ui.set(100, 'Done');
      ui.close();

      if (platform !== 'win' || portable) {   // can't install over a running mac app / portable exe: hand it to the user
        const keep = path.join(app.getPath('downloads'), path.basename(installer));
        fs.copyFileSync(installer, keep);
        shell.showItemInFolder(keep);
        await dialog.showMessageBox(win, { type: 'info', message: 'The new version is downloaded.', detail: 'Close Country Motion and open "' + path.basename(keep) + '" in your Downloads folder.' });
        return { status: 'downloaded', path: keep };
      }
      // Windows installer (NSIS): /S = silent, --updated + --force-run = start the app again when finished
      const args = cfg.silentInstall ? ['/S', '--updated', '--force-run'] : [];
      const child = spawn(installer, args, { detached: true, stdio: 'ignore' });
      child.on('error', (e) => dialog.showErrorBox('Update failed', 'Could not start the installer: ' + e.message));
      child.unref();
      setTimeout(() => app.quit(), 400);   // the installer needs the app closed
      return { status: 'installing', version: latest.version };
    } catch (err) {
      ui.close();
      await dialog.showMessageBox(win, { type: 'error', title: 'Update failed', message: 'The update could not be installed.', detail: (err.message || String(err)) + '\n\nYou can download it by hand from the website.', buttons: ['OK'] });
      return { status: 'error', error: err.message };
    }
  } finally { installing = false; }
}

function init() {
  if (!(cfg.feedUrl || cfg.githubRepo) || !app.isPackaged && !process.env.CM_UPDATE_FEED) return;   // only auto-check in the real app
  const every = Math.max(1, +cfg.checkEveryHours || 6) * 3600 * 1000;
  if (cfg.checkOnStartup) setTimeout(() => checkNow().catch(() => {}), 8000);
  setInterval(() => checkNow().catch(() => {}), every).unref();
}

module.exports = { init, checkNow, installPending, getPending: pendingInfo, config: cfg, _t: { download, unzip, findInstaller } };
