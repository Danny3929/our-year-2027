// Date helpers. Every "day" or "month" in the app is a LOCAL date key string:
// day = "YYYY-MM-DD", month = "YYYY-MM". Never UTC timestamps (avoids midnight bugs).

export const PLAN_YEAR = 2027;

const pad = (n) => String(n).padStart(2, '0');

/** Date -> "YYYY-MM-DD" in local time. */
export function dayKey(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "YYYY-MM-DD" -> Date at local noon (noon keeps DST shifts from moving the day). */
export function parseDay(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
}

/** "YYYY-MM-DD" or Date -> "YYYY-MM". */
export function monthKey(dayOrDate) {
  const k = typeof dayOrDate === 'string' ? dayOrDate : dayKey(dayOrDate);
  return k.slice(0, 7);
}

export const dayOfMonth = (key) => Number(key.slice(8, 10));
export const yearOf = (key) => Number(key.slice(0, 4));
export const monthIndex = (key) => Number(key.slice(5, 7)) - 1; // 0-11

/** Whole calendar days from a to b (b later -> positive). */
export function daysBetween(a, b) {
  return Math.round((parseDay(b) - parseDay(a)) / 86400000);
}

export function addDays(key, n) {
  const d = parseDay(key);
  d.setDate(d.getDate() + n);
  return dayKey(d);
}

/** Days from `today` until 1 Jan of PLAN_YEAR (0 or less once it has started). */
export function daysUntilYear(today, year = PLAN_YEAR) {
  return daysBetween(today, `${year}-01-01`);
}

/** ISO week key "YYYY-Www" (weeks start Monday; week 1 contains the first Thursday). */
export function isoWeek(key) {
  const [y, m, dd] = key.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1, dd));
  const dow = (d.getUTCDay() + 6) % 7; // Mon=0..Sun=6
  d.setUTCDate(d.getUTCDate() - dow + 3); // Thursday of this week decides the year
  const year = d.getUTCFullYear();
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const week = 1 + Math.round(((d - jan4) / 86400000 - 3 + ((jan4.getUTCDay() + 6) % 7)) / 7);
  return `${year}-W${pad(week)}`;
}

/** Monday of the ISO week containing `key`. */
export function weekStart(key) {
  const d = parseDay(key);
  const dow = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - dow);
  return dayKey(d);
}

export const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTH_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "2027-03-09" -> "9 Mar" (en-GB order, never US). */
export function fmtDay(key, { weekday = false, year = false } = {}) {
  const d = parseDay(key);
  const base = `${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`;
  const w = weekday ? `${WEEKDAY_SHORT[d.getDay()]} ` : '';
  return w + base + (year ? ` ${d.getFullYear()}` : '');
}

/** "2027-03" -> "March 2027" or "March". */
export function fmtMonth(mk, withYear = true) {
  const [y, m] = mk.split('-').map(Number);
  return MONTH_LONG[m - 1] + (withYear ? ` ${y}` : '');
}

/** All 12 month keys of the plan year. */
export function yearMonths(year = PLAN_YEAR) {
  return Array.from({ length: 12 }, (_, i) => `${year}-${pad(i + 1)}`);
}
