import { describe, it, expect } from 'vitest';
import { isDue, isOverdue, isForgotten, homeLists, canCheckIn, nextWindow } from '../../src/logic/checkins.js';

const g = (o = {}) => ({ id: o.id || 'g', title: o.title || 'Goal', status: 'active', createdDay: '2027-01-02', checkins: {}, lastCheckinDay: null, targetDate: '2027-12-31', ...o });

describe('due check-ins', () => {
  it('nothing is due before 2027 (edge 1)', () => {
    expect(isDue(g({ createdDay: '2026-12-20' }), '2026-12-27', 1)).toBe(false);
    expect(isForgotten(g({ createdDay: '2026-11-01' }), '2026-12-27')).toBe(false);
  });
  it('a check-in on 31 Jan counts for January; due again on 1 Feb (edge 2)', () => {
    const goal = g({ checkins: { '2027-01': { status: 'on_track', day: '2027-01-31' } }, lastCheckinDay: '2027-01-31' });
    expect(isDue(goal, '2027-01-31', 1)).toBe(false);
    expect(isDue(goal, '2027-02-01', 1)).toBe(true);
  });
  it('window rules (edge 3)', () => {
    expect(isDue(g({ createdDay: '2027-02-28' }), '2027-03-01', 1)).toBe(true);
    expect(isDue(g({ createdDay: '2027-03-20' }), '2027-03-25', 1)).toBe(false);
    expect(isDue(g({ createdDay: '2027-03-20' }), '2027-04-01', 1)).toBe(true);
    expect(isDue(g({ createdDay: '2027-03-10' }), '2027-03-14', 15)).toBe(false);
    expect(isDue(g({ createdDay: '2027-03-10' }), '2027-03-15', 15)).toBe(true);
    expect(isOverdue(g({ createdDay: '2027-03-10' }), '2027-03-28', 15)).toBe(false);
    expect(isOverdue(g({ createdDay: '2027-03-10' }), '2027-03-29', 15)).toBe(true);
  });
  it('only the current month can be checked in', () => {
    expect(canCheckIn('2027-03', '2027-03-09')).toBe(true);
    expect(canCheckIn('2027-02', '2027-03-09')).toBe(false);
    expect(canCheckIn('2026-12', '2026-12-27')).toBe(false);
  });
  it('done and dropped goals are never due', () => {
    expect(isDue(g({ status: 'done' }), '2027-03-09', 1)).toBe(false);
    expect(isDue(g({ status: 'dropped' }), '2027-03-09', 1)).toBe(false);
  });
  it('a goal made before New Year is due on 1 Jan (edge 30)', () => {
    expect(isDue(g({ createdDay: '2026-12-28' }), '2027-01-01', 1)).toBe(true);
    expect(nextWindow('2026-12-29', 1)).toBe('2027-01-01');
  });
});

describe('forgotten (edge 4)', () => {
  it('31 days yes, 30 days no', () => {
    expect(isForgotten(g({ lastCheckinDay: '2027-02-02' }), '2027-03-04')).toBe(false);
    expect(isForgotten(g({ lastCheckinDay: '2027-02-02' }), '2027-03-05')).toBe(true);
  });
  it('never checked uses createdDay', () => {
    expect(isForgotten(g({ createdDay: '2027-01-02' }), '2027-02-02')).toBe(true);
    expect(isForgotten(g({ createdDay: '2027-01-02' }), '2027-02-01')).toBe(false);
  });
});

describe('home lists', () => {
  it('forgotten wins over due, no duplicates; overdue first', () => {
    const goals = [
      g({ id: 'a', title: 'B goal', lastCheckinDay: '2027-02-26', checkins: { '2027-02': {} } }),
      g({ id: 'b', title: 'A goal', lastCheckinDay: '2027-02-02', checkins: { '2027-02': {} } }),
      g({ id: 'c', title: 'C goal', lastCheckinDay: '2027-02-28', checkins: { '2027-02': {} } }),
    ];
    const r = homeLists(goals, '2027-03-09', 1);
    expect(r.forgotten.map((x) => x.id)).toEqual(['b']);
    expect(r.due.map((x) => x.id)).toEqual(['a', 'c']);
    expect(r.badge).toBe(3);
  });
});
