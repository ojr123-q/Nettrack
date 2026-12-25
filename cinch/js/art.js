/* All creatures, rope and plants are drawn in code. Light falls from the top left. */
(function (root) {
  'use strict';
  const INK = '#16233f', MILK = '#fff6e6', CORAL = '#f4513f', SUN = '#ffc43a', PINK = '#ff9cc2', TAU = Math.PI * 2;
  const PONDS = [
    { id: 'lagoon', name: 'Morning', level: 1, water: '#1f9aa3', deep: '#0c5f76', light: '#d8fff0', bed: '#b9a67c', pad: '#3f9a5c', glow: 1, bloom: '#ffd9e6', air: '' },
    { id: 'blossom', name: 'Blossom', level: 3, water: '#5aa58f', deep: '#23685f', light: '#fff3e8', bed: '#c3b59a', pad: '#5d9e58', glow: .85, bloom: '#ffb3cd', air: 'petal' },
    { id: 'sunset', name: 'Sunset', level: 5, water: '#c86f4f', deep: '#7c3450', light: '#ffe0a0', bed: '#d39a66', pad: '#6d7a3c', glow: .9, bloom: '#ffe3b0', air: '' },
    { id: 'moonlit', name: 'Moonlit', level: 8, water: '#27508a', deep: '#0f2350', light: '#b9dcff', bed: '#5a6f94', pad: '#2c6b68', glow: .75, bloom: '#e6ecff', air: 'fly' },
    { id: 'print', name: 'Woodblock', level: 12, water: '#3f7f9f', deep: '#1f4a73', light: '#f3e6c8', bed: '#c9b78f', pad: '#7a9a5a', glow: 0, bloom: '#f3a08c', air: 'petal', print: true }
  ];
  const ROPES = [
    { id: 'classic', name: 'Harbour', price: 0, a: '#fff1d6', b: '#f4513f' },
    { id: 'candy', name: 'Candy', price: 250, a: '#ffffff', b: '#ff4f8b' },
    { id: 'kelp', name: 'Kelp', price: 750, a: '#cdef72', b: '#2f7d46' },
    { id: 'tiger', name: 'Tiger', price: 1500, a: '#ffb02e', b: '#3a2416' },
    { id: 'gold', name: 'Gilded', price: 3000, a: '#fff0a8', b: '#d08a12' },
    { id: 'prism', name: 'Prism', price: 6000, a: '#ffffff', b: 'prism' }
  ];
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
      let b = Math.atan2(c[i].y - c[i - 1].y, c[i].x - c[i - 1].x), d = b - pa; d = Math.atan2(Math.sin(d), Math.cos(d)); d = Math.max(-.42, Math.min(.42, d)); b = pa + d;
      c[i].x = c[i - 1].x + Math.cos(b) * seg; c[i].y = c[i - 1].y + Math.sin(b) * seg; pa = b;
    }
    return c.map((p, i) => { const q = c[Math.max(0, i - 1)], r = c[Math.min(N - 1, i + 1)], l = Math.hypot(r.x - q.x, r.y - q.y) || 1, o = Math.sin(wag - i * .62) * amp * (i / N) ** 1.5; return { x: p.x - (r.y - q.y) / l * o, y: p.y + (r.x - q.x) / l * o }; });
  }
  function normals(p) { return p.map((_, i) => { const q = p[Math.max(0, i - 1)], r = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(q.x - r.x, q.y - r.y) || 1; return { x: (q.x - r.x) / l, y: (q.y - r.y) / l }; }); } // unit vector pointing to the head
  const KOI = [3.6, 7, 8.4, 8.5, 7.7, 6.3, 4.7, 3.2, 2.1], PIKE = [2.6, 5.4, 8.6, 10.6, 11.4, 11, 9.4, 6.4, 3.6];
  function hull(g, p, n, w, s, grow) {
    const L = [], R = [], e = grow || 0;
    for (let i = 0; i < p.length; i++) { const k = w[i] * s + e; L.push({ x: p[i].x - n[i].y * k, y: p[i].y + n[i].x * k }); R.push({ x: p[i].x + n[i].y * k, y: p[i].y - n[i].x * k }); }
    const nose = { x: p[0].x + n[0].x * (w[0] * s * 1.25 + e), y: p[0].y + n[0].y * (w[0] * s * 1.25 + e) }, q = [nose, ...L, ...R.reverse()];
    g.beginPath(); let a = q[q.length - 1]; g.moveTo((a.x + nose.x) / 2, (a.y + nose.y) / 2);
    for (let i = 0; i < q.length; i++) { const b = q[(i + 1) % q.length]; g.quadraticCurveTo(q[i].x, q[i].y, (q[i].x + b.x) / 2, (q[i].y + b.y) / 2); }
    g.closePath();
  }
  function tail(g, p, n, s, len, spread, wag) {
    const e = p[p.length - 1], d = n[p.length - 1], bx = -d.x, by = -d.y, sw = Math.sin(wag - 6.2) * .35;
    const at = (f, o) => { const c = Math.cos(o + sw), k = Math.sin(o + sw); return [e.x + (bx * c - by * k) * f * s, e.y + (bx * k + by * c) * f * s]; };
    g.beginPath(); g.moveTo(e.x + d.x * 3 * s, e.y + d.y * 3 * s);
    g.quadraticCurveTo(...at(len * .55, spread * 1.15), ...at(len, spread)); g.quadraticCurveTo(...at(len * .74, spread * .5), ...at(len * .5, 0)); g.quadraticCurveTo(...at(len * .74, -spread * .5), ...at(len, -spread)); g.quadraticCurveTo(...at(len * .55, -spread * 1.15), e.x + d.x * 3 * s, e.y + d.y * 3 * s); g.closePath();
  }
  function fin(g, p, n, side, len, w, sweep) {
    const dx = n.x, dy = n.y, c = Math.cos(sweep), k = -Math.sin(sweep) * side, ox = -dx * c - (-dy) * k, oy = -dx * k + (-dy) * c, r = { x: p.x + dy * -side * w * .55, y: p.y + -dx * -side * w * .55 };
    const tx = r.x + ox * len, ty = r.y + oy * len, px = -oy * side, py = ox * side;
    g.moveTo(r.x + dx * w * .4, r.y + dy * w * .4); g.quadraticCurveTo(r.x + ox * len * .5 - px * w * .8, r.y + oy * len * .5 - py * w * .8, tx, ty); g.quadraticCurveTo(r.x + ox * len * .55 + px * w * .75, r.y + oy * len * .55 + py * w * .75, r.x - dx * w * .5, r.y - dy * w * .5); g.closePath();
  }
  const koiLen = s => 40 * s;
  function koi(g, p, s, k, wag, ink) {
    const n = normals(p), beat = Math.sin(wag * .55) * .22;
    g.save(); g.lineJoin = g.lineCap = 'round'; const ga = g.globalAlpha;
    g.fillStyle = k.fin || k.p; g.globalAlpha = ga * .74;
    tail(g, p, n, s, 17, .52, wag); g.fill(); if (ink) { g.strokeStyle = INK; g.lineWidth = 1.1; g.stroke(); }
    g.beginPath(); for (const d of [1, -1]) { fin(g, p[2], n[2], d, 14 * s, 7 * s, .95 + beat); fin(g, p[5], n[5], d, 8 * s, 4.4 * s, .7 - beat); } g.fill(); if (ink) g.stroke();
    g.globalAlpha = ga * .3; g.strokeStyle = k.c; g.lineWidth = .8 * s; const e = p[N - 1], q = n[N - 1], sw = Math.sin(wag - 6.2) * .35; g.beginPath(); for (const o of [-.36, -.12, .12, .36]) { const c = Math.cos(o + sw), z = Math.sin(o + sw); g.moveTo(e.x, e.y); g.lineTo(e.x + (-q.x * c + q.y * z) * 13 * s, e.y + (-q.x * z - q.y * c) * 13 * s); } g.stroke();
    g.globalAlpha = ga; hull(g, p, n, KOI, s); g.fillStyle = k.c; g.fill(); if (ink) { g.strokeStyle = INK; g.lineWidth = 1.3; g.stroke(); }
    g.save(); g.clip();
    const blob = (i, side, a, b, r) => { const m = p[i], d = n[i]; ell(g, m.x - d.y * side * s, m.y + d.x * side * s, a * s, b * s, Math.atan2(d.y, d.x) + (r || 0)); };
    const band = (i, w) => { const m = p[i], d = n[i]; g.lineWidth = w * s; g.beginPath(); g.moveTo(m.x - d.y * 12 * s, m.y + d.x * 12 * s); g.quadraticCurveTo(m.x + d.x * 3 * s, m.y + d.y * 3 * s, m.x + d.y * 12 * s, m.y - d.x * 12 * s); g.stroke(); };
    g.fillStyle = g.strokeStyle = k.p;
    if (k.pat === 'patch') { blob(2, 4, 6.5, 5, .3); blob(4, -4, 6, 4.4, -.2); blob(6, 2, 4.4, 3.4); }
    else if (k.pat === 'stripe') [2, 3.0, 4, 5, 6, 7].forEach(i => band(i, 2.1));
    else if (k.pat === 'spot') { blob(1, 0, 4.8, 4.4); blob(3, 4, 4.6, 3.4, .2); blob(4, -4.4, 3.8, 2.8); blob(6, 0, 3.8, 2.6); }
    else if (k.pat === 'line') { g.lineWidth = 3.4 * s; g.beginPath(); g.moveTo(p[1].x, p[1].y); for (let i = 2; i < N; i++) g.lineTo(p[i].x, p[i].y); g.stroke(); }
    else if (k.pat === 'half') { for (let i = 0; i < 4; i++) blob(i, 0, 5.4, 9.5); }
    else if (k.pat === 'gold') { blob(2, -2.4, 7, 2.2); blob(5, -1.6, 5, 1.5); }
    else if (k.pat === 'net') { g.lineWidth = .9 * s; for (let i = 1; i < N; i++) for (const d of [1, -1]) { const m = p[i], z = n[i], c = p[i - 1]; g.beginPath(); g.moveTo(m.x - z.y * 9 * d * s, m.y + z.x * 9 * d * s); g.lineTo(c.x + z.y * 9 * d * s, c.y - z.x * 9 * d * s); g.stroke(); } }
    if (!ink) { // rounded form: shade away from the light, sheen towards it
      const along = (ox, oy) => { g.beginPath(); g.moveTo(p[0].x + ox, p[0].y + oy); for (let i = 1; i < N; i++) g.lineTo(p[i].x + ox, p[i].y + oy); g.stroke(); };
      g.lineWidth = 6.5 * s; g.strokeStyle = 'rgba(60,14,40,.17)'; along(5.6 * s, 6.6 * s);
      g.lineWidth = 3.2 * s; g.strokeStyle = 'rgba(255,255,255,.30)'; along(-2.4 * s, -2.8 * s);
      g.lineWidth = 1.1 * s; g.strokeStyle = 'rgba(60,14,40,.22)'; g.beginPath(); g.moveTo(p[3].x, p[3].y); g.lineTo(p[4].x, p[4].y); g.lineTo(p[5].x, p[5].y); g.stroke();
    }
    g.restore();
    const h = p[1], d = n[1], ax = d.x * 2.8 * s, ay = d.y * 2.8 * s;
    g.strokeStyle = k.fin || k.p; g.lineWidth = .9 * s; g.beginPath(); for (const o of [1, -1]) { const x = p[0].x + d.x * 3 * s - d.y * 2 * o * s, y = p[0].y + d.y * 3 * s + d.x * 2 * o * s; g.moveTo(x, y); g.quadraticCurveTo(x + d.x * 4 * s - d.y * 2 * o * s, y + d.y * 4 * s + d.x * 2 * o * s, x + d.x * 3 * s - d.y * 5 * o * s, y + d.y * 3 * s + d.x * 5 * o * s); } g.stroke();
    for (const o of [1, -1]) { const x = h.x + ax - d.y * 5 * o * s, y = h.y + ay + d.x * 5 * o * s; g.fillStyle = k.eye || INK; ell(g, x, y, 1.75 * s, 1.75 * s); g.fillStyle = '#fff'; ell(g, x - .5 * s, y - .6 * s, .6 * s, .6 * s); }
    if (k.crown) { const c = p[2]; g.save(); g.translate(c.x, c.y); g.rotate(Math.atan2(n[2].y, n[2].x)); g.fillStyle = '#ffd84d'; g.strokeStyle = INK; g.lineWidth = 1 * s; g.beginPath(); g.moveTo(-3 * s, -5 * s); g.lineTo(5 * s, -5.5 * s); g.lineTo(1.4 * s, -2.6 * s); g.lineTo(6.5 * s, 0); g.lineTo(1.4 * s, 2.6 * s); g.lineTo(5 * s, 5.5 * s); g.lineTo(-3 * s, 5 * s); g.closePath(); g.fill(); g.stroke(); g.restore(); }
    g.restore();
  }
  function shade(g, p, s, w, dx, dy) { g.save(); g.translate(dx, dy); g.fillStyle = 'rgba(4,22,40,.13)'; const n = normals(p); hull(g, p, n, w, s, 2.5); g.fill(); hull(g, p, n, w, s, -1); g.fill(); tail(g, p, n, s, 15, .5, 0); g.fill(); g.restore(); }
  const shadow = (g, p, s) => shade(g, p, s, KOI, 7, 14);
  const fish = (g, x, y, a, s, k, wag) => koi(g, straight(x, y, a, koiLen(s), wag, 6 * s), s, k, wag);
  function pike(g, p, wag, mode, bite) {
    const n = normals(p), s = 1.12, hot = mode !== 'roam'; shade(g, p, s, PIKE, 9, 19);
    g.save(); g.lineJoin = g.lineCap = 'round';
    g.fillStyle = hot ? '#c8465a' : '#31513f'; tail(g, p, n, s, 25, .6, wag); g.fill(); g.beginPath(); for (const d of [1, -1]) { fin(g, p[3], n[3], d, 17 * s, 8 * s, .8 + Math.sin(wag * .5) * .2); fin(g, p[7], n[7], d, 15 * s, 8 * s, .55); } g.fill();
    if (bite > .05) { // gaping jaw
      const d = n[0], o = p[0], ln = 15 * s; g.fillStyle = '#5a0f1c'; g.beginPath(); g.moveTo(o.x, o.y); for (const k of [1, -1]) { const b = bite * .5 * k; g.lineTo(o.x + (d.x * Math.cos(b) - d.y * Math.sin(b)) * ln, o.y + (d.x * Math.sin(b) + d.y * Math.cos(b)) * ln); } g.closePath(); g.fill();
      g.strokeStyle = '#223a31'; g.lineWidth = 5 * s; for (const k of [1, -1]) { const b = bite * .55 * k; g.beginPath(); g.moveTo(o.x, o.y); g.lineTo(o.x + (d.x * Math.cos(b) - d.y * Math.sin(b)) * ln, o.y + (d.x * Math.sin(b) + d.y * Math.cos(b)) * ln); g.stroke(); }
      g.strokeStyle = '#fff'; g.lineWidth = 1.6; for (const k of [1, -1]) for (let i = 1; i < 4; i++) { const b = bite * .5 * k, x = o.x + (d.x * Math.cos(b) - d.y * Math.sin(b)) * ln * i / 3.4, y = o.y + (d.x * Math.sin(b) + d.y * Math.cos(b)) * ln * i / 3.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + d.y * 4 * k, y - d.x * 4 * k); g.stroke(); }
    }
    hull(g, p, n, PIKE, s, 2.2); g.fillStyle = hot ? 'rgba(255,190,150,.9)' : 'rgba(200,222,235,.62)'; g.fill(); // pale rim: readable on every pond
    hull(g, p, n, PIKE, s); g.fillStyle = '#2c4a3c'; g.fill(); g.save(); g.clip();
    g.fillStyle = hot ? '#f0735a' : '#8fb27a'; for (let i = 2; i < N; i++) for (const d of [1, -1]) { const m = p[i], z = n[i]; ell(g, m.x - z.y * 7.5 * d * s, m.y + z.x * 7.5 * d * s, 2.2 * s, 4.6 * s, Math.atan2(z.y, z.x)); }
    const along = (ox, oy) => { g.beginPath(); g.moveTo(p[0].x + ox, p[0].y + oy); for (let i = 1; i < N; i++) g.lineTo(p[i].x + ox, p[i].y + oy); g.stroke(); };
    g.lineWidth = 9; g.strokeStyle = 'rgba(0,8,20,.28)'; along(7, 8); g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.20)'; along(-3, -3.4); g.restore();
    const h = p[2], d = n[2]; for (const o of [1, -1]) { const x = h.x + d.x * 5 - d.y * 5.6 * o, y = h.y + d.y * 5 + d.x * 5.6 * o; g.fillStyle = hot ? '#ffd24a' : '#e6e2c0'; ell(g, x, y, 3.3, 3.3); g.fillStyle = hot ? '#b3121f' : INK; ell(g, x + d.x * .7, y + d.y * .7, 1.7, 1.7); }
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
  function rope(g, p, closed, skin, t, w, heat) {
    if (p.length < 2) return; w = w || 8; g.save(); g.lineCap = g.lineJoin = 'round';
    g.save(); g.translate(5, 10); path(g, p, closed); g.strokeStyle = 'rgba(4,22,40,.24)'; g.lineWidth = w + 1; g.stroke(); g.restore();
    path(g, p, closed); g.strokeStyle = INK; g.lineWidth = w + 3; g.stroke(); g.strokeStyle = skin.a; g.lineWidth = w * .8; g.stroke();
    const e = even(p, closed, w * .62), k = w * .36; // two sets of slanted strands read as a twist
    for (const odd of [0, 1]) { g.beginPath(); for (let i = odd; i < e.length; i += 2) { const [x, y, dx, dy] = e[i]; g.moveTo(x - dy * k - dx * k * .9, y + dx * k - dy * k * .9); g.lineTo(x + dy * k + dx * k * .9, y - dx * k + dy * k * .9); } g.lineWidth = w * .46; g.strokeStyle = odd ? skin.a : skin.b === 'prism' ? prism(g) : skin.b; g.stroke(); }
    g.save(); g.translate(-w * .16, -w * .2); path(g, p, closed); g.strokeStyle = 'rgba(255,255,255,.34)'; g.lineWidth = w * .16; g.stroke(); g.restore();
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
      q.strokeStyle = 'rgba(240,255,210,.32)'; q.lineWidth = 1.4; q.beginPath(); for (let i = 1; i < 12; i++) { const b = i * TAU / 12; q.moveTo(0, 0); q.quadraticCurveTo(Math.cos(b + .1) * r * .5, Math.sin(b + .1) * r * .5, Math.cos(b) * r * .9, Math.sin(b) * r * .9); } q.stroke(); q.restore(); leaf(-1.2); q.strokeStyle = P.print ? INK : 'rgba(235,255,200,.45)'; q.lineWidth = P.print ? 1.6 : 1.5; q.stroke();
      if (flower) for (const [m, l, o] of [[9, .56, .92], [8, .42, .97], [6, .27, 1]]) for (let i = 0; i < m; i++) { q.save(); q.rotate(i * TAU / m + l * 3); q.globalAlpha = o; q.fillStyle = P.bloom; q.strokeStyle = 'rgba(150,40,90,.28)'; q.lineWidth = .8; q.beginPath(); q.moveTo(0, 0); q.quadraticCurveTo(r * l * .55, -r * .17, r * l, 0); q.quadraticCurveTo(r * l * .55, r * .17, 0, 0); q.fill(); q.stroke(); q.fillStyle = 'rgba(255,255,255,.4)'; ell(q, r * l * .5, -r * .02, r * l * .3, r * .035); q.restore(); }
      if (flower) { q.fillStyle = SUN; ell(q, 0, 0, r * .1, r * .1); q.fillStyle = '#d98a10'; for (let i = 0; i < 6; i++) ell(q, Math.cos(i) * r * .055, Math.sin(i) * r * .055, 1, 1); }
      if (cache.size > 24) cache.clear(); cache.set(key, c);
    }
    const R = r * 1.35; g.save(); g.save(); g.translate(x + 7, y + 15); g.rotate(a); g.fillStyle = 'rgba(4,22,40,.22)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, .2, TAU - .2); g.fill(); g.restore();
    g.translate(x, y); g.rotate(a); g.drawImage(c, -R, -R, R * 2, R * 2); g.restore();
  }
  function water(g, w, h, P, t) { // 2D fallback and shop thumbnails
    g.fillStyle = P.water; g.fillRect(0, 0, w, h); g.fillStyle = P.deep; g.globalAlpha = .55;
    for (let i = 0; i < 4; i++) ell(g, w * (.15 + .27 * i) + Math.sin(t * .13 + i * 2) * 30, h * (.14 + .24 * i), w * .34, h * .1, Math.sin(i * 3) * .4);
    g.strokeStyle = P.light; g.lineWidth = 2; g.lineCap = 'round'; for (let i = 0; i < 13; i++) { const x = (i * 97 + 30) % w, y = (i * 173 + 40) % h, l = 14 + (i * 7) % 20; g.globalAlpha = .2 + .15 * Math.sin(t * .8 + i * 1.7); g.beginPath(); g.moveTo(x - l, y); g.quadraticCurveTo(x, y - 9, x + l, y); g.stroke(); }
    g.globalAlpha = 1;
  }
  root.Art = { INK, MILK, CORAL, SUN, PINK, PONDS, ROPES, KINDS, koi, koiLen, chain, straight, shadow, fish, pike, rope, path, pad, water, ell, forget: () => chains.clear() };
})(window);
