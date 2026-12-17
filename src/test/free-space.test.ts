import { afterEach, describe, expect, it, vi } from "vitest";
import { readTranslationVerses, translationUrl } from "@/quran/lib/quran-translation-online";
import { loadQuranTranslation, loadTranslationStrict } from "@/quran/lib/english-quran";
import { clearRecitationAssetsPath, isMurattalOnPhone, setBaseRecitationFiles, setRecitationAssetsPath } from "@/quran/lib/recitation-assets";
import { murattalFileNames } from "@/quran/lib/offline-audio";

afterEach(() => { vi.unstubAllGlobals(); });

describe("Quran translations read online", () => {
  it("reads the verses of the source in verse order", () => {
    expect(readTranslationVerses({ chapter: [{ verse: 2, text: " b " }, { verse: 1, text: "a" }] })).toEqual(["a", "b"]);
    expect(readTranslationVerses(["a", "b"])).toEqual(["a", "b"]);
    expect(readTranslationVerses({ nothing: true })).toEqual([]);
  });
  it("reads each added language from its published edition", () => {
    expect(translationUrl("fr", 2)).toContain("/fra-muhammadhamidul/2.min.json");
    expect(translationUrl("id", 114)).toContain("/ind-indonesianislam/114.min.json");
  });
  it("shows the English meanings kept in the app when there is no internet and no saved copy", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    await expect(loadTranslationStrict("de", 112)).rejects.toThrow();
    const verses = await loadQuranTranslation("de", 112);
    expect(verses).toHaveLength(4);
    expect(verses[0]).toMatch(/[a-z]/i);
  });
  it("tries the next address when the source refuses a file", async () => {
    const fetchMock = vi.fn(async () => fetchMock.mock.calls.length === 1 ? new Response("", { status: 403 }) : new Response(JSON.stringify({ chapter: [{ verse: 1, text: "un" }] })));
    vi.stubGlobal("fetch", fetchMock);
    expect(await loadTranslationStrict("fr", 109)).toEqual(["un"]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  it("uses the translation when the internet answers", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ chapter: [{ verse: 1, text: "eins" }] }))));
    expect(await loadQuranTranslation("de", 108)).toEqual(["eins"]);
  });
});

describe("free up space", () => {
  it("keeps surahs shipped inside the app playable after the added recitations are removed", () => {
    setBaseRecitationFiles(["1.mp3", "114.mp3"]);
    setRecitationAssetsPath("/pack");
    expect(isMurattalOnPhone(murattalFileNames(50))).toBe(true);
    clearRecitationAssetsPath();
    expect(isMurattalOnPhone(murattalFileNames(114))).toBe(true);
    expect(isMurattalOnPhone(murattalFileNames(50))).toBe(false);
    expect(isMurattalOnPhone(murattalFileNames(2))).toBe(false);
    setRecitationAssetsPath("/pack");
    expect(isMurattalOnPhone(murattalFileNames(2))).toBe(true);
    setBaseRecitationFiles([]);
  });
});
