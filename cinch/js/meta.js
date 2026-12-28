/* Everything a player works towards between runs: the season pass, visits, weekly missions and awards.
   Pure rules over the save object, no DOM, so test/meta.js can check every one of them. */
(function (root) {
  'use strict';
  /* ---- the season. start is set for each release with: npm run set-season -- 2027-03-01
     Empty means no countdown is shown. A pass that has been bought can always be finished: it never expires. */
  const SEASON = { id: 's1', name: 'First Cast', start: '', days: 30, levels: 30, step: 800, product: 'lassofish_season1_pass' };
  const DAY = 864e5, dayOf = ms => Math.floor(ms / DAY), rope = id => ({ t: 'rope', id }), pond = id => ({ t: 'pond', id }), print = id => ({ t: 'print', id }), coins = n => ({ t: 'coins', n });
  // Premium holds looks only: no coins, because coins can buy a continue and a continue can raise a score
  const PREMIUM = [rope('sail'), rope('cork'), rope('spine'), print('waves'), rope('beach'), rope('ladder'), rope('shell'), print('check'), rope('button'), rope('pearl'), rope('allsorts'),
    print('scales'), rope('zip'), rope('bolt'), rope('chevron'), pond('volcano'), rope('scale'), print('stars'), rope('feather'), print('sweets'),
    rope('honey'), rope('peacock'), print('tiles'), rope('rune'), rope('lava'), print('petals'), pond('ruins'), rope('frost'), print('gold'), rope('aurora')];
  const FREE = [50, 25, 60, 25, 80, print('dots'), 25, 100, 30, rope('daisy'), 30, 120, 30, 120, 30, 150, 30, print('knots'), 40, 200, 40, 200, 40, 250, 40, 250, 50, 300, 50, 1000].map(o => typeof o === 'number' ? coins(o) : o);
  const PRINTS = [['plain', 'Plain'], ['dots', 'Bubbles'], ['knots', 'Knots'], ['waves', 'Waves'], ['check', 'Picnic'], ['scales', 'Scales'], ['stars', 'Night Sky'], ['sweets', 'Candy'], ['tiles', 'Tiles'], ['petals', 'Petals'], ['gold', 'Gold Leaf']].map(([id, name]) => ({ id, name }));
  const levelOf = xp => Math.min(SEASON.levels, 1 + Math.floor(xp / SEASON.step));
  function season(now) { // before the start date is set, or before it arrives, there is nothing to count down to
    const a = Date.parse(SEASON.start); if (!Number.isFinite(a)) return { left: null, over: false }; const left = Math.ceil((a + SEASON.days * DAY - now) / DAY); return now < a ? { left: null, over: false } : { left: Math.max(0, left), over: left <= 0 };
  }
  // a run always moves the pass, and a better run moves it a little more
  const runXp = (score, daily) => score > 0 ? 40 + Math.min(60, Math.round(Math.sqrt(score) * .3)) + (daily ? 100 : 0) : 0;
  const GOAL_XP = 120, WEEK_XP = 500, VISIT_XP = 250; // turning up counts, so someone who plays a little still gets through the pass

  /* ---- visits: a reward for each day you come, in order. A missed day costs nothing ---- */
  const BASE = [30, 40, 50, 60, 80, 100, 200];
  function visit(n) { // n: visits already claimed
    const i = n % 7, round = Math.min(4, Math.floor(n / 7)); return n === 13 ? { ...rope('bunting'), n: 0 } : coins(Math.round(BASE[i] * (1 + round * .25) / 5) * 5);
  }
  const canVisit = (S, now) => dayOf(now) > S.visit.day || S.visit.day - dayOf(now) > 7; // the second half forgives a clock that was once badly wrong

  /* ---- five missions a week, chosen by the week so friends share them, then kept in the save ---- */
  const MISSIONS = [
    ['runs', 12, 'Finish 12 runs'], ['fish', 700, 'Catch 700 fish'], ['score', 250000, 'Score 250,000 in total'], ['rare', 6, 'Catch 6 rare fish or better'], ['close', 15, 'Make 15 close calls'], ['big', 30, 'Bank 30 loops of 8 or more'],
    ['match', 15, 'Bank 15 one-colour loops'], ['gold', 15, 'Catch 15 golden koi'], ['pike', 5, 'Loop 5 dazed pike'], ['daily', 3, 'Finish 3 daily ponds'], ['deep', 3, 'Finish 3 endless runs'], ['ponds', 3, 'Fish in 3 different ponds', S => S.xp >= 1750], ['ropes', 3, 'Fish with 3 different ropes', S => S.ropes.length > 2]
  ].map(([k, need, text, when]) => ({ k, need, text, when })), PAY = 120;
  const weekId = now => Math.floor((dayOf(now) + 3) / 7);
  function mission(S, now, rnd) { // rnd: a seeded dice maker
    const id = weekId(now), M = S.jobs; if (M.id !== id) {
      const pool = MISSIONS.filter(m => !m.when || m.when(S)), q = rnd('jobs|' + id), pick = []; while (pick.length < 5) pick.push(pool.splice(Math.floor(q() * pool.length), 1)[0].k);
      const late = M.k.filter((k, i) => { const m = MISSIONS.find(o => o.k === k); return m && !M.done[i] && M.n[i] >= m.need; }).length; S.coins += late * PAY; S.pass.xp += late * WEEK_XP; // finished but not claimed: paid when the week turns, never lost
      S.jobs = { late, id, k: pick, n: [0, 0, 0, 0, 0], done: [0, 0, 0, 0, 0], ponds: [], ropes: [] };
    }
    return S.jobs.k.map((k, i) => { const m = MISSIONS.find(o => o.k === k); return { ...m, i, got: Math.min(m.need, S.jobs.n[i]), done: !!S.jobs.done[i] }; });
  }
  function missionStep(S, r) { // r: one finished run
    const J = S.jobs, add = (l, v) => { if (v && !l.includes(v)) l.push(v); return l.length; }; if (!(r.score > 0)) return;
    J.k.forEach((k, i) => { J.n[i] = k === 'ponds' ? add(J.ponds, r.pond) : k === 'ropes' ? add(J.ropes, r.rope) : k === 'runs' ? J.n[i] + (r.full ? 1 : 0) : k === 'score' ? J.n[i] + r.score : k === 'daily' ? J.n[i] + (r.daily ? 1 : 0) : k === 'deep' ? J.n[i] + (r.deep && r.full ? 1 : 0) : k === 'rare' ? J.n[i] + (r.rare || 0) : J.n[i] + (r.st[k] || 0); });
  }

  /* ---- awards: long goals that are always in sight. Each says what it counts and what it pays ---- */
  const won = S => S.ropes.filter(id => id !== 'classic').length + S.pass.p.filter(n => PREMIUM[n - 1].t === 'rope').length; // the rope everyone starts with is not earned
  const count = o => Object.keys(o).length, AWARDS = [
    ['f1', 'First haul', 'Catch 500 fish', 500, 100, S => S.life.fish], ['f2', 'Full nets', 'Catch 5,000 fish', 5000, 300, S => S.life.fish], ['f3', 'Ocean keeper', 'Catch 25,000 fish', 25000, 1000, S => S.life.fish],
    ['s1', 'Steady hand', 'Score 30,000 in a 75-second run', 30000, 100, S => S.best], ['s2', 'Nerves of steel', 'Score 75,000 in a 75-second run', 75000, 300, S => S.best], ['s3', 'Legend of the pond', 'Score 150,000 in a 75-second run', 150000, 1000, S => S.best],
    ['d1', 'Collector', 'Find 10 kinds of fish', 10, 100, S => count(S.dex)], ['d2', 'Naturalist', 'Find 20 kinds of fish', 20, 300, S => count(S.dex)], ['d3', 'The whole album', 'Find all 26 fish', 26, 1500, S => count(S.dex)],
    ['r1', 'Rare sight', 'Catch 20 rare fish or better', 20, 150, S => S.life.rare], ['r2', 'Myth hunter', 'Catch a mythic fish', 1, 500, S => S.life.myth],
    ['c1', 'Hold on', 'Make 50 close calls', 50, 150, S => S.life.close], ['c2', 'Never let go', 'Make 500 close calls', 500, 750, S => S.life.close], ['b1', 'Packed loop', '16 fish in one loop', 16, 150, S => S.life.loop], ['b2', 'Shoal in a rope', '22 fish in one loop', 22, 500, S => S.life.loop],
    ['p1', 'Turn the tables', 'Loop 10 dazed pike', 10, 200, S => S.life.pike], ['m1', 'Matching set', 'Bank 100 one-colour loops', 100, 300, S => S.life.match], ['g1', 'Gold fever', 'Catch 100 golden koi', 100, 300, S => S.life.gold],
    ['e1', 'Explorer', 'Fish in 4 different ponds', 4, 150, S => S.been.length], ['e2', 'World tour', 'Fish in 8 different ponds', 8, 750, S => S.been.length],
    ['o1', 'Rope drawer', 'Earn 5 ropes', 5, 150, won], ['o2', 'Rope loft', 'Earn 12 ropes', 12, 750, won],
    ['x1', 'Still here', 'Last 3 minutes in Endless', 180, 200, S => S.deep.t], ['x2', 'Unbroken', 'Last 5 minutes in Endless', 300, 1000, S => S.deep.t], ['x3', 'Deep water', 'Score 300,000 in Endless', 300000, 500, S => S.deep.s],
    ['w1', 'Regular', 'Finish 10 daily ponds', 10, 200, S => S.daily.days], ['w2', 'Every tide', 'Finish 50 daily ponds', 50, 1000, S => S.daily.days], ['l1', 'Old hand', 'Reach rank 10', 10, 200, (S, l) => l], ['l2', 'Harbour master', 'Reach rank 25', 25, 1000, (S, l) => l], ['t1', 'Many tides', 'Finish 250 runs', 250, 500, S => S.runs]
  ].map(([id, name, text, need, pay, f]) => ({ id, name, text, need, pay, f })), MEDAL_AT = 15;
  const awards = (S, lvl) => AWARDS.map(a => { const got = Math.min(a.need, a.f(S, lvl) || 0); return { ...a, got, ok: got >= a.need, done: !!S.awards[a.id] }; });

  /* ---- giving things out. Each claim is marked before it pays, so no claim can pay twice ---- */
  function give(S, it) {
    if (it.t === 'coins') S.coins += it.n; else if (it.t === 'rope') { if (!S.ropes.includes(it.id)) S.ropes.push(it.id); } else if (it.t === 'print') { if (!S.prints.includes(it.id)) S.prints.push(it.id); } else if (it.t === 'pond') { if (!S.ponds.includes(it.id)) S.ponds.push(it.id); }
    return it;
  }
  function claimVisit(S, now) { if (!canVisit(S, now)) return null; const it = visit(S.visit.n); S.visit = { day: dayOf(now), n: S.visit.n + 1 }; S.pass.xp += VISIT_XP; return give(S, it); }
  function claimMission(S, i) { const J = S.jobs, m = MISSIONS.find(o => o.k === J.k[i]); if (!m || J.done[i] || J.n[i] < m.need) return null; J.done[i] = 1; S.pass.xp += WEEK_XP; return give(S, coins(PAY)); }
  function claimAward(S, id, lvl) { const a = awards(S, lvl).find(o => o.id === id); if (!a || a.done || !a.ok) return null; S.awards[id] = 1; const it = give(S, coins(a.pay)); if (count(S.awards) >= MEDAL_AT && !S.ropes.includes('medal')) { give(S, rope('medal')); return { ...it, plus: 'medal' }; } return it; }
  /* premium things are not written into the save as owned: they are open while the store says the pass is owned, so a refund closes them and a restore opens them again */
  function claimPass(S, n, track, premium) {
    const list = track === 'p' ? PREMIUM : FREE, it = list[n - 1], done = S.pass[track]; if (!it || n > levelOf(S.pass.xp) || done.includes(n) || (track === 'p' && !premium)) return null; done.push(n); return track === 'p' ? it : give(S, it);
  }
  const passHas = (S, t, id, premium) => { const i = PREMIUM.findIndex(o => o.t === t && o.id === id); return i >= 0 && !!premium && S.pass.p.includes(i + 1); }, passLevel = (t, id) => PREMIUM.findIndex(o => o.t === t && o.id === id) + 1;
  const passWaiting = (S, premium) => { const l = levelOf(S.pass.xp); let n = 0; for (let i = 1; i <= l; i++) { if (FREE[i - 1] && !S.pass.f.includes(i)) n++; if (premium && !S.pass.p.includes(i)) n++; } return n; };
  const waiting = (S, now, lvl) => ({ visit: canVisit(S, now) ? 1 : 0, jobs: S.jobs.k.filter((k, i) => !S.jobs.done[i] && S.jobs.n[i] >= MISSIONS.find(m => m.k === k).need).length, awards: awards(S, lvl).filter(a => a.ok && !a.done).length });

  const fresh = () => ({ pass: { id: SEASON.id, xp: 0, f: [], p: [] }, visit: { day: 0, n: 0 }, jobs: { id: 0, k: [], n: [], done: [], ponds: [], ropes: [] }, awards: {}, been: [], ponds: [], prints: ['plain'], print: 'plain', past: {}, deep: { s: 0, t: 0, w: 0, n: 0, top: [], due: false } });
  const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  function deepRun(S, score, t, wave) { // keeps the best score, the longest run and five best endless runs. due: the world board has not heard yet
    const D = S.deep, r = { was: D.s, wasT: D.t }; if (!(score > 0)) return r; D.n++; if (score > D.s || t > D.t) D.due = true; D.s = Math.max(D.s, score); D.t = Math.max(D.t, Math.floor(t)); D.w = Math.max(D.w, wave); D.top = D.top.concat({ s: score, t: Math.floor(t) }).sort((a, b) => b.s - a.s).slice(0, 5); return r;
  }
  /* two saves of one player, from another phone or from before a reinstall. The further one leads, and nothing earned in either is lost.
     Claims are joined too, so no reward pays twice. Coins come from the leader alone, so spent coins never come back */
  function join(a, b) {
    const far = s => s.xp + s.pass.xp, lead = far(b) - far(a) || b.n - a.n || (b.sid > a.sid ? 1 : -1), [L, o] = lead > 0 ? [b, a] : [a, b], /* both phones pick the same leader, so they settle on one save */ S = JSON.parse(JSON.stringify(L)), both = (x, y) => [...new Set(x.concat(y))], most = (x, y) => { for (const k in y) if (typeof y[k] === 'number') x[k] = Math.max(x[k] || 0, y[k]); return x; };
    for (const k of ['n', 'best', 'xp', 'runs', 'dexSeen']) S[k] = Math.max(S[k], o[k]); for (const k of ['ropes', 'ponds', 'prints', 'been']) S[k] = both(S[k], o[k]); for (const k of ['feats', 'awards', 'sets', 'life', 'med']) most(S[k], o[k]);
    for (const id in o.dex) { const q = S.dex[id], z = o.dex[id]; S.dex[id] = q ? [Math.max(q[0], z[0]), Math.max(q[1], z[1])] : z; }
    const top = (l, k, n) => { const seen = new Set(); return l.sort((x, y) => y[k] - x[k]).filter(x => { const j = JSON.stringify(x); return !seen.has(j) && seen.add(j); }).slice(0, n); };
    S.catches = top(S.catches.concat(o.catches), 'v', 3); S.top = top(S.top.concat(o.top), 's', 5); most(S.deep, o.deep); S.deep.top = top(S.deep.top.concat(o.deep.top), 's', 5); S.deep.due = S.deep.due || o.deep.due;
    if (S.pass.id === o.pass.id) { S.pass.xp = Math.max(S.pass.xp, o.pass.xp); S.pass.f = both(S.pass.f, o.pass.f); S.pass.p = both(S.pass.p, o.pass.p); } S.past = { ...o.past, ...S.past };
    if (o.visit.day > S.visit.day) S.visit = { ...o.visit }; S.visit.n = Math.max(S.visit.n, o.visit.n); if (o.daily.date > S.daily.date) S.daily = { ...o.daily }; if (o.goals.date > S.goals.date) S.goals = { ...o.goals }; if (o.jobs.id > S.jobs.id) S.jobs = { ...o.jobs };
    S.taught = S.taught || o.taught; S.sid = a.sid; return S;
  }
  function mend(S) { // whatever a damaged or edited save holds, end with something playable
    const num = (v, hi) => Number.isFinite(v) && v > 0 ? Math.min(Math.floor(v), hi || 1e9) : 0, F = fresh(), steps = l => [...new Set((Array.isArray(l) ? l : []).filter(n => Number.isInteger(n) && n > 0 && n <= SEASON.levels))], strs = l => [...new Set((Array.isArray(l) ? l : []).filter(x => typeof x === 'string'))];
    if (S.pass.id !== SEASON.id && typeof S.pass.id === 'string') S.past[S.pass.id] = { ...S.pass }; // a finished season is put away whole, so what was earned in it can still be honoured
    S.pass = S.pass.id === SEASON.id ? { id: SEASON.id, xp: num(S.pass.xp, 1e6), f: steps(S.pass.f), p: steps(S.pass.p) } : F.pass; const top = levelOf(S.pass.xp); S.pass.f = S.pass.f.filter(n => n <= top); S.pass.p = S.pass.p.filter(n => n <= top);
    S.visit = { day: num(S.visit.day), n: num(S.visit.n) }; const J = S.jobs; if (!Array.isArray(J.k) || J.k.length !== 5 || !J.k.every(k => MISSIONS.some(m => m.k === k))) S.jobs = F.jobs; else { J.n = J.k.map((_, i) => num((J.n || [])[i])); J.done = J.k.map((_, i) => (J.done || [])[i] ? 1 : 0); J.ponds = strs(J.ponds); J.ropes = strs(J.ropes); }
    { const D = S.deep; for (const k of ['s', 't', 'w', 'n']) D[k] = num(D[k]); D.due = D.due === true; D.top = (Array.isArray(D.top) ? D.top : []).filter(x => x && num(x.s) && Number.isFinite(x.t)).map(x => ({ s: num(x.s), t: num(x.t) })).slice(0, 5); }
    for (const id in S.awards) if (!AWARDS.some(a => a.id === id)) delete S.awards[id]; S.been = strs(S.been); S.ponds = strs(S.ponds); S.ropes = strs(S.ropes); S.prints = strs(S.prints).filter(id => PRINTS.some(p => p.id === id)); if (!S.prints.includes('plain')) S.prints.push('plain');
    return S;
  }
  root.Meta = { SEASON, PREMIUM, FREE, PRINTS, MISSIONS, AWARDS, MEDAL_AT, GOAL_XP, WEEK_XP, PAY, levelOf, season, runXp, visit, canVisit, mission, missionStep, awards, claimVisit, claimMission, claimAward, claimPass, passHas, passLevel, passWaiting, waiting, fresh, mend, weekId, clock, deepRun, join, VISIT_XP };
  if (typeof module !== 'undefined') module.exports = root.Meta;
})(typeof window !== 'undefined' ? window : globalThis);
