import { ENGLISH } from "./translations";
import { loadQuranTranslation, englishSurahs } from "./english-quran";
import { LANGUAGE_INFO, type AppLanguage } from "./language";
import { loadTafsirSurah, pickTafsir } from "./tafsir-online";
import { dictionaryFor } from "./dictionaries";
import { hadithEditionFor } from "./hadith-list";

const lookup = (text: string, language: AppLanguage) =>
  language === "ar" ? text : dictionaryFor(language)?.[text.trim()] ?? ENGLISH[text.trim()] ?? text;

export function localizeText(text: string, language: AppLanguage, ...values: (string | number)[]) {
  return lookup(text, language).replace(/\{(\d+)\}/g, (match, n: string) => {
    const value = values[Number(n)];
    return value === undefined ? match : typeof value === "string" ? lookup(value, language) : String(value);
  });
}

/** Text written in the code as an Arabic/English pair: other languages use their own wording, else the English. */
export function pickText(ar: string, en: string, language: AppLanguage): string {
  return language === "ar" ? ar : language === "en" ? en : dictionaryFor(language)?.[ar.trim()] ?? en;
}
/** Text that only exists in English in the code (stored under a "§" key in the added languages). */
export function fromEnglish(en: string, language: AppLanguage): string {
  return dictionaryFor(language)?.[`§${en}`] ?? en;
}

export const hadithEdition = (arabicEdition: string, language: AppLanguage) => hadithEditionFor(arabicEdition, language);

/** Reference IDs remain unchanged; only the displayed edition changes. */
export async function localizeReference<T extends { id: string; label: string; text: string }>(reference: T, language: AppLanguage): Promise<T> {
  if (language === "ar") return reference;
  const match = /^q(\d+):(\d+)$/.exec(reference.id);
  if (!match) return { ...reference, label: localizeText(reference.label, language), text: localizeText(reference.text, language) };
  const surahNumber = Number(match[1]);
  const ayahNumber = Number(match[2]);
  const info = LANGUAGE_INFO[language];
  const [verses, tafsir] = await Promise.all([loadQuranTranslation(language, surahNumber), loadTafsirSurah(info.tafsir, surahNumber).catch(() => [])]);
  const meta = englishSurahs.find(s => s.number === surahNumber);
  const source = info.tafsirLabel.split(" · ")[0] ?? "";
  return { ...reference, label: `${meta?.englishName ?? surahNumber} ${surahNumber}:${ayahNumber} — ${source}`, text: `${verses[ayahNumber - 1] ?? ""}\n\n${source}:\n${pickTafsir(tafsir, ayahNumber)}` };
}
