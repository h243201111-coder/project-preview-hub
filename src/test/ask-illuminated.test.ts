import { describe, expect, it } from "vitest";
import { REFERENCE_BOOKS, composeAnswer, indexEntry, normalizeArabic, pickExcerpts, searchCorpus } from "@/quran/lib/ask-illuminated";

describe("Illuminated Book offline search", () => {
  it("normalizes Arabic diacritics and letter variants", () => {
    expect(normalizeArabic("بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ")).toBe("بسم الله الرحمن");
    expect(normalizeArabic("الصَّلَاةُ وَالزَّكَاةُ")).toBe("الصلاه والزكاه");
  });

  it("finds matching verified passages without any external API", () => {
    const sample = [
      { id: "q1:1", label: "سورة الفاتحة، الآية 1", text: "بسم الله الرحمن الرحيم" },
      { id: "q2:153", label: "سورة البقرة، الآية 153", text: "استعينوا بالصبر والصلاة إن الله مع الصابرين" },
    ].map((entry) => ({ entry, norm: normalizeArabic(`${entry.label} ${entry.text}`) }));

    const results = searchCorpus("ما فضل الصبر والصلاة؟", sample);
    expect(results[0]?.id).toBe("q2:153");
  });
});

describe("Illuminated Book on-device ranking", () => {
  const passages = [
    { id: "q1:1", label: "سورة الفاتحة، الآية 1", text: "بسم الله الرحمن الرحيم\nالتفسير الميسر: أبتدئ قراءة القرآن باسم الله" },
    { id: "q3:146", label: "سورة آل عمران، الآية 146", text: "والله يحب الصابرين\nالتفسير الميسر: والله يحب من ثبت على طاعته" },
    { id: "q26:208", label: "سورة الشعراء، الآية 208", text: "وما أهلكنا من قرية إلا لها منذرون\nالتفسير الميسر: وما أهلكنا من قرية إلا بعد إنذار" },
    { id: "q26:209", label: "سورة الشعراء، الآية 209", text: "ذكرى وما كنا ظالمين\nالتفسير الميسر: وما أهلكنا من قرية إلا بعد إنذار" },
    { id: "q2:43", label: "سورة البقرة، الآية 43", text: "وأقيموا الصلاة وآتوا الزكاة\nالتفسير الميسر: وأدوا الصلاة كاملة" },
  ];
  const index = passages.map(indexEntry);

  it("finds another form of the asked word", () => {
    expect(searchCorpus("ما فضل الصبر؟", index)[0]?.id).toBe("q3:146");
  });

  it("answers a question asked in another language", () => {
    expect(searchCorpus("What is the reward of patience?", index)[0]?.id).toBe("q3:146");
    expect(searchCorpus("Que dit le Coran sur la prière ?", index)[0]?.id).toBe("q2:43");
  });

  it("returns verses sharing one explanation only once", () => {
    const ids = searchCorpus("إهلاك قرية بعد إنذار", index).map((m) => m.id);
    expect(ids.filter((id) => id.startsWith("q26:"))).toHaveLength(1);
  });

  it("returns nothing for a question with no related passage", () => {
    expect(searchCorpus("xyz qwerty", index)).toEqual([]);
  });

  it("skips a hadith that shares only one word with the question", () => {
    const hadith = [{ id: "bukhari:1", label: "صحيح البخاري، الحديث 1", text: "إنما الأعمال بالنيات" }].map(indexEntry);
    expect(searchCorpus("النية في الأعمال", hadith, 2, 0.75)[0]?.id).toBe("bukhari:1");
    expect(searchCorpus("أعمال الحج والعمرة والطواف", hadith, 2, 0.75)).toEqual([]);
  });
});

describe("Illuminated Book answer written from references", () => {
  const verse = { id: "q2:275", label: "سورة البقرة، الآية 275 — التفسير الميسر", text: "وأحل الله البيع وحرم الربا\nالتفسير الميسر: أحل الله البيع وحرم الربا لما فيه من الظلم." };
  const book = REFERENCE_BOOKS[1];

  it("quotes the part of a long reference that speaks about the question", () => {
    const text = "الكلام على البسملة وما فيها من اللغة. [[حاشية المحقق]]\nالمسألة الثانية: الربا محرم بالإجماع وهو من الكبائر.\nثم ذكر المفسر أسماء الرواة.";
    const parts = pickExcerpts(text, "حكم الربا", 1);
    expect(parts).toEqual(["المسألة الثانية: الربا محرم بالإجماع وهو من الكبائر."]);
  });

  it("falls back to the opening of the reference when nothing matches", () => {
    expect(pickExcerpts("الفقرة الأولى.\nالفقرة الثانية.", "حكم الربا", 2)).toEqual(["الفقرة الأولى."]);
    expect(pickExcerpts("", "حكم الربا")).toEqual([]);
  });

  it("writes a summary, then each book under its own heading, then hadith", () => {
    const hadith = { id: "muslim:5", label: "صحيح مسلم، الحديث 5", text: "لعن رسول الله آكل الربا" };
    const answer = composeAnswer("ما حكم الربا؟", [verse], [{ book, verse, parts: ["الربا محرم بالإجماع."] }], [hadith]);
    const order = ["### خلاصة الجواب", "﴿وأحل الله البيع وحرم الربا﴾", "لما فيه من الظلم", `### ${book.heading} — ${book.title}`, "الربا محرم بالإجماع.", "### من الأحاديث", "لعن رسول الله آكل الربا"].map((piece) => answer.indexOf(piece));
    expect(order.every((position) => position >= 0)).toBe(true);
    expect([...order].sort((x, y) => x - y)).toEqual(order);
  });

  it("leaves out a book that could not be reached", () => {
    const answer = composeAnswer("ما حكم الربا؟", [verse], [], []);
    expect(answer).not.toContain(book.title);
    expect(answer).toContain("### خلاصة الجواب");
  });
});
