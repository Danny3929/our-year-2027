// Progress numbers. Round once, at the very end.

/** Latest check-in entry of a goal (by month key), or null. */
export function latestCheckin(goal) {
  const keys = Object.keys(goal.checkins || {}).sort();
  return keys.length ? { month: keys[keys.length - 1], ...goal.checkins[keys[keys.length - 1]] } : null;
}

const CHECKIN_VALUE = { done: 100, on_track: 50, behind: 25 };

/** Personal goal progress 0-100. */
export function goalProgress(goal) {
  if (goal.status === 'done') return 100;
  const ms = goal.milestones || [];
  if (ms.length > 0) {
    const done = ms.filter((m) => m.done).length;
    return Math.round((100 * done) / ms.length);
  }
  const last = latestCheckin(goal);
  return last ? CHECKIN_VALUE[last.status] ?? 0 : 0;
}

export function milestoneCounts(goal) {
  const ms = goal.milestones || [];
  return { done: ms.filter((m) => m.done).length, total: ms.length };
}

/** Unrounded parts of a shared goal. */
export function sharedParts(s) {
  const money = s.money && s.money.target > 0 ? Math.min(100, (100 * s.money.saved) / s.money.target) : null;
  const steps = s.steps && s.steps.length ? (100 * s.steps.filter((x) => x.done).length) / s.steps.length : null;
  return { money, steps };
}

function sharedRaw(s) {
  if (s.status === 'done') return 100;
  const { money, steps } = sharedParts(s);
  const parts = [money, steps].filter((p) => p !== null);
  return parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : 0;
}

/** Shared goal progress 0-100: average of money % and steps %, rounded once. */
export function sharedProgress(s) {
  return Math.round(sharedRaw(s));
}

/** Money % on its own (rounded), or null if money isn't tracked. */
export function moneyPercent(s) {
  const { money } = sharedParts(s);
  return money === null ? null : Math.round(money);
}

/** Amount over target (0 if not over). */
export function moneyOver(s) {
  if (!s.money) return 0;
  return Math.max(0, s.money.saved - s.money.target);
}

/** Family overall: average of unrounded progress of active shared goals. */
export function familyProgress(shared) {
  const active = shared.filter((s) => s.status !== 'done');
  if (!active.length) return 0;
  return Math.round(active.reduce((a, s) => a + sharedRaw(s), 0) / active.length);
}
