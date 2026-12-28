// Smoke test of the shipped bundle in www/ (no test hooks): boot, draw a loop by touch, pause, resume, end.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), root = path.resolve(__dirname, '../www');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const srv = require('http').createServer((q, r) => fs.readFile(path.join(root, q.url === '/' ? 'index.html' : path.normalize(q.url)), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': mime[path.extname(q.url)] || 'text/html' }); r.end(d); }));
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), errs = [];
  await c.addInitScript(() => { if (!localStorage.getItem('cinch.v1')) localStorage.setItem('cinch.v1', JSON.stringify({ v: 1, taught: true })); });
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('requestfailed', r => errs.push(r.url())); p.on('response', r => { if (r.status() > 399 && !r.url().endsWith('favicon.ico')) errs.push(r.status() + r.url()); });
  await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.waitForTimeout(500); if (!(await p.$('#intro'))) errs.push('no opening'); await p.tap('#intro'); await p.waitForTimeout(2800); if (await p.evaluate(() => !!window.__cinch)) errs.push('test hook shipped');
  await p.tap('#b-play'); const t = await c.newCDPSession(p); let score = 0;
  for (let n = 0; n < 8 && !score; n++) { const cx = 130 + (n % 2) * 130, cy = 300 + (n % 4) * 110; for (let i = 0; i <= 26; i++) await t.send('Input.dispatchTouchEvent', { type: i ? 'touchMove' : 'touchStart', touchPoints: [{ x: cx + Math.cos(i * .25) * 110, y: cy + Math.sin(i * .25) * 110 }] }); await p.waitForTimeout(700); await t.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(900); score = +(await p.textContent('#score')).replace(/\D/g, ''); }
  if (!score) errs.push('no score from eight loops');
  await p.tap('#b-pause'); await p.tap('#p-go'); await p.waitForTimeout(1900); await p.tap('#b-pause'); await p.tap('#p-end'); await p.waitForTimeout(900); if (!(await p.isVisible('#b-again'))) errs.push('no results screen');
  await p.tap('#b-menu').catch(() => 0); await p.evaluate(() => document.querySelector('#b-pass').click()); await p.waitForTimeout(300); await p.evaluate(() => document.querySelector('#p-buy').click()); await p.waitForTimeout(300); if (await p.$('#p-pay') || !(await p.textContent('#m-b')).includes('iPhone and Android app')) errs.push('something is for sale in a browser');
  await b.close(); srv.close(); console.log(errs.length ? 'www FAILED ' + errs.join(' | ') : `www ok, scored ${score}`); process.exit(errs.length ? 1 : 0);
})();
