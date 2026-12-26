// Android-only glue: back button, status bar, splash, notifications. No-ops on the web.
import { store } from '../data/store.js';
import { homeLists } from '../logic/checkins.js';
import { today, realNow } from '../logic/clock.js';
import { isSheetOpen, requestCloseSheet, isConfirmOpen, cancelConfirm, parseHash } from '../ui/sheet.js';
import { onTheme, THEMES, currentTheme } from '../styles/theme.js';
import { planReminders, applyReminders } from './notify.js';

let native = false;
let LN = null;
export const permission = { notifications: 'unknown' };

export async function initNative() {
  const cap = window.Capacitor;
  if (!cap?.isNativePlatform?.()) return;
  native = true;
  document.documentElement.classList.add('native');
  const [{ App }, { StatusBar, Style }, { SplashScreen }, ln] = await Promise.all([
    import('@capacitor/app'), import('@capacitor/status-bar'), import('@capacitor/splash-screen'), import('@capacitor/local-notifications'),
  ]);
  LN = ln.LocalNotifications;
  const paintBar = async (t) => {
    try {
      await StatusBar.setOverlaysWebView({ overlay: false });
      await StatusBar.setBackgroundColor({ color: t.bg });
      await StatusBar.setStyle({ style: t.dark ? Style.Dark : Style.Light });
    } catch { /* older Android */ }
  };
  paintBar(THEMES.find((x) => x.id === currentTheme()));
  onTheme(paintBar);
  App.addListener('backButton', async () => {
    if (isConfirmOpen()) { cancelConfirm(); return; }
    if (isSheetOpen()) { await requestCloseSheet(); return; }
    const { path } = parseHash();
    if (path === '/home' || path === '/welcome') App.minimizeApp();
    else history.back();
  });
  App.addListener('resume', () => { document.dispatchEvent(new Event('visibilitychange')); rescheduleReminders(true); });
  LN.addListener('localNotificationActionPerformed', (a) => { const r = a.notification?.extra?.route; if (r) location.hash = r.replace(/^#/, ''); });
  try { permission.notifications = (await LN.checkPermissions()).display; } catch { /* */ }
  setTimeout(() => SplashScreen.hide(), 150);
  rescheduleReminders(true);
}

let timer = null;
let lastSig = '';
/** Debounced: recompute and apply the notification plan when goals/prefs change. */
export function rescheduleReminders(force = false) {
  if (!native || !LN) return;
  clearTimeout(timer);
  timer = setTimeout(async () => {
    const st = store.state;
    if (!st.user || st.mode !== 'firebase' && st.mode !== 'demo') return;
    const dueCount = homeLists(st.goals, today(), st.prefs.reminders?.day || 1).due.length;
    const plan = planReminders({ prefs: st.prefs, goals: st.goals, realNow: realNow(), dueCount });
    const sig = JSON.stringify(plan.map((p) => [p.id, +p.schedule.at, p.body]));
    if (!force && sig === lastSig) return;
    lastSig = sig;
    try { await applyReminders(LN, plan); } catch (e) { console.warn('reminders', e); }
  }, 400);
}

/** Ask for permission when reminders are switched on. Returns 'granted' | 'denied' | 'web'. */
export async function askNotificationPermission() {
  if (!native || !LN) return 'web';
  try { const r = await LN.requestPermissions(); permission.notifications = r.display; return r.display; } catch { return 'denied'; }
}
export const isNative = () => native;
