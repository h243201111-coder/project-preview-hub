import { describe, expect, it } from "vitest";
import { checkPointUnlock, claimDailyReward, completeStage, defaultKnowledgeProgress, markDailyShown, shouldShowDaily, initializeDailyClock, sanitizeKnowledgeProgress } from "@/quran/lib/knowledge-progress";
import { quizCategories } from "@/quran/data/knowledge-categories";
import { questionBanks } from "@/quran/data/knowledge-bank";

const finishLevel = (p: ReturnType<typeof defaultKnowledgeProgress>, level: number) =>
  [1, 2, 3, 4, 5].reduce((acc, s) => completeStage(acc, "fiqh", level, s), p);

describe("knowledge game rules", () => {
  it("every section has 5 levels of 5 stages with 10 questions", () => {
    for (const c of quizCategories) {
      expect(c.levels).toHaveLength(5);
      for (const l of c.levels) { expect(l.stages).toHaveLength(5); for (const s of l.stages) expect(s).toHaveLength(10); }
    }
  });
  it("preserves the supplied difficulty totals in every section", () => {
    const expected = {
      fiqh: { medium: 88, hard: 82, "very-hard": 80 },
      quran: { medium: 84, hard: 83, "very-hard": 83 },
      history: { medium: 96, hard: 73, "very-hard": 81 },
      mixed: { medium: 91, hard: 81, "very-hard": 78 },
    };
    for (const category of quizCategories) {
      const questions = category.levels.flatMap(level => level.stages.flat());
      for (const difficulty of ["medium", "hard", "very-hard"] as const) {
        expect(questions.filter(q => q.difficulty === difficulty)).toHaveLength(expected[category.id][difficulty]);
      }
      for (const q of questions) { expect(q.options).toHaveLength(3); expect(q.correct).toBeGreaterThanOrEqual(0); expect(q.correct).toBeLessThan(3); }
    }
  });
  it("first launch starts the clock without showing a daily question", () => {
    const first = initializeDailyClock(defaultKnowledgeProgress(), 1_000_000);
    expect(first.dailyShows).toBe(0);
    expect(shouldShowDaily(0, 1_000_000)).toBe(false);
    expect(shouldShowDaily(first.dailyLastShownAt, 1_000_001)).toBe(false);
    expect(shouldShowDaily(first.dailyLastShownAt, 1_000_000 + 24 * 3600_000)).toBe(true);
  });
  it("completion and saved progress support levels four and five", () => {
    let p = defaultKnowledgeProgress();
    for (const level of [1, 2, 3, 4]) p = finishLevel(p, level);
    expect(p.unlocked.fiqh).toEqual([1, 2, 3, 4, 5]);
    p = finishLevel(p, 5);
    expect(sanitizeKnowledgeProgress(p).completedStages["fiqh:5"]).toHaveLength(5);
    expect(sanitizeKnowledgeProgress(p).unlocked.fiqh).toContain(5);
  });
  it("passing a stage awards 30 points once, never twice", () => {
    let p = completeStage(defaultKnowledgeProgress(), "fiqh", 1, 1);
    expect(p.points).toBe(30);
    p = completeStage(p, "fiqh", 1, 1);
    expect(p.points).toBe(30);
    p = completeStage(p, "fiqh", 1, 2);
    expect(p.points).toBe(60);
    expect(completeStage(defaultKnowledgeProgress(), "fiqh", 3, 1).points).toBe(0);
  });
  it("finishing a level opens the next", () => {
    expect(finishLevel(defaultKnowledgeProgress(), 1).unlocked.fiqh).toContain(2);
  });
  it("300 points opens level 2, but level 3 needs a finished level", () => {
    let p = { ...defaultKnowledgeProgress(), points: 900 };
    expect(checkPointUnlock(p, "fiqh")).toEqual({ ok: true, level: 2 });
    p = { ...p, unlocked: { ...p.unlocked, fiqh: [1, 2] } };
    expect(checkPointUnlock(p, "fiqh").ok).toBe(false);
  });
  it("daily window: once per 24h, 5 points for a correct answer only once", () => {
    const now = 100_000_000;
    let p = markDailyShown(initializeDailyClock(defaultKnowledgeProgress(), now - 24 * 3600_000), now);
    expect(shouldShowDaily(p.dailyLastShownAt, now + 23 * 3600_000)).toBe(false);
    expect(shouldShowDaily(p.dailyLastShownAt, now + 24 * 3600_000)).toBe(true);
    expect(claimDailyReward(p, false).points).toBe(0);
    p = claimDailyReward(p, true);
    expect(claimDailyReward(p, true).points).toBe(5);
  });
});

describe("question variety", () => {
  it("uses every one of the 250 supplied questions exactly once in each section", () => {
    for (const category of quizCategories) {
      const bank = questionBanks[category.id];
      const staged = category.levels.flatMap(level => level.stages.flat());
      expect(bank).toHaveLength(250);
      expect(staged).toHaveLength(250);
      expect(new Set(staged.map(question => question.id)).size).toBe(250);
      expect(staged.map(question => question.id).sort()).toEqual(bank.map(question => question.id).sort());
    }
  });
});
