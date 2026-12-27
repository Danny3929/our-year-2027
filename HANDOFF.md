# HANDOFF: Our Year 2027

> **RULES NEED PUBLISHING.** Publish the project-root `firestore.rules` to the live project `our-year-2027-ff00b`
> (Firebase console > Firestore Database > Rules: paste the file, Publish. Or `npx firebase login` then
> `npx firebase deploy --only firestore:rules --project our-year-2027-ff00b`).
> Why: the rules tests found a hole in the live rules. `match /families/{fid}/{doc=**}` also matches the family doc
> itself (rules v2), so **any member could delete the family, remove other people or change `createdBy`**.
> Personal goals were never exposed (all privacy tests pass on the live file too). The fix is `/{sub}/{doc=**}` plus
> a narrow rule "a member may remove only themselves" (Leave family). The app works on the live rules today;
> publishing closes the hole and keeps Leave working after it.

## 1. Status (slices from PLAN.md section 7)
| Slice | Done? | Commit |
|---|---|---|
| 0 scaffold, logic, demo seed, unit tests | yes | 6984660 |
| 1 mockups A/B/C (real Home, 3 themes) | yes | 4ab1ad3 |
| 2 rules first, shell, adapters, onboarding | yes | 4ab1ad3, b13002f |
| 3 goals + milestones | yes | 4ab1ad3 |
| 4 check-ins + Android reminders | yes | 4ab1ad3, 7474b0f |
| 5 shared goals (money + steps + activity) | yes | 4ab1ad3 |
| 6 habits + streaks | yes | 4ab1ad3 |
| 7 Year in Review | yes | 4ab1ad3 |
| 8 polish + screenshots + axe | yes | b13002f, 7474b0f, 7e9254d |
| 9 APK + Pages | yes | 5af1094, site live |
| 10 e2e + Android | e2e yes; Android smoke test **skipped** (emulator busy, see 9) | 7e9254d |
| 11 docs | yes | last commit |
| extra: share summary + 320 px chip fix | yes | c8bfb09, 070f599 |
| extra: Habits first-use hint, desktop side-nav centring, desktop side padding | yes | c079cf3, b8399b7, 3d1332c |

## 2. What it is
"Our Year 2027": a family planner for 4 people. Private goals with monthly steps and a progress ring, monthly
check-ins (status, mood, note) with Android reminders, shared family goals (savings tracker + steps + live activity
feed), habits with streaks, a Year in Review, and a Home that shows what needs you this month. One codebase:
website on GitHub Pages and an Android APK (Capacitor 8). Firebase Auth (email + password) + Firestore, plus a
demo mode that lives only on the device.

## 3. How it works (plain words)
- Screens (`src/screens/*`) only read `store.state` and call `store.api.*`. They never touch Firebase.
- `store.api` is one of two adapters with the same methods: `adapters/local.js` (demo, localStorage, seeded family)
  or `adapters/firestore.js` (real accounts, loaded on demand so the demo ships no Firebase code).
- Personal data: `users/{uid}` (prefs), `users/{uid}/goals`, `users/{uid}/habits`. Only that uid can read or write them
  (rules). Check-ins live **inside** the goal doc as a map by month, so one listener gives Home, rings and Review
  everything with no queries in loops.
- Family data: `families/{fid}` (name, members list, profiles, invite code), `families/{fid}/shared/*` (+ contributions),
  `families/{fid}/activity/*`. Only members can read them. `invites/{CODE}` lets a newcomer find the family by code
  (fetch by exact code only, listing is denied).
- Steps on shared goals are ticked in a transaction (two phones ticking different steps keep both); money uses
  `increment()` so it is safe offline.
- Firestore offline cache (IndexedDB) + a small service worker for the website = works offline after one visit.
- All dates are local day keys ("2027-03-09"); weeks start Monday; nothing is due before 1 Jan 2027 ("Getting ready").
- Android: back button closes sheets first, status bar follows the theme, monthly reminders ids 1001-1012 at the
  chosen day/hour (cancel-then-schedule on every change and on resume), optional per-goal reminders on the 15th.

## 4. Run
- `npm install` (Node 22+, Java 21 for the emulators).
- `npm run dev` -> http://127.0.0.1:5173 (real accounts against the live project, or "Try the demo").
  Handy URLs: `/?demo=1` (demo as Person 1), `&as=p2` (another person), `&reset=1` (fresh seed), `&theme=luxe|bright|journal`.
