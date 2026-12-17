import { describe, expect, it } from "vitest";
import { composeLocalAnswer, indexEntry, normalizeArabic, searchCorpus } from "@/quran/lib/ask-illuminated";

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

  it("arranges verses before their explanation", () => {
    const answer = composeLocalAnswer([passages[1]!]);
    expect(answer.indexOf("﴿والله يحب الصابرين﴾")).toBeGreaterThan(-1);
    expect(answer.indexOf("### الآيات")).toBeLessThan(answer.indexOf("### التفسير الميسر"));
    expect(answer).toContain("والله يحب من ثبت على طاعته");
  });
});
