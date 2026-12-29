// How long do ropes and the collection take? Simulated people, not measured ones.  node test/economy.js [casual|average|skilled]
const { Sim, SPECIES: ALL, TIERS, POND, nearPath } = require('../js/sim.js'), SPECIES = ALL.filter(q => !['firemouth', 'coelacanth'].includes(q.id)), FREE = POND.filter(p => !['ruins', 'volcano'].includes(p.id)); // the free ponds, and the 34 fish that live in them
const src = require('fs').readFileSync(__dirname + '/../js/app.js', 'utf8'), list = n => JSON.parse(src.match(new RegExp(n + ' = (\\[[\\d, ]+\\])'))[1]), FIND = list('FIND'), CATCH = list('CATCH'), SETS = list('SETS');
global.window = global; global.Cinch = require('../js/sim.js'); global.document = { createElement: () => ({}) }; require('../js/art.js'); const ROPES = global.Art.ROPES.filter(r => r.price !== undefined).sort((a, b) => a.price - b.price); // only what coins can buy
// think: pause between loops. nerve: how close a pike may come. hold: longest hold. slip: chance per loop of holding far too long
const WHO = { casual: { r: 62, think: 210, nerve: 150, hold: 1.2, slip: .16, daily: 8 }, average: { r: 80, think: 120, nerve: 115, hold: 2.6, slip: .09, daily: 12 }, skilled: { r: 104, think: 45, nerve: 78, hold: 5, slip: .03, daily: 15 } };
function run(seed, w, i) {
  const s = new Sim({ seed, pond: FREE[i % 8].id }); let wait = 60, plan, max = 0, n = seed, got = []; const rnd = () => (n = (n * 1103515245 + 12345) >>> 0 & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; !s.over && i < 9000; i++) {
    if (s.state === 'idle' && --wait <= 0) {
      let b; for (const f of s.fish) { const x = Math.min(390 - w.r, Math.max(w.r, f.x)), y = Math.min(640 - w.r, Math.max(w.r, f.y)); if (s.pikes.some(k => Math.hypot(k.x - x, k.y - y) < w.r + 40)) continue; const v = s.fish.reduce((a, g) => a + (Math.hypot(g.x - x, g.y - y) < w.r * .85 ? (g.wild ? 9 : g.gold ? 3 : 1) : 0), 0); if (!b || v > b.v) b = { x, y, v }; }
      if (b) { plan = { ...b, a: 0 }; max = rnd() < w.slip ? 99 : w.hold * (.6 + rnd() * .8); s.down(b.x + w.r, b.y); } else wait = 20;
    }
    if (s.state === 'draw') { plan.a += 430 / w.r / 60; s.move(plan.x + Math.cos(plan.a) * w.r, plan.y + Math.sin(plan.a) * w.r); }
    if (s.state === 'held') { const d = Math.min(999, ...s.pikes.filter(k => !(k.daze > 0) && !(k.gone > 0)).map(k => nearPath(s.loop.p, k.x, k.y, true).d)); if (s.loop.t > max || (max < 90 && (d < w.nerve || s.fuse() < 1.2))) { s.up(); wait = w.think * (.6 + rnd() * .8); } }
    s.step(); for (const e of s.events) { if (e.e === 'bank') got.push(...e.fish.map(f => f.sid)); if (e.e === 'snap') wait = w.think; } s.events.length = 0;
  }
  return { score: s.score, gold: s.stats.gold, secs: s.t, got };
}
const ONCE = 25000; // pass levels, pond goals, trial stars and most awards: about 32,000 coins in all, of which this many are assumed to arrive evenly over the first 300 runs
const f = n => Math.round(n).toLocaleString('en-GB');
for (const [name, w] of Object.entries(WHO).filter(([n]) => !process.argv[2] || n === process.argv[2])) {
  const N = 200, R = Array.from({ length: N }, (_, i) => run(i * 7919 + 11, w, i)), avg = q => R.reduce((a, r) => a + q(r), 0) / N, tiers = TIERS.map((_, t) => avg(r => r.got.filter(i => ALL[i].tier === t).length)) , all = (tiers[5] = tiers[4] * TIERS[5].odds / TIERS[4].odds, tiers).reduce((a, b) => a + b);
  const mins = (avg(r => r.secs) + 25) / 60; // a third of the dares and dailies on a normal day. Visits, weekly missions and awards are added below
  console.log(`\n${name}: score ${f(avg(r => r.score))}, ${f(all)} fish a run, ${mins.toFixed(1)} min a run with menus`);
  console.log('  caught: ' + TIERS.map((t, i) => `${t.name} ${(tiers[i] / all * 100).toFixed(2)}%`).join(', ') + `\n  runs for each: Legendary 1 in ${(1 / tiers[4]).toFixed(1)}, Mythic 1 in ${(1 / tiers[5]).toFixed(0)}`);
  const base = r => Math.min(300, Math.sqrt(r.score) * .5) + r.gold * 10;
  const lives = Array.from({ length: 41 }, () => {
  let coins = 0, runs = Math.floor(Math.random() * 1000), start = runs, own = 0, dex = new Set(), sets = {}, marks = [], half = 0, full = 0, one = 0, five = 0, seen = 0; 
  while ((own < ROPES.length - 1 || !full || !half) && runs - start < 30000) {
    const r = R[(runs * 7 + Math.floor(runs / N) * 13) % N]; runs++; coins += base(r) + (runs % w.daily === 0 ? 80 + 70 + 3 * 200 / 7 * .7 : 0) + (seen++ && seen % 30 === 0 && seen < 300 ? 250 : 0) + (runs - start < 26 ? 38 : 8) + (runs - start <= 300 ? ONCE / 300 : 0);
    // everything up to epic comes from the runs themselves; the sample is too small for the top two, so those are rolled at the measured rate
    const got = r.got.filter(q => ALL[q].tier < 4); for (const t of [4, 5]) { const l = SPECIES.filter(q => q.tier === t); let n = tiers[t]; for (n = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); n--;) got.push(l[Math.floor(Math.random() * l.length)].i); }
    for (const x of got) { const q = ALL[x], t = q.tier; coins += CATCH[t] * .9; if (!dex.has(q.id)) { dex.add(q.id); coins += FIND[t]; if (!sets[t] && SPECIES.every(z => z.tier !== t || dex.has(z.id))) { sets[t] = 1; coins += SETS[t]; } } }
    if (runs - start === 1) one = dex.size; if (runs - start === 5) five = dex.size;
    if (!half && dex.size >= 20) half = runs - start; if (!full && dex.size === SPECIES.length) full = runs - start;
    while (own < ROPES.length - 1 && coins >= ROPES[own + 1].price) { own++; coins -= ROPES[own].price; marks.push(runs - start); }
  }
  return [...marks, half, full, one, five]; });
  const mid = i => lives.map(l => l[i]).sort((a, b) => a - b)[20], hrs = n => `${f(n)} runs, ${(n * mins / 60).toFixed(1)} h`, K = ROPES.length - 1;
  console.log('  coins a run: ' + f(avg(base)) + ' before extras\n  ropes, buying in order (middle of 41 lives): ' + ROPES.slice(1).map((r, i) => `${r.name} ${hrs(mid(i))}`).join(' | ') + `\n  collection: ${mid(K + 2)} fish after 1 run, ${mid(K + 3)} after 5, 20 after ${mid(K)} runs, all ${SPECIES.length} after ${hrs(mid(K + 1))}`);
}
