import { createFileRoute } from "@tanstack/react-router";
import Hifz from "@/quran/pages/hifz";

export const Route = createFileRoute("/hifz")({
  head: () => ({
    meta: [
      { title: "خطة الحفظ والمراجعة | تقوى القلوب" },
      { name: "description", content: "ورد يومي لحفظ القرآن ومراجعة تلقائية وإحصاءات شخصية" },
      { property: "og:title", content: "خطة الحفظ والمراجعة | تقوى القلوب" },
      { property: "og:description", content: "ورد يومي لحفظ القرآن ومراجعة تلقائية وإحصاءات شخصية" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Hifz,
});
