import { describe, expect, it } from "vitest";
import { highlightRanges, matchesQuery } from "@/quran/lib/quran-search";

describe("search highlight", () => {
  const text = "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ";
  it("finds a word without typing its diacritics", () => {
    expect(matchesQuery(text, "بحمده")).toBe(true);
    expect(matchesQuery(text, "استغفر")).toBe(false);
  });
  it("highlights the whole diacritized word", () => {
    const [range] = highlightRanges(text, "سبحان");
    expect(range && text.slice(range[0], range[1])).toBe("سُبْحَانَ");
  });
});
