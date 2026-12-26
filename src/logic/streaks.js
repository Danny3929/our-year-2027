// Habit streaks. Daily: today unticked doesn't break the run (counts from yesterday).
// Weekly: a week counts if ticks >= perWeek; the unfinished current week never breaks it.
import { addDays, isoWeek, weekStart } from './dates.js';

function validDays(habit, today) {
  return Object.keys(habit.log || {})
    .filter((k) => habit.log[k] && k <= today && (!habit.createdDay || k >= habit.createdDay))
    .sort();
}

function bestDailyRun(days) {
  let best = 0, run = 0, prev = null;
  for (const d of days) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

function dailyStreak(habit, today) {
  const days = validDays(habit, today);
  const set = new Set(days);
  let cursor = set.has(today) ? today : addDays(today, -1);
  let current = 0;
  while (set.has(cursor)) { current++; cursor = addDays(cursor, -1); }
  return { current, best: Math.max(bestDailyRun(days), current) };
}

function weekCounts(days) {
  const counts = new Map();
  for (const d of days) { const w = isoWeek(d); counts.set(w, (counts.get(w) || 0) + 1); }
  return counts;
}

function weeklyStreak(habit, today) {
  const per = habit.perWeek || 1;
  const days = validDays(habit, today);
  const counts = weekCounts(days);
  const thisWeek = isoWeek(today);
  const counts_ = (w) => (counts.get(w) || 0) >= per;
  // current: consecutive counting weeks ending last week, +1 if this week already counts
  let current = 0;
  let cursor = addDays(weekStart(today), -7);
  while (counts_(isoWeek(cursor))) { current++; cursor = addDays(cursor, -7); }
  if (counts_(thisWeek)) current++;
  // best: longest run of consecutive counting weeks anywhere
  let best = 0;
  if (days.length) {
    let run = 0;
    let w = weekStart(days[0]);
    const end = weekStart(today);
    while (w <= end) {
      run = counts_(isoWeek(w)) ? run + 1 : 0;
      best = Math.max(best, run);
      w = addDays(w, 7);
    }
  }
  return { current, best: Math.max(best, current), thisWeek: counts.get(thisWeek) || 0 };
}

export function streak(habit, today) {
  return habit.cadence === 'weekly' ? weeklyStreak(habit, today) : dailyStreak(habit, today);
}

/** Ticks in the ISO week of `today`. */
export function ticksThisWeek(habit, today) {
  const start = weekStart(today);
  let n = 0;
  for (let i = 0; i < 7; i++) { const d = addDays(start, i); if (d <= today && habit.log?.[d]) n++; }
  return n;
}

/** Should the habit show on Home today? Daily: always (ticked ones show ticked). Weekly: until the week target is met. */
export function showToday(habit, today) {
  if (habit.archived) return false;
  if (habit.cadence !== 'weekly') return true;
  return ticksThisWeek(habit, today) < (habit.perWeek || 1) || !!habit.log?.[today];
}
