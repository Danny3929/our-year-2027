# HANDOFF: Our Year 2027

> **RULES NEED PUBLISHING.** `firestore.rules` (project root) has to be published to the live project
> `our-year-2027-ff00b` (Firebase console > Firestore > Rules: paste the file and Publish, or `firebase deploy --only firestore:rules --project our-year-2027-ff00b` after `firebase login`).
> Why: the rules tests found a hole in the live rules. `match /families/{fid}/{doc=**}` also matches the family doc itself,
> so **any member could delete the family, remove other people or change `createdBy`**. Personal goals were NOT exposed
> (those tests pass on the live file too). The fix is `/{sub}/{doc=**}` plus a narrow "leave = remove only yourself" rule.
> Everything in the app works on the live rules today; publishing only closes the hole.

_Status: in progress (updated after each slice)._

## 1. Status
| Slice | Done? | Commit |
|---|---|---|
| 0 scaffold, logic, seed, unit tests | yes | 04587af |
| 1 mockups A/B/C | yes | ef2aedc |
| 2 rules + shell + adapters + onboarding | yes (rules 22/22) | ef2aedc + next |
| 3-7 goals, check-ins, shared, habits, review | built, e2e pending | ef2aedc |
| 8 polish + screenshots | pending | |
| 9 APK + Pages | pending | |
| 10 e2e + Android | pending | |
| 11 docs | pending | |

## Found in the folder (not made by this job)
`firebase-live/` was added by the main Moss chat (03:00-03:10 local): the real project `our-year-2027-ff00b`
(Spark plan, Email/Password auth, Firestore eur3, live rules, public web config). It changed the plan:
- **Data model = the live one**, not PLAN.md section 4: `families/{fid} { name, createdBy, members:[uid], profiles:{uid:{name,color,initial,slot}}, code }`,
  `invites/{code} { familyId }`, `users/{uid}` + `users/{uid}/goals|habits` private, `families/{fid}/shared|activity` for members.
  The Firestore adapter maps this to the shape the screens use (`memberUids`, `members{name,colorIdx,initial}`, `inviteCode`, `ownerUid`).
- `src/firebase-config.js` holds the real public web config (not a secret). Real accounts are live; the demo is still one tap away
  ("Try the demo" on Welcome, or `?demo=1`).
- Owner "remove member" was cut (the rules give owners no extra powers; cut-list item 6). Rotating the invite code works for any member.

## Rules tests (proof they can fail)
- `npm run test:rules` on `firestore.rules`: **22 passed / 22**.
- Same tests on `tests/rules/open.rules` (allow-all): **17 failed / 22**.
- Same tests on the unchanged live file `firebase-live/firestore.rules`: **3 failed / 22** (remove another member, take over createdBy, delete family). All privacy tests pass there.

## Deviations from PLAN.md
- Avatar initials in the demo are the numbers 1-4 (not "P" for everyone), so avatars aren't told apart by colour alone.
- Seed ribbon for March has **5 dots, 3 done**, not 3/1: PLAN 5a missed the laptop goal's two March milestones (done early). `seed.test.js` asserts 5/3.
- Contrast test fixed two bright colours: `--success` #156B40, `--p2` #0B7A3B.
- Capacitor 8 (no android-35 platform installed; android-34/36 present).
- `firebase-tools` pinned to 14.x: the latest needs Java 25, this laptop has Java 21.
