// Finds elements wider than the viewport at 320 px on each main screen.
// OV_EMPTY=1 starts from an empty account, OV_DATE=YYYY-MM-DD sets the app date.
// Usage: node scripts/overflow.mjs   (dev server on 127.0.0.1:5173). Exits 1 if any screen scrolls sideways.
import puppeteer from 'puppeteer-core';

const browser = await puppeteer.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: 'new' });
const page = await browser.newPage();
await page.setViewport({ width: 320, height: 700, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
let bad = 0;
for (const theme of ['journal', 'luxe', 'bright']) {
  for (const hash of ['#/home', '#/goals', '#/family', '#/habits', '#/review', '#/settings']) {
    await page.goto(`http://127.0.0.1:5173/?demo=1&reset=1&theme=${theme}${hash}`, { waitUntil: 'load' });
    await page.waitForSelector('[data-testid^="screen-"]', { timeout: 15000 });
    if (process.env.OV_EMPTY) await page.evaluate(() => window.__oyDemo.empty());
    if (process.env.OV_DATE) await page.evaluate((d) => window.__oyDemo.setDate(d), process.env.OV_DATE);
    await new Promise((r) => setTimeout(r, 400));
    const res = await page.evaluate(() => {
      const W = document.documentElement.clientWidth;
      const wide = [...document.querySelectorAll('body *')].filter((el) => { const r = el.getBoundingClientRect(); return r.width && r.right > W + 0.5; })
        .slice(0, 5).map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')} right=${Math.round(el.getBoundingClientRect().right)} "${(el.textContent || '').trim().slice(0, 30)}"`);
      return { sw: document.documentElement.scrollWidth, W, wide };
    });
    if (res.sw > res.W) { bad++; console.log(theme, hash, 'scrollWidth', res.sw, '\n  ' + res.wide.join('\n  ')); }
  }
}
console.log(bad ? `${bad} screens overflow at 320px` : 'no overflow at 320px');
await browser.close();
process.exit(bad ? 1 : 0);
