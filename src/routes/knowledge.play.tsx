import { createFileRoute } from "@tanstack/react-router";
import QuizPlay from "@/quran/pages/knowledge-play";
import type { QuizCategoryId } from "@/quran/lib/knowledge-types";

const ids = ["fiqh", "quran", "history", "mixed"] as const;
export const Route = createFileRoute("/knowledge/play")({
  validateSearch: (search: Record<string, unknown>) => ({
    c: (ids as readonly string[]).includes(String(search["c"])) ? (String(search["c"]) as QuizCategoryId) : ("fiqh" as QuizCategoryId),
    l: Math.min(5, Math.max(1, Math.floor(Number(search["l"]) || 1))),
    s: Math.min(5, Math.max(1, Math.floor(Number(search["s"]) || 1))),
  }),
  head: () => ({ meta: [{ title: "الأسئلة | تقوى القلوب" }, { name: "robots", content: "noindex" }, { name: "description", content: "تحديات الألغاز الدينية ومراحل المعرفة في تقوى القلوب" }, { property: "og:title", content: "تحديات المعرفة | تقوى القلوب" }, { property: "og:description", content: "أسئلة الفقه والقرآن والتاريخ الإسلامي" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Play,
});

function Play() {
  const { c, l, s } = Route.useSearch();
  return <QuizPlay key={`${c}-${l}-${s}`} category={c} level={l} stage={s} />;
}
