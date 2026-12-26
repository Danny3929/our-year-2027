// Home selection rules (PLAN 5e) that aren't check-ins.
import { monthKey, addDays, fmtMonth } from './dates.js';
import { sharedProgress } from './progress.js';

/** Next month keys after mk. */
function nextMonths(mk, n) {
  const out = [];
  let d = `${mk}-15`;
  for (let i = 0; i < n; i++) { d = addDays(d, 31).slice(0, 7) + '-15'; out.push(d.slice(0, 7)); }
  return out;
}

/** Upcoming milestones: late first (oldest month), then this month, then the next 2; ties by goal title, then order. */
export function upcomingMilestones(goals, today, max = 3) {
  const cur = monthKey(today);
  const window = new Set([cur, ...nextMonths(cur, 2)]);
  const items = [];
  for (const g of goals) {
    if (g.status !== 'active') continue;
    (g.milestones || []).forEach((m, i) => {
      if (m.done) return;
      const late = m.month < cur;
      if (late || window.has(m.month)) items.push({ ...m, goalId: g.id, goalTitle: g.title, order: i, late });
    });
  }
  items.sort((a, b) => (a.late === b.late ? 0 : a.late ? -1 : 1)
    || a.month.localeCompare(b.month)
    || a.goalTitle.localeCompare(b.goalTitle)
    || a.order - b.order);
  return items.slice(0, max);
}

export function lateLabel(m) {
  return `Late, from ${fmtMonth(m.month, false)}`;
}

/** Shared goal for the Home family strip: active, nearest target date, ties by most recently updated. */
export function stripGoal(shared) {
  const active = shared.filter((s) => s.status !== 'done');
  active.sort((a, b) => (a.targetDate || '9999').localeCompare(b.targetDate || '9999') || (b.updatedAt || 0) - (a.updatedAt || 0));
  const s = active[0];
  return s ? { ...s, progress: sharedProgress(s) } : null;
}

/** Ribbon data for 12 months: milestone dots per month (personal only). */
export function ribbonMonths(goals, months) {
  return months.map((mk) => {
    const dots = [];
    for (const g of goals) for (const m of g.milestones || []) if (m.month === mk) dots.push({ done: !!m.done, title: m.title, goalTitle: g.title });
    return { month: mk, dots };
  });
}

export function greeting(d) {
  const h = d.getHours();
  if (h >= 4 && h < 12) return 'Good morning';
  if (h >= 12 && h < 17) return 'Good afternoon';
  return 'Good evening';
}
