import { describe, it, expect } from 'vitest';
import { generateCode, normaliseCode, isValidCode, ALPHABET } from '../../src/logic/invite.js';
import { validTitle, validMood, validTarget, goalError } from '../../src/logic/validate.js';
import { relTime } from '../../src/logic/relTime.js';
import { activityText } from '../../src/logic/activity.js';
import { upcomingMilestones, lateLabel, greeting } from '../../src/logic/home.js';

describe('invite codes', () => {
  it('generates 6 chars from the alphabet', () => {
    for (let i = 0; i < 1000; i++) {
      const c = generateCode();
      expect(c).toHaveLength(6);
      expect([...c].every((x) => ALPHABET.includes(x))).toBe(true);
    }
  });
  it('normalises input', () => expect(normaliseCode(' k7m-2qx ')).toBe('K7M2QX'));
  it('rejects look-alike characters', () => {
    expect(isValidCode('K7M2Q0')).toBe(false);
    expect(isValidCode('K7M2QX')).toBe(true);
  });
});

describe('validation', () => {
  it('titles 1-80', () => {
    expect(validTitle('')).toBe(false);
    expect(validTitle('x'.repeat(81))).toBe(false);
    expect(validTitle('x'.repeat(80))).toBe(true);
  });
  it('mood 1-5 or empty', () => {
    expect(validMood(0)).toBe(false);
    expect(validMood(6)).toBe(false);
    expect(validMood(null)).toBe(true);
    expect(validMood(3)).toBe(true);
  });
  it('target must be > 0', () => expect(validTarget(0)).toBe(false));
  it('milestone month can\'t be after the target (edge 23)', () => {
    expect(goalError({ title: 'A', category: 'health', targetDate: '2027-06-30', milestones: [{ title: 'x', month: '2027-07' }] })).toMatch(/after the target/);
    expect(goalError({ title: 'A', category: 'health', targetDate: '2027-06-30', milestones: [{ title: 'x', month: '2027-06' }] })).toBeNull();
  });
});

describe('relative time (now = 9 Mar 2027 08:10)', () => {
  const now = new Date(2027, 2, 9, 8, 10);
  const at = (...a) => new Date(...a).getTime();
  it.each([
    [at(2027, 2, 9, 7, 40), '30 min ago'],
    [at(2027, 2, 9, 8, 9, 30), 'just now'],
    [at(2027, 2, 9, 2, 0), '6 h ago'],
    [at(2027, 2, 8, 23, 50), 'Yesterday'],
    [at(2027, 2, 7, 12), 'Sun'],
    [at(2027, 2, 3, 12), 'Wed'],
    [at(2027, 2, 2, 12), '2 Mar'],
    [at(2026, 11, 28, 12), '28 Dec 2026'],
    [at(2027, 2, 9, 9, 0), 'just now'],
  ])('%s -> %s', (ms, label) => expect(relTime(ms, now)).toBe(label));
});

describe('activity text', () => {
  const members = { p2: { name: 'Person 2' } };
  it('renders a step tick', () => expect(activityText({ type: 'step_done', uid: 'p2', title: 'Book flights' }, members)).toBe('Person 2 ticked Book flights'));
  it('unknown member = Former member (edge 21)', () => expect(activityText({ type: 'step_done', uid: 'zz', title: 'X' }, members)).toBe('Former member ticked X'));
});

describe('upcoming milestones', () => {
  it('late first with a word label (edge 23)', () => {
    const goals = [{ id: 'g', title: 'G', status: 'active', milestones: [
      { title: 'Old', month: '2027-02', done: false }, { title: 'Now', month: '2027-03', done: false }, { title: 'Far', month: '2027-08', done: false },
    ] }];
    const u = upcomingMilestones(goals, '2027-03-09');
    expect(u.map((m) => m.title)).toEqual(['Old', 'Now']);
    expect(lateLabel(u[0])).toBe('Late, from February');
  });
  it('greeting by hour', () => {
    expect(greeting(new Date(2027, 2, 9, 8, 10))).toBe('Good morning');
    expect(greeting(new Date(2027, 2, 9, 13))).toBe('Good afternoon');
    expect(greeting(new Date(2027, 2, 9, 2))).toBe('Good evening');
  });
});
