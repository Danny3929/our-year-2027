import { describe, it, expect, beforeEach } from 'vitest';

// in-memory localStorage for the demo adapter
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };

const { localAdapter: api } = await import('../../src/data/adapters/local.js');
const { setDemoDate, pickDemoDate } = await import('../../src/logic/clock.js');
const { reviewNumbers } = await import('../../src/logic/review.js');
const { goalProgress } = await import('../../src/logic/progress.js');

const once = (watch) => new Promise((r) => { const u = watch((v) => { u(); r(v); }); });
const goals = (uid) => once((cb) => api.watchGoals(uid, cb));
const family = () => once((cb) => api.watchFamily('fam-demo', cb));

beforeEach(() => { setDemoDate(pickDemoDate(new Date(2026, 11, 27))); api.reset(false); });

describe('local (demo) adapter', () => {
  it('no session until someone picks a person', async () => {
    mem.delete('oy:v1:me');
    expect(await api.init()).toBe(null);
    api.switchPerson('p2');
    expect((await api.init()).uid).toBe('p2');
  });
  it("each person only gets their own goals", async () => {
    const g1 = await goals('p1'); const g2 = await goals('p2');
    expect(g1.map((g) => g.id)).toContain('g-10k');
    expect(g2.map((g) => g.id)).not.toContain('g-10k');
  });
  it('a check-in for the current month saves; a past month is rejected (edge 3)', async () => {
    await api.saveCheckin('p1', 'g-10k', '2027-03', { status: 'on_track', mood: 4, note: '' });
    const g = (await goals('p1')).find((x) => x.id === 'g-10k');
    expect(g.checkins['2027-03'].day).toBe('2027-03-09');
    expect(g.lastCheckinDay).toBe('2027-03-09');
    await expect(api.saveCheckin('p1', 'g-10k', '2027-02', { status: 'behind' })).rejects.toThrow();
  });
  it('deleting a goal removes its check-ins from the review too (edge 13)', async () => {
    const before = reviewNumbers({ goals: await goals('p1'), today: '2027-03-09' }).checkinCount;
    await api.deleteGoal('p1', 'g-bike');
    const after = reviewNumbers({ goals: await goals('p1'), today: '2027-03-09' }).checkinCount;
    expect(before - after).toBe(2);
  });
  it('toggling a milestone moves the ring', async () => {
    await api.toggleMilestone('p1', 'g-10k', 'g-10k-m5');
    const g = (await goals('p1')).find((x) => x.id === 'g-10k');
    expect(goalProgress(g)).toBe(50);
  });
  it('joining: bad format, wrong code, full family, and joining twice is a no-op (edges 11, 12)', async () => {
    await expect(api.joinFamily('p9', 'K7M-0QX', {})).rejects.toMatchObject({ code: 'oy/bad-format' });
    await expect(api.joinFamily('p9', 'ABCDEF', {})).rejects.toMatchObject({ code: 'oy/no-code' });
    await expect(api.joinFamily('p9', 'k7m 2qx', {})).rejects.toMatchObject({ code: 'oy/full' });
    expect(await api.joinFamily('p2', 'K7M2QX', {})).toBe('fam-demo');
    expect((await family()).memberUids).toHaveLength(4);
  });
  it('after someone leaves, a newcomer can join and appears in the family', async () => {
    await api.leaveFamily('p4');
    await api.joinFamily('p9', ' k7m2qx ', { name: 'Person 4', colorIdx: 3, initial: '4' });
    const f = await family();
    expect(f.memberUids).toContain('p9');
    expect(f.memberUids).not.toContain('p4');
  });
  it('money corrections never take savings below 0 (edge 10)', async () => {
    await api.addContribution('fam-demo', 's-trip', 'p1', -1_000_000, 'oops');
    const s = (await once((cb) => api.watchShared('fam-demo', cb))).find((x) => x.id === 's-trip');
    expect(s.money.saved).toBe(0);
  });
  it('ticking a shared step records who did it and adds activity', async () => {
    await api.tickStep('fam-demo', 's-trip', (await once((cb) => api.watchShared('fam-demo', cb))).find((x) => x.id === 's-trip').steps[1].id, 'p1');
    const s = (await once((cb) => api.watchShared('fam-demo', cb))).find((x) => x.id === 's-trip');
    expect(s.steps[1].doneBy).toBe('p1');
    const act = await once((cb) => api.watchActivity('fam-demo', cb));
    expect(act[0]).toMatchObject({ uid: 'p1', type: 'step_done' });
  });
  it('habit day toggle with an explicit value is idempotent', async () => {
    await api.toggleHabitDay('p1', 'h-walk', '2027-03-09', true);
    await api.toggleHabitDay('p1', 'h-walk', '2027-03-09', true);
    let h = (await once((cb) => api.watchHabits('p1', cb))).find((x) => x.id === 'h-walk');
    expect(h.log['2027-03-09']).toBe(true);
    await api.toggleHabitDay('p1', 'h-walk', '2027-03-09', false);
    h = (await once((cb) => api.watchHabits('p1', cb))).find((x) => x.id === 'h-walk');
    expect(h.log['2027-03-09']).toBeUndefined();
  });
});
