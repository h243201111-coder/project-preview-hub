/** Tafsir is read from the internet so it does not add to the app's download size. */
const BASE = "https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir";

export const TAFSIR_EDITION = {
  ar: "ar-tafsir-muyassar",
  en: "en-tafisr-ibn-kathir",
  enBrief: "en-tafsir-al-mukhtasar",
} as const;
/** Edition name on the tafsir source; the per-language ones are listed in LANGUAGE_INFO. */
export type TafsirEdition = string;
export type TafsirAyah = { ayah: number; surah: number; text: string };

const surahCache = new Map<string, Promise<TafsirAyah[]>>();

export function loadTafsirSurah(edition: TafsirEdition, surah: number): Promise<TafsirAyah[]> {
  const key = `${edition}/${surah}`;
  let hit = surahCache.get(key);
  if (!hit) {
    hit = fetch(`${BASE}/${key}.json`).then(async (response) => {
      if (!response.ok) throw new Error("tafsir unavailable");
      const data = (await response.json()) as TafsirAyah[] | { ayahs: TafsirAyah[] };
      return Array.isArray(data) ? data : data.ayahs;
    });
    hit.catch(() => surahCache.delete(key));
    surahCache.set(key, hit);
  }
  return hit;
}

/** Some editions explain a group of verses under its first verse, so fall back to the nearest earlier one. */
export function pickTafsir(ayahs: TafsirAyah[], ayah: number): string {
  let best: TafsirAyah | undefined;
  for (const entry of ayahs) {
    if (entry.ayah <= ayah && entry.text.trim() && (!best || entry.ayah > best.ayah)) best = entry;
  }
  return best?.text.trim() ?? "";
}

export async function loadTafsirAyah(edition: TafsirEdition, surah: number, ayah: number): Promise<string> {
  try {
    const response = await fetch(`${BASE}/${edition}/${surah}/${ayah}.json`);
    if (response.ok) {
      const data = (await response.json()) as Partial<TafsirAyah>;
      if (data.text?.trim()) return data.text.trim();
    }
  } catch { /* fall back to the surah file */ }
  const text = pickTafsir(await loadTafsirSurah(edition, surah), ayah);
  if (!text) throw new Error("tafsir unavailable");
  return text;
}
