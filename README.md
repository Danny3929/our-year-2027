# Our Year 2027

A family planner for 4 people: private goals with monthly steps and check-ins, shared family goals with a savings tracker,
habits with streaks, and a Year in Review. One codebase for the website and the Android app (Capacitor).

- Website: https://danny3929.github.io/our-year-2027/ ("Try the demo" needs no account)
- Stack: Vite + vanilla JS, Firebase Auth (email + password) + Firestore, Capacitor 8
- Privacy: personal goals are readable only by their owner, enforced in `firestore.rules` and proven by `tests/rules`.

```
npm install
npm run dev          # demo + real accounts
npm run dev:emu      # against the local Firebase emulators (npm run emu in another window)
npm test             # unit + contrast tests
npm run test:rules   # Firestore rules on the emulator
npm run test:e2e     # two people in headless Chrome on the emulators
npm run shots        # screenshots of every screen in every theme + axe check (dev server running)
npm run apk          # Android debug APK
npm run deploy:pages # website to GitHub Pages
```

Details: `HANDOFF.md`. Design tokens and rules: `DESIGN.md`.
