#!/usr/bin/env node
/*
  Country Motion accounts server.
  - No dependencies: just Node 18+ (node server.js).
  - Usernames are unique for everyone (case-insensitive). Emails are unique too.
  - Passwords are hashed with scrypt + a random salt. Plain passwords are never stored or logged.
  - Login gives a random session token (stored only as a SHA-256 hash, expires after 30 days).

  Settings (environment variables):
    PORT                 default 8787
    DATA_FILE            default ./data/users.json
    ALLOW_ORIGIN         default *   (the app sends a Bearer token, not cookies, so * is safe)

  IMPORTANT: run this behind HTTPS (Caddy, nginx, Cloudflare, a host like Render/Fly/Railway...).
  Passwords travel from the app to this server, so never expose it over plain http on the internet.
*/
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = +process.env.PORT || 8787;
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, 'data', 'users.json');
const ALLOW_ORIGIN = process.env.ALLOW_ORIGIN || '*';
const SESSION_MS = 30 * 24 * 3600 * 1000;

/* ---------- rules (kept identical to the app) ---------- */
const RESERVED = new Set(['admin', 'administrator', 'root', 'support', 'moderator', 'mod', 'staff', 'system', 'official',
  'countrymotion', 'country_motion', 'countrymotionofficial', 'anonymous', 'null', 'undefined', 'api', 'help', 'owner']);
function nameError(u) {
  if (typeof u !== 'string') return 'Pick a username.';
  if (u.length < 3) return 'Use at least 3 characters.';
  if (u.length > 20) return 'Use 20 characters or fewer.';
  if (!/^[A-Za-z0-9_]+$/.test(u)) return 'Letters, numbers and underscores only.';
  if (RESERVED.has(u.toLowerCase())) return 'That name is reserved.';
  return '';
}
const emailOK = (e) => typeof e === 'string' && e.length <= 254 && /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/.test(e);
const pwError = (p) => (typeof p !== 'string' || p.length < 8) ? 'Use at least 8 characters.' : p.length > 128 ? 'Use 128 characters or fewer.' : '';

/* ---------- tiny JSON database ---------- */
let db = { users: [], sessions: {} };
try { db = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); } catch { /* first run */ }
db.users = db.users || []; db.sessions = db.sessions || {};
let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    const tmp = DATA_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db));
    fs.renameSync(tmp, DATA_FILE);
  }, 50);
}
function flush() { clearTimeout(saveTimer); fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true }); fs.writeFileSync(DATA_FILE, JSON.stringify(db)); }
const byName = (n) => db.users.find((u) => u.key === String(n).toLowerCase());
const byEmail = (e) => db.users.find((u) => u.email === String(e).toLowerCase());
const publicUser = (u) => ({ uid: u.id, username: u.username, email: u.email, provider: 'password',
  // Sign-ups aren't email-verified, so the server never grants admin from an email address alone
  // (anyone could register an admin's email otherwise). Admin tools are available in "this computer only" mode.
  isAdmin: false });

/* ---------- crypto ---------- */
const scrypt = (pw, salt) => new Promise((res, rej) => crypto.scrypt(pw, salt, 64, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? rej(e) : res(k))));
async function makePass(pw) { const salt = crypto.randomBytes(16); return { salt: salt.toString('base64'), hash: (await scrypt(pw, salt)).toString('base64') }; }
async function checkPass(pw, rec) {
  if (!rec) { await scrypt(pw, Buffer.alloc(16)); return false; }        // keep timing similar when the user doesn't exist
  const h = await scrypt(pw, Buffer.from(rec.salt, 'base64'));
  const want = Buffer.from(rec.hash, 'base64');
  return want.length === h.length && crypto.timingSafeEqual(want, h);
}
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
function newSession(uid) {
  const token = crypto.randomBytes(32).toString('base64url');
  db.sessions[sha(token)] = { uid, exp: Date.now() + SESSION_MS };
  save();
  return token;
}
function authed(req) {
  const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
  if (!m) return null;
  const s = db.sessions[sha(m[1])];
  if (!s || s.exp < Date.now()) return null;
  return db.users.find((u) => u.id === s.uid) || null;
}
setInterval(() => { const now = Date.now(); for (const k in db.sessions) if (db.sessions[k].exp < now) delete db.sessions[k]; save(); }, 3600e3).unref();

