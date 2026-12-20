const { app, BrowserWindow, Menu, ipcMain, shell, session, systemPreferences } = require('electron');
const path = require('path');
const fs = require('fs');
const updater = require('./updater');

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
const PREFER = { gemini: [/^gemini-3\.5-flash$/, /^gemini-3.*flash(?!.*lite)/, /^gemini-3.*flash/, /^gemini-3.*pro/, /^gemini-2\.5-pro$/], groq: [/^openai\/gpt-oss-120b$/, /^qwen\/qwen3\.8/, /^qwen\/qwen3\.6/, /^openai\/gpt-oss-20b$/] };
async function pickLiveModel(provider, key, bad) {
  try {
    const r = await aiFetch(provider === 'gemini' ? 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=200' : 'https://api.groq.com/openai/v1/models',
      { headers: provider === 'gemini' ? { 'x-goog-api-key': key } : { Authorization: 'Bearer ' + key } }, 30000);
    if (!r.ok) return null; const j = await r.json();
    const names = provider === 'gemini'
      ? (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name.replace(/^models\//, '')).filter(n => /^gemini/i.test(n) && !/embed|tts|image|live|audio|robotics|vision|aqa|preview-0|customtools/i.test(n))
      : (j.data || []).map(m => m.id).filter(n => !/whisper|guard|tts|playai|embed|orpheus|safeguard|compound/i.test(n));
    for (const re of PREFER[provider]) { const hit = names.find(n => n !== bad && re.test(n)); if (hit) return hit; }
    return null;
  } catch { return null; }
}
async function aiCall(o) {
  const provider = o.provider === 'groq' ? 'groq' : 'gemini';
  let model = String(o.model || '').trim().replace(/^models\//, '');
  const key = String(o.key || '').trim();
  if (!key) return { ok: false, error: 'Paste your ' + (provider === 'groq' ? 'Groq' : 'Gemini') + ' API key first.' };
  if (!model) return { ok: false, error: 'Choose a model name first.' };
  // Groq's free plan allows only ~8000 tokens/minute PER REQUEST (prompt + max output), so keep the output cap small there.
  let maxOut = Math.max(1024, Math.min(65000, +o.maxTokens || (provider === 'groq' ? 4500 : 32000)));
  let switched = false;
  for (let attempt = 0; attempt < 5; attempt++) {
    let res, body;
    try {
      if (provider === 'gemini') {
        res = await aiFetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: String(o.system || '') }] },
            contents: [{ role: 'user', parts: [{ text: String(o.prompt || '') }].concat(o.image ? [{ inlineData: { mimeType: 'image/jpeg', data: String(o.image) } }] : []) }],
            generationConfig: { responseMimeType: 'application/json', temperature: o.temperature ?? 0.8, maxOutputTokens: maxOut }
          })
        });
      } else {
        const b = { model, temperature: o.temperature ?? 0.8, max_tokens: maxOut,
          messages: [{ role: 'system', content: String(o.system || '') }, { role: 'user', content: o.image ? [{ type: 'text', text: String(o.prompt || '') }, { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + o.image } }] : String(o.prompt || '') }] };
        if (/gpt-oss/i.test(model)) b.reasoning_effort = 'low';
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
      if (res.status === 400 && attempt < 4 && /max.*token|token.*limit|context|response_format|json/i.test(body)) { maxOut = Math.min(maxOut, 8000); continue; }
      // Groq: "Request too large ... tokens per minute" (HTTP 413, sometimes 429): ask for a shorter answer and retry
      if ((res.status === 413 || res.status === 429) && attempt < 4 && /too large|requested/i.test(body) && maxOut > 2000) { maxOut = Math.max(2000, Math.floor(maxOut * 0.6)); continue; }
      // The saved model was retired (404 / decommissioned): switch to a live one from the provider's own list, once.
      if (!switched && !o.image && (res.status === 404 || /decommission|no longer available|deprecated|not found/i.test(body))) {
        const alt = await pickLiveModel(provider, key, model); if (alt) { switched = true; model = alt; res = null; continue; }
      }
      return { ok: false, error: aiErr(provider, res, body) + (switched ? '' : '') };
    }
    let j; try { j = JSON.parse(body); } catch { return { ok: false, error: 'The AI sent back something unreadable.' }; }
    if (provider === 'gemini') {
      const c = j.candidates && j.candidates[0];
      if (!c) return { ok: false, error: 'Gemini returned nothing' + (j.promptFeedback && j.promptFeedback.blockReason ? ' (blocked: ' + j.promptFeedback.blockReason + ')' : '') + '. Try rewording the idea.' };
      const text = ((c.content && c.content.parts) || []).map(p => p.text || '').join('');
      return text ? { ok: true, text, finish: c.finishReason || '', model } : { ok: false, error: 'Gemini returned an empty answer (' + (c.finishReason || 'no reason given') + '). Try again or reword the idea.' };
    }
    const c = j.choices && j.choices[0];
    const text = c && c.message && c.message.content || '';
    return text ? { ok: true, text, finish: c.finish_reason === 'length' ? 'MAX_TOKENS' : (c.finish_reason || ''), model } : { ok: false, error: 'Groq returned an empty answer. Try again.' };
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

