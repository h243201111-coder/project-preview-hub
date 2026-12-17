# Google Play recitation delivery

The base app retains Quran text, books, quizzes, artwork and fonts. The base app also carries as many murattal surahs as fit a 120 MB first-download target (Al-Fatiha, then from surah 114 backwards; listed in `audio/murattal/base-files.json`); change the target with `RECITATION_BASE_TARGET_MB`. The remaining murattal audio is delivered by Google Play as a `fast-follow` asset pack named `recitations`. Google Play initiates delivery after installation; timing depends on connectivity, available storage and user consent. The web version still serves all original assets.

## Release

1. Run `bun run cap:sync` from the project root. This builds the static Android shell, keeps the surahs that fit the target in the base web build, copies the remaining murattal MP3/chunks into the asset pack, and syncs Capacitor.
2. In Android Studio create a signed **Android App Bundle (AAB)**, not a standalone APK.
3. Upload to Google Play internal testing. Install through the testing link with a tester account. A side-loaded APK does not contain this fast-follow pack.
4. Check Google Play's device-specific compressed initial download estimate. The 120 MB figure is an estimate (compressed web files + 8 MB allowance + audio) and cannot be guaranteed from source folder sizes; do not report it as confirmed until Play measures the signed bundle.
5. Test immediate opening, pack already ready, loss/restoration of connectivity, restart during delivery, insufficient space, Wi-Fi/mobile consent, update, and playback with internet disabled after preparation completes. Test surahs 1–4 to include split recitations.

The preparation dialog uses real Play progress, closes once the pack location exists, and is not shown on the web. It re-checks availability each launch, never uses a saved completion flag or fixed native file path. It displays neutral preparation wording but does not suppress Google Play's network-consent dialogs.

Generated pack media is recreated by `cap:sync`; do not hand-copy it into the repository. Raw public audio is about 219 MiB, but that is not the compressed Play download size. Splitting distribution does not reduce the final storage used after preparation.
