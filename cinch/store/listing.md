# Store listing, version 1.0
Copy and paste. "Apple" and "Google" say where each line goes.

**Name (30 max, both):** Lassofish: Rope Fishing Game
**Subtitle (30 max, Apple):** Hold your nerve. Let go.
**Short description (80 max, Google):** Draw a loop around the fish, lure in more, and let go before the pike bites.
**Keywords (100 max, Apple):** fish,koi,lasso,loop,pond,arcade,one thumb,endless,daily,reflex,offline,score,catch,pike,casual
**Category:** Games, Arcade. Second choice for Apple: Casual.

## Description (both, with one line that differs)
Apple does not allow other phone platforms to be named, so use the line marked for that store and leave the marks out.

Draw a loop. Hold your nerve. Let go.

Circle the fish with your rope and keep holding: more fish swim in, and every extra fish is worth more than the last. But the pike have seen your rope. Let go in time and the catch is yours. Wait too long and it snaps.

- One thumb, 75 seconds a run
- Endless: no clock, three ropes, and a line that never stops fraying. How long can you last?
- World leaderboards for top scores and longest runs **[Google: leave this line out until the Play Games IDs are in]**
- 38 ropes, each with its own moving pattern: 18 to earn free, 20 in the Premium track
- Ten ponds, from morning light to the deep ocean: 8 free, 2 in the Premium track
- 26 fish to collect, from common to mythic
- A new daily pond with its own twist, the same for everyone
- Daily goals, weekly missions and 30 awards. Miss a day and you lose nothing
- A season pass with 30 levels, and a free track for everyone
- Friend codes: play the very same pond and beat their score
- Plays offline. No adverts and no tracking

The Premium track is one optional payment, not a subscription. It adds 20 ropes, 2 ponds and 8 print borders, which you earn by playing. It never changes your score.

**[Apple only]** Leaderboards need Game Center.
**[Google only, once the IDs are in]** Leaderboards need Google Play Games.

## What's new (Google. Apple does not ask for this on a first version)
The first release. Welcome to the pond.

## The one thing for sale
| | |
|---|---|
| Product ID (must match exactly) | `lassofish_season1_pass` |
| Type | Apple: Non-Consumable. Google: one-time product, not consumable |
| Price | £4.99 / US $4.99 |
| Name | Premium Track |
| Description | Earn 20 ropes, 2 ponds and 8 prints by play |
| Review picture (Apple) | A screenshot of the Premium track screen, from a TestFlight build |

## Leaderboards
| | Top scores | Longest runs |
|---|---|---|
| Apple ID (must match exactly) | `lassofish.endless.score` | `lassofish.endless.time` |
| Apple format | Integer | Elapsed time, to the second |
| Google format | Numeric, no decimals | Time |
| Order | High to low | High to low |
| Apple score range | 1 to 50000000 | 1 to 86400 |

Apple: Classic leaderboard, best score. Turn on Game Center for the version and add both boards to it.

## Notes for the Apple reviewer
> No account is needed. The Premium track: tap Pass, then See the Premium track. It is one non-consumable purchase. Restore purchases is on the same screen and in Settings. Rewards are earned by playing, and are cosmetic. The world leaderboard: tap World leaderboard on the home screen, then sign in with Game Center. It is optional.

## Privacy answers, taken from the code
- **Apple, App Privacy:** "Data Not Collected". The game has no server, adverts or analytics. Apple itself runs the payment, Game Center and the player's own iCloud copy of the save, which we cannot read. Apple's page also says a game with game saves or gameplay logic should declare **Gameplay Content**. Declaring it (used for app functionality, linked to the player, not tracking) is the cautious choice. The decision is yours.
- **Google, Data safety:** do **not** answer "no data collected". Our code sends nothing to us, but Google counts what its own kits send. Declare: user ID and name, game activity (scores), and diagnostics or other app performance data. Collected, optional, encrypted in transit, for app functionality and analytics. Players delete it through their Play Games profile. Check the exact category names in the form against Google's Play Games page on the day.
- **Tracking:** none. No tracking prompt.
- **Encryption (Apple):** only standard, exempt. Already set in the app.

## Age rating answers
Cartoon peril: mild (a pike bites a rope). No blood, chat, web browsing, gambling, loot boxes or random paid items. In-app purchases: yes. Players can see each other's names: yes, through Game Center or Play Games. Contests: there are leaderboards with no prizes, and a daily pond that pays game coins. Apple counts competing for rankings as a contest, so say so. Parental controls, age assurance, social media, shared location, dating: all no. Expect 9+ or 13+ on Apple. Answer honestly and accept the rating you are given.

## Target audience (Google)
Google compares the ages you choose with the artwork, and this is a bright cartoon game. If you choose ages 13 and up, say honestly that it may also appeal to children, and expect Google may disagree. Choosing any age under 13 brings in Google's Families rules, and the leaderboard sign-in would then need another check first.
