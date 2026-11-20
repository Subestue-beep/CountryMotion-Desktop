// Pure helpers for the updater (no Electron here, so they can be tested with plain node).
'use strict';

// "1.13.9", "v1.13.9", "1_13_9", "Country-Motion-Setup-1.12.0.zip" -> [1,13,9]
function parseVersion(s) {
  const m = String(s == null ? '' : s).match(/(\d+)[._-](\d+)[._-](\d+)/) || String(s).match(/^v?(\d+)\.(\d+)$/);
  if (!m) return null;
  return [+m[1], +m[2], +(m[3] || 0)];
}
function compareVersions(a, b) {
  const x = parseVersion(a), y = parseVersion(b);
  if (!x || !y) return 0;
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i] ? 1 : -1;
  return 0;
}
const isNewer = (remote, local) => compareVersions(remote, local) > 0;

const pick = (o, keys) => { for (const k of keys) if (o && o[k] != null && o[k] !== '') return o[k]; return ''; };

function normalizeEntry(e) {
  if (!e || typeof e !== 'object') return null;
  const url = String(pick(e, ['url', 'file_url', 'fileUrl', 'download_url', 'downloadUrl', 'href', 'link']));
  const fileName = String(pick(e, ['file_name', 'fileName', 'filename', 'name']));
  const version = String(pick(e, ['version', 'v', 'tag', 'tag_name'])) || String((parseVersion(fileName) || parseVersion(url) || []).join('.'));
  if (!url || !parseVersion(version)) return null;
  return {
    version: parseVersion(version).join('.'),
    url,
    notes: String(pick(e, ['notes', 'release_notes', 'releaseNotes', 'changelog', 'description'])),
    sha512: String(pick(e, ['sha512', 'checksum'])),
    sha256: String(pick(e, ['sha256'])),
    platform: String(pick(e, ['platform', 'os'])).toLowerCase()
  };
}

// Accepts any of:
//   { version, url, notes?, sha512? }
//   { windows: {version,url,...}, mac: {...} }
//   [ {version, file_url, platform, ...}, ... ]          (e.g. a list of builds)
//   { builds|items|data|records|results: [ ... ] }
// Returns the newest build for the given platform ('win' | 'mac' | 'linux'), or null.
// A GitHub release ( /repos/OWNER/REPO/releases/latest ) -> one entry per installable asset.
function fromGithubRelease(rel, platform, arch) {
  if (!rel || rel.draft || rel.prerelease) return [];
  const version = parseVersion(rel.tag_name || rel.name);
  if (!version) return [];
  const assets = (rel.assets || []).filter(a => a && a.browser_download_url && !/\.(blockmap|yml|yaml|txt|sig|asc)$/i.test(a.name || ''));
  const osOf = (n) => /\.dmg$|mac|darwin|osx/i.test(n) ? 'mac' : /\.(appimage|deb|rpm)$|linux/i.test(n) ? 'linux' : 'win';
  const score = (a) => {
    const n = String(a.name || '').toLowerCase(); let sc = 0;
    if (/setup|install/.test(n)) sc += 10;
    if (/portable/.test(n)) sc -= 20;
    if (/\.exe$/.test(n) && !/setup|install/.test(n)) sc -= 5;      // a bare exe that isn't "Setup" is probably the portable one
    if (platform === 'mac') sc += (/arm64/.test(n) === (arch === 'arm64')) ? 5 : -5;
    return sc;
  };
  return assets.filter(a => osOf(a.name || '') === platform).sort((a, b) => score(b) - score(a)).map(a => ({
    version: version.join('.'), url: a.browser_download_url, notes: String(rel.body || ''),
    sha512: '', sha256: /^sha256:/i.test(a.digest || '') ? a.digest.slice(7) : '', platform
  }));
}

function pickLatest(feed, platform, arch) {
  let list = [];
  if (feed && !Array.isArray(feed) && feed.tag_name && Array.isArray(feed.assets)) return fromGithubRelease(feed, platform, arch)[0] || null;
  if (Array.isArray(feed)) list = feed;
  else if (feed && typeof feed === 'object') {
    const arr = ['builds', 'items', 'data', 'records', 'results', 'downloads'].map(k => feed[k]).find(Array.isArray);
    if (arr) list = arr;
    else {
      const key = { win: 'windows', mac: 'mac', linux: 'linux' }[platform];
      const direct = (key && feed[key]) || (feed.win32 && platform === 'win' ? feed.win32 : null);
      list = direct ? [direct] : [feed];
    }
  }
  const want = { win: /win/, mac: /mac|darwin|osx/, linux: /linux/ }[platform] || /./;
  const cands = list.map(normalizeEntry).filter(Boolean)
    .filter(e => !e.platform || want.test(e.platform));
  cands.sort((a, b) => compareVersions(b.version, a.version));
  return cands[0] || null;
}

module.exports = { fromGithubRelease, parseVersion, compareVersions, isNewer, pickLatest, normalizeEntry };
