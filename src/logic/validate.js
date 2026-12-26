// Input limits. The same limits are enforced again in firestore.rules.
export const LIMITS = {
  title: 80, why: 280, note: 500, contribNote: 140, familyName: 40, memberName: 24,
  milestones: 24, steps: 40, goals: 30, habits: 15, shared: 20, maxAmount: 100_000_000,
};

export const CATEGORIES = ['health', 'money', 'career', 'faith', 'family', 'learning', 'fun', 'other'];
export const CATEGORY_LABEL = {
  health: 'Health', money: 'Money', career: 'Career / school', faith: 'Faith',
  family: 'Family', learning: 'Learning', fun: 'Fun', other: 'Other',
};

export function validTitle(t) {
  const s = String(t ?? '').trim();
  return s.length >= 1 && s.length <= LIMITS.title;
}

export function validText(t, max) {
  return String(t ?? '').length <= max;
}

export function validMood(m) {
  return m === null || m === undefined || (Number.isInteger(m) && m >= 1 && m <= 5);
}

export function validTarget(n) {
  return typeof n === 'number' && Number.isFinite(n) && n > 0 && n <= LIMITS.maxAmount;
}

export function validAmount(n) {
  return typeof n === 'number' && Number.isFinite(n) && n !== 0 && Math.abs(n) <= LIMITS.maxAmount;
}

/** Validate a goal before saving. Returns an error message or null. */
export function goalError(g) {
  if (!validTitle(g.title)) return 'Give the goal a title (up to 80 characters).';
  if (!CATEGORIES.includes(g.category)) return 'Pick a category.';
  if (!validText(g.why, LIMITS.why)) return 'Keep "why it matters" under 280 characters.';
  if ((g.milestones || []).length > LIMITS.milestones) return 'Up to 24 steps per goal.';
  for (const m of g.milestones || []) {
    if (!validTitle(m.title)) return 'Each step needs a title (up to 80 characters).';
    if (g.targetDate && m.month > g.targetDate.slice(0, 7)) return 'A step can\'t be after the target date.';
  }
  return null;
}
