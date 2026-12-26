# Cinch: commercial strategy

## Why this concept won
Ten agents pitched blind, then cast ranked votes. They could not vote for their own pitch.

| Concept | First-place votes |
|---|---|
| **Cinch**: loop, hold, release | **7** |
| Afterself: dodge ghosts of your own past paths | 2 |
| Fair Share: cut a snack exactly in half | 1 |
| Inkfold: fold paper to match ink | 0 |
| Overprint: trap moths with mixed inks | 0 |

Closest relatives are Pokémon Ranger (circle one target) and Qix or Paper.io (claim territory). Looping is not new. What is different here is that closing the loop starts a push-your-luck hold. No dedicated search for direct rivals was done: do one before spending money.

## Monetisation
Prices are launch hypotheses, not tested. Nothing sold affects score.

| Source | Offer | In version 1.0 |
|---|---|---|
| Rewarded ads | One continue per run (never in the daily), double coins | No ads ship. The offers stay hidden until a real provider is connected. The continue can be bought with 100 earned coins |
| Cosmetics | Ponds and home decorations, never ropes or fish. $1.99 single, $4.99 bundle | Coins only |
| Supporter pack | $3.99 one-off: double coins for good, and a thank-you pond. Never ropes: those are only for coins earned in play. No forced adverts at any point | No. Needs a store billing plugin that registers as `window.CinchStore` |
| Season pass | $4.99 for 30 days, cosmetic, with a free track | No |
| Subscription | $2.99 a month: no ads, monthly rope, daily archive. Only once retention is proven | No |
| Events | Weekend ponds with one rule change (all gold, night pond) | No |

## Market data
Read from search summaries. The source pages could not be opened, so check them before relying on them.

- Mobile in-app revenue fell 2% to about $40B and downloads fell 12% to 24B in H1 2026 ([Outlook Respawn, citing Sensor Tower](https://respawn.outlookindia.com/gaming/gaming-news/mobile-gaming-iap-revenue-drops-2-as-ad-spend-surges-in-2026))
- Hybrid-casual was the only segment with in-app revenue growth in 2025 ([GameDev Reports](https://gamedevreports.substack.com/p/sensor-tower-the-state-of-the-mobile))
- Median retention is about 22% day 1 and 4% day 7. The top 10% reach about 40% and 12% ([GameAnalytics via GameDev Reports](https://gamedevreports.substack.com/p/gameanalytics-mobile-and-pc-game))
- US rewarded video pays about $19.63 per 1,000 views on iOS and $16.49 on Android ([MAF](https://maf.ad/en/blog/rewarded-ads-stats/))
- A US puzzle install costs about $9.48 on iOS and $4.81 on Android, Q3 2026 ([AppsFlyer](https://www.appsflyer.com/blog/measurement-analytics/gaming-app-market-benchmarks-q3/)). Another source gave far lower figures, so treat this as unsettled

## Realistic assessment
Illustration, using assumptions: $0.10 earned per daily player and strong retention (35% day 1, 12% day 7, 5% day 30) gives about 4 days played in the first month, so roughly **$0.40 per install**. That is far below the paid install costs above.

**So paid advertising would lose money at launch.** The game has to spread through clips, friend codes and the daily pond, or attract a publisher. Most mobile games never earn back their costs, and this one has not been played by real people yet.

Go or no-go targets for a soft launch: day 1 at least 35%, day 7 at least 10%, 4+ runs per session, 30%+ of daily players watching a rewarded ad. If day 1 is under 25% after two rounds of tuning, stop.

## Roadmap
1. **Week 1:** 20 strangers play on their own phones, unprompted. Watch whether they understand holding. Fix that first.
2. **Weeks 2-3:** Wrap with Capacitor, native haptics and share sheet, app icon, crash reporting and analytics. Trademark and store-name search for "Cinch". Apple Developer ($99 a year) and Google Play ($25 once) accounts.
3. **Weeks 4-5:** AdMob or AppLovin rewarded ads, store purchases with restore, consent prompts (Apple tracking, UK/EU consent), privacy policy, age rating.
4. **Weeks 6-7:** Small backend for daily leaderboards. The simulation is deterministic, so a server can replay a run to check a score. Move daily attempts server-side.
5. **Week 8:** TestFlight and Google closed testing. New personal Play accounts must run a closed test with at least 12 testers for 14 days.
6. **Weeks 9-12:** Soft launch in one or two small English-speaking markets, tune against the targets above, then decide.
7. **After launch:** Monthly season, weekend events, new predators (eel, heron), friend ghosts.

## Known gaps
- Version 1.0 has no ads or purchases, so it earns nothing. No accounts, cloud save or global leaderboard
- The one-try daily is enforced on the device only, so changing the clock or clearing data gets round it
- Daily and friend ponds share the opening fish, golden-fish schedule and pond layout. After that, fish respond to how you play
- The weekly prize (any five dailies, 200 coins) and all daily rules run on the device, not a server
- Balance was tuned with bots, not people
- Tested in Chromium with emulated touch, not on real iPhones or Android phones. Sound and vibration need checking by ear and hand
- Landscape is playable but not designed for
