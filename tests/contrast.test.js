// WCAG contrast check of every theme in src/styles/themes.css.
// Text pairs need 4.5:1; UI parts (rings, avatars, bars, person colours) need 3:1; avatar text needs 4.5:1.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/styles/themes.css', import.meta.url), 'utf8');

function themes() {
  const out = {};
  const re = /\[data-theme="(\w+)"\]\s*\{([^}]*)\}/g;
  let m;
  while ((m = re.exec(css))) {
    const vars = {};
    for (const d of m[2].matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})\s*;/g)) vars[d[1]] = d[2];
    out[m[1]] = vars;
  }
  return out;
}

const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
export const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

const T = themes();
const TEXT = ['ink', 'ink-2', 'accent', 'success', 'warning', 'danger'];
const BGS = ['bg', 'surface', 'surface-2'];
const PERSONS = ['p0', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7'];

describe('themes parse', () => {
  it('has all three themes', () => expect(Object.keys(T).sort()).toEqual(['bright', 'journal', 'luxe']));
});

for (const [name, v] of Object.entries(T)) {
  describe(`contrast: ${name}`, () => {
    for (const f of TEXT) for (const b of BGS) {
      it(`${f} on ${b} >= 4.5`, () => expect(ratio(v[f], v[b])).toBeGreaterThanOrEqual(4.5));
    }
    it('accent-ink on accent >= 4.5', () => expect(ratio(v['accent-ink'], v.accent)).toBeGreaterThanOrEqual(4.5));
    it('focus ring vs bg >= 3', () => expect(ratio(v.focus, v.bg)).toBeGreaterThanOrEqual(3));
    for (const p of PERSONS) {
      it(`${p} vs surface >= 3 (UI part)`, () => expect(ratio(v[p], v.surface)).toBeGreaterThanOrEqual(3));
      it(`${p} vs bg >= 3 (UI part)`, () => expect(ratio(v[p], v.bg)).toBeGreaterThanOrEqual(3));
      it(`avatar text on ${p} >= 4.5`, () => expect(ratio(v['avatar-ink'], v[p])).toBeGreaterThanOrEqual(4.5));
    }
  });
}
