// Hash router with guards. Screens are functions (params, query) -> Element.
import { store } from './data/store.js';
import { h } from './ui/h.js';
import { parseHash, syncSheet } from './ui/sheet.js';
import { tabbar, sidenav } from './ui/nav.js';
import { app } from './app.js';
import { today } from './logic/clock.js';

const routes = [];
let currentKey = null;
let currentRoute = null;
let lastDay = null;
let scheduled = false;
let lastWasSkeleton = false;

export function route(pattern, screen, opts = {}) {
  const keys = [];
  const re = new RegExp(`^${pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; })}$`);
  routes.push({ pattern, re, keys, screen, ...opts });
}

function match(path) {
  for (const r of routes) {
    const m = path.match(r.re);
    if (m) return { r, params: Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])])) };
  }
  return null;
}

/** Where must this user be? Returns a path to redirect to, or null. */
function guard(r) {
  const st = store.state;
  if (!st.user) return r.public ? null : '/welcome';
  if (!st.prefsLoaded) return null; // wait (skeleton)
  if (!st.prefs.familyId) return r.pattern === '/family-setup' || r.pattern === '/settings' ? null : '/family-setup';
  if (!st.prefs.profileDone && st.family) return r.pattern === '/profile-setup' || r.pattern === '/settings' ? null : '/profile-setup';
  if (r.public || r.pattern === '/family-setup' || (r.pattern === '/profile-setup' && st.prefs.profileDone)) return '/home';
  return null;
}

export function render(force = false) {
  const { path, query } = parseHash();
  let m = match(path);
  if (!m) { app.replace('/home'); return; }
  const to = guard(m.r);
  if (to && to !== path) { app.replace(to); return; }
  const key = path;
  const isNew = key !== currentKey;
  if (!isNew && !force && m.r.static && !lastWasSkeleton) { syncSheet(); return; }
  const y = isNew ? 0 : window.scrollY;
  const root = document.getElementById('app');
  const waiting = store.state.user && !store.state.prefsLoaded;
  let page;
  try {
    page = waiting ? skeletonPage() : m.r.screen(m.params, query);
  } catch (e) {
    console.error(e);
    page = h('main', { class: 'page' }, h('p', null, 'Something went wrong. Try again.'));
  }
  lastWasSkeleton = !!waiting;
  if (isNew) page.classList.add('enter');
  const nav = m.r.tabs === false || waiting ? [] : [sidenav(m.r.tab), tabbar(m.r.tab)];
  document.body.classList.toggle('with-nav', nav.length > 0);
  root.replaceChildren(page, ...nav);
  if (store.state.offlinePill) page.prepend(offlinePill());
  if (isNew) { app._navCount++; currentKey = key; currentRoute = m.r; window.scrollTo(0, 0); document.title = `${m.r.title || 'Our Year'} · Our Year 2027`; }
  else window.scrollTo(0, y);
  syncSheet();
}

function offlinePill() {
  return h('div', { class: 'offline-pill', role: 'status', 'data-testid': 'offline' }, 'Offline. Changes will sync.');
}

function skeletonPage() {
  const el = h('main', { class: 'page', 'aria-busy': 'true' },
    h('div', { class: 'card' }, h('div', { class: 'skel' }), h('div', { class: 'skel' }), h('div', { class: 'skel' })));
  setTimeout(() => {
    if (!el.isConnected) return;
    el.append(h('div', { class: 'empty' }, h('p', { class: 'empty-text' }, 'Taking longer than usual. Check your internet.'),
      h('button', { class: 'btn btn-outline btn-small', type: 'button', onclick: () => location.reload() }, 'Retry')));
  }, 8000);
  return el;
}

/** Re-render on data change (once per frame); static screens (forms) keep their state. */
function schedule() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => { scheduled = false; render(); });
}

export function startRouter() {
  window.addEventListener('hashchange', () => render());
  store.subscribe(schedule);
  lastDay = today();
  const checkDay = () => { const t = today(); if (t !== lastDay) { lastDay = t; render(true); } };
  setInterval(() => { if (document.visibilityState === 'visible') checkDay(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkDay(); });
  render();
}

export function rerender() { render(true); }
export function currentRoutePattern() { return currentRoute?.pattern; }
