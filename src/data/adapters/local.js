// Demo adapter: the whole family lives in localStorage on this device. Same shapes as Firestore.
import { buildSeed, buildEmptySeed } from '../seed.js';
import { canCheckIn } from '../../logic/checkins.js';
import { monthKey } from '../../logic/dates.js';
import { generateCode, normaliseCode, isValidCode } from '../../logic/invite.js';
import { today as clockToday, now } from '../../logic/clock.js';

const KEY = 'oy:v1:data';
const ME = 'oy:v1:me';
let mem = null;
const watchers = new Set();

function storage() {
  try { return globalThis.localStorage; } catch { return null; }
}

function load() {
  if (mem) return mem;
  const raw = storage()?.getItem(KEY);
  mem = raw ? JSON.parse(raw) : buildSeed();
  if (!raw) save();
  return mem;
}
function save() { storage()?.setItem(KEY, JSON.stringify(mem)); }
function emit() { save(); for (const w of watchers) w(); }
const uidGen = (p) => `${p}-${Date.now().toString(36)}${Math.floor(performance.now() * 1000 % 1e6).toString(36)}`;
const clone = (x) => JSON.parse(JSON.stringify(x));

function user(uid) {
  const d = load();
  d.users[uid] = d.users[uid] || { prefs: { theme: null, reminders: { on: false, day: 1, hour: 19 } }, goals: [], habits: [] };
  return d.users[uid];
}

function watch(fn) {
  const run = () => fn();
  watchers.add(run);
  queueMicrotask(run);
  return () => watchers.delete(run);
}

function activity(uid, type, extra) {
  const d = load();
  d.activity.unshift({ id: uidGen('a'), uid, type, at: now().getTime(), ...extra });
  d.activity = d.activity.slice(0, 200);
}

