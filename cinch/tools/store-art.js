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
        if (mode === 'splash') { g.fillStyle = A.INK; g.fillRect(0, 0, 400, 400); } else if (mode !== 'fg') { const w = document.createElement('canvas'); Water.init(w); Water.size(400, 400, 2.56); Water.loop(200, 200, 150, .8); Water.draw(A.PONDS[0], 14); g.drawImage(w, 0, 0, 400, 400); }
        if (mode === 'bg') return c.toDataURL('image/png');
        const z = mode === 'icon' ? 1 : mode === 'fg' ? .66 : .3; g.translate(200, 200); g.scale(z, z);
        const L = []; for (let i = 0; i < 60; i++) { const a = i / 60 * 6.283; L.push({ x: Math.cos(a) * (146 + Math.sin(a * 2) * 5), y: Math.sin(a) * (143 + Math.cos(a * 3) * 4) }); }
        A.path(g, L, true); g.strokeStyle = A.PONDS[0].deep; g.lineWidth = 62; g.stroke(); g.fillStyle = A.PONDS[0].pale; g.fill();
        const swim = (x, y, a, turn, s, k, w) => { let q; for (let j = 40; j >= 0; j--) q = A.chain(k + '' + x, x - Math.cos(a - turn * j) * j * 3, y - Math.sin(a - turn * j) * j * 3, a - turn * j, A.longOf(s, A.LOOKS[k]), w, 3 * s); A.shadow(g, q, s, A.LOOKS[k]); A.koi(g, q, s, A.LOOKS[k], w); };
        swim(92, -66, -.62, .004, 3.25, 'goldfish', 1);
        A.rope(g, L, true, A.ROPES[0], .5, 27); return c.toDataURL('image/png');
      }, [size, mode]); fs.writeFileSync(`${root}/assets/${f}.png`, Buffer.from(d.split(',')[1], 'base64'));
    }
    // Google Play feature graphic
    await p.addStyleTag({ content: '@font-face{font-family:Chango;src:url(/fonts/chango.woff2)}' }); await p.evaluate(() => document.fonts.load('80px Chango'));
    const d = await p.evaluate(() => {
      const A = Art, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 1024; c.height = 500; const w = document.createElement('canvas'); Water.init(w); Water.size(1024, 500, 1); Water.loop(765, 252, 182, .8); Water.draw(A.PONDS[0], 21); g.drawImage(w, 0, 0);
      const swim = (x, y, a, t, s, k, q) => { let z; for (let j = 40; j >= 0; j--) z = A.chain('f' + x + k, x - Math.cos(a - t * j) * j * 3, y - Math.sin(a - t * j) * j * 3, a - t * j, A.longOf(s, A.LOOKS[k]), q, 4 * s); A.shadow(g, z, s, A.LOOKS[k]); A.koi(g, z, s, A.LOOKS[k], q); };
      const L = []; for (let i = 0; i < 60; i++) { const a = i / 60 * 6.283; L.push({ x: 765 + Math.cos(a) * (182 + Math.sin(a * 2) * 6), y: 252 + Math.sin(a) * (178 + Math.cos(a * 3) * 5) }); }
      A.path(g, L, true); g.rect(1024, 0, -1024, 500); g.fillStyle = 'rgba(10,42,94,.18)'; g.fill('evenodd'); A.path(g, L, true); g.strokeStyle = A.PONDS[0].deep; g.lineWidth = 46; g.stroke(); g.fillStyle = A.PONDS[0].pale; g.fill();
      swim(700, 180, .6, .02, 2.3, 'goldfish', 1); swim(840, 200, 2.4, -.02, 2.3, 'gourami', 2); swim(745, 300, -.3, .02, 2.3, 'sunfish', 3); swim(850, 325, 3.4, .02, 2.2, 'bluegill', 4); swim(690, 350, .9, -.02, 2.1, 'lemon', 5);
      A.rope(g, L, true, A.ROPES[0], .5, 17); g.save(); g.translate(494, 96); g.scale(1.5, 1.5); A.pike(g, A.straight(0, 0, .42, 96, 1, 7), 1, 'charge', .95); g.restore();
      const t = (s, x, y, z, f) => { g.font = z + 'px Chango'; g.lineJoin = 'round'; g.lineWidth = z * .2; g.strokeStyle = A.INK; g.strokeText(s, x, y + z * .06); g.fillStyle = f; g.fillText(s, x, y); };
      t('Lass', 50, 292, 79, A.MILK); const at = 50 + g.measureText('Lass').width, ow = g.measureText('o').width; t('fish', at + ow, 292, 79, A.MILK); const R = ow * .47, O = []; for (let i = 0; i < 40; i++) { const a = i / 40 * 6.2832; O.push({ x: at + ow / 2 + Math.cos(a) * R, y: 292 - R * .98 + Math.sin(a) * R }); } g.fillStyle = A.INK; g.beginPath(); g.arc(at + ow / 2, 296 - R * .98, R + 9.5, 0, 7); g.fill(); g.fillStyle = A.PONDS[0].pale; g.beginPath(); g.arc(at + ow / 2, 292 - R * .98, R, 0, 7); g.fill(); A.rope(g, O, true, A.ROPES[0], .5, 8); t('Loop the fish.', 56, 352, 27, A.SUN); t('Hold your nerve. Let go.', 56, 394, 27, A.SUN); return c.toDataURL('image/png');
    }); fs.writeFileSync(`${root}/store/feature-graphic.png`, Buffer.from(d.split(',')[1], 'base64')); await p.close();
  };
  const CAPTION = { '1-hold-your-nerve': 'Hold your nerve', '2-home': 'Loop. Hold. Let go.', '3-frozen': 'Lure in the whole shoal', '4-ropes': '18 free ropes, 20 Premium', '5-endless': 'How long can you last?', '6-forest': 'Fool the pike', '7-album': 'Find all 26 fish', '8-pass': '30 levels of rewards' };
  const frame = async (file, text) => { // the real screenshot under a plain caption, same pixel size
    const p = await b.newPage(); await p.goto(url + '/art'); await p.addStyleTag({ content: '@font-face{font-family:Chango;src:url(/fonts/chango.woff2)}' }); await p.evaluate(() => document.fonts.load('80px Chango'));
    const d = await p.evaluate(async ([src, text]) => {
      const i = new Image(); i.src = src; await i.decode(); const W = i.width, H = i.height, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W; c.height = H; g.fillStyle = '#0a2a5e'; g.fillRect(0, 0, W, H);
      let z = W * .088; g.font = z + 'px Chango'; z *= Math.min(1, W * .88 / g.measureText(text).width); g.font = z + 'px Chango'; g.fillStyle = '#ffb31a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H * .072);
      const s = .86, w = W * s, x = (W - w) / 2, y = H * .14; g.beginPath(); g.rect(x, y, w, H); g.save(); g.clip(); g.drawImage(i, x, y, w, H * s); g.restore(); g.lineWidth = W * .012; g.strokeStyle = '#ffb31a'; g.stroke(); return c.toDataURL('image/png');
    }, ['data:image/png;base64,' + fs.readFileSync(file).toString('base64'), text]); fs.writeFileSync(file, Buffer.from(d.split(',')[1], 'base64')); await p.close();
  };
  const save = JSON.stringify({ v: 1, taught: true, coins: 1240, xp: 90000, best: 41870, runs: 14, dex: { goldfish: [212, 960], shiner: [88, 420], lemon: [140, 380], sunfish: [96, 610], minnow: [71, 300], bluegill: [44, 540], carp: [18, 900], perch: [12, 860], betta: [9, 720], koi: [4, 2400], angel: [3, 1500], sword: [1, 3600] }, dexSeen: 12, catches: [{ id: 'sword', v: 3600 }, { id: 'koi', v: 2400 }], rope: 'classic', ropes: ['classic', 'candy', 'kelp'], feats: { first: 1, match: 1, eight: 1, gold: 1, close: 1, combo: 1, s25: 1, daily: 1, big: 1 }, seen: 9, top: [{ s: 41870, d: '2026-12-24' }], life: { fish: 1204, gold: 31, close: 22, loop: 14 } });
  const shot = async (dev, vp, dpr) => { // staged ponds, genuine renderer and UI
    const c = await b.newContext({ viewport: vp, deviceScaleFactor: dpr, hasTouch: true, isMobile: true }); await c.addInitScript(s => { localStorage.setItem('cinch.v1', s); window.__hq = 1; sessionStorage.intro = 1; }, save);
    const dir = `${root}/store/screenshots/${dev}`; fs.mkdirSync(dir, { recursive: true });
    const scene = async (n, f, wait) => { const p = await c.newPage(); await p.goto(url); await p.waitForTimeout(1300); await p.evaluate(f); await p.waitForTimeout(wait || 300); await p.screenshot({ path: `${dir}/${n}.png` }); await p.close(); await frame(`${dir}/${n}.png`, CAPTION[n]); };
    const hold = (pond, fishN, kind, deep, rope) => `(async () => { __cinch.S.pond='${pond}'; ${rope ? `__cinch.S.ropes.push('${rope}'); __cinch.S.rope='${rope}';` : ''} ${deep ? `document.getElementById('b-deep').click(); document.getElementById('e-go').click();` : `document.getElementById('b-play').click();`} while (!__cinch.run || __cinch.sim.t < 1.7) await new Promise(r => setTimeout(r, 60)); const s=__cinch.sim; s.score=12480; s.combo=3; s.comboT=6; s.left=${deep ? 21 : 41}; ${deep ? 's.t=192; s.wave=7; s.score=148260;' : ''} s.pikeN=2; s.spawnPike(); s.events.length = 0; const L=[]; for(let i=0;i<70;i++){const a=i/70*6.283;L.push({x:200+Math.cos(a)*(112+Math.sin(a*2)*7),y:350+Math.sin(a)*(106+Math.cos(a*3)*6)});} s.fish.slice(0,${fishN}).forEach((f,i)=>{const a=i*2.4,d=78*Math.sqrt((i+.4)/${fishN});f.x=200+Math.cos(a)*d;f.y=350+Math.sin(a)*d;f.a=a+1.7;${kind >= 0 ? `f.home=0;f.sid=0;f.gold=false;` : ''}}); ${kind >= 0 ? `s.fish.length=${fishN};` : ''} s.lock(L); const k=s.pikes[0]; k.kind=Object.assign({},k.kind,{cap:9}); k.st='charge'; k.x=94; k.y=${pond === 'sunset' ? 246 : 251}; k.a=.75; k.v=2; })()`;
    const show = (go, tail) => `(async () => { const z = n => new Promise(r => setTimeout(r, n)); document.getElementById('${go}').click(); await z(300); if (document.activeElement) document.activeElement.blur(); ${tail || ''} })()`;
    await Promise.all([scene('1-hold-your-nerve', hold('lagoon', 9), 900), scene('2-home', '0', 700), scene('3-frozen', hold('frozen', 12, undefined, false, 'diamond'), 900), scene('4-ropes', show('b-shop', "document.querySelector('#modal > *').scrollTop = 830; await z(400);"), 300)]);
    await Promise.all([scene('5-endless', hold('deep', 10, undefined, true, 'celestial'), 900), scene('6-forest', hold('forest', 9, undefined, false, 'gold'), 900), scene('7-album', show('b-album')), scene('8-pass', show('b-pass'), 700)]);
    await c.close();
  };
  await art(); await shot('iphone-6.9', { width: 430, height: 932 }, 3); await shot('android-phone', { width: 412, height: 732 }, 2.625);
  await b.close(); srv.close(); console.log('Store art rendered');
})();
