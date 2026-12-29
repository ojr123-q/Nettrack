// Production web bundle: copies only shipped files into www/ and refuses to build if test hooks or stand-ins leak in.
const fs = require('fs'), path = require('path'), root = path.resolve(__dirname, '..'), out = path.join(root, 'www');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out);
for (const f of ['index.html', 'css', 'js', 'fonts']) fs.cpSync(path.join(root, f), path.join(out, f), { recursive: true });
const app = path.join(out, 'js/app.js'), src = fs.readFileSync(app, 'utf8'), clean = src.split('\n').filter(l => !l.includes('window.__cinch')).join('\n').replace('!window.__hq && ', '');
// version 1.0 has no adverts, and Apple bars dormant features (rule 2.5.19), so their hooks stay out of the store build
const cut = (t, a, b) => { if (!t.includes(a)) { console.error('Build stopped: could not find "' + a.slice(0, 60) + '"'); process.exit(1); } return t.split(a).join(b); };
let shipped = cut(clean, `\${!gift && ad ? '<button class="btn sun" id="r-ad">Continue<small>Watch a short ad</small></button>' : ''}`, ''); shipped = cut(shipped, 'Native.ads()', 'null'); shipped = cut(shipped, "`Double coins<small>+${run.coins}, watch a short ad</small>`", "''");
fs.writeFileSync(app, shipped);
const nat = path.join(out, 'js/native.js'); fs.writeFileSync(nat, fs.readFileSync(nat, 'utf8').replace(/^\/\*[\s\S]*?\*\/\n/, '').replace(/owns\(id\) \{.*\n/, 'owns() { return false; },\n').replace(/ads\(\) \{.*\n/, 'ads() { return null; },\n'));
const all = ['index.html', 'js/app.js', 'js/meta.js', 'js/store.js', 'js/board.js', 'js/native.js', 'js/sim.js', 'js/art.js', 'js/water.js', 'js/audio.js'].map(f => fs.readFileSync(path.join(out, f), 'utf8')).join('\n');
for (const bad of ['CinchAds', 'CinchStore', 'short ad', '__cinch', '__hq', 'test ad', 'Test ad', 'prototype.', 'https://', 'http://']) if (all.replace(/HTMLCanvasElement\.prototype\./g, '').includes(bad)) { console.error('Build stopped: found "' + bad + '"'); process.exit(1); }
for (const f of fs.readdirSync(path.join(out, 'js'))) new (require('vm').Script)(fs.readFileSync(path.join(out, 'js', f), 'utf8'), { filename: f });
for (const f of ['app', 'art', 'meta', 'sim']) { const names = [...fs.readFileSync(path.join(out, `js/${f}.js`), 'utf8').matchAll(/^  (?:async )?(?:function|const|let) (\w+)/gm)].map(m => m[1]), twice = names.find((n, i) => names.indexOf(n) !== i); if (twice) { console.error(`Build stopped: ${f}.js names two things "${twice}"`); process.exit(1); } } // the second would silently replace the first
if (!/SEASON = \{ id: 's1'/.test(all)) { console.error('Build stopped: a new season would take season 1 away from people who paid for it. Let past seasons (S.past) be shown, claimed and owned first, then change this check'); process.exit(1); }
const size = d => fs.readdirSync(d, { withFileTypes: true }).reduce((s, e) => s + (e.isDirectory() ? size(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).size), 0);
console.log(`Built www/ (${Math.round(size(out) / 1024)} KB)`);
