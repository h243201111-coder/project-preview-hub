import { createFileRoute } from "@tanstack/react-router";
import KnowledgePage from "@/quran/pages/knowledge";

export const Route = createFileRoute("/knowledge/")({
  head: () => ({ meta: [{ title: "ألغاز دينية وإسلامية | تقوى القلوب" }, { name: "description", content: "أسئلة في الفقه والقرآن والتاريخ الإسلامي بمستويات متدرجة" }, { property: "og:title", content: "ألغاز دينية وإسلامية | تقوى القلوب" }, { property: "og:description", content: "خمسة مستويات من تحديات الفقه والقرآن والتاريخ الإسلامي" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" } ] }),
  component: KnowledgePage,
});
