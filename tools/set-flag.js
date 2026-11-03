// Put your own image on a countryball flag.
// Usage:  node tools/set-flag.js "Canada" path/to/canada.png
//         node tools/set-flag.js --list
// Name must match the in-app name exactly (use --list). Works with png/jpg/webp/svg.
// The image is stretched over the whole ball (same as the app's "Stretch" option).
const fs = require('fs'), path = require('path');
const file = path.join(__dirname, '..', 'app', 'index.html');
let s = fs.readFileSync(file, 'utf8');
const A = '/*FLAGIMG-START (real flag images; edit with tools/set-flag.js)*/const FLAGIMG=';
const a = s.indexOf(A), b = s.indexOf(';/*FLAGIMG-END*/');
if (a < 0 || b < 0) { console.error('FLAGIMG block not found in app/index.html'); process.exit(1); }
const map = JSON.parse(s.slice(a + A.length, b));
const [name, img] = process.argv.slice(2);
if (name === '--list' || !name) { console.log(Object.keys(map).sort().join('\n')); process.exit(0); }
if (!map[name]) { console.error('Unknown flag "' + name + '". Run with --list to see names.'); process.exit(1); }
if (!img || !fs.existsSync(img)) { console.error('Image file not found: ' + img); process.exit(1); }
const ext = path.extname(img).slice(1).toLowerCase();
const mime = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml', gif: 'image/gif' }[ext];
if (!mime) { console.error('Use png, jpg, webp, svg or gif.'); process.exit(1); }
map[name] = 'data:' + mime + ';base64,' + fs.readFileSync(img).toString('base64');
s = s.slice(0, a + A.length) + JSON.stringify(map) + s.slice(b);
fs.writeFileSync(file, s);
console.log('Updated "' + name + '". Restart the app to see it.');
