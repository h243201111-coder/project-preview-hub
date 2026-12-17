import { describe, expect, it } from "vitest";
import { alignRecitation, splitWords } from "@/quran/lib/recitation-check";

const words = splitWords([
  { numberInSurah: 1, text: "قُلْ هُوَ ٱللَّهُ أَحَدٌ" },
  { numberInSurah: 2, text: "ٱللَّهُ ٱلصَّمَدُ" },
  { numberInSurah: 3, text: "لَمْ يَلِدْ وَلَمْ يُولَدْ" },
]);

describe("alignRecitation", () => {
  it("marks correctly read words green", () => {
    expect(alignRecitation(words, "قل هو الله احد").status.slice(0, 4)).toEqual(["correct", "correct", "correct", "correct"]);
  });
  it("marks a skipped ayah as skipped (orange)", () => {
    const { status } = alignRecitation(words, "قل هو الله احد لم يلد ولم يولد");
    expect(status.slice(4, 6)).toEqual(["skipped", "skipped"]);
    expect(status.slice(6)).toEqual(["correct", "correct", "correct", "correct"]);
  });
  it("marks a mispronounced word as wrong (red)", () => {
    expect(alignRecitation(words, "قل هو الله اهد").status[3]).toBe("wrong");
  });
});
