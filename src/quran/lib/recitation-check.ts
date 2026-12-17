/** Recitation checking: aligns what the reader said with the expected ayah words. Pure functions. */
import { normalizeArabic } from "./quran-search";

export type WordStatus = "pending" | "correct" | "skipped" | "wrong";
export interface ExpectedWord { ayah: number; text: string; norm: string }

const clean = (w: string) => normalizeArabic(w).replace(/[^\u0621-\u064A]/g, "");

export function splitWords(ayahs: { numberInSurah: number; text: string }[]): ExpectedWord[] {
  return ayahs.flatMap((a) => a.text.split(/\s+/).filter(Boolean)
    .map((text) => ({ ayah: a.numberInSurah, text, norm: clean(text) })).filter((w) => w.norm));
}

function editDistance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]!; row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j]!;
      row[j] = Math.min(row[j]! + 1, row[j - 1]! + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return row[b.length]!;
}

/** 0..1, 1 = identical. Recognizers often drop the hamza/alif, so those are ignored. */
export function similarity(a: string, b: string): number {
  const x = a.replace(/[ءا]/g, ""), y = b.replace(/[ءا]/g, "");
  if (x === y) return 1;
  const len = Math.max(x.length, y.length) || 1;
  return 1 - editDistance(x, y) / len;
}

const MATCH = 0.8, CLOSE = 0.45, LOOKAHEAD = 25;

/** Statuses for every expected word, plus what was said for wrong ones. Recomputed from the whole transcript each time. */
export function alignRecitation(expected: ExpectedWord[], transcript: string) {
  const spoken = transcript.split(/\s+/).map(clean).filter(Boolean);
  const status: WordStatus[] = expected.map(() => "pending");
  const said: Record<number, string> = {};
  let p = 0;
  for (const w of spoken) {
    if (p >= expected.length) break;
    if (similarity(w, expected[p]!.norm) >= MATCH) { status[p++] = "correct"; continue; }
    // the reader may have skipped a word or an ayah: look ahead for a confident match (two in a row when possible)
    let jump = -1;
    for (let k = p + 1; k < Math.min(expected.length, p + LOOKAHEAD); k++) {
      if (similarity(w, expected[k]!.norm) >= 0.9 && expected[k]!.norm.length >= 2) { jump = k; break; }
    }
    if (jump > 0 && similarity(w, expected[p]!.norm) < CLOSE) {
      for (let k = p; k < jump; k++) status[k] = "skipped";
      status[jump] = "correct"; p = jump + 1; continue;
    }
    if (similarity(w, expected[p]!.norm) >= CLOSE) { status[p] = "wrong"; said[p] = w; p++; continue; }
    // unrelated noise: ignore it
  }
  return { status, said, position: p };
}

/** Articulation points (makharij) for letters, used to explain mistakes. */
export const MAKHARIJ: { name: string; letters: string; tip: string }[] = [
  { name: "الجوف", letters: "اوي", tip: "حروف المد تخرج من الفراغ داخل الفم والحلق؛ أعطها حقها من المد دون نبر." },
  { name: "أقصى الحلق", letters: "ءه", tip: "الهمزة والهاء من أبعد الحلق؛ لا تُسقط الهمزة ولا تُخفِ الهاء." },
  { name: "وسط الحلق", letters: "عح", tip: "العين والحاء من وسط الحلق؛ الحاء مهموسة رقيقة والعين مجهورة." },
  { name: "أدنى الحلق", letters: "غخ", tip: "الغين والخاء من أقرب الحلق إلى الفم، وهما حرفا استعلاء مفخمان." },
  { name: "أقصى اللسان", letters: "قك", tip: "القاف أعمق من الكاف ومفخمة، والكاف مرققة مهموسة." },
  { name: "وسط اللسان", letters: "جشي", tip: "من وسط اللسان مع ما يحاذيه من الحنك الأعلى؛ الجيم شديدة مجهورة." },
  { name: "حافة اللسان", letters: "ضل", tip: "الضاد من حافة اللسان مع الأضراس العليا بالاستطالة، ولا تُنطق دالاً أو ظاءً." },
  { name: "طرف اللسان", letters: "نر", tip: "النون والراء من طرف اللسان؛ انتبه لتفخيم الراء وترقيقها." },
  { name: "طرف اللسان مع أصول الثنايا", letters: "طدت", tip: "الطاء مفخمة مطبقة، والدال مجهورة، والتاء مهموسة رقيقة." },
  { name: "طرف اللسان مع الثنايا السفلى", letters: "صزس", tip: "حروف الصفير؛ الصاد مفخمة والسين مرققة والزاي مجهورة." },
  { name: "طرف اللسان مع أطراف الثنايا العليا", letters: "ظذث", tip: "يخرج طرف اللسان قليلاً؛ الظاء مفخمة والذال مجهورة والثاء مهموسة." },
  { name: "الشفتان", letters: "فبمو", tip: "الفاء من باطن الشفة السفلى مع أطراف الثنايا العليا، والباء والميم بانطباق الشفتين." },
  { name: "الخيشوم", letters: "نم", tip: "الغنة تخرج من الأنف في النون والميم المشددتين وعند الإخفاء والإدغام." },
];

/** Letters that differ between the expected word and what was said, mapped to their articulation points. */
export function letterHints(expectedNorm: string, saidNorm: string) {
  const missing = [...new Set([...expectedNorm].filter((c) => !saidNorm.includes(c)))];
  return MAKHARIJ.filter((m) => missing.some((c) => m.letters.includes(c)) && m.name !== "الخيشوم");
}
