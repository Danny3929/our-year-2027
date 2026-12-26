# Real Firebase project: LIVE (set up 2026-12-27 03:00-03:10 by the main Moss chat)

Project: our-year-2027 (id `our-year-2027-ff00b`), Spark (free) plan, owner = Dan's Google account.
- Authentication: Email/Password ON (nothing else).
- Firestore: Standard edition, (default) database, location eur3 (Europe), production mode.
- Rules: `firestore.rules` in this folder is PUBLISHED. Use this data model exactly.
- Web app "Our Year 2027" is registered. Its config (public, not a secret) is in `firebase-config.js`.

The build job CANNOT deploy rules (no Firebase CLI login). If the app truly needs a rule change, edit
`firestore.rules` in the project root, keep it compatible, and put "rules need publishing" at the top of HANDOFF.md
and MORNING.md. Test rules on the emulator against the same file.
