import { LANGUAGE_INFO, questionLanguage, type AppLanguage } from "./language";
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
  "الله", "لله", "فضل", "قصه", "ايه", "ايات", "سوره", "ماذا", "قال", "يقول", "ورد", "جاء", "القران", "اذكر", "اشرح",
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
  const words = wordsOf(norm);
  return { entry, norm, words, verseWords: wordsOf(normalizeArabic(entry.text.split("\n")[0] ?? "")), skeleton: skeletonOf(words) };
}

type QueryTerm = { text: string; weight: number; original: boolean };

/** Words of the question plus related vocabulary from the topic list, each with a weight. */
export function buildQueryTerms(question: string): QueryTerm[] {
  const terms = new Map<string, QueryTerm>();
  const add = (text: string, weight: number, original: boolean) => {
    const known = terms.get(text);
    if (!known || known.weight < weight) terms.set(text, { text, weight, original: original || !!known?.original });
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
      if (hit) for (const word of topic.ar) add(word, 1, true);
    }
  }
  return Array.from(terms.values());
}

/** 1 for the whole word, 0.8 for a word starting with it, 0 when absent. Short words must match whole. */
function wordHit(words: string, term: string): number {
  if (words.includes(` ${term} `)) return 1;
  return term.length >= 3 && words.includes(` ${term}`) ? 0.8 : 0;
}

/**
 * Ranks passages for a question. Rare words count more than common ones, a match in the
 * verse itself counts more than one in its explanation, and passages covering more of the
 * question come first. Verses that share one explanation are returned once.
 */
export function searchCorpus(question: string, entries: IndexedEntry[], limit = 6): CorpusEntry[] {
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
      let hit = wordHit(verseWords, term.text) * 2 || wordHit(words, term.text);
      if (!hit) {
        const skeleton = skeletons[column] ?? "";
        if (skeleton.length >= 3 && (item.skeleton ?? skeletonOf(words)).includes(` ${skeleton}`)) hit = 0.5;
      }
      if (hit) {
        (hits[column] as Float32Array)[row] = hit;
        frequency[column] = (frequency[column] ?? 0) + 1;
      }
    });
  });

  const originals = terms.filter((term) => term.original).length || 1;
  const scored: { entry: CorpusEntry; score: number }[] = [];
  entries.forEach((item, row) => {
    let score = 0;
    let covered = 0;
    terms.forEach((term, column) => {
      const hit = (hits[column] as Float32Array)[row] ?? 0;
      if (!hit) return;
      const rarity = Math.log(1 + entries.length / (1 + (frequency[column] ?? 0)));
      score += hit * term.weight * rarity;
      if (term.original) covered += 1;
    });
    if (!score) return;
    score *= 0.4 + covered / originals;
    if (normQ.length >= 6 && item.norm.includes(normQ)) score += 10;
    // Long passages collect matches by size alone; favour the focused ones.
    score /= 1 + item.norm.length / 3000;
    scored.push({ entry: item.entry, score });
  });
  scored.sort((a, b) => b.score - a.score);

  const chosen: CorpusEntry[] = [];
  const seenExplanations = new Set<string>();
  for (const { entry } of scored) {
    const explanation = entry.text.split("\n").slice(1).join("\n").trim() || entry.text;
    if (seenExplanations.has(explanation)) continue;
    seenExplanations.add(explanation);
    chosen.push(entry);
    if (chosen.length >= limit) break;
  }
  return chosen;
}

/** Arranges on-device passages as an answer: verses first, then their explanation, then hadith. */
export function composeLocalAnswer(matches: CorpusEntry[]): string {
  const verses = matches.filter((m) => m.id.startsWith("q"));
  const hadith = matches.filter((m) => !m.id.startsWith("q"));
  const short = (label: string) => label.split(" — ")[0] ?? label;
  const parts = ["**هذه أقرب النصوص الموثقة إلى سؤالك من القرآن الكريم والتفسير الميسر:**"];
  if (verses.length) {
    parts.push("### الآيات");
    parts.push(verses.map((m) => `- ﴿${(m.text.split("\n")[0] ?? "").trim()}﴾ — ${short(m.label)}`).join("\n"));
    parts.push("### التفسير الميسر");
    for (const m of verses) {
      const explanation = m.text.split("\n").slice(1).join("\n").replace(/^\s*التفسير الميسر:\s*/, "").trim();
      if (explanation) parts.push(`**${short(m.label)}:** ${explanation}`);
    }
  }
  if (hadith.length) {
    parts.push("### من الأحاديث");
    for (const m of hadith) parts.push(`**${short(m.label)}:** ${m.text.trim()}`);
  }
  return parts.join("\n\n");
}

