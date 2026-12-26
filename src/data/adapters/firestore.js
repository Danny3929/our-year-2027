// Firestore adapter. Loaded with dynamic import() only when Firebase is used, so the demo ships no Firebase.
// Data model = the LIVE published rules (firebase-live/firestore.rules):
//   users/{uid} prefs, users/{uid}/goals, users/{uid}/habits           private to uid
//   families/{fid} { name, createdBy, members:[uid], profiles:{uid:{name,color,initial,slot}}, code }
//   families/{fid}/shared/{sid}(/contributions/{cid}), families/{fid}/activity/{aid}
//   invites/{code} { familyId }
// The UI sees a normalised family: { id, name, ownerUid, memberUids, members:{uid:{name,colorIdx,initial}}, inviteCode }.
import { initializeApp } from 'firebase/app';
import {
  initializeAuth, indexedDBLocalPersistence, connectAuthEmulator, onAuthStateChanged,
  createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, signOut as fbSignOut,
} from 'firebase/auth';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, memoryLocalCache, connectFirestoreEmulator,
  doc, collection, getDoc, setDoc, addDoc, updateDoc, deleteDoc, onSnapshot, query, orderBy, limit, getDocs,
  serverTimestamp, increment, arrayUnion, arrayRemove, deleteField, runTransaction, writeBatch, FieldPath,
  terminate, clearIndexedDbPersistence,
} from 'firebase/firestore';
import { firebaseConfig } from '../../firebase-config.js';
import { canCheckIn } from '../../logic/checkins.js';
import { generateCode, normaliseCode, isValidCode } from '../../logic/invite.js';
import { today as clockToday, now as clockNow } from '../../logic/clock.js';

const EMU = import.meta.env.VITE_EMULATOR === '1' || (import.meta.env.DEV && typeof location !== 'undefined' && /[?&]emu=1/.test(location.search));

let app, auth, db;
function boot() {
  if (app) return;
  const cfg = EMU ? { apiKey: 'demo-key', authDomain: 'demo-our-year.firebaseapp.com', projectId: 'demo-our-year', appId: 'demo' } : firebaseConfig;
  app = initializeApp(cfg);
  auth = initializeAuth(app, { persistence: indexedDBLocalPersistence });
  try {
    db = initializeFirestore(app, { ignoreUndefinedProperties: true, localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  } catch (e) {
    console.warn('Offline cache unavailable, using memory cache.', e?.code || e);
    db = initializeFirestore(app, { ignoreUndefinedProperties: true, localCache: memoryLocalCache() });
  }
  if (EMU) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9199', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8181);
  }
}

const err = (code) => Object.assign(new Error(code), { code });
const ms = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : typeof t === 'number' ? t : Date.now());
const opts = { serverTimestamps: 'estimate' };
const DEFAULT_PREFS = { theme: null, reminders: { on: false, day: 1, hour: 19 }, familyId: null, profileDone: false };

function normFamily(id, d) {
  const members = {};
  for (const [uid, p] of Object.entries(d.profiles || {})) {
    members[uid] = { name: p.name, colorIdx: p.color ?? 0, initial: p.initial || (p.name || '?').slice(0, 1).toUpperCase(), slot: p.slot ?? null };
  }
  return { id, name: d.name, ownerUid: d.createdBy, memberUids: d.members || [], members, inviteCode: d.code };
}
const toProfile = (m) => ({ name: m.name, color: m.colorIdx ?? 0, initial: m.initial || '', slot: m.slot ?? null });

let goalCache = new Map();
let sharedCache = new Map();
let pendingCb = null;

function watchCol(ref, cb, onDenied, map = (d) => ({ id: d.id, ...d.data(opts) })) {
  return onSnapshot(ref, { includeMetadataChanges: true }, (snap) => {
    pendingCb?.(snap.metadata.hasPendingWrites);
    cb(snap.docs.map(map));
  }, (e) => { console.warn('listener', e.code); if (e.code === 'permission-denied') onDenied?.(); });
}

function activityDoc(fid, uid, type, extra) {
  return [doc(collection(db, 'families', fid, 'activity')), { uid, type, at: serverTimestamp(), ...extra }];
}

