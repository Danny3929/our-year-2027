import { describe, it, expect } from 'vitest';
import { planReminders, applyReminders, MONTHLY_BASE, GOAL_BASE } from '../../src/native/notify.js';

const prefs = (on = true, day = 1, hour = 19) => ({ reminders: { on, day, hour } });

function fakePlugin() {
  let pending = [];
  return {
    async getPending() { return { notifications: pending.map((n) => ({ id: n.id })) }; },
    async cancel({ notifications }) { const ids = new Set(notifications.map((n) => n.id)); pending = pending.filter((n) => !ids.has(n.id)); },
    async schedule({ notifications }) { pending.push(...notifications); },
    get pending() { return pending; },
  };
}

describe('planReminders', () => {
  it('reminders off -> nothing', () => {
    expect(planReminders({ prefs: prefs(false), goals: [], realNow: new Date(2026, 11, 27) })).toHaveLength(0);
  });
  it('before 2027: all 12 monthly reminders, ids 1001-1012, at day/hour local', () => {
    const p = planReminders({ prefs: prefs(true, 1, 19), goals: [], realNow: new Date(2026, 11, 27) });
    expect(p.map((n) => n.id)).toEqual([1001, 1002, 1003, 1004, 1005, 1006, 1007, 1008, 1009, 1010, 1011, 1012]);
    expect(p[0].schedule.at).toEqual(new Date(2027, 0, 1, 19, 0, 0));
    expect(p[2].title).toBe('Time for your March check-in');
    expect(p.every((n) => n.schedule.allowWhileIdle)).toBe(true);
  });
  it('only future months are scheduled (9 Mar 2027 -> April onward)', () => {
    const p = planReminders({ prefs: prefs(true, 1, 19), goals: [], realNow: new Date(2027, 2, 9, 8, 10) });
    expect(p[0].id).toBe(MONTHLY_BASE + 4);
    expect(p).toHaveLength(9);
  });
  it('the current month names the due count when its reminder is still ahead', () => {
    const p = planReminders({ prefs: prefs(true, 15, 19), goals: [], realNow: new Date(2027, 2, 9), dueCount: 2 });
    expect(p[0].id).toBe(1003);
    expect(p[0].body).toBe('2 goals are waiting. It takes a minute.');
    expect(p[1].body).toBe('Your goals are waiting. It takes a minute.');
  });
  it('after 2027 nothing is scheduled', () => {
    expect(planReminders({ prefs: prefs(), goals: [], realNow: new Date(2028, 0, 2) })).toHaveLength(0);
  });
  it('per-goal reminders use 2000 + goalIndex*12 + month and skip inactive goals', () => {
    const goals = [{ id: 'a', title: 'A', status: 'done', remind: { on: true, day: 15 } }, { id: 'b', title: 'B', status: 'active', remind: { on: true, day: 15 } }];
    const p = planReminders({ prefs: prefs(false), goals, realNow: new Date(2026, 11, 27) });
    expect(p).toHaveLength(12);
    expect(p[0].id).toBe(GOAL_BASE);
    expect(p[11].id).toBe(GOAL_BASE + 11);
    expect(p[0].extra.route).toContain('#/goal/b');
  });
});

describe('applyReminders', () => {
  it('rescheduling twice leaves exactly one pending per id (edge 22)', async () => {
    const plugin = fakePlugin();
    const plan = planReminders({ prefs: prefs(), goals: [], realNow: new Date(2026, 11, 27) });
    await applyReminders(plugin, plan);
    await applyReminders(plugin, plan);
    const ids = plugin.pending.map((n) => n.id);
    expect(ids).toHaveLength(12);
    expect(new Set(ids).size).toBe(12);
  });
  it('switching reminders off cancels ours and leaves other ids alone', async () => {
    const plugin = fakePlugin();
    await plugin.schedule({ notifications: [{ id: 5 }] });
    await applyReminders(plugin, planReminders({ prefs: prefs(), goals: [], realNow: new Date(2026, 11, 27) }));
    await applyReminders(plugin, []);
    expect(plugin.pending.map((n) => n.id)).toEqual([5]);
  });
});
