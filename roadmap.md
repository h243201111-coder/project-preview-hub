# Tasks

- [x] Smaller app: tafsir (Arabic Al-Muyassar, English Ibn Kathir) read online; "عرض التفسير" in the ayah menu of the written Quran and "Show tafsir" (brief Al-Mukhtasar) in the English Quran; Abu Dawud and Tirmidhi read online with download for offline, Nawawi/Bukhari/Muslim stay in the app.
- [x] Bundled Bukhari and Muslim files (Arabic and English) trimmed to the 300 hadiths the reader shows.
- [ ] Recitations: not recompressed — files are already 16 kbps mono, lower would audibly hurt clarity; waits on the user's decision.

- [x] Resume listening/reading, sleep timer, speed, repeat count/segment, memorization page (6th home button), unified search with highlight, notes, share as image, local stats, prayer widget.
- [ ] Check the home-screen widget, image sharing and lock-screen controls on a real Android phone — needs the rebuilt app.

- [x] Keep Android in the app's light colors with fixed 100% WebView text scaling; request native location for Qibla/prayer times and notifications on the reminders screen, with regression tests.
- [ ] Verify the two native permission prompts and unchanged appearance on a physical Android device — requires installing the rebuilt app on the user's phone.
- [x] Separate native murattal files into a Google Play fast-follow asset pack and add a bilingual preparation progress dialog; preserve web playback.
- [ ] Verify actual Google Play download size, automatic delivery, interruption/resume and offline playback on a Play-installed Android release — requires a signed AAB and Google Play internal testing on a device.

- [x] Replace generated quiz banks with the uploaded 1,000 Arabic questions: exactly 250 per category, 5 levels × 5 stages × 10 questions, original difficulty totals, no repeated or omitted questions; verified a full stage and 60-point reward.
- [x] Move and match quiz button, five levels with 30/40/30 difficulty, playful quiz screens and back navigation, manual-only language, suppress first-launch daily window; verified mobile/desktop, full stage completion, reload and daily return.

- [x] Knowledge game (stage pass = 7/10): four categories; five levels per category with 30/40/30 easy/hard/very-hard questions per stage; five sequential 10-question stages per level; at most two unfinished levels available; completion or 300 points unlocks; daily alternating machine/orb question awards 5 points; rewarded ad awards 30; no level-answer points; question play is banner-only; verify full flow.

- [ ] Complete English interface and content localization, preserve Arabic written Quran, remove duplicate home privacy link.

- [x] Bundle application fonts without changing initial language selection; verify local font loading with external requests blocked.

- [x] Remove prayer/Qibla ad unlock and enforce banner-only ads on prayer tools and both players.

- [x] Recitation timer exact after jumps: elapsed time matches the real audio to the end.
- [x] Recitation total time stays fixed to the end; written reader is banner-only; image ads only at page change; tasbeeh counts every tap.

- [x] Add Arabic/English language selection, translated interface, and question-language answers.
- [x] Bundle all 114 surahs in a dedicated English Quran reading page and verify navigation and saved language.

- [x] Import the public Quran app repository, routes, media, and Android project while preserving the preview runtime.
- [x] Verify the Arabic home page, mobile layout, written Quran list, Al-Fatiha reader, and Arabic answer with references in the preview.
- [x] Run all 19 imported app tests; all passed.
- [x] Commit the final dependency lockfile update.
- [x] Apply the supplied logo and splash artwork, including the animated loading ring and icon-only translucent bottom navigation.
- [x] Fix Android launch crash (missing AdMob app ID), offline start page, broken add-on paths, icon and startup screen.
- [ ] Native APK compile/run on a device — needs Android Studio on the user's computer.- [x] Android startup screen: keep the spinning dot ring in its exact place (right-to-left layout moved it).
- [x] Home page base color: calm soft white.
- [x] Recitation timer: correct total length and elapsed time.
- [x] Illuminated Book: show the video picture as soon as the page opens.
- [x] Illuminated Book answers inside the Android app.

- [x] Curved bottom bar matching the supplied picture.
- [x] Hadith books load inside the Android app.
- [x] Banner on every page except home; no image ad on the player pages.
- [x] Auto play continues to the next surah.
- [x] Smaller home buttons and a whiter home page.
- [x] Illuminated Book reward videos no longer hang when closed early.
- [ ] Real-phone check of ads and hadith — needs the user's Android build.

- [x] French, German, Russian and Indonesian: interface wording, Quran meanings, tafsir and answers in the chosen language; duas, adhkar and quiz questions stay in English until a published translation is supplied.

- [x] Remove unused pictures and shrink home button/background pictures without visible quality loss.
- [x] Four Quran translations (fr/de/ru/id) read online, with download for offline use.
- [x] "Free up space" in Settings: delete recitations from the phone and download them again.
- [x] Point the Illuminated Book answer service and the privacy policy link at this project's published site.
- [ ] Check "Free up space" (removing and re-downloading the added recitations) on a Play-installed Android release — needs a signed AAB on Google Play.
