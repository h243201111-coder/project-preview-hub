import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import path from "node:path";
import { hadithBookUrl, isBundledHadithBook } from "@/quran/lib/hadith-list";
import { pickTafsir } from "@/quran/lib/tafsir-online";

describe("hadith books: half inside the app, half online", () => {
  it("keeps Nawawi, Bukhari and Muslim inside the app in both languages", () => {
    for (const book of ["ara-nawawi", "ara-bukhari", "ara-muslim"]) {
      expect(isBundledHadithBook(book)).toBe(true);
      for (const language of ["ar", "en"] as const) {
        const url = hadithBookUrl(book, language);
        expect(url.startsWith("/data/hadith/")).toBe(true);
        expect(existsSync(path.resolve(process.cwd(), "public" + url))).toBe(true);
      }
    }
  });

  it("reads Abu Dawud and Tirmidhi from the internet and no longer ships them", () => {
    for (const book of ["ara-abudawud", "ara-tirmidhi"]) {
      expect(isBundledHadithBook(book)).toBe(false);
      expect(hadithBookUrl(book, "ar")).toMatch(/^https:\/\/.+\/ara-/);
      expect(hadithBookUrl(book, "en")).toMatch(/^https:\/\/.+\/eng-/);
      expect(existsSync(path.resolve(process.cwd(), `public/data/hadith/${book}.json`))).toBe(false);
    }
  });
});

describe("tafsir of one ayah", () => {
  const ayahs = [{ surah: 2, ayah: 1, text: "one" }, { surah: 2, ayah: 2, text: "two and three" }, { surah: 2, ayah: 4, text: "four" }];
  it("uses the ayah's own tafsir", () => expect(pickTafsir(ayahs, 4)).toBe("four"));
  it("falls back to the group's first verse when the ayah has none", () => expect(pickTafsir(ayahs, 3)).toBe("two and three"));
});
