// Build dist/ and publish it to the gh-pages branch, then make sure GitHub Pages serves that branch.
import { execSync } from 'node:child_process';
import { writeFileSync, readFileSync, readdirSync, statSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const REPO = 'Danny3929/our-year-2027';
const run = (cmd, opts = {}) => { console.log('>', cmd); return execSync(cmd, { stdio: 'inherit', ...opts }); };

run('npx vite build');
// the emulator test hook must never ship
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const leak = walk('dist').filter((f) => /\.(js|html)$/.test(f) && readFileSync(f, 'utf8').includes('__oyTest'));
if (leak.length) { console.error('__oyTest found in', leak); process.exit(1); }
writeFileSync('dist/.nojekyll', '');

rmSync('dist/.git', { recursive: true, force: true });
const g = (c) => run(`git ${c}`, { cwd: 'dist' });
g('init -q -b gh-pages');
g('add -A');
g('-c user.name=Danny3929 -c user.email=Danny3929@users.noreply.github.com commit -q -m "deploy: website build"');
g(`push -f https://github.com/${REPO}.git gh-pages`);
rmSync('dist/.git', { recursive: true, force: true });

try { run(`gh api repos/${REPO}/pages -X POST -f "source[branch]=gh-pages" -f "source[path]=/"`, { stdio: 'pipe' }); console.log('Pages enabled'); }
catch { run(`gh api repos/${REPO}/pages -X PUT -f "source[branch]=gh-pages" -f "source[path]=/"`); console.log('Pages source updated'); }
console.log(`Site: https://danny3929.github.io/our-year-2027/`);
