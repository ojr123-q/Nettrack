/* All creatures, ropes and places are drawn in code from one shape: a rope strand, a band that swells and runs out to a point. */
(function (root) {
  'use strict';
  const INK = '#0a2a5e', MILK = '#fff8e3', CORAL = '#ff5a4e', SUN = '#ffb31a', PINK = '#ff9cc2', ORANGE = '#ff6b1f', WARN = '#d8ff2e', TAU = Math.PI * 2; // WARN belongs to the pike and to nothing else
  // water and bed are the two sea bands, deep is the edge band, pale is the water inside a loop
  const PONDS = [
    { id: 'lagoon', name: 'Morning', level: 1, sea: [150, .5, 0], mode: 1, water: '#0fa3b8', bed: '#18afbf', deep: '#0a6f9c', light: '#c4f5ea', pale: '#a5ece3', pad: '#0b86a6', glow: 1, bloom: '#ffb31a', air: '' },
    { id: 'blossom', name: 'Blossom', level: 3, sea: [112, .4, 0], mode: 2, water: '#2fb09c', bed: '#3dbaa5', deep: '#13757f', light: '#ffe6ee', pale: '#c2f0dc', pad: '#17868a', glow: .9, bloom: '#ff9cc2', air: 'petal' },
    { id: 'sunset', name: 'Sunset', level: 4, sea: [120, .5, 0], mode: 3, water: '#7a5cb4', bed: '#8767bd', deep: '#4a3590', light: '#ffc57a', pale: '#d9c8f5', pad: '#5b43a0', glow: .9, bloom: '#ffc57a', air: '' },
    { id: 'moonlit', name: 'Moonlit', level: 8, sea: [130, .6, 0], mode: 4, water: '#2c58b8', bed: '#3463c3', deep: '#1a2f84', light: '#e8efff', pale: '#a9c8f7', pad: '#22459d', glow: .8, bloom: '#e8efff', air: 'fly' },
    { id: 'print', name: 'Woodblock', level: 12, sea: [40, 1.35, 0], mode: 0, water: '#569fb4', bed: '#68adbd', deep: '#2a5c84', light: '#fff1cf', pale: '#e4ead2', pad: '#3a7898', glow: 0, bloom: '#f58a72', air: 'petal', print: true }
  ];
  // perk: extra coins at the end of a run, in percent. Never extra score, so friend codes and dailies stay fair
  const ROPES = [
    { id: 'classic', name: 'Basic', price: 0, perk: 0, a: '#fff8e3', b: '#ff6b1f' },
    { id: 'candy', style: 'twist', name: 'Twisted', price: 250, perk: 2, a: '#fff8e3', b: '#ff6f8f' },
    { id: 'kelp', style: 'vine', name: 'Forest', price: 750, perk: 4, a: '#7cc67a', b: '#1f7a56' },
    { id: 'tiger', style: 'steel', name: 'Reinforced', price: 1500, perk: 6, fat: 1.18, a: '#edf3f1', b: '#8fa5af' },
    { id: 'gold', style: 'chain', name: 'Golden', price: 4000, perk: 10, a: '#ffc73a', b: '#e8921c' },
    { id: 'prism', style: 'crystal', name: 'Diamond', price: 10000, perk: 14, a: '#eafbfa', b: '#3fa3c9' },
    { id: 'royal', style: 'royal', name: 'Royal', price: 25000, perk: 18, a: '#ffc73a', b: '#6b35a6' },
    { id: 'celestial', style: 'cosmic', live: true, name: 'Celestial', price: 75000, perk: 24, a: '#fff8e3', b: '#4463d6' },
    { id: 'infinity', style: 'infinity', live: true, name: 'Infinity', price: 150000, perk: 30, a: '#fff8e3', b: '#ff6ad5' }
  ];
  const RARITY = ['#c4f5ea', '#7fe0a8', '#6cc4ff', '#c79bff', '#ffb31a', '#ff8fd6'];
  const ell = (g, x, y, a, b, r) => { g.beginPath(); g.ellipse(x, y, a, b, r || 0, 0, TAU); g.fill(); };
  let now = 0; // seconds, set each frame; stands still for people who prefer less motion

  /* ---- spines: each body follows its own head, so turning bends the whole fish ---- */
  const N = 9, chains = new Map();
  function straight(x, y, a, len, wag, amp) {
    const p = [], c = Math.cos(a), s = Math.sin(a);
    for (let i = 0; i < N; i++) { const d = len * (.36 - i / (N - 1)), o = Math.sin(wag - i * .62) * amp * (i / N) ** 1.5; p.push({ x: x + c * d - s * o, y: y + s * d + c * o }); }
    return p;
  }
  function chain(key, x, y, a, len, wag, amp) {
    const hx = x + Math.cos(a) * len * .36, hy = y + Math.sin(a) * len * .36, seg = len / (N - 1);
    let c = chains.get(key);
    if (!c || Math.hypot(c[0].x - hx, c[0].y - hy) > 40) { c = straight(x, y, a, len, 0, 0); if (chains.size > 400) chains.clear(); chains.set(key, c); }
    c[0].x = hx; c[0].y = hy; let pa = a + Math.PI;
    for (let i = 1; i < N; i++) {
      let b = Math.atan2(c[i].y - c[i - 1].y, c[i].x - c[i - 1].x), d = b - pa; d = Math.atan2(Math.sin(d), Math.cos(d)); d = Math.max(-.23, Math.min(.23, d)); b = pa + d;
      c[i].x = c[i - 1].x + Math.cos(b) * seg; c[i].y = c[i - 1].y + Math.sin(b) * seg; pa = b;
    }
    return c.map((p, i) => { const q = c[Math.max(0, i - 1)], r = c[Math.min(N - 1, i + 1)], l = Math.hypot(r.x - q.x, r.y - q.y) || 1, o = Math.sin(wag - i * .62) * amp * (i / N) ** 1.5; return { x: p.x - (r.y - q.y) / l * o, y: p.y + (r.x - q.x) / l * o }; });
  }

  /* ---- outlines: written nose = +x, compiled once, then every control point is carried by the live spine ---- */
  const lerp = (a, b, t) => a + (b - a) * t;
  function parse(str) {
    const out = [], tk = str.match(/[MLQCZ]|-?[\d.]+/g); let sub, x = 0, y = 0, i = 0, cmd = 'M'; const n = () => +tk[i++];
    const add = (a, b, c, d, X, Y) => { sub.push([x, y, a, b, c, d, X, Y]); x = X; y = Y; };
    while (i < tk.length) {
      if (/[A-Z]/.test(tk[i])) cmd = tk[i++];
      if (cmd === 'M') { x = n(); y = n(); sub = []; sub.z = 0; out.push(sub); cmd = 'L'; }
      else if (cmd === 'L') { const X = n(), Y = n(); add(lerp(x, X, .33), lerp(y, Y, .33), lerp(x, X, .67), lerp(y, Y, .67), X, Y); }
      else if (cmd === 'Q') { const a = n(), b = n(), X = n(), Y = n(); add(lerp(x, a, 2 / 3), lerp(y, b, 2 / 3), lerp(X, a, 2 / 3), lerp(Y, b, 2 / 3), X, Y); }
      else add(n(), n(), n(), n(), n(), n());
    } return out;
  }
  const back = s => s.map(q => [q[6], q[7], q[4], q[5], q[2], q[3], q[0], q[1]]).reverse(), flip = s => s.map(q => q.map((v, i) => i % 2 ? -v : v));
  const wind = (s, z) => { let a = 0; for (const q of s) a += q[0] * q[3] - q[2] * q[1] + q[2] * q[5] - q[4] * q[3] + q[4] * q[7] - q[6] * q[5]; const o = z && a < 0 ? back(s) : s; o.z = z; return o; };
  const O = t => parse(t), S = t => parse(t).map(p => wind(p, 1)); // open lines, closed shapes
  const H = t => { const p = parse(t)[0]; return [wind(p.concat(back(flip(p))), 1)]; }; // half an outline, mirrored and closed
  const X = p => p.concat(p.map(q => wind(flip(q), q.z))), J = (...a) => [].concat(...a); // both sides; joined
  const disc = (x, y, r) => { const k = r * .5523; return S(`M${x + r} ${y} C${x + r} ${y + k} ${x + k} ${y + r} ${x} ${y + r} C${x - k} ${y + r} ${x - r} ${y + k} ${x - r} ${y} C${x - r} ${y - k} ${x - k} ${y - r} ${x} ${y - r} C${x + k} ${y - r} ${x + r} ${y - k} ${x + r} ${y}`); };
  // a strand across the body: centre, width, sweep, half height, and how wide its ends stay
  const cross = (x, w, sw, h, e = .3) => S(`M${x - sw - w * e / 2} ${-h} Q${x + sw - w / 2 + w * (e - 1) * .5} 0 ${x - sw - w * e / 2} ${h} L${x - sw + w * e / 2} ${h} Q${x + sw + w / 2 - w * (e - 1) * .5} 0 ${x - sw + w * e / 2} ${-h}`);
  const KOI = H('M-24 0 C-14 3 -4 12.5 13 12.5 C27 12.5 37 9 37 0'), KFIN = J(X(S('M18 11 C18 20 12 27 0 28 C1 22 1 16 4 10')), X(S('M-18 .8 C-25 2 -28 15 -39 18 C-42 12 -36 4 -18 .8'))), KWH = X(O('M34 5 C40 7 43 12 42 18'));
  const PATCH = J(S('M31 -14 C27 -5 31 2 27 4 C22 6 20 0 18 1 C15 4 19 9 17 14 L26 15 C27 9 38 6 38 -14'), S('M20 -32 C10 -18 15 -10 11 -3 C8 2 2 -1 1 -5 C0 -12 6 -18 5 -30'), S('M12 30 C10 18 9 10 5 6 C1 3 -5 5 -5 9 L-3 30'), S('M-7 -12 C-5 -4 -8 1 -13 2 C-18 3 -18 -2 -17 -10'), X(S('M-26 2 C-28 8 -30 12 -34 18 L-28 18 C-25 12 -22 6 -20 1')));
  /* e: nose and tail. n: fins, b: body, m: marks [shape, colour key], ln: drawn lines, wh: whiskers, top: over everything, y: eye [x, y, size] */
  const SHAPE = {
    goldfish: { e: [28, -35], b: H('M-10 0 C-6 9 1 16 11 16 C21 16 28 9 28 0'), n: J(X(S('M-5 3 C-14 5 -12 18 -22 25 C-31 25 -34 15 -28 10 C-22 5 -14 3 -5 3')), H('M-10 0 C-16 1 -24 4.5 -33 4 C-35 2 -35 1 -35 0'), X(S('M10 13 C9 20 3 25 -5 25 C-3 20 -1 15 1 11'))), m: [[J(X(S('M-12 1 C-19 6 -17 16 -25 27 L-31 27 C-24 16 -25 8 -17 1')), X(S('M-20 2 C-28 7 -27 14 -36 21 L-38 14 C-31 11 -30 6 -25 1')), X(S('M9 13 C7 19 2 23 -5 26 L-6 21 C0 19 4 16 5 12'))), 'p'], [J(S('M27 -7 C19 -5 19 5 27 7 L31 0')), 'q']], y: [19, 10.5, 4] },
    shiner: { e: [29, -29], b: H('M-18 0 C-10 3 0 7 11 6.6 C20 6 25 3 29 0'), n: J(H('M-14 0 C-19 1 -22 8 -29 13 C-29 6 -26 2 -22 0'), X(S('M5 4 C1 10 -5 14 -13 14 C-9 10 -6 7 -4 3'))), m: [[H('M-20 0 C-8 1 4 2.9 13 2.7 C20 2.3 25 1 29 0'), 'p']], y: [17, 5.4, 3.1, 2] },
    lemon: { e: [26, -29], b: H('M-14 0 C-8 6 0 11.5 9 10.5 C18 9 25 5 26 0'), n: J(X(S('M-12 .5 C-17 2 -21 9 -28 12 C-29 5 -24 1 -12 0')), X(S('M2 8 C-2 16 -9 19 -17 18 C-12 13 -9 8 -6 4'))), m: [[H('M-13 0 C-5 1.5 3 4.4 11 4 C17 3.4 20 1 22 0'), 'p'], [X(S('M-19 0 C-22 5 -23 9 -28 15 L-34 12 C-28 7 -26 3 -25 0')), 'q']], y: [18, 6.6, 3.2] },
    sunfish: { e: [22, -28], b: disc(4, 0, 17.5), n: J(X(S('M4 15 C3 24 -5 31 -14 31 C-16 24 -14 15 -8 8')), H('M-8 0 L-9 12 C-15 12 -19 13 -23 12 C-22 9 -26 8 -26 5 C-28 4 -28 2 -27 0')), m: [[J(...Array.from({ length: 9 }, (_, i) => { const a = i * TAU / 9 + .35, c = Math.cos(a), n = Math.sin(a), P = (l, w) => `${(3 + c * l - n * w).toFixed(2)} ${(n * l + c * w).toFixed(2)}`; return S(`M${P(6, 0)} Q${P(12, 3.4)} ${P(19, 0)} Q${P(12, -3.4)} ${P(6, 0)}`); }), disc(3, 0, 3.6)), 'p'], [X(S('M-15 0 C-16 5 -17 9 -18 14 L-23 14 C-22 9 -21 4 -21 0')), 'p']], y: [16, 9.5, 3.5] },
    minnow: { e: [24, -26], b: H('M-17 0 C-8 3 0 8 9 8 C17 8 23 5 24 0'), n: J(H('M-14 0 C-18 1 -20 7 -26 8.5 C-26 4 -25 2 -23 0'), X(S('M4 6 C2 11 -3 13 -9 12 C-6 9 -4 7 -3 4'))), m: [[H('M-20 0 C-8 1 0 3.6 10 3 C16 2.6 20 1 25 0'), 'p']], y: [15, 6.4, 3.5, 3] },
    bluegill: { e: [27, -30], b: J(H('M-14 0 L-12 4 C-8 8 -12 12 -19 16 C-12 16 -6 14 -2 11 C0 14 -4 18 -10 22 C0 22 7 17 11 12 C18 10 25 6 27 0')), n: H('M-14 0 C-16 5 -21 10 -30 14 C-30 8 -28 4 -24 0'), m: [[J(H('M16 0 C14 8 2 18 -10 23 L-6 25 C10 20 20 10 23 0'), H('M4 0 C2 7 -10 14 -20 17 L-14 18 C-2 16 9 8 11 0'), H('M-7.5 0 C-9 4 -12 7 -15 9 L-8 11 C-4 8 -1 4 -1 0'), H('M-23 0 C-25 5 -28 9 -34 14 L-24 13 C-20 9 -18 4 -17 0')), 'p']], y: [19.5, 7, 3.3, 1] },
    barb: { e: [25, -29], b: H('M-14 0 C-12 7 -10 15 -17 25 C-3 24 9 17 17 11 C23 7 25 4 25 0'), n: X(S('M-13 1 C-17 3 -20 10 -29 11 C-28 6 -24 1 -13 1')), m: [[J(cross(13, 4.6, 5, 16, .7), cross(4, 5, 6, 24, .7), cross(-5, 4.6, 6, 28, .7)), 'p']], y: [19.5, 6.5, 3.2] },
    gourami: { e: [28, -29], b: H('M-14 0 C-12 8 -4 15.5 6 15.5 C15 15.5 20 10 23 5 C27 6 28.5 2.6 27 0'), n: J(X(S('M4 13 C0 21 -8 25 -19 24 C-12 18 -10 12 -10 6')), H('M-10 0 C-16 3 -20 10 -27 10 C-29 5 -28 2 -27 0')), wh: X(O('M13 13 C11 22 4 28 -6 30')), m: [[J(X(S('M14 17 C10 8 -2 5 -16 7 L-16 11.5 C-5 10 2 12 6 19')), H('M21.5 0 C22 3 23 6 27 8 L31 5 L31 0')), 'p']], y: [17, 8.4, 3.4, 4] },
    carp: { e: [33, -37], b: H('M-20 0 C-12 4 -4 14 10 14 C23 14 32 9 33 0'), n: J(X(S('M-17 .5 C-24 2 -28 12 -37 14 C-37 7 -32 2 -17 .5')), X(S('M14 12 C13 20 6 25 -4 25 C0 20 1 15 4 10'))), wh: X(O('M31 5 C36 8 37 13 34 17')), m: [[J(cross(14, 3, -4, 18, .5), cross(6, 3, -4, 18, .5), cross(-2, 3, -4, 16, .5), cross(-10, 3, -3, 12, .5)), 'p']], y: [24, 9.4, 3.3, 1] },
    perch: { e: [29, -31], b: H('M-18 0 C-10 4 -2 11.5 9 11.5 C19 11.5 28 6 29 0'), n: J(X(S('M-15 .5 C-21 2 -24 9 -31 11 C-31 5 -28 1 -15 .5')), X(S('M13 9 C13 17 7 22 -2 22 C1 17 2 13 3 9')), X(S('M-4 8 C-7 14 -12 16 -18 15 C-15 11 -13 8 -11 4'))), m: [[J(cross(12, 2.4, 1, 13, 2.4), cross(4, 2.4, 1, 13, 2.4), cross(-4, 2.4, 1, 12, 2.2), cross(-11, 2, 1, 8, 2)), 'p']], y: [20, 7, 3.2] },
    catfish: { e: [32, -39], b: H('M-24 0 C-14 3 -4 7 8 10 C18 15 30 12 32 0'), n: J(H('M-20 0 C-26 3 -30 9 -38 9 C-40 5 -40 2 -39 0'), X(S('M14 11 C15 20 9 26 -1 28 C1 22 1 16 3 8'))), wh: X(J(O('M28 6 C35 12 35 22 27 28'), O('M30 3 C38 5 42 10 41 17'))), m: [[X(J(disc(13, 5.5, 2.7), disc(4, 3, 2.4), disc(-4, 4, 2), disc(-12, 1.6, 1.7), disc(6, 20, 2), disc(21, 3, 1.8))), 'p']], y: [24, 9.6, 2.7, 3] },
    betta: { e: [26, -42], b: H('M-10 0 C-4 3 4 6.6 12 6.6 C20 6.6 25 3 26 0'), n: J(H('M-4 0 C-12 7 -14 22 -30 28 C-37 23 -35 17 -41 13 C-38 7 -42 3 -40 0'), X(S('M8 5 C6 16 -4 24 -18 26 C-12 18 -10 10 -8 3'))), m: [[J(X(S('M-12 2 C-20 7 -24 17 -33 27 L-38 21 C-29 14 -25 6 -16 1')), H('M-18 0 C-26 2 -34 5 -43 6 L-43 0'), X(S('M4 6 C1 14 -5 20 -13 26 L-18 24 C-9 17 -4 11 -1 5'))), 'p'], [H('M-8 0 C0 1.5 6 3 13 2.6 C18 2.2 21 1 23 0'), 'q']], y: [18.5, 5.4, 2.9, 4] },
    piranha: { e: [29, -28], b: H('M-14 0 C-12 8 -4 16.5 8 16.5 C18 16.5 25 12 27 6 C28 3 27 1 26 0'), n: J(X(S('M-11 .5 C-17 2 -20 11 -28 13 C-28 6 -24 1 -11 .5')), X(S('M6 14 C4 23 -4 26 -13 24 C-7 19 -5 15 -4 10'))), m: [[H('M-16 0 C-6 9 6 10 15 6 C18 4 19 2 20 0'), 'q']], top: [S('M22 9.5 L30.5 7.5 L25 4.8 L31 2.6 L25 0 L31 -2.6 L25 -4.8 L30.5 -7.5 L22 -9.5 C24 -4 24 4 22 9.5'), 'p'], y: [17.5, 11, 3.2, 5] },
    angel: { e: [25, -27], b: H('M-12 0 C-8 8 0 14 8 13 C16 12 23 6 25 0'), n: J(X(S('M12 11 C10 24 -5 33 -21 35 C-14 26 -10 16 -8 6')), H('M-9 0 C-15 2 -20 8 -27 8 C-26 4 -25 2 -25 0')), m: [[J(cross(14, 3.8, 3, 15, .8), cross(3, 5, 9, 40, .6), cross(-17, 3, 1, 12, .9)), 'p']], y: [19, 6.6, 2.9, 3] },
    koi: { e: [37, -40], b: KOI, n: KFIN, wh: KWH, m: [[PATCH, 'p']], y: [27, 9, 3.4] },
    goldkoi: { e: [37, -40], b: KOI, n: KFIN, wh: KWH, m: [[J(cross(17, 3, -4, 18, .5), cross(8, 3, -4, 18, .5), cross(-1, 3, -4, 16, .5), cross(-10, 2.6, -3, 12, .5), X(S('M-27 2 C-29 8 -31 12 -35 18 L-30 18 C-26 12 -24 6 -22 1'))), 'p']], y: [27, 9, 3.4] },
    trout: { e: [36, -39], b: H('M-26 0 C-14 3 -2 10.5 12 10.5 C26 10.5 35 6 36 0'), n: J(X(S('M-22 .5 C-28 2 -31 10 -39 12 C-38 6 -35 1 -22 .5')), X(S('M16 9 C16 16 9 21 0 21 C3 17 4 13 5 8')), X(S('M-6 7 C-8 12 -13 15 -19 14 C-16 11 -15 8 -14 4'))), m: [[H('M-26 0 C-10 1.6 8 3.6 20 3 C28 2 32 1 34 0'), 'p'], [X(J(disc(15, 6.6, 1.5), disc(8, 7, 1.7), disc(1, 6.4, 1.5), disc(-6, 5, 1.4), disc(-13, 3.5, 1.2))), 'q']], y: [26, 6.4, 3, 2] },
    lion: { e: [30, -33], b: H('M-22 0 C-12 2 -4 11 10 11 C22 11 30 7 30 0'), n: J(H('M-16 0 C-19 2 -23 7 -28 8 C-31 6 -33 2 -33 0'), X(S('M18 8 C22 18 17 28 5 32 C8 24 8 16 9 9')), X(S('M8 9 C10 19 3 27 -10 29 C-5 22 -3 15 -2 8')), X(S('M-3 7 C-3 15 -11 21 -23 21 C-17 16 -14 10 -12 4'))), m: [[J(cross(17, 3.4, 1.5, 10, .9), cross(8, 4, 1.5, 11, .9), cross(-2, 3.6, 1.5, 9, .9), X(S('M22 14 C18 17 12 17 6 14 L6 19 C12 22 18 22 24 19')), X(S('M12 15 C7 17 1 17 -5 13 L-7 18 C0 22 7 22 13 20')), X(S('M-1 12 C-6 13 -11 12 -15 9 L-18 13 C-13 17 -7 18 -1 17'))), 'p']], y: [22.5, 8.4, 3.2, 1] },
    eel: { e: [43, -47], b: H('M-42 0 C-30 3 -10 5 10 5.2 C24 5.5 32 6.4 36 5.4 C41 4 43 2 43 0'), n: H('M-46 0 C-36 6 -20 9.6 0 9 C8 8.6 12 6 16 4 L16 0'), ln: [[O('M28 0 L22.5 -4.4 L16 4.4 L9.5 -4.4 L3 4.4 L-3.500 -4 L-10 4 L-16.5 -3.6 L-23 3.4 L-29 -2.4 L-36 0'), 2.8, 'p', 1]], y: [35, 4.6, 2.7, 3] },
    sword: { e: [54, -38], b: H('M-26 0 C-14 3 -4 9 10 9 C20 9 26 5 30 2.4 L54 .9 L54 0'), n: J(X(S('M-23 .5 C-28 5 -30 14 -38 20 C-38 11 -34 3 -29 0')), X(S('M10 8 C8 16 0 22 -12 23 C-5 17 -3 12 -3 6'))), m: [[H('M-26 0 C-8 1 4 4.2 14 3.8 C22 3 26 1 30 0'), 'p']], y: [21, 6.2, 3, 2] },
    mandarin: { e: [28, -33], b: H('M-14 0 C-8 6 0 12 10 12 C20 12 27 7 28 0'), n: J(X(S('M14 10 C18 20 10 29 -2 29 C-8 25 -6 16 -2 9')), H('M-11 0 C-16 5 -20 12 -30 12 C-33 8 -33 4 -33 0')), m: [[J(X(S('M23 3 C15 10 7 2 -1 6 C-5 8 -9 5 -13 2 L-13 5.5 C-8 10 -4 10.5 0 9 C6 6 14 14 24 7')), H('M-6 0 C2 .6 8 3 14 0'), X(S('M14 16 C8 20 2 19 -5 15 L-6 19 C1 24 9 24 14 21')), X(S('M-20 0 C-21 4 -23 8 -25 13 L-29 13 C-27 8 -25 4 -25 0'))), 'p']], y: [20.5, 7.8, 3.4, 4] },
    arowana: { e: [44, -47], b: H('M-30 0 C-18 5 -4 9 12 9 C26 9 38 7 42 3.4 C44 2 44 1 44 0'), n: J(H('M-26 0 C-32 4 -36 10 -44 10 C-47 6 -47 3 -46 0'), X(S('M-2 8 C-8 15 -20 18 -32 15 C-26 11 -22 8 -20 4')), X(S('M24 8 C23 18 14 25 2 26 C8 19 9 14 11 8'))), wh: X(O('M42 2.5 C48 4 51 7 52 12')), m: [[J(...[22, 14, 6, -2, -10, -18].map(x => cross(x, 3.6, -4, 11, .6))), 'p']], y: [34, 6.4, 3, 2] },
    oarfish: { e: [48, -50], b: H('M-50 0 C-30 2.6 0 4.8 26 5.2 C40 5.6 47 4 48 0'), n: H('M-42 0 C-36 9 -30 4 -24 9.5 C-18 4 -12 10.5 -6 5 C0 11.5 6 5 12 10.5 C18 5 24 10 30 4 L30 0'), wh: X(O('M39 4 C36 13 28 19 18 20')), m: [[J(...[26, 17, 8, -1, -10, -19, -28].map((x, i) => disc(x, 0, 2 - i * .13))), 'p']], y: [40, 4.6, 2.8, 1] },
    dragon: { e: [46, -46], b: H('M-34 0 C-14 4 0 7.5 14 7 C20 6.5 22 11.5 28 11.5 C34 11.5 35 6.5 41 6.5 C46 6 46 2 46 0'), n: J(X(S('M-20 .8 C-30 0 -30 14 -46 13 C-42 8 -40 1 -20 .8')), X(S('M20 7 C20 20 8 28 -8 27 C0 20 2 14 2 6')), X(S('M-8 5 C-10 12 -18 17 -28 16 C-22 11 -20 8 -19 3'))), wh: X(O('M42 6 C50 9 51 18 45 23')), m: [[J(...[20, 9, -2, -13, -24].map(x => S(`M${x + 6} -11 L${x + 1} -11 C${x - 2} -3 ${x - 3} 3 ${x - 8} 11 L${x - 3} 11 C${x + 2} 3 ${x + 3} -3 ${x + 6} -11`))), 'p'], [X(J(S('M15 12 C11 20 3 25 -6 27 L-2 19 C4 17 8 14 11 9'), S('M-30 4 C-33 9 -38 12 -46 13 L-41 7 C-37 6 -33 3 -30 1'))), 'q']], top: [X(S('M31 9.5 C30 15 25 19 17 19 C21 15 24 12 25 8.500')), 'q'], y: [32, 7.6, 3.4, 5] },
    celestial: { e: [37, -47], b: KOI, n: J(X(S('M-18 .8 C-26 3 -28 20 -46 24 C-50 14 -44 4 -18 .8')), X(S('M18 11 C20 24 10 33 -6 34 C0 26 2 18 4 10')), H('M-20 0 C-30 1 -38 4 -47 3 L-46 0')), wh: KWH, m: [[J(disc(17, 0, 5), disc(5, 0, 4.2), disc(-5, 0, 3.3), disc(-13, 0, 2.4), X(S('M-28 4 C-33 10 -38 16 -45 21 L-48 15 C-41 12 -36 7 -31 2')), X(S('M12 16 C10 23 4 28 -3 33 L-7 30 C1 25 5 20 7 14'))), 'p'], [J(disc(19.4, -1.400, 4.200), disc(6.6, -1, 3), disc(-4.4, 0, 1.6)), 'c']], y: [28, 9, 3.2] },
    leviathan: { e: [43, -55], b: H('M-34 0 C-22 3 -8 9 10 11 C24 13 38 12 42 5 C43 3 43 1 42 0'), n: J(X(S('M22 11 C20 26 4 36 -14 36 C-6 28 -4 20 0 9')), X(S('M-6 7 C-10 16 -22 22 -34 21 C-26 16 -22 10 -20 3')), X(S('M-30 .5 C-38 3 -42 16 -54 18 C-56 9 -48 2 -30 .5'))), m: [[J(...[19, 10, 1, -8, -17, -25].map(x => cross(x, 2.8, 4, 9.500, .2)), X(S('M17 16 C13 25 2 31 -10 35 L-5 30 C5 26 11 21 13 13'))), 'p']], top: [X(S('M34 10 C36 16 33 22 26 25 C28 20 28 15 27 11')), 'p'], y: [31, 7.6, 3.6, 5] }
  };
  /* one look per species. Each colour family stays one colour, because matching colours pays double. size and tail keep every fish exactly as long as it was */
  const long = (size, tail, extra) => (47 * size + 5 + 18 * (tail || 1) + (extra || 0)) / 47;
  const LOOKS = {
    goldfish: { c: '#ff6b1f', p: MILK, q: '#ffa24a', f: '#ff8a3d', len: long(.86, 1.35) }, shiner: { c: '#e2322c', p: MILK, len: long(1) }, lemon: { c: '#ffe04a', p: MILK, q: '#ff9a1f', len: long(.92) }, sunfish: { c: '#ffc21a', p: '#ee6a12', f: '#ffd65c', len: long(.84) },
    minnow: { c: MILK, p: INK, len: long(1) }, bluegill: { c: '#c9e9fa', p: '#1f6fb8', len: long(.86) }, barb: { c: '#ff9cc2', p: '#b3246b', len: long(1) }, gourami: { c: '#ffc9de', p: '#e0447f', len: long(.9) },
    carp: { c: '#d9502b', p: '#8a2217', f: '#f07a45', len: long(1.05) }, perch: { c: '#f7c82f', p: INK, f: '#ff7a2b', len: long(1) }, catfish: { c: '#a8c6e0', p: INK, f: '#86a9cc', len: long(1.05) }, betta: { c: '#d43f9e', p: '#ff9ad8', q: '#7a1f6e', f: '#a82f96', len: long(1, 1.75) },
    piranha: { c: '#c8202e', p: MILK, q: INK, f: '#e8503f', len: long(.92) }, angel: { c: '#fff0a0', p: INK, f: '#ffe06a', len: long(.8) }, koi: { c: MILK, p: '#f04a33', len: long(1) }, trout: { c: '#f9a3be', p: '#c2397a', q: INK, len: long(1.08) },
    lion: { c: '#ef4a35', p: MILK, f: '#e23a2c', len: long(.95) }, eel: { c: '#ffd21f', p: INK, f: '#ff9a1f', len: long(1.5, .6) }, sword: { c: '#4f90de', p: MILK, f: '#1f4fa8', len: long(1.12, 1.2, 16) }, mandarin: { c: '#8e44db', p: '#ffb3ec', f: '#d45fd6', len: long(.95) },
    goldkoi: { c: '#ffb81a', p: '#fff0b0', f: '#ffd35c', len: long(1) }, arowana: { c: '#ff9a1a', p: '#ffe9a0', f: '#f2561c', len: long(1.25, 1.1) }, oarfish: { c: MILK, p: '#2f78c9', f: CORAL, len: long(1.95, .6) }, dragon: { c: '#1b2c78', p: '#ff7a24', q: '#ffcf4a', f: '#e8431f', len: long(1.3, 1.5), eye: '#ffcf4a' },
    celestial: { c: '#3b2e9c', p: MILK, f: '#a992ff', len: long(1.12, 1.8) }, leviathan: { c: '#0b2f42', p: '#7cf5e0', f: '#14606c', len: long(1.35, 1.6), eye: '#7cf5e0' }
  };
  for (const id in LOOKS) LOOKS[id].sh = id;
  // the five plain families, used before a species is known
  const KINDS = ['goldfish', 'sunfish', 'minnow', 'barb', 'goldkoi'].map(id => LOOKS[id]);

  /* ---- pose: nine spine points, smoothed, then read by distance from the nose ---- */
  const M = 24, TX = new Float64Array(M + 1), TY = new Float64Array(M + 1), NX = new Float64Array(M + 1), NY = new Float64Array(M + 1); let nose = 0, span = 1, sc = 1, RX = 0, RY = 0;
  function pose(p, e, scale) {
    const n = p.length - 1; nose = e[0]; span = e[0] - e[1]; sc = scale;
    for (let i = 0; i <= M; i++) { const q = i / M * n, j = Math.min(n - 1, q | 0), t = q - j, a = p[Math.max(0, j - 1)], b = p[j], c = p[j + 1], d = p[Math.min(n, j + 2)], t2 = t * t, t3 = t2 * t; TX[i] = .5 * (2 * b.x + (c.x - a.x) * t + (2 * a.x - 5 * b.x + 4 * c.x - d.x) * t2 + (3 * b.x - a.x - 3 * c.x + d.x) * t3); TY[i] = .5 * (2 * b.y + (c.y - a.y) * t + (2 * a.y - 5 * b.y + 4 * c.y - d.y) * t2 + (3 * b.y - a.y - 3 * c.y + d.y) * t3); }
    for (let i = 0; i <= M; i++) { const u = Math.max(0, i - 1), v = Math.min(M, i + 1), dx = TX[u] - TX[v], dy = TY[u] - TY[v], l = Math.hypot(dx, dy) || 1; NX[i] = dx / l; NY[i] = dy / l; }
  }
  function at(u, v) { const q = (nose - u) / span * M, i = q < 0 ? 0 : q >= M ? M - 1 : q | 0, f = q - i, t = f < 0 ? 0 : f > 1 ? 1 : f, c = NX[i] + (NX[i + 1] - NX[i]) * t, n = NY[i] + (NY[i + 1] - NY[i]) * t; RX = TX[i] + (TX[i + 1] - TX[i]) * f - n * v * sc; RY = TY[i] + (TY[i + 1] - TY[i]) * f + c * v * sc; }
  function trace(g, sh) { for (const s of sh) { at(s[0][0], s[0][1]); g.moveTo(RX, RY); for (const q of s) { at(q[2], q[3]); const a = RX, b = RY; at(q[4], q[5]); const c = RX, d = RY; at(q[6], q[7]); g.bezierCurveTo(a, b, c, d, RX, RY); } if (s.z) g.closePath(); } }
  const shape = sh => { const q = new Path2D(); trace(q, sh); return q; };
  const koiLen = s => 47 * s, longOf = (s, k) => koiLen(s) * (k.len || 1), formOf = k => SHAPE[k.sh] || SHAPE.goldfish;
  function ready(p, s, k) { const f = formOf(k); pose(p, f.e, longOf(s, k) / (f.e[0] - f.e[1])); if (!p.fins) { p.fins = shape(f.n); p.body = shape(f.b); } return f; }
  const dots = (g, y, c, r, du) => { g.fillStyle = c; g.beginPath(); for (const k of [1, -1]) { at(y[0] + du, y[1] * k); g.moveTo(RX + r * sc, RY); g.arc(RX, RY, r * sc, 0, TAU); } g.fill(); };
  /* a face. y: [forward, out, size, kind], kind: 1 sleepy, 2 looks ahead, 3 a bead, 4 all pupil, 5 cross.
     p.look is a point to watch, p.mood 1 alarmed or 2 content, p.shut closes the lids */
  const EX = [0, 0], EY = [0, 0];
  function face(g, f, c, skin, p) {
    const y = f.y, t = y[3] || 0, m = p.mood || 0, r = y[2] * (m === 1 ? 1.24 : 1.12), R = r * sc; at(y[0] + 1, 0); const hx = RX, hy = RY; at(y[0], 0); const head = Math.atan2(hy - RY, hx - RX);
    for (let i = 0; i < 2; i++) { at(y[0], y[1] * (i ? -1 : 1)); EX[i] = RX; EY[i] = RY; }
    const spots = (col, q, dx, dy) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 2; i++) { const x = EX[i] + dx[i], z = EY[i] + dy[i]; g.moveTo(x + q, z); g.arc(x, z, q, 0, TAU); } g.fill(); }, O = [0, 0];
    spots(INK, R + 1.15 * sc, O, O); spots(c, R, O, O);
    const px = [], py = [], far = R * (t === 3 ? .1 : t === 4 ? .16 : m === 1 ? .34 : .36); for (let i = 0; i < 2; i++) { const a = p.look ? Math.atan2(p.look.y - EY[i], p.look.x - EX[i]) : head + (i ? .5 : -.5) * (t === 2 ? 0 : .5); px[i] = Math.cos(a) * far; py[i] = Math.sin(a) * far; }
    spots(INK, R * (t === 4 ? .8 : m === 1 ? .46 : t === 3 ? .7 : .62), px, py);
    spots(MILK, R * .23, [px[0] - R * .2, px[1] - R * .2], [py[0] - R * .24, py[1] - R * .24]); // the light is always top left
    const lid = p.shut ? 1 : m === 1 ? 0 : m === 2 ? .46 : t === 1 ? .44 : t === 5 ? .36 : t === 3 ? 0 : t === 2 ? .2 : t === 4 ? .22 : .26;
    if (lid) { // a lid in the fish's own colour, with one dark lash line
      const w = lid >= 1 ? Math.PI : Math.acos(1 - 2 * lid), q = R + .3 * sc; g.fillStyle = skin; g.beginPath(); const T = []; for (let i = 0; i < 2; i++) { const a = head + Math.PI + (i ? -1 : 1) * (t === 5 ? .62 : t === 1 || m === 2 ? -.22 : 0); T.push(a); g.moveTo(EX[i] + Math.cos(a - w) * q, EY[i] + Math.sin(a - w) * q); g.arc(EX[i], EY[i], q, a - w, a + w); g.closePath(); } g.fill();
      g.strokeStyle = INK; g.lineWidth = 1.5 * sc; g.beginPath(); for (let i = 0; i < 2; i++) { const a = T[i], v = lid >= 1 ? 1.571 : w; g.moveTo(EX[i] + Math.cos(a - v) * q, EY[i] + Math.sin(a - v) * q); if (lid >= 1) g.quadraticCurveTo(EX[i] + Math.cos(head) * R * .7, EY[i] + Math.sin(head) * R * .7, EX[i] + Math.cos(a + v) * q, EY[i] + Math.sin(a + v) * q); else g.lineTo(EX[i] + Math.cos(a + v) * q, EY[i] + Math.sin(a + v) * q); } g.stroke();
    }
    if (f.top) return; const n = Math.min(f.e[0] - y[0], 13), u = y[0] + n * .5, v = Math.min(y[1] * .5, 3.4); if (n < 5) return; // a mouth: a small smile, flat when cross, round when frightened
    if (m === 1) { at(u + .6, 0); g.fillStyle = INK; g.beginPath(); g.arc(RX, RY, 1.7 * sc, 0, TAU); g.fill(); return; }
    const b = t === 5 ? -2.2 : t === 1 ? 1.2 : m === 2 ? 3.4 : 2.4; at(u - b * .3, v); g.strokeStyle = INK; g.lineWidth = 1.45 * sc; g.beginPath(); g.moveTo(RX, RY); at(u + b, 0); const a = RX, d = RY; at(u - b * .3, -v); g.quadraticCurveTo(a, d, RX, RY); g.stroke();
  }
  function koi(g, p, s, k, wag, ink, scales) {
    const f = ready(p, s, k), col = q => q === 'c' ? k.c : q === 'q' ? k.q || INK : k.p, w = Math.max(p.rim && !p.wide ? 2.6 : 3.6, Math.min(8, 4.6 * sc)); g.save(); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = INK;
    if (f.wh) { const q = shape(f.wh); g.lineWidth = w; g.stroke(q); g.strokeStyle = k.f || k.c; g.lineWidth = 2 * sc; g.stroke(q); g.strokeStyle = INK; }
    if (p.rim) { g.strokeStyle = p.rim; g.lineWidth = w + (p.wide ? 6 : 3.4); g.stroke(p.fins); g.stroke(p.body); g.strokeStyle = INK; } // in a full loop a pale edge keeps every fish its own shape
    g.lineWidth = w; g.stroke(p.fins); g.fillStyle = k.f || k.c; g.fill(p.fins); g.lineWidth = w * .62; g.stroke(p.body); g.fillStyle = k.c; g.fill(p.body);
    if (f.m || f.ln) {
      const all = new Path2D(p.fins); all.addPath(p.body); g.save(); g.clip(all);
      for (const m of f.m || []) { g.fillStyle = col(m[1]); g.beginPath(); trace(g, m[0]); g.fill(); }
      for (const m of f.ln || []) { g.strokeStyle = col(m[2]); g.lineWidth = m[1] * sc; if (m[3]) g.lineJoin = 'miter'; g.beginPath(); trace(g, m[0]); g.stroke(); }
      g.restore(); g.strokeStyle = INK;
    }
    if (f.top) { const q = shape(f.top[0]); g.lineWidth = 2 * sc; g.stroke(q); g.fillStyle = col(f.top[1]); g.fill(q); }
    face(g, f, k.eye || MILK, k.c, p);
    if (k.crown) { const y = f.y, q = shape(S(`M${y[0] - 5} -7 L${y[0] - 12} -9.500 L${y[0] - 9} -4 L${y[0] - 14.5} 0 L${y[0] - 9} 4 L${y[0] - 12} 9.500 L${y[0] - 5} 7`)); g.lineWidth = 3 * sc; g.stroke(q); g.fillStyle = SUN; g.fill(q); }
    g.restore();
  }
  const girth = k => { const f = formOf(k); let m = 0; for (const h of [f.b, f.n]) for (const q of h) for (const c of q) m = Math.max(m, Math.abs(c[1]), Math.abs(c[7]), (Math.abs(c[3]) + Math.abs(c[5])) / 2); return m / (f.e[0] - f.e[1]); }; // half height for each unit of length
  function shadow(g, p, s, k) { ready(p, s, k); g.save(); g.translate(4 * sc, 7 * sc); g.fillStyle = 'rgba(10,42,94,.24)'; g.fill(p.fins); g.fill(p.body); g.restore(); }
  const fish = (g, x, y, a, s, k, wag) => koi(g, straight(x, y, a, longOf(s, k), wag, 6 * s), s, k, wag);
  const mix = (a, b, q) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.substr(i, 2), 16) * (1 - q) + parseInt(b.substr(i, 2), 16) * q).toString(16).padStart(2, '0')).join('');

  /* ---- the pike: near black, one lime line, and jaws that open as it comes ---- */
  const PTAIL = X(S('M-38 1 C-46 4 -52 16 -65 19 C-63 10 -56 3 -38 1')), PFIN = X(S('M-14 11 C-18 20 -28 25 -41 25 C-36 18 -35 12 -35 5')), PZIG = O('M9 0 L4 -7 L-3 7 L-10 -6.500 L-17 6 L-24 -5 L-31 4 L-38 -2.500 L-46 0');
  const JAW = [0, 1, 2, 3, 4].map(i => { const o = .22 + i * .195, y = (u, v) => `${u} ${(v * o).toFixed(2)}`, tip = 4 + 8 * o; return { // one drawing per step of the bite
    b: H(`M31 0 C${y(40, 2)} ${y(50, 6)} ${y(61, 12)} C57 ${tip + 5} 43 17 32 16 C12 16 -14 12 -44 3 L-46 0`),
    gum: X(S(`M19 0 C${y(30, 2.4)} ${y(46, 8)} ${y(60, 13)} L${53} ${(12.5 * o + 3.4).toFixed(2)} L${49.5} ${(9.5 * o + 1).toFixed(2)} L${45} ${(10 * o + 4.4).toFixed(2)} L${41.5} ${(7 * o + 1).toFixed(2)} L${37} ${(7 * o + 4.8).toFixed(2)} L${33.5} ${(4.6 * o + 1.4).toFixed(2)} L${28.5} ${(4 * o + 4.6).toFixed(2)} L26 3`)) }; });
  function pike(g, p, wag, mode, bite) {
    const hot = mode !== 'roam', j = JAW[Math.max(hot ? 1 : 0, Math.min(4, Math.round((bite || 0) * 4)))], q = p.slice(); for (let i = 0; i < 3; i++) { const a = q[q.length - 2], b = q[q.length - 1], c = q[q.length - 3], t = Math.atan2(b.y - a.y, b.x - a.x), d = t - Math.atan2(a.y - c.y, a.x - c.x), l = Math.hypot(b.x - a.x, b.y - a.y), r = t + Math.atan2(Math.sin(d), Math.cos(d)) * .8; q.push({ x: b.x + Math.cos(r) * l, y: b.y + Math.sin(r) * l }); }
    const L = 11 * Math.hypot(p[1].x - p[0].x, p[1].y - p[0].y); pose(q, [54, 54 - L / 1.08], 1.08); const fins = shape(J(PTAIL, PFIN)), body = shape(j.b);
    g.save(); g.lineJoin = g.lineCap = 'round'; g.save(); g.translate(7, 13); g.fillStyle = 'rgba(10,42,94,.3)'; g.fill(fins); g.fill(body); g.restore();
    g.strokeStyle = hot ? WARN : MILK; g.lineWidth = 7; g.stroke(fins); g.stroke(body); g.fillStyle = g.strokeStyle = '#071018'; g.lineWidth = 3; g.stroke(fins); g.fill(fins); g.stroke(body); g.fill(body); // a pale rim keeps it plain on every pond
    g.fillStyle = WARN; g.beginPath(); trace(g, j.gum); g.fill(); g.strokeStyle = WARN; g.lineWidth = 3.8; g.lineJoin = 'miter'; g.beginPath(); trace(g, PZIG); g.stroke();
    const y = [21, 11.500, 5]; dots(g, y, '#071018', 8.2, 0); dots(g, y, hot ? WARN : MILK, 6.6, 0); dots(g, y, '#071018', 3.1, 1.5); g.strokeStyle = '#071018'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); trace(g, X(O('M29 6 L17 6.500'))); g.stroke(); // a hard brow
    g.restore();
  }

  /* ---- small things, each painted flat ---- */
  const stamps = new Map();
  function stamp(key, size, f) { let c = stamps.get(key); if (!c) { c = document.createElement('canvas'); c.width = c.height = size; f(c.getContext('2d'), size); if (stamps.size > 60) stamps.clear(); stamps.set(key, c); } return c; }
  const glow = (g, x, y, r, c) => { g.save(); g.globalAlpha *= .3; g.fillStyle = c; g.beginPath(); g.arc(x, y, r * .78, 0, TAU); g.fill(); g.restore(); }; // a flat disc of light, never a blur
  const bubble = (g, x, y, r) => g.drawImage(stamp('b', 64, q => { q.translate(32, 32); q.lineCap = 'round'; q.strokeStyle = MILK; q.lineWidth = 5; q.beginPath(); q.arc(0, 0, 25, 1.9, 6.9); q.stroke(); }), x - r * 1.2, y - r * 1.2, r * 2.4, r * 2.4);
  function lens(g, x, y, l, w, a) { const c = Math.cos(a) * l / 2, s = Math.sin(a) * l / 2, u = -Math.sin(a) * w, v = Math.cos(a) * w; g.moveTo(x - c, y - s); g.quadraticCurveTo(x + u, y + v, x + c, y + s); g.quadraticCurveTo(x - u, y - v, x - c, y - s); } // the strand: every leaf, petal and glint is one of these
  function star(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); lens(g, x, y, r * 2, r * .42, 0); lens(g, x, y, r * 2, r * .42, Math.PI / 2); g.fill(); }
  /* ---- five places, held to the edges and always under the fish ---- */
  /* what lies under the surface: big quiet shapes, two tones at most, so every pond is a place and the fish still stand out */
  function floor(g, P, w, h, t, home) { // painted once for each pond and kept, so it can afford some detail
    const F = (c, f, a) => { g.globalAlpha = a || 1; g.fillStyle = c; g.beginPath(); f(); g.fill(); g.globalAlpha = 1; }, tint = (c, q) => mix(P.water, c, q), rnd = i => { const q = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return q - Math.floor(q); };
    const steps = (f, list) => { g.lineJoin = 'round'; for (const [c, o] of list) { g.fillStyle = g.strokeStyle = c; g.beginPath(); f(); if (o) { g.lineWidth = o * 2; g.stroke(); } g.fill(); } }; // depth contours round any shape
    const line = (c, z, f, a) => { g.globalAlpha = a || 1; g.strokeStyle = c; g.lineWidth = z; g.lineCap = g.lineJoin = 'round'; g.beginPath(); f(); g.stroke(); g.globalAlpha = 1; };
    const lump = (x, y, r, q, z) => { const n = 8, X = [], Y = []; for (let i = 0; i < n; i++) { const a = i * TAU / n, m = r * (.88 + .24 * rnd(z * 9 + i)); X.push(x + Math.cos(a) * m); Y.push(y + Math.sin(a) * m * q); } g.moveTo((X[7] + X[0]) / 2, (Y[7] + Y[0]) / 2); for (let i = 0; i < n; i++) { const j = (i + 1) % n; g.quadraticCurveTo(X[i], Y[i], (X[i] + X[j]) / 2, (Y[i] + Y[j]) / 2); } };
    const stone = (x, y, r, z, c) => { F(P.deep, () => lump(x + r * .14, y + r * .3, r * 1.04, .8, z), .4); F(c[0], () => lump(x, y + r * .13, r, .8, z)); F(c[1], () => lump(x, y, r * .97, .78, z)); F(c[2], () => lump(x - r * .12, y - r * .12, r * .66, .72, z + 3)); };
    const pebbles = (n, x, y, a, b, c, s) => { for (let i = 0; i < n; i++) { const q = rnd(s + i) * TAU, m = Math.sqrt(rnd(s + i + 50)), r = 2.6 + rnd(s + i + 90) * 4.6, X = x + Math.cos(q) * m * a, Y = y + Math.sin(q) * m * b; F(P.deep, () => g.ellipse(X + 1.4, Y + 2.4, r * 1.05, r * .78, q, 0, TAU), .34); F(c[i % c.length], () => g.ellipse(X, Y, r, r * .74, q, 0, TAU)); F('#fff', () => g.ellipse(X - r * .25, Y - r * .25, r * .42, r * .24, q, 0, TAU), .28); } };
    // one leaf, dark with a lit half
    const leaf = (x, y, l, z, a, c, c2) => { const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l, u = -Math.sin(a) * z, v = Math.cos(a) * z, m = x + Math.cos(a) * l * .45, n = y + Math.sin(a) * l * .45; F(c, () => { g.moveTo(x, y); g.quadraticCurveTo(m + u, n + v, X, Y); g.quadraticCurveTo(m - u, n - v, x, y); }); if (c2) F(c2, () => { g.moveTo(x, y); g.quadraticCurveTo(m - u, n - v, X, Y); g.quadraticCurveTo(m - u * .1, n - v * .1, x, y); }); };
    const ribbon = (x, y, l, z, d, c, c2) => { const a = x + d * .1, b = x + d; F(c, () => { g.moveTo(x - z, y); g.bezierCurveTo(a - z - d * .5, y - l * .4, b - z, y - l * .6, b + d * .3, y - l); g.bezierCurveTo(b + z, y - l * .6, a + z - d * .5, y - l * .4, x + z, y); }); if (c2) F(c2, () => { g.moveTo(x - z, y); g.bezierCurveTo(a - z - d * .5, y - l * .4, b - z, y - l * .6, b + d * .3, y - l); g.bezierCurveTo(b, y - l * .6, a - d * .5, y - l * .4, x, y); }); };
    if (P.id === 'lagoon') { // a sandbar crossing the shallows, a reef on its edge and a drop-off below
      const bar = (o, q) => { g.moveTo(-60, h * .70 + o); g.bezierCurveTo(w * .28, h * .60 + o, w * .40, h * .50 + o, w * .72, h * .45 + o); g.bezierCurveTo(w * .9, h * .42 + o, w, h * .36 + o, w + 60, h * .31 + o); g.lineTo(w + 60, h * .50 - q); g.bezierCurveTo(w * .84, h * .55 - q, w * .62, h * .63 - q, w * .46, h * .74 - q); g.bezierCurveTo(w * .3, h * .83 - q, w * .1, h * .82 - q, -60, h * .87 - q); g.closePath(); };
      steps(() => lump(w * .93, h * .90, w * .30, 1, 5), [[tint(P.deep, .26), 40], [tint(P.deep, .5), 18], [tint(P.deep, .74), 0]]);
      g.save(); g.translate(0, 12); steps(() => bar(0, 0), [[tint(P.deep, .3), 40]]); g.restore(); steps(() => bar(0, 0), [[tint(P.light, .16), 40], [tint(P.light, .36), 24], [tint('#f4dc9f', .62), 10], [tint('#f7d891', .86), 0]]); F('#fbe5ae', () => bar(34, 40)); 
      for (let i = 0; i < 17; i++) { const q = rnd(i + 3), x = w * (.02 + i * .06), y = h * (.785 - i * .0215) + (q - .5) * h * .09; line('#e2bb74', 2.6, () => { g.moveTo(x - 15, y + 6); g.quadraticCurveTo(x - 5, y - 4, x + 3, y + 1); g.quadraticCurveTo(x + 10, y + 5, x + 19, y - 6); }); }
      pebbles(9, w * .60, h * .555, 34, 14, ['#fff3d6', '#e79f86', '#c98f6a'], 7); pebbles(8, w * .13, h * .755, 36, 16, ['#fff3d6', '#8fbfae', '#d6a878'], 31);
      const star5 = (x, y, r, a, c, c2) => { F('#b98a4c', () => { for (let i = 0; i < 5; i++) { const q = a + i * TAU / 5; lens(g, x + 2 + Math.cos(q) * r * .5, y + 4 + Math.sin(q) * r * .5, r * 1.15, r * .34, q); } }, .5); F(c, () => { for (let i = 0; i < 5; i++) { const q = a + i * TAU / 5; lens(g, x + Math.cos(q) * r * .5, y + Math.sin(q) * r * .5, r * 1.15, r * .36, q); } g.moveTo(x + r * .36, y); g.arc(x, y, r * .36, 0, TAU); }); F(c2, () => { for (let i = 0; i < 5; i++) for (let k = 1; k < 4; k++) { const q = a + i * TAU / 5, X = x + Math.cos(q) * r * k * .22, Y = y + Math.sin(q) * r * k * .22; g.moveTo(X + 1.6, Y); g.arc(X, Y, 1.6, 0, TAU); } }); };
      star5(w * .30, h * .715, 21, .3, '#f0774f', '#ffd0a8'); star5(w * .84, h * .46, 16, 1, '#e8607a', '#ffc6cf');
      const coral = (x, y, z, a, c, c2) => { const arm = (X, Y, l, q, n) => { const u = X + Math.cos(q) * l, v = Y + Math.sin(q) * l; S.push([X, Y, u, v, n]); if (n) { arm(u, v, l * .78, q - .46, n - 1); arm(u, v, l * .78, q + .42, n - 1); } }, S = []; for (const o of [-.7, 0, .7]) arm(x, y, 15 * z, a + o, 2); for (const [col, d, ox, oy] of [[tint(P.deep, .6), 3.5, 3, 6], [c, 0, 0, 0], [c2, -5, -1.4, -1.6]]) for (const [X, Y, u, v, n] of S) line(col, Math.max(1.6, (5 + n * 2) * z + d), () => { g.moveTo(X + ox, Y + oy); g.lineTo(u + ox, v + oy); }); };
      stone(w * .74, h * .335, 25, 4, ['#2f7f94', '#58a7ae', '#7fc4bf']); stone(w * .85, h * .325, 17, 6, ['#2f7f94', '#58a7ae', '#7fc4bf']); coral(w * .80, h * .322, 1.05, -1.6, '#e8566f', '#ff9aa0'); coral(w * .68, h * .33, .7, -1.9, '#f28f4a', '#ffc98a');
      stone(w * .66, h * .86, 28, 8, ['#23708c', '#4a98a6', '#71b9b9']); stone(w * .55, h * .885, 18, 9, ['#23708c', '#4a98a6', '#71b9b9']); stone(w * .77, h * .895, 20, 2, ['#23708c', '#4a98a6', '#71b9b9']); coral(w * .70, h * .845, 1.15, -1.45, '#c94f9a', '#f59ad0'); coral(w * .57, h * .868, .75, -1.9, '#f2b23c', '#ffe08a');
      const grass = (x, y, n, z) => { for (let i = 0; i < n; i++) { const m = i - (n - 1) / 2; ribbon(x + m * 7.5, y + (i % 2) * 4, z * (1.1 - Math.abs(m) / n * .8) * (.86 + rnd(i + x) * .3), 4.2, m * 3 + 9, i % 2 ? '#0d7f74' : '#0b6a72', i % 2 ? '#2fae8c' : '#1c9080'); } }; grass(w * .90, h * .345, 6, 74); grass(w * .10, h * .60, 6, 70); grass(w * .46, h * .90, 7, 74);
    } else if (P.id === 'blossom') { // a garden pond: a gravel bank, stepping stones and a red bridge
      steps(() => { g.moveTo(-60, -20); g.lineTo(w * .30, -20); g.bezierCurveTo(w * .26, h * .12, w * .02, h * .16, w * .05, h * .30); g.bezierCurveTo(w * .07, h * .38, -10, h * .44, -60, h * .46); g.closePath(); }, [[tint(P.light, .12), 44], [tint('#d8e6b8', .34), 24], [tint('#cbb58c', .62), 9], ['#bfae86', 0]]); pebbles(46, w * .05, h * .20, 62, h * .17, ['#d9cba4', '#a99a78', '#e9dfc0', '#8f9a86', '#c98f7a'], 11);
      steps(() => { g.moveTo(w + 60, h * .52); g.bezierCurveTo(w * .97, h * .56, w * .88, h * .64, w * .95, h * .74); g.bezierCurveTo(w * 1.02, h * .84, w * .82, h * .90, w * .80, h + 30); g.lineTo(w + 60, h + 30); g.closePath(); }, [[tint(P.deep, .22), 46], [tint(P.deep, .42), 24], [tint(P.deep, .62), 0]]);
      const S = [[.20, .335, 33, 1], [.385, .43, 40, 2], [.60, .505, 36, 3], [.79, .60, 41, 4], [.97, .69, 36, 5]]; for (const [x, y, r, z] of S) { line(P.light, 2, () => { g.ellipse(w * x + 2, h * y + 5, r * 1.36, r * 1.12, 0, .4 + z, 3.5 + z); }, .55); stone(w * x, h * y, r, z, ['#5b7f7c', '#a3b9a6', '#c6d3bb']); F('#69a867', () => { lump(w * x + r * .42, h * y + r * .30, r * .40, .62, z + 7); }); F('#8cc67a', () => { lump(w * x + r * .36, h * y + r * .24, r * .24, .6, z + 8); }); F('#5b7f7c', () => { for (let i = 0; i < 5; i++) { const X = w * x + (rnd(z * 7 + i) - .7) * r, Y = h * y + (rnd(z * 5 + i) - .6) * r * .7; g.moveTo(X + 1.7, Y); g.arc(X, Y, 1.7, 0, TAU); } }, .6); }
      const raft = (x, y, n, z, s) => { for (let i = 0; i < n; i++) { const a = i * 2.4, r = Math.sqrt(i) * 10 * z, X = x + Math.cos(a) * r * 1.7, Y = y + Math.sin(a) * r * .66, q = rnd(i + s) * 6; F(P.deep, () => lens(g, X + 1.5, Y + 3, 15, 6.6, q), .3); F(i % 3 ? '#ffb3d0' : '#ffe3ec', () => lens(g, X, Y, 15, 6.6, q)); F('#f07fae', () => lens(g, X + Math.cos(q) * 3, Y + Math.sin(q) * 3, 7, 1.5, q)); } }; raft(w * .72, h * .335, 17, 1, 3); raft(w * .16, h * .60, 13, 1, 9); raft(w * .60, h * .80, 11, .95, 5);
      const reed = (x, y, n, z, d) => { for (let i = 0; i < n; i++) { const a = -1.571 + (i - (n - 1) / 2) * .2 + d; leaf(x + i * 4, y, z * (.75 + rnd(i + x) * .4), 5.5, a, '#13757f', '#3f9f7a'); } }; reed(w * .91, h * .985, 8, 92, -.15); reed(-6, h * .52, 6, 64, .45);
      g.save(); g.translate(w * .13, h * .905); g.rotate(.62); const B = 50, L = w * .62; F(P.deep, () => g.rect(-L, -B / 2 + 14, L * 2, B + 8), .42); for (let i = -14; i < 15; i++) { const x = i * 14; F(['#c2473a', '#b23c33', '#cb5341'][(i + 30) % 3], () => g.rect(x, -B / 2, 12.6, B)); F('#e77a5f', () => g.rect(x, -B / 2, 2.4, B)); F('#8e2b2b', () => lens(g, x + 7, (rnd(i + 40) - .5) * B * .5, 18, 1.4, 1.571), .7); } F('#7a2430', () => g.rect(-L, -B / 2 - 3, L * 2, 4)); F('#7a2430', () => g.rect(-L, B / 2 - 2, L * 2, 6)); for (const y of [-B / 2 - 4, B / 2 + 1]) { F('#8e2b2b', () => g.rect(-L, y - 3, L * 2, 10)); F('#e2604a', () => g.rect(-L, y - 4, L * 2, 6.5)); F('#ff9b7c', () => g.rect(-L, y - 4, L * 2, 1.8)); for (let x = -L; x < L; x += 58) { F('#7a2430', () => g.arc(x + 26, y + 2, 8.6, 0, TAU)); F('#ffb31a', () => g.arc(x + 26, y, 6.6, 0, TAU)); F('#ffe08a', () => g.arc(x + 24.4, y - 1.8, 2.4, 0, TAU)); } } g.restore();
    } else if (P.id === 'sunset') { // an old rowing boat asleep on the bottom, with the kelp grown up round it
      steps(() => lump(w * .40, h * .70, w * .40, .74, 4), [[tint(P.deep, .16), 50], [tint('#b58ad0', .26), 26], [tint('#c79ad2', .5), 0]]); for (let i = 0; i < 12; i++) { const a = i * .52, x = w * .40 + Math.cos(a) * w * .31, y = h * .70 + Math.sin(a) * w * .215; line(tint('#ffd9c2', .5), 2.4, () => { g.moveTo(x - 13, y + 3); g.quadraticCurveTo(x - 3, y - 5, x + 4, y); g.quadraticCurveTo(x + 9, y + 3, x + 15, y - 3); }); }
      steps(() => lump(w * .98, h * .90, w * .22, 1.1, 7), [[tint(P.deep, .3), 28], [tint(P.deep, .56), 0]]);
      const x = w * .38, y = h * .685, hull = (l, b) => { g.moveTo(l, 0); g.bezierCurveTo(l * .55, -b * 1.42, -l * .5, -b * 1.25, -l * .92, -b * .62); g.lineTo(-l * .92, b * .62); g.bezierCurveTo(-l * .5, b * 1.25, l * .55, b * 1.42, l, 0); g.closePath(); };
      g.save(); g.translate(x + 9, y + 17); g.rotate(-.6); F(P.deep, () => hull(134, 47), .55); g.restore(); g.save(); g.translate(x, y); g.rotate(-.6); F('#3a2350', () => hull(134, 47)); F('#c97a55', () => hull(129, 43)); F('#e8a271', () => { hull(129, 43); hull(126, 40); }, 1); F('#7c4152', () => hull(116, 34)); g.save(); g.beginPath(); hull(114, 32); g.clip(); F('#5b2f4c', () => g.rect(-130, -60, 260, 120)); for (let i = -4; i < 5; i++) { F(i % 2 ? '#8a4a55' : '#955259', () => g.rect(-130, i * 9 - 4, 260, 7.6)); F('#b56e66', () => g.rect(-130, i * 9 - 4, 260, 1.5)); } F('#3a2350', () => g.rect(-130, -60, 260, 38), .3); for (const u of [-84, -52, -20, 12, 44, 74]) { F('#5b2f4c', () => g.rect(u + 2, -60, 7, 120)); F('#b9705f', () => g.rect(u, -60, 5, 120)); } F('#5a3f98', () => lump(36, 12, 17, .7, 3), .8); F('#5a3f98', () => lump(48, 5, 10, .7, 5), .8); g.restore();
      for (const [u, b] of [[-66, 33], [-6, 41], [50, 34]]) { F('#3a2350', () => g.rect(u + 3, -b + 5, 17, b * 2 - 8), .5); F('#d98d63', () => g.rect(u, -b, 16, b * 2)); F('#f3bd8c', () => g.rect(u, -b, 3, b * 2)); F('#a8604a', () => lens(g, u + 9, 0, b * 1.3, 1.6, 1.571)); } for (const s of [-1, 1]) { F('#3a2350', () => g.arc(18, s * 42, 5.5, 0, TAU)); F('#ffc57a', () => g.arc(18, s * 42, 3, 0, TAU)); } g.restore();
      g.save(); g.translate(w * .70, h * .815); g.rotate(-.95); F(P.deep, () => { g.rect(-70, 5, 120, 7); g.ellipse(62, 9, 30, 11, 0, 0, TAU); }, .5); F('#3a2350', () => { g.rect(-72, -4.5, 122, 9); g.ellipse(62, 0, 31, 12, 0, 0, TAU); }); F('#e8a271', () => { g.rect(-70, -2.6, 120, 5.2); g.ellipse(62, 0, 28.4, 9.4, 0, 0, TAU); }); F('#ffc57a', () => { g.rect(-70, -2.6, 120, 1.7); g.ellipse(60, -3, 22, 3, 0, 0, TAU); }); F('#ff7a4a', () => g.rect(66, -9, 8, 18)); g.restore();
      const kelp = (x, y, z, d, c, c2) => { const n = 9, X = q => x + Math.sin(q * 3.1 + d) * z * .09 + d * q * z * .22, Y = q => y - q * z; line(c, 5, () => { for (let i = 0; i <= 14; i++) g.lineTo(X(i / 14), Y(i / 14)); }); for (let i = 1; i <= n; i++) { const q = i / n, s = i % 2 ? 1 : -1; leaf(X(q), Y(q), z * .27 * (1.15 - q * .5), 7.5, -1.571 + s * (1 - q * .35) + d * .2, c, c2); } }; const K = ['#45318c', '#6a50b4'], K2 = ['#3a2878', '#5a41a2'];
      for (const [x, y, z, d, k] of [[.05, .60, 150, .3, K2], [.135, .615, 118, -.2, K], [.93, .985, 180, -.3, K2], [.80, 1.0, 140, .2, K], [1.0, .84, 120, -.4, K], [.10, .985, 120, .3, K2], [.19, 1.0, 92, -.2, K], [.17, .30, 96, .2, K]]) kelp(w * x, h * y, z, d, ...k); stone(w * .87, h * .985, 26, 3, ['#3a2878', '#6a50b4', '#8d72cc']); stone(w * .28, h * .99, 18, 5, ['#3a2878', '#6a50b4', '#8d72cc']); stone(w * .06, h * .605, 17, 6, ['#3a2878', '#6a50b4', '#8d72cc']);
    } else if (P.id === 'moonlit') { // the moon lying on still water, and paper lanterns set adrift
      steps(() => lump(w * .06, h * .98, w * .36, .8, 3), [[tint(P.deep, .3), 40], [tint(P.deep, .55), 20], [tint(P.deep, .78), 0]]); steps(() => lump(w * .98, h * .68, w * .16, 1.3, 6), [[tint(P.deep, .3), 34], [tint(P.deep, .55), 14], [tint(P.deep, .78), 0]]);
      const x = w * .56, y = h * .42, r = Math.min(104, w * .265); F(tint(P.light, .07), () => g.arc(x, y, r * 1.52, 0, TAU)); F(tint(P.light, .15), () => g.arc(x, y, r * 1.24, 0, TAU)); const n = 11, d = r * 2 / n; for (let i = 0; i < n; i++) { const a = -r + i * d, b = a + d * (.94 - i * .045), o = Math.sin(i * 1.7) * (1 + i * .9), e = i / n * 9, xa = Math.sqrt(Math.max(0, r * r - a * a)) + e, xb = Math.sqrt(Math.max(0, r * r - b * b)) + e, m = Math.max(xa, xb) + 5; F(tint('#f4f1da', .62 - i * .03), () => { g.moveTo(x - xa + o, y + a); g.quadraticCurveTo(x - m + o, y + (a + b) / 2, x - xb + o, y + b); g.lineTo(x + xb + o, y + b); g.quadraticCurveTo(x + m + o, y + (a + b) / 2, x + xa + o, y + a); g.closePath(); }); } g.save(); g.beginPath(); g.arc(x, y - 6, r * .94, 0, TAU); g.clip(); for (const [a, b, z] of [[-.36, -.42, .22], [.30, -.12, .30], [-.18, .20, .15]]) F(tint('#c9cfe0', .5), () => g.ellipse(x + a * r, y + b * r, z * r, z * r * .62, 0, 0, TAU), .55); g.restore(); for (let i = 0; i < 6; i++) F(tint(P.light, .34 - i * .035), () => lens(g, x + Math.sin(i * 2.2) * 12, y + r + 17 + i * 15, 92 - i * 12, 4.4 - i * .4, 0));
      for (let i = 0; i < 20; i++) { const X = rnd(i + 2) * w, Y = h * (.17 + rnd(i + 60) * .8); if (Math.hypot(X - x, Y - y) < r * 1.4) continue; F(P.light, () => lens(g, X, Y, 9 + rnd(i) * 9, 1.6, 0), .5); }
      const lantern = (x, y, z, a) => { for (const [q, c] of [[56, .14], [38, .2], [24, .3]]) F('#ffb45e', () => g.ellipse(x, y + 5 * z, q * z * 1.12, q * z * .84, 0, 0, TAU), c); g.save(); g.translate(x, y); g.rotate(a); g.scale(z, z); F('#0f2a66', () => g.rect(-17, -11, 38, 34), .5); F('#6e3b2a', () => g.rect(-19, -15, 38, 32)); F('#9a5a3a', () => g.rect(-19, -15, 38, 3)); F('#e8793a', () => g.rect(-14, -11, 28, 24)); F('#ffc766', () => g.rect(-12, -9, 24, 20)); F('#fff1c0', () => g.ellipse(0, 1, 8, 7, 0, 0, TAU)); F('#c4602f', () => { g.rect(-1, -11, 2, 24); g.rect(-14, 0, 28, 2); }, .85); g.restore(); }; lantern(w * .22, h * .345, 1, -.25); lantern(w * .34, h * .295, .66, .3); lantern(w * .82, h * .80, 1.1, .2); lantern(w * .66, h * .90, .72, -.35);
      const rush = (x, y, n, z, s) => { for (let i = 0; i < n; i++) { const m = i - (n - 1) / 2, a = -1.571 + m * .13, l = z * (.72 + rnd(i + s) * .42), X = x + m * 9; if (i % 2) leaf(X, y, l * .95, 6, a + .12, '#123a72', '#1f5f86'); else { const u = X + Math.cos(a) * l, v = y + Math.sin(a) * l; line('#0f2f62', 4, () => { g.moveTo(X, y); g.lineTo(u, v); }); F('#0f2042', () => g.ellipse(u, v, 6.4, 16, a + 1.571, 0, TAU)); F('#8a5a4a', () => g.ellipse(u - .6, v, 4.6, 14, a + 1.571, 0, TAU)); F('#c08a62', () => g.ellipse(u - 2, v - 1, 1.5, 10, a + 1.571, 0, TAU)); line('#8fb4e8', 2, () => { g.moveTo(u + Math.cos(a) * 15, v + Math.sin(a) * 15); g.lineTo(u + Math.cos(a) * 24, v + Math.sin(a) * 24); }); } } }; rush(w * .93, h * .735, 7, 118, 3); rush(w * .16, h * 1.0, 8, 104, 8); rush(w * .02, h * .36, 5, 84, 5);
      for (const [a, b, z] of [[.93, .925, 25], [.80, .965, 17], [.50, .965, 20], [.37, .985, 13], [.91, .355, 15]]) { const X = w * a, Y = h * b, S1 = (c, q, ox, oy) => F(c, () => { g.moveTo(X + ox, Y + oy); g.arc(X + ox, Y + oy, z * q, a * 9 + .3, a * 9 + TAU - .3); g.closePath(); }); S1('#0f2a66', 1, 3, 5); S1('#123f6e', 1.08, 0, 0); S1('#2f8f8a', .96, 0, 0); S1('#48ac9c', .72, -z * .06, -z * .08); }
    } else { const L = (c, a, f) => F(c, f, a); // printed wave scales rolling in from two corners, and a whirl between them
      const X0 = w * .33, Y0 = h * .315, R0 = Math.min(78, w * .2); F('#cfdcc6', () => g.arc(X0, Y0, R0 * 1.3, 0, TAU), .45); F('#e2563f', () => g.arc(X0, Y0, R0, 0, TAU)); F('#f0805c', () => { for (let i = 0; i < 9; i++) { const y = Y0 + R0 * (.12 + i * .1), m = Math.sqrt(Math.max(0, R0 * R0 - (y - Y0) ** 2)); g.rect(X0 - m, y, m * 2, 1 + i * .45); } });
      const mist = (x, y, z) => F('#f4ecd0', () => { for (const [a, b, l] of [[0, 0, 96], [30, -13, 70], [-26, 13, 78], [18, 26, 46]]) g.roundRect(x + a * z - l * z / 2, y + b * z - 5.5 * z, l * z, 11 * z, 5.5 * z); }, .8); mist(X0 + R0 * .75, Y0 + R0 * .5, 1); mist(X0 - R0 * .9, Y0 + R0 * .15, .72); mist(w * .80, h * .585, .9);
      const isle = (x, y, z, q) => { F('#f4ecd0', () => lump(x, y + 5 * z, 45 * z, .62, q)); F('#2a5c84', () => lump(x, y + 4 * z, 41 * z, .6, q)); stone(x, y - 2 * z, 35 * z, q, ['#23324f', '#3d5575', '#5f7d96']); F('#2f7a62', () => lump(x - 7 * z, y - 11 * z, 19 * z, .55, q + 2)); F('#8cc79a', () => lump(x - 10 * z, y - 14 * z, 11 * z, .5, q + 4)); }; isle(w * .17, h * .665, 1, 3); isle(w * .335, h * .705, .55, 6);
      const fan = (x, y, r) => { for (const [c, a, q] of [['#2a5c84', 1, 1], ['#e9e6c6', 1, .9], ['#3f7f9f', 1, .78], ['#e9e6c6', 1, .52], ['#2a5c84', 1, .42]]) L(c, a, () => { g.arc(x, y, r * q, Math.PI, TAU); g.closePath(); }); }, R = 40;
      for (let j = 0; j < 4; j++) for (let i = 0; i <= 4 - j; i++) fan(i * R * 2 + (j % 2 ? R : 0) - 8, h * .87 + 74 - (3 - j) * 4 - j * R * .62 + Math.sin(t * .7 + i + j) * 2, R);
      for (let j = 0; j < 3; j++) for (let i = 0; i <= 2 - j; i++) fan(w - i * R * 2 - (j % 2 ? R : 0) + 8, h * .33 - j * R * .62 + Math.sin(t * .7 + i * 2 + j) * 2, R);
      g.strokeStyle = P.light; g.globalAlpha = .3; g.lineCap = 'round'; for (const [q, z] of [[0, 5], [2.1, 3.5], [4.2, 5]]) { g.lineWidth = z; g.beginPath(); for (let i = 0; i < 26; i++) { const a = q + i * .2 + t * .12, r = 12 + i * 3.7; g.lineTo(w * .42 + Math.cos(a) * r * 1.15, h * .55 + Math.sin(a) * r * .8); } g.stroke(); }
    }
    g.save(); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = { lagoon: .16, blossom: .16, sunset: .18, moonlit: .06, print: .1 }[P.id]; g.fillStyle = P.water; g.fillRect(0, 0, w, h); g.restore(); // everything lies under the same water, so the fish stay the brightest thing in it
    g.globalAlpha = 1;
  }
  const bottom = { id: '', c: null };
  function place(g, P, w, h, t, home) {
    if (!home && h < 300) { g.save(); floor(g, P, w, h, t); g.restore(); }
    else if (!home) { // drawn once for each pond and screen size, then reused
      const cw = g.canvas.width, ch = g.canvas.height, id = P.id + cw + 'x' + ch; if (bottom.id !== id) { const c = bottom.c || (bottom.c = document.createElement('canvas')); c.width = cw; c.height = ch; const q = c.getContext('2d'); q.setTransform(cw / w, 0, 0, ch / h, 0, 0); floor(q, P, w, h, 1); bottom.id = id; }
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(bottom.c, 0, 0); g.restore(); // same size as the screen, so it is a plain copy
    }
    const L = (c, a, f) => { g.fillStyle = c; g.globalAlpha = a; g.beginPath(); f(); g.fill(); }, sway = Math.sin(t * .7) * .06; g.save();
    const reeds = (x, y, d, n, z) => { for (const [c, q, o] of [[mix(P.pad, P.deep, .55), 7, 0], [mix(P.pad, '#3fae8a', .6), 3.4, -2.2]]) L(c, 1, () => { for (let i = 0; i < n; i++) { const a = -1.571 + d * (.25 + i * .24) + sway * (1 + i * .3), l = z * (1 - i * .1); lens(g, x + Math.cos(a) * l / 2 - Math.sin(a) * o * -1, y + Math.sin(a) * l / 2 + Math.cos(a) * o, l * (o ? .86 : 1), q, a); } }); };
    if (P.id === 'lagoon') { // one sandy corner, with the wash curling along it
      const x = home ? w : 0, d = home ? -1 : 1, q = Math.sin(t * .8) * 2.5, b = home ? (c, o, a) => L(c, a || 1, () => { const y = h * .43, k = 46 + o, l = 118 + o * 1.6; g.moveTo(w + 20, y - l); g.bezierCurveTo(w - k * .3, y - l * .7, w - k * .8, y - l * .5, w - k, y - 8); g.bezierCurveTo(w - k * 1.15, y + l * .4, w - k * .3, y + l * .6, w + 20, y + l); }) : (c, o, a) => L(c, a || 1, () => { g.moveTo(-40, h + 60); g.lineTo(-40, h - 96 - o); g.bezierCurveTo(26 + o, h - 88 - o, 34 + o, h - 50 - o * .6, 58 + o, h - 34 - o * .4); g.bezierCurveTo(84 + o, h - 18, 100 + o, h + 10, 96 + o, h + 60); });
      b(P.deep, 17 + q, .55); b(P.light, 8 + q); b('#f3cf86', 0); L('#dba95c', 1, () => { for (const [a, e, l, o] of [[12, 40, 26, .6], [30, 20, 30, .5], [8, 16, 22, .7]]) lens(g, x + d * a, (home ? h * .43 + 30 : h) - e, l, 4, o * d); }); if (home) reeds(-4, h * .42, 1, 5, 70);
    } else if (P.id === 'blossom') { // a cherry bough reaching over the water
      const y = home ? h * .33 : h * .15, B = (a, q) => { g.lineWidth = q; g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(a[2], a[3], a[4], a[5]); g.stroke(); }, F = (x, y, r, a) => { L(MILK, 1, () => { for (let i = 0; i < 5; i++) { const q = i * 1.257 + a; lens(g, x + Math.cos(q) * r * .62, y + Math.sin(q) * r * .62, r * 1.44, r * .86, q); } }); L(P.bloom, 1, () => { for (let i = 0; i < 5; i++) { const q = i * 1.257 + a; lens(g, x + Math.cos(q) * r * .62, y + Math.sin(q) * r * .62, r * 1.16, r * .62, q); } }); L('#b3246b', 1, () => { g.moveTo(x + 3, y); g.arc(x, y, r * .17, 0, TAU); }); };
      g.lineCap = 'round'; const n = sway * 40; for (const [c, o] of [['rgba(10,42,94,.2)', 9], ['#6b3a4a', 0]]) { g.strokeStyle = c; g.save(); g.translate(o * .6, o); B([w + 14, y - 40, w - 20, y + 10, w - 34 + n, y + 92], 15); B([w - 10, y - 4, w - 60, y - 8, w - 104 + n, y + 22], 9); B([w - 30, y + 60, w - 58, y + 74, w - 70 + n, y + 118], 6); B([w - 62, y - 5, w - 84, y - 24, w - 92 + n, y - 44], 5); g.restore(); }
      [[-34, 94, 17], [-104, 24, 18], [-70, 120, 14], [-92, -46, 13], [-52, -2, 15], [-20, 42, 19], [-74, 60, 10], [-8, 100, 14]].forEach(([a, b, q], i) => F(w + a + n, y + b, q, i * .7 + sway)); if (home) reeds(-6, h * .82, 1, 4, 66);
    } else if (P.id === 'sunset') { // a jetty with the last light along its boards
      const y = home ? h * .3 : h * .36, n = 5, bw = 25, T = home ? 84 : 72; L('rgba(10,42,94,.26)', 1, () => g.rect(w - T + 6, y + 13, T + 20, n * bw)); for (const [px, py] of [[-T + 12, -9], [-T + 12, n * bw + 5]]) { L(P.deep, 1, () => g.ellipse(w + px, y + py, 13, 13, 0, 0, TAU)); L('#c07a4e', 1, () => g.ellipse(w + px, y + py, 8.5, 8.5, 0, 0, TAU)); }
      for (let i = 0; i < n; i++) { const o = [0, 9, 3, 12, 5][i]; L(P.deep, 1, () => g.rect(w - T + o - 2.5, y + i * bw - 2.5, T + 20, bw + 2)); L(i % 2 ? '#a3613f' : '#b56f47', 1, () => g.rect(w - T + o, y + i * bw, T + 20, bw - 4)); L(P.light, 1, () => g.rect(w - T + o, y + i * bw, T + 20, 3)); L('#7d4638', 1, () => { lens(g, w - T * .45 + o, y + i * bw + 13, T * .6, 2.4, .04); }); } if (home) reeds(-4, h * .76, 1, 6, 88);
    } else if (P.id === 'moonlit') { // lily pads the size of tables, and one flower open to the moon
      const pad = (x, y, r, a) => { L('rgba(10,20,60,.3)', 1, () => g.arc(x + 5, y + 9, r, 0, TAU)); a += sway; const S1 = (c, q) => L(c, 1, () => { g.moveTo(x, y); g.arc(x, y, r * q, a + .26, a + TAU - .26); g.closePath(); }); S1('#0f2f62', 1.06); S1('#2f8f8a', 1); S1('#3ba396', .86); L('#2f8f8a', 1, () => { for (let i = 1; i < 8; i++) { const q = a + i * TAU / 8; lens(g, x + Math.cos(q) * r * .46, y + Math.sin(q) * r * .46, r * .74, r * .07, q); } }); }, y = home ? h * .36 : h * .7;
      pad(-8, y, 66, -.5); pad(38, y + 74, 36, -1.1); pad(w + 6, home ? h * .5 : h * .26, 48, 2.8); L('#0f2f62', 1, () => { for (let i = 0; i < 8; i++) { const q = i * TAU / 8; lens(g, 46 + Math.cos(q) * 13, y + 40 + Math.sin(q) * 13, 32, 13, q); } }); L(P.light, 1, () => { for (let i = 0; i < 8; i++) { const q = i * TAU / 8; lens(g, 46 + Math.cos(q) * 12, y + 40 + Math.sin(q) * 12, 25, 8, q); } }); L('#ffe27a', 1, () => g.arc(46, y + 40, 6, 0, TAU));
    } else { // sea rocks and a wind-bent pine, cut in flat inks
      const rock = (x, y, z) => { const R = (c, q, ox, oy) => L(c, 1, () => [[-1, .1], [-.72, -.62], [-.2, -.95], [.34, -.8], [.86, -.36], [1, .3], [.6, .86], [-.1, 1], [-.72, .74]].forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](x + a * z * q + ox, y + b * z * q * .82 + oy))), b = Math.sin(t * .8) * .03; g.lineJoin = 'round'; R(P.light, 1.17 + b, 0, 3); R(P.deep, 1.07 + b, 0, 2); R('#23324f', 1, 0, 0); R('#3a4d6b', .74, -z * .1, -z * .12); L('#23324f', 1, () => { for (const [a, e, l, q] of [[-.2, -.3, .7, .5], [.1, -.05, .6, .62], [-.4, .1, .44, .4]]) lens(g, x + a * z, y + e * z, l * z, z * .07, q); }); };
      const y = home ? h * .47 : h - 30, z = home ? .82 : 1; rock(w - 8, y, 62 * z); rock(w - 74 * z, y + 34 * z, 24 * z); rock(home ? 2 : -2, h * (home ? .33 : .34), 27);
      g.lineCap = 'round'; const X = w - 6, n = sway * 26; for (const [c, q] of [[INK, 11], ['#8a5648', 6]]) { g.strokeStyle = c; g.lineWidth = q * z; g.beginPath(); g.moveTo(X, y - 8 * z); g.quadraticCurveTo(X + 6 * z, y - 58 * z, X - 46 * z + n, y - 82 * z); g.stroke(); }
      for (const [a, e, q] of [[-58, 88, 34], [-16, 106, 30], [-88, 66, 24], [6, 70, 26]]) { const u = X + a * z + n, v = y - e * z; L(INK, 1, () => g.ellipse(u, v, q * z + 3, q * z * .5 + 3, -.12, 0, TAU)); L('#2f7a62', 1, () => g.ellipse(u, v, q * z, q * z * .5, -.12, 0, TAU)); L('#8cc79a', 1, () => { for (let i = -2; i < 3; i++) lens(g, u + i * q * z * .32, v - q * z * .08, q * z * .5, 3 * z, -1.571 + i * .28); }); }
    }
    g.restore();
  }
  function water(g, w, h, P, t) { // the same bands without WebGL, and for shop thumbnails
    const z = h < 100 ? .42 : 1, K = P.sea, st = K[0] * .48 * z; g.fillStyle = P.water; g.fillRect(0, 0, w, h); const y0 = (i, x) => i * st + (6.5 * Math.sin(x / z * .021 + i * .6 + t * .25) + 3 * Math.sin(x / z * .043 - i - t * .2)) * z * K[1];
    g.fillStyle = P.bed; g.beginPath(); for (let i = -1; i * st < h + st; i += 2) { for (let x = 0; x <= w + 12; x += 12) g[x ? 'lineTo' : 'moveTo'](x, y0(i, x)); for (let x = w + 12; x >= 0; x -= 12) g.lineTo(x, y0(i + 1, x)); g.closePath(); } g.fill();
    g.fillStyle = P.deep; g.beginPath(); if (K[2]) for (let i = 1, n = 0; i * st < h; i += Math.round(4 + (1 - K[2]) * 6), n++) { const l = w * (.1 + .26 * Math.max(0, 1 - Math.abs(i * st / h - .82) * 3) + .08 * (n % 3)); lens(g, w, i * st, l * 2, st * .7, 0); if (n % 2) lens(g, 0, i * st + st, l, st * .6, 0); } g.fill();
  }
  function path(g, p, closed) {
    g.beginPath(); const l = p[p.length - 1];
    if (closed) { g.moveTo((l.x + p[0].x) / 2, (l.y + p[0].y) / 2); for (let i = 0; i < p.length; i++) { const b = p[(i + 1) % p.length]; g.quadraticCurveTo(p[i].x, p[i].y, (p[i].x + b.x) / 2, (p[i].y + b.y) / 2); } g.closePath(); return; }
    g.moveTo(p[0].x, p[0].y); for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(p[i].x, p[i].y, (p[i].x + p[i + 1].x) / 2, (p[i].y + p[i + 1].y) / 2); g.lineTo(l.x, l.y);
  }
  function even(p, closed, step) { const o = []; let left = 0; const m = p.length + (closed ? 0 : -1); for (let i = 0; i < m; i++) { const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b.x - a.x, b.y - a.y); if (l < .01) continue; let d = left; for (; d < l; d += step) o.push([a.x + (b.x - a.x) * d / l, a.y + (b.y - a.y) * d / l, (b.x - a.x) / l, (b.y - a.y) / l]); left = d - l; } return o; }
  /* ---- ropes. Every one is built differently, and every one is strands ---- */
  let QX = [], QY = [], QL = [], qn = 0, qc = 1, qt = 0;
  function lay(p, closed) { // smooth the drawn line and measure it once
    QX = []; QY = []; QL = []; const n = p.length, put = (x, y) => { const i = QX.length; if (i) { const d = Math.hypot(x - QX[i - 1], y - QY[i - 1]); if (d < .05) return; QL.push(QL[i - 1] + d); } else QL.push(0); QX.push(x); QY.push(y); };
    if (!closed) put(p[0].x, p[0].y);
    for (let i = closed ? 0 : 1; i < (closed ? n : n - 1); i++) { const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n], x0 = (a.x + b.x) / 2, y0 = (a.y + b.y) / 2, x1 = (b.x + c.x) / 2, y1 = (b.y + c.y) / 2, m = Math.max(1, Math.min(6, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 5))); for (let j = 0; j <= m; j++) { const t = j / m, u = 1 - t; put(u * u * x0 + 2 * u * t * b.x + t * t * x1, u * u * y0 + 2 * u * t * b.y + t * t * y1); } }
    if (!closed) put(p[n - 1].x, p[n - 1].y); qn = QX.length; qc = 1; qt = QL[qn - 1] || 0;
  }
  function on(s, f) { // a point s along the rope and f to its side
    s = s < 0 ? 0 : s > qt ? qt : s; while (qc < qn - 1 && QL[qc] < s) qc++; while (qc > 1 && QL[qc - 1] > s) qc--;
    const a = qc - 1, b = qc, t = (s - QL[a]) / (QL[b] - QL[a] || 1), u = Math.max(0, a - 1), v = Math.min(qn - 1, b + 1), dx = QX[v] - QX[u], dy = QY[v] - QY[u], l = Math.hypot(dx, dy) || 1; RX = QX[a] + (QX[b] - QX[a]) * t - dy / l * f; RY = QY[a] + (QY[b] - QY[a]) * t + dx / l * f;
  }
  const to = (g, s, f, first) => { on(s, f); g[first ? 'moveTo' : 'lineTo'](RX, RY); }, bend = (g, s, f, S1, F1) => { on(s, f); const x = RX, y = RY; on(S1, F1); g.quadraticCurveTo(x, y, RX, RY); };
  function rope(g, p, closed, skin, t, w, heat) {
    if (p.length < 2) return; w = (w || 8) * (skin.fat || 1); lay(p, closed); const T = qt; if (T < 1) return; const h = w / 2, ol = Math.max(1.5, Math.min(3.4, w * .17)), y = skin.style, full = new Path2D(); g.save(); g.lineJoin = 'round';
    for (let i = 0; i < qn; i++) full[i ? 'lineTo' : 'moveTo'](QX[i], QY[i]); if (closed) full.closePath();
    const line = (q, c, l) => { g.strokeStyle = c; g.lineWidth = l; g.stroke(q); }, fill = (q, c) => { g.fillStyle = c; g.fill(q); }, P = () => new Path2D();
    const count = (step, m) => { m = m || 1; return closed ? Math.max(1, Math.round(T / step / m)) * m : Math.max(1, Math.round(T / step)); }, each = (step, m, f) => { const n = count(step, m), q = T / n; for (let i = 0; i < n; i++) f((i + .5) * q, i, q, n); };
    const poly = (q, a) => { a.forEach((v, i) => to(q, v[0], v[1], !i)); q.closePath(); };
    g.lineCap = 'round'; g.save(); g.translate(3, 6); g.globalAlpha *= .22; line(full, INK, w * (y === 'chain' || y === 'vine' ? .7 : 1)); g.restore();
    const strands = (cols, width, k, step, shift) => { // slanted strands between two dark edges
      line(full, INK, w * width + ol * 2); const nc = cols.length, n = count(step, nc), q = T / n, r = h * width, paths = cols.map(P);
      for (let i = closed ? 0 : -1; i < n; i++) { const s = i * q, a = paths[(((i + (shift || 0)) % nc) + nc) % nc]; to(a, s, -r, true); bend(a, s + k / 2 - q * .88, 0, s + k, r); bend(a, s + k / 2 + q * .88, 0, s, -r); }
      paths.forEach((q2, i) => fill(q2, cols[i]));
    };
    if (!y) strands([skin.a, skin.b], 1, w * .95, w * .74);
    else if (y === 'twist') { // two cords that really cross
      const n = count(w * 2, 2), q = T / n, cord = (d, a, b) => { const c = P(); for (let s = a, i = 0; ; s = Math.min(b, s + w * .2), i++) { to(c, s, Math.sin(s / q * Math.PI + d) * h * .62, !i); if (s >= b) break; } return c; }, A = cord(0, 0, T), B = cord(Math.PI, 0, T); g.lineCap = closed ? 'butt' : 'round';
      line(A, INK, w * .46 + ol * 2); line(A, skin.a, w * .46); line(B, INK, w * .46 + ol * 2); line(B, skin.b, w * .46); const C = P(); for (let i = 1; i <= n; i += 2) C.addPath(cord(0, Math.max(0, (i - .34) * q), Math.min(T, (i + .34) * q))); g.lineCap = 'butt'; line(C, INK, w * .46 + ol * 2); line(C, skin.a, w * .46);
    } else if (y === 'vine') {
      const A = P(), B = P(), C = P(), R = P(), l = w * 1.05; each(w * 1.2, 2, (s, i) => { const d = i % 2 ? 1 : -1; to(i % 3 === 1 ? B : A, s, d * h * .1, true); for (const e of [1, -1]) bend(i % 3 === 1 ? B : A, s + l * (.36 - e * .22), d * (h * .1 + l * (.3 + e * .34)), e > 0 ? s + l * .82 : s, d * (e > 0 ? h * .1 + l * .62 : h * .1)); to(R, s - w * .3, -h * .36, true); to(R, s + w * .3, h * .36); });
      C.addPath(A); C.addPath(B); line(C, INK, ol * 2); line(full, INK, w * .42 + ol * 2); fill(A, '#5fb25a'); fill(B, '#a6d88a'); line(full, skin.b, w * .42); line(R, '#a6d88a', w * .16);
    } else if (y === 'steel') {
      strands([skin.a, skin.b, '#c9d6da'], .9, w * 1.5, w * .7); const A = P(), B = P(); each(w * 4.2, 1, s => { const a = w * .44, r = h * 1.2; poly(A, [[s - a, -r], [s + a, -r], [s + a, r], [s - a, r]]); poly(B, [[s - w * .1, -r], [s + w * .1, -r], [s + w * .1, r], [s - w * .1, r]]); }); line(A, INK, ol * 2); fill(A, '#4f6c7c'); fill(B, SUN);
    } else if (y === 'chain') {
      const A = P(), B = P(), st = w * 2.04, a = w * .84, b = h * .84; each(st, 1, (s, i, q) => { to(A, s - a, 0, true); bend(A, s - a, -b, s - a * .3, -b); to(A, s + a * .3, -b); bend(A, s + a, -b, s + a, 0); bend(A, s + a, b, s + a * .3, b); to(A, s - a * .3, b); bend(A, s - a, b, s - a, 0); A.closePath(); if (closed || i || true) { to(B, s + q / 2 - w * .56, 0, true); to(B, s + q / 2 + w * .56, 0); } });
      line(A, INK, w * .26 + ol * 1.9); line(A, skin.a, w * .26); line(B, INK, w * .28 + ol * 1.9); line(B, skin.b, w * .28);
    } else if (y === 'crystal') {
      line(full, INK, w * .2); const A = P(), B = P(), C = P(), G = P(); each(w * 1.25, 1, (s, i) => { const a = w * .58, b = h * 1.1; poly(A, [[s - a, 0], [s - a * .45, -b], [s + a * .45, -b], [s + a, 0], [s + a * .45, b], [s - a * .45, b]]); poly(B, [[s - a, 0], [s - a * .45, -b], [s + a * .45, -b], [s, 0]]); poly(C, [[s + a, 0], [s + a * .45, b], [s - a * .45, b], [s, 0]]); const q = Math.sin(now * 3 + i * 1.7); if (q > .8) { on(s, -h * .4); lens(G, RX, RY, w * (q - .8) * 9, w * (q - .8), 0); lens(G, RX, RY, w * (q - .8) * 9, w * (q - .8), 1.571); } }); line(A, INK, ol * 2); fill(A, '#8fe0ee'); fill(B, skin.a); fill(C, skin.b); fill(G, '#ffffff');
    } else if (y === 'royal') { // a plait of purple and gold between two gold cords
      line(full, INK, w * 1.24 + ol * 2); const cols = ['#8a4fc4', skin.b, skin.a], A = cols.map(P), n = count(w * .46, 3), q = T / n, k = w * .62, r = h * .98, c = v => Math.max(0, v); for (let i = closed ? 0 : -1; i < n; i++) { const s = i * q; poly(A[(i + 3) % 3], [[c(s), -r], [c(s + q), -r], [s + q + k, 0], [c(s + k), 0]]); poly(A[(i + 4) % 3], [[c(s), r], [c(s + q), r], [s + q + k, 0], [c(s + k), 0]]); } A.forEach((v, i) => fill(v, cols[i]));
      for (const e of [-1, 1]) { const E = P(); for (let s = 0; ; s = Math.min(T, s + 4)) { to(E, s, e * h * 1.08, !s); if (s >= T) break; } line(E, skin.a, w * .17); }
    } else if (y === 'cosmic') { // the moon in all its phases, turning as you look
      line(full, INK, w * .16 + ol * 2); line(full, SUN, w * .16); const D = P(), B = P(), F = P(); each(w * 1.36, 1, (s, i, q) => { on(s + q / 2, 0); B.moveTo(RX + w * .15, RY); B.arc(RX, RY, w * .15, 0, TAU); on(s, 0); const x = RX, z = RY, r = h * 1.08, R = r * .8, ph = (((i / 8 + now * .22) % 1) + 1) % 1, lit = ph < .5, e = Math.cos(ph * TAU) * R; D.moveTo(x + r, z); D.arc(x, z, r, 0, TAU); F.moveTo(x, z - R); F.arc(x, z, R, -1.571, 1.571, !lit); F.bezierCurveTo(x + (lit ? 1 : -1) * e * 1.33, z + R * .7, x + (lit ? 1 : -1) * e * 1.33, z - R * .7, x, z - R); }); line(D, INK, ol * 2); fill(D, skin.b); fill(B, SUN); fill(F, skin.a);
    } else { // infinity: every colour of the sea, always running, tied with endless loops
      strands([MILK, '#ffcf4a', '#ff9a1f', '#ff5a4e', '#ff6ad5', '#a26bff', '#4f90ff', '#5fe0dc'], 1.1, w * .95, w * .62, Math.floor(now * 9)); const A = P(); each(w * 6.6133, 1, s => { const a = w * 1.1, b = h * 1.5; to(A, s, 0, true); for (const e of [1, -1]) { bend(A, s + e * a * .5, -b * e, s + e * a * .72, -b * .62 * e); bend(A, s + e * a * 1.2, 0, s + e * a * .72, b * .62 * e); bend(A, s + e * a * .5, b * e, s, 0); } }); line(A, INK, w * .26 + ol * 1.8); line(A, MILK, w * .26);
    }
    if (heat > 0) { g.globalAlpha *= heat * .7; line(full, CORAL, w + 1); }
    g.restore();
  }

  // a seamless strip of any rope, for the timer, the headers and the shop
  const TILE = { '': 1.48, twist: 4, vine: 7.2, steel: 4.2, chain: 2.04, crystal: 1.25, royal: 1.38, cosmic: 10.88, infinity: 19.84 };
  function strip(skin, w, reps) {
    const per = TILE[skin.style || ''] * w * (skin.fat || 1), n = reps || Math.max(1, Math.round(120 / per)), W = per * n, h = Math.ceil(w * 2.3), c = document.createElement('canvas'), z = 2.5; c.width = Math.round(W * z); c.height = Math.round(h * z); const g = c.getContext('2d'); g.scale(c.width / W, z);
    const pad = Math.ceil(40 / per) * per, p = []; for (let i = 0, m = Math.ceil((W + pad * 2) / 6); i <= m; i++) p.push({ x: -pad + (W + pad * 2) * i / m, y: h / 2 }); rope(g, p, false, skin, 0, w); return { url: c.toDataURL('image/png'), w: W, h };
  }
  // the shape behind Play and every big catch: a band that swells open and runs out to nothing at the edges
  function swell(g, x0, x1, y, h) { const w = x1 - x0; g.beginPath(); g.moveTo(x0, y); g.bezierCurveTo(x0 + w * .2, y - h * .1, x0 + w * .26, y - h, x0 + w * .5, y - h); g.bezierCurveTo(x0 + w * .74, y - h, x0 + w * .8, y - h * .1, x1, y); g.bezierCurveTo(x0 + w * .8, y + h * .1, x0 + w * .74, y + h, x0 + w * .5, y + h); g.bezierCurveTo(x0 + w * .26, y + h, x0 + w * .2, y + h * .1, x0, y); g.closePath(); }
  function edge(x0, x1, y, h, up) { const w = x1 - x0, d = up ? -1 : 1, o = [], B = (a, b, c, e) => { for (let i = 0; i <= 20; i++) { const t = i / 20, u = 1 - t; o.push({ x: x0 + w * (u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * e[0]), y: y + d * h * (u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * e[1]) }); } }; B([0, 0], [.2, .1], [.26, 1], [.5, 1]); o.pop(); B([.5, 1], [.74, 1], [.8, .1], [1, 0]); return o; }

  function coin(g, x, y, r, sq) { // a round coin with a rim, struck with a fish
    sq = sq || 1; g.fillStyle = INK; ell(g, x, y, r * sq + 1.6, r + 1.6); g.fillStyle = SUN; ell(g, x, y, r * sq, r); g.strokeStyle = '#ffdf8c'; g.lineWidth = r * .16; g.beginPath(); g.ellipse(x, y, r * .78 * sq, r * .78, 0, 0, TAU); g.stroke(); g.fillStyle = INK; g.beginPath(); lens(g, x + r * .12 * sq, y, r * .95 * sq, r * .56, 0); g.moveTo(x - r * .2 * sq, y); g.lineTo(x - r * .56 * sq, y - r * .3); g.lineTo(x - r * .56 * sq, y + r * .3); g.closePath(); g.fill();
  }
  function plate(skin, w, h) { // the Play shape as a picture, for the gold buttons on other screens
    const c = document.createElement('canvas'), z = 2; c.width = Math.round(w * z); c.height = Math.round(h * z); const g = c.getContext('2d'); g.scale(z, z); const y = h * .46, q = h * .4, o = w * .15; g.fillStyle = SUN; swell(g, -o, w + o, y, q); g.fill(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke(); rope(g, edge(-o, w + o, y, q, false), false, skin, 0, 11); return c.toDataURL('image/png');
  }

  root.Art = { coin, plate, girth, strip, swell, edge, mix, glow, bubble, lens, place, RARITY, LOOKS, longOf, star, tick: v => { now = v; }, look: i => LOOKS[root.Cinch.SPECIES[i] ? root.Cinch.SPECIES[i].id : 'goldfish'], INK, MILK, CORAL, SUN, PINK, ORANGE, WARN, PONDS, ROPES, KINDS, koi, koiLen, chain, straight, shadow, fish, pike, rope, path, water, ell, forget: () => chains.clear() };
})(window);
