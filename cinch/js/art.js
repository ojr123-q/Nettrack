/* All creatures, rope and plants are drawn in code. Light falls from the top left. */
(function (root) {
  'use strict';
  const INK = '#0b1f4d', MILK = '#ffffff', CORAL = '#ff4a5a', SUN = '#ffcc1f', PINK = '#ff9cc2', TAU = Math.PI * 2;
  const PONDS = [
    { id: 'lagoon', reef: ['#ff6f6a', '#ffb52e', '#ff8fd0'], name: 'Morning', level: 1, water: '#22cfe0', deep: '#0a72dc', light: '#f0ffff', bed: '#ffe9b5', pad: '#3ccf6b', glow: 1, bloom: '#ff8fc4', air: '' },
    { id: 'blossom', reef: ['#ff86b8', '#ffc24a', '#b58bff'], name: 'Blossom', level: 3, water: '#46dcc0', deep: '#0c93b8', light: '#fff6fb', bed: '#ffe4d2', pad: '#5fd266', glow: .9, bloom: '#ff9ccb', air: 'petal' },
    { id: 'sunset', reef: ['#b04be0', '#ffd23f', '#ff5a6e'], name: 'Sunset', level: 4, water: '#ff9f62', deep: '#cf3f7e', light: '#fff2bf', bed: '#ffd592', pad: '#86c94c', glow: .9, bloom: '#ffe48f', air: '' },
    { id: 'moonlit', reef: ['#b06bff', '#28d0c8', '#ff7ac8'], name: 'Moonlit', level: 8, water: '#3d74f2', deep: '#2b1f96', light: '#cfeaff', bed: '#93aef0', pad: '#27b39c', glow: .8, bloom: '#ece6ff', air: 'fly' },
    { id: 'print', reef: ['#e8745a', '#e8b650', '#7fb0a0'], name: 'Woodblock', level: 12, water: '#46a8d8', deep: '#1c5cab', light: '#fff1cf', bed: '#d9c99c', pad: '#86b45f', glow: 0, bloom: '#ff9d86', air: 'petal', print: true }
  ];
  // perk: extra coins at the end of a run, in percent. Never extra score, so friend codes and dailies stay fair
  const ROPES = [
    { id: 'classic', name: 'Basic', price: 0, perk: 0, a: '#ffffff', b: '#ff6a1f' },
    { id: 'candy', name: 'Twisted', price: 250, perk: 2, a: '#ffffff', b: '#ff4f8b' },
    { id: 'kelp', charm: 'leaf', name: 'Forest', price: 750, perk: 4, a: '#cdef72', b: '#2f7d46' },
    { id: 'tiger', charm: 'clamp', name: 'Reinforced', price: 1500, perk: 6, fat: 1.18, a: '#dbe7ee', b: '#5d7182' },
    { id: 'gold', style: 'chain', name: 'Golden', price: 4000, perk: 10, a: '#fff0a8', b: '#d08a12' },
    { id: 'prism', style: 'crystal', name: 'Diamond', price: 10000, perk: 14, a: '#d9fbff', b: '#4bb8f2' },
    { id: 'royal', style: 'royal', name: 'Royal', price: 25000, perk: 18, a: '#ffd45e', b: '#6a2ba8' },
    { id: 'celestial', style: 'cosmic', live: true, name: 'Celestial', price: 75000, perk: 24, a: '#b9a5ff', b: '#241a63' },
    { id: 'infinity', style: 'infinity', live: true, name: 'Infinity', price: 150000, perk: 30, a: '#ffffff', b: '#ff6ad5' }
  ];
  const RARITY = ['#d6ecf8', '#6fe67c', '#56c4ff', '#c58bff', '#ffc51f', '#ff6fd8'];
  /* ---- one look per species. body: half-widths from nose to tail ---- */
  const SLIM = [2.4, 4.2, 5, 5.2, 4.9, 4.2, 3.2, 2.2, 1.4], ROUND = [3.6, 7.6, 10, 10.8, 10, 7.8, 5, 3, 2], EEL = [3.4, 4.6, 4.7, 4.7, 4.6, 4.3, 3.8, 3, 1.8], CHUNK = [4.4, 7.4, 8.6, 8.6, 7.8, 6.4, 4.6, 3, 1.9];
  const LOOKS = {
    goldfish: { c: '#ff6d3a', p: '#ffb37a', pat: 'gold', fin: '#ff9d6e', body: ROUND, len: .86, tail: 1.35 },
    shiner: { c: '#ee4436', p: '#fff6e6', pat: 'line', fin: '#ff9a86', body: SLIM },
    lemon: { c: '#ffe04a', p: '#fffbd0', pat: 'gold', fin: '#fff0a0', body: SLIM, len: .92 },
    sunfish: { c: '#ffbe2e', p: '#ee7a18', pat: 'dots', fin: '#ffe08a', body: ROUND, len: .84 },
    minnow: { c: '#eaf3f6', p: '#7f9fb0', pat: 'line', fin: '#ffffff', body: SLIM },
    bluegill: { c: '#c4e0f6', p: '#4f86c4', pat: 'stripe', fin: '#e6f3ff', body: ROUND, len: .86 },
    barb: { c: '#ff9cc2', p: '#b8306d', pat: 'line', fin: '#ffd0e2' },
    gourami: { c: '#ffb7d6', p: '#ffe6f1', pat: 'half', fin: '#ff8fbd', body: ROUND, len: .9 },
    carp: { c: '#d9653a', p: '#8d2f1d', pat: 'net', fin: '#f0a27e', body: CHUNK, len: 1.05, barbel: 1 },
    perch: { c: '#f0c93a', p: '#5d7326', pat: 'stripe', fin: '#ff8a4a' },
    catfish: { c: '#b4c5d3', p: '#8399a8', pat: 'splash', fin: '#d3dee6', body: [5.2, 8.4, 8.4, 7.2, 6, 4.8, 3.6, 2.6, 1.7], len: 1.05, barbel: 2.2 },
    betta: { c: '#d957b4', p: '#7a2b9c', pat: 'line', fin: '#b14fd0', body: SLIM, tail: 1.75, fins: 1.45 },
    piranha: { c: '#c92f35', p: '#2e3346', pat: 'back', fin: '#ff6a5a', body: ROUND, len: .92, eye: '#ffc531', jaw: 1 },
    angel: { c: '#ffe88a', p: '#4a4230', pat: 'bars', fin: '#fff4c2', body: ROUND, len: .8, fins: 1.75 },
    koi: { c: '#fff8ec', p: '#ee3f2c', pat: 'spot', fin: '#ffffff' },
    trout: { c: '#f6b3c4', p: '#8a3f66', pat: 'trout', fin: '#ffd7e2', len: 1.08 },
    lion: { c: '#e8573d', p: '#fff2dd', pat: 'stripe', fin: '#ffb59c', spines: '#fff2dd', len: .95 },
    eel: { c: '#f7cf1d', p: '#3f3310', pat: 'zap', fin: '#ffe66a', body: EEL, len: 1.5, fins: .5, tail: .6, arcs: '#fffbd0' },
    sword: { c: '#7fb0e2', p: '#eaf5ff', pat: 'half', fin: '#4d7db5', body: SLIM, len: 1.12, sword: 1, tail: 1.2 },
    mandarin: { c: '#b45be0', p: '#f2a2f0', pat: 'maze', fin: '#d98cff', len: .95, fins: 1.25 },
    goldkoi: { c: '#ffd24a', p: '#fffbe0', pat: 'gold', fin: '#fff0a0', scales: 1 },
    arowana: { c: '#ffc21f', p: '#fff6c0', pat: 'mail', fin: '#ff9f1c', body: [3.6, 6.4, 7.6, 7.8, 7.6, 7, 5.8, 4.2, 2.6], len: 1.25, tail: 1.1, barbel: 1.6 },
    oarfish: { c: '#eef4fb', p: '#6f8fc0', pat: 'dots', fin: '#ff4560', body: EEL, len: 1.95, fins: .7, tail: .6, crest: '#ff4560' },
    dragon: { c: '#17997a', p: '#ffd24a', pat: 'mail', fin: '#ff6a3c', len: 1.3, tail: 1.5, fins: 1.4, barbel: 3, horns: '#ffe9a8', crest: '#ff6a3c', eye: '#fff36b' },
    celestial: { c: '#2f2c86', p: '#f4ecff', pat: 'stars', fin: '#a58bff', len: 1.12, tail: 1.8, fins: 1.55, eye: '#ffffff', orbit: '#ffe9a8' },
    leviathan: { c: '#123446', p: '#5cffe0', pat: 'ghost', fin: '#38d9c4', body: [4.6, 8.6, 9.6, 9, 8, 6.6, 5, 3.4, 2], len: 1.35, tail: 1.6, fins: 1.7, eye: '#c9fff4', horns: '#8affea', crest: '#5cffe0', wisps: '#5cffe0' }
  };
  let now = 0; // seconds, set each frame; stands still for people who prefer less motion
  // each regular has its own pattern as well as colour, for colour-blind play
  const KINDS = [
    { c: '#f4513f', p: '#fff6e6', pat: 'patch', fin: '#ff9a86' }, { c: '#ffbe2e', p: '#d9640f', pat: 'stripe', fin: '#ffe08a' },
    { c: '#fff8ec', p: '#ee3f2c', pat: 'spot', fin: '#ffffff' }, { c: '#ff9cc2', p: '#b8306d', pat: 'line', fin: '#ffd0e2' },
    { c: '#ffd24a', p: '#fffbe0', pat: 'gold', fin: '#fff0a0' }
  ];
  const ell = (g, x, y, a, b, r) => { g.beginPath(); g.ellipse(x, y, a, b, r || 0, 0, TAU); g.fill(); };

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
  function normals(p) { return p.map((_, i) => { const q = p[Math.max(0, i - 1)], r = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(q.x - r.x, q.y - r.y) || 1; return { x: (q.x - r.x) / l, y: (q.y - r.y) / l }; }); } // unit vector pointing to the head
  const KOI = [3.2, 5.9, 7.2, 7.5, 7, 5.9, 4.4, 2.9, 1.8], PIKE = [4, 4.6, 6.2, 9, 10, 9.8, 8.4, 5.8, 3.2];
  function hull(g, p, n, w, s, grow) {
    const L = [], R = [], e = grow || 0;
    for (let i = 0; i < p.length; i++) { const k = w[i] * s + e; L.push({ x: p[i].x - n[i].y * k, y: p[i].y + n[i].x * k }); R.push({ x: p[i].x + n[i].y * k, y: p[i].y - n[i].x * k }); }
    const nose = { x: p[0].x + n[0].x * (w[0] * s * 1.25 + e), y: p[0].y + n[0].y * (w[0] * s * 1.25 + e) }, q = [nose, ...L, ...R.reverse()];
    g.beginPath(); let a = q[q.length - 1]; g.moveTo((a.x + nose.x) / 2, (a.y + nose.y) / 2);
    for (let i = 0; i < q.length; i++) { const b = q[(i + 1) % q.length]; g.quadraticCurveTo(q[i].x, q[i].y, (q[i].x + b.x) / 2, (q[i].y + b.y) / 2); }
    g.closePath();
  }
  function tail(g, p, n, s, len, spread, wag) {
    const e = p[p.length - 1], d = n[p.length - 1], bx = -d.x, by = -d.y, sw = Math.sin(wag - 6.2) * .45;
    const at = (f, o) => { const c = Math.cos(o + sw), k = Math.sin(o + sw); return [e.x + (bx * c - by * k) * f * s, e.y + (bx * k + by * c) * f * s]; };
    g.beginPath(); g.moveTo(e.x + d.x * 3 * s, e.y + d.y * 3 * s);
    g.quadraticCurveTo(...at(len * .55, spread * 1.15), ...at(len, spread)); g.quadraticCurveTo(...at(len * .74, spread * .5), ...at(len * .5, 0)); g.quadraticCurveTo(...at(len * .74, -spread * .5), ...at(len, -spread)); g.quadraticCurveTo(...at(len * .55, -spread * 1.15), e.x + d.x * 3 * s, e.y + d.y * 3 * s); g.closePath();
  }
  function fin(g, p, n, side, len, w, sweep) {
    const dx = n.x, dy = n.y, c = Math.cos(sweep), k = -Math.sin(sweep) * side, ox = -dx * c - (-dy) * k, oy = -dx * k + (-dy) * c, r = { x: p.x + dy * -side * w * .55, y: p.y + -dx * -side * w * .55 };
    const tx = r.x + ox * len, ty = r.y + oy * len, px = -oy * side, py = ox * side;
    g.moveTo(r.x + dx * w * .4, r.y + dy * w * .4); g.quadraticCurveTo(r.x + ox * len * .5 - px * w * .8, r.y + oy * len * .5 - py * w * .8, tx, ty); g.quadraticCurveTo(r.x + ox * len * .55 + px * w * .75, r.y + oy * len * .55 + py * w * .75, r.x - dx * w * .5, r.y - dy * w * .5); g.closePath();
  }
  const koiLen = s => 47 * s;
  function koi(g, p, s, k, wag, ink, scales) {
    const n = normals(p), beat = Math.sin(wag * .55) * .22, B = k.body || KOI, ts = k.tail || 1, fs = k.fins || 1; scales = scales || k.scales;
    if (k.wisps || k.arcs || k.orbit || k.spines) under(g, p, n, s, k, wag);
    g.save(); g.lineJoin = g.lineCap = 'round'; const ga = g.globalAlpha;
    const line = ink ? INK : k.o || (k.o = mix(k.c, '#101a55', .68)); g.fillStyle = k.fin || k.p; g.strokeStyle = line; g.lineWidth = 2.7 * s; // stroke first, fill over it: only the outer half of the line shows
    tail(g, p, n, s, 21 * ts, .5, wag); for (const d of [1, -1]) { fin(g, p[2], n[2], d, 16.5 * s * fs, 9 * s, .98 + beat); fin(g, p[5], n[5], d, 9.5 * s * fs, 5.4 * s, .72 - beat); } g.stroke(); g.fill();
    g.globalAlpha = ga * .42; g.strokeStyle = k.c; g.lineWidth = 1.1 * s; const e = p[N - 1], q = n[N - 1], sw = Math.sin(wag - 6.2) * .45; g.beginPath(); for (const o of [-.4, -.24, .24, .4]) { const c = Math.cos(o + sw), z = Math.sin(o + sw); g.moveTo(e.x, e.y); g.lineTo(e.x + (-q.x * c + q.y * z) * 16 * s * ts, e.y + (-q.x * z - q.y * c) * 16 * s * ts); }
    for (const d of [1, -1]) for (const o of [.75, 1.05, 1.35]) { const m = p[2], u = n[2], a = o + beat, c = Math.cos(a), z = -Math.sin(a) * d, x = m.x + u.y * -d * 5 * s, y = m.y + u.x * d * 5 * s; g.moveTo(x, y); g.lineTo(x + (-u.x * c + u.y * z) * 13 * s * fs, y + (-u.x * z - u.y * c) * 13 * s * fs); } g.stroke(); // fin rays
    g.globalAlpha = ga; g.fillStyle = line; hull(g, p, n, B, s, 1.5 * s); g.fill(); hull(g, p, n, B, s); g.fillStyle = k.c; g.fill();
    g.save(); g.clip();
    const blob = (i, side, a, b, r) => { const m = p[i], d = n[i]; ell(g, m.x - d.y * side * s, m.y + d.x * side * s, a * s, b * s, Math.atan2(d.y, d.x) + (r || 0)); };
    const splot = (i, side, rad, q) => { // an uneven, hand-inked patch
      const m = p[i], d = n[i], x = m.x - d.y * side * s, y = m.y + d.x * side * s, a0 = Math.atan2(d.y, d.x), at = j => { const a = a0 + j * TAU / 7, k = rad * s * (.82 + .3 * Math.sin(j * 2.6 + q)); return [x + Math.cos(a) * k * 1.22, y + Math.sin(a) * k * 1.0]; };
      g.beginPath(); let a = at(6), b = at(0); g.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); for (let j = 0; j < 7; j++) { a = at(j); b = at((j + 1) % 7); g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } g.fill();
    };
    const band = (i, w) => { const m = p[i], d = n[i]; g.lineWidth = w * s; g.beginPath(); g.moveTo(m.x - d.y * 12 * s, m.y + d.x * 12 * s); g.quadraticCurveTo(m.x + d.x * 3 * s, m.y + d.y * 3 * s, m.x + d.y * 12 * s, m.y - d.x * 12 * s); g.stroke(); };
    g.fillStyle = g.strokeStyle = k.p;
    if (k.pat === 'patch') { splot(1, -2.5, 4.6, 1); splot(3, 4.4, 6.2, 2.2); splot(4, -5, 5.2, 4); splot(6, .6, 4.6, 5.4); }
    else if (k.pat === 'stripe') [2, 3.0, 4, 5, 6, 7].forEach(i => band(i, 2.1));
    else if (k.pat === 'spot') { splot(1, 0, 4.9, .4); splot(3, 3.6, 5, 3); splot(4, -5, 3.6, 1.4); splot(6, .4, 4, 4.6); }
    else if (k.pat === 'line') { g.lineWidth = 3.4 * s; g.beginPath(); g.moveTo(p[1].x, p[1].y); for (let i = 2; i < N; i++) g.lineTo(p[i].x, p[i].y); g.stroke(); }
    else if (k.pat === 'half') { for (let i = 0; i < 4; i++) blob(i, 0, 5.4, 9.5); }
    else if (k.pat === 'gold') { blob(2, -2.4, 7, 2.2); blob(5, -1.6, 5, 1.5); }
    else if (k.pat === 'net') { g.lineWidth = .9 * s; for (let i = 1; i < N; i++) for (const d of [1, -1]) { const m = p[i], z = n[i], c = p[i - 1]; g.beginPath(); g.moveTo(m.x - z.y * 9 * d * s, m.y + z.x * 9 * d * s); g.lineTo(c.x + z.y * 9 * d * s, c.y - z.x * 9 * d * s); g.stroke(); } }
    else if (k.pat === 'dots' || k.pat === 'trout') { if (k.pat === 'trout') { g.globalAlpha = ga * .6; g.strokeStyle = '#ff5f8f'; g.lineWidth = 3 * s; g.beginPath(); g.moveTo(p[1].x, p[1].y); for (let i = 2; i < N; i++) g.lineTo(p[i].x, p[i].y); g.stroke(); g.globalAlpha = ga; } for (let i = 1; i < 8; i++) for (const o of [-4.4, 0, 4.4]) blob(i, o + Math.sin(i * 2.3 + o) * 1.4, 1.1, 1.1); }
    else if (k.pat === 'bars') [1.6, 3, 5].forEach(i => band(Math.round(i), 3.6));
    else if (k.pat === 'back') { g.lineWidth = 7 * s; g.beginPath(); g.moveTo(p[2].x, p[2].y); for (let i = 3; i < N; i++) g.lineTo(p[i].x, p[i].y); g.stroke(); }
    else if (k.pat === 'splash') { splot(2, 4, 3.4, 1); splot(4, -3.4, 3.2, 3); splot(5, 2.6, 2.4, 2); splot(3, -4.6, 2.2, 5); }
    else if (k.pat === 'zap') { g.lineWidth = 1.9 * s; g.beginPath(); for (let i = 1; i < N; i++) for (const h of [0, 1]) { const m = p[i], q = p[Math.min(N - 1, i + 1)], d = n[i], o = h ? 3 : -3, x = m.x + (q.x - m.x) * h * .5 - d.y * o * s, y = m.y + (q.y - m.y) * h * .5 + d.x * o * s; i === 1 && !h ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); }
    else if (k.pat === 'maze') { g.lineWidth = 1.7 * s; for (const o of [-4, 0, 4]) { g.beginPath(); for (let i = 1; i < N; i++) { const m = p[i], d = n[i], v = o + Math.sin(i * 1.9 + o) * 1.9; i === 1 ? g.moveTo(m.x - d.y * v * s, m.y + d.x * v * s) : g.lineTo(m.x - d.y * v * s, m.y + d.x * v * s); } g.stroke(); } g.fillStyle = '#37d6e0'; blob(1, 0, 2.2, 2.2); }
    else if (k.pat === 'mail') { g.lineWidth = 1.1 * s; for (let i = 2; i < N; i++) for (const o of [-5, -1.7, 1.7, 5]) { const m = p[i], d = n[i], b = Math.atan2(d.y, d.x); g.beginPath(); g.arc(m.x - d.y * o * s, m.y + d.x * o * s, 2.5 * s, b + 1.2, b + 5.08); g.stroke(); } }
    else if (k.pat === 'stars') { for (let i = 0; i < 9; i++) blob(i, 0, 5, 2.4); g.fillStyle = '#6b4fd0'; for (let i = 1; i < 7; i++) blob(i, Math.sin(i * 2) * 3, 5, 3.4); g.fillStyle = k.p; for (let i = 1; i < 8; i++) for (const o of [-4, 1, 4.6]) { const z = .7 + .7 * Math.max(0, Math.sin(now * 3 + i * 2.1 + o)); blob(i, o + Math.sin(i * 3 + o), z, z); } }
    else if (k.pat === 'ghost') { g.globalAlpha = ga * (.65 + .3 * Math.sin(now * 2.4)); g.lineWidth = 1.5 * s; g.beginPath(); g.moveTo(p[1].x, p[1].y); for (let i = 2; i < N; i++) g.lineTo(p[i].x, p[i].y); for (let i = 2; i < 7; i++) for (const o of [1, -1]) { const m = p[i], d = n[i]; g.moveTo(m.x, m.y); g.lineTo(m.x - d.x * 4 * s - d.y * 6 * o * s, m.y - d.y * 4 * s + d.x * 6 * o * s); } g.stroke(); g.globalAlpha = ga; }
    if (!ink) { // rounded form: shade away from the light, sheen towards it
      const along = (ox, oy) => { g.beginPath(); g.moveTo(p[0].x + ox, p[0].y + oy); for (let i = 1; i < N; i++) g.lineTo(p[i].x + ox, p[i].y + oy); g.stroke(); };
      if (scales) { // costly, so only the golden koi and album portraits wear them
        g.lineWidth = .5 * s; g.strokeStyle = 'rgba(70,14,40,.24)'; g.beginPath();
        for (let i = 2; i < 8; i++) for (let h = 0; h < 2; h++) for (let o = -2; o <= 2; o++) { const m = p[i], d = n[i], v = (o + h * .5) * 3 * s, x = m.x - d.y * v + d.x * h * 2.9 * s, y = m.y + d.x * v + d.y * h * 2.9 * s, b = Math.atan2(d.y, d.x); g.moveTo(x + Math.cos(b + 1.25) * 1.7 * s, y + Math.sin(b + 1.25) * 1.7 * s); g.arc(x, y, 1.7 * s, b + 1.25, b + 5.03); }
        g.stroke();
      }
      g.strokeStyle = 'rgba(40,10,90,.17)'; g.lineWidth = 9 * s; along(5.4 * s, 6.4 * s); g.lineWidth = 5 * s; along(5.6 * s, 6.6 * s); g.strokeStyle = 'rgba(190,240,255,.5)'; g.lineWidth = 1.1 * s; along(3.9 * s, 4.7 * s);
      g.strokeStyle = 'rgba(255,255,255,.24)'; g.lineWidth = 4.6 * s; along(-1.7 * s, -2.2 * s); g.strokeStyle = 'rgba(255,255,255,.78)'; g.lineWidth = 1.5 * s; g.beginPath(); g.moveTo(p[1].x - 2 * s, p[1].y - 2.4 * s); for (let i = 2; i < 6; i++) g.lineTo(p[i].x - 2 * s, p[i].y - 2.4 * s); g.stroke();
      { const m = p[1], d = n[1]; g.strokeStyle = 'rgba(70,10,50,.26)'; g.lineWidth = .8 * s; g.beginPath(); for (const o of [1, -1]) { g.moveTo(m.x - d.x * 3.6 * s - d.y * 6.6 * o * s, m.y - d.y * 3.6 * s + d.x * 6.6 * o * s); g.quadraticCurveTo(m.x - d.x * 5.6 * s - d.y * 4 * o * s, m.y - d.y * 5.6 * s + d.x * 4 * o * s, m.x - d.x * 4 * s - d.y * 1.6 * o * s, m.y - d.y * 4 * s + d.x * 1.6 * o * s); } g.stroke(); } // gill plates
    }
    g.restore();
    { const sw = Math.sin(wag * .8 - 2) * 2.2 * s, u = p[3], v = p[6], m = p[5], z = n[5]; g.globalAlpha = ga * .8; g.fillStyle = k.fin || k.p; g.beginPath(); g.moveTo(u.x, u.y); g.quadraticCurveTo(p[4].x - z.y * (1.6 * s + sw), p[4].y + z.x * (1.6 * s + sw), v.x - z.y * sw * 1.5, v.y + z.x * sw * 1.5); g.quadraticCurveTo(m.x, m.y, u.x, u.y); g.fill(); g.globalAlpha = ga; }
    const h = p[1], d = n[1], ax = d.x * 2.8 * s, ay = d.y * 2.8 * s;
    g.strokeStyle = k.fin || k.p; g.lineWidth = .75 * s; g.beginPath(); for (const o of [1, -1]) { const x = p[0].x + d.x * 3 * s - d.y * 2.2 * o * s, y = p[0].y + d.y * 3 * s + d.x * 2.2 * o * s; g.moveTo(x, y); g.quadraticCurveTo(x + d.x * 2 * s - d.y * 1.6 * o * s, y + d.y * 2 * s + d.x * 1.6 * o * s, x + d.x * .4 * s - d.y * 3 * o * s, y + d.y * .4 * s + d.x * 3 * o * s); } g.stroke();
    if (k.barbel > 1 || k.sword || k.horns || k.crest || k.jaw) over(g, p, n, s, k, wag);
    const ew = Math.max(3.4, (B[1] - 1.8)) * .98;
    for (const o of [1, -1]) { const x = h.x + ax - d.y * ew * o * s, y = h.y + ay + d.x * ew * o * s; g.fillStyle = line; ell(g, x, y, 3.3 * s, 3.3 * s); g.fillStyle = k.eye || '#fff'; ell(g, x, y, 2.65 * s, 2.65 * s); g.fillStyle = INK; ell(g, x + d.x * .5 * s, y + d.y * .5 * s, 1.7 * s, 1.7 * s); g.fillStyle = '#fff'; ell(g, x - .45 * s, y - .6 * s, .65 * s, .65 * s); }
    if (k.crown) { const c = p[2]; g.save(); g.translate(c.x, c.y); g.rotate(Math.atan2(n[2].y, n[2].x)); g.fillStyle = '#ffd84d'; g.strokeStyle = INK; g.lineWidth = 1 * s; g.beginPath(); g.moveTo(-3 * s, -5 * s); g.lineTo(5 * s, -5.5 * s); g.lineTo(1.4 * s, -2.6 * s); g.lineTo(6.5 * s, 0); g.lineTo(1.4 * s, 2.6 * s); g.lineTo(5 * s, 5.5 * s); g.lineTo(-3 * s, 5 * s); g.closePath(); g.fill(); g.stroke(); g.restore(); }
    g.restore();
  }
  function shade(g, p, s, w, dx, dy) { g.save(); g.translate(dx, dy); g.fillStyle = 'rgba(6,34,104,.3)'; const n = normals(p); hull(g, p, n, w, s, 1); g.fill(); tail(g, p, n, s, 15, .5, 0); g.fill(); g.restore(); }
  const mix = (a, b, q) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.substr(i, 2), 16) * (1 - q) + parseInt(b.substr(i, 2), 16) * q).toString(16).padStart(2, '0')).join('');
  /* ---- soft light, bubbles and reef: each is painted once, then stamped ---- */
  const stamps = new Map();
  function stamp(key, size, f) { let c = stamps.get(key); if (!c) { c = document.createElement('canvas'); c.width = c.height = size; f(c.getContext('2d'), size); if (stamps.size > 60) stamps.clear(); stamps.set(key, c); } return c; }
  function glow(g, x, y, r, c) { g.drawImage(stamp('g' + c, 96, (q, z) => { const l = q.createRadialGradient(z / 2, z / 2, 0, z / 2, z / 2, z / 2); l.addColorStop(0, c); l.addColorStop(.35, c + '88'); l.addColorStop(1, c + '00'); q.fillStyle = l; q.fillRect(0, 0, z, z); }), x - r, y - r, r * 2, r * 2); }
  function bubble(g, x, y, r) { g.drawImage(stamp('b', 64, q => { q.translate(32, 32); q.fillStyle = 'rgba(255,255,255,.16)'; ell(q, 0, 0, 27, 27); q.strokeStyle = 'rgba(255,255,255,.85)'; q.lineWidth = 3.5; q.beginPath(); q.arc(0, 0, 26, 0, TAU); q.stroke(); q.fillStyle = '#fff'; ell(q, -9, -11, 7, 4.5, -.7); ell(q, 11, 12, 2.6, 2.6); }), x - r, y - r, r * 2, r * 2); }
  const REEF = {
    fan(q, c) { q.lineCap = 'round'; const twig = (x, y, a, l, w) => { const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; q.lineWidth = w; q.beginPath(); q.moveTo(x, y); q.quadraticCurveTo((x + X) / 2 + Math.sin(a) * l * .12, (y + Y) / 2, X, Y); q.stroke(); if (l > 13) for (const d of [-.5, .08, .55]) twig(X, Y, a + d, l * .66, w * .72); }; for (const [s, w] of [[mix(c, '#101a55', .62), 6], [c, 0]]) { q.strokeStyle = s; q.save(); for (const a of [-2.3, -1.57, -.85]) { q.lineWidth = 1; twig(0, 44, a, 34, 12 + w); } q.restore(); } q.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 9; i++) ell(q, Math.cos(-2.6 + i * .27) * 46, 38 + Math.sin(-2.6 + i * .27) * 62, 2.4, 2.4); },
    brain(q, c) { q.fillStyle = mix(c, '#101a55', .62); ell(q, 0, 8, 50, 42); q.fillStyle = c; ell(q, 0, 6, 46, 38); q.strokeStyle = mix(c, '#ffffff', .5); q.lineWidth = 5; q.lineCap = 'round'; for (let i = 0; i < 5; i++) { q.beginPath(); for (let x = -30 + Math.abs(i - 2) * 7; x <= 30 - Math.abs(i - 2) * 7; x += 4) q.lineTo(x, -16 + i * 11 + Math.sin(x * .28 + i) * 3.4); q.stroke(); } },
    star(q, c) { for (const [f, k] of [[mix(c, '#101a55', .62), 1], [c, .86]]) { q.fillStyle = f; q.beginPath(); for (let i = 0; i <= 10; i++) { const a = i * TAU / 10 - .3, r = (i % 2 ? 21 : 48) * k, b = a - TAU / 20, m = (i % 2 ? 40 : 40) * k; i ? q.quadraticCurveTo(Math.cos(b) * m * .86, Math.sin(b) * m * .86, Math.cos(a) * r, Math.sin(a) * r) : q.moveTo(Math.cos(a) * r, Math.sin(a) * r); } q.fill(); } q.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 5; i++) for (const r of [12, 23, 33]) { const a = i * TAU / 5 - .3; ell(q, Math.cos(a) * r, Math.sin(a) * r, 2.7, 2.7); } },
    weed(q, c) { q.lineCap = 'round'; for (const [s, w] of [[mix(c, '#101a55', .62), 17], [c, 11], [mix(c, '#ffffff', .4), 2.6]]) { q.strokeStyle = s; q.lineWidth = w; for (const [x, h, b] of [[-24, 74, -9], [0, 96, 11], [25, 66, 8]]) { q.beginPath(); q.moveTo(x * .5, 48); q.bezierCurveTo(x - b, 20, x + b * 2, 48 - h * .6, x + b * .4, 48 - h); q.stroke(); } } }
  };
  function rock(g, kind, x, y, r, a, c, dpr) { const z = Math.ceil(r * 3 * dpr); g.drawImage(stamp([kind, c, z, a].join(), z, q => { q.scale(dpr, dpr); q.translate(r * 1.5, r * 1.5); q.fillStyle = 'rgba(6,40,110,.2)'; ell(q, 7, 13, r * .72, r * .6); reef(q, kind, 0, 0, r, a, c); }), x - r * 1.5, y - r * 1.5, r * 3, r * 3); } // one that never sways, stamped at its exact size with its shadow
  function reef(g, kind, x, y, r, a, c) { g.save(); g.translate(x, y); g.rotate(a); g.drawImage(stamp(kind + c + (r | 0), Math.min(288, Math.ceil(r * 4)), (q, z) => { q.scale(z / 128, z / 128); q.translate(64, 64); q.save(); q.beginPath(); REEF[kind](q, c); q.restore(); }), -r, -r, r * 2, r * 2); g.restore(); }
  function under(g, p, n, s, k, wag) { // glows, sparks and spines that sit behind the body
    g.save(); g.lineCap = 'round'; const ga = g.globalAlpha;
    if (k.spines) { g.strokeStyle = k.spines; g.lineWidth = 1.5 * s; g.beginPath(); for (const o of [1, -1]) for (let j = 0; j < 6; j++) { const m = p[2 + (j >> 1)], d = n[2], a = .55 + j * .24 + Math.sin(wag * .5 + j) * .06, c = Math.cos(a), z = -Math.sin(a) * o, l = (22 - Math.abs(j - 2.5) * 1.6) * s; g.moveTo(m.x, m.y); g.lineTo(m.x + (-d.x * c + d.y * z) * l, m.y + (-d.x * z - d.y * c) * l); } g.stroke(); }
    if (k.wisps) for (let j = 0; j < 4; j++) { const e = p[8 - j * 2], q = (now * .7 + j * .25) % 1; g.globalAlpha = ga * .26 * (1 - q); g.fillStyle = k.wisps; ell(g, e.x - n[8 - j * 2].x * q * 30 * s, e.y - n[8 - j * 2].y * q * 30 * s, (6 + q * 9) * s, (6 + q * 9) * s); }
    if (k.arcs) { g.strokeStyle = k.arcs; g.lineWidth = 1.2 * s; g.globalAlpha = ga * .95; const f = Math.floor(now * 9); g.beginPath(); for (let j = 0; j < 3; j++) { const i = 1 + (f * 3 + j * 3) % 7, o = (f + j) % 2 ? 1 : -1, m = p[i], d = n[i]; g.moveTo(m.x, m.y); g.lineTo(m.x - d.y * 8 * o * s + d.x * 4 * s, m.y + d.x * 8 * o * s + d.y * 4 * s); g.lineTo(m.x - d.y * 9 * o * s - d.x * 2 * s, m.y + d.x * 9 * o * s - d.y * 2 * s); g.lineTo(m.x - d.y * 15 * o * s, m.y + d.x * 15 * o * s); } g.stroke(); }
    if (k.orbit) for (let j = 0; j < 7; j++) { const a = now * 1.1 + j * TAU / 7, m = p[4]; g.globalAlpha = ga * (.5 + .5 * Math.sin(now * 4 + j)); star(g, m.x + Math.cos(a) * 29 * s, m.y + Math.sin(a) * 19 * s, 2.6 * s, k.orbit); }
    g.restore();
  }
  function star(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? r * .34 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); }
  function over(g, p, n, s, k, wag) { // bills, whiskers, horns and crests
    const h = p[0], d = n[0], at = (f, o) => [h.x + d.x * f * s - d.y * o * s, h.y + d.y * f * s + d.x * o * s]; g.lineCap = 'round';
    if (k.sword) { g.fillStyle = '#e8f3fb'; g.strokeStyle = 'rgba(30,50,90,.5)'; g.lineWidth = .7 * s; g.beginPath(); g.moveTo(...at(1, 1.9)); g.lineTo(...at(21, 0)); g.lineTo(...at(1, -1.9)); g.fill(); g.stroke(); }
    if (k.jaw) { g.fillStyle = '#fff'; g.beginPath(); for (const o of [-2.4, -.8, .8, 2.4]) { g.moveTo(...at(3, o - .8)); g.lineTo(...at(6, o)); g.lineTo(...at(3, o + .8)); } g.fill(); }
    if (k.barbel > 1) { g.strokeStyle = k.fin; g.lineWidth = 1.1 * s; g.beginPath(); for (const o of [1, -1]) { const w = Math.sin(wag * .4 + o) * 2; g.moveTo(...at(2, 2.6 * o)); g.quadraticCurveTo(...at(3 + k.barbel * 2, (5 + k.barbel * 2) * o + w), ...at(-3 - k.barbel * 2, (6 + k.barbel * 3) * o + w)); } g.stroke(); }
    if (k.crest) for (const [c, l] of [[k.crest, 3.4], ['rgba(255,255,255,.45)', .9]]) { g.strokeStyle = c; g.lineWidth = l * s; g.beginPath(); for (let i = 1; i < N; i++) { const m = p[i], z = n[i], v = Math.sin(wag * .6 - i * 1.1) * 1.5 * s; i === 1 ? g.moveTo(m.x, m.y) : g.lineTo(m.x - z.y * v, m.y + z.x * v); } g.stroke(); }
    if (k.horns) { g.strokeStyle = k.horns; g.lineWidth = 2 * s; g.beginPath(); for (const o of [1, -1]) { g.moveTo(...at(-5, 4 * o)); g.quadraticCurveTo(...at(-9, 9 * o), ...at(-16, 8.5 * o)); g.moveTo(...at(-9, 7.6 * o)); g.lineTo(...at(-10, 12 * o)); } g.stroke(); }
  }
  const shadow = (g, p, s, k) => shade(g, p, s, (k && k.body) || KOI, 7, 14);
  const longOf = (s, k) => koiLen(s) * (k.len || 1);
  const fish = (g, x, y, a, s, k, wag) => koi(g, straight(x, y, a, longOf(s, k), wag, 6 * s), s, k, wag);
  function pike(g, p, wag, mode, bite) {
    const n = normals(p), s = 1.12, hot = mode !== 'roam'; shade(g, p, s, PIKE, 9, 19);
    g.save(); g.lineJoin = g.lineCap = 'round';
    g.strokeStyle = '#140f3a'; g.lineWidth = 5;
    g.fillStyle = hot ? '#ff7a2a' : '#7b6bf0'; tail(g, p, n, s, 25, .6, wag); g.stroke(); g.fill(); g.beginPath(); for (const d of [1, -1]) { fin(g, p[3], n[3], d, 17 * s, 8 * s, .8 + Math.sin(wag * .5) * .2); fin(g, p[7], n[7], d, 15 * s, 8 * s, .55); } g.stroke(); g.fill();
    const open = bite > .05, bp = open ? p.slice(1) : p, bn = open ? n.slice(1) : n, bw = open ? PIKE.slice(1) : PIKE;
    hull(g, bp, bn, bw, s, 4); g.fillStyle = hot ? 'rgba(255,214,120,.95)' : 'rgba(255,255,255,.6)'; g.fill(); hull(g, bp, bn, bw, s, 2.4); g.fillStyle = '#140f3a'; g.fill(); // dark line inside a pale rim: readable on every pond
    hull(g, bp, bn, bw, s); g.fillStyle = hot ? '#c3163f' : '#3d349c'; g.fill(); g.save(); g.clip();
    g.fillStyle = hot ? '#ff9a3c' : '#8f83ff'; for (let i = 3; i < N; i++) for (const d of [1, -1]) { const m = p[i], z = n[i]; ell(g, m.x - z.y * 7 * d * s, m.y + z.x * 7 * d * s, 1.5 * s, 4.4 * s, Math.atan2(z.y, z.x) + .35 * d); }
    const along = (ox, oy) => { g.beginPath(); g.moveTo(p[0].x + ox, p[0].y + oy); for (let i = 1; i < N; i++) g.lineTo(p[i].x + ox, p[i].y + oy); g.stroke(); };
    g.lineWidth = 9; g.strokeStyle = 'rgba(0,8,20,.28)'; along(7, 8); g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.42)'; along(-3, -3.4); g.restore();
    if (open) { // jaws hinge at the cheeks; teeth line the inside
      const d = n[1], o = p[1], ln = 25 * s, at = (f, side, b) => { const c = Math.cos(b), z = Math.sin(b), ux = d.x * c - d.y * z, uy = d.x * z + d.y * c; return [o.x + ux * f - uy * side, o.y + uy * f + ux * side]; }, B = bite * .5;
      g.fillStyle = '#7a1226'; g.beginPath(); g.moveTo(o.x, o.y); g.lineTo(...at(ln * .9, 0, B)); g.quadraticCurveTo(...at(ln * .45, 0, 0), ...at(ln * .9, 0, -B)); g.closePath(); g.fill();
      for (const k of [1, -1]) {
        const b = B * k;
        g.fillStyle = '#fffbe8'; for (let i = 0; i < 5; i++) { const f = ln * (.36 + i * .125), z = (3.6 - i * .4) * s; g.beginPath(); g.moveTo(...at(f, 0, b)); g.lineTo(...at(f + ln * .05, -z * k, b)); g.lineTo(...at(f + ln * .1, 0, b)); g.fill(); }
        g.fillStyle = hot ? '#c3163f' : '#3d349c'; g.strokeStyle = '#140f3a'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(...at(-3 * s, 5.4 * s * k, 0)); g.quadraticCurveTo(...at(ln * .5, 6.4 * s * k, b), ...at(ln, 1.2 * s * k, b)); g.quadraticCurveTo(...at(ln * 1.04, -1 * s * k, b), ...at(ln * .92, -.6 * s * k, b)); g.lineTo(...at(2 * s, 0, 0)); g.fill(); g.stroke();
      }
    }
    const h = p[2], d = n[2]; // hooded eyes under a hard brow, and a grin down the long snout
    if (!open) { g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.2; g.beginPath(); for (const o of [1, -1]) { g.moveTo(p[0].x + d.x * 2 - d.y * 2.6 * o, p[0].y + d.y * 2 + d.x * 2.6 * o); g.lineTo(h.x + d.x * 7 - d.y * 3.9 * o, h.y + d.y * 7 + d.x * 3.9 * o); } g.stroke(); }
    for (const o of [1, -1]) { const x = h.x - d.y * 5.2 * o, y = h.y + d.x * 5.2 * o, b = Math.atan2(d.y, d.x); g.fillStyle = '#140f3a'; ell(g, x, y, 5, 4, b + .35 * o); g.fillStyle = hot ? '#ffe14a' : '#ffffff'; ell(g, x, y, 4, 3.1, b + .35 * o); g.fillStyle = hot ? '#b3121f' : INK; ell(g, x + d.x, y + d.y, 1.1, 2.2, b); g.strokeStyle = '#0c1718'; g.lineWidth = 1.7; g.beginPath(); g.moveTo(x - d.x * 3.4 + d.y * 1.6 * o, y - d.y * 3.4 - d.x * 1.6 * o); g.lineTo(x + d.x * 3.6 + d.y * 2.6 * o, y + d.y * 3.6 - d.x * 2.6 * o); g.stroke(); }
    g.restore();
  }

  /* ---- braided rope ---- */
  function path(g, p, closed) {
    g.beginPath(); const l = p[p.length - 1];
    if (closed) { g.moveTo((l.x + p[0].x) / 2, (l.y + p[0].y) / 2); for (let i = 0; i < p.length; i++) { const b = p[(i + 1) % p.length]; g.quadraticCurveTo(p[i].x, p[i].y, (p[i].x + b.x) / 2, (p[i].y + b.y) / 2); } g.closePath(); return; }
    g.moveTo(p[0].x, p[0].y); for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(p[i].x, p[i].y, (p[i].x + p[i + 1].x) / 2, (p[i].y + p[i + 1].y) / 2); g.lineTo(l.x, l.y);
  }
  function even(p, closed, step) { const o = []; let left = 0; const m = p.length + (closed ? 0 : -1); for (let i = 0; i < m; i++) { const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b.x - a.x, b.y - a.y); if (l < .01) continue; let d = left; for (; d < l; d += step) o.push([a.x + (b.x - a.x) * d / l, a.y + (b.y - a.y) * d / l, (b.x - a.x) / l, (b.y - a.y) / l]); left = d - l; } return o; }
  function prism(g) { const q = g.createLinearGradient(0, 0, 400, 120); for (let i = 0; i <= 24; i++) q.addColorStop(i / 24, `hsl(${i * 60 % 360} 88% 55%)`); return q; }
  function charm(g, c) {
    g.strokeStyle = INK; g.lineWidth = 1.4;
    if (c === 'leaf') for (const m of [-1, 1]) { g.fillStyle = m < 0 ? '#7fc04a' : '#3f9a4c'; g.beginPath(); g.ellipse(3 * m, 8 * m, 3.6, 7.5, -.5, 0, TAU); g.fill(); g.stroke(); }
    if (c === 'bell') { g.fillStyle = '#ffd24a'; g.beginPath(); g.arc(0, 9, 5.5, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#fff6cf'; ell(g, -1.6, 7.4, 1.5, 1.5); }
    if (c === 'clamp') { g.fillStyle = '#495665'; g.beginPath(); g.rect(-4.4, -6.8, 8.8, 13.6); g.fill(); g.stroke(); g.fillStyle = '#ffb02e'; g.fillRect(-2.2, -5.8, 4.4, 11.6); g.fillStyle = '#fff0c4'; g.fillRect(-1.6, -5, 1.2, 9); }
    if (c === 'jewel') { g.fillStyle = '#ffd45e'; g.beginPath(); g.arc(0, 0, 7, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#d6304f'; g.beginPath(); g.moveTo(0, -4.4); g.lineTo(4.2, 0); g.lineTo(0, 4.4); g.lineTo(-4.2, 0); g.fill(); g.fillStyle = 'rgba(255,255,255,.75)'; ell(g, -1.2, -1.4, 1, 1); }
    if (c === 'gem') { g.fillStyle = '#d9fbff'; g.beginPath(); g.moveTo(0, -8); g.lineTo(6, 0); g.lineTo(0, 8); g.lineTo(-6, 0); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#7fe0ff'; g.beginPath(); g.moveTo(0, -8); g.lineTo(6, 0); g.lineTo(0, 0); g.fill(); }
  }
  function fancy(g, p, closed, skin, w, heat) {
    g.save(); g.lineCap = g.lineJoin = 'round'; const z = w / 8, y = skin.style;
    g.save(); g.translate(5, 10); path(g, p, closed); g.strokeStyle = 'rgba(4,22,40,.24)'; g.lineWidth = w + 1; g.stroke(); g.restore();
    const line = (c, l) => { g.strokeStyle = c; g.lineWidth = l; g.stroke(); }, each = (st, f) => even(p, closed, st * z).forEach(([a, b, dx, dy], i, l) => { g.save(); g.translate(a, b); g.rotate(Math.atan2(dy, dx)); g.scale(z, z); f(i, l.length); g.restore(); });
    if (y === 'chain') { // solid gold links, every other one seen edge-on
      path(g, p, closed); line('#5b3a08', w * .3);
      each(7.4, i => { if (i % 2) return; g.beginPath(); g.ellipse(0, 0, 7.2, 5, 0, 0, TAU); line(INK, 6); line('#c57f10', 3.6); g.beginPath(); g.ellipse(0, 0, 7.2, 5, 0, 3.5, 5.6); line('#fff3b8', 2.4); g.beginPath(); g.ellipse(0, 0, 7.2, 5, 0, .5, 2.4); line('#f2b52c', 2); });
      each(7.4, i => { if (!(i % 2)) return; g.beginPath(); g.moveTo(-5, 0); g.lineTo(5, 0); line(INK, 6.4); line('#e6a11d', 4); g.beginPath(); g.moveTo(-4, -1); g.lineTo(3, -1); line('#fff6cf', 1.4); });
    } else if (y === 'royal') { // purple velvet between two gold cords, with jewelled clasps
      path(g, p, closed); line(INK, w + 5.4 * z); line('#ffcc33', w + 2.4 * z); line('#8a5a08', w - .4 * z); line('#5b1e9e', w - 1.6 * z); g.save(); g.translate(-w * .1, -w * .13); path(g, p, closed); line('#8d4bd8', w * .26); g.restore();
      each(9, i => { g.beginPath(); g.moveTo(-1.6, -4); g.quadraticCurveTo(1.6, 0, -1.6, 4); line('#ffd968', 1.5); });
      each(54, () => { g.save(); g.scale(1.25, 1.25); g.strokeStyle = INK; g.lineWidth = 1.4; charm(g, 'jewel'); g.restore(); });
    } else if (y === 'crystal') {
      path(g, p, closed); line('rgba(140,225,255,.28)', w * 2.1); line(INK, w * .55); line('#8fe3ff', w * .25);
      each(10, i => { const h = i % 3 ? 5.4 : 7.6; g.beginPath(); g.moveTo(-6.4, 0); g.lineTo(-2.4, -h); g.lineTo(3, -h); g.lineTo(6.4, 0); g.lineTo(3, h); g.lineTo(-2.4, h); g.closePath(); g.fillStyle = '#6fd0fb'; g.fill(); line(INK, 1.6); g.fillStyle = '#e9fdff'; g.beginPath(); g.moveTo(-6, 0); g.lineTo(-2.4, -h + .8); g.lineTo(.4, 0); g.fill(); g.fillStyle = '#2f93dd'; g.beginPath(); g.moveTo(.4, 0); g.lineTo(6, 0); g.lineTo(3, h - .8); g.fill(); const q = Math.sin(now * 3 + i * 1.7); if (q > .8) star(g, -2, -3, 5 * (q - .8) * 5, '#fff'); });
    } else if (y === 'cosmic') {
      path(g, p, closed); line('rgba(140,110,255,.16)', w * 3.4); line('rgba(150,120,255,.28)', w * 2); line('#d9ccff', w * 1.28); line('#1b1450', w); 
      const e = even(p, closed, 6 * z); g.globalAlpha = .75; for (const up of [1, 0]) { g.fillStyle = up ? '#7a4be0' : '#2f6fd8'; g.beginPath(); e.forEach(([x, y, dx, dy], i) => { const a = Math.sin(i * .5 - now * 1.6), o = a * 1.6 * z, t = Math.atan2(dy, dx); if (a > 0 !== !!up) return; x -= dy * o; y += dx * o; g.moveTo(x + Math.cos(t) * 5 * z, y + Math.sin(t) * 5 * z); g.ellipse(x, y, 5 * z, 2.5 * z, t, 0, TAU); }); g.fill(); } g.globalAlpha = 1;
      each(8.5, i => { const q = .5 + .5 * Math.sin(now * 3.4 + i * 2.3); star(g, 0, Math.sin(i * 4.1) * 2.4, i % 4 ? .8 + q : 2 + q * 3.4, i % 4 ? '#fff' : '#ffe9a8'); });
    } else { // infinity: light that never stops running
      const hue = i => `hsl(${(i * 11 - now * 150) % 360} 95% 62%)`;
      path(g, p, closed); line(`hsla(${(now * 60) % 360} 95% 70% / .2)`, w * 3.6); line('rgba(255,255,255,.22)', w * 2.1); line(INK, w + 3.4);
      const l = even(p, closed, 5 * z), CH = [[-3.4, -4.6], [2.2, -4.6], [5.4, 0], [2.2, 4.6], [-3.4, 4.6], [-.4, 0]]; // one fill per colour, not one per link
      const bin = l.map((_, i) => Math.floor((((i * 11 - now * 150) % 360) + 360) % 360 / 15)); for (let h = 0; h < 24; h++) { g.fillStyle = `hsl(${h * 15 + 7} 95% 62%)`; g.beginPath(); l.forEach(([x, y, dx, dy], i) => { if (bin[i] !== h) return; CH.forEach(([a, b], j) => g[j ? 'lineTo' : 'moveTo'](x + (dx * a - dy * b) * z, y + (dy * a + dx * b) * z)); g.closePath(); }); g.fill(); }
      path(g, p, closed); line('rgba(255,255,255,.82)', w * .2);
      each(46, i => { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(5, -8, 12, -6, 12, 0); g.bezierCurveTo(12, 6, 5, 8, 0, 0); g.bezierCurveTo(-5, -8, -12, -6, -12, 0); g.bezierCurveTo(-12, 6, -5, 8, 0, 0); line(INK, 6.4); line('#fff', 3); line(hue(i * 6 + 20), 1); });
      for (let j = 0; j < 3 && l.length; j++) { const o = l[Math.floor(now * 42 + j * l.length / 3) % l.length]; star(g, o[0], o[1], 9 * z, '#fff'); }
    }
    if (heat > 0) { g.globalAlpha = heat * .75; path(g, p, closed); line(CORAL, w + 1); }
    g.restore();
  }
  function rope(g, p, closed, skin, t, w, heat) {
    if (p.length < 2) return; w = (w || 8) * (skin.fat || 1); if (skin.style) return fancy(g, p, closed, skin, w, heat); g.save(); g.lineCap = g.lineJoin = 'round';
    g.save(); g.translate(5, 10); path(g, p, closed); g.strokeStyle = 'rgba(4,22,40,.24)'; g.lineWidth = w + 1; g.stroke(); g.restore();
    path(g, p, closed); g.strokeStyle = INK; g.lineWidth = w + 3; g.stroke(); g.strokeStyle = skin.a; g.lineWidth = w * .8; g.stroke();
    let st = w * .62; if (closed) { let l = 0; for (let i = 0; i < p.length; i++) { const b = p[(i + 1) % p.length]; l += Math.hypot(b.x - p[i].x, b.y - p[i].y); } st = l / (Math.max(4, Math.round(l / st / 2)) * 2) + .0005; }
    const e = even(p, closed, st), k = w * .36; // two sets of slanted strands read as a twist
    for (const odd of [0, 1]) { g.beginPath(); for (let i = odd; i < e.length; i += 2) { const [x, y, dx, dy] = e[i]; g.moveTo(x - dy * k - dx * k * .9, y + dx * k - dy * k * .9); g.lineTo(x + dy * k + dx * k * .9, y - dx * k + dy * k * .9); } g.lineWidth = w * .46; g.strokeStyle = odd ? skin.a : skin.b === 'prism' ? prism(g) : skin.b; g.stroke(); }
    g.save(); g.translate(-w * .16, -w * .2); path(g, p, closed); g.strokeStyle = 'rgba(255,255,255,.34)'; g.lineWidth = w * .16; g.stroke(); g.restore();
    if (skin.charm) for (let i = 6; i < e.length; i += 12) { const [x, y, dx, dy] = e[i]; g.save(); g.translate(x, y); g.rotate(Math.atan2(dy, dx)); g.scale(w / 8, w / 8); charm(g, skin.charm); g.restore(); }
    if (heat > 0) { g.globalAlpha = heat * .75; path(g, p, closed); g.strokeStyle = CORAL; g.lineWidth = w + 1; g.stroke(); }
    g.restore();
  }

  /* ---- plants, drawn once and reused ---- */
  const cache = new Map();
  function pad(g, x, y, r, a, P, flower) {
    const key = P.id + r + (flower ? 'f' : ''); let c = cache.get(key);
    if (!c) {
      c = document.createElement('canvas'); const z = 2.5, R = r * 1.35; c.width = c.height = R * 2 * z; const q = c.getContext('2d'); q.scale(z, z); q.translate(R, R);
      const leaf = e => { q.beginPath(); q.moveTo(r * .1, 0); for (let i = 0; i <= 40; i++) { const b = .2 + i / 40 * (TAU - .4), k = r + e + Math.sin(b * 9) * r * .015; q.lineTo(Math.cos(b) * k, Math.sin(b) * k); } q.closePath(); };
      leaf(0); q.fillStyle = P.pad; q.fill(); q.save(); q.clip(); q.fillStyle = 'rgba(255,255,220,.13)'; ell(q, -r * .3, -r * .35, r * .75, r * .6, .5); q.fillStyle = 'rgba(0,30,40,.16)'; ell(q, r * .75, r * .8, r * .8, r * .55, -.7);
      q.strokeStyle = 'rgba(240,255,210,.32)'; q.lineWidth = 1.4; q.beginPath(); for (let i = 1; i < 12; i++) { const b = i * TAU / 12; q.moveTo(0, 0); q.quadraticCurveTo(Math.cos(b + .1) * r * .5, Math.sin(b + .1) * r * .5, Math.cos(b) * r * .9, Math.sin(b) * r * .9); } q.stroke(); q.restore(); leaf(-1.2); q.strokeStyle = P.print ? INK : mix(P.pad, '#0b1f4d', .66); q.lineWidth = 3; q.stroke();
      if (flower) for (const [m, l, o] of [[9, .56, .92], [8, .42, .97], [6, .27, 1]]) for (let i = 0; i < m; i++) { q.save(); q.rotate(i * TAU / m + l * 3); q.globalAlpha = o; q.fillStyle = P.bloom; q.strokeStyle = 'rgba(150,20,100,.55)'; q.lineWidth = 1.3; q.beginPath(); q.moveTo(0, 0); q.quadraticCurveTo(r * l * .55, -r * .17, r * l, 0); q.quadraticCurveTo(r * l * .55, r * .17, 0, 0); q.fill(); q.stroke(); q.fillStyle = 'rgba(255,255,255,.4)'; ell(q, r * l * .5, -r * .02, r * l * .3, r * .035); q.restore(); }
      if (flower) { q.fillStyle = SUN; ell(q, 0, 0, r * .1, r * .1); q.fillStyle = '#d98a10'; for (let i = 0; i < 6; i++) ell(q, Math.cos(i) * r * .055, Math.sin(i) * r * .055, 1, 1); }
      if (cache.size > 24) cache.clear(); cache.set(key, c);
    }
    const R = r * 1.35; g.save(); g.save(); g.translate(x + 7, y + 15); g.rotate(a); g.fillStyle = 'rgba(6,40,110,.26)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, .2, TAU - .2); g.fill(); g.restore();
    g.translate(x, y); g.rotate(a); g.drawImage(c, -R, -R, R * 2, R * 2); g.restore();
  }
  function water(g, w, h, P, t) { // 2D fallback and shop thumbnails
    g.fillStyle = P.water; g.fillRect(0, 0, w, h); g.fillStyle = P.deep; g.globalAlpha = .55;
    for (let i = 0; i < 4; i++) ell(g, w * (.15 + .27 * i) + Math.sin(t * .13 + i * 2) * 30, h * (.14 + .24 * i), w * .34, h * .1, Math.sin(i * 3) * .4);
    g.strokeStyle = P.light; g.lineWidth = 2; g.lineCap = 'round'; for (let i = 0; i < 13; i++) { const x = (i * 97 + 30) % w, y = (i * 173 + 40) % h, l = 14 + (i * 7) % 20; g.globalAlpha = .2 + .15 * Math.sin(t * .8 + i * 1.7); g.beginPath(); g.moveTo(x - l, y); g.quadraticCurveTo(x, y - 9, x + l, y); g.stroke(); }
    g.globalAlpha = 1;
  }
  root.Art = { mix, glow, bubble, reef, rock, RARITY, LOOKS, longOf, star, tick: v => { now = v; }, look: i => LOOKS[root.Cinch.SPECIES[i] ? root.Cinch.SPECIES[i].id : 'goldfish'], INK, MILK, CORAL, SUN, PINK, PONDS, ROPES, KINDS, koi, koiLen, chain, straight, shadow, fish, pike, rope, path, pad, water, ell, forget: () => chains.clear() };
})(window);
