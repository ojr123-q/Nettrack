/* eslint-disable @typescript-eslint/no-require-imports -- plain Node script */
// Makes every logo/icon image from src/app/icon.svg (run: node scripts/make-brand-images.js).
// Needs Playwright (pre-installed on Claude's machine; on yours: npx playwright install chromium).
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const svg = fs.readFileSync(path.join(root, "src/app/icon.svg"), "utf8");
const sized = (n) => svg.replace('width="64" height="64"', `width="${n}" height="${n}"`);
const FONT = "font-family:-apple-system,'Segoe UI',Inter,system-ui,sans-serif";
const word = (px, dark = true) =>
  `<span style="${FONT};font-weight:800;font-size:${px}px;letter-spacing:-${px / 30}px;color:${dark ? "#1f1147" : "#fff"}">Net<span style="color:${dark ? "#6d28d9" : "#ddd6fe"}">track</span></span>`;

const jobs = [
  // [file, width, height, html, transparent?]
  ["src/app/apple-icon.png", 180, 180, `<div style="background:#6d28d9">${sized(180).replace('rx="14"', 'rx="0"')}</div>`],
  ["public/icon-192.png", 192, 192, sized(192), true],
  ["public/icon-512.png", 512, 512, sized(512), true],
  ["public/icon-maskable-512.png", 512, 512, `<div style="width:512px;height:512px;background:#6d28d9;display:flex;align-items:center;justify-content:center">${sized(400).replace('rx="14"', 'rx="0"')}</div>`],
  ["docs/brand/nettrack-icon-1024.png", 1024, 1024, sized(1024), true],
  ["docs/brand/nettrack-instagram-profile.png", 1080, 1080, `<div style="width:1080px;height:1080px;background:linear-gradient(135deg,#8b5cf6,#6d28d9);display:flex;align-items:center;justify-content:center">${sized(700).replace(/<rect[^>]*\/>/, "")}</div>`],
  ["docs/brand/nettrack-logo.png", 1200, 300, `<div style="display:flex;align-items:center;gap:36px;padding:0 60px;height:300px">${sized(180)}${word(150)}</div>`, true],
  ["docs/brand/nettrack-logo-white.png", 1200, 300, `<div style="display:flex;align-items:center;gap:36px;padding:0 60px;height:300px;background:#6d28d9">${sized(180)}${word(150, false)}</div>`],
  ["src/app/opengraph-image.png", 1200, 630, `
    <div style="width:1200px;height:630px;background:linear-gradient(135deg,#f5f3ff,#ede9fe);display:flex;flex-direction:column;justify-content:center;padding:0 90px;box-sizing:border-box;${FONT}">
      <div style="display:flex;align-items:center;gap:22px">${sized(96)}${word(80)}</div>
      <div style="margin-top:44px;font-size:62px;font-weight:800;line-height:1.1;color:#1f1147;letter-spacing:-1.5px">Couples book whoever<br>replies first. <span style="color:#6d28d9">Make it you.</span></div>
      <div style="margin-top:30px;font-size:30px;color:#4b5563">Instant replies and follow-ups for UK wedding suppliers</div>
    </div>`],
];

(async () => {
  const browser = await chromium.launch();
  for (const [file, w, h, html, transparent] of jobs) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await page.setContent(`<html><body style="margin:0;background:${transparent ? "transparent" : "#fff"}">${html}</body></html>`);
    await page.screenshot({ path: path.join(root, file), omitBackground: !!transparent });
    await page.close();
    console.log("made", file);
  }
  await browser.close();
})();
