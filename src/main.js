// Boot: pick the adapter (demo or Firebase) -> session -> watchers -> router.
import '@fontsource-variable/inter';
import '@fontsource-variable/fraunces';
import '@fontsource-variable/plus-jakarta-sans';
import './styles/tokens.css';
import './styles/themes.css';
import './styles/base.css';
import './styles/components.css';
import './styles/layout.css';
import './sheets/index.js';

import { store, attach, detachAll } from './data/store.js';
import { localAdapter } from './data/adapters/local.js';
import { app } from './app.js';
import { route, startRouter, rerender } from './router.js';
import { isPlaceholder } from './firebase-config.js';
import { setDemoDate, pickDemoDate, setOverride } from './logic/clock.js';
import { applyTheme, hasSavedTheme } from './styles/theme.js';
import { homeScreen } from './screens/home.js';
import { habitsScreen, habitDetailScreen } from './screens/habits.js';
import { goalsScreen, goalDetailScreen, goalEditScreen } from './screens/goals.js';
import { familyScreen, sharedDetailScreen, sharedEditScreen } from './screens/family.js';
import { reviewScreen } from './screens/review.js';
import { settingsScreen } from './screens/settings.js';
import { welcomeScreen, authScreen, familySetupScreen, profileSetupScreen } from './screens/onboarding.js';
import { initNative, rescheduleReminders } from './native/platform.js';

const EMU = import.meta.env.VITE_EMULATOR === '1' || (import.meta.env.DEV && /[?&]emu=1/.test(location.search));

route('/welcome', welcomeScreen, { public: true, tabs: false, static: true, title: 'Welcome' });
route('/auth', authScreen, { public: true, tabs: false, static: true, title: 'Sign in' });
route('/family-setup', familySetupScreen, { tabs: false, static: true, title: 'Your family' });
route('/profile-setup', profileSetupScreen, { tabs: false, static: true, title: 'Your profile' });
route('/home', homeScreen, { tab: 'home', title: 'Home' });
route('/goals', goalsScreen, { tab: 'goals', title: 'Goals' });
route('/goal/new', goalEditScreen, { tabs: false, static: true, title: 'New goal' });
route('/goal/:id/edit', goalEditScreen, { tabs: false, static: true, title: 'Edit goal' });
route('/goal/:id', goalDetailScreen, { tabs: false, title: 'Goal' });
route('/family', familyScreen, { tab: 'family', title: 'Family' });
route('/shared/new', sharedEditScreen, { tabs: false, static: true, title: 'New shared goal' });
route('/shared/:id/edit', sharedEditScreen, { tabs: false, static: true, title: 'Edit shared goal' });
route('/shared/:id', sharedDetailScreen, { tabs: false, title: 'Shared goal' });
route('/habits', habitsScreen, { tab: 'habits', title: 'Habits' });
route('/habit/:id', habitDetailScreen, { tabs: false, title: 'Habit' });
route('/review', reviewScreen, { tab: 'review', title: 'Review' });
route('/settings', settingsScreen, { tab: 'settings', title: 'Settings' });

// URL helpers for screenshots and links: ?demo=1 (enter demo), &as=p2 (person), &reset=1 (fresh seed), &theme=luxe
const params = new URLSearchParams(location.search);
if (params.get('theme')) applyTheme(params.get('theme'));

function wantDemo() {
  if (params.get('demo') === '1') {
    try {
      localStorage.setItem('oy:mode', 'demo');
      if (params.get('reset') === '1') localStorage.removeItem('oy:v1:data');
      if (params.get('as') || !localStorage.getItem('oy:v1:me')) localStorage.setItem('oy:v1:me', params.get('as') || 'p1');
    } catch { /* */ }
    return true;
  }
  if (isPlaceholder && !EMU) return true;
  try { return localStorage.getItem('oy:mode') === 'demo'; } catch { return false; }
}

let themeFromPrefsDone = false;
store.subscribe((st) => {
  // a theme picked on another device applies at sign-in (unless this device already has one)
  if (!themeFromPrefsDone && st.prefsLoaded) {
    themeFromPrefsDone = true;
    if (st.prefs.theme && !hasSavedTheme()) applyTheme(st.prefs.theme);
  }
});

/** Start (or restart) a session with the given adapter. */
export async function startSession(api) {
  detachAll();
  app.api = api;
  const user = await api.init();
  store.set({ mode: api.mode, user, ready: true, prefsLoaded: false, family: null, goals: [], habits: [], shared: [], activity: [], prefs: { theme: null, reminders: { on: false, day: 1, hour: 19 } } });
  if (user) attach(api);
}

/** Switch into the demo (welcome "Try the demo"). */
export async function enterDemo(uid = 'p1') {
  try { localStorage.setItem('oy:mode', 'demo'); } catch { /* */ }
  setDemoDate(pickDemoDate());
  localAdapter.switchPerson(uid);
  await startSession(localAdapter);
  app.replace('/home');
}

/** Leave the demo back to real accounts. */
export async function leaveDemo() {
  try { localStorage.removeItem('oy:mode'); localStorage.removeItem('oy:v1:me'); } catch { /* */ }
  location.replace('#/welcome');
  location.reload();
}

export async function loadFirebase() {
  const { firestoreAdapter } = await import('./data/adapters/firestore.js');
  return firestoreAdapter;
}

async function boot() {
  const demo = wantDemo();
  let api = localAdapter;
  if (demo) setDemoDate(pickDemoDate());
  else {
    try { api = await loadFirebase(); } catch (e) { console.error('Firebase failed to load', e); api = localAdapter; setDemoDate(pickDemoDate()); }
  }
  await startSession(api);
  if (api.mode === 'firebase') {
    api.onPending?.((p) => { if (p !== store.state.pending) store.set({ pending: p, offlinePill: p && !navigator.onLine }); });
    api.onAuth((u) => {
      const cur = store.state.user?.uid || null;
      if ((u?.uid || null) !== cur) { store.set({ user: u, prefsLoaded: false }); if (u) attach(api); else detachAll(); rerender(); }
    });
  }
  const online = () => store.set({ online: navigator.onLine, offlinePill: !navigator.onLine });
  addEventListener('online', online); addEventListener('offline', online);
  startRouter();
  initNative();
  store.subscribe(() => rescheduleReminders());

  // demo-only helpers (touch only localStorage + local notifications)
  if (store.state.mode === 'demo') {
    window.__oyDemo = {
      setDate(d) { setDemoDate(d ? new Date(`${d}T08:10:00`) : pickDemoDate()); rerender(); },
      empty() { localAdapter.reset(true); },
      reset() { localAdapter.reset(false); },
      switchPerson(uid) { localAdapter.switchPerson(uid); return startSession(localAdapter).then(rerender); },
      testReminder: () => import('./native/notify.js').then((m) => m.testReminder()),
    };
  }
  // emulator builds only (stripped from normal builds: VITE_EMULATOR is a build-time constant)
  if (import.meta.env.VITE_EMULATOR === '1') {
    window.__oyTest = { setToday(d) { setOverride(d ? new Date(`${d}T10:00:00`) : null); rerender(); }, store };
  }
  if (!('Capacitor' in window && window.Capacitor?.isNativePlatform?.()) && import.meta.env.PROD && 'serviceWorker' in navigator && !EMU) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  window.__oyReady = true;
}

boot();
