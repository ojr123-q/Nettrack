const { chromium, devices } = require('playwright'); const path = require('path'), out = process.argv[2];
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined }), p = await c.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForTimeout(1500); await p.screenshot({ path: out + '/1.png' });
  await p.tap('#b-play'); await p.waitForTimeout(1500); await p.screenshot({ path: out + '/2.png' });
  console.log(errs, await p.evaluate(() => [innerWidth, innerHeight, __cinch.mode, __cinch.view()])); await b.close();
})();
