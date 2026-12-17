import type { ExtraLanguage } from "./language";

/**
 * Quran meanings in the added languages are read from the internet so they do not add to the app's
 * download size. Every surah that was opened, or the whole translation when the user downloads it,
 * is kept on the phone and then works without internet.
 */
const BASE = "https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions";
export const TRANSLATION_EDITION: Record<ExtraLanguage, string> = {
  fr: "fra-muhammadhamidul",
  de: "deu-frankbubenheima",
  ru: "rus-elmirkuliev",
  id: "ind-indonesianislam",
};
const CACHE_NAME = "quran-translations-v1";
export const TRANSLATION_EVENT = "quran-translation-updated";
export const translationUrl = (language: ExtraLanguage, surah: number) => `${BASE}/${TRANSLATION_EDITION[language]}/${surah}.min.json`;

async function openCache(): Promise<Cache | null> {
  try { return typeof caches === "undefined" ? null : await caches.open(CACHE_NAME); } catch { return null; }
}

/** Verse texts in order (index 0 = verse 1), from the source's file or from the copy kept on the phone. */
export function readTranslationVerses(data: unknown): string[] {
  if (Array.isArray(data)) return data.filter((v): v is string => typeof v === "string");
  const chapter = (data as { chapter?: { verse?: number; text?: string }[] } | null)?.chapter;
  if (!Array.isArray(chapter)) return [];
  return [...chapter].sort((a, b) => (a.verse ?? 0) - (b.verse ?? 0)).map(v => (v.text ?? "").trim());
}

/** The same file on several addresses: the source sometimes refuses one file for a while, so the next address is tried. */
export function translationMirrors(language: ExtraLanguage, surah: number): string[] {
  const path = `${TRANSLATION_EDITION[language]}/${surah}`;
  return [
    `${BASE}/${path}.min.json`,
    `${BASE}/${path}.json`,
    `https://fastly.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions/${path}.min.json`,
    `https://raw.githubusercontent.com/fawazahmed0/quran-api/1/editions/${path}.min.json`,
  ];
}
async function fetchVerses(language: ExtraLanguage, surah: number, signal?: AbortSignal): Promise<string[]> {
  for (const address of translationMirrors(language, surah)) {
    try {
      const response = await fetch(address, { signal });
      if (!response.ok) continue;
      const verses = readTranslationVerses(await response.json());
      if (verses.length) return verses;
    } catch (error) {
      if (signal?.aborted) throw error;
    }
  }
  throw new Error("translation unavailable");
}

const pending = new Map<string, Promise<string[]>>();

/** Meanings of one surah: the saved copy first, the internet otherwise. Throws when neither is available. */
export function loadOnlineTranslation(language: ExtraLanguage, surah: number, signal?: AbortSignal): Promise<string[]> {
  const url = translationUrl(language, surah);
  const running = pending.get(url);
  if (running) return running;
  const job = (async () => {
    const cache = await openCache();
    try {
      const saved = await cache?.match(url);
      if (saved) {
        const verses = readTranslationVerses(await saved.json());
        if (verses.length) return verses;
      }
    } catch { /* a damaged copy is replaced below */ }
    const verses = await fetchVerses(language, surah, signal);
    // Saving is best-effort: a full or restricted storage must never block reading.
    try { await cache?.put(url, new Response(JSON.stringify(verses), { headers: { "Content-Type": "application/json" } })); } catch { /* read online next time */ }
    return verses;
  })();
  pending.set(url, job);
  void job.catch(() => undefined).then(() => pending.delete(url));
  return job;
}

const SURAHS = 114;
/** How many surahs of a translation are kept on the phone. */
export async function savedTranslationCount(language: ExtraLanguage): Promise<number> {
  const cache = await openCache();
  if (!cache) return 0;
  try {
    const prefix = `${BASE}/${TRANSLATION_EDITION[language]}/`;
    return (await cache.keys()).filter(request => request.url.startsWith(prefix)).length;
  } catch { return 0; }
}
export const isTranslationSaved = async (language: ExtraLanguage) => (await savedTranslationCount(language)) >= SURAHS;

/** Whether this phone can keep the translation for use without internet. */
export const canSaveTranslations = async () => (await openCache()) !== null;

/** Downloads the whole translation so it works without internet; safe to stop and resume. */
export async function downloadTranslation(language: ExtraLanguage, onProgress?: (percent: number) => void, signal?: AbortSignal) {
  if (!(await openCache())) throw new Error("storage unavailable");
  let done = 0;
  const numbers = Array.from({ length: SURAHS }, (_, i) => i + 1);
  // A few at a time: fast on good connections without flooding weak ones.
  const worker = async () => {
    for (let n = numbers.shift(); n !== undefined; n = numbers.shift()) {
      if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
      await loadOnlineTranslation(language, n, signal);
      done += 1;
      onProgress?.(Math.round((done / SURAHS) * 100));
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  if (!(await isTranslationSaved(language))) throw new Error("storage unavailable");
  window.dispatchEvent(new Event(TRANSLATION_EVENT));
}

export async function removeTranslation(language: ExtraLanguage) {
  const cache = await openCache();
  if (!cache) return;
  const prefix = `${BASE}/${TRANSLATION_EDITION[language]}/`;
  for (const request of await cache.keys()) if (request.url.startsWith(prefix)) await cache.delete(request);
  window.dispatchEvent(new Event(TRANSLATION_EVENT));
}
