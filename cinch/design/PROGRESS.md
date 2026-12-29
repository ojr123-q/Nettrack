# Big update: where it stands
Last fully tested version: d5874f5. Everything after it is unfinished: the screens (js/app.js) do not yet match the new rules (js/sim.js), so do not release or publish this state.

## Written
- js/sim.js: nerve meter (x1 to x3 while a pike charges), a rule for each of the ten ponds, pike lists by pond, 10 new fish with behaviours, honest odds, sizes and pearls, 13 daily rules, 3 working ropes, Endless as a voyage through every pond, friend codes that carry the pond. Bot-tested for balance only.
- js/art.js: drawings for the 10 new fish.
- js/app.js: Endless "Play again", a guard against stray taps (settleIn() still has to be called when the continue offer and results open, and .wait needs a style), second finger takes over. Untested.

## Agreed by the ten-person vote
Meter only, no stacked tiers. Endless voyage starts in Morning, with a warning and one-line rule at each change, put Volcanic and Ruins early. Three free working ropes, separate from looks, never in contests. Unlock by finished runs. Pike habits belong to ponds. One Today page, no daily goals, three weekly missions. Ship at least ten dailies that pass testing, on rotating ponds. Premium pond fish on their own album page, outside the main 100%.
Critic's vetoes: stacked nerve bonuses; extra pike specials on top of pond rules; weekly events plus voyages; vents without a clear warning; more than one new thing per run; ponds whose rule does not change the best play.
New ideas to add: "0.4s to spare" after release; show where to have let go after a snap; completed ponds change for good; pond rule on the pause screen; a loop banked by pausing gets no nerve bonus.

## To do, in order
1. Soften Frozen (69% of average bots lose every rope), and re-check slow hands. 2. Join app.js to the new rules, draw pond features, new pike and fish cues. 3. Continue offer and results safety, first continue free, daily one try, clock, landscape, pass buy button. 4. New lesson and gradual menus. 5. Album, pond goals, prices, Today page, missions. 6. Pass layout, catch effects. 7. Text size, tablets, big moments. 8. Update tests, full npm test, builds, play link. 9. Second judging round and final report.
Balance check: node design/b2.js average lagoon,frozen "+2,charge 1s,near" 16

## Second judging round (five judges, two jobs each), before the fixes below
Overall: gameplay 6.5, ponds and fish 6.7, progression and money 6.8, visuals 7.1, quality and critic 6.8. Average 6.8 (first round 6.15).
Fixed after it: sandbank goal never counted; Ruins goal wording and score; decoy log and petals; big loops made worthwhile; pike markings by kind; True colours and Rodeo medals; unlock news lost; both paid ponds open at purchase and pay no coins; menu shows everything from the start; larger text everywhere; lesson replay, daily surprise, lost tips, wrong clock.
Then: album and shop rebuilt round one goal each, with fish pages and filters.
Then: results rebuilt round the catch print, one piece of news and one goal, with the rest behind Run details.
Then: fish keep a gap and swim clear of a pike (free fish touching a pike: about 0.45 at a time, now about 0.12), daily medals set again. A wider gap was tried and made Frozen Lake much harder.
Then: Trials. 24 tests of skill in the eight free ponds, 72 stars, open at run 20, standard rope for everyone. Marks come from bot runs and have not been tried by people.
Then: sideways tablets get water either side and wider menus.
Still open: tests with real people on real phones, payments, live leaderboards.
