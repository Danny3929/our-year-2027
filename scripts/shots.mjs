// Screenshots of every main screen in every theme + axe-core check (PLAN 5f, 5g).
// Needs the dev server (npm run dev) or set SHOTS_URL. Output: moss-files/our-year-*.png, tests/out/axe-*.json
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const AXE = require.resolve('axe-core/axe.min.js');
const BASE = process.env.SHOTS_URL || 'http://127.0.0.1:5173/';
const OUT = process.env.SHOTS_OUT || 'C:/Users/hp/.openclaw/moss-files';
const ONLY = process.env.SHOTS_ONLY ? process.env.SHOTS_ONLY.split(',') : null;
mkdirSync('tests/out', { recursive: true });

const THEMES = ['journal', 'luxe', 'bright'];
const MAIN = [
  ['welcome', '#/welcome', { welcome: true }],
  ['home', '#/home'],
  ['goals', '#/goals'],
  ['goal', '#/goal/g-10k'],
  ['checkin', '#/goal/g-10k?sheet=checkin&goal=g-10k', { js: async (p) => { await p.click('[data-testid="status-on_track"]'); await p.click('[data-testid="mood-4"]'); } }],
  ['family', '#/family'],
  ['shared', '#/shared/s-trip'],
  ['habits', '#/habits'],
  ['review', '#/review'],
  ['settings', '#/settings'],
];

const browser = await puppeteer.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: 'new', args: ['--hide-scrollbars'] });
const results = [];

async function open(page, { theme, hash, welcome = false, empty = false, date = null, w = 390, h = 844, as = 'p1' }) {
  await page.setViewport({ width: w, height: h, deviceScaleFactor: w < 600 ? 3 : 2, isMobile: w < 600, hasTouch: w < 600 });
  await page.goto(`${BASE}?demo=1&reset=1&as=${as}&theme=${theme}${hash}`, { waitUntil: 'networkidle0' });
  await page.waitForFunction('window.__oyReady === true');
  if (empty) await page.evaluate(() => window.__oyDemo.empty());
  if (date) await page.evaluate((d) => window.__oyDemo.setDate(d), date);
  if (welcome) {
    await page.evaluate(() => { localStorage.removeItem('oy:v1:me'); localStorage.removeItem('oy:mode'); });
    await page.goto(`${BASE}#/welcome`, { waitUntil: 'networkidle0' });
    await page.evaluate(() => location.reload());
    await page.waitForFunction('window.__oyReady === true');
  }
  await page.evaluate(() => document.fonts.ready);
  await new Promise((r) => setTimeout(r, 450));
}

async function axe(page, name) {
  await page.addScriptTag({ path: AXE });
  const r = await page.evaluate(async () => {
    const res = await window.axe.run(document, { resultTypes: ['violations'] });
    return res.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, sample: v.nodes[0]?.target?.join(' ') }));
  });
  writeFileSync(`tests/out/axe-${name}.json`, JSON.stringify(r, null, 2));
  return r;
}

const page = await browser.newPage();
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
const want = (n) => !ONLY || ONLY.some((o) => n.includes(o));

for (const theme of THEMES) {
  for (const [name, hash, o = {}] of MAIN) {
    const file = `our-year-${name}-${theme}`;
    if (!want(file)) continue;
    await open(page, { theme, hash, welcome: o.welcome });
    if (o.js) { await o.js(page); await new Promise((r) => setTimeout(r, 300)); }
    const v = await axe(page, `${name}-${theme}`);
    const bad = v.filter((x) => x.impact === 'serious' || x.impact === 'critical');
    results.push({ file, serious: bad.length, all: v.length, bad });
    await page.screenshot({ path: `${OUT}/${file}.png` });
    if (name === 'review') {
      await page.setViewport({ width: 390, height: 1800, deviceScaleFactor: 2, isMobile: true });
      await new Promise((r) => setTimeout(r, 300));
      await page.screenshot({ path: `${OUT}/our-year-review-long-${theme}.png` });
    }
  }
  // desktop
  for (const [name, hash] of [['home', '#/home'], ['review', '#/review']]) {
    if (name === 'review' && theme !== 'journal') continue;
    const file = `our-year-${name}-desktop-${theme}`;
    if (!want(file)) continue;
    await open(page, { theme, hash, w: 1280, h: 900 });
    const v = await axe(page, `${name}-desktop-${theme}`);
    results.push({ file, serious: v.filter((x) => x.impact === 'serious' || x.impact === 'critical').length, all: v.length });
    await page.screenshot({ path: `${OUT}/${file}.png` });
  }
  // getting ready (before 2027)
  const rf = `our-year-ready-home-${theme}`;
  if (want(rf)) { await open(page, { theme, hash: '#/home', date: '2026-12-29' }); await page.screenshot({ path: `${OUT}/${rf}.png` }); results.push({ file: rf }); }
}
// empty states + ready review (journal)
for (const s of ['home', 'goals', 'habits', 'review']) {
  const file = `our-year-empty-${s}-journal`;
  if (!want(file)) continue;
  await open(page, { theme: 'journal', hash: `#/${s}`, empty: true });
  const v = await axe(page, `empty-${s}`);
  results.push({ file, serious: v.filter((x) => x.impact === 'serious' || x.impact === 'critical').length, all: v.length });
  await page.screenshot({ path: `${OUT}/${file}.png` });
}
if (want('our-year-ready-review-journal')) { await open(page, { theme: 'journal', hash: '#/review', date: '2026-12-29' }); await page.screenshot({ path: `${OUT}/our-year-ready-review-journal.png` }); }
if (want('our-year-home-320')) { await open(page, { theme: 'journal', hash: '#/home', w: 320, h: 700 }); const sw = await page.evaluate(() => document.documentElement.scrollWidth); console.log('320px scrollWidth', sw); await page.screenshot({ path: `${OUT}/our-year-home-320-journal.png` }); }
if (want('our-year-home-320-empty')) { await open(page, { theme: 'journal', hash: '#/home', w: 320, h: 700, empty: true, date: '2026-12-29' }); const sw = await page.evaluate(() => document.documentElement.scrollWidth); console.log('320px empty scrollWidth', sw); if (sw > 320) results.push({ file: 'home-320-empty overflow', serious: 1 }); await page.screenshot({ path: `${OUT}/our-year-home-320-empty-journal.png` }); }

await browser.close();
writeFileSync('tests/out/shots-summary.json', JSON.stringify(results, null, 2));
const serious = results.reduce((a, r) => a + (r.serious || 0), 0);
console.log(`shots: ${results.length} checked, axe serious/critical violations: ${serious}`);
for (const r of results) if (r.serious) console.log(' ', r.file, JSON.stringify(r.bad || r.serious));
process.exit(serious ? 1 : 0);
