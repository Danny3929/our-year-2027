import { describe, it, expect } from 'vitest';
import { monthKey, isoWeek, daysBetween, daysUntilYear, fmtDay, addDays, weekStart } from '../../src/logic/dates.js';

describe('dates', () => {
  it('month keys', () => {
    expect(monthKey('2027-01-31')).toBe('2027-01');
  });
  it('ISO weeks across the new year', () => {
    expect(isoWeek('2027-01-03')).toBe('2026-W53');
    expect(isoWeek('2027-01-01')).toBe('2026-W53');
    expect(isoWeek('2027-01-04')).toBe('2027-W01');
    expect(isoWeek('2027-02-22')).toBe('2027-W08');
    expect(isoWeek('2027-03-08')).toBe('2027-W10');
    expect(isoWeek('2026-12-31')).toBe('2026-W53');
  });
  it('calendar days between', () => {
    expect(daysBetween('2027-02-02', '2027-03-04')).toBe(30);
    expect(daysBetween('2027-02-02', '2027-03-09')).toBe(35);
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
  });
  it('countdown to 2027', () => {
    expect(daysUntilYear('2026-12-27')).toBe(5);
    expect(daysUntilYear('2026-12-29')).toBe(3);
  });
  it('formats day-month, never US order', () => {
    expect(fmtDay('2027-03-09')).toBe('9 Mar');
    expect(fmtDay('2027-03-09', { weekday: true })).toBe('Tue 9 Mar');
  });
  it('adds days and finds Monday', () => {
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
    expect(weekStart('2027-03-09')).toBe('2027-03-08');
  });
});
