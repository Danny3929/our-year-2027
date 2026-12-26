// Firestore rules tests (run on the emulator: npm run test:rules).
// RULES_FILE=tests/rules/open.rules swaps in allow-all rules to prove these tests can fail.
import { readFileSync } from 'node:fs';
import { describe, it, beforeAll, afterAll, beforeEach } from 'vitest';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, arrayUnion, arrayRemove, deleteField } from 'firebase/firestore';

let env;
const A = 'alice', B = 'bob', C = 'carol', D = 'dan', E = 'eve', X = 'mallory';
const FID = 'fam1';
const profile = (n, color) => ({ name: n, color, initial: n[0], slot: color + 1 });

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-our-year',
    firestore: { host: '127.0.0.1', port: 8181, rules: readFileSync(process.env.RULES_FILE || 'firestore.rules', 'utf8') },
  });
});
afterAll(async () => { await env?.cleanup(); });

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'families', FID), { name: 'Our family', createdBy: A, members: [A, B], profiles: { [A]: profile('Alice', 0), [B]: profile('Bob', 1) }, code: 'K7M2QX' });
    await setDoc(doc(db, 'invites', 'K7M2QX'), { familyId: FID });
    await setDoc(doc(db, 'users', A), { familyId: FID });
    await setDoc(doc(db, 'users', A, 'goals', 'g1'), { title: 'Private goal of Alice', category: 'health', status: 'active', checkins: { '2027-03': { status: 'on_track', mood: 4, note: 'secret note' } } });
    await setDoc(doc(db, 'users', A, 'habits', 'h1'), { title: 'Walk', cadence: 'daily', log: {} });
    await setDoc(doc(db, 'families', FID, 'shared', 's1'), { title: 'Trip', steps: [], money: { target: 100, saved: 0, currency: 'KES' } });
    await setDoc(doc(db, 'families', FID, 'activity', 'a1'), { uid: A, type: 'shared_created', at: 1 });
  });
});

const as = (uid) => env.authenticatedContext(uid).firestore();
const anon = () => env.unauthenticatedContext().firestore();

describe('personal goals are private', () => {
  it('the owner can read and write their own goal', async () => {
    await assertSucceeds(getDoc(doc(as(A), 'users', A, 'goals', 'g1')));
    await assertSucceeds(updateDoc(doc(as(A), 'users', A, 'goals', 'g1'), { title: 'Changed' }));
  });
  it('another family member cannot read my personal goal', async () => {
    await assertFails(getDoc(doc(as(B), 'users', A, 'goals', 'g1')));
  });
  it('another family member cannot list my goals', async () => {
    await assertFails(getDocs(collection(as(B), 'users', A, 'goals')));
  });
  it('another family member cannot write or delete my goal', async () => {
    await assertFails(updateDoc(doc(as(B), 'users', A, 'goals', 'g1'), { title: 'hacked' }));
    await assertFails(deleteDoc(doc(as(B), 'users', A, 'goals', 'g1')));
    await assertFails(setDoc(doc(as(B), 'users', A, 'goals', 'g2'), { title: 'planted' }));
  });
  it('a member cannot read my habits or my prefs doc', async () => {
    await assertFails(getDoc(doc(as(B), 'users', A, 'habits', 'h1')));
    await assertFails(getDoc(doc(as(B), 'users', A)));
  });
  it('signed-out users cannot read anything personal', async () => {
    await assertFails(getDoc(doc(anon(), 'users', A, 'goals', 'g1')));
  });
});

describe('family is for members only', () => {
  it('a member can read the family, shared goals and activity', async () => {
    await assertSucceeds(getDoc(doc(as(B), 'families', FID)));
    await assertSucceeds(getDocs(collection(as(B), 'families', FID, 'shared')));
    await assertSucceeds(getDocs(collection(as(B), 'families', FID, 'activity')));
  });
  it('a non-member cannot read the family', async () => {
    await assertFails(getDoc(doc(as(X), 'families', FID)));
  });
  it('a non-member cannot read or write shared goals or activity', async () => {
    await assertFails(getDocs(collection(as(X), 'families', FID, 'shared')));
    await assertFails(getDoc(doc(as(X), 'families', FID, 'shared', 's1')));
    await assertFails(setDoc(doc(as(X), 'families', FID, 'shared', 's2'), { title: 'x' }));
    await assertFails(getDocs(collection(as(X), 'families', FID, 'activity')));
  });
  it('signed-out users cannot read the family', async () => {
    await assertFails(getDoc(doc(anon(), 'families', FID)));
  });
  it('a member can tick a shared step / add money', async () => {
    await assertSucceeds(updateDoc(doc(as(B), 'families', FID, 'shared', 's1'), { 'money.saved': 50 }));
  });
});

describe('joining with a code', () => {
  it('invites can be fetched by code but never listed', async () => {
    await assertSucceeds(getDoc(doc(as(X), 'invites', 'K7M2QX')));
    await assertFails(getDocs(collection(as(X), 'invites')));
  });
  it('a newcomer can add only themselves', async () => {
    await assertSucceeds(updateDoc(doc(as(C), 'families', FID), { members: arrayUnion(C), [`profiles.${C}`]: profile('Carol', 2) }));
  });
  it('a newcomer cannot add someone else', async () => {
    await assertFails(updateDoc(doc(as(C), 'families', FID), { members: arrayUnion(E) }));
  });
  it('a newcomer cannot change the code while joining', async () => {
    await assertFails(updateDoc(doc(as(C), 'families', FID), { members: arrayUnion(C), code: 'ZZZZZZ' }));
  });
  it('a 5th person is rejected', async () => {
    await assertSucceeds(updateDoc(doc(as(C), 'families', FID), { members: arrayUnion(C) }));
    await assertSucceeds(updateDoc(doc(as(D), 'families', FID), { members: arrayUnion(D) }));
    await assertFails(updateDoc(doc(as(E), 'families', FID), { members: arrayUnion(E) }));
  });
  it('a non-member cannot make an invite for a family', async () => {
    await assertFails(setDoc(doc(as(X), 'invites', 'ABCDEF'), { familyId: FID }));
    await assertSucceeds(setDoc(doc(as(A), 'invites', 'ABCDEF'), { familyId: FID }));
  });
});

describe('membership changes', () => {
  it('a member cannot remove another member', async () => {
    await assertFails(updateDoc(doc(as(B), 'families', FID), { members: arrayRemove(A) }));
  });
  it('a member can leave (remove only themselves)', async () => {
    await assertSucceeds(updateDoc(doc(as(B), 'families', FID), { members: arrayRemove(B), [`profiles.${B}`]: deleteField() }));
  });
  it('nobody can take over createdBy', async () => {
    await assertFails(updateDoc(doc(as(B), 'families', FID), { createdBy: B }));
  });
  it('creating a family needs createdBy = me and members = [me]', async () => {
    await assertSucceeds(setDoc(doc(as(X), 'families', 'fam2'), { name: 'X', createdBy: X, members: [X], profiles: {}, code: 'QWERTY' }));
    await assertFails(setDoc(doc(as(X), 'families', 'fam3'), { name: 'X', createdBy: X, members: [X, A], profiles: {}, code: 'QWERTZ' }));
  });
  it('only the creator can delete the family', async () => {
    await assertFails(deleteDoc(doc(as(B), 'families', FID)));
    await assertSucceeds(deleteDoc(doc(as(A), 'families', FID)));
  });
});
