import { useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/quran/components/ui/button";
import { Switch } from "@/quran/components/ui/switch";
import { TafsirSheet } from "@/quran/components/tafsir-sheet";
import { TAFSIR_EDITION } from "@/quran/lib/tafsir-online";
import { englishSurahs, englishSurahOptions, quranTranslationOptions } from "@/quran/lib/english-quran";
import { LANGUAGE_INFO, isExtraLanguage } from "@/quran/lib/language";
import { useLanguage } from "@/quran/components/language-provider";
import { useQuery } from "@tanstack/react-query";

export default function QuranEnglishReader({ number }: { number: number }) {
  const { data } = useSuspenseQuery(englishSurahOptions(number));
  const { language, t, en } = useLanguage();
  const info = LANGUAGE_INFO[language];
  const { data: translated, isError: translationMissing } = useQuery({ ...quranTranslationOptions(language, number), enabled: isExtraLanguage(language) });
  const meta = englishSurahs.find(s => s.number === number);
  const [showArabic, setShowArabic] = useState(false);
  const [tafsirAyah, setTafsirAyah] = useState<number | null>(null);
  if (!meta) return null;
  return <section className="mx-auto max-w-3xl pb-10" dir="ltr" lang={language === "ar" ? "en" : language}>
    <header className="sticky top-0 z-20 space-y-4 border-b bg-background/95 py-4 backdrop-blur">
      <div className="flex items-start gap-3"><Button asChild variant="ghost" size="icon" aria-label={t("قائمة السور")}><Link to="/quran-english"><ArrowLeft /></Link></Button><div className="min-w-0"><h1 className="text-2xl font-bold text-primary">{meta.englishName}</h1><p className="mt-1 text-sm text-muted-foreground">{meta.englishNameTranslation} · {data.ayahs.length} verses</p></div></div>
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-muted-foreground">{info.quranSource}</p><label className="flex items-center gap-2 text-sm"><Switch checked={showArabic} onCheckedChange={setShowArabic} aria-label={en("Arabic text")}/>{en("Arabic text")}</label></div>
    </header>
    {translationMissing && <p role="status" className="mt-4 rounded-lg border border-border bg-muted/40 p-3 text-sm text-foreground">{t("الترجمة بهذه اللغة تحتاج إنترنت الآن، لذلك يظهر النص الإنجليزي. حمّلها من قائمة السور لتعمل بدون إنترنت.")}</p>}
    <div className="divide-y divide-border">
      {data.ayahs.map(a => <article key={a.number} className="space-y-4 py-6" data-testid={`english-verse-${a.number}`}>
        <p className="text-xs font-semibold text-muted-foreground">{number}:{a.number}</p>
        {showArabic && <p className="quran-text text-2xl leading-loose text-primary" dir="rtl" lang="ar">{number !== 1 && a.number === 1 ? a.arabic.replace(/^بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ\s*/, "") : a.arabic}</p>}
        <p className="text-lg leading-9 text-foreground">{translated?.[a.number - 1] ?? a.text}</p>
        <Button variant="outline" size="sm" onClick={() => setTafsirAyah(a.number)}>{t("عرض التفسير")}</Button>
      </article>)}
    </div>
    {tafsirAyah != null && <TafsirSheet surah={number} ayah={tafsirAyah} edition={info.tafsirBrief === "ar-tafsir-muyassar" ? TAFSIR_EDITION.enBrief : info.tafsirBrief} onClose={() => setTafsirAyah(null)} />}
    <nav className="flex items-center justify-between gap-3 border-t pt-5" aria-label="Surah navigation">
      {number > 1 ? <Button asChild variant="outline"><Link to="/quran-english/$number" params={{ number: String(number - 1) }}><ChevronLeft/>{en("Previous")}</Link></Button> : <span/>}
      {number < 114 ? <Button asChild variant="outline"><Link to="/quran-english/$number" params={{ number: String(number + 1) }}>{en("Next")}<ChevronRight/></Link></Button> : <span/>}
    </nav>
  </section>;
}