import { beforeEach, describe, expect, it, vi } from "vitest";

const ads = vi.hoisted(() => ({
  initialize: vi.fn().mockResolvedValue(undefined),
  addListener: vi.fn().mockResolvedValue({ remove: vi.fn().mockResolvedValue(undefined) }),
  prepareInterstitial: vi.fn().mockResolvedValue(undefined),
  showInterstitial: vi.fn().mockResolvedValue(undefined),
  prepareRewardVideoAd: vi.fn().mockResolvedValue(undefined),
  showRewardVideoAd: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => true } }));
vi.mock("@capacitor-community/admob", () => ({
  AdMob: ads,
  BannerAdPluginEvents: { SizeChanged: "size", FailedToLoad: "failed" },
  RewardAdPluginEvents: { Rewarded: "reward", Dismissed: "dismissed", FailedToShow: "failed" },
}));

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  ads.prepareInterstitial.mockResolvedValue(undefined);
  window.history.replaceState({}, "", "/");
});

describe("native banner-only enforcement", () => {
  it.each(["/prayer-times", "/qibla", "/quran-audio/1", "/quran-tajweed/1", "/quran-written/1"])("blocks all full-screen ads on %s", async path => {
    const { onPageChange, showRewarded } = await import("@/quran/lib/ads");
    await onPageChange("/hadith"); // an image ad is loaded and waiting
    window.history.replaceState({}, "", path);
    await onPageChange(path);
    expect(await showRewarded()).toBe(false);
    expect(ads.showInterstitial).not.toHaveBeenCalled();
    expect(ads.prepareRewardVideoAd).not.toHaveBeenCalled();
    expect(ads.showRewardVideoAd).not.toHaveBeenCalled();
  });
});

describe("image ads appear only at the moment of navigation", () => {
  it("never shows an ad that finished loading after the page opened", async () => {
    window.history.replaceState({}, "", "/hadith");
    const { onPageChange } = await import("@/quran/lib/ads");
    await onPageChange("/hadith");
    expect(ads.prepareInterstitial).toHaveBeenCalledOnce();
    expect(ads.showInterstitial).not.toHaveBeenCalled();
  });

  it("shows the already loaded ad on the next page change", async () => {
    const { onPageChange } = await import("@/quran/lib/ads");
    await onPageChange("/hadith");
    window.history.replaceState({}, "", "/duas");
    await onPageChange("/duas");
    expect(ads.showInterstitial).toHaveBeenCalledOnce();
  });

  it("waits four minutes before the next image ad", async () => {
    const { onPageChange } = await import("@/quran/lib/ads");
    await onPageChange("/hadith");
    await onPageChange("/duas");
    await onPageChange("/hadith");
    await onPageChange("/duas");
    expect(ads.showInterstitial).toHaveBeenCalledOnce();
  });
});
