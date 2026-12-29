/* CINCH app: rendering, screens, progression, save. Game rules live in sim.js. */
(function () {
  'use strict';
  const { Sim, DEEP, W, H, DT, TWISTS, hash, rng32, Code, POND, POND_BY, GEAR } = Cinch, A = Art, $ = id => document.getElementById(id);
  const fmt = n => Math.round(n).toLocaleString('en-GB'), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  { // the kettle opens the game once per launch, and a tap skips it
    const k = $('intro'), end = () => { k.remove(); }; let seen = false; try { seen = !!sessionStorage.intro; sessionStorage.intro = 1; } catch (e) { /* no storage: show it */ }
    // each sound starts with its own movement. A browser keeps quiet until the first touch, and must not save the sounds up for later
    const say = e => { if (!Sfx.live || k.classList.contains('go')) return; if (e.animationName === 'in-blink') Sfx.play('wink', e.target.classList.contains('two') ? 1 : 0); if (e.animationName === 'in-lid') Sfx.play('lid'); };
    const run = () => { Sfx.init(); Sfx.resume(); setTimeout(end, 2600); }; let at = 0;
    if (seen) end(); else {
      if (Native.isApp) run(); else k.classList.add('wait'); // a browser allows sound only after a tap, so there the kettle waits for one
      k.addEventListener('animationstart', say); k.addEventListener('click', () => { if (k.classList.contains('wait')) { k.classList.remove('wait'); at = performance.now(); run(); } else if (performance.now() - at > 350) { k.classList.add('go'); setTimeout(end, 200); } });
    }
  }

  /* ---- save: one versioned key, merged over defaults, never throws ---- */
  const KEY = 'cinch.v1', SP = Cinch.SPECIES, TIERS = Cinch.TIERS;
  const FORM = ['score', 'best', 'maxCombo', 'close', 'match', 'fish']; // how you usually play: a running average of your free runs, so a dare is never far too easy
  const fresh = () => ({ v: 1, n: 0, wiped: 0, sid: Math.random().toString(36).slice(2, 12), coins: 0, best: 0, xp: 0, runs: 0, dare: 0, miss: 0, form: {}, tips: {}, dex: {}, want: '', sets: {}, catches: [], dexSeen: 0, taught: false, rope: 'classic', ropes: ['classic'], pond: 'lagoon', feats: {}, seen: 0, top: [], life: { fish: 0, gold: 0, close: 0, match: 0, big: 0, pike: 0, loop: 0, rare: 0, myth: 0 }, week0: {}, week: { id: 0, mask: 0, sum: 0, last: 0, paid: 0, med: 0 }, med: { b: 0, s: 0, g: 0 }, goals: { date: '', a: 0, b: 0, c: 0, paid: 0 }, pending: { on: false }, daily: { date: '', score: 0, days: 0, share: '' }, ...Meta.fresh(), set: { sound: true, music: true, haptics: true, lift: true, big: false, calm: false, hints: true } });
  const parse = r => { try { const s = JSON.parse(r); return s && typeof s === 'object' && s.v === 1 ? s : null; } catch (e) { return null; } };
  const kept = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  function load(raw) { // the live save, or last launch's good copy if it is damaged
    const d = fresh();
    try {
      const s = parse(raw) || parse(kept(KEY)) || parse(kept(KEY + '.bak'));
      if (s && !s.rev) { let l = 1, x = s.xp || 0; while (x >= 250 + l * 150 && l < 99) x -= 250 + l++ * 150; s.ponds = (Array.isArray(s.ponds) ? s.ponds : []).concat(A.PONDS.filter(q => q.level && q.level <= l).map(q => q.id)); } // ponds opened by rank stay open
      if (s) for (const k in d) {
        if (s[k] == null || typeof s[k] !== typeof d[k] || Array.isArray(s[k]) !== Array.isArray(d[k])) continue;
        d[k] = typeof d[k] === 'object' && !Array.isArray(d[k]) ? Object.assign(d[k], s[k]) : s[k];
      }
    } catch (e) { /* corrupt or blocked storage: play on with defaults */ }
    for (const k of ['n', 'coins', 'best', 'xp', 'runs', 'dare', 'miss', 'dexSeen']) if (!Number.isFinite(d[k]) || d[k] < 0) d[k] = 0; else d[k] = Math.min(Math.floor(d[k]), 1e9);
    for (const k in d.tips) if (!Number.isFinite(d.tips[k]) || d.tips[k] < 0) delete d.tips[k];
    for (const k in d.form) if (!FORM.includes(k) || !Number.isFinite(d.form[k]) || d.form[k] < 0) delete d.form[k];
    if (!Number.isFinite(d.wiped) || d.wiped < 0) d.wiped = 0;
    for (const o of [d.life, d.goals, d.week, d.med]) for (const k in o) if (k !== 'date' && (!Number.isFinite(o[k]) || o[k] < 0)) o[k] = 0;
    d.top = d.top.filter(x => x && Number.isFinite(x.s)).slice(0, 5);
    for (const id in d.dex) { const q = d.dex[id]; if (!SP.some(f => f.id === id) || !Array.isArray(q) || !(q[0] > 0) || !(q[1] >= 0)) delete d.dex[id]; }
    d.catches = d.catches.filter(x => x && SP.some(f => f.id === x.id) && Number.isFinite(x.v)).slice(0, 3);
    if (!d.ropes.includes('classic')) d.ropes.push('classic');
    return Meta.mend(d);
  }
  const bare = !parse(kept(KEY)) && !parse(kept(KEY + '.bak')); let S = load();
  if (parse(kept(KEY))) try { localStorage.setItem(KEY + '.bak', kept(KEY)); } catch (e) { /* storage full */ }
  const save = () => { S.n++; const j = JSON.stringify(S); try { localStorage.setItem(KEY, j); } catch (e) { /* memory only */ } if (told) Native.mirror(KEY, j); if (Native.keep && synced && (S.runs || S.xp)) Native.keep.set(j); };
  /* progress outlives the app: a copy sits in the player's iCloud. It is joined in only on the home screen, never during a run */
  let synced = false, other = '', told = false; // told: the phone's own storage has answered, so it may be written again. A web view can lose its last minute when the app is killed; that storage does not
  function meet() { if (!other || mode !== 'home' || !$('modal').hidden) return; const j = parse(other); other = ''; if (!j) return; const b = load(JSON.stringify(j)); 
    const same = (x, y) => { const flat = v => JSON.stringify(v, (k, q) => k === 'n' || k === 'sid' ? undefined : q && typeof q === 'object' && !Array.isArray(q) ? Object.fromEntries(Object.entries(q).sort((c, d) => c[0] < d[0] ? -1 : 1)) : q); return flat(x) === flat(y); };
    if (b.wiped < S.wiped) return Native.keep && Native.keep.set(JSON.stringify(S)); // from before the player erased everything: it must not come back
    if (b.wiped > S.wiped) { S = Object.assign(b, { n: Math.max(S.n, b.n) }); save(); dress(); return toast('Progress erased on your other device'); }
    if (b.sid === S.sid && b.xp + b.pass.xp <= S.xp + S.pass.xp) return; const back = !S.runs && b.runs > 0, J = Meta.mend(Meta.join(S, b)); if (same(J, S) && same(J, b)) return; // two phones that agree stay quiet
    S = J; save(); dress(); if (back) toast('Welcome back. Your progress is here'); }

  /* ---- progression ---- */
  const need = l => 250 + l * 150;
  function level(xp) { let l = 1; while (xp >= need(l)) { xp -= need(l); l++; } return { l, xp, need: need(l) }; }
  const FEATS = [ // each feat brings a new fish to live in your pond
    { id: 'first', n: 'Pip', d: 'Bank your first loop', k: { c: '#ff8a3d', p: '#fff4e0', pat: 'half' } },
    { id: 'match', n: 'Trio', d: 'Loop 3+ of one colour', k: { c: '#fff4e0', p: '#ff9cc2', pat: 'stripe' } },
    { id: 'eight', n: 'Bruno', d: '8 in one loop', k: { c: '#8a4b2a', p: '#ffc531', pat: 'spot' }, s: 1.15 },
    { id: 'gold', n: 'Midas', d: 'Catch a golden koi', k: { c: '#ffd84d', p: '#fff9d6', pat: 'gold' } },
    { id: 'close', n: 'Nerva', d: 'Make a close call', k: { c: '#1b2a49', p: '#ff5d4d', pat: 'line', eye: '#ffc531' } },
    { id: 'combo', n: 'Quint', d: 'Reach a x5 combo', k: { c: '#ff5d4d', p: '#ffc531', pat: 'net' } },
    { id: 's25', n: 'Pearl', d: 'Score 25,000 in one run', k: { c: '#ffffff', p: '#cfe8ee', pat: 'net' } },
    { id: 'daily', n: 'Dawn', d: 'Finish a daily pond', k: { c: '#ff9cc2', p: '#ffc531', pat: 'half' } },
    { id: 'whole', n: 'Knot', d: 'Finish with all 3 ropes', k: { c: '#c9f26b', p: '#3d8b4e', pat: 'patch' } },
    { id: 'pike', n: 'Jaws', d: 'Loop a dazed pike', k: { c: '#2f5a48', p: '#8fd07a', pat: 'stripe', eye: '#ffc531' }, s: 1.3 },
    { id: 'goals', n: 'Clover', d: 'Claim a weekly mission', k: { c: '#9be07a', p: '#ffffff', pat: 'spot' } },
    { id: 'big', n: 'Goliath', d: '14 in one loop', k: { c: '#56657f', p: '#fff4e0', pat: 'patch' }, s: 1.4 },
    { id: 'week', n: 'Luna', d: 'Finish 7 daily ponds', k: { c: '#c8d6f5', p: '#3d5a94', pat: 'spot' } },
    { id: 's100', n: 'Regent', d: 'Score 100,000 in one run', k: { c: '#c22d1f', p: '#ffd84d', pat: 'gold', crown: true }, s: 1.25 },
    { id: 'dex', n: 'Aurora', d: 'Find all 34 fish of the free ponds', k: { c: '#fff6e6', p: '#ff7ddb', pat: 'stars', fin: '#6accff', tail: 1.8, fins: 1.5, orbit: '#ffc93f', crown: true }, s: 1.3 }
  ];
  const HABIT = { // what to say when it first swims into a loop, and in the album
    piranha: ['Piranha! It eats the fish beside it', 'Eats its neighbours'], trout: ['Rainbow Trout! It will leap out soon', 'Leaps out if you wait'], lion: ['Lionfish! Its spines slow the pikes', 'Slows the pikes'],
    eel: ['Electric Eel! Let go before it sparks', 'Shocks the rope, stuns pikes'], sword: ['Swordfish! Well caught', 'Darts, then rests'], mandarin: ['Mandarinfish! It calls fish from afar', 'Calls fish from afar'],
    guppy: ['Ribbon Guppy! The rest of its line follows', 'Swims in a line of five'], goby: ['Blush Goby! It joins only patient hands', 'Shy: hold and wait for it'], discus: ['Sunset Discus! It matches any colour', 'Matches any colour'], leaffish: ['Leaffish! Well spotted', 'Lies still, like a leaf'], moonfish: ['Moonfish! It grows while you hold', 'Counts up to 4 if you hold'],
    icechar: ['Ice Char! Hold 2 seconds to thaw it', 'Frozen: hold to thaw it'], namazu: ['Namazu! Worth 4 fish, but pike wake fast', 'Counts as 4, hurries the pike'], angler: ['Anglerfish! Its light gathers fish and pike', 'Gathers fish, and pike'], firemouth: ['Firemouth! It will fight off one pike', 'Turns back one pike'], coelacanth: ['Coelacanth! An old one, well caught', 'Comes at a x4 combo'] };
  const homes = id => Cinch.homesOf(id).map(q => A.PONDS.find(z => z.id === q).name), PAID = ['firemouth', 'coelacanth'], MAIN = SP.filter(f => !PAID.includes(f.id)), found = () => MAIN.filter(f => S.dex[f.id]).length;
  /* ---- the collection: every species caught, how often, and its best catch ---- */
  const FIND = [3, 6, 15, 50, 300, 1500], CATCH = [0, 0, 0, 3, 30, 300], SETS = [40, 80, 200, 600, 3000, 10000]; // coins for a first find, for any catch, and for finishing a tier
  function collect(e) { // returns the star of this loop
    let star = null, fresh = 0;
    for (const f of e.fish) {
      const q = SP[f.sid], v = Math.round(q.val * e.mul), pay = run.target || run.lesson ? 0 : CATCH[q.tier], had = S.dex[q.id], d = had || (S.dex[q.id] = [0, 0]); d[0]++; d[1] = Math.max(d[1], v); { const cm = Math.round(sim.cm(f) * 10) / 10; if (cm > (d[2] || 0)) { if (d[2] && q.tier > 1) run.long = `${q.name}: ${cm} cm, your longest`; d[2] = cm; } if (f.pearl) { d[3] = (d[3] || 0) + 1; toast(`A pearl ${q.name}! 1 in 300`, true); S.coins += 50; run.extra += 50; } if (q.id === POND_BY[sim.P.id].own) run.own = (run.own || 0) + 1; } if (q.tier > 1) sim.stats.rare = (sim.stats.rare || 0) + 1; if (q.tier > 4) sim.stats.myth = (sim.stats.myth || 0) + 1; S.coins += pay; run.extra += pay; // a friend's pond can be replayed, so it pays for finds, not for repeats
      if (!had) { fresh++; S.coins += FIND[q.tier]; run.extra += FIND[q.tier]; run.found.push(q.i); }
      S.catches = S.catches.concat({ id: q.id, v }).sort((a, b) => b.v - a.v).slice(0, 3);
      if (!star || (q.tier - star.q.tier || !had - !star.had || v - star.v) > 0) star = { q, v, had: !!had };
    }
    if (fresh) TIERS.forEach((t, i) => { if (!S.sets[i] && MAIN.every(q => q.tier !== i || S.dex[q.id])) { S.sets[i] = 1; S.coins += SETS[i]; run.extra += SETS[i]; (run.sets = run.sets || []).push(i); toast(`Every ${t.name} fish found! +${fmt(SETS[i])} coins`); Sfx.play('win'); } });
    if (fresh && MAIN.every(q => S.dex[q.id])) feat('dex');
    if (star) { star.fresh = fresh; if (!run.star || star.v > run.star.v) run.star = star; }
    return star;
  }
  let won = [];
  function feat(id) {
    if (S.feats[id]) return;
    S.feats[id] = 1; S.coins += 20; const f = FEATS.find(x => x.id === id); won.push(f); save();
    if (mode === 'play' && !run.lesson) toast(`${f.n} joined your pond! +20 coins`);
  }

  /* ---- daily: one UTC day boundary for everyone ---- */
  const today = () => new Date().toISOString().slice(0, 10);
  const dayNo = d => Math.round((Date.parse(d) - Date.parse('2026-12-24')) / 864e5);
  const dailySeed = d => hash('cinch|' + d) % Code.seedMax;
  const dailyDone = () => S.daily.date >= today() && Date.parse(S.daily.date) - Date.now() < 7 * 864e5; // turning the clock back gives no extra tries, but a badly wrong clock does not lock dailies for years
  const twistOf = d => { const k = Object.keys(TWISTS); const i = (dayNo(d) - 1) % k.length; return k[i < 0 ? i + k.length : i || 0]; }, pondOf = d => POND[(((dayNo(d) * 7 + 3) % 10) + 10) % 10 || 0].id, nameOfPond = id => A.PONDS.find(q => q.id === id).name; // a phone clock can say any year

  /* every daily pond has a bronze, a silver and a gold score. They come from test players on each twist, not from people, so expect to move them */
  const marks = d => Cinch.MEDALS[twistOf(d)][POND_BY[pondOf(d)].i], unit = d => TWISTS[twistOf(d)].unit || 'points', METAL = ['', 'Bronze', 'Silver', 'Gold'];
  const medal = (d, s) => marks(d).filter(n => s >= n).length, disc = m => `<i class="md m${m}"><svg class="i" aria-hidden="true"><use href="#i-fish"/></svg></i>`;
  /* the one thing you are nearest to finishing, whatever kind of thing it is */
  function nextUp() {
    const o = [], nx = goalRope(), w = days(S.week.mask), np = A.PONDS.filter(q => q.runs > S.runs && !hasPond(q)).sort((a, b) => a.runs - b.runs)[0], own = SP.find(q => q.id === POND_BY[S.pond].own).name;
    if (np) o.push({ t: `${np.name} opens`, n: `${np.runs - S.runs} run${np.runs - S.runs > 1 ? 's' : ''} to go`, q: S.runs / np.runs });
    for (const g of Meta.pondGoals(S, S.pond, own)) if (!g.ok && g.got) o.push({ t: g.text.replace('here', `in ${nameOfPond(S.pond)}`), n: `${fmt(g.got)}/${fmt(g.need)}`, q: g.got / g.need });
    if (nx && S.coins < nx.price) o.push({ t: `${nx.name} rope`, n: `${fmt(nx.price - S.coins)} coins to go`, q: S.coins / nx.price });
    for (const id in GROW) if (S.feats[id]) { const [k, a, b] = GROW[id], v = S.life[k], z = v < a ? a : b; if (v < z) o.push({ t: `${GROWS[k]}, and ${FEATS.find(f => f.id === id).n} grows`, n: `${fmt(v)}/${fmt(z)}`, q: v / z }); }
    if (!S.week.paid && w) o.push({ t: 'Five dailies this week', n: `${w}/${WEEK}`, q: w / WEEK });
    if (Meta.levelOf(S.pass.xp) < Meta.SEASON.levels) { const v = S.pass.xp % Meta.SEASON.step; o.push({ t: `Pass level ${Meta.levelOf(S.pass.xp) + 1}`, n: `${fmt(Meta.SEASON.step - v)} XP to go`, q: v / Meta.SEASON.step }); }
    for (const m of jobs()) if (!m.done && m.got < m.need) o.push({ t: m.text, n: `${fmt(m.got)}/${fmt(m.need)}`, q: m.got / m.need });
    TIERS.forEach((t, i) => { const all = MAIN.filter(q => q.tier === i), got = all.filter(q => S.dex[q.id]).length; if (got && got < all.length) o.push({ t: `Every ${t.name} fish`, n: `${got}/${all.length}`, q: got / all.length }); });
    return o.sort((a, b) => b.q - a.q)[0];
  }
  /* any five dailies between Monday and Sunday pay out; a missed day resets nothing */
  const WEEK = 5, days = m => { let n = 0; for (; m; m >>= 1) n += m & 1; return n; };
  function week(d) { const n = Date.parse(d) / 864e5 + 3, id = Math.floor(n / 7), w = S.week; if (w.id !== id && S.week0.id === id) { S.week = S.week0; S.week0 = w; } else if (w.id !== id) S.week0 = w, S.week = { id, mask: 0, sum: 0, last: w.id === id - 1 ? w.sum : 0, paid: 0, med: 0 }; /* the other week is kept, so a clock that was briefly wrong loses nothing */ return n % 7; }
  function weekStep(d, s) { const bit = week(d), w = S.week; if (!(w.mask >> bit & 1)) { const m = medal(d, s); w.med += m * 4 ** bit; if (m) S.med['-bsg'[m]]++; } w.mask |= 1 << bit; w.sum += s; if (!w.paid && days(w.mask) >= WEEK) { w.paid = 1; return 200; } return 0; }
  /* album fish grow twice as you keep doing what won them */
  const GROW = { first: ['fish', 500, 2500], match: ['match', 20, 100], eight: ['big', 40, 200], gold: ['gold', 30, 150], close: ['close', 30, 150], pike: ['pike', 10, 50] };
  const GROWS = { fish: 'Catch fish', match: 'One-colour loops', big: 'Loops of 8 or more', gold: 'Golden koi', close: 'Close calls', pike: 'Loop dazed pike' }; // what to do, in the words of the next goal
  const grown = id => GROW[id] ? GROW[id].slice(1).filter(n => S.life[GROW[id][0]] >= n).length : 0;


  /* ---- canvas ---- */
  const cv = $('cv'), wc = $('wc'); let g = cv.getContext('2d'); Water.init(wc);
  let vw = 0, vh = 0, till = [340, 60], sharp = 2, dpr = 1, k = 1, ox = 0, oy = 0, wq = 1, slowT = 0, dropAt = 0, capped = false;
  function layout() {
    const r = $('app').getBoundingClientRect(); vw = r.width; vh = r.height; dpr = Math.min(sharp, window.devicePixelRatio || 1);
    cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr); Water.size(vw, vh, wq);
    const top = $('hud').hidden ? 100 : $('hud').offsetHeight - 51, av = vh - top - 6; // the pond keeps its original size on every screen: checked against the first release
    k = Math.min(vw / W, av / H, 4 / 3); ox = (vw - W * k) / 2; oy = top + (av - H * k) / 2;
    room();
    if (!$('hud').hidden) till = [(vw - 62 - ox) / k, ($('purse').offsetTop + 13 - oy) / k]; // where won coins fly to
  }
  addEventListener('resize', () => { layout(); if (paused || mode === 'over') draw(0); }); // resizing clears the canvas

  /* ---- run state ---- */
  let sim = new Sim({ seed: (Math.random() * 2 ** 32) >>> 0, tutorial: true }), mode = 'home', run = null, paused = false;
  let fx = [], parts = [], texts = [], freeze = 0, shake = 0, clock = 0, acc = 0, last = 0, banner = 0, shown = 0, fly = [], flash = 0, bump = 0, beatT = 0, count = 0, gasp = 0, pull = 0, tip = null, due = null, drill = false, reveal = null, cash = [], veil = 0;
  const icon = n => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`, coin = '<i class="cn"></i>';
  const has = q => q.pass ? Meta.passHas(S, 'rope', q.id, Shop.owned) : S.ropes.includes(q.id), hasPond = p => p.pass ? Meta.passHas(S, 'pond', p.id, Shop.owned) : S.runs >= p.runs || S.ponds.includes(p.id), hasFx = id => S.fxs.includes(id) || Meta.passHas(S, 'fx', id, Shop.owned), hasPrint = id => S.prints.includes(id) || Meta.passHas(S, 'print', id, Shop.owned);
  const rope = () => A.ROPES.find(r => r.id === S.rope && has(r)) || A.ROPES[0], pond = () => mode !== 'home' && run ? A.PONDS.find(p => p.id === sim.P.id) : A.PONDS.find(p => p.id === S.pond && hasPond(p)) || A.PONDS[0], GEARS = [['std', 0], ['long', 6], ['magnet', 10], ['iron', 15]], hasGear = id => S.runs >= GEARS.find(q => q[0] === id)[1], gear = () => GEAR[S.gear] && hasGear(S.gear) ? S.gear : 'std', forSale = q => q.price !== undefined && !has(q);
  const buzz = p => { if (S.set.haptics) Native.buzz(p); };
  const wave = (x, y, p) => Water.ripple(x * k + ox, y * k + oy, p);

  /* dares: one small promise for every run, a little harder each time. It waits until you manage it, and eases off after every four misses */
  const DARES = [ // the five steps, the words, what is counted, and the most it may ever ask for
    [[6, 9, 12, 15, 17], n => `Catch ${n} in one loop`, 'best', 24], [[2, 3, 4, 5, 5], n => `Reach a x${n} combo`, 'maxCombo', 5],
    [[5000, 15000, 40000, 80000, 150000], n => `Score ${fmt(n)}`, 'score', 1e6], [[1, 2, 3, 5, 7], n => n > 1 ? `Make ${n} close calls` : 'Make a close call', 'close', 14],
    [[1, 2, 3, 4, 5], n => n > 1 ? `Bank ${n} one-colour loops` : 'Bank a one-colour loop', 'match', 8]], HAUL = [[60, 80, 100, 130, 160], n => `Catch ${n} fish`, 'fish', 400]; // stands in for the combo dare once a big combo is nothing new
  function dare() {
    const i = S.dare % 5, tier = Math.min(4, Math.floor(S.dare / 5)), d = i === 1 && S.form.maxCombo >= 3.5 ? HAUL : DARES[i], [steps, words, key, most] = d;
    const raw = Math.min(most, Math.max(steps[tier], S.form[key] || 0)) * Math.max(.4, 1 - .15 * Math.floor(S.miss / 4)), need = raw > 9999 ? Number(raw.toPrecision(2)) : raw > 999 ? Math.round(raw / 1000) * 1000 : Math.ceil(raw - .5) || 1;
    return { text: words(need), need, have: (key === 'score' ? sim.score : sim.stats[key]) || 0, pay: 30 + tier * 15 };
  }
  const learnForm = (s, st) => { for (const k of FORM) { const v = k === 'score' ? s : st[k] || 0; S.form[k] = S.form[k] == null ? v : S.form[k] * .65 + v * .35; } };
  const trialNow = () => run.trial.k === 'clean' ? run.clean == null ? sim.score : run.clean : sim.stats[run.trial.k] || 0;
  function trialStep() { // stars are won the moment they are earned, so leaving early never loses one
    if (!run.trial) return; const q = Meta.trialStep(S, run.trial.id, trialNow()); run.best3 = Math.max(run.best3 || 0, q.got); if (q.won) { run.stars = (run.stars || 0) + q.won; run.starPay = (run.starPay || 0) + q.pay; run.extra += q.pay; Sfx.play('win'); buzz(30); toast(`${q.got} star${q.got > 1 ? 's' : ''}! +${q.pay} coins`, true); }
  }
  function dareStep() {
    if (run.lesson || run.dared) return; const d = dare(); if (d.have < d.need) return;
    run.dared = d; S.dare++; S.miss = 0; S.coins += d.pay; Sfx.play('win'); toast(`Dare done! +${d.pay} coins`);
  }
  function start(o) {
    Sfx.init(); o = o || {};
    if (!S.taught && (o.daily || o.deep || o.seed != null)) { // the lesson pauses the clock, so it never runs inside a scored challenge
      due = o; modal('One quick lesson first', `<p>Learn the rope in a practice pond, then come straight back.${o.daily ? ' Your daily try is safe.' : ''}</p><button class="btn big" id="l-go">Start the lesson</button>`); $('l-go').onclick = () => { closeModal(true); start(); }; onX = () => { due = null; }; return;
    }
    const teach = drill || !S.taught;
    const free = !o.daily && !o.deep && !o.target, trial = o.trial && !teach ? Meta.TRIALS.find(q => q.id === o.trial) : null, where = o.pond || (o.daily ? pondOf(today()) : S.pond), pid = free && !hasPond(A.PONDS.find(q => q.id === where) || { runs: 1e9 }) ? 'lagoon' : where, ease = free && !teach ? S.runs < 1 ? 1 : S.runs < 5 || S.runs < 15 && S.best < 40000 ? 2 : 0 : teach ? 1 : o.target ? o.ease | 0 : 0, kit = free && !teach && !trial ? gear() : 'std';
    const seed = o.seed != null ? o.seed : o.daily ? dailySeed(today()) : Math.floor(Math.random() * Code.seedMax);
    run = { seed, deep: !!o.deep, daily: o.daily ? today() : '', target: o.target || 0, pond: pid, ease, kit, step: 0, revived: false, coins: 0, done: false, lost: 0, extra: 0, told: {}, found: [], star: null, trial, clean: null, teach, lesson: teach, fair: 0, hold: 0 };
    sim = new Sim({ seed, tutorial: teach, school: teach, ease, pond: pid, gear: kit, twist: run.daily ? twistOf(run.daily) : '', endless: run.deep }); fx = []; parts = []; texts = []; fly = []; won = []; cash = []; veil = 1; shake = shown = flash = bump = count = gasp = pull = 0; tip = reveal = null; A.forget(); $('home').classList.remove('go'); freeze = acc = 0; paused = false; finger = null;
    mode = 'play'; dress(); show(null); $('hud').hidden = false; layout(); hudState = {}; $('hud').classList.toggle('deep', run.deep); hud();
    $('b-skip').hidden = !teach; $('app').classList.toggle('lesson', teach); hint(teach ? 'Draw a loop around some fish' : '');
    if (!teach) say(run.deep ? 'Endless' : run.daily ? TWISTS[twistOf(run.daily)].name : run.target ? `Beat ${fmt(run.target)}` : trial ? trial.name : 'Go fish!', A.SUN);
    if (!teach) { const R = POND_BY[pid]; if (trial) toast(`${trial.text}. Stars at ${trial.at.map(fmt).join(', ')}`); else if (run.daily) toast(TWISTS[twistOf(run.daily)].note); else if (!run.deep) { if (S.runs === 0) coach('hold', 'Hold longer for more. Let go before a pike bites'); else if (((S.pm[pid] || {}).r || 0) < 3) { toast(R.tip); toast(`Dare: ${dare().text}`); } else toast(`Dare: ${dare().text}`); } else toast('Catch fish to mend your line'); if (kit !== 'std') toast(`${GEAR[kit].name}: ${GEAR[kit].cost.toLowerCase()}`); }
  }
  const say = (s, c) => { texts.push({ s, c, rays: c === A.SUN, band: true, x: W / 2, y: sim && sim.loop ? (sim.loop.c.y > H / 2 ? 60 : H - 60) : H * .36, z: 40, t: 0, d: 1.25 }); };
  const bulge = { x: 0, y: 0 }; // where the rope last gave way to a fish
  const hint = s => { $('hint').hidden = !s; if (s) $('hint').textContent = s; $('hint').dataset.n = run && run.lesson ? `${Math.min(4, run.step + 1)} of 4` : ''; };
  const hush = () => { const d = $('toast').firstChild; if (d && toastT) toasts.unshift(d.textContent); clearTimeout(toastT); toastT = 0; $('toast').replaceChildren(); }; // nothing talks over a reveal
  let toasts = [], toastT = 0, purseT = 0; // two messages at once take turns, so neither is lost
  function toast(s, now) { // now: advice that is only useful this second goes first, and the message it displaces comes back after it
    if (now && toastT) { clearTimeout(toastT); toastT = 0; const d = $('toast').firstChild; if (d) toasts.unshift(d.textContent); }
    if ($('intro')) return void setTimeout(() => toast(s, now), 300); // never say it behind the opening
    if (toastT || reveal) { if (toasts.length < 3) toasts.push(s); return; } const d = document.createElement('div'); d.textContent = s; $('toast').replaceChildren(d); setTimeout(() => d.remove(), 2400); toastT = setTimeout(() => { toastT = 0; if (toasts.length) toast(toasts.shift()); }, 1300); }
  /* advice that turns up when it is useful. Each piece is given a few times at most, and all of it can be turned off */
  function coach(key, s, most = 3, now = true) { if (!S.set.hints || run.lesson || (S.tips[key] || 0) >= most) return false; S.tips[key] = (S.tips[key] || 0) + 1; toast(s, now); return true; }
  const green = () => S.life.pike + (run ? sim.stats.pike : 0) < 3; // has not yet looped enough pike to need no telling
  const dazedTip = () => { if (green()) coach('daze', 'Stars mean it is dazed. Loop the pike!', 8); };
  const burst = (x, y, n, cs, v, look, out = 0) => { if (calm) return; for (let i = 0; i < n && parts.length < 160; i++) { const a = Math.random() * 6.28, s = (v || 120) * (.3 + Math.random()); parts.push({ x: x + Math.cos(a) * out, y: y + Math.sin(a) * out, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 2 + Math.random() * 5, c: cs[i % cs.length], look, t: 0, d: .4 + Math.random() * .5 }); } };
  const payout = (n, x, y) => { const s = $('purse'); clearTimeout(purseT); purseT = setTimeout(() => { s.classList.add('on'); purseT = setTimeout(() => s.classList.remove('on'), 2200); }, 600); const m = Math.min(8, Math.ceil(n / 3)); for (let i = 0; i < m; i++) cash.push({ x: x + (Math.random() - .5) * 50, y: y + (Math.random() - .5) * 40, t: -.75 - i * .06, d: .6, v: n / m }); }; // coins already in the purse, flown there for show

  function onEvent(e) {
    switch (e.e) {
      case 'lock': Sfx.play('lock', e.n); buzz(12); flash = 1; wave(sim.loop ? sim.loop.c.x : 195, sim.loop ? sim.loop.c.y : 320, .5); if (run.lesson) hint(['Caught! Lift your finger to land them', 'Keep holding. More fish are coming', 'Hold on\u2026 let the pike come', sim.loop && sim.loop.pk.length ? 'Got it! Now let go' : 'That missed the pike. Let go and try again'][run.step]); if (run.daily && !S.daily.used) spend(); break;
      case 'join': Sfx.play('join', e.n); bump = 1; bulge.x = e.x; bulge.y = e.y; wave(e.x, e.y, .5); burst(e.x, e.y, 6, [A.MILK], 80, 'b'); if (run.lesson && run.step < 3) hint(run.step === 1 ? `${e.n} fish! Now let go` : run.step ? 'More fish! Wait for the pike\u2026' : 'Lift your finger to land them'); break;
      case 'drop': if (e.p && e.p.length > 2) fx.push({ t: 0, d: .28, p: e.p, sink: true }); if (run.teach) hint('Cross your own line to close the loop'); break;
      case 'empty': Sfx.play('empty'); fx.push({ t: 0, d: .3, p: e.p, sink: true, closed: true }); texts.push({ s: 'Empty', c: A.MILK, x: e.c.x, y: e.c.y, z: 26, t: 0, d: .8 }); if (run.teach) hint('No fish in there. Try a bigger loop'); break;
      case 'bank': {
        spend();
        Sfx.play('bank', e.n); buzz([12, 248, 30]); run.hold = clock + .62; const purse = S.coins;
        fx.push({ t: 0, d: e.n > 9 ? .64 : e.n > 5 ? .54 : .44, cinch: true, n: e.n, pts: e.pts, close: e.close, p: e.p, c: e.c, pike: e.pike, fish: e.fish.map(f => ({ ...f, ...(f.lay ? { x: f.lay.x, y: f.lay.y, a: f.ra, s: f.s * f.lay.z } : {}) })) });
        const x = clamp(e.c.x, 90, W - 90), y = clamp(e.c.y, 90, H - 60);
        const low = e.c.y < H - 190; /* the words sit under the knot, so the fish fly up out of it in the clear */ texts.push({ s: '+' + fmt(e.pts), c: A.SUN, x, y: low ? y + 78 : y - 54, z: clamp(26 + e.n * 2, 28, 52), t: -.32, d: 1.15 }); if (!e.fish.length) popScore();
        const tag = e.pike ? 'Pike caught!' : e.spare < 1.2 ? `${e.spare.toFixed(1)}s to spare!` : e.heat >= 1.3 ? `Nerve x${e.heat.toFixed(1)}` : e.lit ? 'Last light! x1.5' : e.same ? 'All one colour! x2' : e.n >= 12 ? 'Colossal!' : e.n >= 8 ? 'Big haul!' : e.sec && !run.deep ? '+3 seconds' : '';
        if (e.next > e.combo) texts.push({ s: `Combo x${e.next}!`, c: A.SUN, x: clamp(x, 110, W - 110), y: low ? y + 154 : y - 98, z: 22 + e.next * 2.4, rays: e.next > 2, t: -.32, d: 1.2 });
        if (tag) texts.push({ s: tag, c: e.close ? A.CORAL : A.MILK, x: clamp(x, 152, W - 152), y: low ? y + 117 : clamp(y + 46, 0, H - 24), z: e.close ? 31 : 22, t: -.32, d: 1.2 });
        if (e.knit) toast('Brave! A rope is tied back on', true);
        const star = collect(e);
        if (star && star.q.tier < 4 && (star.had || star.q.tier < 2 || run.lesson)) { texts.push({ s: `${star.had ? '' : 'New! '}${star.q.name} +${fmt(star.v)}`, c: A.RARITY[star.q.tier], x: (h => clamp(x, h, W - h))(Math.min(W / 2, 12 + `${star.had ? '' : 'New! '}${star.q.name} +${fmt(star.v)}`.length * (star.q.tier > 1 ? 25 : 19) * .3)), y: low ? y + 117 : clamp(y + 46, 0, H - 24), z: star.q.tier > 1 ? 25 : 19, t: tag ? -1.35 : -.5, /* waits its turn: one message at a time */ d: star.q.tier > 1 ? 1.7 : 1.2 }); if (star.q.tier === 3) Sfx.play('epic'); }
        else if (star) { const m = star.q.tier > 4; hush(); reveal = { t: 0, d: m ? 3 : star.q.tier < 4 ? 1.35 : 1.7, ...star }; freeze = reveal.d; finger = null; $('told').textContent = `${TIERS[star.q.tier].name} catch: ${star.q.name}, ${fmt(star.v)} points`; Sfx.play(m ? 'myth' : 'legend'); buzz(m ? [40, 80, 40, 80, 40, 200, 160] : [30, 60, 90]); }
        if (e.dazed && !e.pike) dazedTip(); else if (!run.lesson && !e.close && !e.pike && e.heat > 1.15 && S.runs > 0 && !S.life.pike && !run.late) { run.late = 1; coach('late', 'Let go even later to daze the pike', 2); }
        if (!e.nerve && e.n >= 3 && S.runs < 4 && !run.nudge && !run.lesson) { run.nudge = 1; coach('nudge', 'Hold until 2 more fish swim in to grow your combo', 3, false); }
        if (e.pike) feat('pike');
        feat('first'); if (e.same) feat('match'); if (e.n >= 8) feat('eight'); if (e.n >= 14) feat('big'); if (e.gold) feat('gold'); if (e.close) feat('close'); if (e.next >= 5) feat('combo');
        if (!run.deep) { if (sim.score >= 25000) feat('s25'); if (sim.score >= 100000) feat('s100'); }
        if (run.lesson) learn(e);
        if (run.target && !run.beat && sim.score > run.target) { run.beat = true; Sfx.play('win'); say('Friend beaten!', A.SUN); }
        trialStep(); dareStep(); if (S.coins > purse) payout(S.coins - purse, x, y); stash(); // the phone can close the game at any moment
        const md = run.daily ? medal(run.daily, sim.tally()) : 0; if (md > (run.med || 0)) { run.med = md; Sfx.play('win'); say(`${METAL[md]} medal!`, md === 3 ? A.SUN : md === 2 ? A.MILK : '#ffab6b'); run.passed = true; } // one banner at a time
        if (!run.target && !run.passed && bestOf() && sim.score > bestOf()) { run.passed = true; Sfx.play('win'); say('New best!', A.SUN); }
        break;
      }
      case 'snap': { if (run.clean == null) run.clean = sim.score; const b = e.why === 'shock' || e.why === 'fray' || e.why === 'vent' ? null : sim.pikes.reduce((m, o) => !m || Math.hypot(o.x - e.x, o.y - e.y) < Math.hypot(m.x - e.x, m.y - e.y) ? o : m, null); if (b) b.ch = .42; } Sfx.play('snap'); buzz([60, 40, 90]); freeze = .14; shake = 14; wave(e.x, e.y, 1.3); run.lost = Math.max(run.lost, e.lost);
        if (e.p.length > 3) { let bi = 0, bd = 1e9; e.p.forEach((o, i) => { const q = Math.hypot(o.x - e.x, o.y - e.y); if (q < bd) { bd = q; bi = i; } }); if (e.closed) e.p = e.p.slice(bi).concat(e.p.slice(0, bi)); else e.cut = clamp(bi, 1, e.p.length - 1); } // it parts where it was bitten
        fx.push({ t: 0, d: .7, p: e.p, snap: true, cut: e.cut, x: e.x, y: e.y }); burst(e.x, e.y, 18, [rope().a, A.CORAL], 210);
        texts.push({ s: e.why === 'inside' ? 'Pike in the loop!' : e.why === 'shock' ? 'Zapped!' : e.why === 'fray' ? 'Your line frayed!' : e.why === 'vent' ? 'Burnt through!' : 'Snapped!', c: A.CORAL, x: clamp(e.x, 130, W - 130), y: clamp(e.y, 80, H - 60), z: 32, t: 0, d: 1.2 }); if (e.lost > 300 && e.closed) texts.push({ s: `-${fmt(e.lost)}`, c: A.MILK, x: clamp(e.x, 130, W - 130), y: clamp(e.y, 80, H - 60) + 36, z: 22, t: 0, d: 1.2 }); if (run.lesson) { hint('Too late! Let go before it touches the rope'); break; } if (e.why === 'vent') toast('Keep the rope off a vent that is glowing'); else if (e.why === 'fray') { if (sim.ropes > 0) toast('Bank fish faster to mend it'); } else if (e.why === 'shock') toast('Let go before the eel sparks'); else if (e.why === 'inside') coach('inside', 'Only loop a pike when it has stars round its head', 4); else if (S.runs < 3) coach('snap', e.closed ? 'Let go sooner, before it hits the rope' : 'Pike bite the rope while you draw too', 5); break;
      case 'pike': { if (run.lesson) break; const k = sim.pikes[sim.pikes.length - 1].kind.id, seen = run.told['p' + k]; run.told['p' + k] = 1; if (S.runs < 3 && coach('pike', 'Pike! Let go before it hits your rope', 4, false)) break; toast(seen ? 'Another pike!' : ({ darter: 'A darter! Slow to start, then very fast', lurker: 'A lurker. Slow, but sneaky', circler: 'A circler! It swims round before it strikes', feinter: 'A feinter! Its first rush is a bluff', grim: 'Old Grim! Slow, and worth 6 if you loop him' })[k] || 'A hunter! It charges straight at you'); break; }
      case 'trait': { const id = SP[e.sid].id; if (!HABIT[id] || run.told[id] || (S.dex[id] || [0])[0] > 4) break; run.told[id] = 1; toast(HABIT[id][0], true); break; }
      case 'eaten': Sfx.play('empty'); wave(e.x, e.y, .6); burst(e.x, e.y, 9, [A.CORAL, A.MILK], 90); texts.push({ s: 'Chomp!', c: '#ff9c85', x: clamp(e.x, 60, W - 60), y: e.y, z: 20, t: 0, d: .8 }); break;
      case 'leap': Sfx.play('join', 6); wave(e.x, e.y, .8); wave(e.tx, e.ty, .9); burst(e.tx, e.ty, 9, [A.MILK], 110, 'b'); texts.push({ s: 'It leapt out!', c: A.MILK, x: clamp(e.tx, 90, W - 90), y: clamp(e.ty - 20, 60, H - 40), z: 20, t: 0, d: 1 }); break;
      case 'spark': if (!sim.loop) break; Sfx.play('charge'); buzz([20, 40, 20]); texts.push({ s: 'Let go!', c: A.SUN, x: clamp(sim.loop.c.x, 90, W - 90), y: sim.loop.c.y, z: 30, t: 0, d: .9 }); break;
      case 'charge': Sfx.play('charge'); buzz(18); if (run.lesson && run.step === 2) hint('Now! Let go!'); break;
      case 'feint': wave(e.x, e.y, .8); texts.push({ s: 'Bluff!', c: A.MILK, x: clamp(e.x, 70, W - 70), y: e.y, z: 22, t: 0, d: .9 }); break;
      case 'fend': Sfx.play('snap'); wave(e.x, e.y, 1); texts.push({ s: 'Firemouth fights!', c: A.SUN, x: clamp(e.x, 130, W - 130), y: e.y, z: 22, t: 0, d: 1 }); break;
      case 'ice': Sfx.play('snap'); shake = 8; dazedTip(); wave(e.x, e.y, 1.6); burst(e.x, e.y, 16, [A.MILK, '#a5d9ee'], 190); texts.push({ s: 'Crack!', c: A.MILK, x: clamp(e.x, 70, W - 70), y: e.y, z: 28, t: 0, d: 1 }); break;
      case 'flush': Sfx.play('join', 5); wave(e.x, e.y, 1.2); burst(e.x, e.y, 10, [A.MILK], 120, 'b'); texts.push({ s: 'Out they come!', c: A.SUN, x: clamp(e.x, 120, W - 120), y: e.y - 40, z: 22, t: 0, d: 1 }); break;
      case 'erupt': Sfx.play('leap'); shake = Math.max(shake, 5); wave(e.x, e.y, 1.8); burst(e.x, e.y, 14, [A.ORANGE, A.SUN], 200); break;
      case 'lamp': Sfx.play('gold'); break;
      case 'tile': Sfx.play('win'); toast(e.n < 3 ? `Tile lit. ${3 - e.n} to go` : 'All three! The gate is opening', true); break;
      case 'gate': Sfx.play('gold'); wave(W / 2, 20, 2); say('The gate opens!', A.SUN); break;
      case 'ripe': Sfx.play('join', 8); texts.push({ s: SP[e.sid].id === 'icechar' ? 'Thawed!' : `Counts ${e.n}`, c: A.MILK, x: clamp(e.x, 60, W - 60), y: e.y, z: 19, t: 0, d: .8 }); break;
      case 'slip': toast('The ladder slips. Start again from 2', true); break;
      case 'tally': break;
      case 'water': { const R = POND_BY[e.id]; veil = .6; A.forget(); run.reach = (run.reach || 1) + 1; say(nameOfPond(e.id), A.SUN); toast(R.tip, true); break; }
      case 'gold': Sfx.play('gold'); break;
      case 'frenzy': { Sfx.play('frenzy'); say('Frenzy! x2', A.SUN); if (run.deep) break; const gap = (run.target || S.best) - sim.score; if (gap > 0 && gap < sim.score * .5) toast(`${fmt(gap)} to beat ${run.target ? 'your friend' : 'your best'}`); break; }
      case 'wave': say(`Wave ${e.w}`, A.SUN); Sfx.play('gold'); toast(e.gift ? 'Still here! You win a rope back' : e.w === 2 ? 'The pike are getting faster' : `${Meta.clock(sim.t)} and counting`); break;
      case 'rare': { const q = SP[e.sid]; Sfx.play('omen', q.tier); buzz(24); toast(q.tier > 4 ? 'Something mythic is here!' : 'A legendary fish swims in!'); break; }
      case 'gone': toast('It got away...'); break;
      case 'shoal': toast('A shoal is passing!'); Sfx.play('gold'); break;
      case 'over': run.why = e.why; Sfx.play('over'); banner = 1.15; mode = 'ending'; hint(''); shown = sim.score; hud(); stash(); say(e.why === 'time' ? 'Time!' : 'Out of rope!', A.MILK); break;
    }
  }

  /* the lesson: land a loop, lure more in, then let go in front of a pike, then loop the dazed pike, which waits for you. Nothing in it can be lost, and it waits as long as it is needed */
  function learn(e) {
    if (run.step === 0) { run.step = 1; hint('Great! Loop again, but keep holding this time'); }
    else if (run.step === 1) { if (e.lured > 0) { run.step = 2; sim.spawnPike(); hint('More fish pay far more. Now, here comes a pike\u2026'); setTimeout(() => { if (run && run.lesson && run.step === 2 && sim.state === 'idle') hint('Loop some fish. Hold until the pike charges'); }, 2400); } else hint('Hold a little longer, until more fish swim in'); }
    else if (run.step === 2 && e.heat > 1) {
      run.step = 3; run.gx = 0; const k = sim.pikes.filter(q => !(q.gone > 0)).sort((a, b) => Math.hypot(a.x - e.c.x, a.y - e.c.y) - Math.hypot(b.x - e.c.x, b.y - e.c.y))[0] || (sim.spawnPike(), sim.pikes[sim.pikes.length - 1]);
      k.x = clamp(k.x, 100, W - 100); k.y = clamp(k.y, 130, H - 170); k.daze = 1e9; k.st = 'daze'; hint('So close, you dazed it! Stars mean you can loop the pike. Try it');
    } else if (run.step === 3 && !e.pike) hint('Good, but go for the pike with the stars');
    else if (run.step === 3) { hint(''); $('b-skip').hidden = true; run.step = 4; const me = run; const end = () => { if (run !== me || mode !== 'play') return; if (paused) return setTimeout(end, 400); taught(); }; setTimeout(end, 1300); }
    else hint('Safe, but small. Hold until the pike charges');
  }
  function taught(skip) { S.taught = true; drill = false; $('toast').hidden = false; save(); paused = true; count = 0; hint(''); $('b-skip').hidden = true; modal(skip ? 'The basics' : 'You\u2019ve got the knack', `<ul class="inc"><li><b>Hold</b> to lure more fish in</li><li><b>More fish</b> pay far more</li><li><b>Let go</b> before the pike bites. The later, the better</li><li><b>Stars round a pike?</b> It\u2019s dazed. Loop it for a big bonus</li></ul><button class="btn big" id="l-end">${due ? 'Carry on' : 'Go fish'}</button>`, () => { const o = due || {}; due = null; run.done = true; paused = false; start(o); }); settleIn(); $('l-end').onclick = () => closeModal(); }
  const bestOf = () => run && run.deep ? S.deep.s : run && run.daily ? 0 : S.best;
  /* ---- hud: touch the DOM only when a value changes ---- */
  const ask = () => run && run.deep ? `${nameOfPond(sim.P.id)}` : sim.T.casts ? `${sim.casts} cast${sim.casts === 1 ? '' : 's'} left` : sim.want != null ? `Find: ${SP[sim.want].name}` : sim.T.orders ? `Bank exactly ${sim.ask()}` : sim.T.by === 'rung' ? `Bank ${sim.ask()} or more` : sim.T.by ? sim.T.unit[0].toUpperCase() + sim.T.unit.slice(1) : '';
  const short = n => n > 9999 ? `${fmt(Math.floor(n / 1000))}k` : fmt(n), left1 = n => n > 9999 ? `${fmt(Math.ceil(n / 1000))}k` : fmt(n);
  /* the one thing worth chasing right now, with how far you have got: a friend's score, the next star, the next medal, your best once it is close, or the dare */
  function chase() {
    if (!run || run.lesson || run.deep || mode === 'home') return ''; const s = sim.score, of = (t, a, b) => `${t} ${short(a)}/${short(b)}`;
    if (run.target) return s > run.target ? 'In the lead!' : `${left1(run.target - s + 1)} to win`;
    if (run.trial) { const v = trialNow(), n = Meta.starsAt(run.trial, v); return n > 2 ? 'Three stars!' : of(['1 star', '2 stars', '3 stars'][n], v, run.trial.at[n]); }
    if (run.daily) { const v = sim.tally(), n = medal(run.daily, v); return n > 2 ? 'Gold medal!' : of(METAL[n + 1], v, marks(run.daily)[n]); }
    if (S.best && s <= S.best && s > S.best * .75) return `${left1(S.best - s + 1)} to best`;
    if (run.dared) return 'Dare done'; const d = dare(); return of('Dare', d.have, d.need);
  }
  let hudState = {};
  function popScore() { const el = $('score'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
  function hud() {
    const h = hudState, set = (id, v, f) => { if (h[id] !== v) { h[id] = v; f(v); } };
    if (sim.T.by) shown = sim.tally(); else if ((!fly.length && clock >= run.hold) || sim.over) shown = Math.abs(sim.score - shown) < 30 ? sim.score : shown + (sim.score - shown) * .16;
    set('sc', Math.round(shown), v => { $('score').textContent = fmt(v); });
    set('ro', sim.ropes, v => { $('ropes').innerHTML = Array.from({ length: Math.max(sim.T.ropes, 1) }, (_, i) => `<i class="${i < v ? '' : 'off'}"></i>`).join(''); });
    if (run && run.deep) { set('dt', Math.floor(sim.t), v => { $('secs').textContent = Meta.clock(v); }); set('dl', Math.ceil(sim.left), v => { $('bar').classList.toggle('hot', v <= 9); if (v <= 5 && v > 0 && mode === 'play') Sfx.play('tick'); }); } else set('se', Math.ceil(sim.left), v => { $('secs').textContent = v; $('bar').classList.toggle('hot', v <= 10); if (v <= 5 && v > 0 && mode === 'play') Sfx.play('tick'); });
    $('bar').firstElementChild.style.transform = `translateX(${clamp(sim.left / (run && run.deep ? DEEP.line : sim.T.time), 0, 1) * 100 - 100}%)`; // the rope runs out
    set('co', sim.combo, v => { $('chip').textContent = `x${v} combo`; $('chip').classList.toggle('on', v > 1); $('chip').classList.toggle('hi', v > 3); });
    set('cn', Math.round(S.coins - cash.reduce((n, c) => n + c.v, 0)), v => { $('cash').textContent = fmt(v); }); set('wet', sim.P.id, v => $('app').classList.toggle('ruins', v === 'ruins'));
    set('lv', ask() || chase(), v => { const cut = v.includes('/') ? v.lastIndexOf(' ') + 1 : 0, u = document.createElement('u'); u.textContent = v.slice(0, cut); $('lv').replaceChildren(u, v.slice(cut)); /* a small phone has room for the numbers only when they are long */ $('lv').classList.toggle('on', !!v); $('lv').classList.toggle('long', v.length > 13); });
    set('cq', sim.combo > 1 ? Math.ceil(clamp(sim.comboT / sim.T.comboTime, 0, 1) * 40) * 2.5 : 100, v => { $('chip').style.setProperty('--q', v + '%'); $('chip').classList.toggle('low', v < 30); });
  }

  /* ---- input: first finger only ---- */
  let finger = null;
  function world(e) {
    const r = cv.getBoundingClientRect(), y = e.clientY - r.top;
    const lift = S.set.lift && e.pointerType === 'touch' ? 46 * clamp((vh - y) / 110, 0, 1) : 0; // keep the rope visible above the thumb
    return [(e.clientX - r.left - ox) / k, (y - lift - oy) / k];
  }
  cv.addEventListener('pointerdown', e => {
    Sfx.init(); if (paused && count > 0 && finger === null) { finger = e.pointerId; try { cv.setPointerCapture(finger); } catch (x) { /* synthetic pointer */ } tip = world(e); return; } // ready during the countdown
    if (reveal) { if (reveal.t > .7) { reveal = null; freeze = 0; } return; }
    if (mode !== 'play' || paused) return;
    if (finger !== null && finger !== e.pointerId) { if (sim.state === 'held' || sim.rope.length > 5) return; if (sim.state === 'draw') { sim.up(); sim.events = sim.events.filter(q => q.e !== 'drop'); } } // a palm or a resting thumb gives way to the finger that is drawing
    finger = e.pointerId; try { cv.setPointerCapture(finger); } catch (x) { /* synthetic pointer */ }
    if (sim.state === 'held') sim.up(); // recover from a lift the system never reported
    tip = world(e); sim.down(...tip);
  });
  cv.addEventListener('pointermove', e => {
    if (e.pointerId !== finger || mode !== 'play') return;
    tip = world(e); if (!paused) sim.move(...tip);
  });
  const lift = e => { if (e.pointerId !== finger) return; finger = null; if (mode === 'play' && !paused) sim.up(); };
  cv.addEventListener('pointerup', lift);
  cv.addEventListener('pointercancel', lift);
  for (const t of ['touchmove', 'gesturestart', 'contextmenu']) document.addEventListener(t, e => { if (e.target === cv || t === 'gesturestart') e.preventDefault(); }, { passive: false });

  /* ---- render ---- */
  const looks = () => FEATS.filter(f => S.feats[f.id]);
  const AIR = Array.from({ length: 12 }, (_, i) => ({ a: (i * 137) % 390, b: (i * 211) % 700, s: .7 + (i % 4) * .22, v: 9 + (i % 5) * 4 }));
  let dtv = 0;
  function habit(f, q0) { // a small dial that runs down beside the fish on a timer
    const at = spot(f), z = at.z || 1, x = at.x + 15 * z, y = at.y - 20 * z;
    if (f.trait === 'calls') { if (!calm) { const q = clock * .8 % 1, c = sim.loop.c; g.save(); g.strokeStyle = A.PINK; g.globalAlpha = .8 * (1 - q); g.lineWidth = 3; g.lineJoin = 'round'; A.path(g, q0.map(o => { const d = Math.hypot(o.x - c.x, o.y - c.y) || 1, m = 1 + (8 + q * 46) / d; return { x: c.x + (o.x - c.x) * m, y: c.y + (o.y - c.y) * m }; }), true); g.stroke(); g.restore(); } return; } // the call spreads out from the rope, never over the catch
    const left = f.trait === 'shocks' ? 1 - f.in / Cinch.FUSE : f.trait === 'leaps' ? 1 - f.in / 2.8 : f.trait === 'eats' ? 1 - f.in % 2.2 / 2.2 : 0; if (left <= 0) return;
    const hot = left < .32, r = hot && !calm ? 9 + Math.sin(clock * 20) * 1.2 : 8.5; g.save(); g.fillStyle = A.INK; A.ell(g, x, y, r, r); g.fillStyle = hot ? A.CORAL : f.trait === 'shocks' ? A.SUN : A.MILK; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r - 2.4, -1.571, -1.571 + 6.283 * left); g.closePath(); g.fill(); g.restore();
  }
  function halo(f, tier) { // rarity shows before the catch: the rarer the fish, the more strands turn round it
    const at = spot(f), big = tier > 3, n = [0, 0, 5, 8, 11, 14][tier], z = f.s * (big ? 38 : 31) * (at.z || 1), ck = calm ? 1 : clock, on = big && f.life != null ? Math.ceil(clamp(f.life / 20, 0, 1) * n) : n; g.save(); g.fillStyle = A.RARITY[tier];
    g.globalAlpha = on < n && f.life < 5 && !calm ? .6 + .4 * Math.sin(clock * 14) : .95; g.beginPath(); for (let i = 0; i < on; i++) { const a = i * 6.2832 / n + ck * (big ? .5 : .25); A.lens(g, at.x + Math.cos(a) * z, at.y + Math.sin(a) * z, z * 3.4 / n + 4, big ? 5 : 3.4, a + 1.571 + .35); } g.fill(); // a visitor's strands go out one by one: that is how long it will stay
    if (tier === 5) { const q = ck * .5 % 1; g.globalAlpha = .8 * (1 - q); g.strokeStyle = A.MILK; g.lineWidth = 3; g.beginPath(); g.arc(at.x, at.y, z * (.9 + q), 0, 6.29); g.stroke(); } g.restore();
  }
  /* a legend gets its own moment. The pond stands still, so it never costs the player time */
  const wide = () => ox / k;
  function drawReveal() {
    const R = reveal, m = R.q.tier > 4, c = A.RARITY[R.q.tier], t = R.t, k0 = m ? .75 : .18, on = clamp((t - k0) / .28, 0, 1), out = clamp((R.d - t) / .25, 0, 1), cx = W / 2, cy = H * .42, k = A.LOOKS[R.q.id], x0 = -wide() - 30, x1 = W + wide() + 30;
    g.save(); g.globalAlpha = out; g.fillStyle = A.INK; g.globalAlpha = out * .96 * clamp(t / .16, 0, 1); g.fillRect(-900, -900, W + 1800, H + 1800); g.globalAlpha = out;
    if (m && on < 1 && !calm) { const q = clamp(t / k0, 0, 1); g.fillStyle = c; for (let i = 0; i < 5; i++) { const z = 1 - (q + i * .2) % 1; g.globalAlpha = out * q * (1 - z); A.swell(g, x0, x1, cy, 3 + z * 9); g.save(); g.translate(0, (i % 2 ? 1 : -1) * z * 280); g.fill(); g.restore(); } g.globalAlpha = out; } // the strands draw in before it shows itself
    if (on > 0) { // then one band swells open around the catch, between two lengths of your own rope
      const e = calm ? 1 : 1 - (1 - on) ** 3, bob = calm ? 0 : Math.sin(t * 2) * 3, h = (128 + bob) * e; g.fillStyle = c; A.swell(g, x0, x1, cy, h); g.fill(); g.fillStyle = A.mix(c, A.MILK, .45); A.swell(g, x0 + 20, x1 - 20, cy, h * .72); g.fill();
      for (const up of [true, false]) A.rope(g, A.edge(x0, x1, cy, h, up), false, rope(), clock, 13);
      const tl = 21 * (k.tail || 1), nose = k.sword ? 21 : 5, z = Math.min(m ? 3.6 : 3.1, W * .86 / (A.longOf(1, k) + tl + nose)) * (calm ? 1 : .55 + .45 * e), x = cx + (tl - nose) / 2 * z - (calm ? 0 : (1 - e) * 260), body = A.straight(x, cy, -.1 + (calm ? 0 : Math.sin(t * 1.6) * .05), A.longOf(z, k), calm ? 1.4 : t * 7, 5 * z); A.koi(g, body, z, k, calm ? 1.4 : t * 7, false, true);
      const pop = calm ? 1 : on < 1 ? .6 + on * .5 : 1.1 - Math.min(.1, (t - k0 - .28) * .5);
      text(TIERS[R.q.tier].name + (R.had ? '' : ' - new!'), cx, cy - 196, (m ? 32 : 28) * pop, c, out * on); text(R.q.name, cx, cy + 196, Math.min(44, 560 / R.q.name.length) * pop, A.MILK, out * on); text('+' + fmt(R.v), cx, cy + 244, 40 * pop, A.SUN, out * on); if (!R.had && HABIT[R.q.id]) text(HABIT[R.q.id][1], cx, cy + 284, 22 * pop, A.MILK, out * on);
    }
    if (!calm && on > 0 && t - k0 < .2) { g.globalAlpha = (1 - (t - k0) / .2) * .5; g.fillStyle = A.MILK; g.fillRect(-900, -900, W + 1800, H + 1800); }
    g.restore();
  }
  /* the catch, tidied for the eye only: held fish circle one way, spread out, and shrink a little when it is crowded. The rules never read any of this */
  const spot = f => f.lay || f, SPOTS = [[.29, .6], [0, .82], [-.3, .62]];
  function school(list, alpha) {
    const L = sim.loop, on = []; let room = 0;
    for (const f of list) {
      const x = f.x + Math.cos(f.a) * f.v * DT * alpha, y = f.y + Math.sin(f.a) * f.v * DT * alpha, o = f.lay;
      if (L && f.on) { const q = f.lay = o || { x, y, z: 1 }, K = A.look(f.sid), n = A.longOf((f.gold ? 1.3 : f.s) * 1.06, K); q.n = n; q.h = A.girth(K) * n; q.fx = x; q.fy = y; room += n * q.h * 1.25; on.push(f); }
      else if (o) { if (Math.hypot(x - o.fx, y - o.fy) > 50) { f.lay = null; continue; } const e = Math.exp(-9 * dtv); o.x = x + (o.x - o.fx) * e; o.y = y + (o.y - o.fy) * e; o.z = 1 + (o.z - 1) * e; o.fx = x; o.fy = y; if (o.z > .99 && Math.hypot(o.x - x, o.y - y) < 1) f.lay = null; } // let go: back to where it really is
    }
    const free = list.filter(f => !f.on && !f.lay), room2 = sim.rope.length > 1 ? 0 : 1; // loose fish give each other a little elbow room, and swim exactly where they are the moment you draw
    if (dtv) { const e = 1 - Math.exp(-(room2 ? 4 : 14) * dtv); for (const f of free) { f.ex = f.nx || 0; f.ey = f.ny || 0; } for (let turn = 0; turn < 4; turn++) for (let i = 0; i < free.length; i++) for (let j = i + 1; j < free.length; j++) { const p = free[i], q = free[j], x = q.x + q.ex - p.x - p.ex, y = q.y + q.ey - p.y - p.ey, d = Math.hypot(x, y) || .1, z = 29 * (p.s + q.s); if (d < z && room2) { const m = (z - d) / d * .3; p.ex -= x * m; p.ey -= y * m; q.ex += x * m; q.ey += y * m; } } if (!room2) for (const f of free) f.ex = f.ey = 0;
      for (const f of free) { const m = Math.hypot(f.ex, f.ey), z = m > 22 ? 22 / m : 1; f.nx = (f.nx || 0) + (f.ex * z - (f.nx || 0)) * e; f.ny = (f.ny || 0) + (f.ey * z - (f.ny || 0)) * e; } }
    if (!on.length || !dtv) return;
    const fit = clamp(Math.sqrt(3.14 * L.r * L.r * .7 / room), .48, 1), ease = 1 - Math.exp(-7 * dtv), push = 1 - Math.exp(-16 * dtv), P = L.p, c = L.c, discs = [];
    for (const f of on) {
      const o = f.lay, dx = o.x - c.x, dy = o.y - c.y, d = Math.hypot(dx, dy) || 1, w = f.trait || SP[f.sid].tier > 2 ? Math.max(fit, .8) : fit; o.z += (w - o.z) * ease; o.mx = o.my = 0;
      if (!calm) { const v = 20 * Math.min(1, d / 24) * dtv; o.x -= dy / d * v; o.y += dx / d * v; }
      const a = f.ra == null ? f.a : f.ra, to = d > 9 ? Math.atan2(dx, -dy) : a; f.ra = a + Math.atan2(Math.sin(to - a), Math.cos(to - a)) * ease;
    }
    for (let turn = 0; turn < 3; turn++) {
      discs.length = 0; for (const f of on) { const o = f.lay, ca = Math.cos(f.ra), sa = Math.sin(f.ra); for (const [u, m] of SPOTS) discs.push([o.x + ca * u * o.n * o.z, o.y + sa * u * o.n * o.z, Math.max(o.h * m, o.n * .1) * o.z, o]); o.mx = o.my = 0; }
      for (let i = 0; i < discs.length; i++) for (let j = i - i % 3 + 3; j < discs.length; j++) { const p = discs[i], q = discs[j], x = q[0] - p[0], y = q[1] - p[1], z = p[2] + q[2], e = x * x + y * y; if (e >= z * z) continue; const d = Math.sqrt(e) || .01, m = (z - d) / d * .3, u = d < .1 ? .3 : x * m, v = d < .1 ? (i % 2 ? .3 : -.3) : y * m; p[3].mx -= u; p[3].my -= v; q[3].mx += u; q[3].my += v; }
      for (const p of discs) { // and every one stays inside the rope
        let best = 1e9, bx = 0, by = 0, inn = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[j], b = P[i], ex = b.x - a.x, ey = b.y - a.y, t = clamp(((p[0] - a.x) * ex + (p[1] - a.y) * ey) / (ex * ex + ey * ey || 1), 0, 1), x = a.x + ex * t, y = a.y + ey * t, d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < best) { best = d; bx = x; by = y; } if (a.y > p[1] !== b.y > p[1] && p[0] < a.x + (p[1] - a.y) * ex / ey) inn = !inn; }
        const d = Math.sqrt(best) || .01, want = Math.min(p[2] + 7, L.r * .6), go = inn ? want - d : want + d; if (go > 0) { const m = go / d * (inn ? .6 : -.6); p[3].mx += (p[0] - bx) * m; p[3].my += (p[1] - by) * m; }
      }
      for (const f of on) { const o = f.lay, m = Math.hypot(o.mx, o.my), z = m > 14 ? 14 / m : 1; o.x += o.mx * z * push; o.y += o.my * z * push; }
    }
  }
  const label = () => { const L = sim.loop; let a = 1e9, b = -1e9; for (const o of L.p) { a = Math.min(a, o.y); b = Math.max(b, o.y); } return { a, b, x: clamp(L.c.x, 80, W - 80), y: a > 78 ? a - 52 : b < H - 80 ? b + 44 : L.c.y }; }; // the count sits beside the loop, never over the catch
  const eyeOn = { x: 0, y: 0 }; // what a fish is thinking shows in its face
  function mind(q) {
    const f = q.f, p = q.p; p.look = null; p.mood = 0; p.shut = !calm && (clock * .23 + f.id * .377) % 1 < .03; if (mode === 'home') return; let near = f.on ? 150 : 120, pk = null; for (const o of sim.pikes) { const d = Math.hypot(o.x - f.x, o.y - f.y); if (d < near) { near = d; pk = o; } }
    if (pk) { p.look = pk; p.mood = 1; p.shut = false; } else if (sim.rope.length > 1) { const e = sim.rope[sim.rope.length - 1]; if (Math.hypot(e.x - f.x, e.y - f.y) < 170) { eyeOn.x = e.x; eyeOn.y = e.y; p.look = eyeOn; } }
  }
  function dark(f) { // Deep Ocean: only what is near the rope, or lit by the jellyfish, can be made out. Pike are never hidden
    if (mode === 'home' || f.on) return 1; if (f.trait === 'hides') return .72 + .28 * Math.sin(sim.t * 2.1); if (sim.feat.id !== 'deep') return 1; const c = sim.loop ? sim.loop.c : sim.rope.length ? sim.rope[sim.rope.length - 1] : null, d = c ? Math.hypot(f.x - c.x, f.y - c.y) - (sim.loop ? sim.loop.r : 0) : 999; return Math.max(.3, sim.glow(), clamp(1 - (d - 80) / 60, 0, 1));
  }
  function drawFish(list, alpha) {
    const pets = mode === 'home' ? looks() : [], ink = pond().print;
    let up = 0, dn = 1; if (mode === 'home') { list = list.slice(0, 5); const a = (gapY - gap / 2 + 30 - oy) / k, b = (big ? big.y - big.h - 26 - oy : 500) / k; up = a; dn = Math.max(.12, (b - a) / H); } // on the menu they keep to the open water above Play
    if (mode !== 'home') school(list, alpha);
    const at = list.map((f, i) => {
      const o = f.lay, pet = pets[i], s = pet ? (pet.s || 1) * 1.3 * (1 + .16 * grown(pet.id)) : (f.gold ? 1.3 : f.s) * (o ? 1.06 * o.z : mode === 'home' ? 1.06 : .98), nx = pet || o ? 0 : f.nx || 0, ny = pet || o ? 0 : f.ny || 0;
      const K = pet ? pet.k : A.look(f.sid);
      f.ph = (f.ph == null ? f.id * 1.7 : f.ph) + dtv * (4.5 + f.v * .085);
      const x = o ? o.x + Math.cos(f.ra) * o.n * o.z * .14 : f.x + nx + Math.cos(f.a) * f.v * DT * alpha, y = o ? o.y + Math.sin(f.ra) * o.n * o.z * .14 : up + dn * (f.y + ny + Math.sin(f.a) * f.v * DT * alpha), fa = dn === 1 ? f.a : Math.atan2(Math.sin(f.a) * dn, Math.cos(f.a));
      if (f.ra == null) f.ra = fa; if (!o || !f.on) f.ra += Math.atan2(Math.sin(fa - f.ra), Math.cos(fa - f.ra)) * (1 - Math.exp(-10 * dtv)); // steady heads against a tight rope
      return { f, s, k: K, p: A.chain(f.id, x, y, f.ra, A.longOf(s, K), f.ph, (3.4 + f.v * .035) * s) };
    });
    for (const q of at) { q.p.thin = q.f.on; mind(q); if (!q.f.on) A.shadow(g, q.p, q.s, q.k); }
    at.sort((a, b) => !!a.f.on - !!b.f.on || (a.f.on && a.f.trait ? 1 : 0) - (b.f.on && b.f.trait ? 1 : 0) || (a.f.on ? b.s - a.s : 0)); // in the loop small fish lie on top, and anything on a timer lies over them all
    const lb = sim.loop && sim.loop.n && mode !== 'home' ? label() : null; // a loose fish passing under the count fades, so the number and the fish never fight
    let held = 0; const below = []; for (const q of at) { if (q.f.on && !held) { held = 1; below.length = 0; g.save(); A.path(g, sim.loop.p, true); g.clip(); } // nothing caught ever pokes through the rope
      g.globalAlpha = lb && !q.f.on && Math.abs(q.f.x - lb.x) < 82 && q.f.y > lb.y - 46 && q.f.y < lb.y + 56 ? .32 : 1; const dim = dark(q.f); if (dim < 1) g.globalAlpha = Math.min(g.globalAlpha, dim); const tier = mode === 'home' || dim < .6 ? 0 : SP[q.f.sid].tier; const c = spot(q.f); if (tier > 1 && !q.f.gold) halo(q.f, tier); if (q.f.gold) { g.fillStyle = '#ffd35c'; g.beginPath(); for (let i = 0; i < 7; i++) { const a = i * .8976 + (calm ? 0 : clock * .8); A.lens(g, c.x + Math.cos(a) * 41 * (c.z || 1), c.y + Math.sin(a) * 41 * (c.z || 1), 17 * (c.z || 1), 4.6, a + 1.9); } g.fill(); } const r = A.longOf(q.s, q.k) * .5; if (q.f.on) A.cast(g, null, q.p, q.s, q.k, pond().pale); else { let u = null; for (const b of below) if ((b.x - c.x) ** 2 + (b.y - c.y) ** 2 < (b.r + r) ** 2) { u = u || new Path2D(); u.addPath(b.p.fins); u.addPath(b.p.body); } if (u) A.cast(g, u, q.p, q.s, q.k, pond().water); }
      A.koi(g, q.p, q.s, q.k, q.f.ph, ink); below.push({ x: c.x, y: c.y, r, p: q.p }); } if (held) g.restore(); g.globalAlpha = 1;
  }
  function text(s, x, y, z, c, a) { // flat letters with one dark edge
    z *= .84; g.save(); g.globalAlpha = a; g.font = `${z}px Chango, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const mw = g.measureText(s).width; if (mw > W - 28) { z *= (W - 28) / mw; g.font = `${z}px Chango, sans-serif`; }
    g.strokeStyle = A.INK; g.lineWidth = Math.max(5, z * .26); g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y); g.restore();
  }
  const shadeOf = {};
  function sunburst(x, y, r, a, c) { g.save(); g.globalAlpha = a; g.fillStyle = c; g.beginPath(); for (let i = 0; i < 12; i++) { const q = i * .5236 + .2; A.lens(g, x + Math.cos(q) * r, y + Math.sin(q) * r * .8, r * .42, 7, q); } g.fill(); g.restore(); }
  const blind = (n, f) => { g.beginPath(); for (let i = 0; i < n; i++) f(i); g.fill(); };

  let tug = 0; const lp = { x: 0, y: 0, r: 60 };
  function bendWater() { // the sea bends round whatever the rope is holding
    const L = sim.loop, h = mode === 'home' && gap >= 110 && hero; if (L) { let m = 0; for (const o of L.p) m += Math.hypot(o.x - L.c.x, o.y - L.c.y); lp.x = L.c.x * k + ox; lp.y = L.c.y * k + oy; lp.r = m / L.p.length * k; } else if (h) { lp.x = vw / 2; lp.y = gapY; lp.r = heroR(); }
    tug += ((L || h ? .8 : 0) - tug) * (dtv ? Math.min(1, dtv * 9) : 0); Water.loop(lp.x, lp.y, lp.r, tug);
  }
  /* the pond's own rule, drawn from the very numbers the rules use, so what you see is exactly what counts */
  const TINT = ['#ff5a4e', '#ffc531', '#dfeaff', '#ff8fbe'], disk = (x, y, r, c, a = 1) => { g.globalAlpha = a; g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 6.29); g.fill(); g.globalAlpha = 1; };
  function under1(P) {
    const F = sim.feat, id = F.id, t = calm ? 1 : clock, u = sim.t - sim.t0; g.save(); g.lineCap = g.lineJoin = 'round';
    if (id === 'lagoon') { const x0 = -ox / k - 10, x1 = W + ox / k + 10, y = x => 430 - x * .52; for (const [c, h, a] of [['#0a6f9c', 53, .3], ['#f3cf86', 48, .62], ['#ffe3a8', 34, .4]]) { g.globalAlpha = a; g.fillStyle = c; g.beginPath(); g.moveTo(x0, y(x0) - h); for (let i = 1; i <= 12; i++) { const x = x0 + (x1 - x0) * i / 12; g.lineTo(x, y(x) - h + Math.sin(i * 1.7) * 3); } for (let i = 12; i >= 0; i--) { const x = x0 + (x1 - x0) * i / 12; g.lineTo(x, y(x) + h + Math.sin(i * 1.3) * 3); } g.closePath(); g.fill(); } g.fillStyle = '#dba95c'; g.globalAlpha = .8; g.beginPath(); for (let i = 0; i < 9; i++) A.lens(g, 20 + i * 45, y(20 + i * 45) + (i * 23 % 50) - 25, 26, 3, -.48); g.fill(); }
    if (id === 'blossom') { const p = sim.petals(); if (p) { const a = p.on ? Math.min(1, (10 - p.q) / 1.5) : p.q / 1.5 * .6; disk(p.x, p.y, p.r + 6, P.deep, .22 * a); disk(p.x, p.y, p.r, P.bloom, .3 * a); g.globalAlpha = a; for (let i = 0; i < 26; i++) { const q = i * 2.4 + t * .15, r = p.r * Math.sqrt((i + .5) / 26); g.fillStyle = i % 3 ? P.bloom : A.MILK; g.beginPath(); A.lens(g, p.x + Math.cos(q) * r, p.y + Math.sin(q) * r, 15, 6, q * 1.7); g.fill(); } } }
    if (id === 'sunset') { const b = sim.beam(); if (b !== null) { g.fillStyle = P.light; g.globalAlpha = .34; g.fillRect(b - 45, -160, 90, H + 320); g.globalAlpha = .4; g.fillRect(b - 26, -160, 52, H + 320); } }
    if (id === 'forest') for (const o of F.list) { const on = o.wait <= 0; g.translate(o.x, o.y); g.rotate(o.a); g.fillStyle = 'rgba(10,42,94,.3)'; A.ell(g, 5, 9, 60, 22); for (const [c, w] of [[A.INK, 40], ['#7a5238', 32], ['#9a6d48', 14]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-42, 0); g.lineTo(42, 0); g.stroke(); } for (const x of [-52, 52]) { blobAt(x, 0, 12, A.INK); if (on) for (const e of [-4, 4]) { blobAt(x, e, 3.4, A.MILK); blobAt(x + (x > 0 ? 1 : -1), e, 1.7, A.INK); } } g.rotate(-o.a); if (o.hold > 0) { g.strokeStyle = A.SUN; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 40, -1.57, -1.57 + 6.28 * o.hold / 1.1); g.stroke(); } }
    if (id === 'moonlit') for (const o of F.list) { const c = sim.lamp(o); disk(c.x, c.y, 40 + Math.sin(t * 2 + o.a) * 2, '#ffd98a', .22); disk(c.x, c.y, 27, '#ffd98a', .3); g.fillStyle = A.INK; g.fillRect(c.x - 16, c.y - 18, 32, 36); g.fillStyle = '#ffb84a'; g.fillRect(c.x - 13, c.y - 15, 26, 30); g.fillStyle = '#fff0c0'; g.fillRect(c.x - 6, c.y - 15, 12, 30); }
    if (id === 'frozen') for (const o of F.list) { const n = 9, shape = (z, dx, dy) => { g.beginPath(); for (let i = 0; i < n; i++) { const a = i / n * 6.283, q = z * (1 + Math.sin(i * 2.3 + o.x) * .1); g.lineTo(o.x + dx + Math.cos(a) * q, o.y + dy + Math.sin(a) * q); } g.closePath(); }; if (o.off > 0) { g.globalAlpha = .5; g.strokeStyle = A.MILK; g.lineWidth = 3; g.setLineDash([6, 9]); shape(o.r * Math.max(.3, 1 - o.off / 15), 0, 0); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; continue; } shape(o.r, 4, 7); g.fillStyle = 'rgba(10,42,94,.3)'; g.fill(); shape(o.r, 0, 0); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = A.INK; g.lineWidth = 4; g.stroke(); shape(o.r * .66, -3, -4); g.fillStyle = '#d8f0fa'; g.fill(); }
    if (id === 'print') { const w = sim.swirl(); run1.a = (run1.a || 0) + w * dtv * .5; g.strokeStyle = P.light; g.lineWidth = 7; for (let j = 0; j < 3; j++) for (const [m, q] of [[1, .5], [.62, .6], [.3, .7]]) { g.globalAlpha = .34 * Math.abs(w); g.beginPath(); g.ellipse(W / 2, H / 2, 165 * m, 265 * m, 0, run1.a / m + j * 2.09, run1.a / m + j * 2.09 + q * 1.6); g.stroke(); } }
    if (id === 'volcano') { const v = sim.vent(); F.list.forEach(o => { const hot = v && v.x === o.x && v.y === o.y, q = hot ? v.q : 0; disk(o.x, o.y, o.r + 7, A.INK); disk(o.x, o.y, o.r + 2, '#4a2c48'); disk(o.x, o.y, o.r - 8, hot ? v.hot ? '#ffe08a' : '#ff7a2f' : '#8a3320'); if (hot && !v.hot) { g.strokeStyle = Math.floor(q * 5) % 2 ? A.WARN : A.CORAL; g.lineWidth = 6; g.beginPath(); g.arc(o.x, o.y, o.r + 10 + (2.2 - q) * 16, 0, 6.29); g.stroke(); } }); }
    if (id === 'ruins') F.list.forEach((o, i) => { const x = W / 2 + (i - 1) * 62, y = 34, now = !o.ok && F.list.findIndex(z => !z.ok) === i; g.fillStyle = A.INK; g.fillRect(x - 27, y - 23, 54, 46); g.fillStyle = o.ok ? A.SUN : now ? '#f3ead0' : '#a9a288'; g.fillRect(x - 23, y - 19, 46, 38); A.fish(g, x - 3, y, 0, .62, { ...A.LOOKS.goldfish, c: TINT[o.k], f: TINT[o.k], p: A.MILK, q: A.MILK }, now ? t * 4 : 1); if (now) { g.strokeStyle = A.WARN; g.lineWidth = 4; g.strokeRect(x - 27, y - 23, 54, 46); } });
    g.restore();
  }
  const run1 = {}, blobAt = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 6.29); g.fill(); };
  function over1(P) { // the parts that must never be hidden by a fish
    const id = sim.feat.id; if (id === 'volcano') { const v = sim.vent(); if (v && !v.hot) text('!', v.x, v.y + 1, 34, A.WARN, 1); else if (v && v.q < 3) { const u = (v.q - 2.2) / .8; g.save(); g.globalAlpha = 1 - u; g.fillStyle = '#ffb04a'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * .628; A.lens(g, v.x + Math.cos(a) * (20 + u * 44), v.y + Math.sin(a) * (20 + u * 44), 36, 10, a); } g.fill(); g.restore(); } }
    for (const f of sim.fish) if (f.pearl && !(calm && 0)) { const c = spot(f), q = calm ? .6 : .5 + .5 * Math.sin(clock * 5 + f.id); A.star(g, c.x + 9, c.y - 10, 7 + q * 5, '#ffffff'); }
    for (const f of sim.fish) if (f.trait === 'thaws' && !sim.ripe(f)) { const c = spot(f), z = 24 * (1 - (f.on ? f.in / f.need * .5 : 0)); g.save(); g.globalAlpha = .55; g.fillStyle = '#e6f8ff'; g.strokeStyle = A.INK; g.lineWidth = 3; g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(c.x + Math.cos(i * 1.047 + .4) * z * 1.3, c.y + Math.sin(i * 1.047 + .4) * z); g.closePath(); g.fill(); g.globalAlpha = 1; g.stroke(); g.restore(); }
  }
  /* what a landed loop looks like. Looks only, half a second, always under the fish */
  function flourish(id, x, y, u, big) {
    const v = 1 - (1 - u) ** 2, R = 40 + v * (80 + big * 34), n = 12 + big * 4; g.save(); g.globalAlpha *= 1 - u * u;
    for (let i = 0; i < n; i++) { const a = i * 6.2832 / n, q = R * (.7 + (i * 37 % 10) * .05), X = x + Math.cos(a) * q, Y = y + Math.sin(a) * q; if (id === 'bubbles') A.bubble(g, X, Y - u * 26, 6 + i % 4 * 3); else if (id === 'ember') { g.fillStyle = [A.ORANGE, A.SUN, A.CORAL][i % 3]; g.beginPath(); A.lens(g, X, Y - u * 44, 24 * (1 - u) + 5, 8, -1.57 + Math.sin(i * 9) * .5); g.fill(); } else if (id === 'petals') { const s = a + u * 3; g.fillStyle = i % 3 ? A.PINK : A.MILK; g.beginPath(); A.lens(g, x + Math.cos(s) * q, y + Math.sin(s) * q, 24, 10, s * 2); g.fill(); } }
    if (id === 'stars') for (let i = 0; i < 10; i++) { const a = i * .6283 + .3, q = R * (.75 + i % 3 * .16); A.star(g, x + Math.cos(a) * q, y + Math.sin(a) * q + u * 14, (11 + i % 3 * 5) * (1 - u * .6), i % 2 ? A.SUN : A.MILK); }
    if (id === 'ring') for (const [c, w] of [[A.INK, 11], [A.SUN, 5]]) { g.strokeStyle = c; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < 28; i++) { const a = i * .2244 + u, q = R + (i % 2 ? 11 : -11); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.stroke(); }
    g.restore();
  }
  const dusk = { p: null, c: null, a: 0, t: 0 }, pull1 = t => t < .06 ? 1 + t : t < .26 ? 1.06 - .95 * Math.pow((t - .06) / .2, 3) : .11;
  const KNOT = Array.from({ length: 30 }, (_, i) => { const a = i * .20944; return { x: (Math.sin(a) + 2 * Math.sin(2 * a)) * 6.4, y: (Math.cos(a) - 2 * Math.cos(2 * a)) * 6.4 }; }); // one real knot, tied where the rope pulled tight
  function draw(alpha) {
    const P = pond(); g.setTransform(dpr, 0, 0, dpr, 0, 0); if (Water.ok) { g.clearRect(0, 0, vw, vh); bendWater(); Water.draw(P, clock, calm); } else A.water(g, vw, vh, P, calm ? 0 : clock);
    A.place(g, P, vw, vh, calm ? 1 : clock, mode === 'home'); const sx = calm ? 0 : (Math.random() - .5) * shake, sy = calm ? 0 : (Math.random() - .5) * shake;
    g.save(); g.translate(ox + sx, oy + sy); g.scale(k, k);
    const soft = sim.feat.id === 'lagoon' || sim.feat.id === 'blossom'; if (soft) under1(P);
    if (mode !== 'home' && S.pm[P.id] && S.pm[P.id].d > 4) { const L1 = Array.from({ length: 21 }, (_, i) => ({ x: -10 + i * 20.5, y: 612 + Math.sin(i * .785) * 9 })); g.strokeStyle = A.INK; g.lineWidth = 3; A.path(g, L1, false); g.stroke(); L1.forEach((o, i) => { if (i % 2) return; const c = [A.SUN, A.PINK, P.light][i / 2 % 3]; g.globalAlpha = .3; g.fillStyle = c; A.ell(g, o.x, o.y + 6, 12, 12); g.globalAlpha = 1; g.fillStyle = A.INK; A.ell(g, o.x, o.y + 6, 7.5, 7.5); g.fillStyle = c; A.ell(g, o.x, o.y + 6, 5, 5); }); } // a finished pond keeps its lights
    const L = sim.loop, skin = rope(), V = L ? sim.preview() : null; let heat = 0;
    if (L) { // the pond outside the loop darkens as the stakes rise
      heat = clamp(1 - (sim.danger() - 10) / 115, 0, 1);
      A.path(g, L.p, true); g.rect(W + 80, -160, -W - 160, H + 320); g.fillStyle = shadeOf[P.deep] || (shadeOf[P.deep] = A.mix(P.deep, A.INK, .5)); g.globalAlpha = Math.min(.55, .2 + L.n * .014 + heat * .2); g.fill('evenodd'); g.globalAlpha = 1;
      A.path(g, L.p, true); g.strokeStyle = P.deep; g.lineWidth = 30; g.lineJoin = 'round'; g.stroke(); g.fillStyle = heat > .4 ? '#ffc2ad' : P.pale; g.globalAlpha = .93; g.fill(); g.globalAlpha = 1; // pale water inside, one dark ring outside
    }
    if (L) { const f = dusk; f.p = L.p; f.c = L.c; f.a = Math.min(.55, .2 + L.n * .014 + heat * .2); f.t = 0; }
    else if (dusk.p) { // let go: the light comes back while the pool draws shut with the rope
      const t = dusk.t += dtv, u = 1 - t / .3, c = dusk.c, e = fx.some(o => o.cinch && o.c === c) ? pull1(t) : 1; if (u <= 0) dusk.p = null; else { const p = dusk.p.map(o => ({ x: c.x + (o.x - c.x) * e, y: c.y + (o.y - c.y) * e })); A.path(g, p, true); g.fillStyle = P.pale; g.globalAlpha = .93 * Math.min(1, u * 1.6); g.fill(); g.rect(W + 80, -160, -W - 160, H + 320); g.fillStyle = shadeOf[P.deep] || P.deep; g.globalAlpha = dusk.a * u; g.fill('evenodd'); g.globalAlpha = 1; }
    }
    if (sim.feat.id && !soft) under1(P); // what the rule uses stays bright while you hold
    drawFish(sim.fish, alpha); if (sim.feat.id) over1(P);
    if (sim.rope.length > 1) {
      const end = tip ? { x: clamp(tip[0], 2, W - 2), y: clamp(tip[1], 2, H - 2) } : null, rp = end ? sim.rope.concat(end) : sim.rope; A.rope(g, rp, false, skin, 0);
      const s = rp[0], t = rp[rp.length - 1];
      g.strokeStyle = A.MILK; g.lineWidth = 3; g.setLineDash([5, 6]); g.beginPath(); g.arc(s.x, s.y, 15 + Math.sin(clock * 8) * 2, 0, 6.29); g.stroke(); g.setLineDash([]);
      g.fillStyle = A.INK; A.ell(g, t.x, t.y, 9.5, 9.5); g.fillStyle = A.SUN; A.ell(g, t.x, t.y, 6, 6);
    }
    if (L) { // taut rope: springs on lock, trembles as a pike closes in
      const sp = flash > 0 && !calm ? 1 + Math.sin(flash * 9) * .05 * flash : 1, tr = calm ? 0 : heat * 2.2;
      const gv = calm ? 0 : Math.sin(bump * 3.14) * 6, q = L.p.map((o, i) => { const X = o.x - L.c.x, Y = o.y - L.c.y, m = gv ? sp + gv * Math.exp(-((o.x - bulge.x) ** 2 + (o.y - bulge.y) ** 2) / 900) / (Math.hypot(X, Y) || 1) : sp; return { x: L.c.x + X * m + Math.sin(clock * 41 + i * .55) * tr, y: L.c.y + Y * m + Math.cos(clock * 37 + i * .62) * tr }; }); // it gives a little where a fish swims in
      if (sim.has('guards')) { g.save(); g.strokeStyle = 'rgba(255,214,190,.42)'; g.lineWidth = 27; g.lineJoin = 'round'; g.beginPath(); q.forEach(o => g.lineTo(o.x, o.y)); g.closePath(); g.stroke(); g.restore(); }
      A.rope(g, q, true, skin, clock * 2, 8.5 + flash * 5, heat * (calm ? 1 : .6 + .4 * Math.sin(clock * 24)));
      for (const f of sim.fish) if (f.on && f.trait) habit(f, q); // on top of everything, so a countdown is never hidden
      if (flash > .5) { A.path(g, q, true); g.strokeStyle = `rgba(255,255,255,${(flash - .5) * 1.6})`; g.lineWidth = 15; g.stroke(); }
    }
    for (const p of sim.pikes) {
      if (p.gone > 0) continue;
      p.wr = (p.wr || 6) + ((p.st === 'charge' ? 21 : p.st === 'daze' ? 2 : p.st === 'aim' ? 3 : 6) - (p.wr || 6)) * Math.min(1, dtv * 8); p.ph = (p.ph || 0) + dtv * p.wr;
      const u = p.st === 'aim' ? clamp(1 - p.tm / (p.t1 = Math.max(p.t1 || 0, p.tm)), 0, 1) : 0; p.co = u ? 18 * (1 - (1 - u) ** 2) : (p.co || 0) * Math.exp(-dtv * 28); p.ch = Math.max(0, (p.ch || 0) - dtv); // draws back like a spring, then lunges
      const near = L ? sim.danger() : 999, pa = p.a + (calm ? 0 : Math.sin(clock * 40) * .3 * p.ch / .42), body = A.chain('p' + sim.pikes.indexOf(p), p.x - Math.cos(pa) * (44 + p.co), p.y - Math.sin(pa) * (44 + p.co), pa, (p.kind.big ? 128 : p.kind.id === 'darter' ? 84 : 96) - p.co * .6, p.ph, p.st === 'charge' ? 11 : 7 + p.co * .35);
      if (p.st === 'aim' || p.st === 'charge') { g.save(); g.setLineDash([9, 13]); g.lineDashOffset = calm ? 0 : -clock * 60; g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.tx, p.ty); g.lineWidth = 11; g.strokeStyle = '#071018'; g.stroke(); g.lineWidth = 5.5; g.strokeStyle = A.WARN; g.stroke(); g.restore(); }
      if (p.kind.big && !calm) { g.save(); g.globalAlpha = .5; g.strokeStyle = A.SUN; g.lineWidth = 4; g.setLineDash([4, 12]); g.beginPath(); g.arc(p.x - Math.cos(pa) * 40, p.y - Math.sin(pa) * 40, 56, clock, clock + 6.28); g.stroke(); g.restore(); }
      if (p.st === 'daze') { // a dazed pike wears the loop it is asking for, and the loop runs out with the daze
        p.d1 = Math.max(p.d1 || 0, p.daze); const cx = p.x - Math.cos(pa) * 20, cy = p.y - Math.sin(pa) * 20, r = 62 + (calm ? 0 : Math.sin(clock * 7) * 3), left = p.daze > 1e6 ? 1 : p.daze / p.d1;
        g.save(); g.globalAlpha = .3; g.fillStyle = A.SUN; A.ell(g, cx, cy, r, r); g.globalAlpha = 1; g.lineCap = 'round'; for (const [w, c] of [[11, A.INK], [6, A.SUN]]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.arc(cx, cy, r, -1.57, -1.57 + 6.283 * left); g.stroke(); } g.restore();
      } else p.d1 = 0;
      A.pike(g, body, p.ph, p.ch > 0 ? 'charge' : p.st === 'daze' ? 'roam' : p.st, p.ch > 0 ? clamp((p.ch - .34) / .08, 0, 1) : p.st === 'charge' ? clamp(1.3 - near / 90, .25, 1) : 0, p.kind.id);
      if (p.st === 'daze') for (let i = 0; i < 3; i++) A.star(g, p.x + Math.cos(clock * 5 + i * 2.1) * 26, p.y - 18 + Math.sin(clock * 5 + i * 2.1) * 10, 15, A.MILK);
      if (p.st === 'daze' && S.set.hints && green() && !L && !(run && run.lesson)) { const y = p.y - Math.sin(pa) * 20; text('Loop it!', clamp(p.x - Math.cos(pa) * 20, 62, W - 62), y > 130 ? y - 86 : y + 88, 27, A.SUN, 1); }
      if (p.st === 'aim') { const x = clamp(p.x - Math.cos(p.a) * 56, 24, W - 24), y = clamp(p.y - Math.sin(p.a) * 56, 26, H - 26); g.fillStyle = A.WARN; A.ell(g, x, y, 21, 21); g.fillStyle = '#071018'; A.ell(g, x, y, 17.5, 17.5); text(p.kind.id === 'feinter' && !p.bluff ? '?' : '!', x, y + 1, 31, A.WARN, 1); }
    }
    if (gasp > 0) { g.fillStyle = `rgba(6,12,32,${.7 * gasp})`; g.fillRect(-600, -600, W + 1200, H + 1200); } // cinched it: for a beat there is only the rope
    for (const f of fx) {
      const t = Math.max(0, f.t), q = clamp(t / f.d, 0, 1);
      if (f.sink) { g.save(); g.globalAlpha = 1 - q; g.translate(0, q * q * 16); A.rope(g, f.p, !!f.closed, skin, 0, 8 - q * 3); g.restore(); continue; }
      if (f.snap) { g.save(); g.globalAlpha = 1 - q; if (f.p.length > 3) { const h = f.cut || f.p.length >> 1; [f.p.slice(0, h), f.p.slice(h)].forEach((z, i) => { g.save(); g.translate((i ? -1 : 1) * q * 26, q * q * 40); A.rope(g, z.map((o, j) => ({ x: o.x + Math.sin(j * .9 + t * 22) * 9 * (1 - q) * q * 3, y: o.y })), false, skin, 0); g.restore(); }); } g.restore(); continue; }
      const e = pull1(t), big = f.n > 9 ? 2 : f.n > 5 ? 1 : 0, end = f.d - .26, sp = clamp((t - .06) / .2, 0, 1) * 2.4, c = Math.cos(sp), z = Math.sin(sp);
      const T = o => { const x = (o.x - f.c.x) * e, y = (o.y - f.c.y) * e; return { x: f.c.x + x * c - y * z, y: f.c.y + x * z + y * c }; };
      if (t < .27) for (const b of f.fish) { const o = T(b); A.fish(g, o.x, o.y, b.a + sp, b.s * (.5 + e * .5), A.look(b.sid), clock * 30); }
      if (t < .26) A.rope(g, f.p.map(T).filter((_, i) => t < .2 || i % 3 === 0), true, skin, clock * 8, 8.5 + t / .26 * 3);
      if (t > .26) { const u = (t - .26) / (f.d - .26); if (S.fx !== 'splash' && hasFx(S.fx)) flourish(S.fx, f.c.x, f.c.y, u, big); const col = f.close ? A.CORAL : A.MILK; g.save(); g.globalAlpha = 1 - u * u; g.strokeStyle = col; for (let i = 0; i <= big; i++) { const v = u - i * .16; if (v <= 0) continue; g.lineWidth = (11 + big * 2 - i * 3) * (1 - v) + 1; g.beginPath(); g.arc(f.c.x, f.c.y, 16 + v * (84 + big * 46), 0, 6.29); g.stroke(); } g.fillStyle = f.close ? A.CORAL : A.SUN; g.beginPath(); const n = 9 + big * 4; for (let i = 0; i < n; i++) { const a = i * 6.2832 / n + f.c.x, z = 34 + u * (76 + big * 44 + i % 3 * 24); A.lens(g, f.c.x + Math.cos(a) * z, f.c.y + Math.sin(a) * z, (36 + big * 14) * (1 - u) + 4, (8 + big * 2) * (1 - u) + 1, a); } g.fill(); const z = (1 + big * .22) * (calm ? 1 : 1 + .34 * Math.exp(-u * 7) * Math.cos(u * 15)); g.globalAlpha = Math.min(1, (1 - u) * 3); A.rope(g, KNOT.map(o => ({ x: f.c.x + o.x * z, y: f.c.y + o.y * z })), true, skin, 0, 8.5 + big); g.restore(); } // the splash: strands thrown out from the knot
    }
    for (const b of fly) { if (b.t < 0) continue; const q = b.t / b.d, e = q * q * (3 - 2 * q), x = b.x + (W / 2 - b.x) * e + Math.sin(q * 3.1) * b.o, y = b.y + (-oy / k + 30 - b.y) * e; A.fish(g, x, y, -1.57 + Math.sin(q * 9) * .4, .95 - q * .4, A.look(b.k), clock * 26); }
    for (const p of parts) { g.globalAlpha = 1 - p.t / p.d; if (p.look === 'b') { A.bubble(g, p.x, p.y, p.r + 1.5); continue; } if (p.look === 's') { A.star(g, p.x, p.y, p.r * 2.1, p.c); continue; } g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.29); g.fill(); } g.globalAlpha = 1;
    for (const b of cash) { if (b.t < 0) continue; const q = b.t / b.d, e = q * q * (3 - 2 * q), sq = Math.abs(Math.cos(b.t * 11 + b.x)) * .75 + .25, x = b.x + (till[0] - b.x) * e, y = b.y + (till[1] - b.y) * e - Math.sin(q * 3.14) * 34; A.coin(g, x, y, 11, sq); }
    if (L && L.n) {
      const { a, b, x, y } = label(), z = (40 + Math.min(16, L.n * 1.5)) * (1 + bump * .28);
      text(String(L.n), x, y, z, heat > .5 ? '#ff9c85' : A.MILK, 1); text('+' + fmt(V.pts), x, y + 32, 21, A.SUN, 1);
      const nv = V.nerve > 1.02; if (nv || V.same || V.lit) text(nv ? `Nerve x${V.nerve.toFixed(1)}` : V.lit ? 'Last light x1.5' : 'One colour x2', clamp(L.c.x, nv ? 122 + (V.nerve - 1) * 22 : 110, W - (nv ? 122 + (V.nerve - 1) * 22 : 110)), a > 78 && b < H - 30 ? b + 24 : L.c.y, nv ? 22 + V.nerve * 6 + (calm ? 0 : Math.sin(clock * 18) * 2) : 24, nv ? V.nerve > 2 ? A.CORAL : '#ffb06b' : A.MILK, 1);
    }
    if (mode === 'play' && run.lesson && (run.step < 2 || run.step === 3) && sim.state === 'idle') ghost();
    if (!reveal) for (const t of texts) if (t.t > 0) { const q = t.t / t.d, pop = q < .1 ? .4 + q / .1 * .82 : 1.22 - .22 * Math.min(1, (q - .1) / .1); if (t.rays) { const a = q > .7 ? (1 - q) / .3 : 1; if (t.band) { const h = 46 * Math.min(1, q * 9) * Math.min(1, (1 - q) * 6), y = t.y - q * 34; g.fillStyle = A.INK; A.swell(g, -ox / k - 20, W + ox / k + 20, y, h); g.fill(); } else sunburst(t.x, t.y - q * 34, 104 * Math.min(1, q * 9), a, A.SUN); } text(t.s, t.x, t.y - q * 34, t.z * pop, t.c, q > .7 ? (1 - q) / .3 : 1); }
    g.restore();
    g.globalAlpha = 1 - .7 * gasp; 
    if (P.air) for (const o of AIR) {
      const x = (o.a / 390 * vw + clock * o.v * (P.air === 'fly' ? .3 : 1) + Math.sin(clock * .7 + o.b) * 22) % (vw + 40) - 20, y = P.air === 'fly' ? o.b / 700 * vh + Math.sin(clock * .5 + o.a) * 30 : (o.b / 700 * vh + clock * o.v * .7) % (vh + 40) - 20;
      if (P.air === 'snow' || P.air === 'ember' || P.air === 'glow' || P.air === 'spore' || P.air === 'glint') { const up = P.air === 'ember' || P.air === 'glow' || P.air === 'spore', Y = up ? vh - y : y, l = .5 + .5 * Math.sin(clock * 1.9 + o.a); g.globalAlpha = (P.air === 'snow' ? .9 : l * .85) * (1 - .7 * gasp); if (P.air === 'glint') A.star(g, x, Y, 5 + l * 4, P.bloom); else { g.fillStyle = P.bloom; A.ell(g, x, Y, P.air === 'snow' ? 2.4 + o.a % 3 : 2.6, P.air === 'snow' ? 2.4 + o.a % 3 : 2.6); } g.globalAlpha = 1; continue; }
      if (P.air === 'fly') { const l = Math.max(0, Math.sin(clock * 1.4 + o.a)); g.globalAlpha = l * (1 - .7 * gasp); A.star(g, x, y, 7, '#ffe27a'); }
      else { g.fillStyle = P.bloom; g.beginPath(); A.lens(g, x, y, 13 * o.s, 4.4 * o.s, clock * .4 + o.a); g.fill(); }
    }
    g.globalAlpha = 1; if (mode === 'home') { star(); band(); title(); }
    if (veil > 0 && !calm) { const n = 9, h = vh / n; g.fillStyle = A.INK; blind(n + 1, i => { const v = clamp(veil * 1.5 - (i % 3) * .14, 0, 1), q = h * .72 * v * v; if (q > .3) { const y = i * h; g.moveTo(0, y - q * .7); g.quadraticCurveTo(vw / 2, y - q * 1.3, vw, y - q * .7); g.lineTo(vw, y + q * .7); g.quadraticCurveTo(vw / 2, y + q * 1.3, 0, y + q * .7); g.closePath(); } }); } // dark strands part between screens
    if (reveal) { g.save(); g.translate(ox, oy); g.scale(k, k); drawReveal(); g.restore(); }
    if (count > 0) { g.save(); g.translate(vw / 2 - W / 2, vh * .42 - H * .4); text(String(Math.ceil(count / .5)), W / 2, H * .4, 96, A.SUN, 1); g.restore(); }
  }
  /* the title is spelt in your own rope, hung from the top of the screen, and Play hauls it in */
  let gap = 0, gapY = 0, hero = null, box = null, big = null;
  function room() { if ($('home').hidden) return; const a = document.querySelector('.tag'), b = $('b-play'), t = a.offsetTop + a.offsetHeight; gap = b.offsetTop - t; gapY = t + gap / 2; big = { y: b.offsetTop + b.offsetHeight / 2, h: b.offsetHeight / 2 }; const l = document.querySelector('.logo'); box = { x: l.offsetLeft, y: l.offsetTop, w: l.offsetWidth, h: l.offsetHeight }; } // measured when the menu changes, never while drawing
  if (document.fonts) document.fonts.ready.then(() => { logo.w = 0; room(); });
  const heroR = () => Math.min(gap * .42, vw * .29);
  function star() { // your best catch, or a goldfish, is held in the middle of the menu when there is room
    if (gap < 110 || !hero) return; const K = A.LOOKS[hero], P = pond(), R = heroR(), q = pull > 0 ? 1 - pull / PULL : 0, r = R * (1 - q * q * .9), tl = 21 * (K.tail || 1), s = Math.min(3, R * 1.62 / (A.longOf(1, K) + tl * .5 + (K.sword ? 21 : 0))) * (1 - q * q * .7), t = calm ? 1.4 : clock, L = [];
    for (let i = 0; i < 40; i++) { const a = i * .15708; L.push({ x: vw / 2 + Math.cos(a) * r * (1.04 + .02 * Math.sin(t + a * 3)), y: gapY + Math.sin(a) * r * (.96 + .02 * Math.cos(t * .8 + a * 2)) }); }
    A.path(g, L, true); g.strokeStyle = P.deep; g.lineWidth = 26; g.lineJoin = 'round'; g.stroke(); g.fillStyle = P.pale; g.fill();
    const p = A.straight(vw / 2 + s * tl * .3 + Math.sin(t * .5) * 5, gapY + Math.sin(t * .9) * 4, -.12 + Math.sin(t * .7) * .06, A.longOf(s, K), t * 5, 4.5 * s); A.shadow(g, p, s, K); A.koi(g, p, s, K, t * 5, P.print, false); A.rope(g, L, true, rope(), clock, 11);
  }
  /* the name stands on one line pulled tight across the whole screen. Play lets it go */
  const NAME = 'Lassofish'; let logo = { w: 0 };
  function title() {
    if (!box || !box.w) return; const q = pull > 0 ? 1 - pull / PULL : 0, W1 = Math.min(vw * .9, box.w * 1.12), t = calm ? 0 : clock, off = q * q * q * (box.y + box.h + 90);
    if (logo.w !== W1 || !logo.ok) { g.font = '100px Chango, sans-serif'; const all = g.measureText(NAME).width, z = W1 / all * 100; let x = (vw - W1) / 2; g.font = `${z}px Chango, sans-serif`; const L = []; for (let i = 0; i < NAME.length; i++) { const a = g.measureText(NAME.slice(0, i)).width; L.push({ c: NAME[i], x: x + a, w: g.measureText(NAME[i]).width }); } logo = { w: W1, z, L, ok: !document.fonts || document.fonts.check('20px Chango') }; }
    const { z, L } = logo, base = box.y + box.h * .73 - off, twang = calm ? 0 : Math.sin(t * 21) * 5 * Math.exp(-((t - 1.2) % 7) * 2.6) * ((t - 1.2) % 7 > 0 ? 1 : 0), line = x => base + twang * Math.sin(x / vw * Math.PI), P = []; for (let i = 0; i <= 24; i++) P.push({ x: -20 + (vw + 40) * i / 24, y: line(-20 + (vw + 40) * i / 24) + z * .09 });
    g.save(); g.font = `${z}px Chango, sans-serif`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; const each = f => L.forEach((o, i) => { if (o.c === 'o') return; const c = o.x + o.w / 2, y = line(c) - (calm ? 0 : Math.max(0, Math.sin(t * 1.5 - i * .42)) ** 12 * z * .1); g.save(); g.translate(c, y); f(o, -o.w / 2, i); g.restore(); });
    g.fillStyle = g.strokeStyle = pond().deep; g.lineWidth = z * .24; g.globalAlpha = .5; each((o, x) => { g.strokeText(o.c, x, z * .13); }); g.globalAlpha = 1; g.strokeStyle = g.fillStyle = A.INK; g.lineWidth = z * .21; each((o, x) => { g.strokeText(o.c, x, z * .045); g.strokeText(o.c, x, 0); }); g.fillStyle = A.SUN; each((o, x) => g.fillText(o.c, x, z * .045)); g.fillStyle = A.MILK; each((o, x) => g.fillText(o.c, x, 0)); g.restore();
    for (const o of L) if (o.c === 'o') { const c = o.x + o.w / 2, r = o.w * .47, y = line(c) - r * .98, ring = []; for (let i = 0; i < 40; i++) { const a = i / 40 * 6.2832; ring.push({ x: c + Math.cos(a) * r, y: y + Math.sin(a) * r }); } g.fillStyle = A.INK; g.beginPath(); g.arc(c, y + z * .045, r + z * .12, 0, 7); g.fill(); g.fillStyle = pond().pale; g.beginPath(); g.arc(c, y, r, 0, 7); g.fill(); A.rope(g, ring, true, rope(), clock, z * .1); } // the o is a lasso, tied in the rope you wear
    A.rope(g, P, false, rope(), clock, z * .15);
  }
  function band() { // Play is one band that swells from edge to edge, with your rope along its lower side
    if (!big || !big.h) return; const q = pull > 0 ? 1 - pull / PULL : 0, h = big.h * (1 - q * q * q) * (calm ? 1 : 1 + Math.sin(clock * 1.7) * .018), x0 = -26, x1 = vw + 26; if (h < 2) return;
    g.fillStyle = pond().deep; A.swell(g, x0, x1, big.y + 9, h * 1.12); g.fill(); g.fillStyle = A.SUN; A.swell(g, x0, x1, big.y, h); g.fill(); g.strokeStyle = A.INK; g.lineWidth = 5; g.lineJoin = 'round'; g.stroke(); A.rope(g, A.edge(x0, x1, big.y, h, false), false, rope(), clock, 15);
  }
  let dressed = '';
  function dress() { const R = rope(); if (dressed === R.id) return; dressed = R.id; const s = A.strip(R, 13), e = $('app').style; e.setProperty('--rope', `url(${s.url})`); e.setProperty('--rw', s.w + 'px'); e.setProperty('--rh', s.h + 'px'); e.setProperty('--plate', `url(${A.plate(R, Math.min(680, innerWidth), 112)})`); } // your rope runs through every screen
  const PULL = .3;
  function play() {
    if (pull > 0 || mode !== 'home') return; Sfx.init(); if (calm) return start();
    pull = PULL; $('home').classList.add('go'); Sfx.play('lock', 6); buzz(12); const el = document.querySelector('.logo'); Water.ripple(el.offsetLeft + el.offsetWidth / 2, el.offsetTop + el.offsetHeight / 2, 1.6);
  }
  function ghost() { // first-run demonstration around the densest shoal
    let b = sim.fish[0], bn = -1; for (const f of sim.fish) { const n = sim.fish.filter(o => Math.hypot(o.x - f.x, o.y - f.y) < 80).length; if (n > bn) { bn = n; b = f; } }
    if (run.step === 3) b = sim.pikes.find(k => k.daze > 0) || b;
    if (!run.gx) { run.gx = b.x; run.gy = b.y; } run.gx += (clamp(b.x, 95, W - 95) - run.gx) * .02; run.gy += (clamp(b.y, 95, H - 150) - run.gy) * .02;
    const q = (clock % 2.2) / 1.7, e = Math.min(1, q) * 6.6, p = []; for (let a = 0; a <= e; a += .12) p.push({ x: run.gx + Math.cos(a) * 86, y: run.gy + Math.sin(a) * 86 });
    if (p.length < 2) return; g.save(); g.globalAlpha = .75; g.setLineDash([12, 12]); g.lineWidth = 6; g.lineCap = 'round'; g.strokeStyle = A.MILK; A.path(g, p, false); g.stroke(); g.setLineDash([]);
    const t = p[p.length - 1]; g.globalAlpha = 1; g.fillStyle = A.INK; A.ell(g, t.x, t.y, 17, 17); g.fillStyle = A.MILK; A.ell(g, t.x, t.y, 13, 13); g.restore();
  }

  /* ---- main loop: fixed 60 Hz simulation, any display rate ---- */
  let bad = 0, late = 0, turn = 0;
  function frame(now) { // one bad frame must never freeze the game or lose the run
    requestAnimationFrame(frame);
    try { tick(now); bad = 0; } catch (e) {
      setTimeout(() => { throw e; }); layout(); A.forget(); fx = []; parts = []; texts = []; fly = [];
      if (++bad > 20) { bad = 0; stash(); if (run) run.done = true; settle(); mode = ''; paused = false; closeModal(true); home(); }
    }
  }
  function tick(now) {
    if (mode === 'play' && !paused && sim.over && ++late > 30) { late = 0; onEvent({ e: 'over', why: sim.ropes ? 'time' : 'ropes' }); } // the finish always arrives, even if its own frame failed
    let dt = Math.min(.1, (now - last) / 1000 || 0); last = now;
    if (!vw || mode === 'over' || (paused && count <= 0)) return; // a still pond costs no battery
    if (paused) { const was = Math.ceil(count / .5); if ((count -= dt) <= 0) resumeNow(); else { if (Math.ceil(count / .5) < was) Sfx.play('tick'); dtv = 0; draw(0); } return; }
    slowT = slowT * .95 + dt * .05; if (!window.__hq && Water.ok && slowT > .023 && wq > .4 && clock > 2 && !capped && clock - dropAt > 3) { capped = wq < 1 && Math.abs(slowT - 1 / 30) < .0025; wq = capped ? 1 : wq * .7; dropAt = clock; slowT = .016; Water.size(vw, vh, wq); }
    else if (!capped && sharp > 1.5 && (!Water.ok || wq <= .4) && slowT > .023 && clock > 2 && clock - dropAt > 3 && Math.abs(slowT - 1 / 30) >= .0025) { sharp = 1.5; dropAt = clock; slowT = .016; layout(); } // still slow with plain water: draw fewer pixels
    // a steady 30 is a battery saver, not a slow phone
    // softer water before slower play
    dtv = freeze > 0 ? 0 : dt; clock += dt; veil = Math.max(0, veil - dt / .7); if (!calm) A.tick(clock); Water.step(dt); if (live.length && !$('modal').hidden && ++beat2 % 2) for (const c of live) if (c.near) paint(c); shake *= Math.pow(.002, dt); flash = Math.max(0, flash - dt / .22); bump = Math.max(0, bump - dt / .16); gasp = Math.max(0, gasp - dt / .26);
    if (pull > 0 && (pull -= dt) <= 0) { pull = 0; start(); }
    if (reveal) { if (run) run.hold += dt; } else { // a legend holds the whole scene, so the catch still lands afterwards
    for (const f of fx) if (f.cinch && !f.hit && f.t >= .26) { // everything lands on the crunch
      f.hit = true; if (f.close && !calm && (!run.gasp || clock - run.gasp > 12)) { gasp = 1; run.gasp = clock; } // rare enough to stay special
          if (f.n >= 6) shake = Math.min(9, f.n * .7); wave(f.c.x, f.c.y, f.n > 9 ? 2.6 : f.n > 5 ? 2 : 1.4); burst(f.c.x, f.c.y, 10 + Math.min(20, f.n * 2), [A.MILK, '#c4f5ea'], 210, '', 46); burst(f.c.x, f.c.y, 5 + Math.min(9, f.n), [A.SUN, A.MILK, A.ORANGE], 260, 's', 46); burst(f.c.x, f.c.y, 6, [A.MILK], 120, 'b', 46); // sparks fly off the ring, never over the catch
      f.fish.slice(0, 9).forEach((b, i) => fly.push({ t: -i * .045, d: .5, x: f.c.x, y: f.c.y, o: (i % 2 ? 1 : -1) * (16 + i * 5), k: b.sid, i, v: f.pts / Math.min(9, f.fish.length) }));
    }
    for (let i = fly.length; i--;) if ((fly[i].t += dt) >= fly[i].d) { const b = fly.splice(i, 1)[0]; shown = Math.min(sim.score, shown + b.v); if (mode === 'play') { Sfx.play('pay', b.i); popScore(); } } // every fish pays as it lands
    for (let i = cash.length; i--;) if ((cash[i].t += dt) >= cash[i].d) { cash.splice(i, 1); const el = $('purse'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
    for (const l of [fx, parts, texts]) { for (const p of l) { p.t += dt; if (p.vx) { p.x += p.vx * dt; p.y += p.vy * dt; const m = Math.pow(.046, dt); p.vx *= m; p.vy *= m; } } for (let i = l.length; i--;) if (l[i].t >= l[i].d) l.splice(i, 1); }
    }
    if (mode === 'ending') { if (!reveal && (banner -= dt) <= 0) ended(); }
    else if (freeze > 0) freeze -= dt;
    else {
      let slow = 1; // a breath of slow motion as the bite lands; wall-clock only, so the simulation stays deterministic
      const dg = sim.danger(); if (dg < 55) slow = .6;
      if (dg < 150 && (beatT -= dt) <= 0) { const c = clamp(1 - Math.max(0, dg) / 150, 0, 1); Sfx.play('beat', c); buzz(Math.round(8 + 10 * c)); beatT = .16 + dg / 420; }
      if (run && run.daily && sim.t > 3 && S.daily.date !== run.daily && mode === 'play') spend();
      acc += dt * slow;
      while (acc >= DT) { acc -= DT; sim.step(); if (mode === 'play') { const ev = sim.events; sim.events = []; ev.forEach(onEvent); if (freeze > 0 || mode !== 'play') { acc = 0; break; } } else sim.events.length = 0; }
    }
    if (reveal && (reveal.t += dt) >= reveal.d) reveal = null;
    if (!reveal && !toastT && toasts.length) toast(toasts.shift());
    if (mode === 'play') { hud(); if (S.runs < 3 && !run.lesson && !paused && sim.state === 'idle' && finger === null) { if ((run.quiet = (run.quiet || 0) + dt) > 7) { run.quiet = -1e9; coach('idle', 'Draw a loop around some fish'); } } else if (run.quiet > 0) run.quiet = 0; }
    if (mode === 'home' && !$('modal').hidden) { if (turn++ % 20 === 0) under = $('modal').firstElementChild.getBoundingClientRect().top < 2; if (under || turn % 2) return; } // a pond that is wholly covered is not drawn, a half covered one needs half the frames
    draw(freeze > 0 ? 0 : acc / DT);
  }

  /* ---- end of run ---- */
  const REVIVE = 100;
  function ended() {
    const fair = !run.revived && !run.deep && !run.trial && !run.daily && !run.target && sim.score > 0, ad = Native.ads();
    const gift = !S.gift, can = S.coins >= REVIVE;
    if (run.why === 'ropes' && fair && (ad || gift || can)) {
      mode = 'offer';
      modal('One more rope?', `<p>You were on <b>${fmt(sim.score)}</b>. Carry on with one last rope.</p>${gift ? '<button class="btn sun" id="r-gift">Carry on, free<small>Your first one is on us. After this it costs 100 coins</small></button>' : ''}${!gift && ad ? '<button class="btn sun" id="r-ad">Continue<small>Watch a short ad</small></button>' : ''}${!gift && can ? `<button class="btn sun" id="r-yes">Continue for ${REVIVE} coins<small>You have ${fmt(S.coins)}</small></button>` : ''}<button class="btn milk" id="r-no">Finish run</button>`, results); settleIn();
      const me = run, live = () => run === me && mode === 'offer' && !run.revived; // a late advert can never revive or end the wrong run
      const go = () => { if (!live()) return; closeModal(true); run.revived = true; S.pending = { on: false }; save(); run.fair = sim.score; sim.revive(); mode = 'play'; stash(); acc = 0; finger = null; say('Back in!', A.SUN); };
      if (gift) $('r-gift').onclick = () => { if (!live()) return; S.gift = true; go(); };
      let sure = 0; if ($('r-yes')) $('r-yes').onclick = () => { if (!live()) return; if (!sure) { sure = performance.now(); $('r-yes').innerHTML = `Tap again to spend ${REVIVE} coins<small>${fmt(S.coins - REVIVE)} left after</small>`; return; } if (performance.now() - sure < 400) return; S.coins -= REVIVE; go(); };
      if ($('r-ad')) $('r-ad').onclick = () => reward('continue', go, () => { if (live()) { closeModal(true); results(); } });
      $('r-no').onclick = () => { closeModal(true); results(); };
    } else results();
  }
  /* the end of a run appears under a thumb that is still drawing, so it waits a moment, and then wants a press that began after it did */
  let guard = 0, pressed = 0;
  const settleIn = () => { guard = performance.now() + 700; $('app').classList.add('wait'); setTimeout(() => { if (performance.now() >= guard - 5) $('app').classList.remove('wait'); }, 710); };
  addEventListener('pointerdown', () => { pressed = performance.now(); }, true);
  addEventListener('click', e => { if (performance.now() < guard || (e.detail && pressed && pressed < guard)) { e.stopPropagation(); e.preventDefault(); } }, true);
  let adBusy = false, under = false;
  function reward(place, ok, no) { // pays only when the provider confirms the view
    const a = Native.ads(); if (!a || adBusy) return; adBusy = true; Sfx.suspend();
    Promise.resolve().then(() => a.show(place)).catch(() => false).then(v => { adBusy = false; Sfx.resume(); v === true ? ok() : no && no(); });
  }
  /* a run that the phone kills is still paid out at the next launch */
  function stash() { if (run && !run.done && sim.score > 0 && (mode !== 'home')) { S.pending = { on: true, score: sim.score, daily: run.daily, t: sim.t, tally: sim.tally(), pond: run.pond, own: run.own || 0, deep: run.deep ? [Math.floor(sim.t), sim.wave] : 0, st: { ...sim.stats } }; save(); } }
  function settle() {
    const p = S.pending; run = { pond: p && POND_BY[p.pond] ? p.pond : 'lagoon', own: p && p.own | 0, tally: p && p.tally }; S.pending = { on: false }; if (!p || !p.on || !Number.isFinite(p.score) || !p.st || typeof p.st !== 'object') return;
    won = []; award(p.score, p.st, p.daily || '', false, Number.isFinite(p.t) ? Math.min(1, p.t / 45) : 1, Array.isArray(p.deep) ? p.deep : 0); run = null; save(); toast(`Your last run is safe: ${fmt(p.score)}`);
  }
  const spend = () => { if (run.daily && S.daily.date !== run.daily) { S.daily.date = run.daily; S.daily.score = 0; S.daily.share = ''; save(); } }; // the day's one try is used by the first catch, not by opening it
  function award(s, st, daily, whole, part = 1, deep = 0) { // deep: [seconds, wave] of an endless run.  // part: the share of the coins an abandoned run keeps, so quitting early never pays better than playing on
    const T1 = daily ? run.tally != null ? run.tally : sim.tally() : s; st = { ...st, runs: part < 1 ? 0 : 1 }; jobs(); const l0 = level(S.xp).l, p0 = Meta.levelOf(S.pass.xp), was = deep ? S.deep.s : S.best, wasT = S.deep.t, g0 = Object.keys(GROW).map(grown), c0 = S.coins; let bonus = 0, prize = 0;
    if (!deep) { if (s >= 25000) feat('s25'); if (s >= 100000) feat('s100'); } if (whole && s > 0) feat('whole');
    if (daily && S.daily.date === daily) { S.daily.score = T1; if (s > 0) { S.daily.days++; bonus = 60; feat('daily'); if (S.daily.days >= 7) feat('week'); prize = weekStep(daily, T1); bonus += prize; } }
    const coins = Math.round((Math.min(300, Math.sqrt(s) * .5) + (st.gold || 0) * 10) * part), goal = 0, runs0 = S.runs;
    S.coins += coins + bonus + goal; S.xp += s > 0 ? Math.round((150 + Math.min(350, s / 200)) * part) : 0; if (s > 0 && part >= 1) S.runs++; if (deep) { Meta.deepRun(S, s, deep[0], deep[1]); Board.send(S.deep); } else if (!daily) S.best = Math.max(S.best, s); else run.noBest = 1;
    S.pass.xp += Math.round((Meta.runXp(s, !!daily) + (deep && s > 0 ? Math.min(100, Math.round(deep[0] / 3)) : 0)) * part); Meta.missionStep(S, { score: s, st, daily: !!daily, deep: !!deep, full: part >= 1, rare: st.rare, pond: run.pond, rope: rope().id }); const c9 = S.coins, home1 = s > 0 && !run.lesson ? Meta.pondStep(S, run.pond, { full: part >= 1, use: st.use, own: run.own, score: s, deep: !!deep }) : { won: 0, done: 0 }; home1.coins = S.coins - c9; let seen = 0; if (s > 0 && !S.been.includes(run.pond)) { S.been.push(run.pond); if (S.been.length > 1) S.coins += seen = 100; } // a small reward for exploring
    for (const [a, b] of ['fish', 'gold', 'close', 'match', 'big', 'pike', 'rare', 'myth'].map(q => [q, q])) S.life[a] += st[b] || 0; S.life.loop = Math.max(S.life.loop, st.best || 0);
    if (s > 0 && !deep && !daily && part >= 1 && !run.trial && !run.lesson) learnForm(s, st);
    if (s > 0 && !deep && !daily) S.top = S.top.concat({ s, d: today() }).sort((a, b) => b.s - a.s).slice(0, 5);
    const l1 = level(S.xp).l; S.coins += (l1 - l0) * 50; return { home1, runs0, coins, bonus, goal, l0, l1, was, wasT, prize, c0, seen, p0, p1: Meta.levelOf(S.pass.xp), grew: Object.keys(GROW).filter((id, i) => S.feats[id] && !won.some(f => f.id === id) && grown(id) > g0[i]) };
  }
  function results() {
    if (run.done) return; run.done = true; mode = 'over'; S.pending = { on: false }; if (sim.score || run.why !== 'quit') spend();
    settleIn(); const s = sim.score, st = sim.stats, big1 = run.daily ? sim.tally() : s, R = award(s, st, run.daily, run.why === 'time' && sim.ropes === 3 && sim.T.ropes === 3 && !run.revived, run.why === 'quit' ? Math.min(1, sim.t / 45) : 1, run.deep ? [Math.floor(sim.t), sim.wave] : 0), wasBest = R.was, L1 = level(S.xp), ups = R.l1 - R.l0, beat = !run.daily && s > wasBest && s > 0;
    run.coins = R.coins; if (!run.lesson && !run.dared) S.miss++; if (run.daily) S.daily.share = shareText(); save();
    $('o-title').textContent = run.daily ? `Daily pond ${dayNo(run.daily)}` : run.target ? (s > run.target ? 'You beat your friend!' : 'Not this time') : beat && wasBest ? 'New best!' : run.deep && sim.t > R.wasT + 1 && R.wasT ? 'Your longest yet!' : !s ? 'They got away' : R.home1.done === 5 && R.home1.won ? 'Pond complete!' : s >= wasBest * .7 ? 'Great run' : s >= wasBest * .35 || run.dared || R.home1.won || run.found.length ? 'Nice haul' : 'Good try';
    const sc = $('o-score'); sc.textContent = fmt(big1);
    if (!calm && s) { const t0 = performance.now(), me = run; (function up(n) { if (run !== me || mode !== 'over') return; const q = clamp((n - t0) / 700, 0, 1); sc.textContent = fmt(big1 * (1 - Math.pow(1 - q, 3))); if (q < 1) requestAnimationFrame(up); else { sc.classList.remove('land'); void sc.offsetWidth; sc.classList.add('land'); } })(t0); }
    const MD = run.daily ? medal(run.daily, big1) : 0, mt = run.daily ? marks(run.daily) : 0; $('o-line').classList.toggle('mds', !!run.daily); $('o-line').innerHTML = run.daily ? `<span class="medals" aria-hidden="true">${[1, 2, 3].map(i => disc(i <= MD ? i : 0)).join('')}</span><span><b>${MD ? METAL[MD] + ' medal' : 'No medal yet'}</b>${MD < 3 ? `${fmt(mt[MD] - big1)} more for ${METAL[MD + 1].toLowerCase()}` : 'The best there is'}</span>` : ''; if (!run.daily) $('o-line').innerHTML = run.deep ? `<span>Lasted<b>${Meta.clock(sim.t)}</b></span><span>Ponds<b>${run.reach || 1}</b></span>` : `<span>Fish<b>${st.fish}</b></span><span>${st.nerve > 1.05 ? `Best nerve<b>x${st.nerve.toFixed(1)}` : `Biggest loop<b>${st.best}`}</b></span>`; $('over').classList.toggle('best', !!(beat && wasBest || run.beat));
    if (!calm && R.coins) setTimeout(() => { if (mode !== 'over' || $('over').hidden) return; const b = $('o-coins'); for (let i = 0; i < 9; i++) { const c = document.createElement('i'); c.className = 'cn spill'; c.style.cssText = `--x:${(i - 3) * 19}px;--y:${26 + i % 3 * 13}px;animation-delay:${i * 45}ms`; c.onanimationend = () => c.remove(); b.append(c); } Sfx.play('pay', 5); }, 700);
    const T3 = run.trial, tv = T3 ? trialNow() : 0, zip = !s && !run.daily && !run.target && !run.deep && !T3; $('over').classList.toggle('zip', zip); if (T3) $('o-title').textContent = ['No star yet', 'One star!', 'Two stars!', 'Three stars!'][Meta.starsAt(T3, tv)]; $('o-near').textContent = T3 ? `${T3.name}: ${fmt(tv)}. ${tv < T3.at[2] ? `${fmt(T3.at[Meta.starsAt(T3, tv)])} for the next star` : 'All three won'}` : zip ? 'Loop some fish, keep holding while more swim in, then let go before the pike bites.' : run.daily ? `${TWISTS[twistOf(run.daily)].name}, ${unit(run.daily)}`: run.target ? (s > run.target ? `Ahead by ${fmt(s - run.target)}` : `Short by ${fmt(run.target - s + 1)}`) : run.lost > Math.max(300, wasBest * .04) ? `Your snapped loop was worth ${fmt(run.lost)}` : !beat && s >= wasBest * .75 && s > 0 ? `So close! ${fmt(wasBest - s + 1)} off a new best` : beat ? (wasBest ? `Old best: ${fmt(wasBest)}` : 'Your first score to beat') : `Best: ${fmt(bestOf())}`;
    const extra = R.bonus + R.goal + run.extra, why = 'from ' + [R.bonus && 'daily', R.goal && 'goals', run.extra && 'fish'].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' and $1'); $('o-coins').innerHTML = `${coin}+${fmt(R.coins + extra)}`; $('o-coins').hidden = !(R.coins + extra); $('o-why').textContent = `Coins: ${fmt(R.coins)} from the run${extra ? `, +${fmt(extra)} ${why}` : ''}`;
    const bar = $('x-b'), me1 = run, on1 = () => run === me1 && mode === 'over', name = () => { $('x-l').textContent = `Rank ${L1.l}`; $('x-r').textContent = `${fmt(L1.xp)}/${fmt(L1.need)}`; }, fill = () => { bar.style.width = L1.xp / L1.need * 100 + '%'; }; $('x-l').classList.remove('up'); bar.style.transition = ''; bar.style.width = '0'; name();
    if (ups && !calm) { $('x-l').textContent = `Rank ${R.l0}`; $('x-r').textContent = ''; } requestAnimationFrame(() => requestAnimationFrame(() => { if (!on1()) return; if (!ups || calm) return fill(); bar.style.width = '100%'; setTimeout(() => { if (!on1()) return; name(); $('x-l').classList.add('up'); Sfx.play('win'); buzz(20); bar.style.transition = 'none'; bar.style.width = '0'; void bar.offsetWidth; bar.style.transition = ''; fill(); }, 1450); })); // the bar fills, the level turns over, and it starts again
    if (run.star && !run.daily) $('o-line').innerHTML += `<span class="star" style="--r:${A.RARITY[run.star.q.tier]}"><canvas data-a="sp:${run.star.q.id}" width="300" height="174"></canvas><em>Best catch</em><b>${run.star.q.name}</b></span>`; $('o-line').querySelectorAll('canvas').forEach(paint);
    const nw = won.map(f => `<button data-go="album">${f.n} joined your pond<span>Album</span></button>`);
    if (ups) { nw.unshift(`<button data-go="records">Rank ${L1.l}! +${ups * 50} coins<span>Records</span></button>`); }
    R.grew.forEach(id => nw.push(`<button data-go="album">${FEATS.find(f => f.id === id).n} has grown<span>Album</span></button>`));
    if (run.long) nw.push(`<button data-go="album">${run.long}<span>Album</span></button>`); if (R.home1.won) nw.unshift(`<button data-go="ponds">${nameOfPond(run.pond)}: ${R.home1.done} of 5 goals<span>${R.home1.coins ? '+' + R.home1.coins : 'Ponds'}</span></button>`);
    const fresh1 = []; // what has just opened always gets its place, whatever else happened
    if (S.runs > R.runs0) { const g1 = GEARS.find(q => q[1] === S.runs && S.runs); if (g1) fresh1.unshift(`<button data-go="gear">New: ${GEAR[g1[0]].name}. ${GEAR[g1[0]].gain}<span>Try it</span></button>`); A.PONDS.filter(q => q.runs && q.runs === S.runs).forEach(q => fresh1.unshift(`<button data-go="ponds">New pond: ${q.name}<span>Go there</span></button>`)); if (DOORS[S.runs]) fresh1.unshift(`<button data-go="${DOORS[S.runs][1]}">${DOORS[S.runs][0]}<span>Look</span></button>`); }
    if (R.prize) nw.unshift('<button data-go="goals">Five dailies this week: +200 coins<span>Week</span></button>');
    const nx = goalRope(); if (nx && !nw.length && s && S.coins >= nx.price && R.c0 < nx.price) nw.push(`<button data-go="shop" class="soft">${nx.name} rope: ready to buy<span>Shop</span></button>`);
    if (R.seen) nw.unshift(`<button data-go="shop">First time in ${pond().name}<span>+${R.seen} coins</span></button>`); const wt = due2(); if (wt.jobs + wt.awards) nw.push(`<button data-go="${wt.jobs ? 'weekly' : 'awards'}">${wt.jobs ? 'Weekly mission done' : 'Award ready'}<span>Claim</span></button>`); if (R.p1 > R.p0) nw.unshift(`<button data-go="pass">Season level ${R.p1}!<span>Pass</span></button>`);
    for (const i of run.sets || []) nw.unshift(`<button data-go="album">Every ${TIERS[i].name} fish found: +${fmt(SETS[i])} coins<span>Album</span></button>`);
    const up = nextUp(), row = (t, n, q, ok) => `<div class="goal ${ok ? 'ok' : ''}"><span>${t}</span><em>${n}</em><i><b style="width:${q * 100}%"></b></i></div>`; $('o-goals').innerHTML = run.lesson ? '' : (run.met || []).map(t => row(`${t}<u class="done">Done</u>`, '+40', 1, true)).join('') + (up ? row(`<small>Next</small>${up.t}`, up.n, up.q) : ''); // what you just finished, then the one thing you are nearest to
    if (run.dared) nw.unshift(`<button data-go="shop">Dare done: ${run.dared.text}<span>+${run.dared.pay}</span></button>`);
    if (run.found.length) nw.unshift(`<button data-go="album"><canvas data-a="sp:${SP[run.found[0]].id}" width="300" height="174"></canvas>${run.found.length > 1 ? run.found.length + ' new fish found' : 'New fish: ' + SP[run.found[0]].name}<span>${found()}/${MAIN.length}</span></button>`);
    if (run.daily) nw.unshift(`<button data-go="goals">Tomorrow: ${TWISTS[twistOf(new Date(Date.parse(run.daily) + 864e5).toISOString().slice(0, 10))].name}<span>${days(S.week.mask)} of ${WEEK} this week</span></button>`);
    $('b-again').textContent = run.lesson && due ? (due.deep ? 'Go to Endless' : due.daily ? "Play today's daily" : "Fish your friend's pond") : run.daily ? 'Free play' : run.target && !run.beat ? 'Try again' : run.trial && tv < run.trial.at[2] ? 'Try again' : 'Play again';
    if (!(run.lesson && due)) { const d = dare(), e = document.createElement('small'); e.textContent = run.trial && tv < run.trial.at[2] ? `Trial: ${run.trial.name}, ${fmt(run.trial.at[Meta.starsAt(run.trial, tv)])}` : `Dare: ${d.text}. +${d.pay} coins`; $('b-again').append(e); }
    if (run.deep && hasBoard()) nw.unshift('<button data-go="board">World leaderboard<span>See your place</span></button>');
    if (run.trial) nw.unshift(`<button data-go="trials">${run.stars ? `${run.stars} new star${run.stars > 1 ? 's' : ''}!` : `Trial: ${run.trial.name}`}<span>${run.starPay ? '+' + run.starPay : 'All trials'}</span></button>`);
    if (run.star && !run.daily && (run.star.q.tier > 2 || !nw.length)) nw.unshift(`<button data-go="album"><canvas data-a="sp:${run.star.q.id}" width="300" height="174"></canvas>${run.star.q.tier > 2 ? TIERS[run.star.q.tier].name : 'Best'} catch: ${run.star.q.name}<span>Album</span></button>`);
    const news = fresh1.map(q => q.replace('<button', '<button class="hot"')).concat(nw), rest = news.length - Math.max(1, fresh1.length); $('o-new').innerHTML = news.join(''); $('o-new').querySelectorAll('canvas').forEach(paint); // one piece of news, and whatever has just opened. The rest waits behind the button
    $('over').classList.remove('more'); $('b-more').dataset.t = rest > 0 ? `Run details (${rest} more)` : 'Run details'; $('b-more').textContent = $('b-more').dataset.t; $('b-more').setAttribute('aria-expanded', false); $('b-more').hidden = !s && rest < 1; (run.daily ? document.querySelector('#over .nums') : $('o-det')).prepend($('o-line'));
    const ad = Native.ads(); $('b-double').hidden = !ad || !run.coins; $('b-double').disabled = false; $('b-double').innerHTML = `Double coins<small>+${run.coins}, watch a short ad</small>`;
    $('b-share').innerHTML = `${run.daily || run.deep ? 'Share result' : 'Challenge'}<small>${run.daily ? 'No spoilers' : run.deep ? 'Can they outlast you?' : 'Same pond, their turn'}</small>`; $('b-share').hidden = !run.daily && (!s || run.trial || run.lesson || !run.deep && run.kit !== 'std');
    $('toast').replaceChildren(); toasts = []; fx = []; parts = []; texts = []; fly = []; cash = []; shake = 0; try { draw(0); } catch (e) { /* the results still show without the pond behind them */ } try { poster(); } catch (e) { $('poster').removeAttribute('src'); } if (beat || run.beat) Sfx.play('win'); show('over');
  }
  let blob = null;
  function poster() { // a catch print: your five best loops, rope shapes and all
    const c = document.createElement('canvas'), p = c.getContext('2d'), P = pond(); c.width = 720; c.height = 1000; p.scale(2, 2);
    border(p, hasPrint(S.print) ? S.print : 'plain'); p.fillStyle = P.deep; p.fillRect(12, 12, 336, 404); p.save(); p.beginPath(); p.rect(12, 12, 336, 404); p.clip();
    p.translate(12, 12); A.water(p, 336, 404, P, 3); p.translate(-12, -12);
    const top = sim.banks.filter(b => b.k >= 0).sort((a, b) => b.n - a.n).slice(0, 5), slot = [[180, 138, 98], [84, 262, 60], [276, 262, 60], top.length === 4 ? [180, 352, 50] : [98, 360, 46], [262, 360, 46]];
    if (top.length < 4) { slot[0] = [180, 150, 105]; slot[1] = [100, 318, 74]; slot[2] = [262, 318, 74]; }
    if (top.length === 1) slot[0] = [180, 214, 142]; if (top.length === 2) { slot[0] = [158, 142, 112]; slot[1] = [232, 330, 74]; } // few loops are drawn larger, so the print is never half empty
    top.forEach((b, j) => {
      const [x, y, r] = slot[j], m = b.p.reduce((q, v) => [q[0] + v.x / b.p.length, q[1] + v.y / b.p.length], [0, 0]), far = Math.max(...b.p.map(v => Math.hypot(v.x - m[0], v.y - m[1]))), z = r / far, poly = b.p.map(v => ({ x: x + (v.x - m[0]) * z, y: y + (v.y - m[1]) * z }));
      A.path(p, poly, true); p.strokeStyle = P.deep; p.lineWidth = j ? 12 : 18; p.stroke(); p.fillStyle = P.pale; p.fill(); p.save(); p.clip(); const ks = b.ks.slice(0, 16), fs = clamp(r / 62 / Math.pow(ks.length / 5, .3), .5, 1.25);
      ks.forEach((q, i) => { const a = i * 2.4, d = r * .72 * Math.sqrt((i + .3) / ks.length); A.fish(p, x + Math.cos(a) * d, y + Math.sin(a) * d, a + 1.9, fs, A.look(q), i); }); p.restore();
      A.rope(p, poly, true, rope(), .5, j ? 5 : 7); p.fillStyle = A.INK; A.ell(p, x + r * .72, y - r * .66, j ? 17 : 24, j ? 17 : 24); p.fillStyle = A.SUN; p.textAlign = 'center'; p.textBaseline = 'middle'; p.font = `${j ? 16 : 24}px Chango, sans-serif`; p.fillText(b.n, x + r * .72, y - r * .66 + 1);
    });
    if (!top.length) { p.fillStyle = A.MILK; p.textAlign = 'center'; p.font = '24px Chango, sans-serif'; p.fillText('An empty net', 180, 215); }
    p.restore(); p.fillStyle = A.INK; p.textAlign = 'left'; p.textBaseline = 'alphabetic'; p.font = `${sim.score > 99999 ? 28 : 33}px Chango, sans-serif`; p.fillText(fmt(sim.tally()), 16, 457); p.font = '600 14px Outfit, sans-serif'; p.fillText(run.daily ? `Daily pond ${dayNo(run.daily)}` : !sim.score || run.lesson || run.kit !== 'std' || run.deep ? `Biggest loop ${sim.stats.best}` : `Friend code ${Code.make(run.seed, run.revived ? run.fair : sim.score, run.pond, run.ease)}`, 17, 482);
    try { $('poster').src = c.toDataURL('image/png'); } catch (e) { /* poster is decorative */ } // on screen the seal is stamped on after
    p.save(); p.translate(306, 456); p.rotate(-.07); p.fillStyle = A.ORANGE; p.fillRect(-50, -21, 100, 42); p.fillStyle = A.MILK; p.textAlign = 'center'; p.textBaseline = 'middle'; p.font = '15px Chango, sans-serif'; p.fillText('Lassofish', 0, 1); p.restore();
    blob = null; const pr = $('poster').parentElement; pr.classList.remove('new'); void pr.offsetWidth; pr.classList.add('new'); try { c.toBlob(b => { blob = b; }); } catch (e) { /* poster is decorative */ }
  }
  function shareText() {
    const top = sim.banks.map(b => b.k < 0 ? '✕' : b.n), row = (top.length > 14 ? top.slice(0, 14).concat('…') : top).join(' ');
    return run.daily ? `Lassofish daily pond ${dayNo(run.daily)}: ${TWISTS[twistOf(run.daily)].name}\n${nameOfPond(run.pond)}. ${fmt(sim.tally())} ${unit(run.daily)}${medal(run.daily, sim.tally()) ? `, ${METAL[medal(run.daily, sim.tally())].toLowerCase()} medal` : ''}, biggest loop ${sim.stats.best}\n${row}` : run.deep ? `I lasted ${Meta.clock(sim.t)} and scored ${fmt(sim.score)} in Lassofish Endless. Can you outlast me?` : `Beat my ${fmt(run.revived ? run.fair : sim.score)} on Lassofish.\n${row}\nSame pond, your turn. Friend code: ${Code.make(run.seed, run.revived ? run.fair : sim.score, run.pond, run.ease)}`;
  }
  async function share(text, pic) {
    const r = await Native.share(text, pic);
    if (r === 'copied') toast('Copied. Paste it to a friend');
    else if (r === 'manual') { modal('Copy this', '<p>Press and hold the text to copy it.</p><p id="sh" class="copy"></p>'); $('sh').textContent = text; }
  }

  /* ---- screens ---- */
  const show = id => { const o = $('over'); if (!calm && !o.hidden && id !== 'over') { const c = o.cloneNode(true); c.inert = true; c.classList.add('bye'); $('app').append(c); setTimeout(() => c.remove(), 220); } for (const s of ['home', 'over']) $(s).hidden = s !== id; if (id) { $('hud').hidden = true; $('b-skip').hidden = true; } };
  let onX = null;
  let back = null;
  function modal(t, html, x) { live = []; $('m-b').dataset.sec = ''; if ($('modal').hidden) back = document.activeElement; $('m-t').textContent = t; $('m-b').innerHTML = html; $('modal').hidden = false; $('modal').firstElementChild.scrollTop = 0; onX = x || null; for (const i of ['home', 'over']) $(i).inert = true; $('m-x').focus({ preventScroll: true }); }
  function closeModal(quiet) { $('modal').hidden = true; buying = ''; for (const i of ['home', 'over']) $(i).inert = false; const f = onX; onX = null; if (!quiet && f) f(); if (mode === 'home') home(); if ($('modal').hidden && back && back.isConnected && back !== document.body) back.focus({ preventScroll: true }); }
  function home() {
    if (mode !== 'home') { if (mode) veil = 1; mode = 'home'; cash = []; sim = new Sim({ seed: (Math.random() * 2 ** 32) >>> 0, tutorial: true, pond: S.pond }); fx = []; parts = []; texts = []; fly = []; freeze = acc = shake = 0; reveal = null; toasts = []; A.forget(); }
    meet();
    hero = S.catches.length ? S.catches[0].id : 'goldfish'; dress(); show('home'); hint(''); layout(); $('app').style.background = pond().deep;
    const lv = level(S.xp); $('b-level').innerHTML = `<u>${icon('star')}<b>${lv.l}</b></u>Rank ${lv.l}<i><b style="width:${lv.xp / lv.need * 100}%"></b></i>`; $('b-coins').textContent = S.coins > 99999 ? fmt(Math.floor(S.coins / 1000)) + 'k' : fmt(S.coins); $('best').textContent = S.best ? `Best ${fmt(S.best)}` : '75 seconds';
    const d = dailyDone(), wd = week(today()), at = n => S.runs >= n, P0 = pond(), Q0 = POND_BY[P0.id], G0 = Meta.pondGoals(S, P0.id, '').filter(q => q.ok).length;
    for (const [id, n] of Object.entries(LOCK)) { $(id).classList.toggle('shut', !at(n)); } $('b-world').hidden = !hasBoard() || !at(3); document.querySelector('.duo').hidden = $('b-shop').hidden = !at(1); $('b-goals').style.visibility = at(1) ? '' : 'hidden'; $('b-pass').hidden = !at(3) && !Shop.owned; // a new player sees Play and little else. The rest arrives over three runs, and what is locked says when it opens
    $('b-pond').classList.toggle('pick', at(1)); $('b-pond').disabled = !at(1); $('b-pond').innerHTML = at(1) ? `<b>${P0.name}</b><span>${Q0.rule} \u00b7 ${G0} of 5 goals</span><u>Change pond</u>` : 'Loop the fish. Hold your nerve. Let go.';
    const tw = TWISTS[twistOf(today())], gr = gear(); if (gr !== 'std') $('best').textContent += ` \u00b7 ${GEAR[gr].name}`; $('e-s').textContent = S.deep.t ? `Lasted ${Meta.clock(S.deep.t)}` : 'A voyage through every pond'; $('w-s').textContent = S.deep.s ? `You: ${fmt(S.deep.s)}` : ''; $('d-t').textContent = d ? `Daily: ${fmt(S.daily.score)}` : `Daily: ${tw.name}`; $('d-s').textContent = d ? `Tap to share. Tomorrow: ${TWISTS[twistOf(new Date(Date.now() + 864e5).toISOString().slice(0, 10))].name}` : `One try. ${nameOfPond(pondOf(today()))}`; $('b-daily').classList.toggle('done', d); const hm = d ? medal(S.daily.date, S.daily.score) : 0; $('d-m').innerHTML = hm ? disc(hm) : '<svg class="i ln"><use href="#l-sun"/></svg>';
    if (!at(2)) $('d-s').textContent = `Opens after ${2 - S.runs} more run${S.runs ? '' : 's'}`; if (!at(3)) $('e-s').textContent = `Opens after ${3 - S.runs} more run${S.runs > 1 ? '' : 's'}`;
    const wt = due2(), ws = wt.visit + wt.jobs + wt.awards, wp = Meta.passWaiting(S, Shop.owned); $('b-goals').innerHTML = icon('goal') + 'Rewards'; $('b-goals').classList.toggle('hot', ws > 0); $('b-goals').setAttribute('aria-label', `Rewards${ws ? `, ${ws} to claim` : ''}`); $('n-pass').textContent = wp || '';
    $('moons').innerHTML = Array.from({ length: 7 }, (_, i) => `<i class="${S.week.mask >> i & 1 ? 'on m' + Math.floor(S.week.med / 4 ** i) % 4 : ''}${i === wd ? ' now' : ''}"></i>`).join('');
    const n = Object.keys(S.feats).length - S.seen + Math.max(0, Object.keys(S.dex).length - S.dexSeen); $('n-album').textContent = n > 0 ? n : ''; room();
  }
  const LOCK = { 'b-daily': 2, 'b-deep': 3 }, DOORS = { 2: ['The Daily is open', 'home'], 3: ['Endless is open', 'home'], [Meta.TRIAL_AT]: ['Trials are open: 24 tests of skill', 'trials'] }, wait = id => { const n = LOCK[id] - S.runs; if (n > 0) toast(`Opens after ${n} more run${n > 1 ? 's' : ''}`); return n > 0; };
  function dailyCard() { const d = today(), t = TWISTS[twistOf(d)], m = marks(d), p = pondOf(d);
    modal(t.name, `<div class="pcard"><canvas data-a="pond:${p}"></canvas><div><b>${nameOfPond(p)}</b><span>${POND_BY[p].tip}</span></div></div><p><b>Today:</b> ${t.note}.</p><p class="medals">${[1, 2, 3].map(i => `<span>${disc(i)}<b>${fmt(m[i - 1])}</b></span>`).join('')}</p><p>${t.by ? `Medals count ${t.unit}, not points.` : ''} You get one try. It counts once your first loop closes, or after 3 seconds. Everyone fishes the same pond with the standard rope.</p><button class="btn big" id="d-go">Start</button>`); cellArt($('m-b')); $('d-go').onclick = () => { closeModal(true); start({ daily: true }); }; }
  function ponds(focus) { // choose where to fish, and see what is left to do there
    const own = id => SP.find(q => q.id === POND_BY[id].own);
    modal('Ponds', `<div class="plist">${A.PONDS.slice().sort((a, b) => (a.runs == null ? 99 : a.runs) - (b.runs == null ? 99 : b.runs)).map(p => { const o = hasPond(p), on = S.pond === p.id, R = POND_BY[p.id], f = own(p.id), G = Meta.pondGoals(S, p.id, f.name), n = G.filter(q => q.ok).length, left = p.runs - S.runs;
      return `<div class="pd ${on ? 'on' : ''} ${o ? '' : 'shut'}"><button data-pond="${p.id}" aria-label="${p.name}. ${R.tip}. ${o ? on ? 'Chosen' : 'Fish here' : 'Locked'}"><canvas data-a="pond:${p.id}"></canvas><div><b>${p.name}</b><span>${R.tip}</span><em>${o ? on ? 'You fish here' : 'Fish here' : icon('lock') + (p.pass ? 'Part of the Premium pass' : `Opens in ${left} more run${left > 1 ? 's' : ''}`)}</em></div></button>${o ? `<details ${on || focus === p.id ? 'open' : ''}><summary>${n} of 5 goals${S.pm[p.id] && S.pm[p.id].b ? `. Best ${fmt(S.pm[p.id].b)}` : ''}</summary>${G.map(q => bar3(q.text, q.got, q.need, q.ok ? 'Done' : '')).join('')}<small>${p.pass ? '' : `${coin}${Meta.GOAL_PAY} for each goal, and 250 more for all five. `}A completed pond wears its lights for good.</small></details>` : ''}</div>`; }).join('')}</div>`); $('m-b').dataset.sec = 'ponds'; cellArt($('m-b')); }
  let live = [], beat2 = 0; const seenBy = new IntersectionObserver(l => l.forEach(e => { e.target.near = e.isIntersecting; })); // only ropes on screen move, at half the frame rate
  const SEA = ['#a5ece3', '#b0ebc6', '#b3dbff', '#d9c7ff', '#ffcf5c', '#ffbde6'];
  function paint(c) { // every picture is flat: one pale pool, one strand of shade
    const p = c.getContext('2d'), [t, id] = c.dataset.a.split(':'), w = c.width / 3, h = c.height / 3; p.setTransform(3, 0, 0, 3, 0, 0); p.clearRect(0, 0, w, h);
    if (t === 'pond') { const q = A.PONDS.find(x => x.id === id); A.water(p, w, h, q, 1); p.save(); p.scale(.3, .3); A.place(p, q, w / .3, h / .3, 1, false); p.restore(); { const c = POND_BY[id]; A.fish(p, 44, 26, -.2, .5, A.LOOKS[c.own], 1); A.fish(p, 70, 42, .3, .3, A.LOOKS[c.cast[0].id], 2); } return; }
    if (t === 'fx') { p.fillStyle = pond().water; p.fillRect(0, 0, w, h); const keep = g; g = p; p.save(); p.translate(w / 2, h / 2); p.scale(.36, .36); if (id === 'splash') { p.strokeStyle = A.MILK; p.lineWidth = 9; p.beginPath(); p.arc(0, 0, 58, 0, 7); p.stroke(); } else flourish(id, 0, 0, .3, 1); p.restore(); g = keep; return; }
    if (t === 'print') { p.save(); p.beginPath(); p.rect(0, 0, w, h); p.clip(); p.scale(w / 120, w / 120); border(p, id); const P = pond(); p.fillStyle = P.deep; p.fillRect(12, 12, 336, 404); p.translate(12, 12); A.water(p, 336, 404, P, 1); p.restore(); A.fish(p, w * .58, h * .62, -.3, .55, A.LOOKS.goldfish, 1); return; }
    if (t === 'rope') { const R = A.ROPES.find(x => x.id === id), z = c.dataset.big ? 17 : 9.5, pts = []; for (let i = -1; i <= 45; i++) pts.push({ x: i * w / 44, y: h / 2 + Math.sin(i * .2 + .3) * (c.dataset.big ? 4 : 2) }); A.rope(p, pts, false, R, .8, z); return; }
    if (t === 'dex') return dexArt(p, id, w, h, c.dataset);
    const f = t === 'fish' ? FEATS.find(x => x.id === id) : SP.find(x => x.id === id), k = t === 'fish' ? f.k : A.LOOKS[id], s = Math.min(1.45 * Math.min(1.2, f.s || 1), 72 / A.longOf(1, k), 25 / (A.longOf(1, k) * A.girth(k))), z = A.straight(53, 28.5, .06, A.longOf(s, k), 1.4, 5 * s), n = t === 'fish' ? 0 : f.tier, dark = c.dataset.dark;
    p.fillStyle = dark ? '#0f4585' : SEA[n]; p.fillRect(0, 0, w, h); p.fillStyle = dark ? '#0d3b74' : A.mix(SEA[n], n > 3 ? A.ORANGE : A.PONDS[0].bed, .28); A.swell(p, -12, w + 12, h * .82, h * .3); p.fill(); p.beginPath(); A.lens(p, w * .9, h * .16, w * .7, 5, 0); p.fill();
    if (dark) { const o = document.createElement('canvas'); o.width = w * 3; o.height = h * 3; const q = o.getContext('2d'); q.scale(3, 3); A.koi(q, z, s, k, 1.4, false, false); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#06204a'; q.fillRect(0, 0, w, h); p.drawImage(o, 0, 0, w, h); return; } // a shape to wonder about
    A.shadow(p, z, s, k); A.koi(p, z, s, k, 1.4, false, true);
  }
  function cellArt(root) {
    const all = [...root.querySelectorAll('canvas')]; all.forEach(c => { const q = /^rope/.test(c.dataset.a) && !c.closest('.pc,.week7,.show4'); c.width = q ? 900 : 300; c.height = q ? c.dataset.big ? 156 : 84 : 174; if (c.dataset.wide) { c.width = 900; c.height = /^rope/.test(c.dataset.a) ? 210 : c.closest('.hunt') ? 380 : 440; } paint(c); });
    live = calm ? [] : all.filter(c => /^rope:/.test(c.dataset.a)); seenBy.disconnect(); live.forEach(c => seenBy.observe(c));
  }
  /* ---- the album: every fish is shown in the water it lives in, found or not ---- */
  const livesIn = id => { const l = Cinch.homesOf(id); return l.length ? l : Cinch.POND.map(q => q.id); }; // golden koi have no home of their own: they turn up everywhere
  const scenes = new Map();
  function scene(id, w, h) { // each pond is painted once for each size of card
    const key = id + w + 'x' + h; let c = scenes.get(key); if (c) return c; const P = A.PONDS.find(q => q.id === id), z = h > 100 ? .56 : .3; c = document.createElement('canvas'); c.width = w * 3; c.height = h * 3; const q = c.getContext('2d'); q.scale(3, 3);
    A.water(q, w, h, P, 1); q.save(); q.scale(z, z); A.place(q, P, w / z, h / z, 1, false); q.restore(); if (scenes.size > 24) scenes.clear(); scenes.set(key, c); return c;
  }
  const openHome = f => { const l = livesIn(f.id), here = pond().id, open = l.filter(q => hasPond(A.PONDS.find(z => z.id === q))); return open.includes(here) ? here : open[0] || ''; }; // the pond to try for it: this one, or the first that is open
  function dexArt(p, id, w, h, o) {
    const f = SP.find(x => x.id === id), k = A.LOOKS[id], big = h > 100, l = livesIn(id), P = o.p || (l.length > 9 ? 'lagoon' : l[SP.indexOf(f) % l.length] || 'lagoon'), g1 = A.longOf(1, k), s = big ? Math.min(4, 170 / g1, h * .36 / (g1 * A.girth(k))) : Math.min(1.45 * Math.min(1.2, f.s || 1), 72 / g1, 27 / (g1 * A.girth(k))), z = A.straight(w * .53, h * .5, .06, A.longOf(s, k), 1.4, 5 * s);
    p.drawImage(scene(P, w, h), 0, 0, w, h);
    if (!o.dark) { A.shadow(p, z, s, k); A.koi(p, z, s, k, 1.4, false, true); return; }
    const cut = c => { const q = document.createElement('canvas'), x = q.getContext('2d'); q.width = w * 3; q.height = h * 3; x.scale(3, 3); A.koi(x, z, s, k, 1.4, false, false); x.globalCompositeOperation = 'source-in'; x.fillStyle = c; x.fillRect(0, 0, w, h); return q; }, rim = cut(A.RARITY[f.tier]), e = big ? 2.4 : 1.2; // a shape to wonder about, edged in the colour of its rarity
    for (let i = 0; i < 8; i++) p.drawImage(rim, Math.cos(i * .785) * e, Math.sin(i * .785) * e, w, h); p.drawImage(cut('#06204a'), 0, 0, w, h);
  }
  let dexF = 'all', dexAt = 0;
  const cmOf = v => v >= 100 ? (v / 100).toFixed(1) + ' m' : v + ' cm';
  const hunted = () => { const here = pond().id, l = MAIN.filter(f => !S.dex[f.id] && openHome(f)); return l.sort((a, b) => a.tier - b.tier || (openHome(b) === here) - (openHome(a) === here) || a.i - b.i)[0]; }; // the easiest fish still missing, in this pond if it can be
  const chips = (k, l, on) => `<div class="chips" role="group" aria-label="Show">${l.map(([id, n]) => `<button data-${k}="${id}" aria-pressed="${on === id}">${n}</button>`).join('')}</div>`;
  function album(tab, keep) {
    tab = tab === 'friends' ? tab : 'fish'; if ($('modal').hidden && !keep) dexF = 'all'; S.seen = Object.keys(S.feats).length; S.dexSeen = Object.keys(S.dex).length; save();
    const n = found(), here = pond(), shown = f => dexF === 'all' || (dexF === 'miss' ? !S.dex[f.id] : livesIn(f.id).includes(here.id)), next = hunted(), tabs = `<div class="tabs" role="tablist"><button role="tab" data-tab="fish" aria-selected="${tab === 'fish'}">Fish ${n}/${MAIN.length}</button><button role="tab" data-tab="friends" aria-selected="${tab !== 'fish'}">Pond friends ${S.seen}/${FEATS.length}</button></div>`;
    const card = f => { const d = S.dex[f.id], h = livesIn(f.id).map(nameOfPond), own = h.length === 1; return `<button class="cell sp ${['', '', '', '', 'top', 'myth'][f.tier]} ${d ? '' : 'un'}" data-dex="${f.id}" style="--r:${A.RARITY[f.tier]}"><canvas data-a="dex:${f.id}" ${dexF === 'here' ? `data-p="${here.id}"` : ''} ${d ? '' : 'data-dark="1"'}></canvas>${d ? f.name : '???'}<span>${d ? `Caught ${fmt(d[0])}` : own ? `Only in ${h[0]}` : h.length > 9 ? 'Any pond' : `In ${h.length} ponds`}</span></button>`; };
    if (tab === 'friends') modal('Album', tabs + `<p>Each feat brings a new fish to your pond. Some grow as you keep playing.</p><div class="grid">${FEATS.map(f => `<div class="cell ${S.feats[f.id] ? '' : 'no'}"><canvas data-a="fish:${f.id}"${S.feats[f.id] ? '' : ' data-dark="1"'}></canvas>${S.feats[f.id] ? f.n : '???'}<span>${!S.feats[f.id] || !GROW[f.id] ? f.d : grown(f.id) > 1 ? 'Fully grown' : `${fmt(S.life[GROW[f.id][0]])}/${fmt(GROW[f.id][1 + grown(f.id)])} to grow`}</span></div>`).join('')}</div>`);
    else modal('Album', tabs + `<div class="dexbar"><i><b style="width:${n / MAIN.length * 100}%"></b></i><span>${n === MAIN.length ? 'Collection complete!' : `${MAIN.length - n} still to find`}</span></div>`
      + (next ? `<button class="hunt" data-dex="${next.id}" style="--r:${A.RARITY[next.tier]}"><canvas data-a="dex:${next.id}" data-wide="1" data-dark="1" data-p="${openHome(next)}"></canvas><b>Look for this one next</b><span>${TIERS[next.tier].name}. Swims in ${A.PONDS.find(q => q.id === openHome(next)).name}</span></button>` : '')
      + chips('dexf', [['all', 'All'], ['miss', 'Missing'], ['here', `In ${here.name}`]], dexF)
      + TIERS.concat({ name: 'Premium ponds' }).map((t, i) => { const last = i > 5, l = last ? SP.filter(f => PAID.includes(f.id)) : MAIN.filter(f => f.tier === i), got = l.filter(f => S.dex[f.id]).length, see = l.filter(shown); return !see.length ? '' : `<h3 class="tier" style="--r:${A.RARITY[last ? 4 : i]}"><u></u>${t.name}<span>${got}/${l.length}. ${last ? 'Not needed to complete the album' : S.sets[i] ? 'Set bonus won' : `Find all for ${fmt(SETS[i])} coins`}</span></h3><div class="grid ${i > 4 ? 'w' : ''}">${see.map(card).join('')}</div>`; }).join('')
      + (S.catches.length ? `<h3>Best catches</h3><ol class="top5">${S.catches.map(q => { const f = SP.find(x => x.id === q.id); return `<li><canvas data-a="sp:${f.id}"></canvas><b>${f.name}</b><span>+${fmt(q.v)}</span></li>`; }).join('')}</ol>` : '')
      + '<p class="note">Tap any fish to see where it lives. Legendary and mythic fish only visit for a while, ignore the lure, and match any colour.</p>');
    cellArt($('m-b')); if (keep) $('modal').firstElementChild.scrollTop = dexAt;
  }
  function fishPage(id) { // one fish, large, in its own water. A fish not found yet keeps its name, but says where to look
    const f = SP.find(q => q.id === id), d = S.dex[id], to = openHome(f), l = livesIn(id).map(q => A.PONDS.find(z => z.id === q)), t = TIERS[f.tier]; dexAt = $('modal').firstElementChild.scrollTop;
    const stat = (n, v) => `<div>${n}<b>${v}</b></div>`;
    modal(d ? f.name : '???', `<div class="fishbig" style="--r:${A.RARITY[f.tier]}"><canvas data-a="dex:${id}" data-wide="1" ${d ? '' : 'data-dark="1"'} ${to ? `data-p="${to}"` : ''}></canvas><b>${t.name}</b></div>`
      + (HABIT[id] && d ? `<p>${HABIT[id][1]}.</p>` : d ? '' : `<p>Not found yet. ${f.tier > 3 ? 'It only visits for a while, so be ready.' : f.tier > 1 ? 'It does not come every run, so keep looking.' : 'You should meet it soon.'}</p>`)
      + `<div class="stats">${stat('Worth', `${fmt(f.val)} points`)}${d ? stat('Caught', fmt(d[0])) + stat('Best catch', `+${fmt(d[1])}`) + stat('Longest', d[2] ? cmOf(d[2]) : 'Not measured') + (d[3] ? stat('Pearl ones', fmt(d[3])) : '') : stat('Grows to about', cmOf(f.cm))}</div>`
      + `<h3>Where it lives</h3><div class="homes">${l.length > 9 ? '<span>Every pond</span>' : l.map(q => { const o = hasPond(q); return `<span class="${o ? '' : 'shut'}">${o ? '' : icon('lock')}${q.name}</span>`; }).join('')}</div>`
      + (to ? `<button class="btn sun" data-seek="${to}">Fish in ${A.PONDS.find(q => q.id === to).name}</button>` : `<p class="note">${l.every(q => q.pass) ? 'Its pond is part of the Premium pass.' : `Its first pond opens after ${Math.min(...l.filter(q => !q.pass).map(q => q.runs)) - S.runs} more runs.`}</p>`)
      + '<button class="lnk" data-tab="back">Back to the album</button>', () => album('fish', true)); cellArt($('m-b'));
  }
  let buying = '', buyAt = 0;
  let shelf = 'ropes', ropeF = 'buy';
  const goalRope = () => { const l = A.ROPES.filter(forSale); return l.find(r => r.id === S.want) || l.sort((a, b) => a.price - b.price)[0]; }; // the rope being saved for: the one you tapped, or the next one up
  function shop(msg, to) {
    if (to === 'ponds') return ponds(); if (to) shelf = to; if ($('modal').hidden && !to) { shelf = 'ropes'; ropeF = 'buy'; } const at = document.activeElement && (document.activeElement.dataset.rope || document.activeElement.dataset.pond || document.activeElement.dataset.print), l = level(S.xp).l, top = $('modal').hidden || to ? 0 : $('modal').firstElementChild.scrollTop, was = buying, own = A.ROPES.filter(has).length;
    const aim0 = S.want, row = r => { const o = has(r), eq = rope().id === r.id, sale = r.price !== undefined; return `<button class="cell ${eq ? 'on' : ''} ${was === r.id ? 'ask' : ''} ${o || sale ? '' : 'far'}" style="--r:${A.RARITY[r.r]}" data-rope="${r.id}"><canvas data-a="rope:${r.id}" ${eq || was === r.id ? 'data-big="1"' : ''}></canvas>${r.name}<em><i class="rar">${TIERS[r.r].name}</i></em><span class="tagb ${eq ? 'eq' : o ? 'own' : sale && S.coins >= r.price ? 'can' : ''}">${eq ? 'Equipped' : o ? 'Owned. Use' : !sale ? icon('lock') + (r.pass ? Meta.starter('rope', r.id) ? 'Premium, at once' : 'Premium, level ' + Meta.passLevel('rope', r.id) : r.how) : was === r.id ? `Buy for ${fmt(r.price)}?` : S.coins >= r.price ? `${coin}Buy: ${fmt(r.price)}` : `${aim0 === r.id ? '<i class="rar">Saving</i>' : ''}${coin}${fmt(r.price)}`}</span></button>`; };
    const aim = goalRope(), can = aim && S.coins >= aim.price, LIST = { buy: A.ROPES.filter(r => r.price !== undefined), earn: A.ROPES.filter(r => r.how), pass: A.ROPES.filter(r => r.pass), mine: A.ROPES.filter(has) }, body = shelf === 'ropes' ? (aim ? `<button class="hunt goalr" data-aim="${aim.id}" style="--r:${A.RARITY[aim.r]}"><canvas data-a="rope:${aim.id}" data-wide="1" data-big="1"></canvas><b>${can ? 'You can buy' : 'Saving for'} ${aim.name}</b><i><u style="width:${Math.min(100, S.coins / aim.price * 100)}%"></u></i><span>${was === aim.id ? `Tap again to buy for ${fmt(aim.price)}` : can ? `Buy for ${fmt(aim.price)} coins` : `${fmt(S.coins)} of ${fmt(aim.price)} coins`}</span></button>` : '<p>You own every rope in the shop.</p>')
      + `<h3>Ropes <small>${own}/${A.ROPES.length} owned</small></h3>${chips('ropef', [['buy', 'Buy'], ['earn', 'Earn'], ['pass', 'Premium'], ['mine', 'Yours']], ropeF)}<div class="grid ropes">${LIST[ropeF].map(row).join('')}</div><p class="note">${ropeF === 'buy' ? 'Tap a rope you cannot afford yet to save for it. ' : ''}These are looks: none changes your score. Coins only come from playing. For ropes that fish differently, see Handling.</p>`
      : shelf === 'gear' ? `<h3>Handling</h3><p>How your rope behaves, under any look. Free. Dailies, friend codes and Endless always use Standard, so contests stay fair.</p><div class="gears">${GEARS.map(([id, n]) => { const q = GEAR[id], o = hasGear(id), on = gear() === id; return `<button class="gr ${on ? 'on' : ''}" data-gear="${id}"><b>${q.name}</b><span>+ ${q.gain}</span><span>${id === 'std' ? '' : '\u2212 '}${q.cost}</span><em>${on ? 'In use' : o ? 'Use' : icon('lock') + `Opens in ${n - S.runs} more run${n - S.runs > 1 ? 's' : ''}`}</em></button>`; }).join('')}</div>`
      : shelf === 'fx' ? `<h3>Catch effects</h3><p>What it looks like when a loop lands.</p><div class="gears">${Meta.EFFECTS.map(q => { const o = hasFx(q.id), on = S.fx === q.id && o; return `<button class="gr ${on ? 'on' : ''}" data-fx="${q.id}"><canvas data-a="fx:${q.id}"></canvas><b>${q.name}</b><em>${on ? 'In use' : o ? 'Use' : icon('lock') + (q.id === 'bubbles' ? 'Free pass, level 5' : Meta.starter('fx', q.id) ? 'Premium, at once' : `Premium, level ${Meta.passLevel('fx', q.id)}`)}</em></button>`; }).join('')}</div>`
        : `<h3>Prints <small>${Meta.PRINTS.filter(q => hasPrint(q.id)).length}/${Meta.PRINTS.length} owned</small></h3><p>The border round the catch print you share.</p><div class="grid w">${Meta.PRINTS.map(q => { const o = hasPrint(q.id), eq = S.print === q.id && o, f = Meta.FREE.findIndex(z => z && z.t === 'print' && z.id === q.id) + 1; return `<button class="cell ${eq ? 'on' : ''}" data-print="${q.id}"><canvas data-a="print:${q.id}"></canvas>${q.name}<span class="tagb ${eq ? 'eq' : o ? 'own' : ''}">${eq ? 'In use' : o ? 'Use' : icon('lock') + (f ? 'Free pass, level ' : 'Premium, level ') + (f || Meta.passLevel('print', q.id))}</span></button>`; }).join('')}</div>`;
    modal('Shop', `<p class="purse">${coin}${fmt(S.coins)} coins <span class="err" role="alert">${msg || ''}</span></p><div class="tabs t4" role="tablist">${[['ropes', 'Ropes'], ['gear', 'Handling'], ['prints', 'Prints'], ['fx', 'Effects']].map(([k, n]) => `<button role="tab" data-shelf="${k}" aria-selected="${shelf === k}">${n}</button>`).join('')}</div>${body}`);
    buying = was; cellArt($('m-b')); $('modal').firstElementChild.scrollTop = top; const c = to ? $('m-b').querySelector(`[data-shelf="${to}"]`) : at && $('m-b').querySelector(`[data-rope="${at}"],[data-pond="${at}"],[data-print="${at}"]`); if (c) c.focus({ preventScroll: true });
  }
  function records() {
    const l = level(S.xp);
    modal('Your records', `<div class="xp"><span>Rank ${l.l}</span><i><b style="width:${l.xp / l.need * 100}%"></b></i><span>${fmt(l.xp)}/${fmt(l.need)}</span></div><div class="stats">${[['Best score', S.best], ['Biggest loop', S.life.loop], ['Fish caught', S.life.fish], ['Close calls', S.life.close]].map(([a, b]) => `<div><b>${fmt(b)}</b>${a}</div>`).join('')}</div><h3>Top runs</h3>${S.top.length ? `<ol class="top5">${S.top.map(t => `<li><b>${fmt(t.s)}</b><span>${new Date(t.d + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span></li>`).join('')}</ol>` : '<p>Finish a run to set your first score.</p>'}<p class="note">Kept on this device.</p>`);
  }
  /* ---- today, this week, and for the long run ---- */
  const lvl = () => level(S.xp).l, dice = s => rng32(hash(s)), jobs = () => Meta.mission(S, Date.now(), dice), due2 = () => { jobs(); if (S.jobs.late) { const n = S.jobs.late; S.jobs.late = 0; save(); toast(`Last week\u2019s ${n > 1 ? n + ' missions' : 'mission'} paid: +${fmt(n * Meta.PAY)} coins`); } return Meta.waiting(S, Date.now(), lvl()); };
  const nameOf = o => o.t === 'coins' ? `${fmt(o.n)} coins` : o.t === 'rope' ? `${A.ROPES.find(r => r.id === o.id).name} rope` : o.t === 'pond' ? `${A.PONDS.find(p => p.id === o.id).name} pond` : o.t === 'fx' ? `${Meta.EFFECTS.find(p => p.id === o.id).name} effect` : `${Meta.PRINTS.find(p => p.id === o.id).name} print`;
  const rarOf = o => o.t === 'rope' ? A.ROPES.find(r => r.id === o.id).r : o.t === 'pond' ? 4 : o.t === 'fx' ? 3 : 1, artOf = (o, big) => o.t === 'coins' ? `<span class="sum">${coin}${fmt(o.n)}</span>` : `<canvas data-a="${o.t}:${o.id}"${big ? ' data-big="1"' : ''}></canvas>`;
  const bar3 = (text, got, need, end) => `<div class="goal ${got >= need ? 'ok' : ''}"><span>${text}</span><em>${end || `${fmt(got)}/${fmt(need)}`}</em><i><b style="width:${got / need * 100}%"></b></i></div>`;
  function rewards(sec, msg) {
    sec = sec === 'long' || sec === 'trials' ? sec : 'day'; const top = $('modal').hidden || $('m-b').dataset.sec !== sec ? 0 : $('modal').firstElementChild.scrollTop, w = due2(), now = Date.now(), dot = n => n ? `<sup>${n}</sup>` : '';
    const tabs = `<div class="tabs t3" role="tablist">${[['day', 'Today', w.visit + w.jobs], ['trials', 'Trials', 0], ['long', 'Awards', w.awards]].map(([k, n, c]) => `<button role="tab" data-sec="${k}" aria-selected="${sec === k}">${n}${dot(c)}</button>`).join('')}</div>`; let h = '';
    if (sec === 'day') {
      const can = Meta.canVisit(S, now), n = S.visit.n, from = n - n % 7 - (!can && n && n % 7 === 0 ? 7 : 0), next = Meta.visit(n);
      h = `<h3>Come back rewards</h3><p>One for each day you visit. Miss a day and you carry on where you left off.</p><div class="week7">${[0, 1, 2, 3, 4, 5, 6].map(i => { const q = from + i, it = Meta.visit(q), got = q < n; return `<div class="${got ? 'got' : ''} ${q === n && can ? 'now' : ''} ${i === 6 ? 'wide' : ''}"><small>Day ${q + 1}</small>${it.t === 'coins' ? `${coin}<b>${it.n}</b>` : artOf(it) + `<b>${nameOf(it)}</b>`}${got ? '<u>Claimed</u>' : ''}</div>`; }).join('')}</div>${can ? `<button class="btn sun" data-claim="visit">Claim ${nameOf(next)}</button>` : `<p class="soon">${Meta.canVisit({ ...S, runs: 1e9 }, now) ? `Finish a run to open today\u2019s gift: ${nameOf(next)}` : `Next visit: ${nameOf(next)}`}</p>`}`; h += `<h3>Weekly missions</h3><p>${Meta.PAY} coins and ${Meta.WEEK_XP} pass XP each. New ones every Monday.</p>${jobs().map(m => `<div class="job">${bar3(m.text, m.got, m.need, m.done ? 'Done' : '')}${!m.done && m.got >= m.need ? `<button class="btn sun" data-claim="job" data-n="${m.i}">Claim</button>` : ''}</div>`).join('')}<h3>Daily ponds</h3><p>${S.week.paid ? 'Five dailies done. 200 coins won!' : `${days(S.week.mask)} of ${WEEK} daily ponds. Play any ${WEEK} by Sunday for 200 coins.`}</p><p class="medals">${[3, 2, 1].map(i => `<span>${disc(i)}<b>${S.med['-bsg'[i]]}</b>${METAL[i]}</span>`).join('')}</p>`;
    } else if (sec === 'trials') { const won3 = Meta.stars(S), all = Meta.TRIALS.length * 3, wait3 = Meta.TRIAL_AT - S.runs, st3 = n => `<i class="st3" aria-label="${n} of 3 stars">${[1, 2, 3].map(i => `<svg class="i ${i <= n ? 'on' : ''}"><use href="#i-star"/></svg>`).join('')}</i>`;
      h = `<div class="dexbar"><i><b style="width:${won3 / all * 100}%"></b></i><span>${won3} of ${all} stars</span></div><p>Tests of skill, one run each, as often as you like. Stars pay ${Meta.STAR_PAY.join(', ')} coins. Everyone uses the standard rope.</p>${wait3 > 0 ? `<p class="soon">${icon('lock')} Trials open in ${wait3} more run${wait3 > 1 ? 's' : ''}</p>` : ''}${A.PONDS.filter(p => !p.pass).sort((a, b) => a.runs - b.runs).map(p => { const o = hasPond(p) && wait3 <= 0; return `<div class="tri ${o ? '' : 'shut'}"><canvas data-a="pond:${p.id}"></canvas><h3>${p.name}${hasPond(p) ? '' : `<small>Opens in ${p.runs - S.runs} more runs</small>`}</h3>${Meta.TRIALS.filter(q => q.pond === p.id).map(q => { const n = S.trial[q.id] || 0; return `<button data-trial="${q.id}" ${o ? '' : 'disabled'}><b>${q.name}</b>${st3(n)}<span>${q.text}</span><em>${n > 2 ? 'All stars won' : `Next star: ${fmt(q.at[n])}`}</em></button>`; }).join('')}</div>`; }).join('')}`;
    } else { const l = Meta.awards(S, lvl()), done = l.filter(a => a.done).length; h = `<div class="dexbar"><i><b style="width:${done / l.length * 100}%"></b></i><span>${done} of ${l.length} awards. ${S.ropes.includes('medal') ? 'Medal Ribbon rope won!' : `Claim ${Meta.MEDAL_AT} to win the Medal Ribbon rope`}</span></div>${l.sort((a, b) => (b.ok && !b.done) - (a.ok && !a.done) || a.done - b.done || b.got / b.need - a.got / a.need).map(a => `<div class="job ${a.done ? 'past' : ''}"><b class="jn">${a.name}</b>${bar3(a.text, a.got, a.need, a.done ? 'Done' : '')}${a.done ? '' : a.ok ? `<button class="btn sun" data-claim="award" data-n="${a.id}">Claim ${fmt(a.pay)} coins</button>` : `<small>${coin}${fmt(a.pay)}</small>`}</div>`).join('')}`; }
    modal('Rewards', tabs + `<span class="sr" role="status">${msg || ''}</span>` + h); $('m-b').dataset.sec = sec; cellArt($('m-b')); $('modal').firstElementChild.scrollTop = top;
  }

  /* ---- endless, and the world board it feeds ---- */
  let table = 'score';
  function deep(t) {
    table = t || table; const D = S.deep, tabs = `<div class="tabs" role="tablist">${[['score', 'Top scores'], ['time', 'Longest runs']].map(([k, n]) => `<button role="tab" data-board="${k}" aria-selected="${table === k}">${n}</button>`).join('')}</div>`;
    modal('Endless', `<div class="show2"><div><small>Best score</small><b>${D.s ? fmt(D.s) : '\u2013'}</b></div><div><small>Longest run</small><b>${D.t ? Meta.clock(D.t) : '\u2013'}</b></div></div><p>A voyage through all ten ponds, a new one every 45 seconds. Your line frays all the time, and only fish can mend it. Fish you lure in mend far more. Everyone sails the same course with the standard rope.</p><button class="btn big" id="e-go">Dive in</button><h3>${hasBoard() ? 'World leaderboard' : 'Your runs'}</h3>${tabs}<div id="w-list" aria-live="polite"></div>`); $('m-b').dataset.sec = 'deep';
    $('e-go').onclick = () => { closeModal(true); start({ deep: true }); }; $('m-b').querySelectorAll('[data-board]').forEach(b => { b.onclick = () => { Sfx.play('tap'); table = b.dataset.board; $('m-b').querySelectorAll('[data-board]').forEach(x => x.setAttribute('aria-selected', x === b)); standings(false); }; }); standings(false);
  }
  function ranking() { // the same board on a screen of its own, one tap from home
    const pick = k => { table = k; standings(false); $('m-b').querySelectorAll('[data-board]').forEach(x => x.setAttribute('aria-selected', x.dataset.board === k)); };
    modal('World leaderboard', `<div class="tabs" role="tablist"><button role="tab" data-board="score" aria-selected="${table === 'score'}">Top scores</button><button role="tab" data-board="time" aria-selected="${table === 'time'}">Longest runs</button></div><div id="w-list" aria-live="polite"></div><p class="note">Every score here is from Endless, where you play until your ropes run out.${Board.can ? ` The players are on ${Board.name}.` : ''}</p><button class="btn big" id="e-go">Play Endless</button>`); $('m-b').dataset.sec = 'world';
    $('e-go').onclick = () => { closeModal(true); start({ deep: true }); }; $('m-b').querySelectorAll('[data-board]').forEach(b => { b.onclick = () => { Sfx.play('tap'); pick(b.dataset.board); }; }); standings(false);
  }
  const value = n => table === 'time' ? Meta.clock(n) : fmt(n);
  const hasBoard = () => !Native.isApp || !Board.asked || Board.can; // an app whose board is not set up yet shows no sign of one
  function standings(ask) { // names come from other people's phones, so they are only ever written as text
    const box2 = $('w-list'), mine = table; if (!box2) return; const line = (r, n, v, me) => { const d = document.createElement('div'); d.className = 'wr' + (me ? ' me' : ''); for (const [tag, x] of [['u', r], ['span', n], ['b', v]]) { const e = document.createElement(tag); e.textContent = x; d.append(e); } return d; }, note = (s, btn, f) => { const p = document.createElement('p'); p.className = 'soon'; p.textContent = s; box2.append(p); if (btn) { const b = document.createElement('button'); b.className = 'btn sun'; b.textContent = btn; b.onclick = f; box2.append(b); } };
    const own = () => { if (S.deep.top.length) { const h = document.createElement('h3'); h.textContent = 'Your best runs'; box2.append(h, ...S.deep.top.slice().sort((a, b) => table === 'time' ? b.t - a.t : b.s - a.s).map((r, i) => line(i + 1, table === 'time' ? `${fmt(r.s)} points` : `Lasted ${Meta.clock(r.t)}`, value(table === 'time' ? r.t : r.s)))); } };
    box2.replaceChildren(); if (!Board.can) { if (!Native.isApp) note('Everyone\u2019s scores show in the iPhone and Android app. This browser copy keeps only yours.'); else if (!Board.asked) return note('Asking the world\u2026'); if (!S.deep.top.length) note('Play Endless to set your first score.'); return own(); }
    note('Asking the world\u2026'); (async () => { let r; try { r = await Board.top(mine, ask); } catch (e) { r = { state: 'off' }; } if ($('w-list') !== box2 || table !== mine) return; box2.replaceChildren();
      if (r.state === 'out') { note(`Sign in to ${Board.name} to see the world's best and take your place.`, `Sign in to ${Board.name}`, () => standings(true)); return own(); } if (r.state === 'refused') { note(Board.name === 'Game Center' ? 'Turn on Game Center in the iPhone Settings app to join the leaderboard.' : 'Sign-in didn\u2019t finish. Check that Google Play Games is set up on this phone.', 'Try again', () => standings(true)); return own(); } if (r.state !== 'ok') { note('The leaderboard can\u2019t be reached. Your scores are safe and will be sent later.', 'Try again', () => standings(true)); return own(); }
      if (S.deep.due) Board.send(S.deep); if (!r.rows.length) note('Nobody is here yet. Be the first!'); r.rows.forEach(q => box2.append(line(q.rank, q.name, value(q.value), q.me))); if (r.me && !r.rows.some(q => q.me)) box2.append(line(r.me.rank, r.me.name, value(r.me.value), true)); })();
  }

  /* ---- the season pass ---- */
  let passBack = false;
  function pass(at) {
    const xp = S.pass.xp, l = Meta.levelOf(xp), N = Meta.SEASON, own = Shop.owned, sea = Meta.season(Date.now()), full = l >= N.levels, into = full ? N.step : xp % N.step, wait = Meta.passWaiting(S, own), old = !$('modal').hidden && $('m-b').dataset.sec === 'pass' ? $('modal').firstElementChild.scrollTop : -1;
    const cell = (it, n, k) => { if (!it) return '<span class="pc none"></span>'; const done = S.pass[k].includes(n), open = n <= l, can = open && !done && (k === 'f' || own); return `<button class="pc ${k} ${done && (k === 'f' || own) ? 'done' : ''} ${can ? 'can' : ''}" style="--r:${A.RARITY[rarOf(it)]}" data-pass="${k}" data-n="${n}" aria-label="Level ${n}, ${k === 'p' ? 'Premium' : 'free'}: ${nameOf(it)}. ${can ? 'Claim' : done ? 'Claimed' : 'Preview'}">${artOf(it)}<b>${it.t === 'coins' ? 'coins' : it.t === 'rope' ? A.ROPES.find(r => r.id === it.id).name : nameOf(it)}</b><em>${can ? 'Claim' : done && (k === 'f' || own) ? 'Claimed' : k === 'p' && !own ? icon('lock') + (open ? 'Yours with Premium' : 'Premium') : icon('lock') + 'Level ' + n}</em></button>`; };
    modal('Season pass', `<div class="ph"><div><b>${N.name}</b><span>${own ? 'Premium owned' : 'Free track'}${sea.left !== null && !sea.over ? `. ${sea.left} day${sea.left === 1 ? '' : 's'} left` : ''}</span></div><u>${l}</u></div><div class="xp"><span>Level ${l}</span><i><b style="width:${into / N.step * 100}%"></b></i><span>${full ? 'Complete' : `${fmt(into)}/${fmt(N.step)} XP`}</span></div>
      ${own ? `<p class="soon">Dragonback, Volcanic Waters, Sunken Ruins and Ember Burst are yours. The rest open as you play.</p>` : sea.over ? '<p>This season is over, so its Premium track is no longer sold. The free track is still yours to finish.</p>' : ''}${wait > 1 ? `<button class="btn" id="p-all">Claim all ${wait}</button>` : ''}
      <div class="ptop" aria-hidden="true"><span>Free</span><span>Premium</span></div><div class="track">${Array.from({ length: N.levels }, (_, i) => `<div class="pr ${i + 1 <= l ? 'in' : ''} ${i + 1 === l ? 'here' : ''}">${cell(Meta.FREE[i], i + 1, 'f')}<u>${i + 1}</u>${cell(Meta.PREMIUM[i], i + 1, 'p')}</div>`).join('')}</div><p class="note">Earn XP from every run, daily gifts and weekly missions. ${own ? 'Your pass never runs out: finish it whenever you like.' : 'A Premium pass never runs out once you own it. Rewards for levels you have already reached are yours at once.'}</p>${own || sea.over ? '' : `<div class="buybar"><button class="btn sun" id="p-buy">See the Premium track<small>20 ropes, 2 ponds, 8 prints and 4 catch effects</small></button></div>`}`);
    $('m-b').dataset.sec = 'pass'; cellArt($('m-b')); const card = $('modal').firstElementChild, row = $('m-b').querySelector('.here'); card.scrollTop = old >= 0 && !at ? old : l < 4 ? 0 : row.offsetTop - 190;
    if ($('p-buy')) $('p-buy').onclick = () => offer(); if ($('p-all')) $('p-all').onclick = claimAll;
  }
  function claimAll() { const got = []; for (let n = 1; n <= Meta.levelOf(S.pass.xp); n++) for (const k of ['f', 'p']) { const it = Meta.claimPass(S, n, k, Shop.owned); if (it) got.push(it); } save(); if (got.length) unveil(got, () => pass(true)); }
  function offer(msg) { // exactly what is sold, for how much, and that it is one payment
    const sea = Meta.season(Date.now()), best = ['spine', 'peacock', 'lava', 'aurora'], ready = Meta.levelOf(S.pass.xp);
    modal('Premium track', `<div class="show4">${best.map(id => `<div><canvas data-a="rope:${id}" data-big="1"></canvas><b>${A.ROPES.find(r => r.id === id).name}<small>${Meta.starter('rope', id) ? 'Yours at once' : `Pass level ${Meta.passLevel('rope', id)}`}</small></b></div>`).join('')}</div><ul class="inc"><li><b>The moment you buy:</b> Dragonback rope, both ponds and Ember Burst</li><li><b>20 ropes</b> you can't get any other way</li><li><b>2 ponds:</b> Volcanic Waters and Sunken Ruins</li><li><b>8 prints</b> and <b>4 catch effects</b></li><li><b>${ready} of 30 levels</b> already reached, ready to claim at once</li></ul><p>The two ponds have their own rule and one fish each, kept on a page apart so the album can be finished for free. Nothing here gives a stronger rope or a higher score. You earn each level by playing. Playing most days, the whole pass takes about three weeks. Playing now and then, about six. One payment, no subscription${sea.left !== null ? `, for the season that ends in ${sea.left} day${sea.left === 1 ? '' : 's'}` : ''}. Once it's yours it never runs out.</p><p class="err" role="alert" id="p-err">${msg || ''}</p>
      ${Shop.can ? Shop.price ? `<button class="btn sun" id="p-pay">Buy for ${Shop.price}</button>` : Shop.asking ? '<p class="soon">Asking the store\u2026</p>' : '<button class="btn" id="p-try">The store can\u2019t be reached<small>Tap to try again</small></button>' : '<p class="soon">Premium is sold in the iPhone and Android app.</p>'}${Shop.can ? `<p class="note">Your purchase stays with your ${Board.ios ? 'Apple' : 'Google'} account. The levels you reach stay in your phone\u2019s own backup.</p>` : ''}${Shop.can ? '<button class="lnk" id="p-res">Restore purchases</button>' : ''}`, () => pass());
    $('m-b').dataset.sec = 'offer'; cellArt($('m-b')); const say2 = t => { if ($('p-err')) $('p-err').textContent = t; };
    if ($('p-pay')) $('p-pay').onclick = async () => { const b = $('p-pay'); if (b.disabled) return; b.disabled = true; say2(''); Sfx.suspend(); const r = await Shop.buy(); Sfx.resume(); if (r === 'owned') return welcome(); b.disabled = false; say2(r === 'closed' ? 'Nothing was bought.' : r === 'waiting' ? 'Waiting for approval. Premium opens by itself once it\u2019s approved.' : 'That didn\u2019t go through. If you were charged, tap Restore purchases.'); };
    if ($('p-try')) $('p-try').onclick = async () => { $('p-try').disabled = true; await Shop.start(); if ($('p-try')) offer(Shop.price ? '' : 'Still no answer. Check your connection.'); }; if ($('p-res')) $('p-res').onclick = () => restore(say2);
  }
  async function restore(say2) { say2('Asking the store\u2026'); const r = await Shop.restore(); if (r === 'owned') welcome(); else say2(r === 'closed' ? 'Nothing was restored.' : r === 'none' ? 'No Premium pass was found on this account.' : 'The store can\u2019t be reached. Try again later.'); }
  function welcome() { if ($('modal').hidden || !['offer', 'set'].includes($('m-b').dataset.sec)) return; Sfx.play('win'); buzz(40); const mine = Meta.PREMIUM.slice(0, Meta.levelOf(S.pass.xp)).filter(o => o.t === 'rope'), top = 'spine'; modal('Premium is yours', `<div class="unv" style="--r:#ffb31a"><canvas data-a="rope:${top}" data-big="1"></canvas></div><p>Thank you! Dragonback, Volcanic Waters, Sunken Ruins and Ember Burst are open now. The levels you have already reached are ready to claim.</p><button class="btn big" id="w-go">Open the pass</button>`, () => pass(true)); $('m-b').dataset.sec = 'won'; cellArt($('m-b')); $('w-go').onclick = () => closeModal(); }
  const worth = o => o.t === 'coins' ? 0 : rarOf(o) + (o.t === 'print' ? 1 : 1.5);
  function unveil(list, then) { // each prize gets its moment, and rarer ones a bigger one
    const o = list[0], many = list.length, best = list.slice().sort((a, b) => worth(b) - worth(a))[0], it = many > 1 ? best : o, r = it.t === 'coins' ? 1 : rarOf(it), sum = list.reduce((n, q) => n + (q.t === 'coins' ? q.n : 0), 0), use = many === 1 && it.t !== 'coins'; Sfx.play(r > 2 || it.t !== 'coins' ? 'win' : 'pay', 5); buzz(20 + r * 8);
    modal(many > 1 ? `${many} rewards` : it.t === 'coins' ? 'Coins!' : it.t === 'rope' ? `${TIERS[r].name} rope` : it.t === 'pond' ? 'New pond' : it.t === 'fx' ? 'New effect' : 'New print', `<div class="unv r${r}" style="--r:${A.RARITY[r]}">${artOf(it, true)}</div><p class="un">${many > 1 ? list.filter(q => q.t !== 'coins').map(nameOf).concat(sum ? `${fmt(sum)} coins` : []).join(', ') : nameOf(it)}</p>${use ? '<button class="btn big" id="u-use">Use it now</button>' : ''}<button class="btn" id="u-ok">${use ? 'Later' : 'Lovely'}</button>`, then); $('m-b').dataset.sec = 'won'; cellArt($('m-b'));
    if (use) $('u-use').onclick = () => { S[it.t] = it.id; save(); dress(); closeModal(); }; $('u-ok').onclick = () => closeModal();
  }
  function peek(it, n, k, then) { const sell = k === 'p' && !Shop.owned; modal(it.t === 'rope' ? `${TIERS[rarOf(it)].name} rope` : k === 'p' ? 'Premium reward' : 'Free reward', `<div class="unv" style="--r:${A.RARITY[rarOf(it)]}">${artOf(it, true)}</div><p class="un">${nameOf(it)}</p><p class="mid">${n < 1 ? 'Yours the moment you buy.' : n <= Meta.levelOf(S.pass.xp) ? 'You have reached this level.' : `Reach pass level ${n}.`}${it.t === 'pond' ? ` ${POND_BY[it.id].tip}.` : ''}${k === 'p' && !Shop.owned ? ' Part of the Premium track.' : ''}</p>${sell ? '<button class="btn sun" id="k-see">See the Premium track</button>' : ''}`, then || (() => pass())); if (sell) $('k-see').onclick = () => { onX = null; offer(); }; $('m-b').dataset.sec = 'won'; cellArt($('m-b')); }
  function claimed(e) { // every claim button on the rewards and pass screens
    const b = e.target.closest('[data-sec],[data-claim],[data-pass],[data-trial]'); if (!b || b.id === 'm-b') return false;
    if (b.dataset.trial) { const q = Meta.TRIALS.find(z => z.id === b.dataset.trial); Sfx.play('tap'); closeModal(true); start({ trial: q.id, pond: q.pond }); return true; }
    if (b.dataset.claim) { const k = b.dataset.claim, sec = k === 'award' ? 'long' : 'day', it = k === 'visit' ? Meta.claimVisit(S, Date.now()) : k === 'job' ? Meta.claimMission(S, +b.dataset.n) : Meta.claimAward(S, b.dataset.n, lvl()); if (it) { if (k === 'job') feat('goals'); save(); if (it.plus) return unveil([it, { t: 'rope', id: it.plus }], () => rewards(sec)), true; if (it.t !== 'coins') return unveil([it], () => rewards(sec)), true; Sfx.play('pay', 5); buzz(20); rewards(sec, `${nameOf(it)} claimed`); } return true; }
    if (b.dataset.pass) { Sfx.play('tap'); const k = b.dataset.pass, n = +b.dataset.n, it = Meta.claimPass(S, n, k, Shop.owned); if (it) { save(); unveil([it], () => pass()); } else { const q = (k === 'p' ? Meta.PREMIUM : Meta.FREE)[n - 1]; if (q.t !== 'coins') peek(q, n, k); } return true; }
    Sfx.play('tap'); rewards(b.dataset.sec); $('m-b').querySelector(`[data-sec=${b.dataset.sec}]`).focus({ preventScroll: true }); return true;
  }

  /* ---- the borders round a catch print, 360 by 500 ---- */
  function border(p, id) {
    const all = (c, f) => { p.fillStyle = c; p.beginPath(); f(); p.fill(); }, tile = (sx, sy, f) => { for (let y = 0, j = 0; y < 500 + sy; y += sy, j++) for (let x = 0, i = 0; x < 360 + sx; x += sx, i++) f(x, y, i, j); }, dot = (x, y, r) => { p.moveTo(x + r, y); p.arc(x, y, r, 0, 6.284); }, bg = c => all(c, () => p.rect(0, 0, 360, 500));
    if (id === 'dots') { bg('#8fe0dc'); all('#fff8e3', () => tile(18, 18, (x, y, i, j) => dot(x + j % 2 * 9, y, 4.6))); } else if (id === 'knots') { bg('#ffb31a'); p.strokeStyle = A.INK; p.lineWidth = 2.6; p.beginPath(); tile(24, 24, (x, y) => { for (let a = 0; a <= 6.3; a += .3) { const u = x + 12 + Math.sin(a) * 8, v = y + 12 + Math.sin(a * 2) * 5; p[a ? 'lineTo' : 'moveTo'](u, v); } }); p.stroke(); } else if (id === 'waves') { bg('#2f78c9'); for (let y = 0; y < 510; y += 14) { p.strokeStyle = y % 28 ? '#8fd0f5' : '#fff8e3'; p.lineWidth = 4; p.beginPath(); for (let x = -5; x < 370; x += 5) p.lineTo(x, y + Math.sin(x * .3) * 3.5); p.stroke(); } }
    else if (id === 'check') { bg('#fff8e3'); p.globalAlpha = .6; for (let x = 0; x < 360; x += 24) all('#ff5a4e', () => p.rect(x, 0, 12, 500)); for (let y = 0; y < 500; y += 24) all('#ff5a4e', () => p.rect(0, y, 360, 12)); p.globalAlpha = 1; } else if (id === 'scales') { bg('#c8401e'); for (let y = 510, j = 0; y > -12; y -= 9, j++) for (let x = j % 2 * 9; x < 370; x += 18) { all('#8f2a16', () => dot(x, y, 10)); all(j % 2 ? '#ffb04a' : '#ff7a2f', () => dot(x, y, 8.4)); } }
    else if (id === 'stars') { bg('#1b2470'); tile(22, 22, (x, y, i, j) => A.star(p, x + (j % 2) * 11, y + 4, (i * 7 + j * 5) % 3 * 2 + 3.4, (i + j) % 4 ? '#e8efff' : '#ffcf4a')); } else if (id === 'sweets') { bg('#fff8e3'); for (let i = -500; i < 400; i += 27) { all('#ff6f8f', () => { p.moveTo(i, 500); p.lineTo(i + 500, 0); p.lineTo(i + 510, 0); p.lineTo(i + 10, 500); }); all('#3fc0b8', () => { p.moveTo(i + 14, 500); p.lineTo(i + 514, 0); p.lineTo(i + 518, 0); p.lineTo(i + 18, 500); }); } }
    else if (id === 'tiles') { bg('#fff8e3'); tile(24, 24, (x, y, i, j) => { all((i + j) % 2 ? '#1f8f9c' : '#e2b04a', () => { p.moveTo(x + 12, y + 1); p.lineTo(x + 23, y + 12); p.lineTo(x + 12, y + 23); p.lineTo(x + 1, y + 12); }); all('#fff8e3', () => dot(x + 12, y + 12, 3.4)); }); } else if (id === 'petals') { bg('#ffd3e2'); tile(30, 26, (x, y, i, j) => { const X = x + j % 2 * 15; all('#ff7fae', () => { for (let k = 0; k < 5; k++) dot(X + Math.cos(k * 1.257) * 5, y + Math.sin(k * 1.257) * 5, 4); }); all('#ffe08a', () => dot(X, y, 3)); }); }
    else if (id === 'gold') { bg('#e8921c'); for (let i = 0; i < 90; i++) { const a = Math.sin(i * 12.9) * 43758 % 1, b = Math.sin(i * 78.2) * 24634 % 1, x = Math.abs(a) * 360, y = Math.abs(b) * 500; all(i % 3 ? '#ffc73a' : '#fff0a8', () => { p.moveTo(x, y - 17); p.lineTo(x + 15, y + 3); p.lineTo(x - 3, y + 16); p.lineTo(x - 14, y); }); } p.strokeStyle = '#fff0a8'; p.lineWidth = 2; p.strokeRect(4, 4, 352, 492); } else bg(A.MILK);
    if (id !== 'plain') { p.translate(20, 28); p.scale(.889, .889); all(A.INK, () => p.rect(-4, -4, 368, 508)); all(A.MILK, () => p.rect(0, 0, 360, 500)); } // the print itself then sits inside its border
  }
  $('m-b').addEventListener('click', e => {
    if (claimed(e)) return;
    const b = e.target.closest('[data-dex],[data-dexf],[data-ropef],[data-aim],[data-seek],[data-rope],[data-pond],[data-print],[data-shelf],[data-set],[data-tab],[data-gear],[data-fx]'); if (!b) return; Sfx.play('tap');
    if (b.dataset.tab === 'back') return closeModal();
    if (b.dataset.dex) return fishPage(b.dataset.dex);
    if (b.dataset.dexf) { dexF = b.dataset.dexf; dexAt = $('modal').firstElementChild.scrollTop; album('fish', true); $('m-b').querySelector(`[data-dexf=${dexF}]`).focus({ preventScroll: true }); return; }
    if (b.dataset.ropef) { ropeF = b.dataset.ropef; buying = ''; shop(); $('m-b').querySelector(`[data-ropef=${ropeF}]`).focus({ preventScroll: true }); return; }
    if (b.dataset.seek) { S.pond = b.dataset.seek; save(); closeModal(true); return mode === 'home' ? play() : start(); }
    if (b.dataset.tab) { album(b.dataset.tab); $('m-b').querySelector(`[data-tab=${b.dataset.tab}]`).focus({ preventScroll: true }); return; }
    if (b.dataset.shelf) { buying = ''; return shop('', b.dataset.shelf); }
    if (b.dataset.gear) { if (!hasGear(b.dataset.gear)) return shop('Play more runs to open it'); S.gear = b.dataset.gear; save(); return shop(); }
    if (b.dataset.fx) { const q = b.dataset.fx; if (!hasFx(q)) return q === 'bubbles' ? shop('Free at pass level 5') : peek({ t: 'fx', id: q }, Meta.passLevel('fx', q), 'p', () => shop('', 'fx')); S.fx = q; save(); return shop(); }
    if (b.dataset.print) { const q = b.dataset.print; if (!hasPrint(q)) return Meta.passLevel('print', q) ? peek({ t: 'print', id: q }, Meta.passLevel('print', q), 'p', () => shop('', 'prints')) : shop('Free in the season pass'); S.print = q; save(); return shop(); }
    if (b.dataset.rope || b.dataset.aim) {
      const r = A.ROPES.find(x => x.id === (b.dataset.rope || b.dataset.aim));
      if (!has(r) && r.price === undefined) { buying = ''; return r.pass ? peek({ t: 'rope', id: r.id }, Meta.passLevel('rope', r.id), 'p', () => shop('', 'ropes')) : shop(r.how); }
      const fresh1 = !has(r); if (!has(r)) { if (S.coins >= r.price && buying !== r.id) { buying = r.id; buyAt = performance.now(); return shop(); } if (S.coins >= r.price && performance.now() - buyAt < 400) return; buying = ''; if (S.coins < r.price) { S.want = r.id; save(); } if (S.coins < r.price) return shop(`${fmt(r.price - S.coins)} more needed`); S.coins -= r.price; S.ropes.push(r.id); Sfx.play('win'); }
      buying = ''; S.rope = r.id; save(); dress(); if (fresh1 && r.r > 2) return unveil([{ t: 'rope', id: r.id }], () => shop('', 'ropes')); shop();
    } else if (b.dataset.pond) {
      buying = ''; const p = A.PONDS.find(x => x.id === b.dataset.pond); if (!hasPond(p)) return p.pass ? peek({ t: 'pond', id: p.id }, Meta.passLevel('pond', p.id), 'p', () => ponds()) : undefined;
      S.pond = p.id; save(); closeModal();
    } else { const s = b.dataset.set; S.set[s] = !S.set[s]; save(); b.setAttribute('aria-checked', S.set[s]); Sfx.set(s, S.set[s]); feel(); if (s === 'haptics') buzz(30); }
  });
  const switches = () => [['sound', 'Sound effects'], ['music', 'Music'], ['haptics', 'Vibration'], ['lift', 'Draw above my thumb'], ['big', 'Larger text'], ['calm', 'Calmer pond'], ['hints', 'Helpful hints']].filter(x => x[0] !== 'haptics' || Native.canBuzz).map(([s, n]) => `<button class="sw" role="switch" aria-checked="${S.set[s]}" data-set="${s}">${n}<i></i></button>`).join('');
  const still = calm; function feel() { calm = still || S.set.calm; $('app').classList.toggle('calm', calm); $('app').classList.toggle('bigt', S.set.big); }
  function settings() {
    modal('Settings', switches() + '<button class="btn sun" id="s-how">Replay the lesson</button>' + (Shop.can ? '<button class="btn" id="s-res">Restore purchases</button><p class="err" role="alert" id="s-err"></p>' : '') + '<button class="lnk" id="s-priv">Privacy</button><button class="lnk" id="s-lic">Licences</button><button class="lnk" id="s-reset">Erase my progress</button><p class="note">Lassofish 1.0</p>');
    $('m-b').dataset.sec = 'set'; if ($('s-res')) $('s-res').onclick = () => restore(t => { if ($('s-err')) $('s-err').textContent = t; });
    $('s-how').onclick = () => { drill = true; due = null; closeModal(true); start(); };
    $('s-lic').onclick = () => { modal('Licences', '<pre class="lic"></pre>', settings); $('m-b').querySelector('pre').textContent = window.Licences || ''; };
    $('s-priv').onclick = () => { modal('Privacy', `<p>We collect no personal data. Lassofish has no accounts, no adverts and no tracking.</p><p>Your scores and settings are saved on your device, and in your phone\u2019s own backup if you use one. Erase them in Settings, or by deleting the app.${Native.keep ? " Your iCloud keeps a private copy, so a new iPhone can carry on. We can\u2019t see it." : ""}</p><p>Friend codes hold a pond number and a score, nothing about you. You choose when to share one.</p><p>If you buy the Premium track, ${Board.ios ? 'Apple' : Native.isApp ? 'Google' : 'your app store'} takes the payment. The game only learns whether you own it.</p><p>The world leaderboard is run by ${Native.isApp ? Board.name : 'your phone\u2019s own game service'}, and you join only if you ask to. Your player name and Endless scores are then public there. To remove them, use its settings.${Native.isApp && !Board.ios ? ' While you are signed in, Google also gathers its own usage and fault reports.' : ''}</p>` + (Owner.name ? `<p>Made by ${Owner.name.replace(/&/g, '&amp;')}. Contact: ${Owner.email}</p>` : '') + (Owner.policy ? '<button class="btn" id="v-pol">Read the full policy</button>' : ''), settings); if (Owner.policy) $('v-pol').onclick = () => window.open(Owner.policy, '_blank'); };
    $('s-reset').onclick = e => { if (e.target.dataset.sure) { if (performance.now() - e.target.dataset.sure < 900) return; /* a double tap is not an answer */ S = Object.assign(fresh(), { n: S.n, wiped: Math.max(S.wiped + 1, Math.floor(Date.now() / 1000)) }); save(); if (Native.keep) Native.keep.set(JSON.stringify(S)); try { localStorage.setItem(KEY + '.bak', JSON.stringify(S)); } catch (x) { /* blocked */ } for (const s in S.set) Sfx.set(s, S.set[s]); closeModal(); toast('Progress erased'); } else { e.target.dataset.sure = performance.now(); e.target.textContent = Shop.owned ? 'Tap again to erase everything. Premium stays yours, but its levels start again' : 'Tap again to erase everything'; } };
  }
  function friend() {
    modal('Play a friend', '<p>Enter a friend code to fish the very same pond and beat their score.</p><input type="text" id="f-in" maxlength="18" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Friend code" placeholder="Code"><div class="err" id="f-e" role="alert"></div><button class="btn big" id="f-go">Fish it</button><p class="note">To make a code, finish a run and tap Challenge.</p>');
    const go = () => { const c = Code.read($('f-in').value); if (!c) { $('f-e').textContent = "That code doesn't look right. Check it and try again"; return; } closeModal(true); start({ seed: c.seed, target: c.score, pond: c.pond, ease: c.ease }); };
    $('f-go').onclick = go; $('f-in').onkeydown = e => { if (e.key === 'Enter') go(); };
  }
  function pause() {
    if (mode !== 'play' || (paused && count <= 0)) return; paused = true; count = shake = 0; dtv = 0; if (finger !== null) { finger = null; if (sim.state === 'draw') { sim.up(); sim.events.length = 0; } } draw(0); stash(); $('toast').hidden = true; // pond messages wait behind the pause sheet
    modal('Paused', `<button class="btn big" id="p-go">Resume</button>${run.lesson ? '' : `<p class="soon"><b>${pond().name}.</b> ${POND_BY[sim.P.id].tip}.${run.trial ? ` <b>Trial:</b> ${run.trial.text}.` : !run.daily && !run.deep && !run.target && !run.dared ? ` <b>Dare:</b> ${dare().text}.` : ''}${run.daily ? ` <b>Today:</b> ${TWISTS[twistOf(run.daily)].note}.` : ''}</p>`}${switches()}<button class="lnk" id="p-end">End this run</button>${run.daily && S.daily.date === run.daily ? `<p class="note">This is today\u2019s one try, so ending it keeps the score you have.</p>` : ''}`, () => { $('toast').hidden = false; count = 1.5; last = performance.now(); });
    $('p-go').onclick = () => closeModal(); let sure = 0; $('p-end').onclick = () => { if (run.daily && S.daily.date === run.daily && !sure) { sure = 1; $('p-end').textContent = 'Tap again to end your one try'; return; } closeModal(true); $('toast').hidden = false; paused = false; if (sim.state === 'held') { sim.loop.safe = true; sim.up(); } if (run.lesson) { run.done = true; drill = false; due = null; hint(''); mode = ''; home(); return; } const ev = sim.events; sim.events = []; ev.forEach(onEvent); reveal = null; freeze = 0; sim.over = true; run.why = 'quit'; results(); };
  }
  function resumeNow() { paused = false; count = acc = 0; last = performance.now(); if (sim.state === 'held' && finger === null) { sim.loop.safe = true; sim.up(); } else if (finger !== null && sim.state === 'idle' && tip) sim.down(...tip); } // no finger on the glass, so a held loop banks

  const tap = (id, f) => $(id).addEventListener('click', () => { Sfx.init(); Sfx.play('tap'); f(); });
  tap('b-play', play); tap('b-deep', () => { if (!wait('b-deep')) deep(); }); tap('b-world', ranking); tap('b-daily', () => { if (wait('b-daily')) return; if (!dailyDone()) dailyCard(); else share(S.daily.share || `Lassofish daily pond: ${fmt(S.daily.score)} points`); });
  tap('b-again', () => { if (run && run.lesson && due) { const o = due; due = null; return start(o); } start(run && run.deep ? { deep: true } : run && run.trial && trialNow() < run.trial.at[2] ? { trial: run.trial.id, pond: run.trial.pond } : run && run.target && !run.beat ? { seed: run.seed, target: run.target, pond: run.pond, ease: run.ease } : {}); }); tap('b-pond', () => ponds()); tap('b-skip', () => { if (run && run.lesson) taught(true); }); tap('b-home', () => { due = null; mode = ''; home(); });
  tap('b-pause', pause); tap('b-album', () => album()); tap('b-level', records); tap('b-goals', () => rewards()); tap('b-pass', () => pass(true)); tap('b-shop', () => shop()); tap('b-coins', () => shop()); tap('b-code', friend); tap('b-set', settings); tap('b-share', () => share(shareText(), blob));
  $('o-new').addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) { Sfx.play('tap'); ({ ponds: () => ponds(run.pond), gear: () => shop('', 'gear'), home: () => { mode = ''; home(); }, album: () => album(), shop: () => shop(), records, goals: () => rewards(), trials: () => rewards('trials'), weekly: () => rewards(), board: ranking, awards: () => rewards('long'), pass: () => pass(true) })[b.dataset.go](); } });
  tap('b-more', () => { const on = $('over').classList.toggle('more'); $('b-more').textContent = on ? 'Back to the catch' : $('b-more').dataset.t; $('b-more').setAttribute('aria-expanded', on); });
  tap('b-double', () => { if (!run.coins) return; const me = run; reward('double', () => { if (!me.coins) return; S.coins += me.coins; me.coins = 0; save(); $('b-double').disabled = true; $('b-double').innerHTML = 'Doubled'; Sfx.play('win'); }, () => toast('No reward this time')); });
  tap('m-x', () => closeModal());
  addEventListener('keydown', e => { if (e.key === 'Escape') $('modal').hidden ? pause() : closeModal(); });
  Native.life(() => { pause(); stash(); Sfx.suspend(); save(); }, () => { last = performance.now(); Sfx.resume(); if (mode === 'home' && $('modal').hidden) home(); }, () => { if (!$('modal').hidden) { closeModal(); return true; } if (mode === 'play') { pause(); return true; } if (mode === 'over') { mode = ''; home(); return true; } return mode === 'ending'; });
  setInterval(() => { if (mode === 'home' && $('modal').hidden) home(); }, 60000); // roll the daily over at midnight UTC

  for (const s in S.set) Sfx.set(s, S.set[s]);
  Board.onsent(b => { if (S.deep.s <= b.s && S.deep.t <= b.t) { S.deep.due = false; save(); } }); Board.start(S.deep).then(() => { $('b-world').hidden = !hasBoard() || S.runs < 3; if ($('w-list')) standings(false); });
  Shop.onchange(() => { if (!rope()) return; dress(); const k = $('modal').hidden ? '' : $('m-b').dataset.sec; if (k === 'pass') pass(); else if (k === 'offer' && !Shop.busy) Shop.owned ? welcome() : offer(); else if (mode === 'home' && !k) home(); }); Shop.start();
  feel(); const n0 = S.n; try { settle(); } catch (e) { S.pending = { on: false }; } home(); if (document.fonts) for (const q of ['20px Chango', '700 16px Outfit']) document.fonts.load(q).catch(() => {});
  Native.restore(KEY).then(async v => {
    const q0 = v && parse(v); if (q0 && (q0.n > n0 || bare && !S.runs)) { if (mode === 'home') { S = load(v); settle(); if ($('modal').hidden) home(); } else other = v; } told = true; if (Native.isApp) save(); if (!Native.keep) return;
    const hear = q => { other = q; if (mode === 'home' && $('modal').hidden) home(); }; Native.keep.on(hear); const q = await Native.keep.get(); synced = true; if (q) hear(q); else save();
  });
  requestAnimationFrame(frame);
  window.__cinch = { get sim() { return sim; }, get mode() { return mode; }, get S() { return S; }, get run() { return run; }, get reveal() { return reveal; }, view: () => ({ k, ox, oy }), marks }; // read-only handle for tests
})();
