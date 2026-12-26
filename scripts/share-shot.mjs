// Renders the Year in Review "Share summary" picture in each theme and saves it as a PNG.
// Usage: node scripts/share-shot.mjs [outDir]   (dev server on 127.0.0.1:5173)
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const out = process.argv[2] || 'C:/Users/hp/.openclaw/moss-files/our-year-shots';
fs.mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: 'new' });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844 });
let failed = 0;
for (const theme of ['journal', 'luxe', 'bright']) {
  await page.goto(`http://127.0.0.1:5173/?demo=1&reset=1&theme=${theme}#/review`, { waitUntil: 'load' });
  await page.waitForSelector('[data-testid="share-summary"]', { timeout: 15000 });
  // press the real button; on desktop Chrome it downloads, so catch the link it clicks
  await page.evaluate(() => { HTMLAnchorElement.prototype.click = function () { window.__shareHref = this.href; window.__shareName = this.download; }; navigator.canShare = () => false; });
  await page.click('[data-testid="share-summary"]');
  await page.waitForFunction(() => window.__shareHref, { timeout: 10000 });
  const data = await page.evaluate(async () => {
    const b = await (await fetch(window.__shareHref)).blob();
    return await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); });
  });
  const toastText = await page.$eval('.toast', (el) => el.textContent).catch(() => '');
  if (!toastText.includes('saved')) { failed++; console.log('no toast', theme); }  const file = path.join(out, `share-${theme}.png`);
  fs.writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
  const size = fs.statSync(file).size;
  if (size < 20000) { failed++; console.log('TOO SMALL', file, size); } else console.log('ok', file, size);
}
await browser.close();
process.exit(failed ? 1 : 0);
