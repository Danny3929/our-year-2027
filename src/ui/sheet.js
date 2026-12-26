// Bottom sheets (dialogs on desktop). URL-bound: "?sheet=name&k=v" so Android/browser back closes them.
import { h } from './h.js';

const registry = {};
let current = null;      // { key, el, backdrop, ctx, opener }
let pushed = false;      // did we push the history entry for the open sheet?
let confirmOpen = null;  // resolve fn of an open confirm

export function registerSheet(name, builder) { registry[name] = builder; }

export function parseHash() {
  const raw = location.hash.replace(/^#/, '') || '/home';
  const [path, qs] = raw.split('?');
  return { path: path || '/home', query: Object.fromEntries(new URLSearchParams(qs || '')) };
}

/** Open a sheet by name (adds ?sheet= to the URL). */
export function openSheet(name, params = {}) {
  const { path } = parseHash();
  const qs = new URLSearchParams({ sheet: name, ...params }).toString();
  pushed = true;
  location.hash = `${path}?${qs}`;
}

/** Close the open sheet, asking first if it has unsaved changes. Returns false if the user kept it. */
export async function requestCloseSheet() {
  if (!current) return true;
  if (current.ctx.dirty?.()) {
    const ok = await confirmDialog({ title: 'Discard changes?', ok: 'Discard', cancel: 'Keep editing', danger: true });
    if (!ok) return false;
  }
  leaveSheetUrl();
  return true;
}

function leaveSheetUrl() {
  const { path } = parseHash();
  if (pushed) { pushed = false; history.back(); } else location.replace(`#${path}`);
}

export function closeSheetNow() { if (current) leaveSheetUrl(); }

export function isSheetOpen() { return !!current; }
export function isConfirmOpen() { return !!confirmOpen; }
export function cancelConfirm() { confirmOpen?.(false); }

/** Called by the router on every hash change. */
export function syncSheet() {
  const { query } = parseHash();
  const key = query.sheet ? new URLSearchParams(query).toString() : null;
  if (current && current.key === key) return;
  if (current) dismiss();
  if (key && registry[query.sheet]) mount(key, query);
  else if (!key) pushed = false;
}

function mount(key, query) {
  const host = document.getElementById('sheets');
  const ctx = { dirty: null, close: () => leaveSheetUrl(), closeAndDo: (fn) => { leaveSheetUrl(); setTimeout(fn, 60); } };
  const content = registry[query.sheet](query, ctx);
  if (!content) { leaveSheetUrl(); return; }
  const opener = document.activeElement;
  const backdrop = h('div', { class: 'backdrop', onclick: () => requestCloseSheet() });
  const el = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': ctx.label || 'Sheet', 'data-testid': `sheet-${query.sheet}` },
    h('div', { class: 'sheet-handle', 'aria-hidden': 'true' }), content);
  trapFocus(el);
  swipeToClose(el);
  host.append(backdrop, el);
  current = { key, el, backdrop, ctx, opener };
  requestAnimationFrame(() => { backdrop.classList.add('open'); el.classList.add('open'); focusFirst(el); });
  liftAboveKeyboard(el);
}

function dismiss() {
  const { el, backdrop, opener } = current;
  current = null;
  el.classList.remove('open'); backdrop.classList.remove('open');
  setTimeout(() => { el.remove(); backdrop.remove(); }, 260);
  if (opener && document.contains(opener)) opener.focus?.({ preventScroll: true });
}

function focusFirst(el) {
  const f = el.querySelector('[autofocus]') || el.querySelector('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
  f?.focus({ preventScroll: true });
}

function trapFocus(el) {
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); if (el.classList.contains('confirm')) cancelConfirm(); else requestCloseSheet(); return; }
    if (e.key !== 'Tab') return;
    const f = [...el.querySelectorAll('button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')];
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
}

function swipeToClose(el) {
  let y0 = null, dy = 0;
  el.addEventListener('touchstart', (e) => { if (el.scrollTop <= 0) { y0 = e.touches[0].clientY; dy = 0; } }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    if (y0 === null) return;
    dy = e.touches[0].clientY - y0;
    if (dy > 0) { el.style.transition = 'none'; el.style.transform = `translateY(${dy}px)`; }
  }, { passive: true });
  el.addEventListener('touchend', () => {
    el.style.transition = ''; el.style.transform = '';
    if (y0 !== null && dy > 90) { if (el.classList.contains('confirm')) cancelConfirm(); else requestCloseSheet(); }
    y0 = null;
  });
}

function liftAboveKeyboard(el) {
  const vv = window.visualViewport;
  if (!vv) return;
  const fit = () => { el.style.marginBottom = `${Math.max(0, window.innerHeight - vv.height - vv.offsetTop)}px`; };
  vv.addEventListener('resize', fit);
  el.addEventListener('focusin', (e) => setTimeout(() => e.target.scrollIntoView?.({ block: 'nearest' }), 250));
}

/** Confirm dialog (not URL-bound; Android back cancels it). Resolves true/false. */
export function confirmDialog({ title, text = null, ok = 'OK', cancel = 'Cancel', danger = false }) {
  return new Promise((resolve) => {
    const host = document.getElementById('sheets');
    const opener = document.activeElement;
    const done = (v) => {
      confirmOpen = null;
      el.classList.remove('open'); backdrop.classList.remove('open');
      setTimeout(() => { el.remove(); backdrop.remove(); }, 260);
      opener?.focus?.({ preventScroll: true });
      resolve(v);
    };
    const backdrop = h('div', { class: 'backdrop', style: { zIndex: 50 }, onclick: () => done(false) });
    const el = h('div', { class: 'sheet confirm', role: 'alertdialog', 'aria-modal': 'true', 'aria-label': title, style: { zIndex: 51 }, 'data-testid': 'confirm' },
      h('div', { class: 'sheet-handle', 'aria-hidden': 'true' }),
      h('p', { class: 'sheet-title' }, title),
      text ? h('p', { class: 'muted' }, text) : null,
      h('div', { class: 'row', style: { justifyContent: 'flex-end' } },
        h('button', { class: 'btn btn-outline btn-small', type: 'button', onclick: () => done(false), 'data-testid': 'confirm-cancel' }, cancel),
        h('button', { class: `btn ${danger ? 'btn-danger' : 'btn-primary'} btn-small`, type: 'button', onclick: () => done(true), 'data-testid': 'confirm-ok', autofocus: true }, ok)));
    trapFocus(el);
    swipeToClose(el);
    host.append(backdrop, el);
    confirmOpen = done;
    requestAnimationFrame(() => { backdrop.classList.add('open'); el.classList.add('open'); focusFirst(el); });
  });
}
