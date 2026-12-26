// Balance bots: play many seeds with different nerve levels. node cinch/test/bot.js
const { Sim, nearPath } = require('../js/sim.js');
function play(seed, nerve, radius, think, twist) {
  const s = new Sim({ seed, twist }); let plan = null, wait = 0, steps = 0, react = 0;
  while (!s.over && steps++ < 60 * 200) {
    if (s.state !== 'held') react = 0;
    if (s.state === 'idle' && --wait <= 0) {
      let best = null;
      for (const f of s.fish) {
        const c = { x: Math.min(390 - radius, Math.max(radius, f.x)), y: Math.min(640 - radius, Math.max(radius, f.y)) };
        if (s.pikes.some(k => !(k.daze > 0) && !(k.gone > 0) && Math.hypot(k.x - c.x, k.y - c.y) < radius + 40)) continue;
        const n = s.fish.filter(g => Math.hypot(g.x - c.x, g.y - c.y) < radius * .9).length;
        if (!best || n > best.n) best = { ...c, n };
      }
      if (best) { plan = { ...best, a: 0 }; s.down(best.x + radius, best.y); }
    }
    if (s.state === 'draw') { plan.a += 650 / radius / 60; s.move(plan.x + Math.cos(plan.a) * radius, plan.y + Math.sin(plan.a) * radius); }
    if (s.state === 'held') {
      const d = Math.min(999, ...s.pikes.filter(k => !(k.daze > 0) && !(k.gone > 0)).map(k => nearPath(s.loop.p, k.x, k.y, true).d));
      if (d < nerve || s.fuse() < 1.2 || s.loop.t > (nerve > 500 ? .05 : 6)) react++;
      if (react > (nerve > 500 ? 1 : 13)) { s.up(); wait = think; react = 0; } // 13 ticks = ~220 ms human reaction
    }
    s.step();
    if (s.events.some(e => e.e === 'snap')) wait = think;
    s.events.length = 0;
  }
  return s;
}
module.exports = play;
const tw = process.argv[2];
if (require.main === module) for (const [name, nerve, r, think] of [['timid small', 999, 60, 25], ['timid big', 999, 120, 25], ['cautious', 120, 110, 30], ['good', 80, 110, 30], ['bold', 60, 110, 30], ['reckless', 30, 115, 30], ['slow novice', 100, 80, 80]]) {
  const N = 40, a = []; for (let i = 0; i < N; i++) a.push(play(i * 7919 + 1, nerve, r, think, tw));
  const m = f => (a.reduce((s, x) => s + f(x), 0) / N);
  console.log(name.padEnd(12), 'score', m(x => x.score).toFixed(0).padStart(6), 'loops', m(x => x.banks.length).toFixed(1), 'avgBest', m(x => x.stats.best).toFixed(1), 'snaps', m(x => x.stats.snaps).toFixed(2), 'secs', m(x => x.t).toFixed(0), 'died%', (100 * m(x => x.ropes <= 0 ? 1 : 0)).toFixed(0), 'close', m(x => x.stats.close).toFixed(1), 'pike', m(x => x.stats.pike).toFixed(1), 'maxT', Math.max(...a.map(x => x.t)).toFixed(0));
}
