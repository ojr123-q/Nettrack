/* CINCH app: rendering, screens, progression, save. Game rules live in sim.js. */
(function () {
  'use strict';
  const { Sim, W, H, DT, hash, Code, nearPath } = Cinch, A = Art, $ = id => document.getElementById(id);
  const fmt = n => Math.round(n).toLocaleString('en-GB'), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

  /* ---- save: one versioned key, merged over defaults, never throws ---- */
  const KEY = 'cinch.v1';
  const fresh = () => ({ v: 1, coins: 0, best: 0, xp: 0, runs: 0, taught: false, rope: 'classic', ropes: ['classic'], pond: 'lagoon', feats: {}, seen: 0, daily: { date: '', score: 0, days: 0 }, set: { sound: true, music: true, haptics: true, lift: true } });
  function load() {
    const d = fresh();
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && typeof s === 'object' && s.v === 1) for (const k in d) {
        if (s[k] == null || typeof s[k] !== typeof d[k] || Array.isArray(s[k]) !== Array.isArray(d[k])) continue;
        d[k] = typeof d[k] === 'object' && !Array.isArray(d[k]) ? Object.assign(d[k], s[k]) : s[k];
      }
    } catch (e) { /* corrupt or blocked storage: play on with defaults */ }
    for (const k of ['coins', 'best', 'xp', 'runs']) if (!Number.isFinite(d[k]) || d[k] < 0) d[k] = 0;
    if (!d.ropes.includes('classic')) d.ropes.push('classic');
    return d;
  }
  let S = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* memory only */ } };

  /* ---- progression ---- */
  const need = l => 250 + l * 150;
  function level(xp) { let l = 1; while (xp >= need(l)) { xp -= need(l); l++; } return { l, xp, need: need(l) }; }
  const FEATS = [ // each feat brings a new fish to live in your pond
    { id: 'first', n: 'Pip', d: 'Bank your first loop', k: { c: '#ff8a3d', p: '#fff4e0', pat: 'half' } },
    { id: 'match', n: 'Trio', d: 'Loop 3+ of one colour', k: { c: '#fff4e0', p: '#ff9cc2', pat: 'stripe' } },
    { id: 'eight', n: 'Bruno', d: '8 in one loop', k: { c: '#8a4b2a', p: '#ffc531', pat: 'spot' }, s: 1.15 },
    { id: 'gold', n: 'Midas', d: 'Catch a golden koi', k: { c: '#ffd84d', p: '#fff9d6', pat: 'gold' } },
    { id: 'close', n: 'Nerva', d: 'Let go with a pike on the rope', k: { c: '#1b2a49', p: '#ff5d4d', pat: 'line', eye: '#ffc531' } },
    { id: 'combo', n: 'Quint', d: 'Reach a x5 combo', k: { c: '#ff5d4d', p: '#ffc531', pat: 'net' } },
    { id: 's25', n: 'Pearl', d: 'Score 25,000', k: { c: '#ffffff', p: '#cfe8ee', pat: 'net' } },
    { id: 'daily', n: 'Dawn', d: 'Finish a daily pond', k: { c: '#ff9cc2', p: '#ffc531', pat: 'half' } },
    { id: 'whole', n: 'Knot', d: 'Finish with all 3 ropes', k: { c: '#c9f26b', p: '#3d8b4e', pat: 'patch' } },
    { id: 'big', n: 'Goliath', d: '14 in one loop', k: { c: '#56657f', p: '#fff4e0', pat: 'patch' }, s: 1.4 },
    { id: 'week', n: 'Luna', d: 'Finish 7 daily ponds', k: { c: '#c8d6f5', p: '#3d5a94', pat: 'spot' } },
    { id: 's100', n: 'Regent', d: 'Score 100,000', k: { c: '#c22d1f', p: '#ffd84d', pat: 'gold', crown: true }, s: 1.25 }
  ];
  let won = [];
  function feat(id) {
    if (S.feats[id]) return;
    S.feats[id] = 1; S.coins += 50; const f = FEATS.find(x => x.id === id); won.push(f); save();
    if (mode === 'play') toast(`${f.n} joined your pond! +50 coins`);
  }

  /* ---- daily: one UTC day boundary for everyone ---- */
  const today = () => new Date().toISOString().slice(0, 10);
  const dayNo = d => Math.round((Date.parse(d) - Date.parse('2026-12-24')) / 864e5);
  const dailySeed = d => hash('cinch|' + d) % Code.seedMax;
  const dailyDone = () => S.daily.date === today();

  /* ---- canvas ---- */
  const cv = $('cv'), g = cv.getContext('2d');
  let vw = 0, vh = 0, dpr = 1, k = 1, ox = 0, oy = 0;
  function layout() {
    const r = $('app').getBoundingClientRect(); vw = r.width; vh = r.height; dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
    const top = $('hud').hidden ? 100 : $('hud').offsetHeight - 26, av = vh - top - 6;
    k = Math.min(vw / W, av / H); ox = (vw - W * k) / 2; oy = top + (av - H * k) / 2;
  }
  addEventListener('resize', layout);

  /* ---- run state ---- */
  let sim = new Sim({ seed: (Math.random() * 2 ** 32) >>> 0, tutorial: true }), mode = 'home', run = null, paused = false;
  let fx = [], parts = [], texts = [], freeze = 0, shake = 0, clock = 0, acc = 0, last = 0, banner = 0;
  const rope = () => A.ROPES.find(r => r.id === S.rope) || A.ROPES[0], pond = () => A.PONDS.find(p => p.id === S.pond) || A.PONDS[0];
  const buzz = p => { if (S.set.haptics && navigator.vibrate) try { navigator.vibrate(p); } catch (e) { /* unsupported */ } };

  function start(o) {
    Sfx.init(); o = o || {};
    const teach = !S.taught && !o.daily;
    const seed = o.seed != null ? o.seed : o.daily ? dailySeed(today()) : Math.floor(Math.random() * Code.seedMax);
    run = { seed, daily: o.daily ? today() : '', target: o.target || 0, revived: false, coins: 0, done: false, lost: 0, teach };
    if (run.daily) { S.daily.date = run.daily; S.daily.score = 0; save(); } // locked before the first touch
    sim = new Sim({ seed, tutorial: teach }); fx = []; parts = []; texts = []; won = []; freeze = acc = 0; paused = false; finger = null;
    mode = 'play'; show(null); $('hud').hidden = false; layout(); hudState = {}; hud();
    hint(teach ? 'Draw a loop around some fish' : '');
    if (!teach) say(run.daily ? 'Daily pond' : run.target ? `Beat ${fmt(run.target)}` : 'Go fish!', A.SUN);
  }
  const say = (s, c) => { texts.push({ s, c, x: W / 2, y: H * .36, z: 40, t: 0, d: 1.25 }); };
  const hint = s => { $('hint').hidden = !s; if (s) $('hint').textContent = s; };
  function toast(s) { const d = document.createElement('div'); d.textContent = s; $('toast').replaceChildren(d); setTimeout(() => d.remove(), 2400); }
  const burst = (x, y, n, cs, v) => { for (let i = 0; i < n && parts.length < 160; i++) { const a = Math.random() * 6.28, s = (v || 120) * (.3 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 2 + Math.random() * 5, c: cs[i % cs.length], t: 0, d: .4 + Math.random() * .5 }); } };

  function onEvent(e) {
    switch (e.e) {
      case 'lock': Sfx.play('lock', e.n); buzz(12); if (run.teach) hint('Keep holding. More fish swim in!'); break;
      case 'join': Sfx.play('join', e.n); buzz(6); burst(e.x, e.y, 4, [A.MILK], 60); if (run.teach) hint(`${e.n} fish! Lift your finger to catch them`); break;
      case 'drop': if (run.teach) hint('Cross your own line to close the loop'); break;
      case 'empty': Sfx.play('empty'); texts.push({ s: 'Empty', c: A.MILK, x: e.c.x, y: e.c.y, z: 26, t: 0, d: .8 }); if (run.teach) hint('No fish in there. Try a bigger loop'); break;
      case 'bank': {
        Sfx.play('bank', e.n); buzz([15, 30, 25]); freeze = e.n >= 6 ? .1 : .05; shake = Math.min(9, e.n * .8);
        fx.push({ t: 0, d: .34, p: e.p, c: e.c, fish: e.fish.map(f => ({ ...f })) });
        const x = clamp(e.c.x, 90, W - 90), y = clamp(e.c.y, 70, H - 60);
        texts.push({ s: '+' + fmt(e.pts), c: A.SUN, x, y, z: clamp(26 + e.n * 2, 28, 52), t: -.14, d: 1.1 });
        const tag = e.close ? 'Close call! x1.5' : e.same ? 'All one colour! x2' : e.n >= 12 ? 'Colossal!' : e.n >= 8 ? 'Big haul!' : e.sec ? '+3 seconds' : '';
        if (tag) texts.push({ s: tag, c: A.MILK, x: clamp(x, 120, W - 120), y: y + 36, z: 21, t: -.22, d: 1.2 });
        setTimeout(() => burst(e.c.x, e.c.y, 10 + e.n * 2, [A.MILK, A.SUN, A.CORAL, A.PINK], 190), 200);
        feat('first'); if (e.same) feat('match'); if (e.n >= 8) feat('eight'); if (e.n >= 14) feat('big'); if (e.gold) feat('gold'); if (e.close) feat('close'); if (e.next >= 5) feat('combo');
        if (sim.score >= 25000) feat('s25'); if (sim.score >= 100000) feat('s100');
        if (run.teach) { run.teach = false; S.taught = true; save(); hint('Bigger loops pay far more. Let go before a pike bites!'); setTimeout(() => { if (run && !run.teach) hint(''); }, 4200); }
        if (run.target && !run.beat && sim.score > run.target) { run.beat = true; Sfx.play('win'); say('Friend beaten!', A.SUN); }
        break;
      }
      case 'snap': Sfx.play('snap'); buzz([60, 40, 90]); freeze = .16; shake = 16; run.lost = Math.max(run.lost, e.lost);
        fx.push({ t: 0, d: .7, p: e.p, snap: true, x: e.x, y: e.y }); burst(e.x, e.y, 18, [rope().a, A.CORAL], 210);
        texts.push({ s: e.why === 'inside' ? 'Pike in the loop!' : 'Snapped!', c: A.CORAL, x: clamp(e.x, 130, W - 130), y: clamp(e.y, 80, H - 60), z: 32, t: 0, d: 1.2 }); break;
      case 'pike': toast('Pike in the pond!'); break;
      case 'charge': Sfx.play('charge'); buzz(18); break;
      case 'gold': Sfx.play('gold'); break;
      case 'frenzy': Sfx.play('frenzy'); say('Frenzy! x2', A.SUN); break;
      case 'over': run.why = e.why; Sfx.play('over'); banner = 1.15; mode = 'ending'; hint(''); say(e.why === 'time' ? 'Time!' : 'Out of rope!', A.MILK); break;
    }
  }

  /* ---- hud: touch the DOM only when a value changes ---- */
  let hudState = {};
  function hud() {
    const h = hudState, set = (id, v, f) => { if (h[id] !== v) { h[id] = v; f(v); } };
    set('sc', sim.score, v => { const el = $('score'); el.textContent = fmt(v); el.classList.remove('pop'); if (v) { void el.offsetWidth; el.classList.add('pop'); } });
    set('ro', sim.ropes, v => { $('ropes').innerHTML = [0, 1, 2].map(i => `<i class="${i < v ? '' : 'off'}"></i>`).join(''); });
    set('se', Math.ceil(sim.left), v => { $('secs').textContent = v; $('bar').classList.toggle('hot', v <= 10); if (v <= 5 && v > 0 && mode === 'play') Sfx.play('tick'); });
    $('bar').firstElementChild.style.transform = `scaleX(${clamp(sim.left / 75, 0, 1)})`;
    set('co', sim.combo, v => { $('chip').textContent = `x${v} combo`; $('chip').classList.toggle('on', v > 1); });
    if (sim.combo > 1) $('chip').style.opacity = sim.comboT < 1.6 && sim.state !== 'held' ? .45 + .55 * Math.abs(Math.sin(clock * 9)) : '';
    else $('chip').style.opacity = '';
  }

  /* ---- input: first finger only ---- */
  let finger = null;
  function world(e) {
    const r = cv.getBoundingClientRect(), y = e.clientY - r.top;
    const lift = S.set.lift && e.pointerType === 'touch' ? 46 * clamp((vh - y) / 110, 0, 1) : 0; // keep the rope visible above the thumb
    return [(e.clientX - r.left - ox) / k, (y - lift - oy) / k];
  }
  cv.addEventListener('pointerdown', e => {
    Sfx.init(); if (mode !== 'play' || paused || finger !== null) return;
    finger = e.pointerId; try { cv.setPointerCapture(finger); } catch (x) { /* synthetic pointer */ }
    sim.down(...world(e));
  });
  cv.addEventListener('pointermove', e => {
    if (e.pointerId !== finger || paused || mode !== 'play') return;
    sim.move(...world(e));
  });
  const lift = e => { if (e.pointerId !== finger) return; finger = null; if (mode === 'play' && !paused) sim.up(); };
  cv.addEventListener('pointerup', lift);
  cv.addEventListener('pointercancel', lift);
  for (const t of ['touchmove', 'gesturestart', 'contextmenu']) document.addEventListener(t, e => { if (e.target === cv || t === 'gesturestart') e.preventDefault(); }, { passive: false });

  /* ---- render ---- */
  const looks = () => FEATS.filter(f => S.feats[f.id]);
  function drawFish(list, alpha) {
    const pets = mode === 'home' ? looks() : [];
    const at = list.map((f, i) => ({ f, x: f.x + Math.cos(f.a) * f.v * DT * alpha, y: f.y + Math.sin(f.a) * f.v * DT * alpha, w: clock * (5 + f.v * .09) + f.id * 1.7, k: pets[i] ? pets[i].k : A.KINDS[f.k], s: (pets[i] ? (pets[i].s || 1) * 1.45 : f.gold ? 1.25 : f.s) }));
    for (const q of at) A.shadow(g, q.x, q.y, q.f.a, q.s, q.w);
    for (const q of at) A.fish(g, q.x, q.y, q.f.a, q.s, q.k, q.w);
  }
  function text(s, x, y, z, c, a) {
    g.save(); g.globalAlpha = a; g.font = `${z}px Titan, Nunito, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const mw = g.measureText(s).width; if (mw > W - 24) g.font = `${z * (W - 24) / mw}px Titan, Nunito, sans-serif`;
    g.strokeStyle = A.INK; g.lineWidth = Math.max(5, z * .2); g.strokeText(s, x, y + z * .06); g.fillStyle = c; g.fillText(s, x, y); g.restore();
  }
  function draw(alpha) {
    const P = pond(); g.setTransform(dpr, 0, 0, dpr, 0, 0); A.water(g, vw, vh, P, clock);
    A.pad(g, vw - 26, vh * .2, 52, .6 + Math.sin(clock * .4) * .05, P.pad, false); A.pad(g, 14, vh - 26, 62, 2 + Math.sin(clock * .3) * .05, P.pad, true); A.pad(g, vw - 8, vh - 100, 34, 4, P.pad, false);
    const sx = calm ? 0 : (Math.random() - .5) * shake, sy = calm ? 0 : (Math.random() - .5) * shake;
    g.save(); g.translate(ox + sx, oy + sy); g.scale(k, k);
    const L = sim.loop, skin = rope(); let heat = 0;
    if (L) {
      const near = Math.min(400, ...sim.pikes.filter(p => p.st === 'charge').map(p => nearPath(L.p, p.x, p.y, true).d));
      heat = clamp(1 - (near - 10) / 110, 0, 1);
      A.path(g, L.p, true); g.fillStyle = heat > .4 ? 'rgba(255,190,170,.4)' : 'rgba(255,244,224,.32)'; g.fill();
    }
    drawFish(sim.fish, alpha);
    if (sim.rope.length > 1) {
      A.rope(g, sim.rope, false, skin, 0);
      const s = sim.rope[0], t = sim.rope[sim.rope.length - 1];
      g.strokeStyle = A.MILK; g.lineWidth = 3; g.setLineDash([5, 6]); g.beginPath(); g.arc(s.x, s.y, 15 + Math.sin(clock * 8) * 2, 0, 6.29); g.stroke(); g.setLineDash([]);
      g.fillStyle = A.INK; A.ell(g, t.x, t.y, 9, 9); g.fillStyle = skin.a; A.ell(g, t.x, t.y, 5.5, 5.5);
    }
    if (L) A.rope(g, L.p, true, skin, clock * 2, 8 + Math.sin(clock * 10) * 1.2, heat * (.6 + .4 * Math.sin(clock * 24)));
    for (const p of sim.pikes) {
      if (p.st !== 'roam') { g.save(); g.setLineDash([3, 9]); g.lineCap = 'round'; g.lineWidth = 4; g.strokeStyle = A.CORAL; g.globalAlpha = p.st === 'aim' ? .5 : .9; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.tx, p.ty); g.stroke(); g.restore(); }
      A.pike(g, p.x, p.y, p.a, clock * (p.st === 'charge' ? 22 : 6), p.st !== 'roam');
      if (p.st === 'aim') text('!', p.x, p.y - 34, 30, A.CORAL, 1);
    }
    for (const f of fx) {
      const q = clamp(f.t / f.d, 0, 1);
      if (f.snap) { g.save(); g.globalAlpha = 1 - q; g.setLineDash([26, 10 + q * 60]); g.lineWidth = 8; g.strokeStyle = skin.a; g.translate(0, q * 24); if (f.p.length > 1) { A.path(g, f.p, false); g.stroke(); } g.restore(); continue; }
      const s = 1 - q * q * q * .94, T = p => ({ x: f.c.x + (p.x - f.c.x) * s, y: f.c.y + (p.y - f.c.y) * s });
      for (const z of f.fish) { const p = T(z); A.fish(g, p.x, p.y, z.a + q * 5, z.s * (1 - q * .5), A.KINDS[z.k], clock * 30); }
      A.rope(g, f.p.map(T), true, skin, clock * 8, 8 + q * 5);
    }
    for (const p of parts) { g.globalAlpha = 1 - p.t / p.d; g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.29); g.fill(); } g.globalAlpha = 1;
    if (L && L.n) { text(L.n, L.c.x, L.c.y - 7, 46 + Math.min(24, L.n * 2), heat > .5 ? A.CORAL : A.MILK, .96); text('+' + fmt(L.n * L.n * 10 * sim.combo * (sim.frenzy ? 2 : 1)), L.c.x, L.c.y + 32, 18, A.SUN, 1); }
    if (mode === 'play' && run.teach && sim.state === 'idle') ghost();
    for (const t of texts) if (t.t > 0) { const q = t.t / t.d, pop = q < .12 ? .5 + q / .12 * .6 : 1.1 - Math.min(.1, q - .12); text(t.s, t.x, t.y - q * 34, t.z * pop, t.c, q > .7 ? (1 - q) / .3 : 1); }
    g.restore();
  }
  function ghost() { // first-run demonstration around the densest shoal
    let b = sim.fish[0], bn = -1; for (const f of sim.fish) { const n = sim.fish.filter(o => Math.hypot(o.x - f.x, o.y - f.y) < 80).length; if (n > bn) { bn = n; b = f; } }
    if (!run.gx) { run.gx = b.x; run.gy = b.y; } run.gx += (clamp(b.x, 95, W - 95) - run.gx) * .02; run.gy += (clamp(b.y, 95, H - 150) - run.gy) * .02;
    const q = (clock % 2.2) / 1.7, e = Math.min(1, q) * 6.6, p = []; for (let a = 0; a <= e; a += .12) p.push({ x: run.gx + Math.cos(a) * 86, y: run.gy + Math.sin(a) * 86 });
    if (p.length < 2) return; g.save(); g.globalAlpha = .75; g.setLineDash([12, 12]); g.lineWidth = 6; g.lineCap = 'round'; g.strokeStyle = A.MILK; A.path(g, p, false); g.stroke(); g.setLineDash([]);
    const t = p[p.length - 1]; g.globalAlpha = 1; g.fillStyle = A.INK; A.ell(g, t.x, t.y, 17, 17); g.fillStyle = A.MILK; A.ell(g, t.x, t.y, 13, 13); g.restore();
  }

  /* ---- main loop: fixed 60 Hz simulation, any display rate ---- */
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = Math.min(.1, (now - last) / 1000 || 0); last = now;
    if (!vw || (mode === 'play' && paused) || mode === 'over') { if (vw && mode !== 'over') draw(0); return; }
    clock += dt; shake *= Math.pow(.002, dt);
    for (const l of [fx, parts, texts]) { for (const p of l) { p.t += dt; if (p.vx) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .95; p.vy *= .95; } } for (let i = l.length; i--;) if (l[i].t >= l[i].d) l.splice(i, 1); }
    if (mode === 'ending') { if ((banner -= dt) <= 0) ended(); }
    else if (freeze > 0) freeze -= dt;
    else {
      let slow = 1; // a breath of slow motion as the bite lands; wall-clock only, so the simulation stays deterministic
      if (sim.loop && sim.pikes.some(p => p.st === 'charge' && nearPath(sim.loop.p, p.x, p.y, true).d < 55)) slow = .6;
      acc += dt * slow;
      while (acc >= DT) { acc -= DT; sim.step(); if (mode === 'play') { const ev = sim.events; sim.events = []; ev.forEach(onEvent); if (freeze > 0 || mode !== 'play') { acc = 0; break; } } else sim.events.length = 0; }
    }
    if (mode === 'play') hud();
    draw(freeze > 0 ? 0 : acc / DT);
  }

  /* ---- end of run ---- */
  function ended() {
    if (run.why === 'ropes' && !run.revived && !run.daily && sim.score > 0) {
      mode = 'offer';
      modal('One more rope?', `<p>You were on <b>${fmt(sim.score)}</b>. Keep this run going with one rope.</p><button class="btn sun" id="r-yes">Continue<small>Watch a test ad</small></button><button class="btn milk" id="r-no">Finish run</button>`, results);
      $('r-yes').onclick = () => ad(() => { run.revived = true; closeModal(true); sim.revive(); mode = 'play'; acc = 0; finger = null; say('Back in!', A.SUN); }, () => { closeModal(true); results(); });
      $('r-no').onclick = () => { closeModal(true); results(); };
    } else results();
  }
  function results() {
    if (run.done) return; run.done = true; mode = 'over';
    const s = sim.score, st = sim.stats, wasBest = S.best, l0 = level(S.xp);
    if (sim.ropes === 3 && s > 0) feat('whole');
    let bonus = 0;
    if (run.daily) { S.daily.score = s; if (s > 0) { S.daily.days++; bonus = 40 + ((S.daily.days - 1) % 7) * 15; feat('daily'); if (S.daily.days >= 7) feat('week'); } }
    run.coins = Math.min(300, Math.round(s / 400)) + st.gold * 10;
    S.coins += run.coins + bonus; S.xp += Math.round(s / 100); S.runs++; S.best = Math.max(S.best, s);
    const l1 = level(S.xp); const ups = l1.l - l0.l; S.coins += ups * 50; save();
    const beat = s > wasBest && s > 0;
    $('o-title').textContent = run.daily ? `Daily pond ${dayNo(run.daily)}` : run.target ? (s > run.target ? 'You beat your friend!' : 'Not this time') : beat && wasBest ? 'New best!' : s ? 'Nice haul' : 'They got away';
    $('o-score').textContent = fmt(s); $('o-score').style.fontSize = s > 999999 ? 'clamp(20px,7.4vw,36px)' : '';
    $('o-line').textContent = `${st.fish} fish. Biggest loop: ${st.best}`;
    $('o-near').textContent = run.target ? (s > run.target ? `Ahead by ${fmt(s - run.target)}` : `Short by ${fmt(run.target - s + 1)}`) : run.lost > Math.max(300, wasBest * .04) ? `Your snapped loop was worth ${fmt(run.lost)}` : beat ? (wasBest ? `Old best: ${fmt(wasBest)}` : 'Your first score to beat') : `Best: ${fmt(S.best)}`;
    $('o-coins').innerHTML = `<span class="cn"></span>+${run.coins}${bonus ? ` and +${bonus} daily` : ''}`;
    $('x-l').textContent = `Level ${l1.l}`; $('x-r').textContent = `${fmt(l1.xp)}/${fmt(l1.need)}`; $('x-b').style.width = '0'; requestAnimationFrame(() => requestAnimationFrame(() => { $('x-b').style.width = l1.xp / l1.need * 100 + '%'; }));
    const nw = won.map(f => `<div>${f.n} joined your pond: ${f.d.toLowerCase()}</div>`);
    if (ups) { nw.unshift(`<div>Level ${l1.l}! +${ups * 50} coins</div>`); A.PONDS.filter(p => p.level > l0.l && p.level <= l1.l).forEach(p => nw.unshift(`<div>New pond unlocked: ${p.name}. See the shop</div>`)); }
    $('o-new').innerHTML = nw.slice(0, 3).join('') + (nw.length > 3 ? `<div>And ${nw.length - 3} more in your album</div>` : '');
    $('b-again').textContent = run.daily ? 'Free play' : 'Play again';
    $('b-double').disabled = !run.coins; $('b-double').innerHTML = 'Double coins<small>Watch a test ad</small>'; $('b-share').innerHTML = `${run.daily ? 'Share' : 'Challenge'}<small>Copy your result</small>`;
    $('toast').replaceChildren(); poster(); if (beat || run.beat) Sfx.play('win'); show('over');
  }
  function poster() { // every run prints a unique poster of its loops
    const c = document.createElement('canvas'), p = c.getContext('2d'); c.width = 600; c.height = 880; p.scale(2, 2);
    p.fillStyle = '#fffaf0'; p.fillRect(0, 0, 300, 440); p.globalCompositeOperation = 'multiply';
    const col = ['#ff8a7d', '#ffd35c', '#8fd8e4', '#ffb1cf', '#ffe27a']; p.save(); p.translate(24, 14); p.scale(252 / W, 252 / W * .86);
    for (const b of sim.banks) { if (b.p.length < 3) continue; A.path(p, b.p, true); if (b.k < 0) { p.setLineDash([10, 9]); p.lineWidth = 5; p.strokeStyle = '#1b2a4988'; p.stroke(); p.setLineDash([]); } else { p.globalAlpha = .62; p.fillStyle = col[b.k]; p.fill(); p.globalAlpha = 1; } }
    p.globalCompositeOperation = 'source-over'; p.textAlign = 'center'; p.textBaseline = 'middle'; p.fillStyle = A.INK;
    for (const b of sim.banks) if (b.k >= 0 && b.n >= 5) { const m = b.p.reduce((q, v) => [q[0] + v.x / b.p.length, q[1] + v.y / b.p.length], [0, 0]); p.font = `${22 + b.n * 4}px Titan, sans-serif`; p.fillText(b.n, m[0], m[1]); }
    p.restore(); p.globalCompositeOperation = 'source-over'; p.fillStyle = A.INK; p.fillRect(0, 380, 300, 60); p.fillStyle = A.MILK; p.textBaseline = 'middle'; p.font = '25px Titan, sans-serif'; p.textAlign = 'left'; p.fillText('Cinch', 18, 411); p.textAlign = 'right'; p.fillText(fmt(sim.score), 282, 411);
    try { $('poster').src = c.toDataURL('image/png'); } catch (e) { /* poster is decorative */ }
  }
  function shareText() {
    const top = sim.banks.map(b => b.k < 0 ? '✕' : b.n), row = (top.length > 14 ? top.slice(0, 14).concat('…') : top).join(' ');
    return run.daily ? `Cinch daily pond ${dayNo(run.daily)}\n${fmt(sim.score)} points, biggest loop ${sim.stats.best}\n${row}` : `Beat my ${fmt(sim.score)} on Cinch.\n${row}\nSame pond, your turn. Friend code: ${Code.make(run.seed, sim.score)}`;
  }
  async function share() {
    const t = shareText(), b = $('b-share'), first = b.firstChild.textContent;
    try { await navigator.clipboard.writeText(t); b.innerHTML = `${first}<small>Copied. Paste it to a friend</small>`; }
    catch (e) { modal('Copy this', '<p>Your browser blocked copying. Press and hold to copy it yourself.</p><p id="sh" style="user-select:text;-webkit-user-select:text;white-space:pre-line;background:#fff;border-radius:12px;padding:12px"></p>'); $('sh').textContent = t; }
  }

  /* ---- rewarded-ad placement: clearly a stand-in ---- */
  function ad(ok, cancel) {
    let n = 3, done = false;
    modal('Test ad', `<div class="ad"><b id="ad-n">3</b><span>A rewarded video would play here.<br>No ad network is connected.</span></div>`, () => { clearInterval(t); if (!done) cancel && cancel(); });
    const t = setInterval(() => { if (--n > 0) { $('ad-n').textContent = n; return; } clearInterval(t); done = true; $('m-b').innerHTML = '<p>Thanks for watching.</p><button class="btn sun" id="ad-ok">Collect reward</button>'; $('ad-ok').onclick = () => { closeModal(true); ok(); }; onX = ok; }, 1000);
  }

  /* ---- screens ---- */
  const show = id => { for (const s of ['home', 'over']) $(s).hidden = s !== id; if (id) $('hud').hidden = true; };
  let onX = null;
  function modal(t, html, x) { $('m-t').textContent = t; $('m-b').innerHTML = html; $('modal').hidden = false; $('modal').firstElementChild.scrollTop = 0; onX = x || null; }
  function closeModal(quiet) { $('modal').hidden = true; const f = onX; onX = null; if (!quiet && f) f(); if (mode === 'home') home(); }
  function home() {
    if (mode !== 'home') { mode = 'home'; sim = new Sim({ seed: (Math.random() * 2 ** 32) >>> 0, tutorial: true }); fx = []; parts = []; texts = []; freeze = acc = 0; }
    show('home'); hint(''); layout(); $('app').style.background = pond().water;
    $('b-level').textContent = `Level ${level(S.xp).l}`; $('b-coins').textContent = fmt(S.coins); $('best').textContent = S.best ? `Best ${fmt(S.best)}` : 'One thumb. 75 seconds';
    const d = dailyDone(), f = S.daily.days % 7, on = d && S.daily.days && !f ? 7 : f;
    $('d-t').textContent = `Daily pond ${dayNo(today())}`; $('d-s').textContent = d ? `Done: ${fmt(S.daily.score)}. New pond at midnight UTC` : `One try. Win ${40 + f * 15} coins`; $('b-daily').disabled = d;
    $('moons').innerHTML = Array.from({ length: 7 }, (_, i) => `<i class="${i < on ? 'on' : ''}"></i>`).join('');
    const n = Object.keys(S.feats).length - S.seen; $('n-album').textContent = n > 0 ? n : '';
  }
  function cellArt(root) {
    root.querySelectorAll('canvas').forEach(c => {
      const w = 100, h = 58; c.width = w * 2; c.height = h * 2; const p = c.getContext('2d'); p.scale(2, 2);
      const [t, id] = c.dataset.a.split(':');
      if (t === 'pond') { const q = A.PONDS.find(x => x.id === id); p.fillStyle = q.water; p.fillRect(0, 0, w, h); p.fillStyle = q.deep; A.ell(p, 30, 40, 34, 12, .2); A.pad(p, 78, 40, 20, .5, q.pad, true); A.fish(p, 38, 24, -.3, 1, A.KINDS[2], 1); }
      else { p.fillStyle = pond().water; p.fillRect(0, 0, w, h);
        if (t === 'fish') { const f = FEATS.find(x => x.id === id), s = 1.5 * (f.s || 1); A.shadow(p, 53, 29, 0, s, 1); A.fish(p, 53, 29, 0, s, f.k, 1); }
        else { const pts = []; for (let i = 0; i <= 24; i++) pts.push({ x: 10 + i * 3.4, y: 29 + Math.sin(i * .55) * 13 }); A.rope(p, pts, false, A.ROPES.find(x => x.id === id), .8, 9); } }
    });
  }
  function album() {
    S.seen = Object.keys(S.feats).length; save();
    modal(`Album ${S.seen}/${FEATS.length}`, `<p>Each feat brings a new fish to live in your pond.</p><div class="grid">${FEATS.map(f => `<div class="cell ${S.feats[f.id] ? '' : 'no'}"><canvas data-a="fish:${f.id}"></canvas>${S.feats[f.id] ? f.n : '???'}<span>${f.d}</span></div>`).join('')}</div>`); cellArt($('m-b'));
  }
  function shop(msg) {
    const l = level(S.xp).l, top = $('modal').hidden ? 0 : $('modal').firstElementChild.scrollTop;
    modal('Shop', `<p><span class="cn"></span>${fmt(S.coins)} coins <span class="err">${msg || ''}</span></p><h3>Ropes</h3><div class="grid">${A.ROPES.map(r => { const o = S.ropes.includes(r.id); return `<button class="cell ${S.rope === r.id ? 'on' : ''}" data-rope="${r.id}"><canvas data-a="rope:${r.id}"></canvas>${r.name}<span>${S.rope === r.id ? 'In use' : o ? 'Use' : fmt(r.price) + ' coins'}</span></button>`; }).join('')}</div><h3>Ponds</h3><div class="grid">${A.PONDS.map(p => `<button class="cell ${S.pond === p.id ? 'on' : ''} ${l < p.level ? 'no' : ''}" data-pond="${p.id}"><canvas data-a="pond:${p.id}"></canvas>${p.name}<span>${S.pond === p.id ? 'In use' : l < p.level ? 'Level ' + p.level : 'Use'}</span></button>`).join('')}</div><p class="note">Ropes and ponds only change the look, never your score. Real-money purchases are not connected in this prototype.</p>`);
    cellArt($('m-b')); $('modal').firstElementChild.scrollTop = top;
  }
  $('m-b').addEventListener('click', e => {
    const b = e.target.closest('[data-rope],[data-pond],[data-set]'); if (!b) return; Sfx.play('tap');
    if (b.dataset.rope) {
      const r = A.ROPES.find(x => x.id === b.dataset.rope);
      if (!S.ropes.includes(r.id)) { if (S.coins < r.price) return shop(`${fmt(r.price - S.coins)} more needed`); S.coins -= r.price; S.ropes.push(r.id); Sfx.play('win'); }
      S.rope = r.id; save(); shop();
    } else if (b.dataset.pond) {
      const p = A.PONDS.find(x => x.id === b.dataset.pond); if (level(S.xp).l < p.level) return shop(`Reach level ${p.level} first`);
      S.pond = p.id; save(); shop();
    } else { const s = b.dataset.set; S.set[s] = !S.set[s]; save(); b.setAttribute('aria-checked', S.set[s]); Sfx.set(s, S.set[s]); if (s === 'haptics') buzz(30); }
  });
  const switches = () => [['sound', 'Sound effects'], ['music', 'Music'], ['haptics', 'Vibration'], ['lift', 'Draw above my thumb']].map(([s, n]) => `<button class="sw" role="switch" aria-checked="${S.set[s]}" data-set="${s}">${n}<i></i></button>`).join('');
  function settings() {
    modal('Settings', switches() + '<button class="btn sun" id="s-how">Replay the lesson</button><button class="lnk" id="s-reset">Erase my progress</button>');
    $('s-how').onclick = () => { S.taught = false; save(); closeModal(true); start(); };
    $('s-reset').onclick = e => { if (e.target.dataset.sure) { S = fresh(); save(); for (const s in S.set) Sfx.set(s, S.set[s]); closeModal(); toast('Progress erased'); } else { e.target.dataset.sure = 1; e.target.textContent = 'Tap again to erase everything'; } };
  }
  function friend() {
    modal('Play a friend', '<p>Enter a friend code to fish the very same pond and beat their score.</p><input type="text" id="f-in" maxlength="14" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Friend code" placeholder="Code"><div class="err" id="f-e" role="alert"></div><button class="btn big" id="f-go">Fish it</button><p class="note">To make a code, finish a run and tap Challenge.</p>');
    const go = () => { const c = Code.read($('f-in').value); if (!c) { $('f-e').textContent = "That code doesn't look right. Check it and try again"; return; } closeModal(true); start({ seed: c.seed, target: c.score }); };
    $('f-go').onclick = go; $('f-in').onkeydown = e => { if (e.key === 'Enter') go(); };
  }
  function pause() {
    if (mode !== 'play' || paused) return; paused = true; if (finger !== null) { finger = null; if (sim.state === 'draw') sim.up(); sim.events.length = 0; }
    modal('Paused', `<button class="btn big" id="p-go">Resume</button>${switches()}<button class="lnk" id="p-end">End this run</button>`, resume);
    $('p-go').onclick = () => closeModal(); $('p-end').onclick = () => { closeModal(true); paused = false; sim.over = true; run.revived = true; results(); };
  }
  function resume() { paused = false; acc = 0; last = performance.now(); if (sim.state === 'held') { sim.up(); } } // finger has left the glass, so a held loop banks

  const tap = (id, f) => $(id).addEventListener('click', () => { Sfx.init(); Sfx.play('tap'); f(); });
  tap('b-play', () => start()); tap('b-daily', () => { if (!dailyDone()) start({ daily: true }); else home(); });
  tap('b-again', () => start(run && run.target && !run.beat ? { seed: run.seed, target: run.target } : {})); tap('b-home', () => { mode = ''; home(); });
  tap('b-pause', pause); tap('b-album', album); tap('b-level', album); tap('b-shop', () => shop()); tap('b-coins', () => shop()); tap('b-code', friend); tap('b-set', settings); tap('b-share', share);
  tap('b-double', () => { if (!run.coins) return; ad(() => { S.coins += run.coins; $('o-coins').innerHTML = `<span class="cn"></span>+${run.coins * 2}`; run.coins = 0; save(); $('b-double').disabled = true; $('b-double').innerHTML = 'Doubled'; Sfx.play('win'); }); });
  tap('m-x', () => closeModal());
  addEventListener('keydown', e => { if (e.key === 'Escape') $('modal').hidden ? pause() : closeModal(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); Sfx.suspend(); save(); } else { last = performance.now(); Sfx.resume(); if (mode === 'home') home(); } });

  for (const s in S.set) Sfx.set(s, S.set[s]);
  home(); if (document.fonts) document.fonts.load('20px Titan').catch(() => {});
  requestAnimationFrame(frame);
  window.__cinch = { get sim() { return sim; }, get mode() { return mode; }, get S() { return S; }, get run() { return run; }, view: () => ({ k, ox, oy }) }; // read-only handle for tests
})();
