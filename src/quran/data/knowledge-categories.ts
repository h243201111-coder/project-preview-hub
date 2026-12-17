import { text, type QuizCategory, type QuizCategoryId } from "@/quran/lib/knowledge-types";
import { categoryLevels } from "./knowledge-bank";

export const quizCategories: QuizCategory[] = [
  { id: "fiqh", title: text("الفقه", "Fiqh"), description: text("أحكام العبادات والمعاملات", "Rulings of worship and daily life"), levels: categoryLevels.fiqh },
  { id: "quran", title: text("القرآن الكريم", "The Holy Quran"), description: text("السور وترتيبها وآياتها", "Surahs, their order and verses"), levels: categoryLevels.quran },
  { id: "history", title: text("التاريخ الإسلامي", "Islamic History"), description: text("السيرة والخلفاء والفتوحات", "Seerah, caliphs and conquests"), levels: categoryLevels.history },
  { id: "mixed", title: text("منوّعات", "Mixed"), description: text("خليط من كل الأقسام", "A blend of every section"), levels: categoryLevels.mixed },
];

export function getCategory(id: QuizCategoryId): QuizCategory {
  const category = quizCategories.find(c => c.id === id);
  if (!category) throw new Error("Unknown quiz category");
  return category;
}

export const dailyPool = quizCategories.flatMap(c => c.levels[0]?.stages.flat().filter(q => q.difficulty === "medium") ?? []);
