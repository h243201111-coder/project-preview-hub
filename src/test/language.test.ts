import { describe, expect, it } from "vitest";
import { questionLanguage, resolveLanguage } from "@/quran/lib/language";
import { englishSurahs } from "@/quran/lib/english-quran";

describe("Arabic and English app language", () => {
  it("uses the saved choice before the phone language", () => {
    expect(resolveLanguage("ar", "en-US")).toBe("ar");
    expect(resolveLanguage("en", "ar-SA")).toBe("en");
  });
  it("never switches automatically based on phone language", () => {
    expect(resolveLanguage(null, "en-GB")).toBe("ar");
    expect(resolveLanguage(null, "fr-FR")).toBe("ar");
  });
  it("answers in the language of the question", () => {
    expect(questionLanguage("What is patience in the Quran?")).toBe("en");
    expect(questionLanguage("ما فضل الصبر؟")).toBe("ar");
  });
  it("includes the complete English Quran", () => {
    expect(englishSurahs).toHaveLength(114);
    expect(englishSurahs.reduce((total, surah) => total + surah.numberOfAyahs, 0)).toBe(6236);
  });
});

describe("added languages (French, German, Russian, Indonesian)", () => {
  it("keeps a saved added language", () => {
    expect(resolveLanguage("fr", "ar-SA")).toBe("fr");
    expect(resolveLanguage("xx", "fr-FR")).toBe("ar");
  });
  it("words every interface text in each added language", async () => {
    const { ENGLISH } = await import("@/quran/lib/translations");
    const { CONTENT_ENGLISH } = await import("@/quran/lib/content-translations");
    const interfaceKeys = Object.keys(ENGLISH).filter(key => !(key in CONTENT_ENGLISH));
    for (const language of ["fr", "de", "ru", "id"] as const) {
      const dictionary = (await import(`../quran/data/i18n/${language}.json`)).default as Record<string, string>;
      expect(interfaceKeys.filter(key => !dictionary[key])).toEqual([]);
    }
  });
  it("shows the added language, then English, for text it lacks", async () => {
    const { localizeText, pickText } = await import("@/quran/lib/localized-content");
    const { loadDictionary } = await import("@/quran/lib/dictionaries");
    await loadDictionary("fr");
    expect(localizeText("الرئيسية", "fr")).toBe("Accueil");
    expect(pickText("نص غير مترجم", "Untranslated text", "fr")).toBe("Untranslated text");
  });
});
