// End-to-end tests with real touch input. Usage: node cinch/test/e2e.js [screenshot-dir]
const { chromium } = require('playwright'), path = require('path');
const { Sim, Code } = require('../js/sim.js'), shots = process.argv[2];
const root = path.resolve(__dirname, '..'), mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const srv = require('http').createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : path.normalize(q.url)); require('fs').readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': mime[path.extname(f)] || 'text/plain' }); r.end(d); }); });
let URL;
let pass = 0, fail = 0;
const ok = (c, n, x) => { c ? pass++ : fail++; if (!c) console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); };
let browser;
async function open(o = {}) {
  const c = await browser.newContext({ viewport: o.vp || { width: 390, height: 844 }, deviceScaleFactor: o.dpr || 1, hasTouch: true, isMobile: true });
  if (o.ads) await c.addInitScript(v => { window.CinchAds = { ready: () => true, show: () => new Promise(r => setTimeout(() => r(v), 60)) }; }, o.ads === 'ok');
  if (o.save) await c.addInitScript(s => { if (!sessionStorage.x) { sessionStorage.x = 1; localStorage.setItem('cinch.v1', s); } }, typeof o.save === 'string' ? o.save : JSON.stringify(o.save));
  if (o.init) await c.addInitScript(o.init);
  const p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  await p.goto(URL); await p.waitForTimeout(300); p.cdp = await c.newCDPSession(p);
  p.touch = (type, pts) => p.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  p.g = f => p.evaluate(f);
  const tap0 = p.tap.bind(p); p.tap = async (q, x) => { await tap0(q, x); if (q === '#b-play') await p.waitForFunction(() => __cinch.mode === 'play', null, { timeout: 4000, polling: 30 }); };
  p.pt = (x, y) => p.evaluate(([x, y]) => { const v = __cinch.view(), c = document.querySelector('canvas').getBoundingClientRect(); const t = y * v.k + v.oy; let cy = t; for (let i = 0; i < 40; i++) cy = t + (__cinch.S.set.lift ? 46 * Math.max(0, Math.min(1, (c.height - cy) / 110)) : 0); return { x: Math.max(2, Math.min(innerWidth - 3, x * v.k + v.ox + c.left)), y: cy }; }, [x, y]);
  p.circle = async (x, y, r) => { // finger draws until the loop locks; finger stays down
    await p.touch('touchStart', [await p.pt(x + r, y)]);
    for (let a = .3; a < 7.2; a += .3) { await p.touch('touchMove', [await p.pt(x + Math.cos(a) * r, y + Math.sin(a) * r)]); if (await p.g(() => __cinch.sim.state !== 'draw')) break; }
  };
  p.best = r => p.evaluate(r => { const s = __cinch.sim; let b = { x: 195, y: 320, n: -1 }; for (const f of s.fish) { const x = Math.min(390 - r, Math.max(r, f.x)), y = Math.min(600 - r, Math.max(r, f.y)); if (s.pikes.some(k => Math.hypot(k.x - x, k.y - y) < r + 45)) continue; const n = s.fish.filter(q => Math.hypot(q.x - x, q.y - y) < r * .9).length; if (n > b.n) b = { x, y, n }; } return b; }, r);
  p.shot = async n => shots && p.screenshot({ path: `${shots}/${n}.png` });
  p.end = async n => { ok(!p.errs.length, n + ': no page errors', p.errs); await c.close(); };
  return p;
}
const until = (p, f, t = 9000) => p.waitForFunction(f, null, { timeout: t }).then(() => true, () => false);
const base = x => ({ v: 1, taught: true, ...x });
const txt = (p, s) => p.textContent(s);

