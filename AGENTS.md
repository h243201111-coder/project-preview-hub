<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->


## App structure

- Use a light Android activity theme and disable WebView automatic darkening with API guards so native rendering preserves the web artwork's colors.
- Keep the imported Quran app and its feature modules under `src/quran/` and `src/routes/`, while preserving the host's `src/start.ts`, `src/router.tsx`, `src/server.ts`, and pinned TanStack versions so the existing preview runtime remains intact.
- Keep Android launcher icon and splash assets synchronized with the supplied brand artwork across all density variants, so the installed app matches the web startup experience.
- Android builds (`CAPACITOR_BUILD=1`, via `cap:sync`) switch TanStack Start to SPA mode with a prerendered `index.html`, because the APK loads files offline and has no server; web builds stay server-rendered.
- The AdMob app ID must live in `android/app/src/main/AndroidManifest.xml` (via `@string/admob_app_id`) as well as `capacitor.config.ts`, because Google Mobile Ads crashes at launch without the manifest entry.
- Illuminated Book answers are composed on the device with no AI or server: `ask-illuminated.ts` ranks the bundled Quran/tafsir/hadith, then quotes matching excerpts from per-verse reference books on jsDelivr (`REFERENCE_BOOKS`); without internet it answers from the bundled texts alone, because the owner wants no dependency on Lovable or Gemini.
- Bundled murattal MP3s are VBR, so each file (and each split surah, before splitting) must carry a Xing header with TOC; without it players misreport total length and elapsed time.

- Nawawi, Bukhari and Muslim ship inside the APK and are read straight from it on native (no Cache API); other hadith books and all tafsir are fetched from jsDelivr (`hadith-list.ts`, `tafsir-online.ts`) to keep the download small, online books being saved trimmed in the Cache API. Caching is best-effort and must never block reading.
- Player auto-advance tags each audio source with its surah number so a stale source from the previous surah is never loaded or played.
- The murattal player maps every MP3 frame of the loaded recitation and seeks by playing a blob slice from the exact frame (clock = slice start + element time), because the browser's 100-entry VBR seek table lands up to ~20 s off on long surahs.
- Both recitation players use the shared media-clock hook and source identity; derive time from the audio element and seekable ranges, never estimated timers, to prevent drift and stale durations; the hook pins the total once known, because VBR seeks make the browser stretch it near the end.
- Keep Qibla alignment in a pure angle-comparison helper with hysteresis, and expire missing sensor readings so the light cannot falsely remain green.
- Keep app wording in the shared Arabic/English language provider and bundle the English Quran as per-surah modules, so language choice persists and the APK reads the translation offline.
- Interstitials are preloaded and shown only synchronously with a page change (never when a load finishes later), and the shared banner-only path predicate is checked before showing, so no full-screen ad appears while the user stays on a page.
- Fixed overlays and bottom sheets offset their bottom by `--ad-banner-height`, because the native banner is drawn over the WebView.
- Load all application fonts from installed Fontsource packages in both stylesheets, using their declared family names, so APK text retains its typography without network access.
- Resolve devotional content through the shared local translation dictionary, load language-specific bundled hadith/tafsir editions, and keep favorite IDs independent of language so switching never loses saved items.

- Build all quiz levels from shared bank templates with explicit per-question difficulty and stage quotas, so content, progression and saved levels use the same rules.
- Initialize the daily question clock when local progress is first loaded without incrementing the display count, so startup cannot compete with first-run onboarding.
- Android releases use an AAB with a fast-follow Play Asset Delivery recitations pack; prepare it after the static build and before Capacitor sync so audio is not duplicated in the base download. The prepare script keeps surahs in the base app up to a first-download target (`RECITATION_BASE_TARGET_MB`) and lists them in `base-files.json`, which the app reads to pick base or pack per file. Web assets stay unchanged. Re-query pack locations on each launch because Play can relocate packs.

- Android builds compile JS/CSS for older WebViews (Chrome 79+, minSdk 24 = Android 7), so older phones can run the APK.
- The phone back button goes back through WebView history and exits the app only when there is no previous page (MainActivity callback).
- Personal data (listening/reading position, notes, memorization plan, stats) stays in localStorage via `src/quran/lib/personal-store.ts`; memorization rules are pure functions in `src/quran/lib/hifz.ts` with tests, so nothing personal leaves the phone.
- The murattal player's resume, speed, sleep timer and A–B/repeat-count features hang off the existing exact-seek `seekTo`, so resumed and looped positions stay frame-accurate.
- Unified search matches and highlights via `normalizeWithMap` in `quran-search.ts`, so diacritic-free queries highlight the original diacritized words.
- Share-as-image draws on a canvas and uses @capacitor/share + filesystem on native (WebView has no Web Share for files).
- The Android home-screen widget reads prayer times the prayer page pushes through the `PrayerWidget` plugin (SharedPreferences) and re-schedules itself after each prayer.
- Recitation practice aligns speech-to-text against the ayah words with the pure `alignRecitation` in `src/quran/lib/recitation-check.ts` (tested), recomputed from the full transcript so partial results never double-count; speech uses `@capacitor-community/speech-recognition` on Android (RECORD_AUDIO) and Web Speech in browsers.
- Memorization reminders (ids 3, 4) are scheduled inside `applyReminders`, because it cancels and re-creates every pending notification.
- Quran meanings in the added languages are read from jsDelivr (`quran-translation-online.ts`), saved per surah in the Cache API and downloadable whole for offline use; English stays bundled as the fallback, so the app size does not grow with each language.
- "Free up space" (Settings) deletes Cache API downloads individually and the Play fast-follow pack as a whole via `RecitationAssets.remove()`; a localStorage flag stops `AppPreparation` from re-downloading a pack the user removed, and base-app surahs can never be deleted.
