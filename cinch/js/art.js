/* All art is drawn in code: flat cut-paper koi, twisted ropes, lily pads. */
(function (root) {
  'use strict';
  const INK = '#1b2a49', MILK = '#fff4e0', CORAL = '#ff5d4d', SUN = '#ffc531', PINK = '#ff9cc2', TAU = Math.PI * 2;
  const PONDS = [
    { id: 'lagoon', name: 'Lagoon', level: 1, water: '#29b1c7', deep: '#1c9bb3', light: '#4cc6d6', pad: '#2f9e6b' },
    { id: 'blossom', name: 'Blossom', level: 3, water: '#7cc4c0', deep: '#66b1af', light: '#9bd6cf', pad: '#e88aa8' },
    { id: 'sunset', name: 'Sunset', level: 5, water: '#e98a5b', deep: '#d97547', light: '#f4a578', pad: '#8a5a3c' },
    { id: 'moonlit', name: 'Moonlit', level: 8, water: '#3d5a94', deep: '#314b80', light: '#5472ae', pad: '#2c6e73' }
  ];
  const ROPES = [
    { id: 'classic', name: 'Harbour', price: 0, a: MILK, b: CORAL },
    { id: 'candy', name: 'Candy', price: 250, a: '#ffffff', b: '#ff4f8b' },
    { id: 'kelp', name: 'Kelp', price: 500, a: '#c9f26b', b: '#3d8b4e' },
    { id: 'tiger', name: 'Tiger', price: 900, a: '#ffb02e', b: '#3a2416' },
    { id: 'gold', name: 'Gilded', price: 1500, a: '#ffe27a', b: '#d08a12' },
    { id: 'prism', name: 'Prism', price: 2500, a: '#ffffff', b: 'prism' }
  ];
  // the four pond regulars each carry their own pattern as well as colour, for colour-blind play
  const KINDS = [
    { c: CORAL, p: MILK, pat: 'patch' }, { c: SUN, p: '#e8730c', pat: 'stripe' },
    { c: MILK, p: CORAL, pat: 'spot' }, { c: PINK, p: '#c93d78', pat: 'line' },
    { c: '#ffd84d', p: '#fff9d6', pat: 'gold' }
  ];

  function body(g, wag, s) {
    const t = Math.sin(wag) * 5, m = Math.sin(wag + .9) * 2;
    g.beginPath();
    g.moveTo(17 * s, 0);
    g.bezierCurveTo(15 * s, -8 * s, 2 * s, -9 * s, -11 * s, (-2.5 + m) * s);
    g.lineTo(-24 * s, (-8 + t) * s); g.quadraticCurveTo(-19 * s, t * .8 * s, -24 * s, (8 + t) * s);
    g.lineTo(-11 * s, (2.5 + m) * s);
    g.bezierCurveTo(2 * s, 9 * s, 15 * s, 8 * s, 17 * s, 0); g.closePath();
  }
  const ell = (g, x, y, a, b, r) => { g.beginPath(); g.ellipse(x, y, a, b, r || 0, 0, TAU); g.fill(); };
  function fish(g, x, y, a, s, k, wag) {
    g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = k.c; g.globalAlpha *= .8;
    const f = Math.sin(wag * .7) * .25;
    ell(g, 3 * s, -8.5 * s, 7 * s, 3 * s, .75 + f); ell(g, 3 * s, 8.5 * s, 7 * s, 3 * s, -.75 - f);
    g.globalAlpha /= .8;
    body(g, wag, s); g.fill(); g.save(); g.clip(); g.fillStyle = k.p;
    if (k.pat === 'patch') { ell(g, 4 * s, -5 * s, 6 * s, 4 * s, .3); ell(g, -8 * s, 3 * s, 5 * s, 4 * s, .2); }
    else if (k.pat === 'stripe') for (let i = -2; i < 2; i++) g.fillRect((i * 6 + 2) * s, -12 * s, 2.6 * s, 24 * s);
    else if (k.pat === 'spot') { ell(g, 9 * s, 0, 4.6 * s, 4 * s); ell(g, -3 * s, 4 * s, 3 * s, 2.6 * s); ell(g, -7 * s, -3 * s, 2.4 * s, 2 * s); }
    else if (k.pat === 'line') g.fillRect(-26 * s, -1.6 * s, 36 * s, 3.2 * s);
    else if (k.pat === 'half') g.fillRect(-1 * s, -14 * s, 30 * s, 28 * s);
    else if (k.pat === 'gold') { ell(g, 5 * s, -2 * s, 8 * s, 2 * s, .1); ell(g, -8 * s, 0, 3 * s, 1.4 * s); }
    else if (k.pat === 'net') for (let i = -3; i < 3; i++) { g.save(); g.translate(i * 6 * s, 0); g.rotate(.7); g.fillRect(-.8 * s, -14 * s, 1.6 * s, 28 * s); g.rotate(-1.4); g.fillRect(-.8 * s, -14 * s, 1.6 * s, 28 * s); g.restore(); }
    g.restore();
    g.fillStyle = k.eye || INK; ell(g, 11 * s, -4 * s, 1.6 * s, 1.6 * s); ell(g, 11 * s, 4 * s, 1.6 * s, 1.6 * s);
    if (k.crown) { g.fillStyle = '#ffd84d'; g.strokeStyle = INK; g.lineWidth = 1.1 * s; g.beginPath(); g.moveTo(1 * s, -5 * s); g.lineTo(8 * s, -5.5 * s); g.lineTo(4.6 * s, -2.6 * s); g.lineTo(9.5 * s, 0); g.lineTo(4.6 * s, 2.6 * s); g.lineTo(8 * s, 5.5 * s); g.lineTo(1 * s, 5 * s); g.closePath(); g.fill(); g.stroke(); }
    g.restore();
  }
  function shadow(g, x, y, a, s, wag) {
    g.save(); g.translate(x + 5, y + 9); g.rotate(a); g.fillStyle = 'rgba(16,40,70,.22)'; body(g, wag, s); g.fill(); g.restore();
  }
  function pike(g, x, y, a, wag, mode) {
    const draw = () => {
      const t = Math.sin(wag) * 7;
      g.beginPath(); g.moveTo(35, 0); g.lineTo(31, -5); g.bezierCurveTo(16, -10, -8, -12, -26, -4);
      g.lineTo(-42, -12 + t); g.lineTo(-37, t * .7); g.lineTo(-42, 12 + t); g.lineTo(-26, 4);
      g.bezierCurveTo(-8, 12, 16, 10, 31, 5); g.closePath();
    };
    g.save(); g.translate(x + 6, y + 12); g.rotate(a); g.fillStyle = 'rgba(16,40,70,.25)'; draw(); g.fill(); g.restore();
    g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = mode ? '#2b1631' : INK; ell(g, 6, -11, 9, 3.4, .8); ell(g, 6, 11, 9, 3.4, -.8);
    draw(); g.fill(); g.save(); g.clip(); g.fillStyle = mode ? CORAL : '#3c5078';
    for (let i = 0; i < 4; i++) g.fillRect(-20 + i * 10, -14, 3.4, 28);
    g.restore();
    g.fillStyle = mode ? SUN : MILK; ell(g, 20, -5, 3.4, 3); ell(g, 20, 5, 3.4, 3);
    g.fillStyle = INK; ell(g, 21, -5, 1.5, 1.5); ell(g, 21, 5, 1.5, 1.5);
    g.fillStyle = MILK; g.beginPath(); for (let i = 0; i < 3; i++) { g.moveTo(26 + i * 3, -4 + i); g.lineTo(28 + i * 3, -7 + i); g.lineTo(29 + i * 3, -3 + i); g.moveTo(26 + i * 3, 4 - i); g.lineTo(28 + i * 3, 7 - i); g.lineTo(29 + i * 3, 3 - i); } if (mode) g.fill();
    g.restore();
  }
  function path(g, p, closed) {
    g.beginPath(); g.moveTo(p[0].x, p[0].y);
    for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(p[i].x, p[i].y, (p[i].x + p[i + 1].x) / 2, (p[i].y + p[i + 1].y) / 2);
    const l = p[p.length - 1]; g.lineTo(l.x, l.y); if (closed) g.closePath();
  }
  function prism(g) { const q = g.createLinearGradient(0, 0, 400, 120); for (let i = 0; i <= 24; i++) q.addColorStop(i / 24, `hsl(${i * 60 % 360} 88% 55%)`); return q; }
  function rope(g, p, closed, skin, t, w, heat) {
    if (p.length < 2) return;
    w = w || 8; g.save(); g.lineCap = g.lineJoin = 'round';
    g.save(); g.translate(3, 6); path(g, p, closed); g.strokeStyle = 'rgba(16,40,70,.25)'; g.lineWidth = w; g.stroke(); g.restore();
    path(g, p, closed); g.strokeStyle = INK; g.lineWidth = w + 3.5; g.stroke();
    g.strokeStyle = skin.a; g.lineWidth = w; g.stroke();
    g.lineCap = 'butt'; g.setLineDash([6, 8]); g.lineDashOffset = -t * 14; g.lineWidth = w * .8;
    g.strokeStyle = skin.b === 'prism' ? prism(g) : skin.b; g.stroke(); g.setLineDash([]);
    if (heat > 0) { g.globalAlpha = heat; g.strokeStyle = CORAL; g.lineWidth = w + 1; g.stroke(); }
    g.restore();
  }
  function pad(g, x, y, r, a, c, flower) {
    g.save(); g.translate(x, y); g.rotate(a);
    g.save(); g.translate(4, 8); g.fillStyle = 'rgba(16,40,70,.2)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, .25, TAU - .25); g.fill(); g.restore();
    g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, .25, TAU - .25); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 2; g.beginPath(); for (let i = 1; i < 7; i++) { const b = i * TAU / 7; g.moveTo(0, 0); g.lineTo(Math.cos(b) * r * .8, Math.sin(b) * r * .8); } g.stroke();
    if (flower) { g.fillStyle = MILK; for (let i = 0; i < 7; i++) { const b = i * TAU / 7; ell(g, Math.cos(b) * r * .26, Math.sin(b) * r * .26, r * .27, r * .13, b); } g.fillStyle = SUN; ell(g, 0, 0, r * .14, r * .14); }
    g.restore();
  }
  function water(g, w, h, pond, t) {
    g.fillStyle = pond.water; g.fillRect(0, 0, w, h);
    g.fillStyle = pond.deep;
    for (let i = 0; i < 4; i++) { const x = w * (.15 + .27 * i) + Math.sin(t * .13 + i * 2) * 30, y = h * (.14 + .24 * i) + Math.cos(t * .1 + i) * 24; ell(g, x, y, w * .3, h * .085, Math.sin(i * 3) * .4); }
    g.strokeStyle = pond.light; g.lineWidth = 3; g.lineCap = 'round';
    for (let i = 0; i < 13; i++) {
      const x = (i * 97 + 30 + Math.sin(t * .3 + i) * 14) % w, y = (i * 173 + 40) % h, l = 14 + (i * 7) % 20;
      g.globalAlpha = .45 + .4 * Math.sin(t * .8 + i * 1.7); g.beginPath(); g.moveTo(x - l, y); g.quadraticCurveTo(x - l / 2, y - 6, x, y); g.quadraticCurveTo(x + l / 2, y + 6, x + l, y); g.stroke();
    }
    g.globalAlpha = 1;
  }
  root.Art = { INK, MILK, CORAL, SUN, PINK, PONDS, ROPES, KINDS, fish, shadow, pike, rope, path, pad, water, ell };
})(window);
