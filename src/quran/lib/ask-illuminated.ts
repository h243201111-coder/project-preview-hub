import { questionLanguage, type AppLanguage } from "./language";
import { readHadithList } from "./hadith-list";
import { localizeReference } from "./localized-content";
import { TOPICS } from "./illuminated-topics";
export type CorpusEntry = { id: string; label: string; text: string };

export type IlluminatedAnswer =
  | { ok: true; answer: string; references: CorpusEntry[]; offline?: boolean }
  | { ok: false; error: string };

const STOP_WORDS = new Set([
  "ما", "من", "في", "عن", "على", "الي", "الى", "هل", "كيف", "لماذا", "متى", "اين",
  "هو", "هي", "هم", "ان", "او", "ثم", "هذا", "هذه", "ذلك", "تلك", "التي", "الذي",
  "الذين", "مع", "كان", "يكون", "تكون", "قد", "لقد", "لا", "لم", "لن", "بل", "كل",
  "بين", "عند", "بعد", "قبل", "حول", "معنى", "معني", "تفسير", "حكم", "ماهو", "ماهي", "اريد",
  "الله", "لله", "فضل", "كيفيه", "طريقه", "احكام", "انواع", "اقسام", "تعريف", "مفهوم", "شروط", "قصه", "ايه", "ايات", "سوره", "ماذا", "قال", "يقول", "ورد", "جاء", "القران", "اذكر", "اشرح",
]);

export type IndexedEntry = { entry: CorpusEntry; norm: string; words?: string; verseWords?: string; skeleton?: string };
let cachedIndex: IndexedEntry[] | null = null;

