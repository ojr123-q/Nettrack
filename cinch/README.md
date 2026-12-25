# Cinch

**Loop the fish. Hold your nerve. Let go.** A one-thumb arcade game for iOS and Android.

Draw a rope around koi. The loop locks, and while you hold it lures more fish in. Each extra fish is worth far more than the last (score = fish² × 10 × combo), but pike are coming to bite the rope. Lift your finger to bank the catch.

## Run it
Open `index.html`, or serve the folder: `npx serve cinch`. No build step or runtime dependencies, and it works offline.

| File | Job |
|---|---|
| `js/sim.js` | All game rules. Pure, seeded, fixed 60 Hz, no DOM. Tuning numbers are in `T` at the top |
| `js/art.js` | Every fish, rope and pond, drawn in code |
| `js/audio.js` | Synthesised sound and music |
| `js/app.js` | Rendering, screens, saving, progression |
| `test/bot.js` | Balance bots: `node cinch/test/bot.js` |
| `test/e2e.js` | Touch tests on every button and mechanic (needs Playwright): `node cinch/test/e2e.js` |

See [STRATEGY.md](STRATEGY.md) for the business case and launch plan. Fonts: Titan One and Nunito, under the SIL Open Font License (`fonts/`).
