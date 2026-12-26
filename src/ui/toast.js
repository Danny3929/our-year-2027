import { h } from './h.js';
import { icon } from './icons.js';

export function toast(text, { danger = false, action = null, ms = null } = {}) {
  const host = document.getElementById('toasts');
  if (!host) return;
  const el = h('div', { class: `toast${danger ? ' danger' : ''}`, role: danger ? 'alert' : 'status' },
    danger ? icon('alert', { size: 20 }) : null,
    h('span', { class: 'grow' }, text),
    action ? h('button', { class: 'btn-text', type: 'button', onclick: () => { action.run(); el.remove(); } }, action.label) : null);
  host.appendChild(el);
  let x0 = null;
  el.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
  el.addEventListener('pointerup', (e) => { if (x0 !== null && Math.abs(e.clientX - x0) > 40) el.remove(); x0 = null; });
  setTimeout(() => el.remove(), ms ?? (danger ? 6000 : 4000));
}
