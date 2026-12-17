export type AppText = { ar: string; en: string };
export type QuizCategoryId = "fiqh" | "quran" | "history" | "mixed";
export type QuestionDifficulty = "medium" | "hard" | "very-hard";
export type QuizQuestion = {
  id: string;
  prompt: AppText;
  options: [AppText, AppText, AppText];
  correct: number;
  explanation: AppText;
  difficulty?: QuestionDifficulty;
  reference?: AppText;
};
export type QuizLevel = { number: number; difficulty: AppText; stages: QuizQuestion[][] };
export type QuizCategory = { id: QuizCategoryId; title: AppText; description: AppText; levels: QuizLevel[] };
export const LEVELS_PER_CATEGORY = 5;
export const STAGES_PER_LEVEL = 5;
export const QUESTIONS_PER_STAGE = 10;
export const MAX_OPEN_LEVELS = 2;
export const LEVEL_UNLOCK_COST = 300;
export const DAILY_QUESTION_POINTS = 5;
export const STAGE_COMPLETE_POINTS = 30;
export const REWARDED_AD_POINTS = 30;
export const text = (ar: string, en: string): AppText => ({ ar, en });

const difficulties: QuestionDifficulty[] = ["medium", "hard", "very-hard"];

/**
 * Distribute an uploaded 250-question bank without creating or repeating questions.
 * Cumulative largest-remainder quotas keep every stage close to the bank's overall
 * difficulty balance while preserving its exact difficulty totals.
 */
export function makeLevels(category: QuizCategoryId, source: QuizQuestion[]): QuizLevel[] {
  const stageCount = LEVELS_PER_CATEGORY * STAGES_PER_LEVEL;
  const expectedCount = stageCount * QUESTIONS_PER_STAGE;
  if (source.length !== expectedCount) {
    throw new Error(`Question bank ${category} must contain exactly ${expectedCount} questions`);
  }

  const pools: Record<QuestionDifficulty, QuizQuestion[]> = { medium: [], hard: [], "very-hard": [] };
  for (const question of source) {
    if (!question.difficulty || !difficulties.includes(question.difficulty)) {
      throw new Error(`Question ${question.id} has an invalid difficulty`);
    }
    pools[question.difficulty].push(question);
  }

  const totals = difficulties.map(difficulty => pools[difficulty].length);
  const used = [0, 0, 0];
  const cumulativeTargets = (questionCount: number) => {
    const exact = totals.map(total => total * questionCount / expectedCount);
    const targets = exact.map(Math.floor);
    const remainder = questionCount - targets.reduce((sum, value) => sum + value, 0);
    const order = exact
      .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
      .sort((a, b) => b.fraction - a.fraction || a.index - b.index);
    for (let i = 0; i < remainder; i++) targets[order[i]!.index] += 1;
    return targets;
  };

  const stages = Array.from({ length: stageCount }, (_, stageIndex) => {
    const targets = cumulativeTargets((stageIndex + 1) * QUESTIONS_PER_STAGE);
    const remaining = targets.map((target, index) => target - used[index]);
    if (remaining.some(value => value < 0) || remaining.reduce((sum, value) => sum + value, 0) !== QUESTIONS_PER_STAGE) {
      throw new Error(`Could not balance stage ${stageIndex + 1} in ${category}`);
    }

    const stage: QuizQuestion[] = [];
    const order: QuestionDifficulty[] = ["medium", "hard", "very-hard", "hard"];
    while (stage.length < QUESTIONS_PER_STAGE) {
      let added = false;
      for (const difficulty of order) {
        const difficultyIndex = difficulties.indexOf(difficulty);
        if (remaining[difficultyIndex] <= 0) continue;
        const question = pools[difficulty][used[difficultyIndex]];
        if (!question) throw new Error(`Missing ${difficulty} question in ${category}`);
        stage.push(question);
        used[difficultyIndex] += 1;
        remaining[difficultyIndex] -= 1;
        added = true;
        if (stage.length === QUESTIONS_PER_STAGE) break;
      }
      if (!added) throw new Error(`Incomplete stage ${stageIndex + 1} in ${category}`);
    }
    return stage;
  });

  const labels = [
    text("البداية", "First steps"),
    text("المستكشف", "Explorer"),
    text("المتحدّي", "Challenger"),
    text("الخبير", "Expert"),
    text("بطل المعرفة", "Knowledge champion"),
  ];
  return Array.from({ length: LEVELS_PER_CATEGORY }, (_, level) => ({
    number: level + 1,
    difficulty: labels[level],
    stages: stages.slice(level * STAGES_PER_LEVEL, (level + 1) * STAGES_PER_LEVEL),
  }));
}