// ---- AI Agent chat (v1.18.0): multi-turn, Gemini / Groq / OpenAI. Key is passed per request, never stored here. ----
ipcMain.handle('ai-agent', async (e, o) => {
  try {
    o = o || {};
    const provider = ['groq', 'openai'].includes(o.provider) ? o.provider : 'gemini', label = { gemini: 'Gemini', groq: 'Groq', openai: 'OpenAI' }[provider];
    const key = String(o.key || '').trim(), model = String(o.model || '').trim().replace(/^models\//, '');
    if (!key) return { ok: false, error: 'Add your ' + label + ' API key in the AI settings first.' };
    if (!model) return { ok: false, error: 'Choose a model name in the AI settings first.' };
    const msgs = (Array.isArray(o.messages) ? o.messages : []).map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content || '') }));
    if (!msgs.length) return { ok: false, error: 'Nothing to send.' };
    const maxOut = Math.max(1024, Math.min(65000, +o.maxTokens || (provider === 'groq' ? 4096 : provider === 'openai' ? 12000 : 16000)));
    for (let attempt = 0; attempt < 3; attempt++) {
      let res, body;
      try {
        if (provider === 'gemini') {
          res = await aiFetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', {
            method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
            body: JSON.stringify({ systemInstruction: { parts: [{ text: String(o.system || '') }] },
              contents: msgs.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
              generationConfig: { responseMimeType: 'application/json', temperature: 0.4, maxOutputTokens: maxOut } })
          });
        } else {
          const b = { model, messages: [{ role: 'system', content: String(o.system || '') }, ...msgs] };
          if (provider === 'openai') b.max_completion_tokens = maxOut; else { b.max_tokens = maxOut; b.temperature = 0.4; if (/gpt-oss/i.test(model)) b.reasoning_effort = 'low'; }
          if (attempt === 0) b.response_format = { type: 'json_object' };
          res = await aiFetch(provider === 'openai' ? 'https://api.openai.com/v1/chat/completions' : 'https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key }, body: JSON.stringify(b)
          });
        }
        body = await res.text();
      } catch (err) { return { ok: false, error: err && err.name === 'AbortError' ? 'The AI took too long.' : 'Could not reach ' + label + ': ' + err.message }; }
      if (!res.ok) {
        if (res.status === 400 && attempt < 2 && /response_format|json/i.test(body)) continue;
        return { ok: false, error: aiErr(label, res, body) };
      }
      let j; try { j = JSON.parse(body); } catch { return { ok: false, error: 'The AI sent back something unreadable.' }; }
      if (provider === 'gemini') {
        const c = j.candidates && j.candidates[0];
        const text = c ? ((c.content && c.content.parts) || []).map(p => p.text || '').join('') : '';
        return text ? { ok: true, text, finish: c.finishReason || '' } : { ok: false, error: 'Gemini returned nothing. Try rewording.' };
      }
      const c = j.choices && j.choices[0], text = c && c.message && c.message.content || '';
      return text ? { ok: true, text, finish: c.finish_reason === 'length' ? 'MAX_TOKENS' : (c.finish_reason || '') } : { ok: false, error: label + ' returned an empty answer. Try again.' };
    }
    return { ok: false, error: 'The AI request failed.' };
  } catch (err) { return { ok: false, error: String(err && err.message || err) }; }
});
ipcMain.handle('ai-agent-models', async (e, o) => {
  try {
    const key = String((o && o.key) || '').trim();
    if (!key) return { ok: false, error: 'Paste your API key first.' };
    const res = await aiFetch('https://api.openai.com/v1/models', { headers: { Authorization: 'Bearer ' + key } }, 30000);
    const body = await res.text(); if (!res.ok) return { ok: false, error: aiErr('OpenAI', res, body) };
    return { ok: true, models: (JSON.parse(body).data || []).map(m => m.id).filter(n => /^(gpt|o\d)/i.test(n) && !/audio|realtime|tts|transcribe|image|embed|search|moderation|instruct|codex/i.test(n)).sort() };
  } catch (err) { return { ok: false, error: String(err && err.message || err) }; }
});

