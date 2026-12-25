// Renders the app icon, splash and real in-game store screenshots. Needs Playwright.  node tools/store-art.js
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), root = path.resolve(__dirname, '..');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const srv = require('http').createServer((q, r) => { if (q.url === '/art') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end('<body style="margin:0"><script src="/js/water.js"></script><script src="/js/art.js"></script>'); } fs.readFile(path.join(root, q.url === '/' ? 'index.html' : path.normalize(q.url)), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': mime[path.extname(q.url)] || 'text/html' }); r.end(d); }); });
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const url = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  const art = async () => {
    const p = await b.newPage(); await p.goto(url + '/art');
    for (const [f, size, mode] of [['icon-only', 1024, 'icon'], ['icon-foreground', 1024, 'fg'], ['icon-background', 1024, 'bg'], ['splash', 2732, 'splash'], ['splash-dark', 2732, 'splash']]) {
      const d = await p.evaluate(([size, mode]) => {
        const A = Art, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = size; g.scale(size / 400, size / 400);
        if (mode === 'splash') { g.fillStyle = '#0c5f76'; g.fillRect(0, 0, 400, 400); } else if (mode !== 'fg') { const w = document.createElement('canvas'); Water.init(w); Water.size(400, 400, 2.56); Water.ripple(200, 200, .8); Water.step(.9); Water.draw(A.PONDS[0], 14); g.drawImage(w, 0, 0, 400, 400); }
        if (mode === 'bg') return c.toDataURL('image/png');
        const z = mode === 'icon' ? 1 : mode === 'fg' ? .66 : .3; g.translate(200, 200); g.scale(z, z);
        const L = []; for (let i = 0; i < 60; i++) { const a = i / 60 * 6.283; L.push({ x: Math.cos(a) * (146 + Math.sin(a * 2) * 5), y: Math.sin(a) * (143 + Math.cos(a * 3) * 4) }); }
        A.path(g, L, true); g.fillStyle = 'rgba(255,250,225,.16)'; g.fill();
        const swim = (x, y, a, turn, s, k, w) => { let q; for (let j = 40; j >= 0; j--) q = A.chain(k + '' + x, x - Math.cos(a - turn * j) * j * 3, y - Math.sin(a - turn * j) * j * 3, a - turn * j, A.koiLen(s), w, 3 * s); A.shadow(g, q, s); A.koi(g, q, s, A.KINDS[k], w); };
        swim(56, -30, 1.15, .026, 3.75, 0, 1); swim(-56, 30, 4.29, .026, 3.75, 1, 1);
        A.rope(g, L, true, A.ROPES[0], .5, 27); return c.toDataURL('image/png');
      }, [size, mode]); fs.writeFileSync(`${root}/assets/${f}.png`, Buffer.from(d.split(',')[1], 'base64'));
    } await p.close();
  };
  const save = JSON.stringify({ v: 1, taught: true, coins: 1240, xp: 2600, best: 41870, runs: 14, rope: 'classic', ropes: ['classic', 'candy', 'kelp'], feats: { first: 1, match: 1, eight: 1, gold: 1, close: 1, combo: 1, s25: 1, daily: 1, big: 1 }, seen: 9, top: [{ s: 41870, d: '2026-12-24' }], life: { fish: 1204, gold: 31, close: 22, loop: 14 } });
  const shot = async (dev, vp, dpr) => { // staged ponds, genuine renderer and UI
    const c = await b.newContext({ viewport: vp, deviceScaleFactor: dpr, hasTouch: true, isMobile: true }); await c.addInitScript(s => { localStorage.setItem('cinch.v1', s); window.__hq = 1; }, save);
    const dir = `${root}/store/screenshots/${dev}`; fs.mkdirSync(dir, { recursive: true });
    const scene = async (n, f, wait) => { const p = await c.newPage(); await p.goto(url); await p.waitForTimeout(1300); await p.evaluate(f); await p.waitForTimeout(wait || 300); await p.screenshot({ path: `${dir}/${n}.png` }); await p.close(); };
    const hold = (pond, fishN, kind) => `(async () => { __cinch.S.pond='${pond}'; document.getElementById('b-play').click(); while (!__cinch.run || __cinch.sim.t < 1.7) await new Promise(r => setTimeout(r, 60)); const s=__cinch.sim; s.score=12480; s.combo=3; s.comboT=6; s.left=41; s.pikeN=2; s.spawnPike(); s.events.length = 0; const L=[]; for(let i=0;i<70;i++){const a=i/70*6.283;L.push({x:200+Math.cos(a)*(112+Math.sin(a*2)*7),y:350+Math.sin(a)*(106+Math.cos(a*3)*6)});} s.fish.slice(0,${fishN}).forEach((f,i)=>{const a=i*2.4,d=78*Math.sqrt((i+.4)/${fishN});f.x=200+Math.cos(a)*d;f.y=350+Math.sin(a)*d;f.a=a+1.7;${kind >= 0 ? `f.k=f.home=${kind};` : ''}}); s.lock(L); const k=s.pikes[0]; k.kind=Object.assign({},k.kind,{cap:9}); k.st='charge'; k.x=94; k.y=${pond === 'sunset' ? 246 : 251}; k.a=.75; k.v=2; })()`;
    await Promise.all([scene('1-hold-your-nerve', hold('lagoon', 9), 900), scene('2-home', '0', 700), scene('3-moonlit', hold('moonlit', 12), 900), scene('4-one-colour', hold('sunset', 8, 1), 900), scene('5-album', `document.getElementById('b-album').click()`), scene('6-woodblock', hold('print', 10), 900), scene('7-blossom', hold('blossom', 9), 900)]);
    await c.close();
  };
  await art(); await shot('iphone-6.9', { width: 430, height: 932 }, 3); await shot('android-phone', { width: 412, height: 732 }, 2.625);
  await b.close(); srv.close(); console.log('Store art rendered');
})();
