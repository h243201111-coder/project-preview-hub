import { LANGUAGE_INFO, type AppLanguage } from "./language";
/** Books shipped inside the app. The others are read online and can be saved for reading without internet. */
export const BUNDLED_HADITH_BOOKS = ["nawawi", "bukhari", "muslim"];
const ONLINE_HADITH_BASE = "https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions";

const bookOf = (edition: string) => edition.replace(/^[a-z]{3}-/, "");
export const isBundledHadithBook = (arabicEdition: string) => BUNDLED_HADITH_BOOKS.includes(bookOf(arabicEdition));

/** Edition of a book in the chosen language; English when the book is not published in that language. */
export function hadithEditionFor(arabicEdition: string, language: AppLanguage): string {
  const book = bookOf(arabicEdition);
  const { prefix, books } = LANGUAGE_INFO[language].hadith;
  return `${books.includes(book) ? prefix : "eng"}-${book}`;
}

/** Address of one book in the chosen language: inside the app when bundled, on the internet otherwise. */
export function hadithBookUrl(arabicEdition: string, language: AppLanguage): string {
  const edition = hadithEditionFor(arabicEdition, language);
  return isBundledHadithBook(arabicEdition) ? `/data/hadith/${edition}.json` : `${ONLINE_HADITH_BASE}/${edition}.json`;
}
export const isOnlineHadithUrl = (url: string) => !url.startsWith("/");

export interface HadithEntry {
  hadithnumber: number;
  text: string;
}

/** The reader never shows more than this many hadiths from one book. */
export const HADITH_OFFLINE_LIMIT = 300;

/**
 * Keeps only the hadiths whose text is really present in the bundled book.
 * Blank rows would otherwise render as cards holding just a number and the buttons.
 */
export function readHadithList(data: unknown): HadithEntry[] {
  const book = data as { hadiths?: unknown[]; hadith?: unknown[] } | null;
  const list = book?.hadiths ?? book?.hadith ?? [];
  return list
    .map((entry) => {
      const hadith = entry as { hadithnumber?: number; text?: string; arab?: string };
      return {
        hadithnumber: hadith.hadithnumber ?? 0,
        text: (hadith.text?.trim() || hadith.arab || "").trim(),
      };
    })
    .filter((hadith) => hadith.text.length > 0);
}
