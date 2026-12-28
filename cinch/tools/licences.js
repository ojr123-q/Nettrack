// Gathers the notices of everything shipped in the app into js/licences.js.  node tools/licences.js
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), at = f => fs.readFileSync(path.join(root, f), 'utf8').trim(), deps = Object.keys(JSON.parse(at('package.json')).dependencies).concat('@capacitor/synapse');
const v = d => JSON.parse(at(`node_modules/${d}/package.json`)), file = d => at(`node_modules/${d}/` + fs.readdirSync(path.join(root, 'node_modules', d)).find(f => /^licen[sc]e/i.test(f))), out = [], by = {};
for (const d of deps) if (d !== '@capgo/native-purchases') (by[file(d)] = by[file(d)] || []).push(`${d} ${v(d).version}`);
for (const t in by) out.push(by[t].join('\n') + '\n\n' + t);
const p = v('@capgo/native-purchases'); if (p.license !== 'MPL-2.0') throw new Error('check the purchase plugin licence');
out.push(`@capgo/native-purchases ${p.version}\n\nUsed unchanged under the Mozilla Public License 2.0. Its source code is free to download at github.com/Cap-go/capacitor-native-purchases (version ${p.version}). The licence is at mozilla.org/MPL/2.0.`);
out.push('Android only: AndroidX libraries, copyright The Android Open Source Project, under the Apache License 2.0. You may obtain a copy at apache.org/licenses/LICENSE-2.0. They are distributed on an "as is" basis, without warranties or conditions of any kind.');
const f = ['Outfit', 'Chango'].map(n => at(`fonts/LICENSE-${n}.txt`)); out.push(...f.map((t, i) => `${['Outfit', 'Chango'][i]} font\n\n${t}`));
fs.writeFileSync(path.join(root, 'js/licences.js'), '/* Made by tools/licences.js */\nwindow.Licences = ' + JSON.stringify('Lassofish is built with these. Thank you to the people who made them.\n\n' + out.join('\n\n----------\n\n')) + ';\n'); console.log(deps.length + ' packages, 2 fonts, ' + fs.statSync(path.join(root, 'js/licences.js')).size + ' bytes');