export const firestoreAdapter = {
  mode: 'firebase',
  emulator: EMU,

  // ---- session ----
  async init() {
    boot();
    await auth.authStateReady();
    const u = auth.currentUser;
    return u ? { uid: u.uid, email: u.email } : null;
  },
  onAuth(cb) { boot(); return onAuthStateChanged(auth, (u) => cb(u ? { uid: u.uid, email: u.email } : null)); },
  onPending(cb) { pendingCb = cb; },
  async signUp(email, password) {
    boot();
    const c = await createUserWithEmailAndPassword(auth, email, password);
    await setDoc(doc(db, 'users', c.user.uid), { ...DEFAULT_PREFS, createdAt: serverTimestamp() }, { merge: true });
    return { uid: c.user.uid, email: c.user.email };
  },
  async signIn(email, password) {
    boot();
    const c = await signInWithEmailAndPassword(auth, email, password);
    return { uid: c.user.uid, email: c.user.email };
  },
  async resetPassword(email) { boot(); await sendPasswordResetEmail(auth, email); },
  async signOut() {
    await fbSignOut(auth);
    try { await terminate(db); await clearIndexedDbPersistence(db); } catch (e) { console.warn('cache clear', e?.code || e); }
  },

  // ---- prefs ----
  watchPrefs(uid, cb) {
    return onSnapshot(doc(db, 'users', uid), (s) => cb({ ...DEFAULT_PREFS, ...(s.data() || {}) }), (e) => console.warn('prefs', e.code));
  },
  async setPrefs(uid, patch) { await setDoc(doc(db, 'users', uid), patch, { merge: true }); },

  // ---- goals (check-ins live inside the goal doc) ----
  watchGoals(uid, cb) {
    return watchCol(collection(db, 'users', uid, 'goals'), (goals) => {
      goalCache = new Map(goals.map((g) => [g.id, g]));
      cb(goals);
    });
  },
  async saveGoal(uid, goal) {
    const { id, checkins, createdAt, updatedAt, ...rest } = structuredClone(goal);
    if (!id) {
      const ref = doc(collection(db, 'users', uid, 'goals'));
      setDoc(ref, { ...rest, checkins: {}, lastCheckinDay: null, createdDay: clockToday(), createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      return ref.id;
    }
    await updateDoc(doc(db, 'users', uid, 'goals', id), { ...rest, updatedAt: serverTimestamp() });
    return id;
  },
  async deleteGoal(uid, id) { await deleteDoc(doc(db, 'users', uid, 'goals', id)); },
  async saveCheckin(uid, goalId, mk, entry) {
    const t = clockToday();
    if (!canCheckIn(mk, t)) throw new Error('Only this month can be checked in.');
    const ref = doc(db, 'users', uid, 'goals', goalId);
    // not awaited: with offline persistence the write is queued and the listener updates instantly
    updateDoc(ref, new FieldPath('checkins', mk), { ...entry, day: t }, 'lastCheckinDay', t, 'updatedAt', serverTimestamp())
      .catch((e) => console.warn('checkin', e.code));
  },
  async toggleMilestone(uid, goalId, mid) {
    const g = goalCache.get(goalId);
    if (!g) return;
    const milestones = g.milestones.map((m) => (m.id === mid ? { ...m, done: !m.done, doneDay: !m.done ? clockToday() : null } : m));
    updateDoc(doc(db, 'users', uid, 'goals', goalId), { milestones, updatedAt: serverTimestamp() }).catch((e) => console.warn('ms', e.code));
  },

  // ---- habits ----
  watchHabits(uid, cb) { return watchCol(collection(db, 'users', uid, 'habits'), cb); },
  async saveHabit(uid, habit) {
    const { id, log, ...rest } = structuredClone(habit);
    if (!id) {
      const ref = doc(collection(db, 'users', uid, 'habits'));
      setDoc(ref, { ...rest, log: {}, archived: false, createdDay: clockToday() });
      return ref.id;
    }
    await updateDoc(doc(db, 'users', uid, 'habits', id), rest);
    return id;
  },
  async deleteHabit(uid, id) { await deleteDoc(doc(db, 'users', uid, 'habits', id)); },
  async toggleHabitDay(uid, hid, day, on) {
    updateDoc(doc(db, 'users', uid, 'habits', hid), new FieldPath('log', day), on ? true : deleteField()).catch((e) => console.warn('habit', e.code));
  },

  // ---- family ----
  watchFamily(fid, cb, onDenied) {
    return onSnapshot(doc(db, 'families', fid), (s) => {
      if (!s.exists()) { onDenied?.(); return; }
      cb(normFamily(s.id, s.data()));
    }, (e) => { if (e.code === 'permission-denied') onDenied?.(); });
  },
  watchShared(fid, cb, onDenied) {
    return watchCol(collection(db, 'families', fid, 'shared'), (list) => { sharedCache = new Map(list.map((x) => [x.id, x])); cb(list); }, onDenied);
  },
  watchActivity(fid, cb, onDenied) {
    return watchCol(query(collection(db, 'families', fid, 'activity'), orderBy('at', 'desc'), limit(50)), cb, onDenied,
      (d) => { const x = d.data(opts); return { id: d.id, ...x, at: ms(x.at) }; });
  },
  async listContributions(fid, sid) {
    const snap = await getDocs(collection(db, 'families', fid, 'shared', sid, 'contributions'));
    return snap.docs.map((d) => { const x = d.data(opts); return { id: d.id, ...x, at: ms(x.at) }; });
  },

  async createFamily(uid, name, member) {
    let code = null;
    for (let i = 0; i < 5 && !code; i++) {
      const c = generateCode();
      const s = await getDoc(doc(db, 'invites', c));
      if (!s.exists()) code = c;
    }
    if (!code) throw err('oy/code-collision');
    const famRef = doc(collection(db, 'families'));
    // sequential on purpose: the invite rule checks membership of the family that must already exist
    await setDoc(famRef, { name, createdBy: uid, members: [uid], profiles: { [uid]: toProfile({ ...member, slot: 1 }) }, code, createdAt: serverTimestamp() });
    await setDoc(doc(db, 'invites', code), { familyId: famRef.id });
    await setDoc(doc(db, 'users', uid), { familyId: famRef.id }, { merge: true });
    return famRef.id;
  },
  async joinFamily(uid, rawCode, member) {
    const code = normaliseCode(rawCode);
    if (!isValidCode(code)) throw err('oy/bad-format');
    if (typeof navigator !== 'undefined' && navigator.onLine === false) throw err('oy/offline');
    const inv = await getDoc(doc(db, 'invites', code));
    if (!inv.exists()) throw err('oy/no-code');
    const fid = inv.data().familyId;
    const famRef = doc(db, 'families', fid);
    try {
      await updateDoc(famRef, { members: arrayUnion(uid), [`profiles.${uid}`]: toProfile(member) });
    } catch (e) {
      if (e.code === 'permission-denied') throw err('oy/full');
      throw e;
    }
    // now we can read the family: give the newcomer "Person N" and the first free colour
    const fam = (await getDoc(famRef)).data();
    const n = fam.members.indexOf(uid) + 1;
    const used = new Set(Object.entries(fam.profiles).filter(([k]) => k !== uid).map(([, p]) => p.color));
    let color = 0; while (used.has(color)) color++;
    await updateDoc(famRef, { [`profiles.${uid}`]: { name: member.name || `Person ${n}`, color: member.colorIdx ?? color, initial: member.initial || String(n), slot: n } });
    const [aref, adata] = activityDoc(fid, uid, 'member_joined', {});
    await setDoc(aref, adata);
    await setDoc(doc(db, 'users', uid), { familyId: fid }, { merge: true });
    return fid;
  },
  async leaveFamily(uid, fid) {
    const famRef = doc(db, 'families', fid);
    const fam = (await getDoc(famRef)).data();
    // prefs first: the family listeners detach before the rules start denying them (no 'removed' notice)
    await setDoc(doc(db, 'users', uid), { familyId: null, profileDone: false }, { merge: true });
    if (fam.members.length === 1 && fam.createdBy === uid) {
      try { await deleteDoc(doc(db, 'invites', fam.code)); } catch { /* ignore */ }
      await deleteDoc(famRef);
    } else {
      const [aref, adata] = activityDoc(fid, uid, 'member_left', {});
      await setDoc(aref, adata);
      await updateDoc(famRef, { members: arrayRemove(uid), [`profiles.${uid}`]: deleteField() }); // needs the ADDED rule
    }
    await setDoc(doc(db, 'users', uid), { familyId: null, profileDone: false }, { merge: true });
  },
  async updateMember(fid, uid, patch) {
    const up = {};
    if ('name' in patch) up[`profiles.${uid}.name`] = patch.name;
    if ('colorIdx' in patch) up[`profiles.${uid}.color`] = patch.colorIdx;
    if ('initial' in patch) up[`profiles.${uid}.initial`] = patch.initial;
    await updateDoc(doc(db, 'families', fid), up);
  },
  async renameFamily(fid, name) { await updateDoc(doc(db, 'families', fid), { name }); },
  async rotateCode(fid, oldCode) {
    let code = null;
    for (let i = 0; i < 5 && !code; i++) { const c = generateCode(); if (!(await getDoc(doc(db, 'invites', c))).exists()) code = c; }
    if (!code) throw err('oy/code-collision');
    await setDoc(doc(db, 'invites', code), { familyId: fid });
    await updateDoc(doc(db, 'families', fid), { code });
    if (oldCode) { try { await deleteDoc(doc(db, 'invites', oldCode)); } catch { /* ignore */ } }
  },

  // ---- shared goals ----
  async saveShared(fid, uid, sg) {
    const { id, updatedAt, ...rest } = structuredClone(sg);
    const b = writeBatch(db);
    let sid = id;
    if (!sid) {
      const ref = doc(collection(db, 'families', fid, 'shared'));
      sid = ref.id;
      b.set(ref, { ...rest, status: rest.status || 'active', createdBy: uid, updatedBy: uid, updatedAt: serverTimestamp() });
      const [a, ad] = activityDoc(fid, uid, 'shared_created', { sharedId: sid, title: rest.title });
      b.set(a, ad);
    } else {
      const was = sharedCache.get(sid);
      b.update(doc(db, 'families', fid, 'shared', sid), { ...rest, updatedBy: uid, updatedAt: serverTimestamp() });
      if (was && was.status !== 'done' && rest.status === 'done') { const [a, ad] = activityDoc(fid, uid, 'shared_done', { sharedId: sid, title: rest.title }); b.set(a, ad); }
    }
    b.commit().catch((e) => console.warn('shared', e.code));
    return sid;
  },
  async deleteShared(fid, sid) { await deleteDoc(doc(db, 'families', fid, 'shared', sid)); },
  async tickStep(fid, sid, stepId, uid) {
    const ref = doc(db, 'families', fid, 'shared', sid);
    const flip = (steps) => {
      let title = '', done = false;
      const next = steps.map((st) => {
        if (st.id !== stepId) return st;
        done = !st.done; title = st.title;
        return { ...st, done, doneBy: done ? uid : null, doneAt: done ? clockNow().getTime() : null };
      });
      return { next, title, done };
    };
    if (typeof navigator === 'undefined' || navigator.onLine !== false) {
      // transaction: two phones ticking different steps keep both ticks
      await runTransaction(db, async (tx) => {
        const s = await tx.get(ref);
        const { next, title, done } = flip(s.data().steps || []);
        tx.update(ref, { steps: next, updatedBy: uid, updatedAt: serverTimestamp() });
        const [a, ad] = activityDoc(fid, uid, done ? 'step_done' : 'step_undone', { sharedId: sid, title });
        tx.set(a, ad);
      });
      return { offline: false };
    }
    const { next, title, done } = flip(sharedCache.get(sid)?.steps || []);
    const b = writeBatch(db);
    b.update(ref, { steps: next, updatedBy: uid, updatedAt: serverTimestamp() });
    const [a, ad] = activityDoc(fid, uid, done ? 'step_done' : 'step_undone', { sharedId: sid, title });
    b.set(a, ad);
    b.commit().catch((e) => console.warn('step', e.code));
    return { offline: true };
  },
  async addContribution(fid, sid, uid, amount, note) {
    const s = sharedCache.get(sid);
    if (!s?.money) return;
    const amt = Math.max(-s.money.saved, amount); // saved never goes below 0
    const b = writeBatch(db);
    b.update(doc(db, 'families', fid, 'shared', sid), { 'money.saved': increment(amt), updatedBy: uid, updatedAt: serverTimestamp() });
    b.set(doc(collection(db, 'families', fid, 'shared', sid, 'contributions')), { uid, amount: amt, note: note || '', at: serverTimestamp() });
    const [a, ad] = activityDoc(fid, uid, 'money_added', { sharedId: sid, goalTitle: s.title, amount: amt, currency: s.money.currency });
    b.set(a, ad);
    b.commit().catch((e) => console.warn('money', e.code));
  },
};
