// "just now", "5 min ago", "3 h ago", "Yesterday", "Sun", "2 Mar" — by calendar days, not 24 h blocks.
import { dayKey, daysBetween, fmtDay, WEEKDAY_SHORT, parseDay } from './dates.js';

export function relTime(atMs, nowDate) {
  const now = nowDate.getTime();
  const diff = now - atMs;
  if (diff < 60_000) return 'just now'; // includes future times (clock skew)
  const at = new Date(atMs);
  const days = daysBetween(dayKey(at), dayKey(nowDate));
  if (days === 0) {
    if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} min ago`;
    return `${Math.floor(diff / 3_600_000)} h ago`;
  }
  if (days === 1) return 'Yesterday';
  if (days >= 2 && days <= 6) return WEEKDAY_SHORT[parseDay(dayKey(at)).getDay()];
  const sameYear = at.getFullYear() === nowDate.getFullYear();
  return fmtDay(dayKey(at), { year: !sameYear });
}
