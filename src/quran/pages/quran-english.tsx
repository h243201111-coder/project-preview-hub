import { LANGUAGE_INFO } from "@/quran/lib/language";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Search, ChevronRight } from "lucide-react";
import { Button } from "@/quran/components/ui/button";
import { Input } from "@/quran/components/ui/input";
import { useLanguage } from "@/quran/components/language-provider";
import { englishSurahs } from "@/quran/lib/english-quran";
import { TranslationDownload } from "@/quran/components/translation-download";
import { isExtraLanguage } from "@/quran/lib/language";

export default function QuranEnglish() {
  const { language, dir, t } = useLanguage();
  const info = LANGUAGE_INFO[language];
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const visible = englishSurahs.filter(s => `${s.number} ${s.name} ${s.englishName} ${s.englishNameTranslation}`.toLowerCase().includes(query));
  return <section className="mx-auto max-w-3xl space-y-6 pb-10" dir={dir}>
    <header className="flex items-start gap-3 border-b py-4">
      <Button asChild variant="ghost" size="icon" aria-label={t("العودة للرئيسية")}><Link to="/"><ArrowLeft className={language === "ar" ? "rotate-180" : ""} /></Link></Button>
      <div className="min-w-0"><h1 className="text-2xl font-bold text-primary">{info.quranTitle}</h1><p className="mt-2 text-sm text-muted-foreground">{info.quranSubtitle}</p><p className="mt-1 text-xs text-muted-foreground" dir="ltr">{info.quranSource}</p></div>
    </header>
    {isExtraLanguage(language) && <TranslationDownload language={language} />}
    <div className="relative"><Search className="absolute start-3 top-3 size-4 text-muted-foreground" aria-hidden="true"/><Input type="search" className="ps-10" aria-label={t("بحث عن سورة")} placeholder={t("اسم السورة أو رقمها…")} value={search} onChange={e => setSearch(e.target.value)} /></div>
    <div className="divide-y divide-border" dir="ltr">
      {visible.map(s => <Link key={s.number} to="/quran-english/$number" params={{ number: String(s.number) }} className="flex min-h-20 items-center gap-4 py-4 hover:bg-muted/30" data-testid={`english-surah-${s.number}`}>
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">{s.number}</span>
        <div className="min-w-0 flex-1"><h2 className="font-semibold text-foreground">{s.englishName}</h2><p className="mt-1 text-sm text-muted-foreground">{s.englishNameTranslation} · {s.numberOfAyahs} {t("آية")}</p></div><ChevronRight className="size-4 shrink-0 text-muted-foreground"/>
      </Link>)}
    </div>
    {!visible.length && <p role="status" className="text-center text-muted-foreground">{t("لم يُعثر على سورة")}</p>}
  </section>;
}