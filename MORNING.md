# Good morning, Dan

Our Year 2027 is built: website live, Android APK ready, tests green. One thing needs you (2 minutes, step 1 below).

## Pick a look (in moss-files)
- `our-year-mockup-A.png` **A, Journal** (the default): warm paper, deep green, a serif that feels like a diary.
- `our-year-mockup-B.png` **B, Luxe**: dark navy and gold, quiet and precise.
- `our-year-mockup-C.png` **C, Bright**: white, black buttons, each person's own bold colour.
All three are real screens, and everyone can switch in Settings > Theme. Tell me a letter to make it the default.

## Try it
- Website: https://danny3929.github.io/our-year-2027/ ("Try the demo" needs no account; it shows a lived-in 9 March 2027).
- APK: `C:\Users\hp\.openclaw\moss-files\our-year-2027.apk`
- Screenshots of every screen in every theme: `our-year-*.png` in moss-files.
- New: Review > "Share summary" makes a picture of your year so far (`our-year-shots/share-*.png` shows it in each theme).

## Needs you
1. **Publish the new Firestore rules** (they close a hole I found in the live rules: any member could delete the family).
   Firebase console > Firestore Database > Rules > paste `C:\Users\hp\our-year\firestore.rules` > Publish.
2. Firebase console > Authentication > Settings > Authorized domains: check `danny3929.github.io` is there.

## Put it on the 4 phones
1. Send `our-year-2027.apk` to each phone (WhatsApp/Drive), tap it, allow "install unknown apps".
2. On your phone: Get started > create an account > "Start our family". You see a 6-letter invite code.
3. Share the code (Family tab > Share). Each person: Get started > own email + password > "Join with a code".
4. Each person picks a name and colour, then adds goals. Personal goals are private; shared goals are for everyone.
5. Settings > Reminders on: a monthly check-in notification on the day and hour you pick.

## Tests
222 unit, 22 rules (privacy proven on the emulator), 18 end-to-end steps with 2 people, 0 serious accessibility issues
on 41 screens. Not done: the Android emulator test (another app was using `moss_test` all night). Details in HANDOFF.md.
