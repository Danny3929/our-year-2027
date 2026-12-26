// E2E: two people in headless Chrome against the Auth + Firestore emulators (npm run test:e2e).
// Checks: A's private goal is hidden from B, a shared goal is visible to both (and B's tick reaches A),
// a check-in saves (survives reload), a habit streak counts, sign-out leaves nothing for the next user.
import puppeteer from 'puppeteer-core';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const PORT = 4317;
const BASE = `http://127.0.0.1:${PORT}/`;
const PROJECT = 'demo-our-year';
mkdirSync('tests/e2e/out', { recursive: true });

let passed = 0, failed = 0;
const ok = (cond, name) => { if (cond) { passed++; console.log(`  ok   ${name}`); } else { failed++; console.log(`  FAIL ${name}`); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// wipe the emulators so every run starts clean
await fetch(`http://127.0.0.1:8181/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
await fetch(`http://127.0.0.1:9199/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' });

const preview = spawn(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['vite', 'preview', '--outDir', 'dist-emu', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', shell: true });
for (let i = 0; i < 60; i++) { try { if ((await fetch(BASE)).ok) break; } catch { /* not yet */ } await sleep(250); }

const browser = await puppeteer.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: 'new' });
const errors = [];
const pages = [];

async function newUser(label) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  page.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${label} console: ${m.text()}`); });
  page.setDefaultTimeout(15000);
  pages.push([label, page]);
  if (process.env.E2E_TRACE) {
    await page.evaluateOnNewDocument(() => { const b = history.back.bind(history); history.back = () => { console.log('DBG back ' + new Error().stack.split('\n').slice(1, 5).join(' | ')); b(); }; addEventListener('hashchange', (e) => console.log('DBG hc ' + e.oldURL.split('#')[1] + ' -> ' + e.newURL.split('#')[1])); });
    page.on('console', (m) => { if (m.text().startsWith('DBG')) console.log('   ', label, m.text().slice(0, 400)); });
  }
  return page;
}
const tid = (id) => `[data-testid="${id}"]`;
async function click(page, id) {
  for (let i = 0; ; i++) {
    try { await page.waitForSelector(tid(id), { visible: true }); await sleep(120); await page.click(tid(id)); return; } catch (e) { if (i >= 3) throw e; await sleep(400); }
  }
}
async function type(page, id, text) {
  await click(page, id);
  await page.$eval(tid(id), (e) => { e.value = ''; });
  await page.type(tid(id), text);
}
async function go(page, hash) {
  for (let i = 0; i < 3; i++) {
    await page.evaluate((h) => { location.hash = h; }, hash); await sleep(300);
    if (await page.evaluate((h) => location.hash.slice(1) === h, hash)) return;
    console.log('    (navigation to', hash, 'did not stick, retrying)');
  }
}
const textOf = (page) => page.evaluate(() => document.body.innerText);
async function setToday(page, d) { await page.evaluate((x) => window.__oyTest.setToday(x), d); await sleep(200); }

async function signUp(page, email) {
  await page.goto(`${BASE}#/welcome`, { waitUntil: 'load' });
  await page.waitForFunction('window.__oyReady === true');
  await setToday(page, '2027-03-09');
  await click(page, 'get-started');
  await type(page, 'auth-email', email);
  await type(page, 'auth-pass', 'correct-horse-9');
  await click(page, 'auth-submit');
  await page.waitForSelector(tid('screen-family-setup'));
}

try {
  console.log('E2E family flow');
  // ---- A starts the family ----
  const A = await newUser('A');
  await signUp(A, 'person.a@example.test');
  await click(A, 'start-family');
  await click(A, 'create-family');
  await A.waitForSelector(tid('screen-profile-setup'));
  await click(A, 'start-planning');
  await A.waitForSelector(tid('screen-home'));
  ok(true, 'A signed up, started a family, reached Home');

  // A's private goal
  await go(A, '/goal/new');
  await type(A, 'goal-title', 'Secret surprise for B');
  await click(A, 'save-goal');
  await A.waitForSelector(tid('screen-goal'));
  const goalId = await A.evaluate(() => location.hash.split('/')[2]);
  ok(!!goalId, `A created a private goal (${goalId})`);

  // invite code
  await go(A, '/family');
  await A.waitForSelector(tid('invite-code'));
  const code = (await A.$eval(tid('invite-code'), (e) => e.textContent)).trim();
  ok(/^[A-Z2-9]{6}$/.test(code), `invite code shown (${code})`);

  // ---- B joins ----
  const B = await newUser('B');
  await signUp(B, 'person.b@example.test');
  await click(B, 'join-family');
  await type(B, 'join-code', code.toLowerCase().replace(/(...)/, '$1 '));
  await click(B, 'join-submit');
  await B.waitForSelector(tid('screen-profile-setup'));
  await click(B, 'start-planning');
  await B.waitForSelector(tid('screen-home'));
  ok(true, 'B joined with the code (typed lowercase with a space)');

  // 1. privacy
  await go(B, '/goals');
  await B.waitForSelector(tid('screen-goals'));
  await sleep(800);
  ok(!(await textOf(B)).includes('Secret surprise for B'), "A's private goal is NOT in B's goal list");
  const bGoals = await B.evaluate(() => window.__oyTest.store.state.goals.length);
  ok(bGoals === 0, `B's store holds 0 goals (got ${bGoals})`);
  await go(B, `/goal/${goalId}`);
  await sleep(500);
  ok((await textOf(B)).includes("We couldn't find that"), "B opening A's goal URL gets 'not found'");
  await go(B, '/family');
  await sleep(800);
  ok((await textOf(B)).includes('Person 1') && (await textOf(B)).includes('Person 2'), 'B sees both members in the family');

  // 2. shared goal visible to both, B's tick reaches A
  await go(A, '/shared/new');
  await type(A, 'shared-title', 'Beach day');
  await type(A, 'shared-target', '5000');
  await click(A, 'add-shared-step');
  await type(A, 'step-title-0', 'Pack food');
  await click(A, 'save-shared');
  await A.waitForSelector(tid('screen-shared'));
  const sid = await A.evaluate(() => location.hash.split('/')[2]);
  await go(B, '/family');
  await B.waitForFunction(() => document.body.innerText.includes('Beach day'), { timeout: 10000 });
  ok(true, 'shared goal created by A is visible to B');
  await go(B, `/shared/${sid}`);
  await B.waitForSelector('[role="checkbox"][data-testid^="step-"]');
  await B.click('[role="checkbox"][data-testid^="step-"]');
  await A.waitForFunction(() => document.querySelector('[role="checkbox"][data-testid^="step-"]')?.getAttribute('aria-checked') === 'true', { timeout: 10000 });
  ok((await textOf(A)).includes('by Person 2'), "B's tick shows on A's screen as 'by Person 2'");
  // money from B, seen by A
  await click(B, 'add-money');
  await type(B, 'money-amount', '1500');
  await click(B, 'save-money');
  await A.waitForFunction(() => document.querySelector('[data-testid="money-line"]')?.textContent.includes('1,500'), { timeout: 10000 });
  ok(true, 'money added by B shows for A (KES 1,500)');

  // 3. check-in saves
  await go(A, `/goal/${goalId}`);
  await click(A, 'detail-checkin');
  await click(A, 'status-on_track');
  await click(A, 'mood-4');
  await click(A, 'save-checkin');
  await sleep(800);
  await A.reload({ waitUntil: 'load' });
  await A.waitForFunction('window.__oyReady === true');
  await setToday(A, '2027-03-09');
  await go(A, `/goal/${goalId}`);
  await A.waitForSelector(tid('screen-goal'));
  await sleep(600);
  const histText = await textOf(A);
  ok(histText.includes('On track') && histText.includes('Update check-in'), 'check-in saved and still there after reload');

  // 4. habit streak
  await go(A, '/habits');
  await click(A, 'add-habit');
  await type(A, 'habit-title', 'Walk');
  await click(A, 'save-habit');
  await A.waitForFunction(() => !document.querySelector('.backdrop'));
  await A.waitForSelector('[data-testid^="tick-"]');
  const hid = (await A.$eval('[data-testid^="tick-"]', (e) => e.dataset.testid)).slice(5);
  await A.click(tid(`tick-${hid}`));
  await sleep(600);
  await setToday(A, '2027-03-10');
  await A.waitForSelector(tid(`tick-${hid}`));
  await A.click(tid(`tick-${hid}`));
  await A.waitForFunction((id) => document.querySelector(`[data-testid="streak-${id}"]`)?.textContent === '2 days', { timeout: 8000 }, hid);
  ok(true, 'habit ticked on 9 and 10 March shows a 2-day streak');
  await setToday(A, '2027-03-12');
  await sleep(400);
  const broken = await A.$eval(tid(`streak-${hid}`), (e) => e.textContent);
  ok(broken === '0 days', `a missed day breaks the streak (12 March shows "${broken}")`);

  // 5. B leaves the family (needs the "remove only yourself" rule); A sees one member left
  await go(B, '/settings');
  await click(B, 'leave-family');
  await click(B, 'confirm-ok');
  await B.waitForSelector(tid('screen-family-setup'));
  ok(true, 'B left the family and is back on Family setup');
  await go(A, '/family');
  await A.waitForFunction(() => !document.body.innerText.includes('Person 2'), { timeout: 10000 });
  ok(true, "A's family list no longer shows Person 2");

  // 6. sign out, sign in as B in the same browser: none of A's data
  await go(A, '/settings');
  await click(A, 'sign-out');
  await A.waitForSelector(tid('screen-welcome'));
  await click(A, 'have-account');
  await type(A, 'auth-email', 'person.b@example.test');
  await type(A, 'auth-pass', 'correct-horse-9');
  await click(A, 'auth-submit');
  await A.waitForSelector(tid('screen-family-setup'));
  await sleep(800);
  const leftover = await A.evaluate(() => window.__oyTest.store.state.goals.length);
  ok(!(await textOf(A)).includes('Secret surprise for B') && leftover === 0, `after sign-out, B on A's browser holds none of A's goals (${leftover})`);
  ok(!(await textOf(A)).includes('no longer in'), 'a voluntary leave shows no removed notice');
  await A.screenshot({ path: 'tests/e2e/out/final.png' });
} catch (e) {
  failed++;
  console.log('  FAIL (exception)', e.message);
  for (const [l, p] of pages) { try { console.log('   ', l, await p.evaluate(() => location.hash + ' | ' + document.body.innerText.slice(0, 160).replace(/\n/g, ' / '))); await p.screenshot({ path: `tests/e2e/out/fail-${l}.png` }); } catch { /* */ } }
}

if (errors.length) { console.log('page errors:'); for (const e of errors) console.log('  ', e); }
console.log(`\nE2E: ${passed} passed, ${failed} failed`);
await browser.close();
preview.kill();
if (process.platform === 'win32') spawn('taskkill', ['/F', '/T', '/PID', String(preview.pid)], { stdio: 'ignore' });
process.exit(failed ? 1 : 0);