/* ---------- rate limiting (per IP) ---------- */
const hits = new Map();
function limited(ip, bucket, max, windowMs) {
  const k = bucket + '|' + ip, now = Date.now();
  let h = hits.get(k);
  if (!h || h.reset < now) { h = { n: 0, reset: now + windowMs }; hits.set(k, h); }
  return ++h.n > max;
}
setInterval(() => { const now = Date.now(); for (const [k, h] of hits) if (h.reset < now) hits.delete(k); }, 60e3).unref();

/* ---------- http helpers ---------- */
function httpErr(status, message, field) { const e = new Error(message); e.status = status; e.field = field; return e; }
function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': ALLOW_ORIGIN, 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' });
  res.end(JSON.stringify(body));
}
function readBody(req) {
  return new Promise((res, rej) => {
    let n = 0; const chunks = [];
    req.on('data', (c) => { n += c.length; if (n > 20000) { rej(httpErr(413, 'Too much data.')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { res(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch { rej(httpErr(400, 'Bad request.')); } });
    req.on('error', rej);
  });
}

/* ---------- routes ---------- */
async function createUser({ email, username, pass }) {
  if (byName(username)) throw httpErr(409, 'That username is already taken.', 'username');
  if (byEmail(email)) throw httpErr(409, 'There is already an account with that email. Try signing in.', 'email');
  const u = { id: 'u' + crypto.randomBytes(9).toString('base64url'), username, key: username.toLowerCase(), email: email.toLowerCase(), pass: pass || null, created: Date.now() };
  db.users.push(u); save();
  return u;
}
const routes = {
  'GET /api/username-available': async (req, res, url) => {
    const u = url.searchParams.get('u') || '';
    const err = nameError(u);
    if (err) return send(res, 200, { available: false, reason: err });
    return send(res, 200, byName(u) ? { available: false, reason: 'taken' } : { available: true });
  },
  'POST /api/signup': async (req, res) => {
    const { email, username, password } = await readBody(req);
    if (!emailOK(email)) throw httpErr(400, 'That email does not look right.', 'email');
    const ne = nameError(username); if (ne) throw httpErr(400, ne, 'username');
    const pe = pwError(password); if (pe) throw httpErr(400, pe, 'password');
    if (byName(username)) throw httpErr(409, 'That username is already taken.', 'username');
    if (byEmail(email)) throw httpErr(409, 'There is already an account with that email. Try signing in.', 'email');
    const pass = await makePass(password);
    const u = await createUser({ email, username, pass });      // re-checks uniqueness after the slow hash
    return send(res, 200, { token: newSession(u.id), user: publicUser(u) });
  },
  'POST /api/login': async (req, res) => {
    const { id, password } = await readBody(req);
    if (typeof id !== 'string' || typeof password !== 'string' || id.length > 254) throw httpErr(400, 'Bad request.');
    const u = id.includes('@') ? byEmail(id.trim()) : byName(id.trim());
    const ok = await checkPass(password, u && u.pass);
    if (!u || !ok) throw httpErr(401, 'Wrong email/username or password.');
    return send(res, 200, { token: newSession(u.id), user: publicUser(u) });
  },
  'GET /api/me': async (req, res) => {
    const u = authed(req); if (!u) throw httpErr(401, 'Please sign in again.');
    return send(res, 200, { user: publicUser(u) });
  },
  'POST /api/logout': async (req, res) => {
    const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
    if (m) { delete db.sessions[sha(m[1])]; save(); }
    return send(res, 200, { ok: true });
  },
};
const LIMITS = { '/api/login': [10, 60e3], '/api/signup': [8, 60e3], '/api/username-available': [90, 60e3] };

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === 'OPTIONS') return send(res, 204, {});
    const url = new URL(req.url, 'http://x');
    const route = routes[req.method + ' ' + url.pathname];
    if (!route) return send(res, 404, { error: 'Not found.' });
    const lim = LIMITS[url.pathname];
    const ip = req.headers['x-forwarded-for'] ? String(req.headers['x-forwarded-for']).split(',')[0].trim() : req.socket.remoteAddress;
    if (lim && limited(ip, url.pathname, lim[0], lim[1])) return send(res, 429, { error: 'Too many tries. Wait a minute and try again.' });
    await route(req, res, url);
  } catch (e) {
    if (e.status) return send(res, e.status, { error: e.message, field: e.field });
    console.error('Server error:', e);
    send(res, 500, { error: 'Something went wrong on our side.' });
  }
});
if (require.main === module) {
  server.listen(PORT, () => console.log(`Country Motion accounts server on http://localhost:${PORT}` ));
  const bye = () => { flush(); process.exit(0); };
  process.on('SIGINT', bye); process.on('SIGTERM', bye);
}
module.exports = { server, flush };
