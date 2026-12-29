/* CINCH simulation: pure, deterministic, no DOM. Fixed 60 Hz step in a 390x640 world.
   Same seed + same inputs = same run, on every device. */
(function (root) {
  'use strict';
  const W = 390, H = 640, DT = 1 / 60;
  const base = {
    time: 75, ropes: 3, maxLen: 900, lure: 1.25, minArea: 1800, snapDist: 13,
    fish: 18, frenzyFish: 26, frenzyAt: 10, comboTime: 6, comboMax: 5,
    bonusAt: 6, bonusSec: 3, bonusCap: 24,
    pikeAt: [10, 27, 45, 62], pikeStagger: 1.1, closeCall: 46, nerveUp: 1.5, nerveMax: 3, daze: 2.6, goldEvery: 13, goldMax: 1, lessonCap: 4
  };

  // every pike has a temper: how long it telegraphs, how it accelerates, how fast it cruises
  const TEMPER = [
    { id: 'hunter', aim: 1.12, from: 78, acc: 70, cap: 290, roam: 42 },
    { id: 'darter', aim: 1.6, from: 55, acc: 105, cap: 290, roam: 52 },
    { id: 'lurker', aim: .75, from: 60, acc: 42, cap: 190, roam: 24 },
    { id: 'circler', aim: 1.7, from: 70, acc: 75, cap: 280, roam: 46 }, // swims round the loop while it makes up its mind
    { id: 'feinter', aim: 1.0, from: 80, acc: 80, cap: 290, roam: 44 }, // the first rush is a bluff
    { id: 'grim', aim: 1.5, from: 40, acc: 58, cap: 250, roam: 30, big: 6 } // the old one: worth six when it is looped
  ].reduce((o, k) => { o[k.id] = k; return o; }, {});
  /* One rule for each daily, dealt so that thirteen days pass before one comes round again. by: what the medal counts.
     score unless it says otherwise. unit is how the target is read out */
  const TWISTS = {
    gold: { name: 'Gold rush', note: 'Golden koi everywhere', goldEvery: 4, goldMax: 3 },
    hungry: { name: 'Hungry pike', note: 'Pike come early, and nerve builds to x4', pikeAt: [3, 14, 28, 44], nerveMax: 4 },
    long: { name: 'Long rope', note: 'Bigger loops call fish from further', maxLen: 1300, lure: 2, pikeAt: [14, 38, 58] },
    shoal: { name: 'Big shoal', note: 'The pond is packed', fish: 27, frenzyFish: 34 },
    casts: { name: 'Six casts', note: 'Only six loops. Make each one count', casts: 6 },
    single: { name: 'One rope', note: 'One rope. One bite and it is over', ropes: 1 },
    colours: { name: 'True colours', note: 'Only one-colour loops of 3 or more pay', pure: true },
    heavy: { name: 'Heavyweight', note: 'Only your biggest loop counts', by: 'best', unit: 'fish in one loop', time: 60 },
    breath: { name: 'Held breath', note: '30 seconds, but the clock stops while you hold', time: 30, breath: 5, pikeAt: [4, 14, 24], frenzyAt: 0 },
    wanted: { name: 'Wanted', note: 'Catch only the fish on the poster', by: 'wanted', unit: 'wanted fish' },
    order: { name: 'Exact order', note: 'Bank loops of exactly the size asked for', by: 'orders', unit: 'orders filled', orders: [4, 6, 5, 8, 7, 10] },
    rodeo: { name: 'Pike rodeo', note: 'Let go late to daze a pike, then loop it', by: 'pike', unit: 'pike looped', pikeAt: [0, 5, 20], daze: 3.8 },
    ladder: { name: 'Ladder', note: 'Every loop must beat the last one', by: 'rung', unit: 'rungs climbed' }
  };

  /* Working ropes. Each gives one thing and takes another, and each is only a set of numbers. Any look can be worn over any of them.
     Dailies, friend codes and the world board all use the standard rope */
  const GEAR = {
    std: { name: 'Standard', gain: 'Good at everything', cost: 'The rope used in every contest' },
    long: { name: 'Long Line', gain: 'Draw loops 25% longer', cost: 'Fish hear it from a little less far', len: 1.25, reach: .92 },
    magnet: { name: 'Magnet', gain: 'Calls fish from 15% further', cost: 'Pike warnings are 30% shorter', reach: 1.15, aim: .7 },
    iron: { name: 'Ironcord', gain: 'Pike charge 15% slower', cost: 'Loops pay 15% less', pike: .85, pay: .85 }
  };

  /* Six tiers. Odds are for each fish that swims in. fam is the colour family used for one-colour loops:
     0 red, 1 yellow, 2 white and blue, 3 pink. Tiers 4 and 5 match any colour. cm is a usual length for the album */
  const TIERS = [{ name: 'Common', odds: 0 }, { name: 'Uncommon', odds: .13 }, { name: 'Rare', odds: .013 }, { name: 'Epic', odds: .008 }, { name: 'Legendary', odds: .0007 }, { name: 'Mythic', odds: .00015 }], OWN = .015;
  const SPECIES = [
    ['goldfish', 'Goldfish', 0, 0, 12, 1, 18], ['shiner', 'Red Shiner', 0, 0, 10, .88, 11], ['lemon', 'Lemon Tetra', 0, 1, 10, .84, 5], ['sunfish', 'Sunfish', 0, 1, 16, 1, 20],
    ['minnow', 'Minnow', 0, 2, 10, .8, 8], ['bluegill', 'Bluegill', 0, 2, 18, 1, 22], ['barb', 'Rosy Barb', 0, 3, 12, .92, 9], ['gourami', 'Kissing Gourami', 0, 3, 20, 1.04, 24],
    ['carp', 'Carp', 1, 0, 35, 1.2, 60], ['perch', 'Perch', 1, 1, 25, 1.04, 32], ['catfish', 'Catfish', 1, 2, 40, 1.22, 85], ['betta', 'Betta', 1, 3, 30, 1, 7],
    ['piranha', 'Piranha', 2, 0, 80, 1.1, 26], ['angel', 'Angelfish', 2, 1, 60, 1.06, 15], ['koi', 'Koi', 2, 2, 100, 1.2, 65], ['trout', 'Rainbow Trout', 2, 3, 70, 1.16, 55],
    ['lion', 'Lionfish', 3, 0, 160, 1.16, 34], ['eel', 'Electric Eel', 3, 1, 175, 1.2, 180], ['sword', 'Swordfish', 3, 2, 200, 1.3, 300], ['mandarin', 'Mandarinfish', 3, 3, 150, 1.1, 6], ['goldkoi', 'Golden Koi', 2, 4, 125, 1.3, 70],
    ['arowana', 'Golden Arowana', 4, 0, 400, 1.42, 90], ['oarfish', 'Oarfish', 4, 2, 300, 1.4, 700], ['dragon', 'Dragonfish', 4, 3, 500, 1.45, 40],
    ['celestial', 'Celestial Koi', 5, 2, 750, 1.55, 88], ['leviathan', 'Phantom Leviathan', 5, 3, 1000, 1.85, 1900],
    // ten that live in one pond only
    ['guppy', 'Ribbon Guppy', 2, 1, 30, .92, 4], ['goby', 'Blush Goby', 2, 3, 90, 1.02, 9], ['discus', 'Sunset Discus', 2, 0, 70, 1.08, 17], ['leaffish', 'Leaffish', 2, 1, 110, 1.06, 10], ['moonfish', 'Moonfish', 2, 2, 40, 1.05, 45],
    ['icechar', 'Ice Char', 2, 2, 200, 1.1, 48], ['namazu', 'Namazu', 3, 0, 150, 1.6, 150], ['angler', 'Anglerfish', 2, 3, 120, 1.12, 30], ['firemouth', 'Firemouth', 2, 0, 80, 1.08, 16], ['coelacanth', 'Coelacanth', 3, 2, 200, 1.35, 170]
  ].map(([id, name, tier, fam, val, s, cm], i) => ({ i, id, name, tier, fam, val, s, cm, wild: tier > 3 })), BY = SPECIES.reduce((o, q) => { o[q.id] = q; return o; }, {});

  /* Ten ponds. The order never changes, because friend codes hold the place in it. cast: who lives here, own: the one found nowhere else,
     pike: which kinds come, in order. rule and tip are what the player reads */
  const POND = [
    ['lagoon', 'Shallows', 'Pike slow down over the sandbank', ['goldfish', 'sunfish', 'minnow', 'barb', 'carp', 'koi', 'mandarin', 'arowana'], 'guppy', ['hunter', 'lurker', 'hunter', 'darter']],
    ['blossom', 'Petal fall', 'Fish gather where the petals land', ['shiner', 'lemon', 'minnow', 'gourami', 'betta', 'angel', 'dragon'], 'goby', ['hunter', 'darter', 'lurker', 'hunter']],
    ['sunset', 'Last light', 'Let go inside the sunbeam for x1.5', ['goldfish', 'lemon', 'bluegill', 'gourami', 'perch', 'trout', 'lion', 'arowana'], 'discus', ['hunter', 'darter', 'hunter', 'lurker']],
    ['forest', 'Hideaway', 'Hold a loop near the log to flush fish out', ['shiner', 'sunfish', 'bluegill', 'barb', 'perch', 'catfish', 'piranha', 'dragon'], 'leaffish', ['lurker', 'hunter', 'lurker', 'darter']],
    ['moonlit', 'Lanterns', 'Loop a lantern to call fish from far, but pike wake sooner', ['goldfish', 'sunfish', 'bluegill', 'gourami', 'catfish', 'koi', 'eel', 'oarfish', 'celestial'], 'moonfish', ['circler', 'hunter', 'lurker', 'circler']],
    ['frozen', 'Ice floes', 'A pike that hits the ice is dazed', ['shiner', 'lemon', 'minnow', 'barb', 'carp', 'trout', 'sword', 'oarfish'], 'icechar', ['hunter', 'lurker', 'lurker', 'hunter']],
    ['print', 'Whirlpool', 'The current carries the fish round, then turns', ['shiner', 'sunfish', 'minnow', 'gourami', 'betta', 'piranha', 'dragon'], 'namazu', ['feinter', 'hunter', 'circler', 'darter']],
    ['deep', 'Darkness', 'Fish show clearly only when the jellyfish glow', ['goldfish', 'lemon', 'bluegill', 'barb', 'catfish', 'angel', 'sword', 'oarfish', 'leviathan'], 'angler', ['feinter', 'lurker', 'circler', 'grim']],
    ['volcano', 'Vents', 'A vent snaps any rope it touches, and fills any loop round it', ['shiner', 'lemon', 'bluegill', 'barb', 'perch', 'piranha', 'lion', 'dragon'], 'firemouth', ['hunter', 'feinter', 'darter', 'circler']],
    ['ruins', 'Mosaic', 'Catch 3 of the colour shown, three times, to open the gate', ['goldfish', 'sunfish', 'minnow', 'gourami', 'carp', 'angel', 'mandarin', 'arowana'], 'coelacanth', ['hunter', 'circler', 'feinter', 'grim']]
  ].map(([id, rule, tip, cast, own, pike], i) => ({ i, id, rule, tip, own, pike, cast: cast.map(q => BY[q]), all: [...cast.map(q => BY[q]), BY[own]] })), POND_BY = POND.reduce((o, q) => { o[q.id] = q; return o; }, {});
  const homesOf = id => POND.filter(p => p.all.some(q => q.id === id)).map(p => p.id);

  function rng32(a) {
    a >>>= 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const angDiff = (a, b) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };

  function area(p) {
    let s = 0;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) s += p[j].x * p[i].y - p[i].x * p[j].y;
    return Math.abs(s / 2);
  }
  function centroid(p) {
    let s = 0, x = 0, y = 0;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const k = p[j].x * p[i].y - p[i].x * p[j].y;
      s += k; x += (p[j].x + p[i].x) * k; y += (p[j].y + p[i].y) * k;
    }
    return Math.abs(s) < 1e-6 ? { x: p[0].x, y: p[0].y } : { x: x / (3 * s), y: y / (3 * s) };
  }
  function inside(p, x, y) {
    let c = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++)
      if ((p[i].y > y) !== (p[j].y > y) && x < (p[j].x - p[i].x) * (y - p[i].y) / (p[j].y - p[i].y) + p[i].x) c = !c;
    return c;
  }
  function segHit(a, b, c, d) {
    const rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y, q = rx * sy - ry * sx;
    if (Math.abs(q) < 1e-9) return null;
    const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / q, u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / q;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? { x: a.x + rx * t, y: a.y + ry * t } : null;
  }
  function nearSeg(a, b, x, y) {
    const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy;
    const t = l ? clamp(((x - a.x) * dx + (y - a.y) * dy) / l, 0, 1) : 0;
    const px = a.x + dx * t, py = a.y + dy * t;
    return { x: px, y: py, d: Math.hypot(x - px, y - py) };
  }
  function nearPath(p, x, y, closed) {
    let best = { d: 1e9, x: 0, y: 0 };
    for (let i = closed ? 0 : 1; i < p.length; i++) {
      const n = nearSeg(p[(i || p.length) - 1], p[i], x, y);
      if (n.d < best.d) best = n;
    }
    return best;
  }

  /* sixteen fish change how a loop should be played. Times are seconds inside a held loop */
  const TRAITS = { piranha: 'eats', trout: 'leaps', lion: 'guards', eel: 'shocks', sword: 'darts', mandarin: 'calls', guppy: 'lines', goby: 'waits', discus: 'blends', leaffish: 'hides', moonfish: 'waxes', icechar: 'thaws', namazu: 'heavy', angler: 'gathers', firemouth: 'fights', coelacanth: 'ancient' }, EAT = 2.2, LEAP = 2.8, FUSE = 4.5, THAW = 2;
  /* Endless: no clock. The line frays and only banked fish mend it, faster and faster, while more and quicker pike arrive.
     Three ropes. One comes back every 90 seconds you last. It always ends: the fray has no upper limit. */
  const DEEP = { pikeAt: [12, 50, 110, 180, 260, 340], line: 30, sew: .45, mend: 1.7, wave: 30, gift: 90, rush: 60 };
  /* Endless is one voyage: the water changes every two waves, in the same order for everyone, so no pond has to be owned to see it */
  const VOYAGE = ['lagoon', 'forest', 'volcano', 'ruins', 'frozen', 'blossom', 'sunset', 'moonlit', 'print', 'deep'], LEG = 45;
  const ROOM = { gap: 28, snug: 28, push: 90, held: 30, fear: 52, flee: 260, calm: 60, max: 120 }; // tuned with test/hands.js: fish overlap a third as often, and scores hardly move
  class Sim {
    /* seed, pond, gear, twist, endless, tutorial, ease (a gentler run for a new player), plain (no pond rule: the menu) */
    constructor(o) {
      o = o || {};
      this.seed = o.seed >>> 0; this.tutorial = !!o.tutorial; this.endless = !!o.endless; this.ease = o.ease | 0; this.school = !!o.school;
      // species, colours and sizes have their own dice, so how you play never changes who arrives next
      this.r = rng32(this.seed); this.q = rng32(this.seed ^ 0x51F15); this.hue = rng32(this.seed ^ 0xC0105); this.len = rng32(this.seed ^ 0x1E46); this.twist = TWISTS[o.twist] ? o.twist : '';
      const T = this.T = Object.assign({}, base, TWISTS[this.twist] || {}, this.endless ? { pikeAt: DEEP.pikeAt, time: DEEP.line } : {}, this.ease ? { pikeAt: this.ease > 1 ? [18, 46] : [22], daze: 4.5 } : {});
      this.G = Object.assign({ len: 1, reach: 1, aim: 1, pike: 1, pay: 1 }, GEAR[o.gear] || {}); T.maxLen *= this.G.len; this.wave = 1;
      this.t = 0; this.left = T.time; this.bonus = 0;
      this.score = 0; this.combo = 1; this.comboT = 0; this.ropes = T.ropes;
      this.fish = []; this.pikes = []; this.rope = []; this.loop = null;
      this.state = 'idle'; this.over = false; this.frenzy = false;
      this.events = []; this.nextId = 1; this.spawnT = 0; this.goldT = T.goldEvery * (.85 + this.r() * .38); this.pikeN = 0;
      this.calm = 0; this.banks = []; this.stats = { fish: 0, best: 0, gold: 0, big: 0, pike: 0, close: 0, match: 0, snaps: 0, maxCombo: 1, nerve: 1, use: 0, wanted: 0, orders: 0, rung: 0 };
      this.anch = [0, 1, 2, 3].map(() => ({ a: this.r() * 6.28, b: this.r() * 6.28, u: 0.16 + this.r() * 0.14, v: 0.13 + this.r() * 0.13 }));
      this.casts = T.casts || 0; this.knits = 0; this.rung = 1; this.wantT = 1;
      this.enter(this.endless ? VOYAGE[0] : POND_BY[o.pond] ? o.pond : 'lagoon', o.plain || this.tutorial);
      if (T.by === 'wanted') this.want = this.P.cast.filter(q => q.tier === 1)[0].i;
      for (let i = 0; i < T.fish; i++) this.spawn(true);
    }
    /* what this pond has in its water. Its dice are its own, and everything in it is timed from the moment you arrive */
    enter(id, plain) {
      const P = this.P = POND_BY[id], d = this.d = rng32(this.seed ^ hash('pond' + id)), at = (x0, x1, y0, y1) => ({ x: x0 + d() * (x1 - x0), y: y0 + d() * (y1 - y0) }); this.t0 = this.t; const F = this.feat = { id: plain ? '' : id, list: [], n: 0 };
      if (plain) return; const far = (n, z, f) => { for (let g = 0; F.list.length < n && g < 400; g++) { const p = f(); if (F.list.every(o => Math.hypot(o.x - p.x, o.y - p.y) > z)) F.list.push(p); } };
      if (id === 'frozen') far(4, 130, () => Object.assign(at(60, 330, 110, 530), { r: 38, off: 0 }));
      else if (id === 'volcano') far(4, 140, () => Object.assign(at(80, 310, 120, 520), { r: 26 }));
      else if (id === 'moonlit') far(3, 150, () => Object.assign(at(80, 310, 130, 510), { a: d() * 6.28 }));
      else if (id === 'forest') F.list.push(Object.assign(at(95, 295, 190, 450), { a: d() * 1.2 - .6, wait: 0, hold: 0 }));
      else if (id === 'ruins') { const l = [0, 1, 2, 3]; while (F.list.length < 3) F.list.push({ k: l.splice(Math.floor(d() * l.length), 1)[0], ok: 0 }); }
      else if (id === 'blossom') { F.list.push(Object.assign(at(70, 320, 130, 510), { r: 60 })); F.n = 0; }
    }
    /* ponds on a timer: petals, sunbeam and vents. Everything that can hurt is seen at least a second and a half early */
    beam() { const q = (this.t - this.t0 - 6) % 18; return this.feat.id === 'sunset' && q >= 0 && q < 11 ? -50 + q / 11 * 490 : null; }
    petals() { const u = this.t - this.t0 - 5, q = u % 12; return this.feat.id === 'blossom' && u >= 0 && q < 10 ? { ...this.feat.list[0], on: q > 1.5, q } : null; }
    vent() { const u = this.t - this.t0 - 6, n = Math.floor(u / 8), q = u % 8; return this.feat.id === 'volcano' && u >= 0 && q < 3.6 ? { ...this.feat.list[(n * 3 + (n >> 2)) % this.feat.list.length], n, q, hot: q > 2.2 } : null; }
    glow() { const q = (this.t - this.t0) % 7; return q < 2.4 ? Math.min(1, q / .3, (2.4 - q) / .5) : 0; }
    swirl() { const u = this.t - this.t0, q = u % 15, s = Math.floor(u / 15) % 2 ? -1 : 1; return this.feat.id === 'print' ? s * Math.min(1, q / 1.5, (15 - q) / 1.5) : 0; }
    lantern(p) { return this.feat.id === 'moonlit' && this.feat.list.some(o => { const c = this.lamp(o); return inside(p, c.x, c.y); }); }
    lamp(o) { return { x: o.x + Math.cos(this.t * .25 + o.a) * 30, y: o.y + Math.sin(this.t * .32 + o.a) * 24 }; }
    emit(e, d) { this.events.push(Object.assign({ e }, d)); }
    anchor(k) {
      const a = this.anch[k];
      return { x: W / 2 + Math.cos(a.a + this.t * a.u) * 125, y: H / 2 + Math.sin(a.b + this.t * a.v) * 225 };
    }
    /* who comes next: the tier first, then somebody of that tier who lives here */
    pick(start) {
      let roll = this.q(), v = this.q(), t = 5; const own = BY[this.P.own], h = Math.floor(this.hue() * 4), common = this.P.cast.find(q => q.tier === 0 && q.fam === h);
      if (this.tutorial) return common;
      if (own.id !== 'coelacanth' && (roll -= own.id === 'guppy' ? .0035 : own.id === 'namazu' ? .008 : OWN) < 0) return start ? common : own;
      for (; t > 0; t--) { const l = this.P.cast.filter(q => q.tier === t); if (!l.length) continue; if ((roll -= TIERS[t].odds) < 0) { if (start && t > 2) break; if (t > 3 && this.fish.some(o => o.life != null)) break; return l[Math.floor(v * l.length)]; } } // the great ones always arrive, so you see them come, and one at a time
      return common;
    }
    spawn(start, gold, as) {
      const r = this.r, q = as || (gold ? BY.goldkoi : this.pick(start)), k = gold ? Math.floor(r() * 4) : q.fam, an = this.anchor(k); let x, y;
      if (start) { x = clamp(an.x + (r() - .5) * 170, 25, W - 25); y = clamp(an.y + (r() - .5) * 170, 25, H - 25); }
      else if (r() < .7) { x = r() < .5 ? -24 : W + 24; y = 60 + r() * (H - 120); }
      else { x = 40 + r() * (W - 80); y = r() < .5 ? -24 : H + 24; }
      const L = this.len, big = .75 + (L() + L() + L()) * .2, pearl = L() < 1 / 300 && !this.tutorial, f = {
        id: this.nextId++, k: gold ? 4 : k, home: k, gold: !!gold, x, y, a: Math.atan2(H / 2 - y, W / 2 - x), big, pearl,
        v: 0, sp: (gold ? 66 : 36) + r() * 16, w: r() * 6.28, ws: .5 + r() * .9, on: false
      };
      f.z = .86 + (big - .75) * .5; this.become(f, q); if (gold) f.s = 1; this.fish.push(f);
      if (q.id === 'guppy' && !start && !as) for (let i = 1; i < 5; i++) { this.spawn(false, false, q); const o = this.fish[this.fish.length - 1]; o.x = f.x - Math.cos(f.a) * 22 * i; o.y = f.y - Math.sin(f.a) * 22 * i; o.a = f.a; }
      return f;
    }
    become(f, S) {
      f.sid = S.i; f.val = S.val; f.wild = S.wild; f.trait = TRAITS[S.id]; f.s = f.z * S.s; delete f.life;
      if (f.trait === 'thaws' || f.trait === 'hides') { f.tx = 60 + this.r() * (W - 120); f.ty = 110 + this.r() * (H - 220); f.need = THAW; }
      if (S.tier > 3 || f.trait === 'ancient') { f.life = f.trait === 'ancient' ? 16 : 20; f.sp = 60; this.emit('rare', { sid: S.i }); }
    }
    cm(f) { return SPECIES[f.sid].cm * f.big; }
    spawnPike() {
      const r = this.r, left = r() < .5, list = this.P.pike;
      this.pikes.push({ x: left ? -50 : W + 50, y: 80 + r() * (H - 160), a: left ? 0 : Math.PI, w: r() * 6.28, st: 'roam', tm: 0, v: 40, tx: 0, ty: 0, daze: 0, gone: 0, kind: TEMPER[this.ease ? 'lurker' : list[(this.pikeN - 1) % list.length]] });
      if (this.state === 'held') { const k = this.pikes[this.pikes.length - 1]; k.st = 'aim'; k.tm = this.aimOf(k); } // late arrivals telegraph too
      this.emit('pike', { left });
    }
    aimOf(k) { return Math.max(.6, k.kind.aim * this.haste() * this.G.aim * (1 + this.wide() / 60) * (this.loop && (this.loop.lamp ? .75 : 1) * (this.has('heavy') ? .75 : 1) || 1)); }

    wide() { return this.loop ? Math.max(0, this.loop.r - 60) : 0; } // a big loop takes longer to draw and is easier to hit, so the pike are warier of it: a longer warning and a slower rush
    haste() { return this.endless ? Math.max(.55, 1 - this.t / 900) : 1; } // the warning before a charge gets shorter, but never goes away
    fray() { return .8 + this.t / 170; } // endless: seconds of line lost each second

    /* ---- input ---- */
    down(x, y) {
      if (this.over || this.state !== 'idle') return;
      this.state = 'draw'; this.rope = [{ x: clamp(x, 2, W - 2), y: clamp(y, 2, H - 2), t: this.t }];
    }
    move(x, y) {
      if (this.state !== 'draw') return;
      x = clamp(x, 2, W - 2); y = clamp(y, 2, H - 2);
      // resample fast swipes at even spacing so detection never depends on the device's touch rate
      for (let guard = 0; guard < 200 && this.state === 'draw'; guard++) {
        const l = this.rope[this.rope.length - 1], dx = x - l.x, dy = y - l.y, d = Math.hypot(dx, dy);
        if (d < 7) return;
        this.add({ x: l.x + dx / d * 7, y: l.y + dy / d * 7, t: this.t });
      }
    }
    add(p) {
      const R = this.rope, last = R[R.length - 1];
      R.push(p);
      if (R.length * 7 > this.T.maxLen) R.shift();
      for (let i = 0; i < R.length - 9; i++) {
        const hit = segHit(last, p, R[i], R[i + 1]) || (R.length - i > 26 && Math.hypot(R[i].x - p.x, R[i].y - p.y) < this.T.snapDist ? { x: R[i].x, y: R[i].y } : null);
        if (!hit) continue;
        const poly = [hit].concat(R.slice(i + 1, -1)).map(q => ({ x: q.x, y: q.y }));
        if (area(poly) < this.T.minArea) continue;
        this.lock(poly); return;
      }
    }
    lock(poly) {
      this.loop = { p: poly, c: centroid(poly), r: Math.sqrt(area(poly) / Math.PI), t: 0, n: 0, nerve: 1, lamp: this.lantern(poly) };
      this.state = 'held'; this.rope = [];
      for (const k of this.pikes) if (inside(poly, k.x, k.y) && !(k.gone > 0) && !(k.daze > 0)) { this.snap(k, 'inside'); return; }
      for (const f of this.fish) if (inside(poly, f.x, f.y)) this.seat(f);
      this.loop.pk = this.pikes.filter(k => k.daze > 0 && inside(poly, k.x, k.y)); // a dazed pike can be roped
      this.count(); this.loop.n0 = this.loop.n;
      this.pikes.forEach((k, i) => { if (k.daze > 0) return; /* it is in no state to aim */ k.st = 'aim'; k.bluff = 0; k.tm = this.aimOf(k) + i * this.T.pikeStagger * this.haste(); });
      for (const f of this.fish) if (f.trait === 'hides' && !f.on && nearPath(poly, f.x, f.y, true).d < 40) { f.tx = clamp(f.x + (f.x < W / 2 ? 90 : -90), 40, W - 40); f.dart = 1; } // a near miss scares it out
      if (this.loop.lamp) { this.stats.use++; this.emit('lamp'); }
      this.emit('lock', { n: this.loop.n });
    }
    seat(f) {
      f.on = true; f.in = 0; if (f.back && this.loop && this.loop.n0 != null) this.loop.n0 += this.weigh(f); f.back = false; /* a leaper coming home was never lured */ if (f.trait) this.emit('trait', { sid: f.sid });
      if (f.trait === 'lines') for (const o of this.fish) if (o.trait === 'lines') o.call = true; // the rest of the line follows
      if (f.trait === 'heavy') for (const k of this.pikes) if (k.st === 'aim') k.tm *= .75;
    }
    weigh(f) { return f.gold ? 3 : f.trait === 'heavy' ? 4 : f.trait === 'waxes' ? 1 + Math.min(3, Math.floor(f.in)) : f.trait === 'thaws' && f.in < f.need ? 0 : 1; } // what it adds to the loop
    ripe(f) { return !(f.trait === 'thaws' && f.in < f.need); }
    has(trait) { return this.fish.some(f => f.on && f.trait === trait); }
    fuse() { return this.fish.reduce((m, f) => f.on && f.trait === 'shocks' ? Math.min(m, FUSE - f.in) : m, 99); } // seconds until an eel breaks the rope
    traitStep(f, L) {
      const was = f.in; f.in += DT; if (f.trait === 'waxes' && Math.floor(f.in) !== Math.floor(was) && f.in < 4 || f.trait === 'thaws' && was < f.need && f.in >= f.need) { this.count(); this.emit('ripe', { sid: f.sid, x: f.x, y: f.y, n: this.weigh(f) }); }
      if (f.trait === 'eats' && Math.floor(f.in / EAT) > Math.floor(was / EAT)) {
        const prey = this.fish.filter(o => o.on && o !== f && !o.gold && !o.wild && !o.trait).sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y))[0];
        if (prey) { prey.on = false; prey.eaten = true; L.n0--;  this.count(); this.emit('eaten', { x: prey.x, y: prey.y }); }
      } else if (f.trait === 'leaps' && f.in >= LEAP) {
        const a = Math.atan2(f.y - L.c.y, f.x - L.c.x); let d = L.r; while (d < 700 && inside(L.p, L.c.x + Math.cos(a) * d, L.c.y + Math.sin(a) * d)) d += 8;
        const at = b => [clamp(L.c.x + Math.cos(b) * (d + 26), 12, W - 12), clamp(L.c.y + Math.sin(b) * (d + 26), 12, H - 12)]; let to = at(a); for (let i = 1; i < 12 && inside(L.p, ...to); i++) to = at(a + i * .55);
        if (inside(L.p, ...to)) { f.in = 0; return; } // nowhere to land: it stays
        L.n0--; this.emit('leap', { x: f.x, y: f.y, tx: to[0], ty: to[1] }); f.on = false; f.shy = 3; f.back = true; [f.x, f.y] = to; f.a = Math.atan2(f.y - L.c.y, f.x - L.c.x); this.count();
      } else if (f.trait === 'shocks') { if (was < FUSE - 1.4 && f.in >= FUSE - 1.4) this.emit('spark'); if (f.in >= FUSE) { this.snap({ x: f.x, y: f.y }, 'shock'); return true; } }
    }
    count() { this.loop.n = this.fish.reduce((s, f) => s + (f.on ? this.weigh(f) : 0), 0) + this.loop.pk.reduce((s, k) => s + (k.kind.big || 3), 0); }
    up() {
      if (this.state === 'draw') { const p = this.rope; this.state = 'idle'; this.rope = []; this.emit('drop', { p }); }
      else if (this.state === 'held') this.bank();
    }
    worth(n, c) { return (n * n * 10 + (c || this.fish.filter(f => f.on && this.ripe(f))).reduce((s, f) => s + f.val, 0)) * this.combo * (this.frenzy ? 2 : 1) * this.G.pay; }
    danger() { const L = this.loop; return L ? Math.min(999, ...this.pikes.filter(k => k.st === 'charge').map(k => nearPath(L.p, k.x, k.y, true).d)) : 999; }
    lit() { const b = this.beam(), L = this.loop; return !!L && b !== null && Math.abs(L.c.x - b) < 45; }
    /* everything that multiplies this loop, in one place, so what the player is shown is always what is paid */
    mult(c) {
      const L = this.loop, plain = c.filter(f => !f.wild && f.trait !== 'blends'), same = c.length >= 3 && plain.length > 0 && !L.pk.length && plain.every(f => f.k === plain[0].k); // legends and discus match any colour
      const close = !L.safe && this.danger() < this.T.closeCall, lit = this.lit(), v = (L.safe ? 1 : L.nerve) * (same ? 2 : 1) * (lit ? 1.5 : 1) * (this.T.pure && !same ? 0 : 1);
      return { same, close, lit, nerve: L.safe ? 1 : L.nerve, v };
    }
    preview() { const c = this.fish.filter(f => f.on && this.ripe(f)), m = this.mult(c); return { n: this.loop.n, ...m, pts: Math.round(this.worth(this.loop.n, c) * m.v) }; }
    bank() {
      const L = this.loop, c = this.fish.filter(f => f.on && this.ripe(f)), n = L.n, M = this.mult(c), { same, close, lit } = M, nerve = n - L.n0 >= 2, bold = close ? this.pikes.filter(k => k.st === 'charge' && nearPath(L.p, k.x, k.y, true).d < this.T.closeCall) : [];
      for (const f of this.fish) if (f.on && !this.ripe(f)) { f.on = false; f.need = 1; } // cracked, and quicker to thaw next time
      if (this.has('shocks')) for (const k of this.pikes) if (!(k.gone > 0) && !(k.daze > 0) && nearPath(L.p, k.x, k.y, true).d < 110) { k.zap = true; bold.push(...(bold.includes(k) ? [] : [k])); } // let go in time and the eel stuns the pikes instead
      const sand = this.feat.id === 'lagoon' && this.pikes.some(k => k.st === 'charge' && this.bank1(k.x, k.y)); this.release(); // looked at before the pikes calm down
      for (const k of bold) k.daze = this.T.daze; // it overshoots and is stunned: loop it for a bonus
      for (const k of L.pk) { k.daze = 0; k.gone = 9; k.x = -80; k.y = H / 2; }
      if (this.casts && !--this.casts) this.last = .9;
      if (!n) { this.combo = 1; this.comboT = 0; this.emit('empty', { c: L.c, p: L.p }); return; }
      const mul = this.combo * (this.frenzy ? 2 : 1) * this.G.pay * M.v, pts = Math.round(this.worth(n, c) * M.v);
      this.score += pts;
      const gold = c.filter(f => f.gold).length, S = this.stats, used = this.combo;
      S.fish += c.length; S.gold += gold; S.pike += L.pk.length; S.best = Math.max(S.best, n); if (n >= 8) S.big++; if (close) S.close++; if (same) S.match++; S.nerve = Math.max(S.nerve, L.nerve); if (lit) S.use++; this.used(L, n, sand); this.judge(n, c); const spare = close ? Math.min(...bold.map(k => Math.max(0, nearPath(L.p, k.x, k.y, true).d - 9) / Math.max(60, k.v))) : 9; this.tiles(c);
      const dud = this.T.pure && !same; // a loop that pays nothing earns nothing else either
      if (n >= 3 && nerve && !dud) this.combo = Math.min(this.T.comboMax, this.combo + 1);
      S.maxCombo = Math.max(S.maxCombo, this.combo);
      this.comboT = this.T.comboTime;
      let sec = 0, knit = false; if (n - L.n0 >= 6 && !this.T.by && this.T.ropes > 1 && ++this.knits % 3 === 0 && this.ropes < this.T.ropes) { this.ropes++; knit = true; } // three brave hauls tie a lost rope back on
      if (!dud && !this.endless && n >= this.T.bonusAt && !this.frenzy && this.bonus < this.T.bonusCap) { sec = this.T.bonusSec; this.left += sec; this.bonus += sec; }
      if (this.endless && n > 1) { const was = this.left; const lured = clamp(n - L.n0, 0, n); this.left = Math.min(DEEP.line, this.left + Math.min(16, (n - lured) * DEEP.sew + lured * DEEP.mend)); sec = this.left - was; }
      this.fish = this.fish.filter(f => !c.includes(f));
      this.banks.push({ n, p: L.p, k: c.length ? c[0].k : 4, ks: c.map(f => f.sid), same });
      if (!this.school) this.tutorial = false;
      this.emit('bank', { mul, spare, knit, lured: n - L.n0, lit, heat: M.nerve, nerve, pike: L.pk.length, dazed: bold.length, n, pts, same, close, sec, gold, combo: used, next: this.combo, c: L.c, p: L.p, fish: c });
    }
    /* the dailies that count something other than points */
    used(L, n, sand) { // ponds whose rule is not something you touch: what counts as making use of it
      const id = this.feat.id, p = this.petals(); if (sand || id === 'blossom' && p && p.on && Math.hypot(p.x - L.c.x, p.y - L.c.y) < L.r + 25 || id === 'print' && n - L.n0 >= 3 && Math.abs(this.swirl()) > .5 || id === 'deep' && n >= 6 && this.glow() < .2) this.stats.use++;
    }
    judge(n, c) {
      const S = this.stats, T = this.T, was = this.tally(); if (this.want != null) S.wanted += c.filter(f => f.sid === this.want).length;
      if (T.orders && n === T.orders[S.orders % T.orders.length]) S.orders++;
      if (T.by === 'rung') { if (n > this.rung) { this.rung = n; this.step1 = (this.step1 || 0) + 1; S.rung = Math.max(S.rung, this.step1); } else { this.step1 = Math.max(0, (this.step1 || 0) - 2); this.rung = 1; this.emit('slip'); } }
      if (T.by && this.tally() > was) this.emit('tally', { n: this.tally() });
    }
    tally() { const b = this.T.by; return b ? this.stats[b] || 0 : this.score; }
    ask() { return this.T.orders ? this.T.orders[this.stats.orders % this.T.orders.length] : this.T.by === 'rung' ? this.rung + 1 : 0; }
    tiles(c) { // ruins: three colours in turn, then the gate opens
      const F = this.feat; if (F.id !== 'ruins') return; const t = F.list.find(o => !o.ok); if (!t || c.filter(f => f.k === t.k || f.gold || f.wild || f.trait === 'blends').length < 3) return; t.ok = 1; this.stats.use++; this.emit('tile', { n: F.list.filter(o => o.ok).length });
      if (F.list.every(o => o.ok)) F.n = 1.2;
    }
    snap(k, why) {
      const L = this.loop, lost = L ? this.worth(L.n) : 0, p = L ? L.p : this.rope.slice();
      if (!this.school) this.ropes--; this.stats.snaps++; this.calm = this.t + 1.4; // no chain bites: pikes back off for a moment
    k.w = Math.atan2(k.y - H / 2, k.x - W / 2); this.combo = 1; this.comboT = 0;
      this.banks.push({ n: 0, p, k: -1 });
      for (const f of this.fish) f.on = false;
      this.release();
      this.emit('snap', { x: k.x, y: k.y, p, lost, why, closed: !!L });
      if (this.ropes <= 0) { this.over = true; this.emit('over', { why: 'ropes' }); }
    }
    release() {
      this.loop = null; this.rope = []; this.state = 'idle';
      for (const k of this.pikes) { if (!(k.daze > 0)) k.st = 'roam'; k.tm = 0; }
    }
    revive() {
      this.ropes = 1; this.over = false; this.left = Math.max(this.left, this.frenzy ? 10 : 15);
      this.state = 'idle'; this.pikes.forEach((k, i) => { k.x = i % 2 ? -40 : W + 40; });
    }

    finish() { this.over = true; this.rope = []; this.state = 'idle'; this.emit('over', { why: 'time' }); }

    /* ---- step ---- */
    step() {
      if (this.over) return;
      this.t += DT;
      if (!this.tutorial) {
        if (!(this.T.breath && this.state === 'held' && this.loop.t < this.T.breath)) this.left -= DT * (this.endless ? this.fray() : 1);
        if (this.state !== 'held' && this.comboT > 0 && (this.comboT -= DT) <= 0) { this.combo = 1; this.emit('comboEnd'); }
      }
      if (this.last && this.state !== 'held' && (this.last -= DT) <= 0) return this.finish(); // six casts: the last one lands, then it is over
      if (this.endless) {
        const leg = VOYAGE[Math.floor(this.t / LEG) % VOYAGE.length]; if (leg !== this.P.id && this.state === 'idle') { this.enter(leg); this.emit('water', { id: leg }); }
        const rush = this.t % DEEP.rush > DEEP.rush - 9; if (rush !== this.frenzy) { this.frenzy = rush; this.emit(rush ? 'frenzy' : 'calm'); }
        const w = 1 + Math.floor(this.t / DEEP.wave); if (w > this.wave) { this.wave = w; const gift = (w - 1) * DEEP.wave % DEEP.gift === 0 && this.ropes < this.T.ropes; if (gift) this.ropes++; this.emit('wave', { w, gift }); }
      } else if (!this.frenzy && this.left <= this.T.frenzyAt) { this.frenzy = true; this.emit('frenzy'); }
      const played = this.endless ? this.t : this.T.time + this.bonus - this.left;
      if (this.pikeN < this.T.pikeAt.length && played >= this.T.pikeAt[this.pikeN]) { this.pikeN++; this.spawnPike(); }

      if (!this.tutorial && !this.frenzy && played >= (this.endless ? 40 + 70 * (this.shoals | 0) : [50, 72, 1e9][this.shoals | 0])) { // one colour streams through: a chance worth waiting for
        this.shoals = (this.shoals | 0) + 1; const h = Math.floor(this.r() * 4);
        for (let i = 0; i < 9; i++) { const f = this.spawn(false, false, this.P.cast.find(q => q.tier === 0 && q.fam === h)); f.x = -20 - i * 9; f.y = 320 + (i % 3 - 1) * 26; f.a = 0; }
        this.emit('shoal');
      }
      const want = this.frenzy ? this.T.frenzyFish : this.T.fish, free = this.fish.length;
      if (free < want && (this.spawnT -= DT) <= 0) { this.spawn(); this.spawnT = this.frenzy ? .12 : .24; }
      if (!this.tutorial && (this.goldT -= DT) <= 0) { this.goldT = this.T.goldEvery * (1 + this.r() * .46); if (this.fish.filter(f => f.gold).length < this.T.goldMax) { this.spawn(false, true); this.emit('gold'); } }

      if (this.want != null && (this.wantT -= DT) <= 0) { this.wantT = 5; if (this.fish.filter(f => f.sid === this.want).length < 4) this.spawn(false, false, SPECIES[this.want]); }
      if (this.feat.id === 'ruins' && this.combo >= 4 && this.t > (this.oldT || 0) && !this.fish.some(f => f.life != null)) { this.oldT = this.t + 30; this.spawn(false, false, BY.coelacanth); }

      const L = this.state === 'held' ? this.loop : null;
      if (L) { L.t += DT; if (this.pikes.some(k => k.st === 'charge')) L.nerve = Math.min(this.T.nerveMax, L.nerve + this.T.nerveUp * DT); } // the longer you hold while a pike is coming, the more the loop pays
      if (this.feat.id && this.water(L)) return;
      const full = L && this.tutorial && L.n >= L.n0 + this.T.lessonCap; // the lesson has no pike, so it caps the haul
      const reach = L && !full ? (L.r * this.T.lure + Math.min(L.t, 4) * 32) * this.G.reach + (this.has('calls') ? 85 : 0) + (L.lamp ? 70 : 0) : 0; // a wider loop calls fish from further away
      // the very first loop always shows what holding does: the two nearest fish come, however far off they are
      this.guests = L && this.tutorial && !full ? this.fish.filter(f => !f.on && !f.gold).sort((a, b) => Math.hypot(a.x - L.c.x, a.y - L.c.y) - Math.hypot(b.x - L.c.x, b.y - L.c.y)).slice(0, 2) : [];
      this.room(L); for (const f of this.fish) { if (f.eaten) continue; if (L && f.on && f.trait && this.traitStep(f, L)) break; this.fishStep(f, L, reach, full); }
      if (this.fish.some(f => f.eaten)) this.fish = this.fish.filter(f => !f.eaten);
      if (this.fish.some(f => f.life < -8)) { this.fish = this.fish.filter(f => !(f.life < -8)); }
      for (const k of this.pikes) { this.pikeStep(k, this.state === 'held' ? L : null, this.endless ? Math.min(played * .4, 200) : played); if (this.over) break; if (this.over || (L && this.state !== 'held')) break; }

      if (this.endless && this.left <= 0 && !this.over) { // hauled in time, the fish still mend it; if not, the line parts
        if (this.state === 'held') this.bank(); if (this.left <= 0) { this.snap({ x: W / 2, y: H / 2, w: 0 }, 'fray'); this.left = this.over ? 0 : DEEP.line; }
      } else if (this.left <= 0 && !this.over) {
        this.left = 0;
        if (this.state === 'held') this.bank();
        this.left = 0; this.finish();
      }
    }
    /* what the pond itself does. Returns true when it took the rope */
    water(L) {
      const F = this.feat, id = F.id;
      if (id === 'blossom') { const n = Math.floor((this.t - this.t0 - 5) / 12); if (n > F.n) { F.n = n; const d = this.d; F.list[0] = { x: 70 + d() * 250, y: 130 + d() * 380, r: 60 }; } }
      else if (id === 'forest') { const o = F.list[0]; o.wait -= DT; if (L && o.wait <= 0 && nearPath(L.p, o.x, o.y, true).d < 62 || L && o.wait <= 0 && inside(L.p, o.x, o.y)) { if ((o.hold += DT) > 1.1) { o.wait = 10; o.hold = 0; this.stats.use++; for (let i = 0; i < 4; i++) { const f = this.spawn(), a = o.a + (i % 2 ? 3.14 : 0) + (i - 1.5) * .2; f.x = o.x + Math.cos(a) * 34; f.y = o.y + Math.sin(a) * 34; f.a = a; f.bold = 3; } this.emit('flush', { x: o.x, y: o.y }); } } else o.hold = 0; }
      else if (id === 'frozen') { for (const o of F.list) if (o.off > 0) o.off -= DT; }
      else if (id === 'ruins') { if (F.n > 0 && (F.n -= DT) <= 0) { for (let i = 0; i < 6; i++) { const f = this.spawn(); f.x = W / 2 + (i % 3 - 1) * 26; f.y = -24 - Math.floor(i / 3) * 22; f.a = 1.57; f.bold = 2; } F.list.forEach(o => { o.ok = 0; o.k = (o.k + 1) % 4; }); this.emit('gate'); } }
      else if (id === 'volcano') {
        const v = this.vent(); if (v && v.hot && F.n !== v.n + 1) {
          F.n = v.n + 1; this.emit('erupt', { x: v.x, y: v.y });
          if (L && nearPath(L.p, v.x, v.y, true).d > v.r && inside(L.p, v.x, v.y)) { this.stats.use++; for (let i = 0; i < 5; i++) { const f = this.spawn(false, false, this.P.cast[Math.floor(this.d() * 4)]); f.x = v.x + Math.cos(i * 1.26) * 12; f.y = v.y + Math.sin(i * 1.26) * 12; this.seat(f); } this.count(); this.emit('join', { n: L.n, x: v.x, y: v.y }); }
        }
        if (v && v.hot) { const p = L ? L.p : this.state === 'draw' && this.rope.length > 2 ? this.rope : null; if (p && nearPath(p, v.x, v.y, !!L).d < v.r) { this.snap({ x: v.x, y: v.y, w: 0 }, 'vent'); return true; } }
      }
    }
    /* elbow room: fish keep a gap, so a shoal can be counted, and free fish dart out of a pike's way, so it swims in clear water */
    room(L) {
      const l = this.fish, n = l.length;
      for (let i = 0; i < n; i++) { const f = l[i]; f.px = 0; f.py = 0; }
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        const f = l[i], o = l[j]; if (!f.on !== !o.on) continue; const G = f.on ? ROOM.snug : ROOM.gap; let x = f.x - o.x, y = f.y - o.y; if (x > G || x < -G || y > G || y < -G) continue;
        let d = Math.hypot(x, y); if (d >= G) continue; if (d < .5) { x = Math.cos(f.id * 2.4); y = Math.sin(f.id * 2.4); d = 1; } const q = (1 - d / G) * (f.on ? ROOM.held : ROOM.push) / d; f.px += x * q; f.py += y * q; o.px -= x * q; o.py -= y * q;
      }
      for (const k of this.pikes) { if (k.gone > 0 || k.daze > 0) continue; const c = Math.cos(k.a), s = Math.sin(k.a); for (const f of l) { // measured from the whole body, which trails behind the head
        if (f.on || f.call || f.trait === 'thaws' || f.trait === 'hides') continue; const u = clamp((f.x - k.x) * c + (f.y - k.y) * s, -84, 10), x = f.x - k.x - c * u, y = f.y - k.y - s * u, d = Math.hypot(x, y) || 1; if (d < ROOM.fear) { const q = (1 - d / ROOM.fear) * (L ? ROOM.calm : ROOM.flee) / d; f.px += x * q; f.py += y * q; }
      } }
      for (const f of l) { const m = Math.hypot(f.px, f.py), q = m > ROOM.max ? ROOM.max / m : 1, x = f.x + f.px * q * DT, y = f.y + f.py * q * DT; if (!L || inside(L.p, x, y) === !!f.on) { f.x = x; f.y = y; } } // never through the rope
    }
    fishStep(f, L, reach, full) {
      const an = this.anchor(f.home);
      let dx = an.x - f.x, dy = an.y - f.y, d = Math.hypot(dx, dy) || 1, sp = f.sp, tr = 2.4;
      const pull = f.home === 1 ? 1.5 : f.home === 2 ? .6 : 1; // suns shoal tightly, whites roam
      const wa = f.w + this.t * f.ws;
      let vx = dx / d * Math.min(1, d / 120) * pull + Math.cos(wa) * .8, vy = dy / d * Math.min(1, d / 120) * pull + Math.sin(wa * 1.3) * .8;
      if (f.home === 3 && this.state === 'draw' && this.rope.length > 6) { // pinks are skittish: they dart from the moving rope end
        const q = this.rope[this.rope.length - 1], ex = f.x - q.x, ey = f.y - q.y, e = Math.hypot(ex, ey) || 1;
        if (e < 58) { vx += ex / e * 2.4; vy += ey / e * 2.4; sp = 88; tr = 6; }
      }
      if (f.shy > 0) f.shy -= DT;
      if (f.trait === 'darts' && !f.on) { // quick bursts, then a rest: the rest is the moment to circle it
        const b = (this.t + f.id * .7) % 3.4; if (b < .75) { sp = 175; tr = 1.2; } else sp = 20;
      }
      const still = !f.on && (f.trait === 'thaws' || f.trait === 'hides'); // these two sit and wait
      if (still) { const ex = f.tx - f.x, ey = f.ty - f.y, e = Math.hypot(ex, ey); if (e > 8) { vx = ex / e; vy = ey / e; sp = f.dart ? 170 : 70; tr = 5; } else { f.dart = 0; sp = 0; f.v *= .8; } }
      const pet = this.petals(); if (pet && pet.on && !f.on && !still) { const ex = pet.x - f.x, ey = pet.y - f.y, e = Math.hypot(ex, ey) || 1; if (e < 230 && e > 24) { vx += ex / e * 2.6; vy += ey / e * 2.6; sp *= 1.25; } }
      if (!f.on && !still && SPECIES[f.sid].tier === 0) { const o = this.fish.find(q => q.trait === 'gathers' && Math.hypot(q.x - f.x, q.y - f.y) < 120); if (o) { vx += (o.x - f.x) / 50; vy += (o.y - f.y) / 50; } }
      if (f.trait === 'waits' && !f.on && this.state === 'draw' && this.rope.length > 3) { const q = this.rope[this.rope.length - 1], ex = f.x - q.x, ey = f.y - q.y, e = Math.hypot(ex, ey) || 1; if (e < 90) { vx = ex / e; vy = ey / e; sp = 130; tr = 7; } }
      const off = f.life != null && !f.on && (f.life -= DT) < 0; // a legend only visits
      if (off) { if (f.life + DT >= 0) this.emit('gone', { sid: f.sid }); vx = f.x < W / 2 ? -1 : 1; vy = 0; sp = 84; tr = 3; }
      else { if (f.x < 26) vx += 1.6; if (f.x > W - 26) vx -= 1.6; if (f.y < 26) vy += 1.6; if (f.y > H - 26) vy -= 1.6; }
      if (L) {
        const cx = L.c.x - f.x, cy = L.c.y - f.y, cd = Math.hypot(cx, cy) || 1;
        if (f.on) { if (cd > 22) { vx += cx / cd * 1.1; vy += cy / cd * 1.1; } sp *= .9; tr = 4; }
        else if (cd < reach * (f.home === 2 ? 1.25 : 1) && !f.gold && !f.wild && !off && !still && f.trait !== 'waits' && f.trait !== 'ancient' && !(f.shy > 0) || (f.trait === 'waits' && L.t > 1.5 && cd < L.r + 160)) { vx = cx / cd; vy = cy / cd; sp = 74; tr = 5; }
        else if (f.call) { vx = cx / cd; vy = cy / cd; sp = 120; tr = 7; }
        else if (this.guests.includes(f)) { vx = cx / cd; vy = cy / cd; sp = 150; tr = 7; }
      }
      f.a += clamp(angDiff(f.a, Math.atan2(vy, vx)), -tr * DT, tr * DT);
      if (!L) f.call = false;
      f.v += (sp - f.v) * .08; const wh = f.on || still ? 0 : this.swirl(), wx = wh * -(f.y - H / 2) / 260 * 34, wy = wh * (f.x - W / 2) / 160 * 34;
      const nx = f.x + (Math.cos(f.a) * f.v + wx) * DT, ny = f.y + (Math.sin(f.a) * f.v + wy) * DT;
      if (L) {
        const isIn = inside(L.p, nx, ny);
        if (f.on && !isIn) { f.a += .22; return; }         // the rope holds them in
        f.x = nx; f.y = ny;
        if (!f.on && isIn && full) { f.a += .3; return; }
        if (!f.on && isIn && f.shy > 0) return;
        if (!f.on && isIn) { this.seat(f); this.count(); this.emit('join', { n: L.n, x: f.x, y: f.y }); }
      } else { f.x = nx; f.y = ny; }
    }
    pikeStep(k, L, played) {
      if (k.gone > 0) { if ((k.gone -= DT) <= 0) { k.x = -45; k.st = 'roam'; } return; }
      if (k.daze > 0) { k.daze -= DT; k.a += .9 * DT; k.v = 6; k.st = 'daze'; if (k.daze <= 0) { this.calm = Math.max(this.calm, this.t + .8); k.st = L ? 'aim' : 'roam'; k.tm = this.aimOf(k); } return; }
      const K = k.kind; let vx, vy, sp = K.roam, tr = 1.6;
      if (L) {
        const n = nearPath(L.p, k.x, k.y, true); k.tx = n.x; k.ty = n.y;
        vx = n.x - k.x; vy = n.y - k.y; tr = 7;
        if (k.st === 'roam') { k.st = 'aim'; k.tm = this.aimOf(k); }
        if (k.st === 'aim') { sp = 8; if (K.id === 'circler' && k.tm > .55) { const X = k.x - L.c.x, Y = k.y - L.c.y, e = Math.hypot(X, Y) || 1, out = (L.r + 95 - e) / 60; vx = -Y / e + X / e * out; vy = X / e + Y / e * out; sp = 105; } if ((k.tm -= DT) <= 0) { k.st = 'charge'; this.emit('charge', { x: k.x, y: k.y }); } }
        else sp = Math.min(K.cap, Math.max(k.v, K.from + played * .7) + (K.acc + played * .7) * DT) * (this.has('guards') ? .975 : 1);
        if (k.st === 'charge') {
          if (K.id === 'feinter' && !k.bluff && n.d < 62) { k.bluff = 1; k.st = 'aim'; k.tm = .7; k.v = 0; this.emit('feint', { x: k.x, y: k.y }); return; }
          const g = this.fish.find(f => f.on && f.trait === 'fights'); if (g && n.d < 60) { k.st = 'aim'; k.tm = this.aimOf(k) * 1.2; k.v = 0; const a = Math.atan2(k.y - L.c.y, k.x - L.c.x); k.x += Math.cos(a) * 45; k.y += Math.sin(a) * 45; g.on = false; g.shy = 3; const b = Math.atan2(g.y - L.c.y, g.x - L.c.x); let m = L.r; while (m < 700 && inside(L.p, L.c.x + Math.cos(b) * m, L.c.y + Math.sin(b) * m)) m += 8; g.x = clamp(L.c.x + Math.cos(b) * (m + 20), 12, W - 12); g.y = clamp(L.c.y + Math.sin(b) * (m + 20), 12, H - 12); L.n0--; this.count(); this.emit('fend', { x: k.x, y: k.y }); return; }
          if (this.feat.id === 'frozen') { const o = this.feat.list.find(o => !(o.off > 0) && Math.hypot(o.x - k.x, o.y - k.y) < o.r + 12); if (o) { o.off = 15; k.daze = this.T.daze + 1.2; this.stats.use++; for (let i = 0; i < 3; i++) { const f = this.spawn(); f.x = o.x + (i - 1) * 16; f.y = o.y; } this.emit('ice', { x: o.x, y: o.y }); return; } }
        }
        if (k.st === 'charge' && n.d < 9) { this.snap(k, 'bite'); return; } // never without the warning first
      } else {
        k.w += DT * .7; const bait = this.fish.find(f => f.trait === 'gathers' && !f.on && Math.hypot(f.x - k.x, f.y - k.y) < 220);
        vx = Math.cos(k.w) + (W / 2 - k.x) / 210; vy = Math.sin(k.w * .8) + (H / 2 - k.y) / 330; if (bait) { vx += (bait.x - k.x) / 90; vy += (bait.y - k.y) / 90; }
        if (this.state === 'draw' && this.rope.length > 2 && this.t > this.calm) {
          const old = this.rope.filter(p => this.t - p.t > .3);
          if (old.length > 1 && nearPath(old, k.x, k.y, false).d < 9) { this.snap(k, 'bite'); return; }
        }
      }
      k.a += clamp(angDiff(k.a, Math.atan2(vy, vx)), -tr * DT, tr * DT);
      k.v = k.st === 'charge' ? sp : k.v + (sp - k.v) * .08;
      const go = k.st === 'charge' ? this.G.pike / (1 + this.wide() / 100) * (this.feat.id === 'lagoon' && this.bank1(k.x, k.y) ? .4 : 1) : 1; // the sandbank drags at its belly
      k.x += Math.cos(k.a) * k.v * go * DT; k.y += Math.sin(k.a) * k.v * go * DT;
    }
    bank1(x, y) { return Math.abs(y - (430 - x * .52)) < 48;
    }
  }

  /* friend codes: 1 char of pond, 4 of seed, the score, 2 check chars, all base 36 */
  const chk = s => (hash('lasso' + s) % 1296).toString(36).padStart(2, '0');
  const Code = {
    seedMax: 36 ** 4,
    make(seed, score, pond, ease) { const s = ((POND_BY[pond] || POND[0]).i + 10 * (ease | 0)).toString(36) /* the first runs are gentler, and a friend gets the same gentle pond */ + seed.toString(36).padStart(4, '0') + Math.max(0, score | 0).toString(36); return (s + chk(s)).toUpperCase(); },
    read(c) {
      c = String(c).toLowerCase().replace(/[^a-z0-9]/g, ''); const s = c.slice(0, -2), d = parseInt(s[0], 36), P = POND[d % 10], ease = Math.floor(d / 10);
      if (c.length < 8 || c.length > 15 || !P || ease > 2 || chk(s) !== c.slice(-2)) return null;
      return { pond: P.id, ease, seed: parseInt(s.slice(1, 5), 36), score: parseInt(s.slice(5), 36) };
    }
  };
  /* medal marks for each daily rule in each pond: bronze, silver, gold. Written by test/medals.js from bots with average hands, not from people */
  const MEDALS = {"gold":[[90000,150000,240000],[25000,160000,270000],[50000,130000,260000],[110000,190000,270000],[92000,180000,240000],[33000,150000,240000],[42000,110000,230000],[49000,150000,200000],[62000,130000,180000],[91000,150000,310000]],"hungry":[[47000,110000,210000],[33000,120000,160000],[42000,120000,180000],[89000,160000,210000],[80000,120000,160000],[19000,83000,150000],[37000,77000,150000],[49000,130000,190000],[69000,120000,170000],[38000,140000,180000]],"long":[[88000,140000,270000],[83000,140000,240000],[44000,120000,230000],[110000,180000,260000],[83000,130000,230000],[76000,140000,210000],[83000,150000,220000],[72000,120000,170000],[74000,160000,230000],[87000,130000,270000]],"shoal":[[100000,190000,270000],[77000,200000,300000],[47000,170000,240000],[89000,210000,270000],[130000,200000,300000],[77000,180000,220000],[54000,130000,230000],[77000,160000,200000],[87000,160000,280000],[120000,200000,350000]],"casts":[[13000,27000,34000],[10000,24000,47000],[13000,24000,34000],[19000,28000,41000],[13000,26000,32000],[13000,27000,54000],[13000,24000,37000],[11000,25000,44000],[10000,19000,30000],[13000,26000,36000]],"single":[[9800,39000,67000],[6900,54000,110000],[11000,28000,99000],[22000,55000,180000],[45000,100000,180000],[9900,40000,110000],[3900,27000,65000],[28000,63000,110000],[12000,36000,51000],[33000,67000,110000]],"colours":[[4000,10000,20000],[4000,10000,20000],[4000,10000,20000],[4000,10000,20000],[4000,10000,20000],[4000,10000,20000],[4000,10000,20000],[4000,10000,20000],[4000,10000,20000],[4000,10000,20000]],"heavy":[[9,14,18],[11,16,21],[9,14,18],[9,13,20],[9,14,19],[10,16,20],[8,13,18],[9,13,18],[9,14,19],[9,14,18]],"breath":[[20000,85000,130000],[52000,110000,170000],[17000,100000,180000],[78000,130000,170000],[67000,120000,180000],[35000,100000,130000],[39000,110000,150000],[17000,120000,180000],[60000,100000,140000],[24000,91000,150000]],"wanted":[[15,27,32],[8,23,35],[15,27,32],[17,24,28],[22,31,37],[18,28,34],[15,26,34],[20,29,36],[15,26,34],[11,24,34]],"order":[[6,10,11],[4,6,11],[4,6,11],[4,8,12],[6,10,12],[6,9,11],[4,8,12],[4,9,12],[4,9,11],[4,8,12]],"rodeo":[[2,4,6],[2,4,6],[2,4,6],[2,4,6],[2,4,6],[2,4,6],[2,4,6],[2,4,6],[2,4,6],[2,4,6]],"ladder":[[4,6,9],[2,5,6],[3,5,7],[2,5,8],[4,7,11],[3,5,8],[3,5,9],[4,7,9],[4,5,9],[2,5,8]]};
  root.Cinch = { ROOM, MEDALS, Sim, DEEP, VOYAGE, POND, POND_BY, homesOf, GEAR, TEMPER, TRAITS, FUSE, THAW, TIERS, BY, SPECIES, T: base, TWISTS, W, H, DT, rng32, hash, Code, inside, nearPath, area };
  if (typeof module !== 'undefined') module.exports = root.Cinch;
})(typeof window !== 'undefined' ? window : globalThis);
