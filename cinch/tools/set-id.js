// Changes the app ID everywhere at once.  npm run set-id -- com.yourname.lassofish
const fs = require('fs'), path = require('path'), root = path.resolve(__dirname, '..'), id = process.argv[2] || '';
if (!/^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*){1,}$/.test(id) || id.startsWith('com.example')) { console.error('Give an ID you own, in lower case, such as com.yourname.lassofish'); process.exit(1); }
const cfg = path.join(root, 'capacitor.config.json'), old = JSON.parse(fs.readFileSync(cfg, 'utf8')).appId, base = path.join(root, 'android/app/src/main/java');
if (old === id) { console.log('Already ' + id); process.exit(0); }
const files = ['capacitor.config.json', 'android/app/build.gradle', 'android/app/src/main/res/values/strings.xml', 'ios/App/App.xcodeproj/project.pbxproj', `android/app/src/main/java/${old.replace(/\./g, '/')}/MainActivity.java`, `android/app/src/main/java/${old.replace(/\./g, '/')}/ScoresPlugin.java`];
for (const f of files) { const p = path.join(root, f), s = fs.readFileSync(p, 'utf8'), n = s.split(old).length - 1; if (!n) { console.error('Expected the old ID in ' + f + '. Nothing more was changed.'); process.exit(1); } fs.writeFileSync(p, s.split(old).join(id)); console.log(`${f}: ${n}`); }
const from = path.join(base, ...old.split('.'), 'MainActivity.java'), to = path.join(base, ...id.split('.')); fs.mkdirSync(to, { recursive: true }); for (const j of ['MainActivity.java', 'ScoresPlugin.java']) fs.renameSync(path.join(path.dirname(from), j), path.join(to, j));
for (let d = path.dirname(from); d !== base && !fs.readdirSync(d).length; d = path.dirname(d)) fs.rmdirSync(d);
console.log(`App ID is now ${id}. Run npm run sync next.`);
