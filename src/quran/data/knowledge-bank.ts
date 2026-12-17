import uploadedBank from "./islamic-quiz-1000.json";
import { makeLevels, text, type QuestionDifficulty, type QuizCategoryId, type QuizLevel, type QuizQuestion } from "@/quran/lib/knowledge-types";

type UploadedCategory = "fiqh" | "quran" | "islamic-history" | "mixed";
type UploadedQuestion = {
  id: string;
  category: UploadedCategory;
  difficulty: QuestionDifficulty;
  question: string;
  options: string[];
  correctIndex: number;
  correctAnswer: string;
};

const source = uploadedBank.questions as Record<UploadedCategory, UploadedQuestion[]>;

function convert(question: UploadedQuestion): QuizQuestion {
  if (question.options.length !== 3 || question.correctIndex < 0 || question.correctIndex > 2) {
    throw new Error(`Invalid uploaded question: ${question.id}`);
  }
  if (question.options[question.correctIndex] !== question.correctAnswer) {
    throw new Error(`Incorrect answer index in uploaded question: ${question.id}`);
  }
  // The supplied bank is Arabic. Keep its wording unchanged in both locales until
  // human-reviewed English questions are supplied, rather than inventing translations.
  const options = question.options.map(option => text(option, option)) as QuizQuestion["options"];
  return {
    id: question.id,
    prompt: text(question.question, question.question),
    options,
    correct: question.correctIndex,
    difficulty: question.difficulty,
    explanation: text(`الإجابة الصحيحة: ${question.correctAnswer}.`, `Correct answer: ${question.correctAnswer}.`),
  };
}

const convertBank = (category: UploadedCategory) => source[category].map(convert);

export const questionBanks: Record<QuizCategoryId, QuizQuestion[]> = {
  fiqh: convertBank("fiqh"),
  quran: convertBank("quran"),
  history: convertBank("islamic-history"),
  mixed: convertBank("mixed"),
};

export const categoryLevels: Record<QuizCategoryId, QuizLevel[]> = {
  fiqh: makeLevels("fiqh", questionBanks.fiqh),
  quran: makeLevels("quran", questionBanks.quran),
  history: makeLevels("history", questionBanks.history),
  mixed: makeLevels("mixed", questionBanks.mixed),
};
