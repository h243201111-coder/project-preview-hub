import surahs from "@/quran/data/surah-meta.json";
import { queryOptions } from "@tanstack/react-query";
import { isExtraLanguage, type AppLanguage } from "./language";
import { loadOnlineTranslation } from "./quran-translation-online";

export const ENGLISH_QURAN_SOURCE = "Muhammad Asad · The Message of the Qur’an";
export const englishSurahs = surahs;
export type EnglishSurah = { number: number; ayahs: { number: number; text: string; arabic: string }[] };
const chapters = import.meta.glob<{ default: EnglishSurah }>("../data/english/*.json");
export async function loadEnglishSurah(number: number) {
  const load = chapters[`../data/english/${number}.json`];
  if (!load) throw new Error("Surah not found");
  return (await load()).default;
}
export const englishSurahOptions = (number: number) => queryOptions({
  queryKey: ["english-quran", number],
  queryFn: () => loadEnglishSurah(number),
  staleTime: Infinity,
});
/** Meanings of one surah in the app language (index 0 = verse 1); the added languages are read online or from the saved copy. */
export async function loadTranslationStrict(language: AppLanguage, number: number): Promise<string[]> {
  if (isExtraLanguage(language)) return loadOnlineTranslation(language, number);
  return (await loadEnglishSurah(number)).ayahs.map(a => a.text);
}
/** Same, but falls back to the English meanings kept inside the app when there is no internet and no saved copy. */
export async function loadQuranTranslation(language: AppLanguage, number: number): Promise<string[]> {
  try { return await loadTranslationStrict(language, number); }
  catch { return (await loadEnglishSurah(number)).ayahs.map(a => a.text); }
}
export const quranTranslationOptions = (language: AppLanguage, number: number) => queryOptions({
  queryKey: ["quran-translation", isExtraLanguage(language) ? language : "en", number],
  queryFn: () => loadTranslationStrict(language, number),
  staleTime: Infinity,
  retry: 1,
});
