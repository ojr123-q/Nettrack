# Launching Tautline: your part
Do these in order. Everything not listed here is already done, or Claude can do it.

## MY PERSONAL TASKS
**1. Decide what the public will see.** Both stores publish a developer name and a support email. Because the game sells something, European law can also make them show an address and phone number. A new email just for the game is a good idea. *Next: give Claude the name and email you are happy to make public.*

**2. Join Apple's programme.** Website: developer.apple.com/programs/enroll, or the "Apple Developer" app on your iPhone. Needs: your Apple Account with two-factor on, legal name, address, photo ID and the yearly fee (US $99, shown in pounds). Press **Enroll**, choose **Individual**. *Next: Apple emails you, often in a day or two.*

**3. Join Google Play.** Website: play.google.com/console/signup. Needs: Google account, legal name, address, phone, photo ID and a one-off US $25. Choose **Personal**. Google may ask you to confirm on a real Android phone. *Next: Google checks your identity, which can take some days.*

**4. Line up 12 Android testers now.** New personal accounts must have 12 people testing for 14 days in a row before Google allows a public launch. They need Android phones and Google accounts. *Next: collect their Gmail addresses.*

**5. Get paid.** Apple: appstoreconnect.apple.com > **Business** > accept the **Paid Apps Agreement**, add bank and tax details. Google: Play Console > **Settings > Payments profile**. *Without this the Premium track cannot be bought, even in tests.*

**6. Try it on real phones** (steps below), and tell Claude anything that feels wrong.

## APPLE
1. appstoreconnect.apple.com > **Apps > + > New App**. iOS, name "Tautline: Loop the Fish", your language, bundle ID `com.tautlinegame.tautline`, SKU `tautline`. If the name is taken, try another and tell Claude.
2. Add the four secrets in `CLOUD-BUILD.md`, then run the iPhone build with **Send to TestFlight** ticked.
3. In the app's page: **Monetisation > In-App Purchases > +**. Copy the table in `listing.md`.
4. **Growth & Marketing > Game Center**: add the two leaderboards from `listing.md`.
5. Install **TestFlight** on your iPhone, open Tautline. Buy the Premium track (TestFlight purchases are free), delete the app, reinstall, press **Restore purchases**. Play Endless and check your score shows.
6. Fill in the listing from `listing.md`, add pictures from `store/screenshots/iphone-6.9`, the privacy policy address, privacy answers and age rating.
7. On the version page add the build, **the purchase and both leaderboards**, then **Add for Review > Submit**. *Next: most answers come within a few days. If Apple says no, paste the message to Claude.*

## GOOGLE PLAY
1. play.google.com/console > **Create app**. Game, Free, name as above.
2. Add the two secrets in `CLOUD-BUILD.md`, run the Android build, download the file.
3. **Testing > Internal testing > Create release**, upload the file. Say yes to Play App Signing.
4. **Monetise > Products > One-time products**: copy the table in `listing.md`, then activate it.
5. **Grow users > Play Games Services > Setup**: create the project, link the Android app, add the two leaderboards, publish. Give Claude the project number and two leaderboard IDs. *Until then the Android app hides the world list.*
6. **App content**: privacy policy address, data safety, age rating, ads (No), target audience.
7. **Store listing**: words from `listing.md`, icon `store/icon-512.png`, `store/feature-graphic.png`, pictures from `store/screenshots/android-phone`.
8. **Testing > Closed testing**: add your 12 testers. After 14 days in a row press **Apply for production**, answer the questions, then release. *Next: Google reviews the request, often within a week.*

## Good to know
- Leaderboards are separate on iPhone and Android. Apple and Google do not share them.
- The Premium track is one payment. Suggested price £4.99.
- The app ID `com.tautlinegame.tautline` can be changed until the first upload, never after.
- **The name needs a decision before the first upload.** On 28 December 2026 Google Play already had "Taut Line" (a quick fishing game by AK Techno Solutions, shown as 0+ downloads) and "Tautline: String Art Maker" (Fernhart Labs, 100+ downloads). No app called Tautline came up in the UK or US App Store searches. Trade marks have not been checked. Search "Tautline" at gov.uk/search-for-trademark and uspto.gov before you spend money on it.
