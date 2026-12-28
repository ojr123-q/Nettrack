# Release checklist
The owner's steps are in `LAUNCH-GUIDE.md`. `npm run ready` says what the project itself still lacks.
## Done and checked
- [x] Android app and release bundle compile here (target Android 16, API 36)
- [x] iPhone app compiles on GitHub's Mac and opens in a simulator
- [x] Automatic tests: `npm test`. Fairness of coins and the pass: `node test/meta.js`. Endless balance: `node test/endless.js`
- [x] Store pictures from the real game, with staged scenes: `npm run art`. They are saved without transparency, because Apple refuses it
- [x] The store build stops if test hooks or stand-ins are present
## Not done
- [ ] Buying, restoring, refunding and "ask to buy" against the real stores. Tested only with a stand-in
- [ ] Leaderboards against real Game Center and Play Games. Tested only with a stand-in
- [ ] Real phones: an older iPhone, a new iPhone, a cheap Android. Frame rate, heat, sound, haptics, notch, calls, back button
- [ ] TestFlight upload, and the Android file signed with the real key
- [ ] Large system text on an Android phone, and Save Image from the share menu on an iPhone
- [ ] Legal check of the policy, name and age rating by the owner

## After launch, as voted
- Apple leaderboard (Game Center) first, then the weekly run, friend rivalry and an opt-in reminder. Never a world leaderboard on our own server
- Medal scores for the daily ponds were set by test players, not people. Move them (`MEDALS` in `js/app.js`) after watching real testers
- Before any server checks scores, replace the browser's sine, cosine, angle and distance functions in `js/sim.js`: 2 of 200 runs scored differently on an iPhone-type engine

## Adding adverts later
- `tools/build.js` cuts the advert hooks out. Adverts need an ad kit, UK and EU consent, new privacy answers and a new policy
- Never sell coins while coins can buy a continue
## The next season
- Season 1 buyers must still be able to finish it: its progress is kept in `S.past` when `SEASON.id` changes. Build that screen first
