// Due check-ins and forgotten goals.
import { PLAN_YEAR, monthKey, dayOfMonth, daysBetween, addDays } from './dates.js';

/** The day this month's check-in window opens. */
export function windowOpen(today, reminderDay = 1) {
  return `${monthKey(today)}-${String(reminderDay).padStart(2, '0')}`;
}

export function yearStarted(today) {
  return today >= `${PLAN_YEAR}-01-01`;
}

/** Is a check-in for the goal due right now? */
export function isDue(goal, today, reminderDay = 1) {
  if (goal.status !== 'active') return false;
  if (!yearStarted(today)) return false;
  if (dayOfMonth(today) < reminderDay) return false;
  if (goal.checkins && goal.checkins[monthKey(today)]) return false;
  return (goal.createdDay || '0000-00-00') < windowOpen(today, reminderDay);
}

/** Overdue = due and 14+ days after the window opened. */
export function isOverdue(goal, today, reminderDay = 1) {
  return isDue(goal, today, reminderDay) && daysBetween(windowOpen(today, reminderDay), today) >= 14;
}

/** Forgotten: active and > 30 days since the last check-in (or since creation). */
export function isForgotten(goal, today) {
  if (goal.status !== 'active' || !yearStarted(today)) return false;
  const since = goal.lastCheckinDay || goal.createdDay;
  if (!since) return false;
  return daysBetween(since, today) > 30;
}

/** Days since last check-in (for sorting forgotten). */
export function daysSince(goal, today) {
  return daysBetween(goal.lastCheckinDay || goal.createdDay, today);
}

/**
 * Home lists. A goal never appears twice: forgotten wins over due.
 * Returns { due, forgotten, badge } sorted per PLAN 5e.
 */
export function homeLists(goals, today, reminderDay = 1) {
  const forgotten = goals.filter((g) => isForgotten(g, today))
    .sort((a, b) => daysSince(b, today) - daysSince(a, today));
  const fIds = new Set(forgotten.map((g) => g.id));
  const due = goals.filter((g) => isDue(g, today, reminderDay) && !fIds.has(g.id))
    .sort((a, b) => {
      const oa = isOverdue(a, today, reminderDay), ob = isOverdue(b, today, reminderDay);
      if (oa !== ob) return oa ? -1 : 1;
      return (a.targetDate || '').localeCompare(b.targetDate || '') || a.title.localeCompare(b.title);
    });
  return { due, forgotten, badge: due.length + forgotten.length };
}

/** Can a check-in be saved for this month key? Only the current month. */
export function canCheckIn(mk, today) {
  return mk === monthKey(today) && yearStarted(today);
}

/** The next date check-ins open (for empty-state copy). */
export function nextWindow(today, reminderDay = 1) {
  if (!yearStarted(today)) return `${PLAN_YEAR}-01-${String(reminderDay).padStart(2, '0')}`;
  if (dayOfMonth(today) < reminderDay) return windowOpen(today, reminderDay);
  const firstNext = addDays(`${monthKey(today)}-28`, 7).slice(0, 7);
  return `${firstNext}-${String(reminderDay).padStart(2, '0')}`;
}