export function normalizeArabic(input: string): string {
  return input
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\uFEFF]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/[ىئ]/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/[^\u0621-\u064A0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Removes attached particles and common endings: "وبالصابرين" -> "صابر". */
function stem(token: string): string {
  let t = token;
  if (t.length >= 5 && /^[وف]/.test(t)) t = t.slice(1);
  if (t.length >= 5 && /^(بال|كال|فال|لل)/.test(t)) t = t.slice(t.startsWith("لل") ? 2 : 3);
  else if (t.length >= 4 && t.startsWith("ال")) t = t.slice(2);
  else if (t.length >= 5 && /^[بلك]/.test(t)) t = t.slice(1);
  if (t.length >= 5) t = t.replace(/(ون|ين|ات|ها|هم|كم|نا|وا)$/, "");
  return t;
}

/** Stemmed words separated and surrounded by spaces, so a whole word or a word start can be matched. */
function wordsOf(norm: string): string {
  return ` ${norm.split(" ").map(stem).join(" ")} `;
}

/** Drops long vowels so that different forms of one root (الصبر / الصابرين) meet. */
function skeletonOf(words: string): string {
  return words.replace(/[اوي]/g, "");
}

/** Prepares one passage for searching: its words, the verse's words alone, and their vowel-less form. */
export function indexEntry(entry: CorpusEntry): IndexedEntry {
  const norm = normalizeArabic(`${entry.label} ${entry.text}`);
  const firstLine = entry.text.split("\n")[0] ?? "";
  const verse = normalizeArabic(firstLine);
  // The Quran's script writes some long vowels as a small mark ("ٱلْوَٰلِدَيْنِ"); add the everyday spelling too.
  const written = new Set(verse.split(" "));
  const everyday = normalizeArabic(firstLine.replace(/\u0670/g, "ا")).split(" ").filter((word) => !written.has(word)).join(" ");
  const extra = everyday ? wordsOf(everyday).slice(1) : "";
  const words = wordsOf(norm) + extra;
  return { entry, norm, words, verseWords: wordsOf(verse) + extra, skeleton: skeletonOf(words) };
}

/** `source` numbers the question word a term came from, so its other forms count as that same word. */
type QueryTerm = { text: string; weight: number; original: boolean; source: number };

/** Words of the question plus related vocabulary from the topic list, each with a weight. */
export function buildQueryTerms(question: string): QueryTerm[] {
  const terms = new Map<string, QueryTerm>();
  let source = 0;
  const add = (text: string, weight: number, original: boolean) => {
    const known = terms.get(text);
    if (!known || known.weight < weight) terms.set(text, { text, weight, original: original || !!known?.original, source: known?.source ?? source });
  };
  const addWithTopics = (base: string, weight: number) => {
    add(base, weight, true);
    for (const topic of TOPICS) {
      const related = topic.ar.some((word) => word === base || (base.length >= 3 && word.length >= 3 && (word.startsWith(base) || base.startsWith(word))));
      if (related) for (const word of topic.ar) if (word !== base) add(word, 0.5, false);
    }
  };
  const tokens = normalizeArabic(question).split(" ").filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
  for (const token of tokens) {
    const base = stem(token);
    if (base.length < 2 || STOP_WORDS.has(base)) continue;
    source += 1;
    addWithTopics(base, 1);
    // Verb forms: "أتوب" / "يتوب" also look for "توب".
    if (base.length >= 4 && /^[ايتن]/.test(base)) addWithTopics(base.slice(1), 0.8);
  }
  // Questions in the app's other languages reach the Arabic passages through the topic list.
  const foreign = question.toLowerCase();
  if (/[a-z\u00C0-\u024F\u0400-\u04FF]/.test(foreign)) {
    const words = new Set(foreign.split(/[^a-z\u00C0-\u024F\u0400-\u04FF'-]+/).filter(Boolean));
    for (const topic of TOPICS) {
      const hit = topic.other.some((word) => (/[\u0400-\u04FF]/.test(word) || word.includes(" ") ? foreign.includes(word) : words.has(word) || words.has(`${word}s`)));
      if (!hit) continue;
      source += 1;
      for (const word of topic.ar) add(word, 1, true);
    }
  }
  return Array.from(terms.values());
}

/**
 * 1 for the whole word, 0.8 for a word starting with it, 0 when absent; short words must
 * match whole. A passage that repeats the word is about it, so repeats add up to 60%.
 */
function wordHit(words: string, term: string): number {
  const base = words.includes(` ${term} `) ? 1 : term.length >= 3 && words.includes(` ${term}`) ? 0.8 : 0;
  if (!base) return 0;
  let repeats = 0;
  for (let at = words.indexOf(` ${term}`); at !== -1 && repeats < 3; at = words.indexOf(` ${term}`, at + 1)) repeats += 1;
  return base * (1 + 0.3 * (repeats - 1));
}

/**
 * Ranks passages for a question. Rare words count more than common ones, a match in the
 * verse itself counts more than one in its explanation, and passages covering more of the
 * question come first. Verses that share one explanation are returned once.
 */
export function searchCorpus(question: string, entries: IndexedEntry[], limit = 6, minCoverage = 0): CorpusEntry[] {
  const terms = buildQueryTerms(question);
  if (!terms.length) return [];
  const normQ = normalizeArabic(question);
  const skeletons = terms.map((term) => (term.text.length >= 4 ? skeletonOf(term.text) : ""));
  const frequency = terms.map(() => 0);
  const hits: Float32Array[] = terms.map(() => new Float32Array(entries.length));

  entries.forEach((item, row) => {
    const words = item.words ?? wordsOf(item.norm);
    const verseWords = item.verseWords ?? words;
    terms.forEach((term, column) => {
      // A match in the verse counts double; another form of the word counts least.
      let hit = wordHit(verseWords, term.text) * 1.5 + wordHit(words, term.text);
      if (!hit) {
        const skeleton = skeletons[column] ?? "";
        if (skeleton.length >= 3 && (item.skeleton ?? skeletonOf(words)).includes(` ${skeleton}`)) hit = 0.5;
      }
      if (hit) {
        // Negative marks a loose match: it adds to the score but does not count as covering the word.
        (hits[column] as Float32Array)[row] = hit === 0.5 ? -hit : hit;
        frequency[column] = (frequency[column] ?? 0) + 1;
      }
    });
  });

  const originals = new Set(terms.map((term) => term.source)).size || 1;
  const scored: { entry: CorpusEntry; score: number }[] = [];
  entries.forEach((item, row) => {
    let score = 0;
    const sources = new Set<number>();
    terms.forEach((term, column) => {
      const stored = (hits[column] as Float32Array)[row] ?? 0;
      if (!stored) return;
      const hit = Math.abs(stored);
      const rarity = Math.log(1 + entries.length / (1 + (frequency[column] ?? 0)));
      score += hit * term.weight * rarity;
      if (stored > 0) sources.add(term.source);
    });
    const covered = sources.size;
    if (!score || covered / originals < minCoverage) return;
    score *= 0.4 + covered / originals;
    if (normQ.length >= 6 && item.norm.includes(normQ)) score += 10;
    // Long passages collect matches by size alone; favour the focused ones.
    score /= 1 + item.norm.length / 3000;
    scored.push({ entry: item.entry, score });
  });
  scored.sort((a, b) => b.score - a.score);

  const chosen: CorpusEntry[] = [];
  const seenExplanations = new Set<string>();
  const weakest = (scored[0]?.score ?? 0) * 0.5;
  for (const { entry, score } of scored) {
    // Passages far behind the best one share a word with the question but are not about it.
    if (score < weakest) break;
    const explanation = entry.text.split("\n").slice(1).join("\n").trim() || entry.text;
    if (seenExplanations.has(explanation)) continue;
    seenExplanations.add(explanation);
    chosen.push(entry);
    if (chosen.length >= limit) break;
  }
  return chosen;
}

/** Books the answer is built from. The first lives inside the app; the others are read online per verse. */
export const REFERENCE_BOOKS = [
  { id: "saadi", edition: "ar-tafseer-al-saddi", title: "تفسير السعدي", heading: "الشرح" },
  { id: "qurtubi", edition: "ar-tafseer-al-qurtubi", title: "الجامع لأحكام القرآن للقرطبي", heading: "الأحكام الفقهية" },
  { id: "ibnkathir", edition: "ar-tafsir-ibn-kathir", title: "تفسير ابن كثير", heading: "الروايات والسيرة والتاريخ" },
] as const;
const TAFSIR_MIRRORS = [
  "https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir",
  "https://fastly.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir",
];
const REFERENCE_TIMEOUT_MS = 12000;
const referenceCache = new Map<string, string>();

/** Text of one book on one verse, or "" when it cannot be reached. Never throws. */
async function loadReferenceText(edition: string, surah: number, ayah: number): Promise<string> {
  const key = `${edition}/${surah}/${ayah}`;
  const known = referenceCache.get(key);
  if (known !== undefined) return known;
  for (const base of TAFSIR_MIRRORS) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), REFERENCE_TIMEOUT_MS);
    try {
      const response = await fetch(`${base}/${key}.json`, { signal: ctrl.signal });
      if (!response.ok) continue;
      const text = ((await response.json()) as { text?: string }).text?.trim() ?? "";
      referenceCache.set(key, text);
      return text;
    } catch {
      /* try the next address */
    } finally {
      clearTimeout(timer);
    }
  }
  return "";
}

const EXCERPT_CHUNK = 420;

/**
 * Picks from a long reference text the parts that speak about the question, in their
 * original order. Falls back to the opening of the text when no part matches.
 */
export function pickExcerpts(text: string, question: string, maxParts = 2): string[] {
  const clean = text.replace(/\[\[[\s\S]*?\]\]/g, "").replace(/[ \t]+/g, " ").trim();
  if (!clean) return [];
  const chunks: string[] = [];
  for (const paragraph of clean.split(/\n+/)) {
    let current = "";
    for (const sentence of paragraph.match(/[^.؟!]+[.؟!]*\s*/g) ?? [paragraph]) {
      if (current && current.length + sentence.length > EXCERPT_CHUNK) {
        chunks.push(current.trim());
        current = "";
      }
      current += sentence;
    }
    if (current.trim()) chunks.push(current.trim());
  }
  const terms = buildQueryTerms(question);
  const scored = chunks.map((chunk, position) => {
    const words = wordsOf(normalizeArabic(chunk));
    let score = 0;
    for (const term of terms) score += wordHit(words, term.text) * term.weight * (term.original ? 2 : 1);
    return { chunk, position, score };
  });
  const best = scored.filter((c) => c.score > 0).sort((x, y) => y.score - x.score).slice(0, maxParts).sort((x, y) => x.position - y.position);
  const chosen = best.length ? best : scored.slice(0, 1);
  return chosen.map(({ chunk }) => (chunk.length > EXCERPT_CHUNK * 1.6 ? `${chunk.slice(0, Math.round(EXCERPT_CHUNK * 1.6)).trim()}…` : chunk));
}

const shortLabel = (label: string) => label.split(" — ")[0] ?? label;
const verseOf = (entry: CorpusEntry) => (entry.text.split("\n")[0] ?? "").trim();
const explanationOf = (entry: CorpusEntry) => entry.text.split("\n").slice(1).join("\n").replace(/^\s*التفسير الميسر:\s*/, "").trim();

export type BookExcerpt = { book: (typeof REFERENCE_BOOKS)[number]; verse: CorpusEntry; parts: string[] };

/**
 * Writes the answer from the references: a short summary, the verses, what each book says
 * about the question, then hadith. Every statement is quoted from a named reference.
 */
export function composeAnswer(question: string, verses: CorpusEntry[], excerpts: BookExcerpt[], hadith: CorpusEntry[]): string {
  const parts: string[] = [];
  const lead = verses[0];
  if (lead) {
    const summary = pickExcerpts(explanationOf(lead), question, 2).join(" ");
    parts.push("### خلاصة الجواب");
    parts.push(`أقرب ما ورد في سؤالك «${question.replace(/[؟?]+\s*$/, "").trim()}» هو قول الله تعالى في ${shortLabel(lead.label)}: ﴿${verseOf(lead)}﴾.`);
    if (summary) parts.push(`ومعناه كما في التفسير الميسر: ${summary}`);
  } else if (hadith[0]) {
    parts.push("### خلاصة الجواب");
    parts.push(`أقرب ما ورد في سؤالك هو ما جاء في ${shortLabel(hadith[0].label)}، ونصه في قسم الأحاديث أدناه.`);
  }
  if (verses.length > 1) {
    parts.push("### آيات أخرى في الموضوع");
    parts.push(verses.slice(1).map((m) => `- ﴿${verseOf(m)}﴾ — ${shortLabel(m.label)}\n\n  ${pickExcerpts(explanationOf(m), question, 1).join(" ")}`).join("\n"));
  }
  for (const book of REFERENCE_BOOKS) {
    const fromBook = excerpts.filter((e) => e.book.id === book.id && e.parts.length);
    if (!fromBook.length) continue;
    parts.push(`### ${book.heading} — ${book.title}`);
    for (const e of fromBook) parts.push(`**عند ${shortLabel(e.verse.label)}:** ${e.parts.join(" … ")}`);
  }
  if (hadith.length) {
    parts.push("### من الأحاديث");
    for (const m of hadith) parts.push(`**${shortLabel(m.label)}:** ${m.text.trim().length > 900 ? `${m.text.trim().slice(0, 900)}…` : m.text.trim()}`);
  }
  return parts.join("\n\n");
}

const HADITH_BOOKS = [
  { file: "ara-bukhari", id: "bukhari", title: "صحيح البخاري" },
  { file: "ara-muslim", id: "muslim", title: "صحيح مسلم" },
];
let cachedHadith: IndexedEntry[] | null = null;

async function loadIndex(): Promise<{ quran: IndexedEntry[]; hadith: IndexedEntry[] }> {
  if (!cachedIndex) {
    const response = await fetch(`${import.meta.env.BASE_URL}data/illuminated-corpus.json`);
    if (!response.ok) throw new Error("تعذر تحميل قاعدة النصوص الموثقة.");
    cachedIndex = ((await response.json()) as CorpusEntry[]).map(indexEntry);
  }
  if (!cachedHadith) {
    const books = await Promise.all(HADITH_BOOKS.map(async (book) => {
      try {
        const response = await fetch(`${import.meta.env.BASE_URL}data/hadith/${book.file}.json`);
        if (!response.ok) return [];
        return readHadithList(await response.json()).map((h) => indexEntry({ id: `${book.id}:${h.hadithnumber}`, label: `${book.title}، الحديث ${h.hadithnumber}`, text: h.text }));
      } catch {
        return [];
      }
    }));
    cachedHadith = [...cachedIndex.filter((item) => !item.entry.id.startsWith("q")), ...books.flat()];
  }
  return { quran: cachedIndex.filter((item) => item.entry.id.startsWith("q")), hadith: cachedHadith };
}

const VERSES_IN_ANSWER = 4;
/** Verses whose books are opened online; the rest are answered from the app's own tafsir. */
const VERSES_WITH_BOOKS = 2;

export async function askIlluminated(question: string, language: AppLanguage = questionLanguage(question)): Promise<IlluminatedAnswer> {
  const trimmed = question.trim();
  if (trimmed.length < 3) {
    return { ok: false, error: "اكتب سؤالًا من ثلاثة أحرف على الأقل." };
  }
  try {
    const index = await loadIndex();
    const verses = searchCorpus(trimmed, index.quran, VERSES_IN_ANSWER, 0.5);
    // A hadith is quoted only when it covers the question, not for one shared word.
    const hadith = searchCorpus(trimmed, index.hadith, 2, 0.75);
    if (!verses.length && !hadith.length) {
      return { ok: false, error: "لم أجد نصًا مطابقًا في القرآن والتفسير الموثق. جرّب إعادة صياغة السؤال بكلمات أوضح." };
    }
    if (language !== "ar") {
      const matches = [...verses, ...hadith];
      const localized = await Promise.all(matches.map((m) => localizeReference(m, language)));
      const answer = `Here are the closest reference texts from the Quran and tafsir:\n\n${localized.map((m) => `### ${m.label}\n${m.text.trim()}`).join("\n\n---\n\n")}`;
      return { ok: true, answer, references: matches };
    }
    const wanted = verses.slice(0, VERSES_WITH_BOOKS).flatMap((verse) => REFERENCE_BOOKS.map((book) => ({ book, verse })));
    const excerpts: BookExcerpt[] = await Promise.all(wanted.map(async ({ book, verse }) => {
      const [, surah, ayah] = /^q(\d+):(\d+)$/.exec(verse.id) ?? [];
      const text = surah && ayah ? await loadReferenceText(book.edition, Number(surah), Number(ayah)) : "";
      return { book, verse, parts: pickExcerpts(text, trimmed, book.id === "saadi" ? 2 : 3) };
    }));
    const reached = excerpts.filter((e) => e.parts.length);
    const references: CorpusEntry[] = [
      ...verses,
      ...reached.map((e) => ({ id: `${e.book.id}:${e.verse.id.slice(1)}`, label: `${e.book.title} — ${shortLabel(e.verse.label)}`, text: e.parts.join("\n\n…\n\n") })),
      ...hadith,
    ];
    return { ok: true, answer: composeAnswer(trimmed, verses, reached, hadith), references, ...(verses.length && !reached.length ? { offline: true } : {}) };
  } catch {
    return { ok: false, error: "تعذر البحث في النصوص الموثقة داخل التطبيق. حاول مرة أخرى." };
  }
}
