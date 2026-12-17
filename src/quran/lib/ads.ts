import { Capacitor } from "@capacitor/core";
import { canShowInterstitial, isBannerOnlyPage } from "./credits";

// Real AdMob unit ids supplied by the user (2026-10-25). Live ads, not test ads.
export const AD_IDS = {
  banner: "ca-app-pub-4072506919111365/9417628859",
  interstitial: "ca-app-pub-4072506919111365/6316822793",
  rewarded: "ca-app-pub-4072506919111365/4165302170",
};
const TESTING = false;

export const adsAvailable = () => Capacitor.isNativePlatform();
const lib = () => import("@capacitor-community/admob");

let ready: Promise<void> | null = null;
function init() {
  if (!ready) {
    ready = lib()
      .then(({ AdMob }) => AdMob.initialize({ initializeForTesting: TESTING }))
      .then(() => listenToBanner())
      .catch((error) => { ready = null; throw error; });
  }
  return ready;
}

/* ── Bottom banner (every page except home) ─────────────────────────── */
let bannerWanted = false;
let bannerShown = false;
let bannerWork: Promise<void> | null = null;
let bannerRetry: ReturnType<typeof setTimeout> | null = null;

/** Reserves room at the bottom of the page for the banner so it never covers content. */
function setBannerSpace(px: number) {
  document.documentElement.style.setProperty("--ad-banner-height", `${Math.max(0, Math.round(px))}px`);
}

async function listenToBanner() {
  const { AdMob, BannerAdPluginEvents } = await lib();
  await AdMob.addListener(BannerAdPluginEvents.SizeChanged, (size) => {
    setBannerSpace(bannerWanted ? size.height : 0);
  });
  await AdMob.addListener(BannerAdPluginEvents.FailedToLoad, () => {
    // No ad right now: free the space and try again in a minute while still on an ad page.
    setBannerSpace(0);
    bannerShown = false;
    if (bannerRetry) clearTimeout(bannerRetry);
    bannerRetry = setTimeout(() => { bannerRetry = null; void syncBanner(); }, 60_000);
  });
}

async function syncBanner(): Promise<void> {
  if (bannerWork) return bannerWork;
  bannerWork = (async () => {
    while (bannerWanted !== bannerShown) {
      const target = bannerWanted;
      try {
        await init();
        const { AdMob, BannerAdPosition, BannerAdSize } = await lib();
        if (target) {
          await AdMob.showBanner({
            adId: AD_IDS.banner,
            adSize: BannerAdSize.ADAPTIVE_BANNER,
            position: BannerAdPosition.BOTTOM_CENTER,
            margin: 0,
            isTesting: TESTING,
          });
        } else {
          await AdMob.hideBanner();
          setBannerSpace(0);
        }
        bannerShown = target;
      } catch {
        break; // ad service unavailable; the app keeps working without it
      }
    }
  })().finally(() => { bannerWork = null; });
  return bannerWork;
}

export function setBanner(visible: boolean) {
  if (!adsAvailable()) return Promise.resolve();
  bannerWanted = visible;
  if (!visible) setBannerSpace(0);
  return syncBanner();
}

/* ── Full-screen image ad on navigation ─────────────────────────────── */
let lastInterstitial = 0;
let interstitialLoaded = false;
let interstitialLoading = false;

/** Loads the next image ad in the background; loading never shows anything. */
async function preloadInterstitial() {
  if (interstitialLoaded || interstitialLoading) return;
  interstitialLoading = true;
  try {
    await init();
    const { AdMob } = await lib();
    await AdMob.prepareInterstitial({ adId: AD_IDS.interstitial, isTesting: TESTING });
    interstitialLoaded = true;
  } catch { /* no interstitial available */ }
  finally { interstitialLoading = false; }
}

/**
 * Called once per page change. An image ad shows only at that moment and only when one is already
 * loaded, so an ad never pops up later while the user is staying inside a page.
 */
export async function onPageChange(path: string) {
  if (!adsAvailable()) return;
  if (!interstitialLoaded) {
    // Not ready at the moment of navigation: get one ready for a later page change instead.
    await preloadInterstitial();
    return;
  }
  // Never interrupt prayer tools, recitation players or the written reader; banners remain enabled.
  if (isBannerOnlyPage(path) || isBannerOnlyPage(window.location.pathname)) return;
  // Image interstitial: at most once every 4 minutes.
  if (!canShowInterstitial(lastInterstitial, Date.now())) return;
  interstitialLoaded = false;
  try {
    const { AdMob } = await lib();
    await AdMob.showInterstitial();
    lastInterstitial = Date.now();
  } catch { /* the loaded ad expired; the next page change loads a new one */ }
}

/* ── Rewarded video (Illuminated Book credits) ──────────────────────── */
/**
 * Plays one rewarded video and waits until it is closed.
 * Resolves true only if Google reported the reward; closing early or a load failure resolves false.
 */
let rewardedBusy = false;
async function playRewarded(adId: string): Promise<boolean> {
  // Never run two rewarded ads at once (double taps would show extra ads for one reward).
  if (rewardedBusy) return false;
  rewardedBusy = true;
  try { return await playRewardedOnce(adId); } finally { rewardedBusy = false; }
}
async function playRewardedOnce(adId: string): Promise<boolean> {
  if (isBannerOnlyPage(window.location.pathname)) return false;
  const handles: Array<{ remove: () => Promise<void> }> = [];
  try {
    await init();
    const { AdMob, RewardAdPluginEvents } = await lib();
    let rewarded = false;
    let finish: () => void = () => {};
    const closed = new Promise<void>((resolve) => { finish = resolve; });
    handles.push(await AdMob.addListener(RewardAdPluginEvents.Rewarded, () => { rewarded = true; }));
    handles.push(await AdMob.addListener(RewardAdPluginEvents.Dismissed, () => finish()));
    handles.push(await AdMob.addListener(RewardAdPluginEvents.FailedToShow, () => finish()));
    // Retry loading a few times so a momentary "no fill" does not end the package.
    let loaded = false;
    for (let attempt = 0; attempt < 3 && !loaded; attempt++) {
      try { await AdMob.prepareRewardVideoAd({ adId, isTesting: TESTING }); loaded = true; }
      catch { if (attempt < 2) await new Promise((r) => setTimeout(r, 2500 * (attempt + 1))); }
    }
    if (!loaded) return false;
    if (isBannerOnlyPage(window.location.pathname)) return false;
    // showRewardVideoAd only settles once the reward is earned, so wait for the ad to close instead.
    void AdMob.showRewardVideoAd().then(() => { rewarded = true; }, () => finish());
    await closed;
    return rewarded;
  } catch {
    return false;
  } finally {
    await Promise.all(handles.map((h) => h.remove().catch(() => {})));
  }
}

/** Shows one rewarded video; resolves true only if Google reports the reward. */
export async function showRewarded(): Promise<boolean> {
  return playRewarded(AD_IDS.rewarded);
}
