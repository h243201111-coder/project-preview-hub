import {
  DAILY_QUESTION_POINTS,
  LEVEL_UNLOCK_COST,
  MAX_OPEN_LEVELS,
  LEVELS_PER_CATEGORY,
  STAGES_PER_LEVEL,
  STAGE_COMPLETE_POINTS,
  type QuizCategoryId,
} from "./knowledge-types";

export const KNOWLEDGE_STORAGE_KEY = "taqwa-knowledge-progress-v1";
export const DAILY_INTERVAL_MS = 24 * 60 * 60 * 1000;

export type KnowledgeProgress = {
  points: number;
  unlocked: Record<QuizCategoryId, number[]>;
  completedStages: Record<string, number[]>;
  dailyLastShownAt: number;
  dailyShows: number;
  dailyLastRewardShow: number;
};

export const defaultKnowledgeProgress = (): KnowledgeProgress => ({
  points: 0,
  unlocked: { fiqh: [1], quran: [1], history: [1], mixed: [1] },
  completedStages: {},
  dailyLastShownAt: 0,
  dailyShows: 0,
  dailyLastRewardShow: 0,
});

const stageKey = (category: QuizCategoryId, level: number) => `${category}:${level}`;
const cleanLevels = (value: unknown) => Array.isArray(value)
  ? [...new Set(value.filter((n): n is number => Number.isInteger(n) && Number(n) >= 1 && Number(n) <= LEVELS_PER_CATEGORY))].sort((a, b) => a - b)
  : [];

export function completedLevels(progress: KnowledgeProgress, category: QuizCategoryId, levelCount = LEVELS_PER_CATEGORY) {
  return Array.from({ length: levelCount }, (_, i) => i + 1).filter(level =>
    (progress.completedStages[stageKey(category, level)] ?? []).length >= STAGES_PER_LEVEL,
  );
}

export function openUnfinishedLevels(progress: KnowledgeProgress, category: QuizCategoryId, levelCount = LEVELS_PER_CATEGORY) {
  const completed = new Set(completedLevels(progress, category, levelCount));
  return progress.unlocked[category].filter(level => !completed.has(level));
}

export function isLevelUnlocked(progress: KnowledgeProgress, category: QuizCategoryId, level: number) {
  return progress.unlocked[category].includes(level);
}

export function isStageUnlocked(progress: KnowledgeProgress, category: QuizCategoryId, level: number, stage: number) {
  if (!isLevelUnlocked(progress, category, level) || stage < 1 || stage > STAGES_PER_LEVEL) return false;
  if (stage === 1) return true;
  return (progress.completedStages[stageKey(category, level)] ?? []).includes(stage - 1);
}

function addNextLevel(progress: KnowledgeProgress, category: QuizCategoryId, levelCount: number): KnowledgeProgress {
  if (openUnfinishedLevels(progress, category, levelCount).length >= MAX_OPEN_LEVELS) return progress;
  const next = Array.from({ length: levelCount }, (_, i) => i + 1)
    .find(level => !progress.unlocked[category].includes(level));
  if (!next) return progress;
  return { ...progress, unlocked: { ...progress.unlocked, [category]: [...progress.unlocked[category], next].sort((a, b) => a - b) } };
}

export function completeStage(
  progress: KnowledgeProgress,
  category: QuizCategoryId,
  level: number,
  stage: number,
  levelCount = LEVELS_PER_CATEGORY,
): KnowledgeProgress {
  if (!isStageUnlocked(progress, category, level, stage)) return progress;
  const key = stageKey(category, level);
  const previous = progress.completedStages[key] ?? [];
  if (previous.includes(stage)) return progress;
  const next: KnowledgeProgress = {
    ...progress,
    // A stage is rewarded only the first time it is passed.
    points: progress.points + STAGE_COMPLETE_POINTS,
    completedStages: { ...progress.completedStages, [key]: [...previous, stage].sort((a, b) => a - b) },
  };
  return (next.completedStages[key]?.length ?? 0) >= STAGES_PER_LEVEL
    ? addNextLevel(next, category, levelCount)
    : next;
}

export type UnlockCheck =
  | { ok: true; level: number }
  | { ok: false; reason: "points" | "limit" | "none" | "sequence" };