// ---- MCP server (v1.18.0, rebuilt in v1.20.0): lets any MCP client (Claude Desktop, Cursor, Claude Code, ...) drive the open Country Motion project. ----
// Off by default. Local only (127.0.0.1), needs the secret token in the URL, and rejects requests from web pages that are not on this computer.
// Speaks Streamable HTTP at /mcp/<token> and the older SSE transport at /sse/<token>.
const MCP_PORT = 47821; let mcpSrv = null, mainWin = null; const mcpSse = new Map();
const mcpWin = () => (mainWin && !mainWin.isDestroyed()) ? mainWin : (BrowserWindow.getAllWindows().find(w => !w.isDestroyed() && !w.__cmProgress) || null);
async function mcpRender(js) {
  const w = mcpWin(); if (!w) throw new Error('No Country Motion window is open.');
  let tm; const lim = new Promise((_, rej) => { tm = setTimeout(() => rej(new Error('Country Motion took too long to answer.')), 90000); });
  try { return await Promise.race([w.webContents.executeJavaScript(js, true), lim]); } finally { clearTimeout(tm); }
}
async function mcpManifest() {   // the page may still be loading right after the app starts: wait for it instead of answering with no tools
  for (let i = 0; i < 24; i++) {
    let s = ''; try { s = await mcpRender('window.CMAgent ? window.CMAgent.manifestJSON() : ""'); } catch {}
    if (s) return JSON.parse(s);
    await new Promise(r => setTimeout(r, 500));
  }
  return [];
}
async function mcpHandle(m) {
  if (!m || typeof m !== 'object' || Array.isArray(m)) return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid request' } };
  if (m.id === undefined || m.id === null || !m.method) return null;   // notification or a client reply: nothing to answer
  const ok = (result) => ({ jsonrpc: '2.0', id: m.id, result }), bad = (code, message) => ({ jsonrpc: '2.0', id: m.id, error: { code, message } });
  try {
    switch (m.method) {
      case 'initialize': return ok({ protocolVersion: (m.params && m.params.protocolVersion) || '2025-03-26', capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'country-motion', version: app.getVersion() }, instructions: 'Controls the open Country Motion animation project. Call get_state first, then use the other tools.' });
      case 'ping': return ok({});
      case 'tools/list': return ok({ tools: await mcpManifest() });
      case 'resources/list': return ok({ resources: [] });
      case 'resources/templates/list': return ok({ resourceTemplates: [] });
      case 'prompts/list': return ok({ prompts: [] });
      case 'logging/setLevel': return ok({});
      case 'tools/call': {
        const p = m.params || {};
        if (typeof p.name !== 'string') return bad(-32602, 'Missing tool name');
        const out = String(await mcpRender('window.CMAgent.execJSON(' + JSON.stringify(JSON.stringify({ name: p.name, args: p.arguments || {} })) + ')')).slice(0, 60000);
        return ok(/^Error: /.test(out) ? { content: [{ type: 'text', text: out }], isError: true } : { content: [{ type: 'text', text: out }] });
      }
      default: return bad(-32601, 'Method not found');
    }
  } catch (err) { return ok({ content: [{ type: 'text', text: 'Error: ' + (err && err.message || err) }], isError: true }); }
}
// Small stdio <-> HTTP bridge for MCP clients that only start programs (Claude Desktop). Written to the data folder and run with this app's own Node (ELECTRON_RUN_AS_NODE), so no npx / Node install is needed.
function cmBridge() {
  const http = require('http'), U = new URL(process.env.CM_MCP_URL); let buf = '';
  const out = (o) => process.stdout.write(JSON.stringify(o) + '\n');
  function fwd(line) {
    let m; try { m = JSON.parse(line); } catch { return; }
    const ids = (Array.isArray(m) ? m : [m]).filter(x => x && x.method && x.id != null).map(x => x.id);
    const fail = (msg) => ids.forEach(id => out({ jsonrpc: '2.0', id, error: { code: -32000, message: msg } }));
    const req = http.request({ hostname: U.hostname, port: U.port, path: U.pathname, method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' } }, (res) => {
      let t = ''; res.setEncoding('utf8'); res.on('data', d => t += d);
      res.on('end', () => {
        if (res.statusCode === 202 || !t.trim()) return;
        if (res.statusCode !== 200) return fail('Country Motion answered ' + res.statusCode + '. Check that MCP is on in the app and the config is current.');
        process.stdout.write(t.trim().replace(/\n/g, ' ') + '\n');
      });
    });
    req.on('error', (e) => fail('Country Motion is not reachable. Open the app and turn MCP on. (' + e.message + ')'));
    req.end(line);
  }
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (l) fwd(l); } });
  process.stdin.on('end', () => process.exit(0));
}
function mcpStart(token) {
  return new Promise((resolve) => {
    const http = require('http'), crypto = require('crypto');
    if (mcpSrv) { try { mcpSrv.close(); mcpSrv.closeAllConnections && mcpSrv.closeAllConnections(); } catch {} mcpSrv = null; }
    for (const r of mcpSse.values()) { try { r.end(); } catch {} } mcpSse.clear();
    if (!/^[A-Za-z0-9]{16,64}$/.test(token || '')) return resolve({ ok: false, error: 'Bad token.' });
    const base = 'http://127.0.0.1:' + MCP_PORT;
    const srv = http.createServer((req, res) => {
      const host = String(req.headers.host || ''), origin = req.headers.origin;
      const local = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(origin || '');
      const cors = local ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'POST, GET, DELETE, OPTIONS', 'Access-Control-Expose-Headers': 'Mcp-Session-Id' } : {};
      const send = (code, obj, extra) => { res.writeHead(code, Object.assign({ 'Content-Type': 'application/json' }, cors, extra || {})); res.end(obj === undefined ? '' : JSON.stringify(obj)); };
      if ((origin && !local) || !(host === '127.0.0.1:' + MCP_PORT || host === 'localhost:' + MCP_PORT)) return send(403, { error: 'forbidden' });
      let u; try { u = new URL(req.url, base); } catch { return send(400, { error: 'bad url' }); }
      const parts = u.pathname.split('/').filter(Boolean);
      if (parts.length < 2 || parts[1] !== token || !['mcp', 'sse', 'messages'].includes(parts[0])) return send(404, { error: 'not found' });
      const kind = parts[0];
      if (req.method === 'OPTIONS') return send(204);
      if (kind === 'sse' && req.method === 'GET') {   // older SSE transport: the answers come back down this stream
        const sid = crypto.randomBytes(12).toString('hex');
        res.writeHead(200, Object.assign({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' }, cors));
        res.write('event: endpoint\ndata: ' + base + '/messages/' + token + '?sid=' + sid + '\n\n');
        mcpSse.set(sid, res);
        const ka = setInterval(() => { try { res.write(': ping\n\n'); } catch {} }, 20000);
        req.on('close', () => { clearInterval(ka); mcpSse.delete(sid); });
        return;
      }
      if (req.method !== 'POST' || kind === 'sse') return send(405, { error: 'use POST' }, { Allow: 'POST' });
      let data = ''; req.on('data', d => { data += d; if (data.length > 5e6) req.destroy(); });
      req.on('end', async () => {
        let m; try { m = JSON.parse(data); } catch { return send(400, { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }); }
        const rs = (await Promise.all((Array.isArray(m) ? m : [m]).map(mcpHandle))).filter(Boolean);
        const body = Array.isArray(m) ? (rs.length ? rs : undefined) : rs[0];
        if (kind === 'messages') {
          const s = mcpSse.get(u.searchParams.get('sid'));
          if (!s) return send(404, { error: 'unknown session' });
          send(202); for (const r of rs) { try { s.write('event: message\ndata: ' + JSON.stringify(r) + '\n\n'); } catch {} }
          return;
        }
        if (body === undefined) return send(202);
        const acc = String(req.headers.accept || '');
        if (/text\/event-stream/.test(acc) && !/application\/json|\*\/\*/.test(acc)) {
          res.writeHead(200, Object.assign({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' }, cors));
          return res.end('event: message\ndata: ' + JSON.stringify(body) + '\n\n');
        }
        send(200, body);
      });
    });
    srv.requestTimeout = 0; srv.timeout = 0;
    srv.on('error', (err) => resolve({ ok: false, error: err.code === 'EADDRINUSE' ? 'Port ' + MCP_PORT + ' is already in use (close other copies of Country Motion).' : err.message }));
    srv.listen(MCP_PORT, '127.0.0.1', () => {
      mcpSrv = srv;
      let bridge = '';
      try { fs.mkdirSync(dataDir(), { recursive: true }); bridge = path.join(dataDir(), 'cm-mcp-bridge.js'); fs.writeFileSync(bridge, '(' + cmBridge.toString() + ')();\n'); } catch { bridge = ''; }
      resolve({ ok: true, url: base + '/mcp/' + token, sseUrl: base + '/sse/' + token, exe: process.execPath, bridge });
    });
  });
}
ipcMain.handle('mcp-set', async (e, o) => {
  if (o && o.on) return mcpStart(o.token);
  if (mcpSrv) { try { mcpSrv.close(); } catch {} mcpSrv = null; }
  return { ok: true };
});
ipcMain.handle('set-fullscreen', (e, on) => { const w = BrowserWindow.fromWebContents(e.sender); if (w) w.setFullScreen(!!on); return !!on; });
ipcMain.on('get-fullscreen', (e) => { const w = BrowserWindow.fromWebContents(e.sender); e.returnValue = !!(w && w.isFullScreen()); });
ipcMain.on('quit', () => { app.quit(); });
ipcMain.handle('check-updates', () => updater.checkNow({ manual: true }));
ipcMain.handle('update-pending', () => updater.getPending());
ipcMain.handle('install-update', () => updater.installPending());
ipcMain.on('app-version', (e) => { e.returnValue = app.getVersion(); });
ipcMain.handle('open-folder', () => { fs.mkdirSync(dataDir(), { recursive: true }); return shell.openPath(dataDir()); });

app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

function createWindow() {
  const prefs = readPrefs();
  const win = new BrowserWindow({
    width: 1500, height: 940, minWidth: 900, minHeight: 600,
    fullscreen: prefs.fullscreen !== false,   // full screen by default: no title bar, no menu, covers the taskbar
    autoHideMenuBar: false,
    backgroundColor: '#1d2027', title: 'Country Motion', icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, nodeIntegration: false, sandbox: true,
      backgroundThrottling: false   // keeps video export running at full speed if the window is covered
    }
  });
  mainWin = win;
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
        { label: 'Check for updates…', click: () => updater.checkNow({ manual: true }) },
        { type: 'separator' }, mac ? { role: 'close' } : { role: 'quit' } ] },
      { role: 'editMenu' },
      { label: 'View', submenu: [
        { label: 'Toggle Full Screen (F11)', click: () => { const w = BrowserWindow.getFocusedWindow(); if (w) w.setFullScreen(!w.isFullScreen()); } }, { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'resetZoom' },
        { type: 'separator' }, { role: 'toggleDevTools' } ] },
      { role: 'windowMenu' }
    ]));
    // Microphone for the Animation editor's Voice over. Only our own local page may ask; everything the app already used stays allowed.
    const ownPage = (wc, url) => { try { return /^file:/i.test(url || (wc && wc.getURL && wc.getURL()) || ''); } catch { return false; } };
    session.defaultSession.setPermissionRequestHandler((wc, permission, cb, details) => cb(ownPage(wc, details && details.requestingUrl)));
    session.defaultSession.setPermissionCheckHandler((wc, permission, origin) => ownPage(wc, origin));
    if (mac && systemPreferences.askForMediaAccess) { try { systemPreferences.askForMediaAccess('microphone').catch(() => {}); } catch {} }
    createWindow();
    updater.init();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
