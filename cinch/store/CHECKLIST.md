# Release checklist
## Done in this repository
- [x] iOS and Android projects generated with Capacitor 8 (`ios/`, `android/`; Android target SDK 36)
- [x] Icons and splash for both platforms, 1024 px icon, portrait lock, iPhone only
- [x] Store screenshots from the real game: 1290x2796 iPhone, Android phone (`store/screenshots`). The scenes are staged, with a caption above each
- [x] Google feature graphic, 1024x500 (`store/feature-graphic.png`)
- [x] Signing keys (`*.jks`, `*.keystore`) are kept out of git
- [x] Apple privacy manifest, export-compliance flag, privacy text in the app, hostable policy (`store/privacy.html`)
- [x] Production build that fails if test hooks or stand-ins are present (`npm run build`)
- [x] No adverts or purchases in version 1.0. Offers stay hidden unless a real provider is plugged in

- [x] Advert and purchase hooks are cut from the store build, because Apple now bars dormant features (rule 2.5.19)

## Only the owner can do
- [ ] **Choose a new name before anything else.** "Cinch - The game" has been on the App Store since 3 September 2026 with a similar hold-and-let-go idea, and "Cinch: Block Puzzle Game" is on Google Play. The store name must be unique when you submit, and can be changed later. The app ID on the next line is the permanent one
- [ ] Choose the real app ID. `com.example.cinch` is a placeholder and Google rejects it. Run `npm run set-id -- com.yourname.cinch`, then `npm run sync`
- [ ] Check the new name on the UK trade mark register and in both stores, UK and US
- [ ] Apple Developer Program and Google Play accounts, signing keys
- [ ] Add a contact and legal name to `store/privacy.html`, host it, and enter the URL in both stores. Apple also needs a link to it inside the game, and a support page
- [ ] Data safety, privacy labels, trader status, age rating and content questionnaires. Ask Apple whether a daily contest with coin prizes counts as "frequent contests", which is rated 13+

## Must be tested before submitting (not done here)
- [x] Android debug app and release bundle compile (Gradle 8.14.3, SDK 36). The release bundle is unsigned
- [ ] Compile the iOS app on a Mac with Xcode. It has never been built. `store/ios-build.yml` is an untested GitHub alternative that is switched off, because macOS build minutes can cost money
- [ ] Real phones: one older iPhone, one recent iPhone, one cheap Android. Check frame rate, heat, sound, haptics, notch, calls, app switching, back button
- [ ] Google closed testing. New personal accounts need 12 testers for 14 days: check the current rule
- [ ] Share a catch print from a real Android phone and a real iPhone. The picture path uses a cached file on Android and has only been compiled
- [ ] TestFlight with people who have never seen the game

## After launch, as voted
- Apple leaderboard (Game Center) first, then the weekly run, friend rivalry and an opt-in reminder. Never a world leaderboard on our own server
- Medal scores for the daily ponds were set by test players, not people. Move them (`MEDALS` in `js/app.js`) after watching real testers
- Before any server checks scores, replace the browser's sine, cosine, angle and distance functions in `js/sim.js`: 2 of 200 runs scored differently on an iPhone-type engine

## Adding adverts or purchases later
- `tools/build.js` cuts these hooks out. Remove that step first
- Register a provider as `window.CinchAds = { ready(), show(placement) }`, where `show` resolves `true` only after a completed view. Placements: `continue`, `double`
- Adverts then need: ad SDK plugin, UK/EU consent, Apple tracking prompt if tracking, new privacy labels, new policy
- Purchases need StoreKit and Play Billing, a Restore button, and entitlements kept outside the erasable save
- Never sell coins while coins can buy a continue