export const localAdapter = {
  mode: 'demo',

  // ---- session (demo: you are one of the 4 people) ----
  async init() {
    load();
    const uid = storage()?.getItem(ME);
    return uid ? { uid, email: null } : null;
  },
  switchPerson(uid) { storage()?.setItem(ME, uid); },
  async signUp() { throw Object.assign(new Error('demo'), { code: 'oy/demo' }); },
  async signIn() { throw Object.assign(new Error('demo'), { code: 'oy/demo' }); },
  async resetPassword() { throw Object.assign(new Error('demo'), { code: 'oy/demo' }); },
  onPending() {},
  async signOut() { storage()?.removeItem(ME); },
  reset(empty = false) { mem = empty ? buildEmptySeed() : buildSeed(); emit(); },

  // ---- prefs ----
  watchPrefs(uid, cb) {
    return watch(() => {
      const d = load();
      const inFam = d.family && d.family.memberUids.includes(uid);
      cb({ profileDone: !!inFam, ...clone(user(uid).prefs), familyId: inFam ? d.family.id : null });
    });
  },
  async setPrefs(uid, patch) { Object.assign(user(uid).prefs, patch); emit(); },

  // ---- goals ----
  watchGoals(uid, cb) { return watch(() => cb(clone(user(uid).goals))); },
  async saveGoal(uid, goal) {
    const u = user(uid);
    const g = clone(goal);
    g.updatedAt = Date.now();
    if (!g.id) {
      g.id = uidGen('g');
      g.createdAt = Date.now();
      g.createdDay = clockToday();
      g.checkins = g.checkins || {};
      g.lastCheckinDay = null;
    }
    const i = u.goals.findIndex((x) => x.id === g.id);
    if (i >= 0) u.goals[i] = { ...u.goals[i], ...g }; else u.goals.push(g);
    emit();
    return g.id;
  },
  async deleteGoal(uid, id) { const u = user(uid); u.goals = u.goals.filter((g) => g.id !== id); emit(); },
  async saveCheckin(uid, goalId, mk, entry) {
    const t = clockToday();
    if (!canCheckIn(mk, t)) throw new Error('Only this month can be checked in.');
    const g = user(uid).goals.find((x) => x.id === goalId);
    if (!g) throw new Error('Goal not found');
    g.checkins = g.checkins || {};
    g.checkins[mk] = { ...entry, day: t };
    g.lastCheckinDay = t;
    emit();
  },
  async toggleMilestone(uid, goalId, mid) {
    const g = user(uid).goals.find((x) => x.id === goalId);
    const m = g?.milestones.find((x) => x.id === mid);
    if (!m) return;
    m.done = !m.done;
    m.doneDay = m.done ? clockToday() : null;
    emit();
  },

  // ---- habits ----
  watchHabits(uid, cb) { return watch(() => cb(clone(user(uid).habits))); },
  async saveHabit(uid, habit) {
    const u = user(uid);
    const hb = clone(habit);
    if (!hb.id) { hb.id = uidGen('h'); hb.createdDay = clockToday(); hb.log = {}; hb.archived = false; }
    const i = u.habits.findIndex((x) => x.id === hb.id);
    if (i >= 0) u.habits[i] = { ...u.habits[i], ...hb }; else u.habits.push(hb);
    emit();
    return hb.id;
  },
  async deleteHabit(uid, id) { const u = user(uid); u.habits = u.habits.filter((x) => x.id !== id); emit(); },
  async toggleHabitDay(uid, hid, day, on) {
    const hb = user(uid).habits.find((x) => x.id === hid);
    if (!hb) return;
    hb.log = hb.log || {};
    const next = on === undefined ? !hb.log[day] : on;
    if (next) hb.log[day] = true; else delete hb.log[day];
    emit();
  },

  // ---- family ----
  watchFamily(fid, cb) { return watch(() => { const d = load(); if (d.family?.id === fid) cb(clone(d.family)); }); },
  watchShared(fid, cb) { return watch(() => cb(clone(load().shared))); },
  watchActivity(fid, cb) { return watch(() => cb(clone(load().activity.slice(0, 50)))); },
  async listContributions(fid, sid) { return clone(load().contributions[sid] || []); },

  async createFamily(uid, name, member) {
    const d = load();
    user(uid).prefs.profileDone = false;
    d.family = { id: uidGen('fam'), name, ownerUid: uid, memberUids: [uid], members: { [uid]: member }, inviteCode: generateCode(), createdAt: Date.now() };
    emit();
    return d.family.id;
  },
  async joinFamily(uid, rawCode, member) {
    const code = normaliseCode(rawCode);
    if (!isValidCode(code)) throw Object.assign(new Error('format'), { code: 'oy/bad-format' });
    const d = load();
    if (!d.family || d.family.inviteCode !== code) throw Object.assign(new Error('not found'), { code: 'oy/no-code' });
    if (d.family.memberUids.includes(uid)) return d.family.id; // joining twice is a no-op
    if (d.family.memberUids.length >= 4) throw Object.assign(new Error('full'), { code: 'oy/full' });
    user(uid).prefs.profileDone = false;
    d.family.memberUids.push(uid);
    d.family.members[uid] = member;
    activity(uid, 'member_joined', {});
    emit();
    return d.family.id;
  },
  async leaveFamily(uid) {
    user(uid).prefs.profileDone = false;
    const d = load();
    if (!d.family) return;
    d.family.memberUids = d.family.memberUids.filter((x) => x !== uid);
    delete d.family.members[uid];
    if (d.family.ownerUid === uid && d.family.memberUids.length) d.family.ownerUid = d.family.memberUids[0];
    if (!d.family.memberUids.length) d.family = null;
    emit();
  },
  async updateMember(fid, uid, patch) {
    const d = load();
    d.family.members[uid] = { ...d.family.members[uid], ...patch };
    emit();
  },
  async renameFamily(fid, name) { load().family.name = name; emit(); },
  async rotateCode(fid, _old) { load().family.inviteCode = generateCode(); emit(); },
  async removeMember(fid, uid) { return this.leaveFamily(uid); },

  // ---- shared goals ----
  async saveShared(fid, uid, sg) {
    const d = load();
    const s = clone(sg);
    s.updatedAt = Date.now(); s.updatedBy = uid;
    if (!s.id) {
      s.id = uidGen('s'); s.createdBy = uid; s.status = s.status || 'active';
      d.shared.push(s);
      activity(uid, 'shared_created', { sharedId: s.id, title: s.title });
    } else {
      const i = d.shared.findIndex((x) => x.id === s.id);
      const was = d.shared[i];
      d.shared[i] = { ...was, ...s };
      if (was.status !== 'done' && s.status === 'done') activity(uid, 'shared_done', { sharedId: s.id, title: s.title });
    }
    emit();
    return s.id;
  },
  async deleteShared(fid, sid) { const d = load(); d.shared = d.shared.filter((x) => x.id !== sid); emit(); },
  async tickStep(fid, sid, stepId, uid) {
    const d = load();
    const s = d.shared.find((x) => x.id === sid);
    const st = s?.steps.find((x) => x.id === stepId);
    if (!st) return;
    st.done = !st.done;
    st.doneBy = st.done ? uid : null;
    st.doneAt = st.done ? now().getTime() : null;
    s.updatedAt = Date.now(); s.updatedBy = uid;
    activity(uid, st.done ? 'step_done' : 'step_undone', { sharedId: sid, title: st.title });
    emit();
  },
  async addContribution(fid, sid, uid, amount, note) {
    const d = load();
    const s = d.shared.find((x) => x.id === sid);
    if (!s?.money) return;
    s.money.saved = Math.max(0, s.money.saved + amount);
    (d.contributions[sid] = d.contributions[sid] || []).push({ id: uidGen('c'), uid, amount, note, at: now().getTime() });
    activity(uid, 'money_added', { sharedId: sid, goalTitle: s.title, amount, currency: s.money.currency });
    emit();
  },
};

export { monthKey };
