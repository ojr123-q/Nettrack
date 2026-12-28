// Does Endless always end, and how long do different players last?  node test/endless.js
const { Sim, DEEP, nearPath } = require('../js/sim.js'); let bad = 0, good = 0; const ok = (c, n, x) => { if (c) good++; else { bad++; console.log('FAIL', n, x === undefined ? '' : x); } };
function play(seed, nerve, radius, think, slip) { // the same careful finger as test/bot.js, with human slips
  const s = new Sim({ seed, endless: true }); let plan = null, wait = 0, react = 0, steps = 0, n = seed, careless = false; const rnd = () => (n = (n * 1103515245 + 12345) >>> 0 & 0x7fffffff) / 0x7fffffff, why = [];
  while (!s.over && steps++ < 60 * 3600) {
    if (s.state !== 'held') react = 0;
    if (s.state === 'idle' && --wait <= 0) { let best = null; for (const f of s.fish) { const c = { x: Math.min(390 - radius, Math.max(radius, f.x)), y: Math.min(640 - radius, Math.max(radius, f.y)) }; if (s.pikes.some(k => !(k.daze > 0) && !(k.gone > 0) && Math.hypot(k.x - c.x, k.y - c.y) < radius + 44)) continue; const m = s.fish.filter(g => Math.hypot(g.x - c.x, g.y - c.y) < radius * .9).length; if (!best || m > best.n) best = { ...c, n: m }; } if (best) { plan = { ...best, a: 0 }; careless = rnd() < slip; s.down(best.x + radius, best.y); } }
    if (s.state === 'draw') { plan.a += 560 / radius / 60; s.move(plan.x + Math.cos(plan.a) * radius, plan.y + Math.sin(plan.a) * radius); }
    if (s.state === 'held') { const d = Math.min(999, ...s.pikes.filter(k => !(k.daze > 0) && !(k.gone > 0)).map(k => nearPath(s.loop.p, k.x, k.y, true).d)); if (!careless && (d < nerve || s.fuse() < 1.2 || s.loop.t > (nerve > 500 ? .05 : 5))) react++; if (react > 13) { s.up(); wait = think; react = 0; } }
    s.step(); for (const e of s.events) if (e.e === 'snap') { wait = think; why.push(e.why); } s.events.length = 0;
  }
  return { t: s.t, score: s.score, over: s.over, wave: s.wave, why };
}
const f = n => Math.round(n).toLocaleString('en-GB'), clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
{ const s = new Sim({ seed: 5, endless: true }); let i = 0; while (!s.over && i++ < 1e5) s.step(); ok(s.over && s.t > 40 && s.t < 120 && s.score === 0, 'doing nothing ends the run', s.t); }
let last = 0; for (const [who, ...w] of [['nervous beginner', 999, 60, 70, .04], ['casual', 150, 75, 55, .035], ['average', 115, 90, 35, .02], ['skilled', 80, 105, 18, .006], ['perfect machine', 70, 115, 4, 0]]) { const R = Array.from({ length: 30 }, (_, i) => play(i * 7919 + 1, ...w)), by = R.map(r => r.t).sort((a, b) => a - b), why = {}; R.forEach(r => r.why.forEach(x => { why[x] = (why[x] || 0) + 1; })); ok(R.every(r => r.over), who + ': every run ends'); const mid = by[15], sc = R.map(r => r.score).sort((a, b) => a - b)[20]; if (who !== 'nervous beginner') { ok(sc > last, 'better players score more', [who, sc, last]); last = sc; } console.log(`${who}: lasts ${clock(mid)} (${clock(by[3])} to ${clock(by[26])}), ${f(sc)} points, ropes lost to ${JSON.stringify(why)}`); }
{ const a = play(77, 100, 90, 30, .05), b = play(77, 100, 90, 30, .05); ok(a.score === b.score && a.t === b.t, 'the same run plays the same way'); }
{ const a = new Sim({ seed: 9 }), b = new Sim({ seed: 9, endless: true }); ok(a.left === 75 && !a.endless && b.left === DEEP.line, 'the 75 second game is untouched'); }
console.log(`endless: ${good} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
