/* Everything a player works towards between runs: the season pass, visits, weekly missions and awards.
   Pure rules over the save object, no DOM, so test/meta.js can check every one of them. */
(function (root) {
  'use strict';
  /* ---- the season. start is set for each release with: npm run set-season -- 2027-03-01
     Empty means no countdown is shown. A pass that has been bought can always be finished: it never expires. */
  const SEASON = { id: 's1', name: 'First Cast', start: '', days: 30, levels: 30, step: 800, product: 'lassofish_season1_pass' };
  const DAY = 864e5, dayOf = ms => Math.floor(ms / DAY), rope = id => ({ t: 'rope', id }), pond = id => ({ t: 'pond', id }), print = id => ({ t: 'print', id }), coins = n => ({ t: 'coins', n }), fx = id => ({ t: 'fx', id });
  // Premium holds looks only: no coins, because coins can buy a continue and a continue can raise a score
  const PREMIUM = [rope('sail'), rope('cork'), fx('petals'), print('waves'), rope('beach'), rope('ladder'), rope('shell'), print('check'), rope('button'), rope('pearl'), rope('allsorts'),
    print('scales'), rope('zip'), rope('bolt'), rope('chevron'), fx('ring'), rope('scale'), print('stars'), rope('feather'), print('sweets'),
    rope('honey'), rope('peacock'), print('tiles'), rope('rune'), rope('lava'), print('petals'), fx('stars'), rope('frost'), print('gold'), rope('aurora')];
  // the moment Premium is bought these are open, whatever level the player is on
  const STARTER = [rope('spine'), pond('volcano'), pond('ruins'), fx('ember')], EFFECTS = [['splash', 'Splash'], ['bubbles', 'Bubble Pop'], ['ember', 'Ember Burst'], ['petals', 'Petal Swirl'], ['ring', 'Lightning Ring'], ['stars', 'Starfall']].map(([id, name]) => ({ id, name }));
  const FREE = [50, 25, 60, 25, fx('bubbles'), print('dots'), 25, 100, 30, rope('daisy'), 30, 120, 30, 120, 30, 150, 30, print('knots'), 40, 200, 40, 200, 40, 250, 40, 250, 50, 300, 50, 1000].map(o => typeof o === 'number' ? coins(o) : o);
  const PRINTS = [['plain', 'Plain'], ['dots', 'Bubbles'], ['knots', 'Knots'], ['waves', 'Waves'], ['check', 'Picnic'], ['scales', 'Scales'], ['stars', 'Night Sky'], ['sweets', 'Candy'], ['tiles', 'Tiles'], ['petals', 'Petals'], ['gold', 'Gold Leaf']].map(([id, name]) => ({ id, name }));
  const levelOf = xp => Math.min(SEASON.levels, 1 + Math.floor(xp / SEASON.step));
  function season(now) { // before the start date is set, or before it arrives, there is nothing to count down to
    const a = Date.parse(SEASON.start); if (!Number.isFinite(a)) return { left: null, over: false }; const left = Math.ceil((a + SEASON.days * DAY - now) / DAY); return now < a ? { left: null, over: false } : { left: Math.max(0, left), over: left <= 0 };
  }
  // a run always moves the pass, and a better run moves it a little more
  const runXp = (score, daily) => score > 0 ? 40 + Math.min(60, Math.round(Math.sqrt(score) * .3)) + (daily ? 100 : 0) : 0;
  const GOAL_XP = 120, WEEK_XP = 1200, VISIT_XP = 250; // turning up counts, so someone who plays a little still gets through the pass

  /* ---- visits: a reward for each day you come, in order. A missed day costs nothing ---- */
  const BASE = [30, 40, 50, 60, 80, 100, 200];
  function visit(n) { // n: visits already claimed
    const i = n % 7, round = Math.min(4, Math.floor(n / 7)); return n === 13 ? { ...rope('bunting'), n: 0 } : coins(Math.round(BASE[i] * (1 + round * .25) / 5) * 5);
  }
  const canVisit = (S, now) => S.runs > (S.visit.r == null ? -1 : S.visit.r) && (dayOf(now) > S.visit.day || S.visit.day - dayOf(now) > 7); // r: a gift opens after a finished run, so turning the clock on earns nothing that playing would not
  // the second half forgives a clock that was once badly wrong

  /* ---- three missions a week, chosen by the week so friends share them, then kept in the save ---- */
  const MISSIONS = [
    ['runs', 12, 'Finish 12 runs'], ['fish', 700, 'Catch 700 fish'], ['score', 600000, 'Score 600,000 in total'], ['rare', 6, 'Catch 6 rare fish or better'], ['close', 15, 'Make 15 close calls'], ['use', 12, 'Use a pond\u2019s own rule 12 times'], ['big', 30, 'Bank 30 loops of 8 or more'],
    ['match', 15, 'Bank 15 one-colour loops'], ['gold', 15, 'Catch 15 golden koi'], ['pike', 5, 'Loop 5 dazed pike'], ['daily', 3, 'Finish 3 daily ponds'], ['deep', 3, 'Finish 3 endless runs'], ['ponds', 3, 'Fish in 3 different ponds', S => S.runs >= 6], ['ropes', 3, 'Fish with 3 different ropes', S => S.ropes.length > 2]
  ].map(([k, need, text, when]) => ({ k, need, text, when })), PAY = 200;
  const weekId = now => Math.floor((dayOf(now) + 3) / 7);
  function mission(S, now, rnd) { // rnd: a seeded dice maker
    const id = weekId(now), M = S.jobs; if (M.id !== id) {
      const pool = MISSIONS.filter(m => !m.when || m.when(S)), q = rnd('jobs|' + id), pick = []; while (pick.length < 3) pick.push(pool.splice(Math.floor(q() * pool.length), 1)[0].k);
      const late = M.k.filter((k, i) => { const m = MISSIONS.find(o => o.k === k); return m && !M.done[i] && M.n[i] >= m.need; }).length; S.coins += late * PAY; S.pass.xp += late * WEEK_XP; // finished but not claimed: paid when the week turns, never lost
      S.jobs = { late, id, k: pick, n: [0, 0, 0], done: [0, 0, 0], ponds: [], ropes: [] };
    }
    return S.jobs.k.map((k, i) => { const m = MISSIONS.find(o => o.k === k); return { ...m, i, got: Math.min(m.need, S.jobs.n[i]), done: !!S.jobs.done[i] }; });
  }
  function missionStep(S, r) { // r: one finished run
    const J = S.jobs, add = (l, v) => { if (v && !l.includes(v)) l.push(v); return l.length; }; if (!(r.score > 0)) return;
    J.k.forEach((k, i) => { J.n[i] = k === 'ponds' ? add(J.ponds, r.pond) : k === 'ropes' ? add(J.ropes, r.rope) : k === 'runs' ? J.n[i] + (r.full ? 1 : 0) : k === 'score' ? J.n[i] + r.score : k === 'daily' ? J.n[i] + (r.daily ? 1 : 0) : k === 'deep' ? J.n[i] + (r.deep && r.full ? 1 : 0) : k === 'rare' ? J.n[i] + (r.rare || 0) : J.n[i] + (r.st[k] || 0); });
  }

  /* ---- awards: long goals that are always in sight. Each says what it counts and what it pays ---- */
  const won = S => S.ropes.filter(id => id !== 'classic').length + S.pass.p.filter(n => (PREMIUM[n - 1] || {}).t === 'rope').length; // the rope everyone starts with is not earned
  /* every pond has five things to do in it. use: how many times its own rule has to be put to work */
  const USE = { lagoon: [5, 'Let go while a pike is on the sandbank'], blossom: [10, 'Loop the falling petals'], sunset: [10, 'Let go inside the sunbeam'], forest: [10, 'Flush fish from the log'], moonlit: [10, 'Loop a lantern'], frozen: [8, 'Trick a pike into the ice'], print: [10, 'Lure 3 fish in while the water turns'], deep: [10, 'Land 6 or more in the dark'], volcano: [4, 'Ring a vent as it erupts'], ruins: [9, 'Light a mosaic tile'] };
  /* ---- trials: three tests of skill in each free pond, three stars each, always with the standard rope. Marks were set from test/trials.js */
  const TRIAL_AT = 20, STAR_PAY = [40, 80, 160], OWN = { lagoon: 'Let go while a pike is on the sandbank', blossom: 'Loop the falling petals', sunset: 'Let go inside the sunbeam', forest: 'Flush fish from the log', moonlit: 'Loop a lantern', frozen: 'Trick a pike into the ice', print: 'Lure 3 fish in while the water turns', deep: 'Land 6 or more in the dark' };
  const SKILL = { best: ['Big loop', 'Catch this many fish in one loop'], close: ['Cool nerve', 'Make close calls: let go with a pike almost on the rope'], big: ['Heavy nets', 'Bank loops of 8 fish or more'], gold: ['Gold rush', 'Catch golden koi'], pike: ['Pike hunter', 'Loop dazed pike'], match: ['One colour', 'Bank one-colour loops of 3 or more'], clean: ['Unbroken', 'Score this much before you lose a rope'] };
  const TRIALS = Object.entries({ lagoon: [[5, 10, 15], 'best', [10, 15, 20], [20000, 60000, 180000]], blossom: [[2, 4, 6], 'gold', [2, 4, 6], [20000, 60000, 150000]], sunset: [[1, 2, 4], 'close', [3, 6, 10], [15000, 40000, 100000]], forest: [[3, 5, 7], 'big', [5, 10, 16], [30000, 100000, 250000]], moonlit: [[5, 10, 16], 'best', [12, 17, 22], [40000, 110000, 250000]], frozen: [[2, 4, 6], 'pike', [1, 2, 4], [25000, 70000, 170000]], print: [[5, 11, 16], 'match', [1, 3, 5], [20000, 60000, 180000]], deep: [[4, 8, 13], 'big', [4, 9, 15], [20000, 70000, 200000]] })
    .flatMap(([pond, [use, k, mid, clean]]) => [{ id: pond + '1', pond, k: 'use', name: 'Pond master', text: OWN[pond], at: use }, { id: pond + '2', pond, k, name: SKILL[k][0], text: SKILL[k][1], at: mid }, { id: pond + '3', pond, k: 'clean', name: SKILL.clean[0], text: SKILL.clean[1], at: clean }]);
  const starsAt = (t, v) => t.at.filter(n => v >= n).length, stars = S => TRIALS.reduce((n, t) => n + (S.trial[t.id] || 0), 0);
  function trialStep(S, id, v) { // pays each star once, and says how many are new
    const t = TRIALS.find(q => q.id === id), had = S.trial[id] || 0, got = t ? starsAt(t, v) : 0; let pay = 0; for (let i = had; i < got; i++) pay += STAR_PAY[i]; if (got > had) { S.trial[id] = got; S.coins += pay; } return { had, got, won: Math.max(0, got - had), pay };
  }
  const blank = () => ({ r: 0, u: 0, o: 0, b: 0, d: 0 }), GOAL_PAY = 50;
  const pondGoals = (S, id, own) => { const p = { ...blank(), ...S.pm[id] }, u = USE[id]; return [['Finish 3 runs here', 3, p.r], ['Score 25,000 here', 25000, p.b], [`${u[1]}, ${u[0]} times`, u[0], p.u], [`Catch the ${own}`, 1, p.o], ['Score 100,000 here', 100000, p.b]].map(([text, need, got], i) => ({ i, text, need, got: Math.min(got, need), ok: got >= need })); };
  function pondStep(S, id, r) { const p = S.pm[id] = { ...blank(), ...S.pm[id] }; if (r.full) p.r++; p.u += r.use || 0; p.o += r.own || 0; if (!r.deep) p.b = Math.max(p.b, r.score); const g = pondGoals(S, id, ''), n = g.filter(q => q.ok).length, had = p.d; if (n > p.d) { if (id !== 'volcano' && id !== 'ruins') S.coins += (n - p.d) * GOAL_PAY + (n === 5 ? 250 : 0); p.d = n; } return { done: n, won: n - had }; }
  const complete = S => Object.keys(S.pm).filter(k => S.pm[k].d >= 5 && k !== 'volcano' && k !== 'ruins').length;
  const count = o => Object.keys(o).length, AWARDS = [
    ['f1', 'First haul', 'Catch 500 fish', 500, 100, S => S.life.fish], ['f2', 'Full nets', 'Catch 5,000 fish', 5000, 300, S => S.life.fish], ['f3', 'Ocean keeper', 'Catch 25,000 fish', 25000, 1000, S => S.life.fish],
    ['s1', 'Steady hand', 'Score 50,000 in a 75-second run', 50000, 100, S => S.best], ['s2', 'Nerves of steel', 'Score 150,000 in a 75-second run', 150000, 300, S => S.best], ['s3', 'Legend of the pond', 'Score 300,000 in a 75-second run', 300000, 1000, S => S.best],
    ['d1', 'Collector', 'Find 10 kinds of fish', 10, 100, S => count(S.dex)], ['d2', 'Naturalist', 'Find 20 kinds of fish', 20, 300, S => count(S.dex)], ['d3', 'The whole album', 'Find all 34 fish of the free ponds', 34, 1500, S => Object.keys(S.dex).filter(k => k !== 'firemouth' && k !== 'coelacanth').length],
    ['k1', 'Local', 'Complete a pond', 1, 200, S => complete(S)], ['k2', 'Keeper of the ponds', 'Complete all 8 free ponds', 8, 2000, S => complete(S)], ['r1', 'Rare sight', 'Catch 20 rare fish or better', 20, 150, S => S.life.rare], ['r2', 'Myth hunter', 'Catch a mythic fish', 1, 500, S => S.life.myth],
    ['c1', 'Hold on', 'Make 50 close calls', 50, 150, S => S.life.close], ['c2', 'Never let go', 'Make 500 close calls', 500, 750, S => S.life.close], ['b1', 'Packed loop', '16 fish in one loop', 16, 150, S => S.life.loop], ['b2', 'Shoal in a rope', '22 fish in one loop', 22, 500, S => S.life.loop],
    ['p1', 'Turn the tables', 'Loop 10 dazed pike', 10, 200, S => S.life.pike], ['m1', 'Matching set', 'Bank 100 one-colour loops', 100, 300, S => S.life.match], ['g1', 'Gold fever', 'Catch 100 golden koi', 100, 300, S => S.life.gold],
    ['e1', 'Explorer', 'Fish in 4 different ponds', 4, 150, S => S.been.length], ['e2', 'World tour', 'Fish in 8 different ponds', 8, 750, S => S.been.length],
    ['o1', 'Rope drawer', 'Earn 5 ropes', 5, 150, won], ['o2', 'Rope loft', 'Earn 12 ropes', 12, 750, won],
    ['x1', 'Still here', 'Last 3 minutes in Endless', 180, 200, S => S.deep.t], ['x2', 'Unbroken', 'Last 5 minutes in Endless', 300, 1000, S => S.deep.t], ['x3', 'Deep water', 'Score 300,000 in Endless', 300000, 500, S => S.deep.s],
    ['w1', 'Regular', 'Finish 10 daily ponds', 10, 200, S => S.daily.days], ['w2', 'Every tide', 'Finish 50 daily ponds', 50, 1000, S => S.daily.days], ['l1', 'Old hand', 'Reach rank 10', 10, 200, (S, l) => l], ['l2', 'Harbour master', 'Reach rank 25', 25, 1000, (S, l) => l], ['t1', 'Many tides', 'Finish 250 runs', 250, 500, S => S.runs], ['y1', 'Star angler', 'Win 24 trial stars', 24, 500, S => stars(S)], ['y2', 'Master of the lasso', 'Win 60 trial stars', 60, 1500, S => stars(S)]
  ].map(([id, name, text, need, pay, f]) => ({ id, name, text, need, pay, f })), MEDAL_AT = 15;
  const awards = (S, lvl) => AWARDS.map(a => { const got = Math.min(a.need, a.f(S, lvl) || 0); return { ...a, got, ok: got >= a.need, done: !!S.awards[a.id] }; });

  /* ---- giving things out. Each claim is marked before it pays, so no claim can pay twice ---- */
  function give(S, it) {
    if (it.t === 'coins') S.coins += it.n; else if (it.t === 'rope') { if (!S.ropes.includes(it.id)) S.ropes.push(it.id); } else if (it.t === 'print') { if (!S.prints.includes(it.id)) S.prints.push(it.id); } else if (it.t === 'fx') { if (!S.fxs.includes(it.id)) S.fxs.push(it.id); } else if (it.t === 'pond') { if (!S.ponds.includes(it.id)) S.ponds.push(it.id); }
    return it;
  }
  function claimVisit(S, now) { if (!canVisit(S, now)) return null; const it = visit(S.visit.n); S.visit = { day: dayOf(now), n: S.visit.n + 1, r: S.runs }; S.pass.xp += VISIT_XP; return give(S, it); }
  function claimMission(S, i) { const J = S.jobs, m = MISSIONS.find(o => o.k === J.k[i]); if (!m || J.done[i] || J.n[i] < m.need) return null; J.done[i] = 1; S.pass.xp += WEEK_XP; return give(S, coins(PAY)); }
  function claimAward(S, id, lvl) { const a = awards(S, lvl).find(o => o.id === id); if (!a || a.done || !a.ok) return null; S.awards[id] = 1; const it = give(S, coins(a.pay)); if (count(S.awards) >= MEDAL_AT && !S.ropes.includes('medal')) { give(S, rope('medal')); return { ...it, plus: 'medal' }; } return it; }
  /* premium things are not written into the save as owned: they are open while the store says the pass is owned, so a refund closes them and a restore opens them again */
  function claimPass(S, n, track, premium) {
    const list = track === 'p' ? PREMIUM : FREE, it = list[n - 1], done = S.pass[track]; if (!it || n > levelOf(S.pass.xp) || done.includes(n) || (track === 'p' && !premium)) return null; done.push(n); return track === 'p' ? it : give(S, it);
  }
  const passHas = (S, t, id, premium) => { if (premium && STARTER.some(o => o.t === t && o.id === id)) return true; const i = PREMIUM.findIndex(o => o.t === t && o.id === id); return i >= 0 && !!premium && S.pass.p.includes(i + 1); }, passLevel = (t, id) => PREMIUM.findIndex(o => o.t === t && o.id === id) + 1, starter = (t, id) => STARTER.some(o => o.t === t && o.id === id);
  const passWaiting = (S, premium) => { const l = levelOf(S.pass.xp); let n = 0; for (let i = 1; i <= l; i++) { if (FREE[i - 1] && !S.pass.f.includes(i)) n++; if (premium && !S.pass.p.includes(i)) n++; } return n; };
  const waiting = (S, now, lvl) => ({ visit: canVisit(S, now) ? 1 : 0, jobs: S.jobs.k.filter((k, i) => !S.jobs.done[i] && S.jobs.n[i] >= MISSIONS.find(m => m.k === k).need).length, awards: awards(S, lvl).filter(a => a.ok && !a.done).length });

  const fresh = () => ({ pass: { id: SEASON.id, xp: 0, f: [], p: [] }, visit: { day: 0, n: 0, r: 0 }, jobs: { id: 0, k: [], n: [], done: [], ponds: [], ropes: [] }, awards: {}, been: [], ponds: [], prints: ['plain'], print: 'plain', fxs: ['splash'], fx: 'splash', gear: 'std', pm: {}, trial: {}, rev: 2, gift: false, past: {}, deep: { s: 0, t: 0, w: 0, n: 0, top: [], due: false } });
  const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  function deepRun(S, score, t, wave) { // keeps the best score, the longest run and five best endless runs. due: the world board has not heard yet
    const D = S.deep, r = { was: D.s, wasT: D.t }; if (!(score > 0)) return r; D.n++; if (score > D.s || t > D.t) D.due = true; D.s = Math.max(D.s, score); D.t = Math.max(D.t, Math.floor(t)); D.w = Math.max(D.w, wave); D.top = D.top.concat({ s: score, t: Math.floor(t) }).sort((a, b) => b.s - a.s).slice(0, 5); return r;
  }
  /* two saves of one player, from another phone or from before a reinstall. The further one leads, and nothing earned in either is lost.
     Claims are joined too, so no reward pays twice. Coins come from the leader alone, so spent coins never come back */
  function join(a, b) {
    const far = s => s.xp + s.pass.xp, lead = far(b) - far(a) || b.n - a.n || (b.sid > a.sid ? 1 : -1), [L, o] = lead > 0 ? [b, a] : [a, b], /* both phones pick the same leader, so they settle on one save */ S = JSON.parse(JSON.stringify(L)), both = (x, y) => [...new Set(x.concat(y))], most = (x, y) => { for (const k in y) if (typeof y[k] === 'number') x[k] = Math.max(x[k] || 0, y[k]); return x; };
    for (const k of ['n', 'best', 'xp', 'runs', 'dexSeen']) S[k] = Math.max(S[k], o[k]); for (const k of ['ropes', 'ponds', 'prints', 'been', 'fxs']) S[k] = both(S[k], o[k]); for (const k of ['feats', 'awards', 'sets', 'life', 'med', 'trial']) most(S[k], o[k]);
    for (const id in { ...S.dex, ...o.dex }) { const q = S.dex[id], z = o.dex[id] || []; S.dex[id] = [0, 1, 2, 3].map(i => Math.max(q && q[i] || 0, z[i] || 0)); }
    const top = (l, k, n) => { const seen = new Set(); return l.sort((x, y) => y[k] - x[k]).filter(x => { const j = JSON.stringify(x); return !seen.has(j) && seen.add(j); }).slice(0, n); };
    S.catches = top(S.catches.concat(o.catches), 'v', 3); S.top = top(S.top.concat(o.top), 's', 5); most(S.deep, o.deep); S.deep.top = top(S.deep.top.concat(o.deep.top), 's', 5); S.deep.due = S.deep.due || o.deep.due;
    if (S.pass.id === o.pass.id) { S.pass.xp = Math.max(S.pass.xp, o.pass.xp); S.pass.f = both(S.pass.f, o.pass.f); S.pass.p = both(S.pass.p, o.pass.p); } S.past = { ...o.past, ...S.past };
    if (o.visit.day > S.visit.day) S.visit = { ...o.visit }; S.visit.n = Math.max(S.visit.n, o.visit.n); if (o.daily.date > S.daily.date) S.daily = { ...o.daily }; if (o.goals.date > S.goals.date) S.goals = { ...o.goals }; if (o.jobs.id > S.jobs.id) S.jobs = { ...o.jobs };
    for (const id in o.pm) S.pm[id] = most({ ...blank(), ...S.pm[id] }, o.pm[id]); S.gift = S.gift || o.gift; S.taught = S.taught || o.taught; S.sid = a.sid; return S;
  }
  function mend(S) { // whatever a damaged or edited save holds, end with something playable
    const num = (v, hi) => Number.isFinite(v) && v > 0 ? Math.min(Math.floor(v), hi || 1e9) : 0, F = fresh(), steps = l => [...new Set((Array.isArray(l) ? l : []).filter(n => Number.isInteger(n) && n > 0 && n <= SEASON.levels))], strs = l => [...new Set((Array.isArray(l) ? l : []).filter(x => typeof x === 'string'))];
    if (S.pass.id !== SEASON.id && typeof S.pass.id === 'string') S.past[S.pass.id] = { ...S.pass }; // a finished season is put away whole, so what was earned in it can still be honoured
    S.pass = S.pass.id === SEASON.id ? { id: SEASON.id, xp: num(S.pass.xp, 1e6), f: steps(S.pass.f), p: steps(S.pass.p) } : F.pass; const top = levelOf(S.pass.xp); S.pass.f = S.pass.f.filter(n => n <= top); S.pass.p = S.pass.p.filter(n => n <= top);
    S.visit = { day: num(S.visit.day), n: num(S.visit.n), r: Number.isFinite(S.visit.r) ? Math.min(S.visit.r, S.runs) : -1 }; const J = S.jobs; if (!Array.isArray(J.k) || J.k.length !== 3 || !J.k.every(k => MISSIONS.some(m => m.k === k))) S.jobs = F.jobs; else { J.n = J.k.map((_, i) => num((J.n || [])[i])); J.done = J.k.map((_, i) => (J.done || [])[i] ? 1 : 0); J.ponds = strs(J.ponds); J.ropes = strs(J.ropes); }
    { const D = S.deep; for (const k of ['s', 't', 'w', 'n']) D[k] = num(D[k]); D.due = D.due === true; D.top = (Array.isArray(D.top) ? D.top : []).filter(x => x && num(x.s) && Number.isFinite(x.t)).map(x => ({ s: num(x.s), t: num(x.t) })).slice(0, 5); }
    { const q = {}; for (const t of TRIALS) { const n = num(S.trial && S.trial[t.id], 3); if (n) q[t.id] = n; } S.trial = q; }
    for (const id in S.awards) if (!AWARDS.some(a => a.id === id)) delete S.awards[id]; S.been = strs(S.been); { const l = strs(S.fxs).filter(x => EFFECTS.some(e => e.id === x)); S.fxs = l.includes('splash') ? l : ['splash', ...l]; const q = {}; for (const id in USE) { const p = S.pm && S.pm[id]; if (p && typeof p === 'object') q[id] = { r: num(p.r), u: num(p.u), o: num(p.o), b: num(p.b), d: num(p.d, 5) }; } S.pm = q; } S.ponds = strs(S.ponds); S.ropes = strs(S.ropes); S.prints = strs(S.prints).filter(id => PRINTS.some(p => p.id === id)); if (!S.prints.includes('plain')) S.prints.push('plain');
    return S;
  }
  root.Meta = { TRIALS, TRIAL_AT, STAR_PAY, starsAt, stars, trialStep, STARTER, EFFECTS, starter, USE, GOAL_PAY, pondGoals, pondStep, complete, SEASON, PREMIUM, FREE, PRINTS, MISSIONS, AWARDS, MEDAL_AT, GOAL_XP, WEEK_XP, PAY, levelOf, season, runXp, visit, canVisit, mission, missionStep, awards, claimVisit, claimMission, claimAward, claimPass, passHas, passLevel, passWaiting, waiting, fresh, mend, weekId, clock, deepRun, join, VISIT_XP };
  if (typeof module !== 'undefined') module.exports = root.Meta;
})(typeof window !== 'undefined' ? window : globalThis);
