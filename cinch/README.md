# Lassofish

This game was called Cinch until December 2026. The folder, save key and internal names still say `cinch` on purpose, so saves and friend codes keep working.

**Loop the fish. Hold your nerve. Let go.** A one-thumb arcade game for iOS and Android.

Draw a rope around fish. The loop locks, and while you hold it lures more fish in. Each extra fish is worth far more than the last (score = (fish² × 10 + the value of each fish) × combo), but pike are coming to bite the rope. Lift your finger to bank the catch. Your combo only grows if you hold on for at least two more fish. Bigger loops call fish from further away, but give the pike more rope to bite.

## Run it
Open `index.html`, or serve the folder: `npx serve cinch`. The browser version needs no build step, has no runtime dependencies and works offline.

| File | Job |
|---|---|
| `js/sim.js` | All game rules. Pure, seeded, fixed 60 Hz, no DOM. Tuning numbers are in `T` at the top |
| `js/water.js` | The living water: a small WebGL shader, with a plain canvas fallback |
| `js/art.js` | Every fish, pike, rope and pond, drawn in code |
| `js/audio.js` | Synthesised sound and music |
| `js/native.js` | Phone features when packaged: haptics, share sheet, back button, backup save |
| `js/app.js` | Rendering, screens, saving, progression |

## Test it
| Command | What it does |
|---|---|
| `npm test` | Touch tests of every screen and mechanic, then a smoke test of the shipped bundle (needs Playwright) |
| `npm run economy` | Simulates casual, average and skilled players: coins a run, time to each rope, how often each rarity is caught |
| `npm run balance` | Balance bots. Add `gold`, `hungry`, `long` or `shoal` for a daily twist |

## Fish and ropes
26 species in six rarities (`TIERS` and `SPECIES` in `js/sim.js`, looks in `LOOKS` in `js/art.js`). Each pond holds only some of them. Species come from their own seeded dice, so everyone on a friend code or daily meets the same rare fish in the same order. There are 38 ropes (`ROPES` in `js/art.js`): 18 to earn, 20 in the Premium track. A better rope earns more coins, never more score.

Six fish change how to play a loop (`TRAITS` in `js/sim.js`): piranhas eat a neighbour, trout leap out, eels break the rope unless you let go in time (and then stun nearby pikes), lionfish slow the pikes, mandarinfish call others from further away, and swordfish dart and rest.

## Ship it
`npm install`, then `npm run ios` (needs a Mac with Xcode) or `npm run android` (needs Android Studio). Both build `www/` first, and the build stops if test hooks are present. `npm run art` redraws the icon, splash, store screenshots and Google feature graphic. `npm run set-id -- com.yourname.lassofish` changes the app ID everywhere.

**Not store-ready yet.** Both apps compile, and the iPhone one opens in a simulator, but neither has run on a real phone. See [store/CHECKLIST.md](store/CHECKLIST.md).

See [STRATEGY.md](STRATEGY.md) for the business case and launch plan. Fonts: Chango and Outfit, under the SIL Open Font License (`fonts/`).
