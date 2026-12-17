import { describe, expect, it } from "vitest";
import { nextTasbeehCount } from "@/quran/pages/tasbeeh";

describe("tasbeeh counter", () => {
  it("adds exactly one per tap", () => expect(nextTasbeehCount(5, 33)).toBe(6));
  it("stops at the target", () => expect(nextTasbeehCount(33, 33)).toBe(33));
});
