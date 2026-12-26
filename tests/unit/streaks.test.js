import { describe, it, expect } from 'vitest';
import { streak } from '../../src/logic/streaks.js';

const days = (list) => Object.fromEntries(list.map((d) => [d, true]));
const range = (from, to) => {
  const out = []; const d = new Date(from + 'T12:00:00'); const e = new Date(to + 'T12:00:00');
  while (d <= e) { out.push(d.toISOString().slice(0, 10)); d.setDate(d.getDate() + 1); }
  return out;
};
const daily = (list, createdDay = '2026-01-01') => ({ cadence: 'daily', createdDay, log: days(list) });

describe('daily streaks', () => {
  it('counts up to today', () => expect(streak(daily(range('2027-03-01', '2027-03-09')), '2027-03-09').current).toBe(9));
  it('today unticked keeps yesterday', () => expect(streak(daily(range('2027-03-01', '2027-03-09')), '2027-03-10').current).toBe(9));
  it('a missed day breaks it', () => expect(streak(daily(range('2027-03-01', '2027-03-09')), '2027-03-11').current).toBe(0));
  it('best is the longest run', () => {
    const s = streak(daily([...range('2027-03-01', '2027-03-04'), ...range('2027-03-06', '2027-03-07')]), '2027-03-07');
    expect(s.current).toBe(2);
    expect(s.best).toBe(4);
  });
  it('runs across the new year (edge 5)', () => expect(streak(daily(range('2026-12-30', '2027-01-02')), '2027-01-02').current).toBe(4));
  it('empty log', () => expect(streak(daily([]), '2027-03-09')).toMatchObject({ current: 0, best: 0 }));
  it('ignores days before createdDay and future days (edge 7)', () => {
    const s = streak(daily(['2027-03-01', '2027-03-02', '2027-03-03', '2027-03-20'], '2027-03-02'), '2027-03-03');
    expect(s.current).toBe(2);
    expect(s.best).toBe(2);
  });
});

describe('weekly streaks (perWeek 3, today in W11 = Mon 15 Mar)', () => {
  const W09 = ['2027-03-01', '2027-03-03', '2027-03-05'];
  const W10 = ['2027-03-08', '2027-03-10', '2027-03-12'];
  const weekly = (list) => ({ cadence: 'weekly', perWeek: 3, createdDay: '2027-01-01', log: days(list) });
  it('unfinished week does not break it', () => expect(streak(weekly([...W09, ...W10, '2027-03-15']), '2027-03-15').current).toBe(2));
  it('a short week breaks it', () => expect(streak(weekly([...W09, '2027-03-08', '2027-03-10', '2027-03-15']), '2027-03-15').current).toBe(0));
  it('this week counts once met', () => expect(streak(weekly([...W09, ...W10, '2027-03-15', '2027-03-16', '2027-03-17']), '2027-03-17').current).toBe(3));
});
