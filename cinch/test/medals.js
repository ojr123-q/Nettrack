// Works out bronze, silver and gold for every daily rule in every pond.  node test/medals.js [write]   (about a minute; uses 3 cores)
const { play, C } = require('./hands.js'), fs = require('fs'), cp = require('child_process'), K = Object.keys(C.TWISTS), N = 14, part = process.argv[2];
const nice = n => { if (n < 20) return Math.max(1, Math.round(n)); const p = 10 ** (Math.floor(Math.log10(n)) - 1); return Math.round(n / p) * p; };
if (/^\d$/.test(part)) { const out = {}; K.forEach((k, i) => C.POND.forEach((p, j) => { if ((i * 10 + j) % 3 !== +part) return; const a = []; for (let n = 0; n < N; n++) a.push(play(n * 104729 + 7, k === 'colours' ? { t: 0 } : n % 2 ? { near: 85 } : { k: 4 }, k === 'colours' ? [48, 60][n % 2] : 85, 50, 420, { twist: k, pond: p.id }).tally()); a.sort((x, y) => x - y); out[k + ':' + j] = [a[N * .2 | 0], a[N * .5 | 0], a[N * .85 | 0]]; })); console.log(JSON.stringify(out)); }
else Promise.all([0, 1, 2].map(i => new Promise(y => cp.execFile(process.execPath, [__filename, String(i)], { maxBuffer: 1e7 }, (e, o) => y(JSON.parse(o)))))).then(l => {
  const all = Object.assign({}, ...l), M = {}; const SET = { rodeo: [2, 4, 6], colours: [4000, 10000, 20000] }; // two that this bot does not know how to play well, set from bots that chase dazed pike and hold one-colour loops
  for (const k of K) M[k] = SET[k] ? C.POND.map(() => SET[k]) : C.POND.map((p, j) => { const [a, b, c] = all[k + ':' + j], z = nice(Math.max(1, a * .7)), y = Math.max(z + 1, nice(b * .9)); return [z, y, Math.max(y + 1, nice(c))]; });
  for (const k of K) console.log(k.padEnd(8), M[k].map(q => q.join('/')).join('  '));
  if (part === 'write') { const f = __dirname + '/../js/sim.js', s = fs.readFileSync(f, 'utf8'); fs.writeFileSync(f, s.replace(/const MEDALS = .*;\n/, `const MEDALS = ${JSON.stringify(M)};\n`)); console.log('written'); }
});
