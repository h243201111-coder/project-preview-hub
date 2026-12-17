export const APP_LANGUAGES = ["ar", "en", "fr", "de", "ru", "id"] as const;
export type AppLanguage = (typeof APP_LANGUAGES)[number];
/** Languages added after English; whatever they lack falls back to the English version. */
export type ExtraLanguage = Exclude<AppLanguage, "ar" | "en">;
export const LANGUAGE_KEY = "quran-app-language";

type LanguageInfo = {
  /** Name of the language written in itself, shown on the picker. */
  label: string; locale: string;
  /** English name, used when asking the answer service to reply in this language. */
  name: string;
  /** Hadith edition prefix and the books published in it; other books are shown in English. */
  hadith: { prefix: string; books: string[] };
  /** Tafsir editions: full page and the brief window. Missing ones fall back to English. */
  tafsir: string; tafsirBrief: string; tafsirLabel: string;
  quranTitle: string; quranSubtitle: string; quranSource: string;
};

export const LANGUAGE_INFO: Record<AppLanguage, LanguageInfo> = {
  ar: { label: "العربية", locale: "ar-SA", name: "Arabic", hadith: { prefix: "ara", books: ["nawawi", "bukhari", "muslim", "abudawud", "tirmidhi"] }, tafsir: "ar-tafsir-muyassar", tafsirBrief: "ar-tafsir-muyassar", tafsirLabel: "التفسير الميسّر", quranTitle: "القرآن الكريم بالإنجليزية", quranSubtitle: "ترجمة معاني القرآن كاملة · 114 سورة", quranSource: "Muhammad Asad · The Message of the Qur’an" },
  en: { label: "English", locale: "en-US", name: "English", hadith: { prefix: "eng", books: ["nawawi", "bukhari", "muslim", "abudawud", "tirmidhi"] }, tafsir: "en-tafisr-ibn-kathir", tafsirBrief: "en-tafsir-al-mukhtasar", tafsirLabel: "Ibn Kathir · English edition", quranTitle: "Quran in English", quranSubtitle: "Complete translation of the meanings · 114 surahs", quranSource: "Muhammad Asad · The Message of the Qur’an" },
  fr: { label: "Français", locale: "fr-FR", name: "French", hadith: { prefix: "fra", books: ["nawawi", "bukhari", "muslim", "abudawud"] }, tafsir: "french-mokhtasar", tafsirBrief: "french-mokhtasar", tafsirLabel: "Al-Mukhtasar · édition française", quranTitle: "Le Coran en français", quranSubtitle: "Traduction complète des sens · 114 sourates", quranSource: "Muhammad Hamidullah" },
  de: { label: "Deutsch", locale: "de-DE", name: "German", hadith: { prefix: "deu", books: [] }, tafsir: "en-tafisr-ibn-kathir", tafsirBrief: "en-tafsir-al-mukhtasar", tafsirLabel: "Ibn Kathir · English edition", quranTitle: "Der Koran auf Deutsch", quranSubtitle: "Vollständige Übersetzung der Bedeutungen · 114 Suren", quranSource: "Frank Bubenheim & Nadeem Elyas" },
  ru: { label: "Русский", locale: "ru-RU", name: "Russian", hadith: { prefix: "rus", books: ["bukhari", "muslim", "abudawud"] }, tafsir: "russian-mokhtasar", tafsirBrief: "russian-mokhtasar", tafsirLabel: "Аль-Мухтасар · русское издание", quranTitle: "Коран на русском", quranSubtitle: "Полный перевод смыслов · 114 сур", quranSource: "Эльмир Кулиев" },
  id: { label: "Indonesia", locale: "id-ID", name: "Indonesian", hadith: { prefix: "ind", books: ["bukhari", "muslim", "abudawud", "tirmidhi"] }, tafsir: "indonesian-mokhtasar", tafsirBrief: "indonesian-mokhtasar", tafsirLabel: "Al-Mukhtasar · edisi Indonesia", quranTitle: "Al-Qur’an dalam bahasa Indonesia", quranSubtitle: "Terjemahan makna lengkap · 114 surah", quranSource: "Kementerian Agama Republik Indonesia" },
};

export const isAppLanguage = (value: unknown): value is AppLanguage => (APP_LANGUAGES as readonly unknown[]).includes(value);
export const isExtraLanguage = (language: AppLanguage): language is ExtraLanguage => language !== "ar" && language !== "en";

export function resolveLanguage(saved: string | null, _device: string): AppLanguage {
  return isAppLanguage(saved) ? saved : "ar";
}
export function questionLanguage(question: string): "ar" | "en" {
  const arabic = question.match(/[\u0621-\u064A]/g)?.length ?? 0;
  const english = question.match(/[a-z]/gi)?.length ?? 0;
  return english > arabic ? "en" : "ar";
}
