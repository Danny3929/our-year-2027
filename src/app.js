// Small shared helpers for screens: the active adapter, navigation, who am I, what day is it.
import { store } from './data/store.js';
import { today } from './logic/clock.js';
import { toast } from './ui/toast.js';
import { friendly } from './data/errors.js';

export const app = {
  api: null,
  go(path) { location.hash = path; },
  replace(path) { location.replace(`#${path}`); },
  back(fallback = '/home') { if (history.length > 1 && app._navCount > 1) history.back(); else app.replace(fallback); },
  _navCount: 0,
  uid() { return store.state.user?.uid; },
  fid() { return store.state.prefs.familyId; },
  me() { return store.me(); },
  today() { return today(); },
  reminderDay() { return store.state.prefs.reminders?.day || 1; },
  /** Run a write; show a friendly toast on failure. */
  async run(fn, { ok = null } = {}) {
    try { const r = await fn(); if (ok) toast(ok); return r; } catch (e) { toast(friendly(e), { danger: true }); return undefined; }
  },
};
