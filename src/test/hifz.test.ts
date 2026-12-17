import { describe, expect, it } from "vitest";
import { advancePlan, currentStreak, dueSegments, newSegment, reviewSegment, todaysWird } from "@/quran/lib/hifz";

describe("hifz plan", () => {
  it("daily portion never passes the surah end", () => {
    expect(todaysWird({ surah: 1, nextAyah: 5, ayahsPerDay: 5, direction: "forward" }, 7)).toEqual({ surah: 1, from: 5, to: 7 });
  });
  it("continues with the next surah in the chosen direction", () => {
    expect(advancePlan({ surah: 114, nextAyah: 1, ayahsPerDay: 6, direction: "backward" }, 6, 6)).toMatchObject({ surah: 113, nextAyah: 1 });
    expect(advancePlan({ surah: 2, nextAyah: 1, ayahsPerDay: 5, direction: "forward" }, 5, 286)).toMatchObject({ surah: 2, nextAyah: 6 });
  });
  it("memorized portion is due for review the next day, then later after a good review", () => {
    const s = newSegment(1, 1, 7, "2026-01-01");
    expect(dueSegments([s], "2026-01-01")).toHaveLength(0);
    expect(dueSegments([s], "2026-01-02")).toHaveLength(1);
    expect(reviewSegment(s, "2026-01-02", true).nextReview).toBe("2026-01-05");
    expect(reviewSegment(s, "2026-01-02", false).nextReview).toBe("2026-01-03");
  });
  it("counts consecutive committed days", () => {
    expect(currentStreak(["2026-01-01", "2026-01-02", "2026-01-03"], "2026-01-03")).toBe(3);
    expect(currentStreak(["2026-01-01", "2026-01-03"], "2026-01-04")).toBe(1);
  });
});