- `npm run emu` + `npm run dev:emu` -> the same app against local emulators (auth 9199, firestore 8181, project
  `demo-our-year`, never touches real Firebase).
- Demo-only helpers in the browser console: `__oyDemo.setDate('2026-12-29')`, `__oyDemo.empty()`, `__oyDemo.reset()`,
  `__oyDemo.switchPerson('p3')`. Emulator builds also have `__oyTest` (never in normal builds: the deploy script fails if it appears in `dist/`).

## 5. Test (latest real results)
| Command | Result | Proved it can fail |
|---|---|---|
| `npm test` (unit + contrast) | **222 passed / 222** (10 files) | first run had 3 real failures: 2 contrast pairs + a wrong number in PLAN 5a (fixed) |
| `npm run test:rules` | **22 passed / 22** | `RULES_FILE=tests/rules/open.rules`: 17 failed; live file `firebase-live/firestore.rules`: 3 failed (the hole above) |
| `npm run test:e2e` | **18 passed / 0 failed**, run twice in a row | caught 4 real bugs while being written (auth button label crash, a route race after profile setup, double session attach, leave-family order) |
| `npm run shots` (41 screens x themes + axe-core) | **0 serious/critical axe violations** | first run found 15 (aria on non-buttons, label mismatches, faded rows, focusable inside aria-hidden), all fixed |
| offline check (built site, Chrome offline after one visit) | Home renders offline | n/a |

E2E steps (2 people in 2 separate browser contexts): A signs up and starts a family; A makes a private goal; B signs up
and joins with the code typed lowercase with a space; **B's goal list and store hold none of A's goals and A's goal URL is
"not found" for B**; A creates a shared goal, **B sees it, B's tick appears on A's screen "by Person 2"**, B's money
reaches A; **A's check-in survives a reload**; **a habit ticked on 9 and 10 March shows "2 days"** and a missed day
resets it; B leaves, A's list updates; after sign-out, B signing in on A's browser gets none of A's data.

## 6. Build and deploy
- Website: `npm run deploy:pages` (builds, checks `__oyTest` is absent, pushes `dist/` to `gh-pages`, enables Pages).
  Live: https://danny3929.github.io/our-year-2027/ . Repo: https://github.com/Danny3929/our-year-2027 (public).
- APK: `npm run apk` -> `C:\Users\hp\.openclaw\moss-files\our-year-2027.apk` (5.4 MB, debug, signed with
  `~/.android/debug.keystore`, apksigner verified: CN=Android Debug, SHA-256 fb2d8bcf...0739e0). Portrait only.
- Icons/splash: `npm run icons` (renders the month-grid mark from the default theme), then `npm run apk`.
- Change the default look: edit `DEFAULT_THEME` in `src/styles/theme.js` (journal | luxe | bright), then
  `npm run icons && npm run apk && npm run deploy:pages`. Also update the two `#F6F1E7` values in `capacitor.config.json` and `index.html` if you pick Luxe.

## 7. Real Firebase (already connected)
`src/firebase-config.js` holds the live project's public web config (copied from `firebase-live/`, which the main Moss
chat set up at 03:00-03:10). Email/Password sign-in is on. Left for Dan:
1. Publish `firestore.rules` (top of this file).
2. Firebase console > Authentication > Settings > Authorized domains: make sure `danny3929.github.io` is listed
   (needed for password-reset links; sign-in itself works from any origin).
3. Optional: App Check, email verification, account deletion (out of scope, see 9).
Going back to demo-only: set `apiKey` to `'PASTE_YOUR_API_KEY'` in `src/firebase-config.js`.
I did **not** create any account on the live project (tests use the emulators only).

## 8. Screenshot review (all opened and looked at)
Files in moss-files: `our-year-mockup-A/B/C.png` and `our-year-<screen>-<theme>.png` for welcome, home, goals, goal,
checkin, family, shared, habits, review (+ review-long), settings in journal/luxe/bright; `our-year-home-desktop-*`,
`our-year-review-desktop-journal`, `our-year-ready-home-*` (before 2027), `our-year-empty-*-journal`, `our-year-home-320-journal`, `our-year-home-320-empty-journal`;
`our-year-shots/share-<theme>.png` = the Share summary picture.
- Home (all themes): ok. Fixed: ribbon label and Bright person colour were not applied (CSS custom properties set via
  `Object.assign` silently fail; `h()` now uses `setProperty`), no gap under the ribbon, underlined avatar.
