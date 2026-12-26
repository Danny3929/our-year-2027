// Reusable pieces: progress ring, avatar, Year Ribbon, money bar, empty state, buttons.
import { h, s } from './h.js';
import { icon } from './icons.js';
import { MONTH_SHORT, fmtMonth, monthKey, daysUntilYear } from '../logic/dates.js';

/** SVG progress ring with the % as text (never colour alone). */
const lastPct = new Map(); // ring key -> last shown %, so the ring animates on change only
export function ring(pct, { size = 40, stroke = null, color = 'var(--accent)', label = true, dim = false, key = null } = {}) {
  const sw = stroke ?? Math.max(3, Math.round(size * 0.1));
  const r = (size - sw) / 2;
  const c = 2 * Math.PI * r;
  const offOf = (p) => c * (1 - Math.max(0, Math.min(100, p)) / 100);
  const prev = key !== null && lastPct.has(key) ? lastPct.get(key) : pct;
  if (key !== null) lastPct.set(key, pct);
  const off = offOf(prev);
  if (prev !== pct) requestAnimationFrame(() => requestAnimationFrame(() => svg.querySelector('.ring-fill')?.setAttribute('stroke-dashoffset', offOf(pct))));
  const svg = s('svg', { width: size, height: size, viewBox: `0 0 ${size} ${size}`, class: 'ring', 'aria-hidden': 'true' },
    s('circle', { cx: size / 2, cy: size / 2, r, fill: 'none', stroke: 'var(--ring-track)', 'stroke-width': sw }),
    s('circle', {
      cx: size / 2, cy: size / 2, r, fill: 'none', stroke: dim ? 'var(--ink-2)' : color, 'stroke-width': sw,
      'stroke-linecap': 'round', 'stroke-dasharray': c, 'stroke-dashoffset': off,
      transform: `rotate(-90 ${size / 2} ${size / 2})`, class: 'ring-fill',
    }));
  return h('span', { class: 'ring-wrap', style: { width: `${size}px`, height: `${size}px` }, role: 'img', 'aria-label': `${pct}% done` },
    svg, label ? h('span', { class: `ring-label ${size >= 120 ? 'big' : ''}` }, size >= 120 ? `${pct}%` : `${pct}`) : null);
}

export function avatar(member, { size = 36, title = true } = {}) {
  const idx = member?.colorIdx ?? 0;
  return h('span', {
    class: 'avatar', style: { width: `${size}px`, height: `${size}px`, background: `var(--p${idx})`, fontSize: `${Math.round(size * 0.42)}px` },
    role: 'img', 'aria-label': title ? member?.name || 'Member' : null, 'aria-hidden': title ? null : 'true',
  }, member?.initial || '?');
}

/** The Year Ribbon: 12 segments with milestone dots; current month labelled. */
export function ribbon({ months, today, personColorIdx = 0, onMonth = null }) {
  const cur = monthKey(today);
  const before = daysUntilYear(today) > 0;
  const curIdx = months.findIndex((m) => m.month === cur);
  const segs = months.map((m, i) => {
    const state = before ? 'future' : m.month < cur ? 'past' : m.month === cur ? 'current' : 'future';
    const done = m.dots.filter((d) => d.done).length;
    const label = `${fmtMonth(m.month)}${state === 'current' ? ', current month' : ''}, ${m.dots.length ? `${done} of ${m.dots.length} milestones done` : 'no milestones'}`;
    const dots = m.dots.slice(0, 4).map((d) => h('span', { class: `rdot ${d.done ? 'done' : ''}` }));
    if (m.dots.length > 4) dots.push(h('span', { class: 'rmore', 'aria-hidden': 'true' }, '+'));
    return h('div', { role: 'listitem' }, h('button', {
      class: `rseg ${state}`, type: 'button',
      'data-testid': `ribbon-${m.month}`, onclick: onMonth ? () => onMonth(m.month) : null,
      style: state === 'current' ? { '--seg-current': `var(--ribbon-current, var(--p${personColorIdx}))` } : null,
    }, h('span', { class: 'rbar' }, h('span', { class: 'rdots' }, dots)), h('span', { class: 'rletter', 'aria-hidden': 'true' }, MONTH_SHORT[i][0]), h('span', { class: 'sr-only' }, label)));
  });
  const caption = before
    ? `2027 starts in ${daysUntilYear(today)} day${daysUntilYear(today) === 1 ? '' : 's'}`
    : curIdx >= 0 ? fmtMonth(cur, false) : '';
  return h('section', { class: 'ribbon-wrap', 'aria-label': 'Your year' },
    h('div', { class: 'ribbon-caption', style: !before && curIdx >= 0 ? { '--cap-col': curIdx } : null }, caption),
    h('div', { class: 'ribbon', role: 'list' }, segs));
}

export function moneyBar(pct, { color = 'var(--accent)', label = null } = {}) {
  return h('div', { class: 'bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': pct, 'aria-label': label || `${pct}%` },
    h('span', { class: 'bar-fill', style: { width: `${Math.min(100, pct)}%`, background: color } }));
}

export function emptyState({ title, text = null, action = null, iconName = null, testid = null }) {
  return h('div', { class: 'empty', 'data-testid': testid },
    iconName ? h('span', { class: 'empty-icon' }, icon(iconName, { size: 28 })) : null,
    h('p', { class: 'empty-title' }, title),
    text ? h('p', { class: 'empty-text' }, text) : null,
    action);
}

export function button(label, { onclick, kind = 'primary', small = false, iconName = null, testid = null, type = 'button', disabled = false, full = false, ariaLabel = null } = {}) {
  return h('button', {
    type, class: `btn btn-${kind}${small ? ' btn-small' : ''}${full ? ' btn-full' : ''}`, onclick,
    'data-testid': testid, 'aria-disabled': disabled ? 'true' : null, disabled: disabled || null, 'aria-label': ariaLabel,
  }, iconName ? icon(iconName, { size: 20 }) : null, label ? h('span', null, label) : null);
}

export function iconButton(name, label, onclick, { testid = null, cls = '' } = {}) {
  return h('button', { type: 'button', class: `icon-btn ${cls}`, 'aria-label': label, onclick, 'data-testid': testid }, icon(name));
}

export function sectionHead(title, extra = null) {
  return h('div', { class: 'sec-head' }, h('h2', { class: 'sec-title' }, title), extra);
}
