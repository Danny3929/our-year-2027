// The one place the default look is chosen (PLAN 2 "Default theme switch").
export const DEFAULT_THEME = 'journal';
export const THEMES = [
  { id: 'journal', name: 'Journal', bg: '#F6F1E7', surface: '#FFFDF8', accent: '#1F4D3A', soft: '#DCE8DF', track: '#EDE5D4', ink: '#1E2A24', dark: false },
  { id: 'luxe', name: 'Luxe', bg: '#0B0F1A', surface: '#151B2B', accent: '#D9B46A', soft: '#2A2516', track: '#1D2538', ink: '#F2EFE8', dark: true },
  { id: 'bright', name: 'Bright', bg: '#FFFFFF', surface: '#F5F5F7', accent: '#0062E6', soft: '#EDEDF0', track: '#EAEAEE', ink: '#1D1D1F', dark: false },
];
const listeners = new Set();

export function currentTheme() {
  const t = document.documentElement.getAttribute('data-theme');
  return THEMES.some((x) => x.id === t) ? t : DEFAULT_THEME;
}

export function applyTheme(id, { save = true } = {}) {
  if (!THEMES.some((x) => x.id === id)) id = DEFAULT_THEME;
  document.documentElement.setAttribute('data-theme', id);
  if (save) try { localStorage.setItem('oy:theme', id); } catch { /* private mode */ }
  const t = THEMES.find((x) => x.id === id);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.bg);
  for (const fn of listeners) fn(t);
}
export function onTheme(fn) { listeners.add(fn); }
export function hasSavedTheme() { try { return !!localStorage.getItem('oy:theme'); } catch { return false; } }
