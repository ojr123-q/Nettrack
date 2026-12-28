# Building the apps without a computer of your own
GitHub builds both apps. Its Mac makes the iPhone one. The repository is public, so this is free, and **no key or password may ever be put in a file here**. They go only in GitHub's locked store:

GitHub website > this repository > **Settings > Secrets and variables > Actions > New repository secret**

**The Run workflow button only appears once these build files are on the repository's `main` branch.** Until then GitHub hides it. Ask Claude to put them there.

## iPhone
| Secret name | What goes in it | Where it comes from |
|---|---|---|
| `APPLE_TEAM_ID` | 10 letters and numbers | developer.apple.com/account, Membership details |
| `ASC_ISSUER_ID` | A long ID with dashes | App Store Connect > Users and Access > Integrations > App Store Connect API |
| `ASC_KEY_ID` | 10 letters and numbers | Same page. Press +, name it "Cloud build", access **Admin**, Generate |
| `ASC_KEY_P8` | The whole text of the downloaded `.p8` file | Same page, Download. Apple allows this once |

Before the first upload, at developer.apple.com > Identifiers, register the app ID `com.lassofishgame.lassofish` with **Game Center** and **iCloud** (key-value storage) ticked, then make the app in App Store Connect.

Then: **Actions > Lassofish iPhone build > Run workflow**, choose the branch, tick **Send to TestFlight**, press the green button. In about 15 minutes, plus Apple's processing, it appears in TestFlight.

## Android
| Secret name | What goes in it |
|---|---|
| `ANDROID_KEYSTORE` | Your upload key, as one long line of text |
| `ANDROID_KEY_PASSWORD` | Its password |

Making the key takes one command, which Claude can run for you in a private session:
`keytool -genkeypair -keystore upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000` then `base64 -w0 upload.jks`.
Keep a private copy of both. If you lose the key, Google can reset it, because Google holds the real signing key.

Then: **Actions > Lassofish Android build > Run workflow**, choose the branch, tick **Make the signed file for Google Play**. When it finishes, open the run and download `lassofish-google-play`. Inside is `app-release.aab`, the file Google wants.

## Not proven yet
The upload to TestFlight needs your Apple account, so it has never been run. Signing the Android file was tried once on 28 December 2026 with a throwaway key and worked, but not yet with your real key or in the cloud. Everything before those steps is built on each push.
