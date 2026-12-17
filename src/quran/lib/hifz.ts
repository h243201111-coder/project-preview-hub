/** Memorization plan rules: daily portion, spaced review and commitment streak. Pure functions, stored locally. */
export interface HifzPlan { surah: number; nextAyah: number; ayahsPerDay: number; direction: "forward" | "backward"; reviewPerDay?: number }
export interface HifzSegment { id: string; surah: number; from: number; to: number; memorizedOn: string; stage: number; nextReview: string }

/** Days after memorizing (then after each review) when a portion comes back for review. */
export const REVIEW_INTERVALS = [1, 3, 7, 14, 30, 60];

export function dayKey(date: Date): string {
  const y = date.getFullYear(), m = String(date.getMonth() + 1).padStart(2, "0"), d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
export function addDays(day: string, days: number): string {
  const [y = 1970, m = 1, d = 1] = day.split("-").map(Number);
  return dayKey(new Date(y, m - 1, d + days));
}

/** Today's portion: from the plan's next ayah, never past the end of its surah. */
export function todaysWird(plan: HifzPlan, surahLength: number): { surah: number; from: number; to: number } {
  const from = Math.min(Math.max(1, plan.nextAyah), surahLength);
  return { surah: plan.surah, from, to: Math.min(surahLength, from + Math.max(1, plan.ayahsPerDay) - 1) };
}

/** Moves the plan past a finished portion; at a surah's end it continues with the next surah in the chosen direction. */
export function advancePlan(plan: HifzPlan, finishedTo: number, surahLength: number): HifzPlan | null {
  if (finishedTo < surahLength) return { ...plan, nextAyah: finishedTo + 1 };
  const surah = plan.direction === "forward" ? plan.surah + 1 : plan.surah - 1;
  if (surah < 1 || surah > 114) return null;
  return { ...plan, surah, nextAyah: 1 };
}

export function newSegment(surah: number, from: number, to: number, today: string): HifzSegment {
  return { id: `${surah}:${from}-${to}:${today}`, surah, from, to, memorizedOn: today, stage: 0, nextReview: addDays(today, REVIEW_INTERVALS[0] ?? 1) };
}

export function dueSegments(segments: HifzSegment[], today: string): HifzSegment[] {
  return segments.filter((s) => s.nextReview <= today).sort((a, b) => a.nextReview.localeCompare(b.nextReview));
}

/** A good review moves the portion to a longer interval; a weak one brings it back tomorrow. */
export function reviewSegment(segment: HifzSegment, today: string, remembered: boolean): HifzSegment {
  const stage = remembered ? Math.min(segment.stage + 1, REVIEW_INTERVALS.length - 1) : 0;
  return { ...segment, stage, nextReview: addDays(today, remembered ? (REVIEW_INTERVALS[stage] ?? 60) : 1) };
}

/** Consecutive committed days ending today (or yesterday, so the streak is not lost before today's work). */
export function currentStreak(days: string[], today: string): number {
  const set = new Set(days);
  let day = set.has(today) ? today : addDays(today, -1);
  let count = 0;
  while (set.has(day)) { count++; day = addDays(day, -1); }
  return count;
}
