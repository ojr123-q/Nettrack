// Some of the screen tests, three at a time.  node test/part.js tutorial fixed ponds
const cp = require('child_process'), q = process.argv.slice(2); let bad = 0;
Promise.all([0, 1, 2].map(async () => { while (q.length) { const t = q.shift(); await new Promise(r => cp.execFile('node', [__dirname + '/e2e.js', '', t], (e, o) => { if (e) bad++; console.log(e ? 'FAIL' : 'ok', t, o.trim().slice(0, 1500)); r(); })); } })).then(() => process.exit(bad ? 1 : 0));
