import surahs from "@/quran/data/surah-meta.json";
import { queryOptions } from "@tanstack/react-query";
import { isExtraLanguage, type AppLanguage } from "./language";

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
const translated = import.meta.glob<{ default: string[] }>("../data/translations/*/*.json");
/** Meanings of one surah in the app language, verse by verse (index 0 = verse 1); Arabic and unknown languages get English. */
export async function loadQuranTranslation(language: AppLanguage, number: number): Promise<string[]> {
  const load = isExtraLanguage(language) ? translated[`../data/translations/${language}/${number}.json`] : undefined;
  if (load) return (await load()).default;
  return (await loadEnglishSurah(number)).ayahs.map(a => a.text);
}
export const quranTranslationOptions = (language: AppLanguage, number: number) => queryOptions({
  queryKey: ["quran-translation", isExtraLanguage(language) ? language : "en", number],
  queryFn: () => loadQuranTranslation(language, number),
  staleTime: Infinity,
});
