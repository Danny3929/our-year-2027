import { describe, it, expect } from 'vitest';
import { goalProgress, sharedProgress, moneyPercent, moneyOver, familyProgress } from '../../src/logic/progress.js';

const msList = (done, total) => Array.from({ length: total }, (_, i) => ({ id: String(i), title: 'x', month: '2027-01', done: i < done }));
const shared = (saved, target, done, total) => ({
  status: 'active',
  money: target === null ? null : { saved, target, currency: 'KES' },
  steps: Array.from({ length: total }, (_, i) => ({ done: i < done })),
});

describe('goal progress', () => {
  it('milestones decide', () => expect(goalProgress({ status: 'active', milestones: msList(3, 10) })).toBe(30));
  it('no milestones, no check-ins = 0', () => expect(goalProgress({ status: 'active', milestones: [] })).toBe(0));
  it('no milestones, last check-in on track = 50', () => expect(goalProgress({ status: 'active', checkins: { '2027-01': { status: 'behind' }, '2027-02': { status: 'on_track' } } })).toBe(50));
  it('behind = 25, done check-in = 100', () => {
    expect(goalProgress({ status: 'active', checkins: { '2027-02': { status: 'behind' } } })).toBe(25);
    expect(goalProgress({ status: 'active', checkins: { '2027-02': { status: 'done' } } })).toBe(100);
  });
  it('done status wins over undone milestones', () => expect(goalProgress({ status: 'done', milestones: msList(2, 10) })).toBe(100));
});

describe('shared progress (round once at the end)', () => {
  it('money only', () => expect(sharedProgress(shared(38000, 120000, 0, 0))).toBe(32));
  it('over target', () => {
    const s = shared(125000, 120000, 0, 0);
    expect(sharedProgress(s)).toBe(100);
    expect(moneyOver(s)).toBe(5000);
  });
  it('target 0 does not divide by zero', () => expect(sharedProgress({ status: 'active', money: { saved: 10, target: 0 }, steps: [] })).toBe(0));
  it('trip: money 31.67 + steps 33.33 -> 33', () => {
    const s = shared(38000, 120000, 1, 3);
    expect(sharedProgress(s)).toBe(33);
    expect(moneyPercent(s)).toBe(32);
  });
  it('catches early rounding: 51,000/120,000 + 1/2 -> 46 (not 47)', () => expect(sharedProgress(shared(51000, 120000, 1, 2))).toBe(46));
  it('steps only', () => expect(sharedProgress(shared(0, null, 2, 5))).toBe(40));
  it('neither -> 0', () => expect(sharedProgress({ status: 'active', money: null, steps: [] })).toBe(0));
  it('done status -> 100', () => expect(sharedProgress({ ...shared(0, 100, 0, 3), status: 'done' })).toBe(100));
  it('family overall averages unrounded parts', () => {
    expect(familyProgress([shared(38000, 120000, 1, 3), shared(0, null, 2, 5)])).toBe(36); // (32.5 + 40) / 2 = 36.25
  });
});