export function checkPointUnlock(progress: KnowledgeProgress, category: QuizCategoryId, levelCount = LEVELS_PER_CATEGORY): UnlockCheck {
  const unlocked = progress.unlocked[category];
  const level = Array.from({ length: levelCount }, (_, i) => i + 1).find(n => !unlocked.includes(n));
  if (!level) return { ok: false, reason: "none" };
  if (level > 1 && !unlocked.includes(level - 1)) return { ok: false, reason: "sequence" };
  // The third level always requires completion of level one or two, even when paying.
  if (level >= 3 && completedLevels(progress, category, levelCount).length === 0) return { ok: false, reason: "limit" };
  if (openUnfinishedLevels(progress, category, levelCount).length >= MAX_OPEN_LEVELS) return { ok: false, reason: "limit" };
  if (progress.points < LEVEL_UNLOCK_COST) return { ok: false, reason: "points" };
  return { ok: true, level };
}

export function unlockWithPoints(progress: KnowledgeProgress, category: QuizCategoryId, levelCount = LEVELS_PER_CATEGORY): KnowledgeProgress {
  const check = checkPointUnlock(progress, category, levelCount);
  if (!check.ok) return progress;
  return {
    ...progress,
    points: progress.points - LEVEL_UNLOCK_COST,
    unlocked: { ...progress.unlocked, [category]: [...progress.unlocked[category], check.level].sort((a, b) => a - b) },
  };
}

export function addKnowledgePoints(progress: KnowledgeProgress, amount: number) {
  return Number.isInteger(amount) && amount > 0 ? { ...progress, points: progress.points + amount } : progress;
}

export function shouldShowDaily(lastShownAt: number, now: number) {
  return Number.isFinite(lastShownAt) && lastShownAt > 0 && now - lastShownAt >= DAILY_INTERVAL_MS;
}

/** Start the daily clock without opening or counting a window on first launch. */
export function initializeDailyClock(progress: KnowledgeProgress, now: number): KnowledgeProgress {
  return progress.dailyLastShownAt > 0 ? progress : { ...progress, dailyLastShownAt: now };
}

export function markDailyShown(progress: KnowledgeProgress, now: number): KnowledgeProgress {
  if (!shouldShowDaily(progress.dailyLastShownAt, now)) return progress;
  return { ...progress, dailyLastShownAt: now, dailyShows: progress.dailyShows + 1 };
}

export function claimDailyReward(progress: KnowledgeProgress, correct: boolean): KnowledgeProgress {
  if (!correct || progress.dailyShows <= 0 || progress.dailyLastRewardShow >= progress.dailyShows) return progress;
  return { ...progress, points: progress.points + DAILY_QUESTION_POINTS, dailyLastRewardShow: progress.dailyShows };
}

export function sanitizeKnowledgeProgress(value: unknown): KnowledgeProgress {
  const fallback = defaultKnowledgeProgress();
  if (!value || typeof value !== "object") return fallback;
  const raw = value as Partial<KnowledgeProgress>;
  const rawUnlocked = raw.unlocked ?? fallback.unlocked;
  const completedStages: Record<string, number[]> = {};
  if (raw.completedStages && typeof raw.completedStages === "object") {
    for (const [key, stages] of Object.entries(raw.completedStages)) {
      if (!/^(fiqh|quran|history|mixed):[1-5]$/.test(key) || !Array.isArray(stages)) continue;
      completedStages[key] = [...new Set(stages.filter(n => Number.isInteger(n) && n >= 1 && n <= STAGES_PER_LEVEL))];
    }
  }
  return {
    points: Number.isFinite(raw.points) ? Math.max(0, Math.floor(Number(raw.points))) : 0,
    unlocked: {
      fiqh: [...new Set([1, ...cleanLevels(rawUnlocked.fiqh)])],
      quran: [...new Set([1, ...cleanLevels(rawUnlocked.quran)])],
      history: [...new Set([1, ...cleanLevels(rawUnlocked.history)])],
      mixed: [...new Set([1, ...cleanLevels(rawUnlocked.mixed)])],
    },
    completedStages,
    dailyLastShownAt: Number.isFinite(raw.dailyLastShownAt) ? Number(raw.dailyLastShownAt) : 0,
    dailyShows: Number.isInteger(raw.dailyShows) ? Math.max(0, Number(raw.dailyShows)) : 0,
    dailyLastRewardShow: Number.isInteger(raw.dailyLastRewardShow) ? Math.max(0, Number(raw.dailyLastRewardShow)) : 0,
  };
}
