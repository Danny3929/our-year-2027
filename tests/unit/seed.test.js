// The numbers the mockups and screenshots show (PLAN 5a). If the seed or the logic drifts, this fails.
import { describe, it, expect } from 'vitest';
import { buildSeed } from '../../src/data/seed.js';
import { homeLists } from '../../src/logic/checkins.js';
import { streak } from '../../src/logic/streaks.js';
import { goalProgress, sharedProgress, moneyPercent } from '../../src/logic/progress.js';
import { upcomingMilestones, stripGoal, ribbonMonths } from '../../src/logic/home.js';
import { reviewNumbers } from '../../src/logic/review.js';
import { relTime } from '../../src/logic/relTime.js';
import { yearMonths } from '../../src/logic/dates.js';

const TODAY = '2027-03-09';
const NOW = new Date(2027, 2, 9, 8, 10);
const seed = buildSeed();
const p1 = seed.users.p1;
const byId = (list, id) => list.find((x) => x.id === id);

describe('demo seed matches the mockups', () => {
  it('home: 2 due, 1 forgotten', () => {
    const r = homeLists(p1.goals, TODAY, 1);
    expect(r.due.map((g) => g.title)).toEqual(['Run a 10K', 'Save for a laptop']);
    expect(r.forgotten.map((g) => g.title)).toEqual(['Read 12 books']);
  });
  it('goal rings 40 / 65 / 25 / 50', () => {
    expect(['g-10k', 'g-laptop', 'g-books', 'g-pray'].map((id) => goalProgress(byId(p1.goals, id)))).toEqual([40, 65, 25, 50]);
  });
  it('streaks', () => {
    expect(streak(byId(p1.habits, 'h-walk'), TODAY)).toMatchObject({ current: 12, best: 20 });
    expect(streak(byId(p1.habits, 'h-read'), TODAY).current).toBe(3);
    const gym = streak(byId(p1.habits, 'h-gym'), TODAY);
    expect(gym.current).toBe(2);
    expect(gym.thisWeek).toBe(1);
    expect(streak(byId(seed.users.p3.habits, 'h-p3-bible'), TODAY).current).toBe(40);
  });
  it('upcoming milestones in order', () => {
    expect(upcomingMilestones(p1.goals, TODAY).map((m) => m.title)).toEqual(['5K under 30 min', 'Run 3 times a week', 'Book 4']);
  });
  it('ribbon March: 5 dots, 3 done (2 laptop + Book 3 done; two 10K open)', () => {
    // PLAN 5a said "3 dots, 1 of 3"; it missed the laptop's two March milestones. The code is right, the plan was not.
    const march = ribbonMonths(p1.goals, yearMonths())[2];
    expect(march.dots.length).toBe(5);
    expect(march.dots.filter((d) => d.done).length).toBe(3);
  });
  it('trip: money 32%, overall 33%, strip shows it', () => {
    const trip = byId(seed.shared, 's-trip');
    expect(moneyPercent(trip)).toBe(32);
    expect(sharedProgress(trip)).toBe(33);
    expect(stripGoal(seed.shared).id).toBe('s-trip');
    expect(sharedProgress(byId(seed.shared, 's-paint'))).toBe(40);
    expect(sharedProgress(byId(seed.shared, 's-movie'))).toBe(17);
  });
  it('contributions add up to saved', () => {
    const sum = seed.contributions['s-trip'].reduce((a, c) => a + c.amount, 0);
    expect(sum).toBe(38000);
    const per = {};
    for (const c of seed.contributions['s-trip']) per[c.uid] = (per[c.uid] || 0) + c.amount;
    expect(per).toEqual({ p1: 15000, p2: 10000, p3: 8000, p4: 5000 });
  });
  it('Person 3 swim goal is not due (created after the window)', () => {
    expect(homeLists(seed.users.p3.goals, TODAY, 1).due.map((g) => g.id)).not.toContain('g-p3-swim');
  });
  it('activity labels', () => {
    expect(seed.activity.length).toBe(12);
    expect(new Set(seed.activity.map((a) => a.uid)).size).toBe(4);
    expect(seed.activity.slice(0, 9).map((a) => relTime(a.at, NOW))).toEqual(['30 min ago', 'Yesterday', 'Yesterday', 'Sun', 'Sat', 'Thu', 'Wed', '2 Mar', '1 Mar']);
  });
  it('year in review numbers', () => {
    const r = reviewNumbers({ goals: p1.goals, habits: p1.habits, shared: seed.shared, members: seed.family.members, today: TODAY });
    expect([r.goalsDone, r.goalsPlanned]).toEqual([1, 5]);
    expect([r.milestonesDone, r.milestonesPlanned]).toEqual([23, 45]);
    expect(r.checkinCount).toBe(11);
    expect(r.bestStreak).toEqual({ title: 'Morning walk', days: 20 });
    const [jan, feb, mar, apr] = r.timeline;
    expect([jan.milestones, jan.checkins, jan.habitDays, jan.mood]).toEqual([16, 5, 20, 3.6]);
    expect([feb.milestones, feb.checkins, feb.habitDays, feb.mood]).toEqual([6, 5, 7, 3.8]);
    expect([mar.milestones, mar.checkins, mar.habitDays, mar.mood]).toEqual([1, 1, 15, 4]);
    expect(apr.future).toBe(true);
    expect(r.highlights.map((h) => h.goalId)).toEqual(['g-bike', 'g-10k', 'g-laptop']);
    expect(r.family.saved).toEqual({ KES: 38000 });
    expect(r.family.stepsBy).toEqual({ p1: 0, p2: 1, p3: 1, p4: 3 });
    expect(r.categories.fun).toEqual({ planned: 1, done: 1 });
  });
  it('review never shows NaN with no data (edge 19)', () => {
    const r = reviewNumbers({ goals: [], habits: [], shared: [], members: {}, today: TODAY });
    expect(r.empty).toBe(true);
    expect(JSON.stringify(r)).not.toMatch(/NaN|Infinity/);
  });
  it('mood null is left out of averages', () => {
    const goals = [{ id: 'x', title: 'x', status: 'active', milestones: [], checkins: { '2027-03': { status: 'on_track', mood: null, note: '' } } }];
    const r = reviewNumbers({ goals, habits: [], shared: [], members: {}, today: TODAY });
    expect(r.timeline[2].mood).toBeNull();
  });
});