const T = {
  async tutorial() {
    const p = await open(); await p.tap('#b-play'); await p.waitForTimeout(700);
    ok(await p.g(() => __cinch.sim.left === 75), 'lesson freezes the clock'); ok((await txt(p, '#hint')).includes('Draw a loop'), 'lesson hint 1');
    await p.touch('touchStart', [await p.pt(100, 200)]); await p.touch('touchMove', [await p.pt(180, 230)]); await p.touch('touchEnd', []);
    await p.waitForTimeout(80); ok((await txt(p, '#hint')).includes('Cross your own'), 'lesson hint for open line'); ok(await p.g(() => __cinch.sim.ropes === 3 && __cinch.sim.state === 'idle'), 'open line costs nothing');
    const b = await p.best(100); await p.circle(b.x, b.y, 100); ok(await p.g(() => __cinch.sim.state === 'held'), 'loop locks');
    const n0 = await p.g(() => __cinch.sim.loop.n); await p.waitForTimeout(1800); const n1 = await p.g(() => __cinch.sim.loop.n); ok(n1 > n0, 'holding lures more fish', [n0, n1]);
    await p.touch('touchEnd', []); await p.waitForTimeout(250);
    ok(await p.g(() => __cinch.sim.score > 0 && __cinch.S.taught && __cinch.S.feats.first === 1), 'first bank scores and finishes the lesson');
    await p.waitForTimeout(500); ok(await p.g(() => __cinch.sim.left < 75 + __cinch.sim.bonus), 'clock starts after the lesson');
    const had = await p.g(() => __cinch.S.coins); await p.reload(); { const z = await p.g(() => [__cinch.S.taught, __cinch.S.coins]); ok(z[0] && z[1] >= 20 && z[1] >= had, 'progress survives a reload', z); }; await p.end('tutorial');
  },
  async pikeAndPause() {
    const p = await open({ save: base({ coins: 500 }) }); await p.tap('#b-play'); await p.waitForTimeout(200);
    await p.tap('#b-pause'); const a = await p.g(() => __cinch.sim.t); await p.waitForTimeout(500); ok(a === await p.g(() => __cinch.sim.t), 'pause stops time');
    await p.tap('#p-go'); await p.waitForTimeout(500); ok(a === await p.g(() => __cinch.sim.t), 'resume counts down first'); await p.waitForTimeout(1700); ok(a < await p.g(() => __cinch.sim.t), 'resume');
    ok(await until(p, () => __cinch.sim.pikes.length > 0 && Math.abs(__cinch.sim.pikes[0].x - 195) < 190, 15000), 'pike arrives');
    let b = await p.best(80); await p.circle(b.x, b.y, 80); ok(await until(p, () => __cinch.sim.ropes === 2, 12000), 'pike bites a rope held too long'); await p.touch('touchEnd', []);
    await p.waitForTimeout(400); ok(await p.g(() => __cinch.sim.score === 0), 'snapped loop pays nothing');
    // second finger must not interfere
    b = await p.best(80); await p.touch('touchStart', [{ ...(await p.pt(b.x, b.y)), id: 0 }]); await p.touch('touchStart', [{ ...(await p.pt(b.x, b.y)), id: 0 }, { x: 30, y: 500, id: 1 }]); await p.touch('touchMove', [{ ...(await p.pt(b.x + 40, b.y)), id: 0 }, { x: 330, y: 300, id: 1 }]);
    ok(await p.g(() => __cinch.sim.state === 'draw' && __cinch.sim.rope.length < 12), 'second finger is ignored'); await p.touch('touchEnd', []);
    // enclosing a pike snaps at once
    await p.g(() => { const s = __cinch.sim; s.pikes[0].x = 195; s.pikes[0].y = 320; }); await p.circle(195, 320, 120); await p.waitForTimeout(60); ok(await p.g(() => __cinch.sim.ropes === 1), 'looping a pike snaps the rope'); await p.touch('touchEnd', []);
    // last rope: offer, ad, continue, then final
    await p.g(() => { const s = __cinch.sim; s.score = 1234; s.pikes[0].x = 195; s.pikes[0].y = 320; }); await p.waitForTimeout(300); await p.circle(195, 320, 120); await p.touch('touchEnd', []);
    ok(await until(p, () => __cinch.mode === 'offer'), 'continue offer appears'); const c0 = await p.g(() => __cinch.S.coins); ok(!(await p.$('#r-ad')), 'no ad offer without an ad provider'); await p.tap('#r-yes'); await p.waitForTimeout(200); ok(c0 - await p.g(() => __cinch.S.coins) === 100, 'continue costs 100 earned coins'); 
    ok(await p.g(() => __cinch.mode === 'play' && __cinch.sim.ropes === 1 && __cinch.sim.score === 1234), 'continue keeps score');
    await p.g(() => { const s = __cinch.sim; s.pikes[0].x = 195; s.pikes[0].y = 320; }); await p.circle(195, 320, 120); await p.touch('touchEnd', []);
    ok(await until(p, () => __cinch.mode === 'over'), 'only one continue per run'); await p.end('pike');
  },
  async results() {
    const p = await open({ save: base({ best: 10 }), ads: 'ok' }); await p.tap('#b-play'); await p.g(() => { __cinch.sim.left = 6; __cinch.sim.pikeN = 4; }); const b = await p.best(110); await p.circle(b.x, b.y, 110); await p.waitForTimeout(700); await p.touch('touchEnd', []);
    ok(await until(p, () => __cinch.mode === 'over', 20000), 'time ends the run'); const s = await p.g(() => ({ s: __cinch.sim.score, c: __cinch.S.coins, r: __cinch.run.coins, b: __cinch.S.best, h: document.getElementById('hud').hidden }));
    ok(s.s > 0 && s.b === s.s && s.h, 'best score saved', s); ok((await txt(p, '#o-title')) === 'New best!', 'title', await txt(p, '#o-title')); ok((await p.getAttribute('#poster', 'src')).length > 3000, 'poster drawn');
    await p.tap('#b-double'); await p.waitForTimeout(400);
    ok(await p.g(() => __cinch.S.coins) === s.c + s.r, 'double coins pays once', s); ok(await p.isDisabled('#b-double'), 'double coins then locks');
    await p.tap('#b-share'); await p.waitForTimeout(200); const seen = (await txt(p, '#toast')) + ((await p.isVisible('#modal')) ? await txt(p, '#m-b') : ''); ok(/Copied|Friend code/.test(seen), 'share gives feedback', seen);
    if (await p.isVisible('#modal')) await p.tap('#m-x'); await p.tap('#b-again'); ok(await p.g(() => __cinch.mode === 'play' && __cinch.sim.score === 0 && __cinch.sim.ropes === 3), 'play again resets');
    await p.tap('#b-pause'); await p.tap('#p-end'); ok(await p.g(() => __cinch.mode === 'over'), 'end run from pause'); await p.tap('#b-home'); ok(await p.isVisible('#home') && await p.g(() => __cinch.mode === 'home'), 'back home');
    await p.end('results');
  },
  async friend() {
    const p = await open({ save: base() }), code = Code.make(123456, 777); await p.tap('#b-code'); await p.fill('#f-in', 'NOPE12'); await p.tap('#f-go'); ok((await txt(p, '#f-e')).includes("doesn't look right"), 'bad code rejected');
    await p.shot('friend'); await p.fill('#f-in', code.toLowerCase()); await p.tap('#f-go'); const r = await p.g(() => [__cinch.run.seed, __cinch.run.target, __cinch.mode, __cinch.sim.anch[0].a]);
    ok(r[0] === 123456 && r[1] === 777 && r[2] === 'play' && r[3] === new Sim({ seed: 123456 }).anch[0].a, 'code opens the same pond', r);
    await p.g(() => { __cinch.sim.left = .2; }); await until(p, () => __cinch.mode === 'over'); ok((await txt(p, '#o-near')) === 'Short by 778', 'compares with friend', await txt(p, '#o-near')); await p.end('friend');
  },
  async daily() {
    const p = await open({ save: base() }); await p.tap('#b-daily'); ok(await p.g(() => !!__cinch.run.daily && __cinch.mode === 'play'), 'daily starts');
    await p.g(() => { __cinch.sim.left = 6; __cinch.sim.pikeN = 4; }); const b = await p.best(110); await p.circle(b.x, b.y, 110); await p.waitForTimeout(300); await p.touch('touchEnd', []); await until(p, () => __cinch.mode === 'over', 20000);
    ok(await p.g(() => __cinch.S.daily.days === 1 && __cinch.S.daily.score > 0 && !!__cinch.S.feats.daily), 'daily saved'); ok(/\+\d+ from daily/.test(await txt(p, '#o-coins')), 'daily reward');
    await p.reload(); await p.waitForTimeout(200); await p.tap('#b-daily'); await p.waitForTimeout(150); ok(await p.g(() => __cinch.mode === 'home') && /Tomorrow/.test(await txt(p, '#d-s')), 'one daily try, even after reload'); await p.end('daily');
    const wk = Math.floor((Math.floor(Date.now() / 864e5) + 3) / 7), m = await open({ save: base({ best: 500000 }) }); await m.tap('#b-daily'); const at = await m.g(() => { const t = document.getElementById('toast').textContent; __cinch.sim.score = +t.replace(/\D/g, ''); __cinch.sim.left = .05; return t; }); ok(/^Bronze medal at [\d,]+$/.test(at), 'a daily says its first medal score', at);
    await until(m, () => __cinch.mode === 'over'); ok(/Bronze medal/.test(await txt(m, '#o-line')) && /more for silver/.test(await txt(m, '#o-line')), 'reaching the score wins bronze and names the next', await txt(m, '#o-line')); ok(await m.g(() => __cinch.S.med.b === 1 && __cinch.S.med.s === 0 && __cinch.S.week.med === __cinch.S.week.mask ** 2), 'the medal is counted once', await m.g(() => [__cinch.S.med, __cinch.S.week])); ok(/Tomorrow/.test(await txt(m, '#o-new')), 'results say what comes tomorrow', await txt(m, '#o-new'));
    await m.reload(); await m.waitForTimeout(250); ok(await m.g(() => !!document.querySelector('#d-m .m1') && !!document.querySelector('#moons .m1')), 'the menu shows the medal'); await m.tap('#b-goals'); ok(/1Bronze/.test((await txt(m, '#m-b')).replace(/\s/g, '')), 'medals are listed'); await m.end('medals');
    const u = await open({ save: base({ xp: 0, week: { id: wk, mask: 5, sum: 3, last: 0, paid: 0, med: 'x' }, med: { b: -4, s: 'no', g: 2 } }) }); ok(await u.g(() => __cinch.S.week.med === 0 && __cinch.S.med.b === 0 && __cinch.S.med.s === 0 && __cinch.S.med.g === 2), 'damaged medals are repaired', await u.g(() => [__cinch.S.week, __cinch.S.med]));
    await u.tap('#b-play'); await u.g(() => { __cinch.sim.score = 59000; __cinch.sim.left = .05; }); await until(u, () => __cinch.mode === 'over'); await u.waitForTimeout(2600); ok(/Next/.test(await txt(u, '#o-goals')) && await u.g(() => document.getElementById('x-l').textContent === 'Level 2'), 'results name the nearest goal and turn the level over', [await txt(u, '#o-goals'), await txt(u, '#x-l')]); await u.end('nextup');
    const q = await open({ save: base() }); await q.tap('#b-daily'); await q.reload(); await q.waitForTimeout(200); await q.tap('#b-daily'); ok(await q.g(() => __cinch.mode === 'home'), 'quitting mid-daily uses the try'); await q.end('daily2');
  },
  async shop() {
    const p = await open({ save: base({ coins: 300, xp: 100 }) }); await p.tap('#b-shop'); await p.tap('[data-rope=kelp]'); ok((await txt(p, '.err')).includes('450 more'), 'cannot overspend'); ok(await p.g(() => __cinch.S.coins === 300), 'no charge on failure');
    await p.tap('[data-rope=candy]'); ok(await p.g(() => __cinch.S.coins === 300) && (await txt(p, '[data-rope=candy]')).includes('Buy for'), 'buying asks first'); await p.tap('[data-rope=classic]'); await p.g(() => { for (let i = 0; i < 2; i++) document.querySelector('[data-rope=candy]').click(); }); ok(await p.g(() => __cinch.S.coins) === 300, 'a double tap does not buy'); await p.waitForTimeout(450); await p.tap('[data-rope=candy]'); ok(await p.g(() => __cinch.S.coins === 50 && __cinch.S.rope === 'candy'), 'buys and equips'); await p.tap('[data-rope=classic]'); await p.tap('[data-rope=candy]'); ok(await p.g(() => __cinch.S.coins === 50), 'owned ropes are free to swap');
    await p.tap('[data-pond=sunset]'); ok((await txt(p, '.err')).includes('level 4'), 'locked pond'); await p.tap('#m-x'); ok((await txt(p, '#b-coins')) === '50', 'home coins refresh');
    await p.tap('#b-coins'); ok(await p.isVisible('#modal'), 'coin pill opens shop'); await p.tap('#m-x'); await p.tap('#b-level'); ok((await txt(p, '#m-t')) === 'Your records', 'level pill opens records'); await p.tap('#m-x'); await p.tap('#b-goals'); ok(await p.locator('.goal').count() === 3, 'three daily goals'); await p.tap('#m-x'); await p.tap('#b-album'); ok(await p.locator('.cell').count() === 26 && await p.locator('.cell.un').count() === 26, 'collection lists 26 fish, all still hidden'); await p.tap('[data-tab=friends]'); ok(await p.locator('.cell').count() === 15, 'pond friends are still there'); await p.tap('#m-x');
    await p.tap('#b-set'); await p.tap('#s-priv'); ok((await txt(p, '#m-b')).includes('no personal data'), 'privacy screen'); await p.tap('#m-x'); ok((await txt(p, '#m-t')) === 'Settings', 'privacy returns to settings'); for (const s of ['sound', 'music', 'lift']) { await p.tap(`[data-set=${s}]`); } ok(await p.g(() => ['sound', 'music', 'lift'].every(k => __cinch.S.set[k] === false)), 'switches toggle'); await p.reload(); ok(await p.g(() => !__cinch.S.set.sound && __cinch.S.rope === 'candy'), 'settings and rope persist', await p.g(() => [localStorage['cinch.v1'], sessionStorage.x]));
    await p.tap('#b-set'); await p.tap('#s-reset'); ok(await p.g(() => __cinch.S.coins === 50), 'erase asks first'); await p.tap('#s-reset'); ok(await p.g(() => __cinch.S.coins === 0 && !__cinch.S.taught), 'erase works');
    await p.waitForTimeout(100); await p.tap('#b-set'); await p.tap('#s-how'); ok(await p.g(() => __cinch.run.teach), 'replay lesson'); await p.end('shop');
  },
  async fullRun() { // an untouched 75 s+ run, played through the glass by a bot
    const p = await open({ save: base({ coins: 640, xp: 900, best: 9000, feats: { first: 1, match: 1, gold: 1, eight: 1, combo: 1, close: 1 }, top: [{ s: 9000, d: '2026-12-24' }, { s: 6120, d: '2026-12-23' }], life: { fish: 212, gold: 6, close: 3, loop: 9 } }), dpr: 2, init: () => { window.__hq = 1; } }); await p.waitForTimeout(1300); await p.shot('A-home'); await p.tap('#b-shop'); await p.waitForTimeout(300); await p.shot('A-shop'); await p.tap('#m-x'); await p.tap('#b-album'); await p.waitForTimeout(300); await p.shot('A-album'); await p.tap('#m-x');
    await p.g(() => { window.ft = []; let l = performance.now(); (function f(n) { ft.push(n - l); l = n; requestAnimationFrame(f); })(l); });
    await p.tap('#b-play'); const t0 = Date.now(); let big = 0, snap = 0, bank = 0;
    while (await p.g(() => __cinch.mode === 'play') && Date.now() - t0 < 150000) {
      const b = await p.best(105); await p.circle(b.x, b.y, 105); let hot = 0;
      for (let i = 0; i < 60; i++) {
        const q = await p.g(() => { const s = __cinch.sim, c = window.Cinch; return s.loop ? { n: s.loop.n, d: Math.min(999, ...s.pikes.map(k => c.nearPath(s.loop.p, k.x, k.y, true).d)), t: s.loop.t, z: s.fuse() } : null; }); if (!q) break;
        if (q.n >= 7 && q.d < 170 && !big && shots) { big = q.n; await p.shot('A-hold'); }
        if (q.d < 75 || q.t > 4.5 || q.z < 1.2) break; await p.waitForTimeout(60);
      }
      await p.touch('touchEnd', []); await p.waitForTimeout(170); if (bank++ < 6 && big) await p.shot('A-bank');
      if (await p.g(() => __cinch.mode === 'offer')) { await p.tap('#r-no'); }
      await p.waitForTimeout(200);
    }
    await p.waitForTimeout(1500); if (await p.g(() => __cinch.mode === 'offer')) await p.tap('#r-no'); await p.waitForTimeout(1300); ok(await p.g(() => __cinch.mode === 'over'), 'full run reaches results'); await p.shot('A-over');
    const r = await p.g(() => ({ score: __cinch.sim.score, ...__cinch.sim.stats, secs: __cinch.sim.t | 0, loops: __cinch.sim.banks.length, coins: __cinch.run.coins, p95ms: ft.sort((a, b) => a - b)[ft.length * .95 | 0] })); console.log('full run', JSON.stringify(r)); ok(r.score > 1000, 'full run scores'); await p.end('fullRun');
  },
  async safety() {
    let p = await open({ save: base({ coins: 500 }) }); await p.tap('#b-play'); await p.g(() => { __cinch.sim.score = 4000; }); await p.tap('#b-pause'); await p.reload(); await p.waitForTimeout(250);
    ok(await p.g(() => __cinch.S.best === 4000 && !__cinch.S.pending.on && __cinch.S.coins >= 510), 'a killed run is paid at next launch'); const c = await p.g(() => __cinch.S.coins); await p.reload(); await p.waitForTimeout(200); ok(await p.g(() => __cinch.S.coins) === c, 'and paid only once'); await p.end('killed');
    p = await open({ save: base() }); await p.tap('#b-play'); await p.g(() => { __cinch.sim.left = .4; __cinch.sim.pikeN = 4; __cinch.sim.score = 500; }); await until(p, () => __cinch.mode === 'over'); ok(!(await p.isVisible('#b-double')), 'no ad button without a provider'); ok(await p.g(() => !!__cinch.S.feats.whole), 'finishing with 3 ropes counts'); await p.end('noads');
    p = await open({ save: base() }); await p.tap('#b-play'); await p.g(() => { __cinch.sim.score = 500; }); await p.tap('#b-pause'); await p.tap('#p-end'); ok(await p.g(() => !__cinch.S.feats.whole), 'quitting does not count as finishing'); await p.end('quit');
    p = await open({ save: base(), ads: 'fail' }); await p.tap('#b-play'); await p.g(() => { __cinch.sim.left = .4; __cinch.sim.pikeN = 4; __cinch.sim.score = 9000; }); await until(p, () => __cinch.mode === 'over'); const k = await p.g(() => __cinch.S.coins); await p.tap('#b-double'); await p.waitForTimeout(300); ok(await p.g(() => __cinch.S.coins) === k, 'an unfinished ad pays nothing'); await p.end('adfail');
    p = await open({ save: base({ coins: 500 }), ads: 'fail' }); await p.tap('#b-play'); await p.g(() => { const s = __cinch.sim; s.score = 900; s.ropes = 0; s.over = true; __cinch.run.why = 'ropes'; s.emit('over', { why: 'ropes' }); }); ok(await until(p, () => __cinch.mode === 'offer'), 'offer with a provider'); await p.g(() => { document.getElementById('r-ad').click(); document.getElementById('r-yes').click(); }); await p.waitForTimeout(400); ok(await p.g(() => __cinch.mode === 'play' && __cinch.S.coins === 400), 'a failed ad cannot end a run paid for with coins'); await p.end('adrace');
    p = await open({ save: base() }); await p.tap('#b-play'); await p.g(() => { __cinch.sim.left = .2; __cinch.sim.pikeN = 4; }); await until(p, () => __cinch.mode === 'over'); ok(!(await p.isVisible('#b-share')), 'no friend challenge from a zero score'); await p.end('zero');
    p = await open({ save: base() }); await p.tap('#b-play'); await p.g(() => { const s = __cinch.sim; s.fish.slice(0, 8).forEach((f, i) => { f.x = 195 + Math.cos(i) * 40; f.y = 320 + Math.sin(i) * 40; }); s.lock(Array.from({ length: 50 }, (_, i) => ({ x: 195 + Math.cos(i * .1257) * 90, y: 320 + Math.sin(i * .1257) * 90 }))); document.getElementById('b-pause').click(); document.getElementById('p-end').click(); }); ok(await p.g(() => __cinch.sim.score > 0 && !!__cinch.S.feats.first && !!__cinch.S.feats.eight), 'ending a held run keeps its catch and its feats'); await p.end('heldend');
    p = await open(); await p.tap('#b-daily'); ok(await p.isVisible('#l-go') && await p.g(() => __cinch.S.daily.date === ''), 'new players learn before the daily'); await p.tap('#l-go'); ok(await p.g(() => __cinch.run.teach), 'lesson starts'); await p.end('lesson');
    p = await open({ save: base(), init: () => { const f = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, o) { return t === 'webgl' ? null : f.call(this, t, o); }; } }); await p.tap('#b-play'); await p.waitForTimeout(400); ok(await p.g(() => !Water.ok && __cinch.sim.t > .1), 'plays without WebGL'); await p.shot('nogl'); await p.end('nogl');
  },
  async collection() {
    const catchOne = (p, id) => p.evaluate(id => { const s = __cinch.sim, i = Cinch.SPECIES.findIndex(q => q.id === id), q = Cinch.SPECIES[i]; s.tutorial = false; s.pikes = []; s.pikeN = 9; s.fish = s.fish.slice(0, 3); s.fish.forEach((f, n) => { f.x = 195 + n * 5; f.y = 320; }); Object.assign(s.fish[0], { sid: i, val: q.val, wild: q.wild }); const P = []; for (let a = 0; a < 6.28; a += .2) P.push({ x: 195 + Math.cos(a) * 70, y: 320 + Math.sin(a) * 70 }); s.state = 'draw'; s.lock(P); s.up(); }, id);
    let p = await open({ save: base({ coins: 0 }), dpr: 2 }); await p.tap('#b-play'); await catchOne(p, 'perch'); await p.waitForTimeout(500); ok(await p.g(() => __cinch.S.dex.perch[0] >= 1 && __cinch.S.dex.perch[1] >= 25 && __cinch.S.coins >= 10), 'a new fish is recorded and pays at once', await p.g(() => [__cinch.S.dex, __cinch.S.coins])); await p.shot('B-perch');
    await catchOne(p, 'dragon'); await p.waitForTimeout(60); const t0 = await p.g(() => __cinch.sim.left); await p.waitForTimeout(740); await p.shot('B-legend'); ok(Math.abs(await p.g(() => __cinch.sim.left) - t0) < .15, 'the clock stands still during a legendary reveal'); await p.waitForTimeout(1500); ok(await p.g(() => __cinch.sim.left) < t0 - .1, 'play carries on after it');
    await catchOne(p, 'leviathan'); await p.waitForTimeout(1500); await p.shot('B-myth'); const q = await p.pt(100, 500); await p.touch('touchStart', [q]); await p.touch('touchEnd', []); await p.waitForTimeout(300); const t1 = await p.g(() => __cinch.sim.left); await p.waitForTimeout(300); ok(await p.g(() => __cinch.sim.left) < t1, 'a tap skips a reveal');
    await catchOne(p, 'celestial'); await until(p, () => __cinch.S.sets[5]); ok(await p.g(() => __cinch.S.sets[5] === 1 && __cinch.S.coins >= 11000 && __cinch.S.coins < 16000), 'finishing a tier pays its bonus once', await p.g(() => [__cinch.S.sets, __cinch.S.coins, __cinch.S.dex, __cinch.sim.state, __cinch.mode])); await p.waitForTimeout(3300); await p.g(() => { __cinch.sim.left = .05; }); await until(p, () => __cinch.mode === 'over'); await p.waitForTimeout(1300); await p.shot('B-over'); ok((await txt(p, '#o-line')).includes('Best catch') && (await txt(p, '#o-new')).includes('new fish found'), 'results show the best catch and new fish'); await p.tap('#b-home');
    await p.g(() => { const S = __cinch.S; for (const [i, q] of Cinch.SPECIES.entries()) if (i % 3) S.dex[q.id] = S.dex[q.id] || [i, q.val * 3]; S.ropes = Art.ROPES.slice(0, 5).map(r => r.id); S.rope = 'gold'; S.coins = 12500; }); await p.tap('#b-album'); await p.waitForTimeout(200); await p.shot('B-album'); ok(/still to find/.test(await txt(p, '.dexbar')) && await p.locator('.top5 li').count() === 3 && (await txt(p, '.cell.un')).includes('???'), 'the album shows progress, best catches and silhouettes'); await p.g(() => { document.querySelector('#modal').firstElementChild.scrollTop = 1150; }); await p.waitForTimeout(150); await p.shot('B-album2'); await p.tap('#m-x');
    await p.tap('#b-shop'); await p.waitForTimeout(250); await p.shot('B-shop'); ok(await p.locator('[data-rope]').count() === 9 && (await txt(p, '[data-rope=gold]')).includes('Equipped') && (await txt(p, '[data-rope=candy]')).includes('Owned') && (await txt(p, '[data-rope=infinity]')).includes('150,000'), 'nine ropes, each clearly owned, equipped or priced'); const px = () => p.g(() => document.querySelector('[data-rope=infinity] canvas').toDataURL()); const a = await px(); await p.waitForTimeout(300); ok(a !== await px(), 'the Infinity preview moves'); await p.tap('#m-x');
    for (const r of ['prism', 'royal', 'celestial', 'infinity']) { await p.g(`__cinch.S.ropes.push('${r}'); __cinch.S.rope = '${r}'`); } await p.tap('#b-play'); const b = await p.best(100); await p.circle(b.x, b.y, 100); await p.waitForTimeout(500); await p.shot('B-infinity'); await p.touch('touchEnd', []); await p.end('collection');
    p = await open({ save: base({ coins: 0 }) }); await p.tap('#b-play'); await catchOne(p, 'dragon'); await p.waitForTimeout(300); ok((await txt(p, '#told')).includes('Dragonfish'), 'a reveal is announced to screen readers'); await p.tap('#b-pause'); await p.waitForTimeout(150); await p.tap('#p-end'); await p.waitForTimeout(900); await p.tap('#b-home'); await p.waitForTimeout(250); ok(await p.g(() => !__cinch.reveal && __cinch.mode === 'home'), 'quitting mid-reveal leaves nothing behind'); await p.end('quitReveal');
    { const { Sim } = require('../js/sim.js'); const deals = lazy => { const s = new Sim({ seed: 77 }), o = [], b = s.breed.bind(s); s.breed = (f, st, sh) => { b(f, st, sh); if (!f.gold && !sh) o.push(f.sid); }; let sh = 0; for (let i = 0; i < 5400 && !s.over; i++) { s.pikes = []; if (i % (lazy ? 400 : 60) === 0) s.fish.splice(0, 6); s.step(); sh += s.events.filter(e => e.e === 'shoal').length; s.events.length = 0; } return { o, sh }; };
      const a = deals(true), b = deals(false), n = Math.min(a.o.length, b.o.length); ok(a.sh > 0 && b.sh > 0 && n > 60 && a.o.length !== b.o.length && a.o.slice(0, n).join() === b.o.slice(0, n).join(), 'two people on one code meet the same species in the same order, however they play', [a.sh, b.sh, n]); }
    p = await open({ save: base({ dex: { perch: 'x', nope: [1, 2], koi: [2, 300], __proto__: null }, catches: [{ id: 'nope', v: 1 }, 7, { id: 'koi', v: 300 }], sets: 5 }) }); await p.tap('#b-album'); ok(await p.g(() => Object.keys(__cinch.S.dex).join() === 'koi' && __cinch.S.catches.length === 1), 'a damaged collection is repaired'); await p.end('badDex');
  },
  async habits() {
    const { Sim, SPECIES, TRAITS } = require('../js/sim.js'), circle = r => { const P = []; for (let a = 0; a < 6.28; a += .1) P.push({ x: 195 + Math.cos(a) * r, y: 320 + Math.sin(a) * r }); return P; };
    const pond = (id, n = 6, r = 80) => { const s = new Sim({ seed: 5 }), q = SPECIES.find(x => x.id === id); s.pikeN = 9; s.fish = s.fish.slice(0, n); s.T = { ...s.T, fish: 0 }; s.fish.forEach((f, i) => { f.x = 195 + i * 6 - 15; f.y = 320; f.trait = undefined; f.gold = false; }); Object.assign(s.fish[0], { sid: q.i, val: q.val, trait: TRAITS[id] }); s.state = 'draw'; s.lock(circle(r)); return s; };
    const go = (s, t) => { const o = []; for (let i = 0; i < t * 60; i++) { s.step(); o.push(...s.events.map(e => e.e)); s.events.length = 0; } return o; };
    let s = pond('piranha'), e = go(s, 5); ok(e.filter(x => x === 'eaten').length === 2 && s.loop.n === 4 && s.fish.length === 4, 'a piranha eats a neighbour every 2.2 seconds', [e.join(), s.loop.n]); s.up(); ok(s.stats.fish === 4, 'eaten fish are not banked');
    s = pond('trout'); e = go(s, 3); ok(e.filter(x => x === 'leap').length === 1 && s.loop.n === 5 && s.fish.length === 6, 'a trout leaps clear and stays in the pond', [e.join(), s.loop.n]); s = pond('trout'); go(s, 2.5); s.up(); ok(s.stats.fish === 6, 'a quick loop keeps the trout');
    s = pond('piranha', 6); s.loop.n0 = 4; go(s, 2.4); s.up(); ok(s.combo === 2, 'a fish lost to a piranha never costs the combo'); s = pond('trout'); s.loop.n0 = 4; go(s, 3); s.up(); ok(s.combo === 2, 'nor does a trout that leaps');
    s = pond('eel'); e = go(s, 5); ok(e.indexOf('spark') > 0 && e.indexOf('spark') < e.indexOf('snap') && s.ropes === 2 && s.state === 'idle', 'an eel warns, then breaks the rope', [e.join(), s.ropes]);
    const pike = s => { s.pikes = [{ x: 195, y: 480, a: 0, w: 0, st: 'charge', tm: 0, v: 40, tx: 0, ty: 0, daze: 0, gone: 0, kind: { roam: 40, aim: 1, from: 40, acc: 60, cap: 300 } }]; };
    s = pond('eel'); pike(s); s.up(); ok(s.pikes[0].daze > 2 && s.score > 0, 'letting go in time stuns a pike nearby'); s = pond('goldfish'); pike(s); s.up(); ok(!(s.pikes[0].daze > 0), 'other fish do not stun pikes from that far');
    const bite = id => { const s = pond(id, 6, 60); pike(s); s.pikes[0].y = 600; let i = 0; while (s.ropes === 3 && i++ < 600) s.step(); return i; }; ok(bite('lion') > bite('goldfish') * 1.15, 'a lionfish buys time before the bite', [bite('lion'), bite('goldfish')]);
    const call = id => { const s = pond(id, 1), f = new Sim({ seed: 5 }).fish[3]; f.trait = undefined; f.home = 0; f.gold = f.wild = false; s.fish.push(f); f.x = 195; f.y = 482; f.on = false; go(s, 1); return f.y; }; ok(call('mandarin') < call('goldfish') - 15, 'a mandarinfish calls fish from further off', [call('mandarin'), call('goldfish')]);
    { const s = new Sim({ seed: 5 }); s.T = { ...s.T, fish: 0 }; s.fish = s.fish.slice(0, 1); const f = s.fish[0]; f.trait = 'darts'; f.gold = false; let fast = 0, slow = 0; for (let i = 0; i < 600; i++) { s.step(); if (f.v > 110) fast++; if (f.v < 40) slow++; } ok(fast > 40 && slow > 200, 'a swordfish darts, then rests', [fast, slow]); }
    const p = await open({ save: base({ coins: 0 }), dpr: 2 }); await p.tap('#b-play'); await p.waitForTimeout(1500);
    const hold = id => p.evaluate(id => { const s = __cinch.sim, i = Cinch.SPECIES.findIndex(q => q.id === id), q = Cinch.SPECIES[i]; s.tutorial = false; s.pikes = []; s.pikeN = 9; s.fish.slice(0, 5).forEach((f, n) => { f.x = 150 + n * 22; f.y = 300 + n % 2 * 40; f.trait = undefined; }); Object.assign(s.fish[0], { sid: i, val: q.val, trait: Cinch.TRAITS[id] }); const P = []; for (let a = 0; a < 6.28; a += .1) P.push({ x: 195 + Math.cos(a) * 90, y: 320 + Math.sin(a) * 90 }); s.state = 'draw'; s.lock(P); }, id);
    for (const [id, t] of [['eel', 2700], ['trout', 1500], ['lion', 700], ['mandarin', 700], ['piranha', 1500]]) { await hold(id); if (id === 'trout') ok(await until(p, () => document.querySelector('#toast').textContent.includes('Trout'), 400), 'advice about a fish is shown at once'); await p.waitForTimeout(t); await p.shot('H-' + id);  await p.g(() => { if (__cinch.sim.state === 'held') __cinch.sim.up(); }); await p.waitForTimeout(1500); } await p.end('habits');
  },
  async lifecycle() {
    const cap = () => { const h = {}; window.fired = h; window.Capacitor = { isNativePlatform: () => true, Plugins: { App: { addListener: (n, f) => { h[n] = f; return Promise.resolve({ remove() {} }); }, exitApp: () => { window.quit = 1; }, minimizeApp: () => { window.quit = 1; } } } }; };
    let p = await open({ save: base(), init: cap }); await p.tap('#b-play'); const back = () => p.g(() => { const f = window.fired; f.backButton && f.backButton({ canGoBack: false }); });
    await back(); ok(await p.g(() => !document.getElementById('modal').hidden), 'Android back pauses a run'); await p.setViewportSize({ width: 360, height: 700 }); await p.waitForTimeout(200);
    ok(await p.g(() => { const c = document.getElementById('cv'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 400) if (d[i]) n++; return n > 20; }), 'resizing while paused redraws the pond');
    await back(); const q = await p.pt(200, 300); await p.touch('touchStart', [q]); await p.waitForTimeout(1800); ok(await p.g(() => __cinch.sim.state === 'draw'), 'a finger placed during the countdown draws at once'); await p.touch('touchEnd', []);
    await p.g(() => { __cinch.sim.left = .05; }); await until(p, () => __cinch.mode === 'ending'); await back(); ok(!(await p.g(() => window.quit)), 'back never quits during the time-up banner'); await p.end('native');
    p = await open(); await p.tap('#b-code'); const code = await p.g(() => Cinch.Code.make(4242, 777)); await p.fill('#modal input', code); await p.g(() => { const b = [...document.querySelectorAll('#m-b .btn')]; b[0].click(); }); await p.tap('#l-go'); await p.g(() => { const s = __cinch.sim; s.tutorial = false; s.score = 10; __cinch.S.taught = true; __cinch.run.teach = false; s.left = .05; }); await until(p, () => __cinch.mode === 'over');
    ok((await txt(p, '#b-again')).includes('friend'), 'the lesson leads back to the friend code'); await p.tap('#b-again'); ok(await p.g(() => __cinch.run.seed === 4242 && __cinch.run.target === 777), 'and plays the same pond'); await p.end('invite');
    p = await open({ save: base({ best: 4321 }) }); await p.reload(); await p.waitForTimeout(200); await p.g(() => localStorage.setItem('cinch.v1', '{"v":1,"best":43')); await p.reload(); await p.waitForTimeout(250); ok(await p.g(() => __cinch.S.best === 4321), 'a damaged save falls back to the last good copy');
    await p.tap('#b-play'); await p.g(() => { __cinch.sim.score = 700; const f = Art.koi; let n = 0; Art.koi = function () { if (n++ < 3) throw new Error('planned test crash'); return f.apply(this, arguments); }; }); await p.waitForTimeout(500); const t1 = await p.g(() => __cinch.sim.t); await p.waitForTimeout(300); ok(await p.g(() => __cinch.sim.t) > t1 && p.errs.length === 3 && p.errs.every(e => e.includes('planned')), 'a crash inside a frame recovers', p.errs); p.errs.length = 0; await p.end('crash');
    p = await open({ save: base({ feats: { gold: 1 }, life: { fish: 9, gold: 29, close: 0, match: 0, big: 0, pike: 0, loop: 3 } }) }); await p.tap('#b-play'); await p.g(() => { const s = __cinch.sim; s.score = 900; s.stats.gold = 1; s.left = .05; const f = Art.rope; HTMLCanvasElement.prototype.getContext = (o => function (...a) { return this.id === 'cv' ? o.apply(this, a) : null; })(HTMLCanvasElement.prototype.getContext); }); await until(p, () => __cinch.mode === 'over'); await p.waitForTimeout(150);
    ok(await p.g(() => !document.getElementById('over').hidden), 'results still show if the print cannot be drawn'); ok((await txt(p, '#o-new')).includes('has grown'), 'a fish that grew is announced', await txt(p, '#o-new')); await p.end('growth');
    p = await open({ save: base() }); await p.tap('#b-play'); await p.g(() => { const s = __cinch.sim; s.score = 500; const st = s.step; s.step = function (...a) { this.step = st; this.over = true; throw new Error('planned finish crash'); }; }); await until(p, () => __cinch.mode === 'over'); ok(true, 'a crash on the last frame still reaches the results'); p.errs.length = 0; await p.end('late');
    p = await open({ save: base({ dare: 0.5, coins: 10 }) }); await p.tap('#b-play'); ok((await txt(p, '#toast')).includes('Catch 6 in one loop'), 'the dare is announced'); await p.g(() => { __cinch.sim.left = 30; __cinch.sim.pikeN = 9; __cinch.sim.stats.best = 7; }); { const b = await p.best(110); await p.circle(b.x, b.y, 110); await p.waitForTimeout(500); await p.touch('touchEnd', []); } await p.waitForTimeout(400);
    ok(await p.g(() => __cinch.S.dare === 1 && __cinch.S.coins >= 40), 'a dare pays once, at once', await p.g(() => [__cinch.S.dare, __cinch.S.coins])); await p.g(() => { __cinch.sim.left = .05; }); await until(p, () => __cinch.mode === 'over'); ok((await txt(p, '#b-again')).includes('x2 combo') && (await txt(p, '#o-new')).includes('Dare done'), 'the next dare waits on Play again', await txt(p, '#b-again')); await p.screenshot({ path: '/tmp/claude-0/s/567655901122/scratchpad/s/dare.png' }); await p.end('dare');
    p = await open({ save: base({ daily: { date: new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10), score: 5, days: 1, share: '' } }) }); await p.tap('#b-daily'); ok(await p.g(() => __cinch.mode === 'home'), 'turning the clock back gives no extra daily'); await p.end('clock');
    p = await open({ save: base({ week: { id: Math.floor((Math.floor(Date.now() / 864e5) + 3) / 7), mask: 0, sum: 0, last: 0, paid: 0 } }) }); const wd = (Math.floor(Date.now() / 864e5) + 3) % 7; await p.evaluate(w => { let m = 0, n = 0; for (let i = 0; i < 7 && n < 4; i++) if (i !== w) { m |= 1 << i; n++; } __cinch.S.week.mask = m; }, wd); await p.tap('#b-daily'); await p.g(() => { __cinch.sim.score = 900; __cinch.sim.left = .05; }); await until(p, () => __cinch.mode === 'over'); ok(await p.g(() => __cinch.S.week.paid === 1 && __cinch.S.coins >= 240), 'the fifth daily of the week pays 200'); await p.end('week');
  },
  async badSaves() {
    for (const s of ['{{{', 'null', '{"v":1,"coins":"lots","ropes":{},"feats":null,"rope":"nope","pond":"x","xp":-5}']) { const p = await open({ save: s }); ok(await p.isVisible('#b-play'), 'boots with bad save ' + s); await p.tap('#b-play'); await p.waitForTimeout(200); await p.end('bad ' + s); }
    const p = await open({ init: () => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); } }); await p.tap('#b-play'); await p.waitForTimeout(200); ok(await p.g(() => __cinch.mode === 'play'), 'plays with storage blocked'); await p.end('blocked');
  },
  async layouts() {
    for (const [w, h] of [[320, 568], [360, 640], [375, 667], [430, 932], [820, 1180], [844, 390]]) {
      const p = await open({ save: base({ coins: 99999, best: 1234567, xp: 90000 }), vp: { width: w, height: h } }); const n = `${w}x${h}`;
      const bad = sel => p.evaluate(s => [...document.querySelectorAll(s)].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.top < -1 || e.scrollWidth > e.clientWidth + 1 || r.height < 43); }).map(e => e.id || e.textContent), sel);
      const x = await bad('#home button'); ok(!x.length || h < 500, 'home fits ' + n, x); await p.shot('home-' + n);
      await p.tap('#b-play'); await p.g(() => { const s = __cinch.sim; s.left = .3; s.score = 1234567; }); await until(p, () => __cinch.mode === 'over'); await p.waitForTimeout(350); const y = await bad('#over button'); ok(!y.length || h < 500, 'results fit ' + n, y); await p.shot('over-' + n); await p.end(n);
    }
  }
};
(async () => {
  // determinism: identical inputs give identical runs
  const go = () => { const s = new Sim({ seed: 42 }); for (let i = 0; i < 5200; i++) { const c = i % 200; if (c === 0) s.down(300, 300); if (c < 90) s.move(195 + Math.cos(c * .08) * 105, 300 + Math.sin(c * .08) * 105); if (c === 150) s.up(); s.step(); } return JSON.stringify([s.score, s.t, s.fish, s.pikes]); };
  ok(go() === go(), 'simulation is deterministic');
  { const s = new Sim({ seed: 5 }); s.lock(Array.from({ length: 40 }, (_, i) => ({ x: 195 + Math.cos(i * .157) * 60, y: 320 + Math.sin(i * .157) * 60 }))); s.pikeN = 1; s.spawnPike(); ok(s.pikes[0].st === 'aim', 'a pike arriving mid-hold telegraphs'); } for (let i = 0; i < 500; i++) { const a = i * 3359 % Code.seedMax, b = i * 977, r = Code.read(Code.make(a, b)); if (!r || r.seed !== a || r.score !== b) { ok(false, 'code round trip', [a, b]); break; } } ok(Code.read('') === null, 'empty code');
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); URL = `http://127.0.0.1:${srv.address().port}/`;
  browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] }); const only = process.argv[3];
  await Promise.all(Object.entries(T).filter(([n]) => !only || n === only).map(([n, f]) => f().catch(e => ok(false, n + ' crashed', e.message.split('\n').slice(0, 3)))));
  await browser.close(); srv.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
