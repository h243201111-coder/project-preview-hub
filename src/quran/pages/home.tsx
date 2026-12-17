import { LANGUAGE_INFO } from "@/quran/lib/language";
import { Link } from "@/quran/wouter-shim";
import minshawiHeaderUrl from "@/assets/minshawi-header-clear.webp";
import { useLanguage } from "@/quran/components/language-provider";
import { WelcomeGuide } from "@/quran/components/welcome-guide";
import { BookOpen, Sparkles, Headphones, Compass, Clock, Heart, HelpCircle } from "lucide-react";

const homeBackground = `${import.meta.env.BASE_URL}quran-home-soft.jpg`;
const buttonAsset = (name: string) =>
  `${import.meta.env.BASE_URL}home-buttons/${name}.png`;

const homeButtons = [
  {
    href: "/knowledge",
    image: "quiz-new",
    label: "ألغاز دينية وإسلامية",
    testid: "link-knowledge",
  },

  {
    href: "/quran-audio",
    image: "offline-new",
    label: "القرآن الكريم مرتل بدون نت",
    testid: "link-quran-audio",
  },
  {
    href: "/quran-tajweed",
    image: "tajweed-new",
    label: "القرآن الكريم مجود",
    testid: "link-quran-tajweed",
  },
  {
    href: "/hifz",
    image: "hifz-new",
    label: "خطة الحفظ والمراجعة",
    testid: "link-hifz",
  },
  {
    href: "/asma-husna",
    image: "asma",
    label: "أسماء الله الحسنى",
    testid: "link-asma-husna",
  },
  {
    href: "/hadith",
    image: "hadith-new",
    label: "الأحاديث النبوية",
    testid: "link-hadith",
  },
  {
    href: "/quran-written",
    image: "written-new",
    label: "القرآن الكريم مكتوب",
    testid: "link-quran-written",
  },
  {
    href: "/prayer-times",
    image: "prayer-new",
    label: "مواقيت الصلاة",
    testid: "link-prayer-times",
  },
  {
    href: "/qibla",
    image: "qibla-new",
    label: "تحديد اتجاه القبلة",
    testid: "link-qibla",
  },
  {
    href: "/duas",
    image: "duas-new",
    label: "الدعاء",
    testid: "link-duas",
  },
  {
    href: "/adhkar",
    image: "adhkar-new",
    label: "الأذكار",
    testid: "link-adhkar",
  },
  {
    href: "/tasbeeh",
    image: "tasbeeh-new",
    label: "التسابيح",
    testid: "link-tasbeeh",
  },
] as const;

export default function Home() {
  const { language, dir, t } = useLanguage();
  const icons = [HelpCircle, Headphones, Headphones, BookOpen, Sparkles, BookOpen, BookOpen, Clock, Compass, Heart, Heart, Sparkles];
  return (
    <main
      className="quran-home-screen"
      dir={dir}
      aria-label={t("الصفحة الرئيسية")}
    >
      <div className="quran-home-art">
        {language !== "ar" ? <div className="quran-home-header relative overflow-hidden">
          <img src={minshawiHeaderUrl} alt={t("فضيلة الشيخ محمد صديق المنشاوي")} className="h-full w-full" draggable={false} />
          <div className="absolute inset-x-0 bottom-0 flex h-[24%] flex-col items-center justify-start bg-background px-4 pt-1 text-center">
            <p className="font-semibold text-primary text-lg leading-6">Muhammad Siddiq Al-Minshawi</p>
            <p className="text-xs text-muted-foreground">Taqwa Al-Quloob</p>
          </div>
        </div> : <img
          className="quran-home-header"
          src={minshawiHeaderUrl}
          alt={t("فضيلة الشيخ محمد صديق المنشاوي")}
          draggable={false}
        />}
        <div
          className="quran-home-bottom-background"
          style={{ backgroundImage: `url(${homeBackground})` }}
          aria-hidden="true"
        />
        <nav className="home-button-stack" aria-label={t("أقسام التطبيق")}>
          <Link href="/quran-english" className="home-image-button" data-testid="link-quran-english" aria-label="The Holy Quran in English">{language !== "ar" ? <span className="flex items-center gap-4 rounded-lg border border-border bg-card p-5"><BookOpen className="size-6 shrink-0 text-accent"/><span className="font-semibold text-primary">{LANGUAGE_INFO[language].quranTitle}</span></span> : <img src={buttonAsset("quran-english-new")} alt="The Holy Quran in English — Complete and written out" draggable={false} />}</Link>
              <Link
                href="/illuminated-book"
                className="home-image-button"
                data-testid="link-illuminated-book"
                aria-label={t("الكتاب المضيئ")}
              >
                {language === "ar" ? <img src={buttonAsset("illuminated-book-new")} alt="الكتاب المضيئ — اسأل واعرف وتعلم" draggable={false} /> : <span className="flex items-center gap-4 rounded-lg border border-border bg-card p-5"><Sparkles className="size-6 shrink-0 text-accent"/><span className="font-semibold text-primary">Illuminated Book</span></span>}
              </Link>
          {homeButtons.map((button, index) => {
            const Icon = icons[index] ?? BookOpen;
            return (
            <Link
              key={button.href}
              href={button.href}
              className={`home-image-button ${button.href === "/knowledge" ? "home-quiz-button" : ""}`}
              data-testid={button.testid}
              aria-label={t(button.label)}
            >
              {language !== "ar" ? <span className="flex items-center gap-4 rounded-lg border border-border bg-card p-5"><Icon className="size-6 shrink-0 text-accent"/><span className="font-semibold text-primary">{t(button.label)}</span></span> : <img
                src={buttonAsset(button.image)}
                alt={button.label}
                draggable={false}
              />}
            </Link>
          ); })}
        </nav>
      </div>
      <WelcomeGuide />
    </main>
  );
}