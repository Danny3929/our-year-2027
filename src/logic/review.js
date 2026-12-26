// Year in Review numbers. Never NaN: empty months give null for mood.
import { PLAN_YEAR, yearMonths, monthKey } from './dates.js';
import { streak } from './streaks.js';

const round1 = (x) => Math.round(x * 10) / 10;

export function reviewNumbers({ goals = [], habits = [], shared = [], members = {}, today, year = PLAN_YEAR }) {
  const months = yearMonths(year);
  const inYear = (day) => day && day.startsWith(String(year));

  const goalsPlanned = goals.length;
  const goalsDone = goals.filter((g) => g.status === 'done').length;
  let milestonesPlanned = 0, milestonesDone = 0;
  for (const g of goals) {
    milestonesPlanned += (g.milestones || []).length;
    milestonesDone += (g.milestones || []).filter((m) => m.done).length;
  }

  const checkins = [];
  for (const g of goals) {
    for (const [mk, c] of Object.entries(g.checkins || {})) {
      if (mk.startsWith(String(year))) checkins.push({ ...c, month: mk, goalId: g.id, goalTitle: g.title });
    }
  }

  // best streak across habits
  let bestStreak = null;
  for (const h of habits) {
    const s = streak(h, today);
    if (!bestStreak || s.best > bestStreak.days) bestStreak = { title: h.title, days: s.best };
  }
  if (bestStreak && bestStreak.days === 0) bestStreak = null;

  // categories
  const cats = {};
  for (const g of goals) {
    cats[g.category] = cats[g.category] || { planned: 0, done: 0 };
    cats[g.category].planned++;
    if (g.status === 'done') cats[g.category].done++;
  }

  const thisMonth = today ? monthKey(today) : null;
  const timeline = months.map((mk) => {
    let ms = 0;
    for (const g of goals) for (const m of g.milestones || []) if (m.done && m.doneDay && m.doneDay.startsWith(mk)) ms++;
    const cs = checkins.filter((c) => c.month === mk);
    const moods = cs.map((c) => c.mood).filter((m) => typeof m === 'number');
    let habitDays = 0;
    for (const h of habits) for (const [d, v] of Object.entries(h.log || {})) if (v && d.startsWith(mk)) habitDays++;
    return {
      month: mk,
      milestones: ms,
      checkins: cs.length,
      habitDays,
      mood: moods.length ? round1(moods.reduce((a, b) => a + b, 0) / moods.length) : null,
      future: thisMonth ? mk > thisMonth : false,
      current: mk === thisMonth,
    };
  });

  const withNotes = checkins.filter((c) => c.note && c.note.trim());
  const highlights = withNotes
    .sort((a, b) => (a.status === 'done' ? 0 : 1) - (b.status === 'done' ? 0 : 1) || b.note.length - a.note.length)
    .slice(0, 3);

  // family (shared data only)
  const sharedDone = shared.filter((s) => s.status === 'done').length;
  const saved = {};
  for (const s of shared) if (s.money) saved[s.money.currency] = (saved[s.money.currency] || 0) + (s.money.saved || 0);
  const stepsBy = {};
  for (const uid of Object.keys(members)) stepsBy[uid] = 0;
  for (const s of shared) for (const st of s.steps || []) if (st.done && st.doneBy) stepsBy[st.doneBy] = (stepsBy[st.doneBy] || 0) + 1;

  return {
    goalsPlanned, goalsDone, milestonesPlanned, milestonesDone,
    checkinCount: checkins.length, bestStreak, categories: cats, timeline, highlights,
    family: { sharedDone, saved, stepsBy },
    empty: goals.length === 0,
  };
}
