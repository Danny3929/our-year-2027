// Android local notifications. Ids: monthly 1001-1012 (Jan-Dec 2027), per-goal 2000 + goalIndex*12 + month.
// Always uses the REAL clock (never the demo date). Cancel-then-schedule, so rescheduling twice leaves one per id.
import { PLAN_YEAR, MONTH_LONG } from '../logic/dates.js';

export const MONTHLY_BASE = 1000;
export const GOAL_BASE = 2000;

/** Pure: which notifications should be pending right now? */
export function planReminders({ prefs, goals, realNow, dueCount = 0 }) {
  const out = [];
  const r = prefs?.reminders || {};
  if (r.on) {
    for (let m = 0; m < 12; m++) {
      const at = new Date(PLAN_YEAR, m, r.day || 1, r.hour ?? 19, 0, 0);
      if (at <= realNow) continue;
      const cur = at.getFullYear() === realNow.getFullYear() && at.getMonth() === realNow.getMonth();
      out.push({
        id: MONTHLY_BASE + m + 1, title: `Time for your ${MONTH_LONG[m]} check-in`,
        body: cur && dueCount ? `${dueCount} goal${dueCount === 1 ? ' is' : 's are'} waiting. It takes a minute.` : 'Your goals are waiting. It takes a minute.',
        schedule: { at, allowWhileIdle: true }, extra: { route: '#/home' },
      });
    }
  }
  const active = (goals || []).filter((g) => g.status === 'active').slice(0, 30);
  active.forEach((g, gi) => {
    if (!g.remind?.on) return;
    for (let m = 0; m < 12; m++) {
      const at = new Date(PLAN_YEAR, m, g.remind.day || 15, r.hour ?? 19, 0, 0);
      if (at <= realNow) continue;
      out.push({ id: GOAL_BASE + gi * 12 + m, title: g.title, body: `How is "${g.title}" going this month?`, schedule: { at, allowWhileIdle: true }, extra: { route: `#/goal/${g.id}?sheet=checkin&goal=${g.id}` } });
    }
  });
  return out;
}

/** Cancel our ranges, then schedule the plan. `plugin` = LocalNotifications (mockable). */
export async function applyReminders(plugin, plan) {
  const pending = await plugin.getPending();
  const ours = (pending.notifications || []).filter((n) => n.id > MONTHLY_BASE && n.id < GOAL_BASE + 30 * 12);
  if (ours.length) await plugin.cancel({ notifications: ours.map((n) => ({ id: n.id })) });
  if (plan.length) await plugin.schedule({ notifications: plan.map((n) => ({ ...n, smallIcon: 'ic_stat_ouryear' })) });
  return plan.length;
}

export async function testReminder() {
  const { Capacitor } = await import('@capacitor/core');
  if (!Capacitor.isNativePlatform()) return 'web';
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  await LocalNotifications.requestPermissions();
  await LocalNotifications.schedule({ notifications: [{ id: 999, title: 'Time for your check-in', body: 'Your goals are waiting. It takes a minute.', schedule: { at: new Date(Date.now() + 5000), allowWhileIdle: true }, smallIcon: 'ic_stat_ouryear', extra: { route: '#/home' } }] });
  return 'scheduled';
}
