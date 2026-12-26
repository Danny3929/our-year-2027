// Bottom tab bar (phone) and side nav (desktop >= 900 px). Same 5 places.
import { h } from './h.js';
import { icon } from './icons.js';
import { store } from '../data/store.js';
import { homeLists } from '../logic/checkins.js';
import { today } from '../logic/clock.js';

const TABS = [
  ['home', 'Home', '/home'], ['goals', 'Goals', '/goals'], ['family', 'Family', '/family'],
  ['habits', 'Habits', '/habits'], ['review', 'Review', '/review'],
];

function badgeCount() {
  return homeLists(store.state.goals, today(), store.state.prefs.reminders?.day || 1).badge;
}

function tab(id, label, path, active, badge, pre = 'tab') {
  return h('a', {
    class: 'tab', href: `#${path}`, 'aria-current': active === id ? 'page' : null, 'data-testid': `${pre}-${id}`,
    'aria-label': badge ? `${label}, ${badge} check-in${badge === 1 ? '' : 's'} need you` : label,
  }, icon(id, { size: 24 }), h('span', null, label), badge ? h('span', { class: 'tab-badge', 'aria-hidden': 'true' }, String(badge)) : null);
}

export function tabbar(active) {
  const b = badgeCount();
  return h('nav', { class: 'tabbar', 'aria-label': 'Main' }, TABS.map(([id, l, p]) => tab(id, l, p, active, id === 'home' ? b : 0)));
}

export function sidenav(active) {
  const b = badgeCount();
  return h('nav', { class: 'sidenav', 'aria-label': 'Main (side)' },
    h('div', { class: 'brand' }, h('span', { class: 'avatar', style: { width: '32px', height: '32px', background: 'var(--accent)', color: 'var(--accent-ink)', fontSize: '14px' }, 'aria-hidden': 'true' }, '27'), 'Our Year'),
    TABS.map(([id, l, p]) => tab(id, l, p, active, id === 'home' ? b : 0, 'side')),
    h('div', { class: 'spacer' }),
    tab('settings', 'Settings', '/settings', active, 0, 'side'));
}