// Cloudflare Worker URL (Gemini answers). Leave empty to use offline search only.
export const ILLUMINATED_WORKER_URL = "https://quran-ai.hamza252225aahh.workers.dev";

async function askWorker(question: string, references: CorpusEntry[]): Promise<string | null> {
  if (!ILLUMINATED_WORKER_URL) return null;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 25000);
    const res = await fetch(ILLUMINATED_WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question, references }),
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as { answer?: string };
    return data.answer?.trim() || null;
  } catch {
    return null;
  }
}

// Lovable AI answers via the published site (the offline APK has no server).
// Tried in order, so answers survive if one site goes away.
export const PUBLISHED_ANSWER_URLS = [
  "https://github-project-lookout.lovable.app/api/public/illuminated-book",
  "https://repo-peek-project-preview.lovable.app/api/public/illuminated-book",
  "https://repo-preview-lounge.lovable.app/api/public/illuminated-book",
];

async function askLovableAt(url: string, question: string, language: AppLanguage): Promise<string | null> {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 60000);
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question, language }),
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as { ok?: boolean; answer?: string };
    return data.ok ? data.answer?.trim() || null : null;
  } catch {
    return null;
  }
}

async function askLovable(question: string, language: AppLanguage): Promise<string | null> {
  const isNative = typeof window !== "undefined" && /^(capacitor:|https?:\/\/localhost)/.test(window.location.origin);
  for (const url of isNative ? PUBLISHED_ANSWER_URLS : ["/api/public/illuminated-book"]) {
    const answer = await askLovableAt(url, question, language);
    if (answer) return answer;
  }
  return null;
}

async function loadIndex(): Promise<IndexedEntry[]> {
  if (cachedIndex) return cachedIndex;
  const url = `${import.meta.env.BASE_URL}data/illuminated-corpus.json`;
  const response = await fetch(url);
  if (!response.ok) throw new Error("تعذر تحميل قاعدة النصوص الموثقة.");
  const raw = (await response.json()) as CorpusEntry[];
  cachedIndex = raw.map(indexEntry);
  return cachedIndex;
}

export async function askIlluminated(question: string, language: AppLanguage = questionLanguage(question)): Promise<IlluminatedAnswer> {
  const trimmed = question.trim();
  if (trimmed.length < 3) {
    return { ok: false, error: "اكتب سؤالًا من ثلاثة أحرف على الأقل." };
  }
  try {
    const index = await loadIndex();
    const matches = searchCorpus(trimmed, index, 6);
    const aiAnswer = (await askLovable(trimmed, language)) ?? (await askWorker(language !== "ar" ? `${trimmed}\nRespond entirely in ${LANGUAGE_INFO[language].name}, including translations of quotations.` : trimmed, matches));
    if (aiAnswer) return { ok: true, answer: aiAnswer, references: matches };
    if (!matches.length) {
      return {
        ok: false,
        error: "لم أجد نصًا مطابقًا في القرآن والتفسير الموثق. جرّب إعادة صياغة السؤال بكلمات أوضح.",
      };
    }
    let answer = composeLocalAnswer(matches);
    if (language !== "ar") {
      const localized = await Promise.all(matches.map((m) => localizeReference(m, language)));
      answer = `Here are the closest reference texts from the Quran and tafsir:\n\n${localized.map((m) => `### ${m.label}\n${m.text.trim()}`).join("\n\n---\n\n")}`;
    }
    return { ok: true, answer, references: matches, offline: true };
  } catch {
    return { ok: false, error: "تعذر البحث في النصوص الموثقة داخل التطبيق. حاول مرة أخرى." };
  }
}
