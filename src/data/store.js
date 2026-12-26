// App state + one data adapter (local demo or Firestore). Screens read `store.state` and call `store.api.*`.
// Screens never import Firebase.

const listeners = new Set();

export const store = {
  state: {
    mode: 'demo',          // 'demo' | 'firebase'
    ready: false,
    user: null,            // { uid, email }
    prefs: { theme: null, reminders: { on: false, day: 1, hour: 19 } },
    family: null,          // family doc
    goals: [], habits: [], shared: [], activity: [],
    loaded: { goals: false, habits: false, family: false, shared: false, activity: false },
    online: typeof navigator === 'undefined' ? true : navigator.onLine,
    pending: false,
    removedFrom: null,     // family name if we were removed (edge 27)
    prefsLoaded: false,
    offlinePill: false,
  },
  api: null,
  set(patch) {
    Object.assign(this.state, patch);
    for (const fn of listeners) fn(this.state);
  },
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  me() {
    const s = this.state;
    return s.family?.members?.[s.user?.uid] || null;
  },
};

let unsubs = [];

/** (Re)attach watchers for the signed-in user + family. */
export function attach(api) {
  for (const u of unsubs) try { u(); } catch { /* ignore */ }
  unsubs = [];
  const st = store.state;
  if (!st.user) return;
  const uid = st.user.uid;
  unsubs.push(api.watchPrefs(uid, (prefs) => {
    const familyChanged = (prefs.familyId || null) !== (store.state.prefs.familyId || null);
    store.set({ prefs: { ...store.state.prefs, ...prefs }, prefsLoaded: true });
    if (familyChanged) attachFamily(api, prefs.familyId || null);
  }));
  unsubs.push(api.watchGoals(uid, (goals) => store.set({ goals, loaded: { ...store.state.loaded, goals: true } })));
  unsubs.push(api.watchHabits(uid, (habits) => store.set({ habits, loaded: { ...store.state.loaded, habits: true } })));
  attachFamily(api, st.prefs.familyId || null);
}

let famUnsubs = [];
function attachFamily(api, fid) {
  for (const u of famUnsubs) try { u(); } catch { /* ignore */ }
  famUnsubs = [];
  if (!fid) { store.set({ family: null, shared: [], activity: [], loaded: { ...store.state.loaded, family: true, shared: true, activity: true } }); return; }
  const onDenied = () => {
    const name = store.state.family?.name || 'the family';
    store.set({ family: null, shared: [], activity: [], removedFrom: name });
    const uid = store.state.user?.uid;
    if (uid) Promise.resolve(api.setPrefs(uid, { familyId: null, profileDone: false })).catch(() => {});
  };
  famUnsubs.push(api.watchFamily(fid, (family) => store.set({ family, loaded: { ...store.state.loaded, family: true } }), onDenied));
  famUnsubs.push(api.watchShared(fid, (shared) => store.set({ shared, loaded: { ...store.state.loaded, shared: true } }), onDenied));
  famUnsubs.push(api.watchActivity(fid, (activity) => store.set({ activity, loaded: { ...store.state.loaded, activity: true } }), onDenied));
}

export function detachAll() {
  for (const u of [...unsubs, ...famUnsubs]) try { u(); } catch { /* ignore */ }
  unsubs = []; famUnsubs = [];
}
