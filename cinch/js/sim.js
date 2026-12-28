/* CINCH simulation: pure, deterministic, no DOM. Fixed 60 Hz step in a 390x640 world.
   Same seed + same inputs = same run, on every device. */
(function (root) {
  'use strict';
  const W = 390, H = 640, DT = 1 / 60;
  const base = {
    time: 75, ropes: 3, maxLen: 900, lure: 1.25, minArea: 1800, snapDist: 13,
    fish: 18, frenzyFish: 26, frenzyAt: 10, comboTime: 6, comboMax: 5,
    bonusAt: 6, bonusSec: 3, bonusCap: 24,
    pikeAt: [9, 27, 45, 62], pikeAim: 0.75, pikeStagger: 0.55, closeCall: 46, closeMul: 1.5, goldEvery: 13, goldMax: 1, lessonCap: 4
  };

  // every pike has a temper: how long it telegraphs, how it accelerates, how fast it cruises
  const TEMPER = [
    { id: 'hunter', aim: .8, from: 78, acc: 70, cap: 290, roam: 42 },
    { id: 'darter', aim: 1.15, from: 55, acc: 105, cap: 290, roam: 52 },
    { id: 'lurker', aim: .5, from: 60, acc: 42, cap: 190, roam: 24 },
    { id: 'hunter', aim: .8, from: 78, acc: 70, cap: 290, roam: 42 }
  ];
  // one rule change per daily pond; names are shown to the player
  const TWISTS = {
    gold: { name: 'Gold rush', note: 'Golden koi everywhere', goldEvery: 4, goldMax: 3 },
    hungry: { name: 'Hungry pike', note: 'Pike come early. Close calls pay x2', pikeAt: [3, 14, 28, 44], closeMul: 2 },
    long: { name: 'Long rope', note: 'Bigger loops call fish from further', maxLen: 1300, lure: 2, pikeAt: [14, 38, 58] },
    shoal: { name: 'Big shoal', note: 'The pond is packed', fish: 27, frenzyFish: 34 }
  };

  /* Six tiers. Odds are per fish that swims in; test/economy.js shows what players actually catch.
     fam is the colour family used for one-colour loops: 0 red, 1 yellow, 2 white and blue, 3 pink. Tiers 4 and 5 match any colour. */
  // local: how many of a tier's species live in any one pond, so no single run can show you everything
  const TIERS = [
    { name: 'Common', odds: .4074 }, { name: 'Uncommon', odds: .5, local: 1 }, { name: 'Rare', odds: .05, local: 1 },
    { name: 'Epic', odds: .04, local: 1 }, { name: 'Legendary', odds: .0022, local: 1 }, { name: 'Mythic', odds: .0004, local: 1 }
  ];
  const SPECIES = [
    ['goldfish', 'Goldfish', 0, 0, 12, 1], ['shiner', 'Red Shiner', 0, 0, 10, .88], ['lemon', 'Lemon Tetra', 0, 1, 10, .84], ['sunfish', 'Sunfish', 0, 1, 16, 1],
    ['minnow', 'Minnow', 0, 2, 10, .8], ['bluegill', 'Bluegill', 0, 2, 18, 1], ['barb', 'Rosy Barb', 0, 3, 12, .92], ['gourami', 'Kissing Gourami', 0, 3, 20, 1.04],
    ['carp', 'Carp', 1, 0, 35, 1.2], ['perch', 'Perch', 1, 1, 25, 1.04], ['catfish', 'Catfish', 1, 2, 40, 1.22], ['betta', 'Betta', 1, 3, 30, 1],
    ['piranha', 'Piranha', 2, 0, 80, 1.1], ['angel', 'Angelfish', 2, 1, 60, 1.06], ['koi', 'Koi', 2, 2, 100, 1.2], ['trout', 'Rainbow Trout', 2, 3, 70, 1.16],
    ['lion', 'Lionfish', 3, 0, 160, 1.16], ['eel', 'Electric Eel', 3, 1, 175, 1.2], ['sword', 'Swordfish', 3, 2, 200, 1.3], ['mandarin', 'Mandarinfish', 3, 3, 150, 1.1], ['goldkoi', 'Golden Koi', 2, 4, 125, 1.3],
    ['arowana', 'Golden Arowana', 4, 0, 400, 1.42], ['oarfish', 'Oarfish', 4, 2, 300, 1.4], ['dragon', 'Dragonfish', 4, 3, 500, 1.45],
    ['celestial', 'Celestial Koi', 5, 2, 750, 1.55], ['leviathan', 'Phantom Leviathan', 5, 3, 1000, 1.85]
  ].map(([id, name, tier, fam, val, s], i) => ({ i, id, name, tier, fam, val, s, wild: tier > 3 }));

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

  /* six fish change how a loop should be played. Times are seconds inside a held loop */
  const TRAITS = { piranha: 'eats', trout: 'leaps', lion: 'guards', eel: 'shocks', sword: 'darts', mandarin: 'calls' }, EAT = 2.2, LEAP = 2.8, FUSE = 4.5;
  /* Endless: no clock. The line frays and only banked fish mend it, faster and faster, while more and quicker pike arrive.
     Three ropes. One comes back every 90 seconds you last. It always ends: the fray has no upper limit. */
  const DEEP = { pikeAt: [10, 40, 90, 150, 220, 300], line: 30, mend: .95, wave: 30, gift: 90, rush: 60 };
  class Sim {
    constructor(o) {
      o = o || {};
      this.seed = o.seed >>> 0;
      this.r = rng32(this.seed); this.q = rng32(this.seed ^ 0x51F15); this.hue = rng32(this.seed ^ 0xC0105); // species and colours have their own dice, so how you play never changes who arrives next
      this.tutorial = !!o.tutorial;
      const deal = (l, n) => { l = l.slice(); const o = []; while (o.length < n && l.length) o.push(l.splice(Math.floor(this.q() * l.length), 1)[0]); return o; };
      this.local = TIERS.map((t, i) => { const l = SPECIES.filter(s => s.tier === i && s.fam < 4); return i ? deal(l, t.local) : [0, 1, 2, 3].flatMap(f => deal(l.filter(s => s.fam === f), 1)); });
      this.local[this.q() < .6 ? 3 : 2] = []; // a pond is home to one rare species or one epic one, never both, so ponds differ
      const T = this.T = Object.assign({}, base, TWISTS[o.twist] || {}, o.endless ? { pikeAt: DEEP.pikeAt, time: DEEP.line } : {}); this.endless = !!o.endless; this.wave = 1;
      this.t = 0; this.left = T.time; this.bonus = 0;
      this.score = 0; this.combo = 1; this.comboT = 0; this.ropes = T.ropes;
      this.fish = []; this.pikes = []; this.rope = []; this.loop = null;
      this.state = 'idle'; this.over = false; this.frenzy = false;
      this.events = []; this.nextId = 1; this.spawnT = 0; this.goldT = T.goldEvery * (.85 + this.r() * .38); this.pikeN = 0;
      this.calm = 0; this.banks = []; this.stats = { fish: 0, best: 0, gold: 0, big: 0, pike: 0, close: 0, match: 0, snaps: 0, maxCombo: 1 };
      this.anch = [0, 1, 2, 3].map(() => ({ a: this.r() * 6.28, b: this.r() * 6.28, u: 0.16 + this.r() * 0.14, v: 0.13 + this.r() * 0.13 }));
      for (let i = 0; i < T.fish; i++) this.spawn(true);
    }
    emit(e, d) { this.events.push(Object.assign({ e }, d)); }
    anchor(k) {
      const a = this.anch[k];
      return { x: W / 2 + Math.cos(a.a + this.t * a.u) * 125, y: H / 2 + Math.sin(a.b + this.t * a.v) * 225 };
    }
    spawn(start, gold, shoal) {
      const r = this.r, k = Math.floor((gold || shoal ? r : this.hue)() * 4), an = this.anchor(k);
      let x, y;
      if (start) { x = clamp(an.x + (r() - .5) * 170, 25, W - 25); y = clamp(an.y + (r() - .5) * 170, 25, H - 25); }
      else if (r() < .7) { x = r() < .5 ? -24 : W + 24; y = 60 + r() * (H - 120); }
      else { x = 40 + r() * (W - 80); y = r() < .5 ? -24 : H + 24; }
      const f = {
        id: this.nextId++, k: gold ? 4 : k, home: k, gold: !!gold, x, y, a: Math.atan2(H / 2 - y, W / 2 - x),
        v: 0, sp: (gold ? 66 : 36) + r() * 16, w: r() * 6.28, ws: .5 + r() * .9, s: .88 + r() * .28, on: false
      };
      f.z = f.s; this.fish.push(f); this.breed(f, start, shoal);
    }
    /* choose a species for a fish whose colour family is already set */
    breed(f, start, shoal) {
      // golden and shoal fish arrive on a timer, so they must not use up a roll: everyone on a code meets the same rare fish in the same order
      const q = this.q; const set0 = f.gold || shoal; let roll = set0 ? 0 : q(), pickv = set0 ? 0 : q(), tier = 0;
      while (tier < 5 && (roll -= TIERS[tier].odds) >= 0) tier++;
      if (this.tutorial) tier = 0; else if (start) tier = Math.min(tier, 2); // the great ones always arrive, so you see them come
      if (tier > 3 && this.fish.some(o => o !== f && o.life != null)) tier = 3; // one legend at a time
      if (f.gold) tier = 2;
      const from = t => f.gold ? SPECIES.filter(s => s.fam === 4) : this.local[t].filter(s => s.wild || s.fam === f.k); let set = from(tier); if (!set.length) set = from(tier = 0); // that colour has none of the tier here
      const S = set[Math.min(set.length - 1, Math.floor(pickv * set.length))];
      f.sid = S.i; f.val = S.val; f.wild = S.wild; f.trait = TRAITS[S.id]; f.s = f.gold ? 1 : f.z * S.s; delete f.life;
      if (tier > 3) { f.life = 20; f.sp = 60; this.emit('rare', { sid: S.i }); }
    }
    spawnPike() {
      const r = this.r, left = r() < .5;
      this.pikes.push({ x: left ? -50 : W + 50, y: 80 + r() * (H - 160), a: left ? 0 : Math.PI, w: r() * 6.28, st: 'roam', tm: 0, v: 40, tx: 0, ty: 0, daze: 0, gone: 0, kind: TEMPER[(this.pikeN - 1) % 4] });
      if (this.state === 'held') { const k = this.pikes[this.pikes.length - 1]; k.st = 'aim'; k.tm = k.kind.aim * this.haste(); } // late arrivals telegraph too
      this.emit('pike', { left });
    }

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
      this.loop = { p: poly, c: centroid(poly), r: Math.sqrt(area(poly) / Math.PI), t: 0, n: 0 };
      this.state = 'held'; this.rope = [];
      for (const k of this.pikes) if (inside(poly, k.x, k.y) && !(k.gone > 0) && !(k.daze > 0)) { this.snap(k, 'inside'); return; }
      for (const f of this.fish) if (inside(poly, f.x, f.y)) this.seat(f);
      this.loop.pk = this.pikes.filter(k => k.daze > 0 && inside(poly, k.x, k.y)); // a dazed pike can be roped
      this.count(); this.loop.n0 = this.loop.n;
      this.pikes.forEach((k, i) => { k.st = 'aim'; k.tm = k.kind.aim * this.haste() + i * this.T.pikeStagger * this.haste(); });
      this.emit('lock', { n: this.loop.n });
    }
    seat(f) { f.on = true; f.in = 0; if (f.trait) this.emit('trait', { sid: f.sid }); }
    has(trait) { return this.fish.some(f => f.on && f.trait === trait); }
    fuse() { return this.fish.reduce((m, f) => f.on && f.trait === 'shocks' ? Math.min(m, FUSE - f.in) : m, 99); } // seconds until an eel breaks the rope
    traitStep(f, L) {
      const was = f.in; f.in += DT;
      if (f.trait === 'eats' && Math.floor(f.in / EAT) > Math.floor(was / EAT)) {
        const prey = this.fish.filter(o => o.on && o !== f && !o.gold && !o.wild && !o.trait).sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y))[0];
        if (prey) { prey.on = false; prey.eaten = true; L.n0--;  this.count(); this.emit('eaten', { x: prey.x, y: prey.y }); }
      } else if (f.trait === 'leaps' && f.in >= LEAP) {
        const a = Math.atan2(f.y - L.c.y, f.x - L.c.x); let d = L.r; while (d < 700 && inside(L.p, L.c.x + Math.cos(a) * d, L.c.y + Math.sin(a) * d)) d += 8;
        const at = b => [clamp(L.c.x + Math.cos(b) * (d + 26), 12, W - 12), clamp(L.c.y + Math.sin(b) * (d + 26), 12, H - 12)]; let to = at(a); for (let i = 1; i < 12 && inside(L.p, ...to); i++) to = at(a + i * .55);
        if (inside(L.p, ...to)) { f.in = 0; return; } // nowhere to land: it stays
        L.n0--; this.emit('leap', { x: f.x, y: f.y, tx: to[0], ty: to[1] }); f.on = false; f.shy = 3; [f.x, f.y] = to; f.a = Math.atan2(f.y - L.c.y, f.x - L.c.x); this.count();
      } else if (f.trait === 'shocks') { if (was < FUSE - 1.4 && f.in >= FUSE - 1.4) this.emit('spark'); if (f.in >= FUSE) { this.snap({ x: f.x, y: f.y }, 'shock'); return true; } }
    }
    count() { this.loop.n = this.fish.reduce((s, f) => s + (f.on ? (f.gold ? 3 : 1) : 0), 0) + this.loop.pk.length * 3; }
    up() {
      if (this.state === 'draw') { const p = this.rope; this.state = 'idle'; this.rope = []; this.emit('drop', { p }); }
      else if (this.state === 'held') this.bank();
    }
    worth(n, c) { return (n * n * 10 + (c || this.fish.filter(f => f.on)).reduce((s, f) => s + f.val, 0)) * this.combo * (this.frenzy ? 2 : 1); }
    danger() { const L = this.loop; return L ? Math.min(999, ...this.pikes.filter(k => k.st === 'charge').map(k => nearPath(L.p, k.x, k.y, true).d)) : 999; }
    preview() { const c = this.fish.filter(f => f.on), m = this.mult(c); return { n: this.loop.n, same: m.same, close: m.close, pts: Math.round(this.worth(this.loop.n, c) * (m.same ? 2 : 1) * (m.close ? this.T.closeMul : 1)) }; }
    mult(caught) {
      const plain = caught.filter(f => !f.wild), same = caught.length >= 3 && plain.length > 0 && !this.loop.pk.length && plain.every(f => f.k === plain[0].k); // legends match any colour
      const close = this.danger() < this.T.closeCall;
      return { same, close };
    }
    bank() {
      const L = this.loop, c = this.fish.filter(f => f.on), n = L.n;
      const { same, close } = this.mult(c), nerve = n - L.n0 >= 2, bold = close ? this.pikes.filter(k => k.st === 'charge' && nearPath(L.p, k.x, k.y, true).d < this.T.closeCall) : [];
      if (this.has('shocks')) for (const k of this.pikes) if (!(k.gone > 0) && !(k.daze > 0) && nearPath(L.p, k.x, k.y, true).d < 110) { k.zap = true; bold.push(...(bold.includes(k) ? [] : [k])); } // let go in time and the eel stuns the pikes instead
      this.release();
      for (const k of bold) k.daze = 2.6; // it overshoots and is stunned: loop it for a bonus
      for (const k of L.pk) { k.daze = 0; k.gone = 9; k.x = -80; k.y = H / 2; }
      if (!n) { this.combo = 1; this.comboT = 0; this.emit('empty', { c: L.c, p: L.p }); return; }
      const mul = this.combo * (this.frenzy ? 2 : 1) * (same ? 2 : 1) * (close ? this.T.closeMul : 1), pts = Math.round(this.worth(n, c) * (same ? 2 : 1) * (close ? this.T.closeMul : 1));
      this.score += pts;
      const gold = c.filter(f => f.gold).length, S = this.stats, used = this.combo;
      S.fish += c.length; S.gold += gold; S.pike += L.pk.length; S.best = Math.max(S.best, n); if (n >= 8) S.big++; if (close) S.close++; if (same) S.match++;
      if (n >= 3 && nerve) this.combo = Math.min(this.T.comboMax, this.combo + 1);
      S.maxCombo = Math.max(S.maxCombo, this.combo);
      this.comboT = this.T.comboTime;
      let sec = 0;
      if (!this.endless && n >= this.T.bonusAt && !this.frenzy && this.bonus < this.T.bonusCap) { sec = this.T.bonusSec; this.left += sec; this.bonus += sec; }
      if (this.endless && n > 1) { const was = this.left; this.left = Math.min(DEEP.line, this.left + Math.min(14, n * DEEP.mend)); sec = this.left - was; }
      this.fish = this.fish.filter(f => !f.on);
      this.banks.push({ n, p: L.p, k: c.length ? c[0].k : 4, ks: c.map(f => f.sid), same });
      this.tutorial = false;
      this.emit('bank', { mul, nerve, pike: L.pk.length, dazed: bold.length, n, pts, same, close, sec, gold, combo: used, next: this.combo, c: L.c, p: L.p, fish: c });
    }
    snap(k, why) {
      const L = this.loop, lost = L ? this.worth(L.n) : 0, p = L ? L.p : this.rope.slice();
      this.ropes--; this.stats.snaps++; this.calm = this.t + 1.4; // no chain bites: pikes back off for a moment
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

    /* ---- step ---- */
    step() {
      if (this.over) return;
      this.t += DT;
      if (!this.tutorial) {
        this.left -= DT * (this.endless ? this.fray() : 1);
        if (this.state !== 'held' && this.comboT > 0 && (this.comboT -= DT) <= 0) { this.combo = 1; this.emit('comboEnd'); }
      }
      if (this.endless) {
        const rush = this.t % DEEP.rush > DEEP.rush - 9; if (rush !== this.frenzy) { this.frenzy = rush; this.emit(rush ? 'frenzy' : 'calm'); }
        const w = 1 + Math.floor(this.t / DEEP.wave); if (w > this.wave) { this.wave = w; const gift = (w - 1) * DEEP.wave % DEEP.gift === 0 && this.ropes < this.T.ropes; if (gift) this.ropes++; this.emit('wave', { w, gift }); }
      } else if (!this.frenzy && this.left <= this.T.frenzyAt) { this.frenzy = true; this.emit('frenzy'); }
      const played = this.endless ? this.t : this.T.time + this.bonus - this.left;
      if (this.pikeN < this.T.pikeAt.length && played >= this.T.pikeAt[this.pikeN]) { this.pikeN++; this.spawnPike(); }

      if (!this.tutorial && !this.frenzy && played >= (this.endless ? 40 + 70 * (this.shoals | 0) : [50, 72, 1e9][this.shoals | 0])) { // one colour streams through: a chance worth waiting for
        this.shoals = (this.shoals | 0) + 1; const h = Math.floor(this.r() * 4);
        for (let i = 0; i < 9; i++) { this.spawn(false, false, true); const f = this.fish[this.fish.length - 1]; f.k = f.home = h; f.x = -20 - i * 9; f.y = 320 + (i % 3 - 1) * 26; f.a = 0; const s = this.local[0][h]; f.sid = s.i; f.val = s.val; f.s = f.z * s.s; }
        this.emit('shoal');
      }
      const want = this.frenzy ? this.T.frenzyFish : this.T.fish, free = this.fish.length;
      if (free < want && (this.spawnT -= DT) <= 0) { this.spawn(); this.spawnT = this.frenzy ? .12 : .24; }
      if (!this.tutorial && (this.goldT -= DT) <= 0) { this.goldT = this.T.goldEvery * (1 + this.r() * .46); if (this.fish.filter(f => f.gold).length < this.T.goldMax) { this.spawn(false, true); this.emit('gold'); } }

      const L = this.state === 'held' ? this.loop : null;
      if (L) L.t += DT;
      const full = L && this.tutorial && L.n >= L.n0 + this.T.lessonCap; // the lesson has no pike, so it caps the haul
      const reach = L && !full ? L.r * this.T.lure + Math.min(L.t, 4) * 32 + (this.has('calls') ? 85 : 0) : 0; // a wider loop calls fish from further away
      // the very first loop always shows what holding does: the two nearest fish come, however far off they are
      this.guests = L && this.tutorial && !full ? this.fish.filter(f => !f.on && !f.gold).sort((a, b) => Math.hypot(a.x - L.c.x, a.y - L.c.y) - Math.hypot(b.x - L.c.x, b.y - L.c.y)).slice(0, 2) : [];
      for (const f of this.fish) { if (f.eaten) continue; if (L && f.on && f.trait && this.traitStep(f, L)) break; this.fishStep(f, L, reach, full); }
      if (this.fish.some(f => f.eaten)) this.fish = this.fish.filter(f => !f.eaten);
      if (this.fish.some(f => f.life < -8)) { this.fish = this.fish.filter(f => !(f.life < -8)); }
      for (const k of this.pikes) { this.pikeStep(k, this.state === 'held' ? L : null, this.endless ? Math.min(played * .4, 200) : played); if (this.over) break; if (this.over || (L && this.state !== 'held')) break; }

      if (this.endless && this.left <= 0 && !this.over) { // hauled in time, the fish still mend it; if not, the line parts
        if (this.state === 'held') this.bank(); if (this.left <= 0) { this.snap({ x: W / 2, y: H / 2, w: 0 }, 'fray'); this.left = this.over ? 0 : DEEP.line; }
      } else if (this.left <= 0 && !this.over) {
        this.left = 0;
        if (this.state === 'held') this.bank();
        this.left = 0; this.over = true; this.rope = []; this.state = 'idle'; this.emit('over', { why: 'time' });
      }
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
      const off = f.life != null && !f.on && (f.life -= DT) < 0; // a legend only visits
      if (off) { if (f.life + DT >= 0) this.emit('gone', { sid: f.sid }); vx = f.x < W / 2 ? -1 : 1; vy = 0; sp = 84; tr = 3; }
      else { if (f.x < 26) vx += 1.6; if (f.x > W - 26) vx -= 1.6; if (f.y < 26) vy += 1.6; if (f.y > H - 26) vy -= 1.6; }
      if (L) {
        const cx = L.c.x - f.x, cy = L.c.y - f.y, cd = Math.hypot(cx, cy) || 1;
        if (f.on) { if (cd > 22) { vx += cx / cd * 1.1; vy += cy / cd * 1.1; } sp *= .9; tr = 4; }
        else if (cd < reach * (f.home === 2 ? 1.25 : 1) && !f.gold && !f.wild && !off && !(f.shy > 0)) { vx = cx / cd; vy = cy / cd; sp = 74; tr = 5; }
        else if (this.guests.includes(f)) { vx = cx / cd; vy = cy / cd; sp = 150; tr = 7; }
      }
      f.a += clamp(angDiff(f.a, Math.atan2(vy, vx)), -tr * DT, tr * DT);
      f.v += (sp - f.v) * .08;
      const nx = f.x + Math.cos(f.a) * f.v * DT, ny = f.y + Math.sin(f.a) * f.v * DT;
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
      if (k.daze > 0) { k.daze -= DT; k.a += .9 * DT; k.v = 6; k.st = 'daze'; if (k.daze <= 0) { this.calm = Math.max(this.calm, this.t + .8); k.st = L ? 'aim' : 'roam'; k.tm = k.kind.aim * this.haste(); } return; }
      const K = k.kind; let vx, vy, sp = K.roam, tr = 1.6;
      if (L) {
        const n = nearPath(L.p, k.x, k.y, true); k.tx = n.x; k.ty = n.y;
        vx = n.x - k.x; vy = n.y - k.y; tr = 7;
        if (k.st === 'roam') { k.st = 'aim'; k.tm = K.aim * this.haste(); }
        if (k.st === 'aim') { sp = 8; if ((k.tm -= DT) <= 0) { k.st = 'charge'; this.emit('charge', { x: k.x, y: k.y }); } }
        else sp = Math.min(K.cap, Math.max(k.v, K.from + played * .7) + (K.acc + played * .7) * DT) * (this.has('guards') ? .975 : 1);
        if (k.st === 'charge' && n.d < 9) { this.snap(k, 'bite'); return; } // never without the warning first
      } else {
        k.w += DT * .7;
        vx = Math.cos(k.w) + (W / 2 - k.x) / 210; vy = Math.sin(k.w * .8) + (H / 2 - k.y) / 330;
        if (this.state === 'draw' && this.rope.length > 2 && this.t > this.calm) {
          const old = this.rope.filter(p => this.t - p.t > .3);
          if (old.length > 1 && nearPath(old, k.x, k.y, false).d < 9) { this.snap(k, 'bite'); return; }
        }
      }
      k.a += clamp(angDiff(k.a, Math.atan2(vy, vx)), -tr * DT, tr * DT);
      k.v = k.st === 'charge' ? sp : k.v + (sp - k.v) * .08;
      k.x += Math.cos(k.a) * k.v * DT; k.y += Math.sin(k.a) * k.v * DT;
    }
  }

  /* friend codes: 4 chars of seed + score + 1 check char, all base 36 */
  const chk = s => (hash('cinch' + s) % 36).toString(36);
  const Code = {
    seedMax: 36 ** 4,
    make(seed, score) { const s = seed.toString(36).padStart(4, '0') + Math.max(0, score | 0).toString(36); return (s + chk(s)).toUpperCase(); },
    read(c) {
      c = String(c).toLowerCase().replace(/[^a-z0-9]/g, '');
      if (c.length < 6 || c.length > 12 || chk(c.slice(0, -1)) !== c.slice(-1)) return null;
      return { seed: parseInt(c.slice(0, 4), 36), score: parseInt(c.slice(4, -1), 36) };
    }
  };
  root.Cinch = { Sim, DEEP, TRAITS, FUSE, TIERS, SPECIES, T: base, TWISTS, W, H, DT, rng32, hash, Code, inside, nearPath, area };
  if (typeof module !== 'undefined') module.exports = root.Cinch;
})(typeof window !== 'undefined' ? window : globalThis);