- Check-in sheet: fixed an empty grey bar (`[hidden]` overridden by `display:flex`).
- Review: fixed "23 of 45" wrapping, faded future months failing contrast, same icon for check-ins and habit days.
- Desktop: fixed columns overflowing next to the side nav. 320 px: fixed colour swatches overflowing (now no horizontal scroll).
- 320 px empty account: the centred category chips on empty Home and Goals ran off the card and pushed the tab bar wider;
  they now wrap (`.chips-center`). The checker `scripts/overflow.mjs` (6 screens x 3 themes, `OV_EMPTY`/`OV_DATE`) found it and now passes.
- Desktop: side-nav labels sat at the top of their pills (now centred); wide Home touched the right window edge (40 px side padding).
- Habits: added "Tap a circle to tick today" hint, shown only until something is ticked today (checked: visible before, gone after).
- Welcome: fixed the ribbon always saying "starts in 1 day".
- Money: now "KES 38,000" everywhere (Intl gave "Ksh").
- Open (minor): "Getting ready" Home with the demo seed shows rings with progress from 2027 data (only possible in the demo date override).

Mockup critique (1-5): focal point in a squint test A5 B5 C4; hierarchy ribbon > hero > rest A5 B5 C5; different from the
others at thumbnail size A4 B5 C4 (A and C share a light canvas; C's identity is the person colour on the ribbon and
the black pills); contrast test green for all; nothing templated (no emoji, no blobs, one card style) A4 B4 C4; thumb
reach 4 (the hero's Check in pills sit at y 260-370, a little above the planned 420 line; FAB, tab bar and sticky
"Check in" bars are in the thumb zone); text fits 5.

## 9. Known issues and accepted risks
- **Android smoke test not run.** `moss_test` was running all night with another app in front (`com.folio.reader`,
  "Currently Active"), checked every 5 minutes from 22:45 UTC by a watcher script, until 02:42 UTC, plus a manual check at 02:43 UTC (`com.folio.reader` still top-resumed). The brief says not to disturb other apps, so
  I did not install or launch. To test: `adb install -r our-year-2027.apk`, open "Our Year", "Try the demo".
- Owner powers (remove a member, transfer owner) cut: the live rules give the creator no extra update rights.
  Any member can rotate the invite code.
- Invite codes are readable by any signed-in user who knows the code (needed to join). 31^6 codes, rotate any time.
- A 5th person trying to join gets "This family already has 4 people." (rules deny; proven in rules tests, not e2e).
- No web push (Android only reminders). No App Check, email verification or account deletion.
- Demo data never moves to a real account (said in Settings).
- `firebase-tools` pinned to 14.x because the latest needs Java 25 (laptop has Java 21).
- BRIEF.md and PLAN.md are kept local only (git-ignored): they contain local paths and internal notes, and the repo is public.
  (A history rewrite deleted them from the folder; both were rebuilt exactly from this session's transcript, PLAN verified line-for-line.)

## 10. Deviations from PLAN.md
- Data model = the live one (`members` array, `profiles`, `invites/{code}`, `createdBy`, `code`), mapped to the planned shape in the adapter.
- Demo avatars show the numbers 1-4 (not "P"), so people aren't told apart by colour alone.
- Seed ribbon for March is 5 dots / 3 done (PLAN 5a said 3/1 and missed the laptop goal's two early March steps).
- Contrast fixes in Bright: `--success` #156B40, `--p2` #0B7A3B.
- Capacitor 8 (android-35 platform missing; 34 and 36 installed).
- View Transitions not used: a 240 ms CSS fade + 12 px slide on route change instead (works everywhere, off with reduced motion).
- "Share summary" (cut-list item 1) was built after all: button at the end of Review draws a 1080x1350 picture in the
  current theme (`src/ui/shareImage.js`). Web: share sheet if the browser can share files, else download + toast. Android:
  shares the numbers as text (sharing a file needs an extra Filesystem plugin). Checked by `npm run shots:share`, which presses the real button.

## 11. Next step (for a resumed job)
Publish rules -> install the APK on one phone -> sign up 2 accounts and walk through join, shared goal, check-in.
Ideas: share the picture on Android (add @capacitor/filesystem), web push, owner tools once rules allow, drag to reorder steps.
