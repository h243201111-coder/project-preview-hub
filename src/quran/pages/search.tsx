import { useLanguage } from "@/quran/components/language-provider";
import { useState, useMemo, useEffect } from "react";
import type React from "react";
import { Link } from "@tanstack/react-router";
import { Search as SearchIcon, BookOpen, Headphones, Loader2, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSurahList } from "@/quran/hooks/useSurahList";
import { filterSurahs, filterAyahs, loadAyahCorpus, highlightRanges, matchesQuery, type AyahMatch } from "@/quran/lib/quran-search";
import { readHadithList, HADITH_OFFLINE_LIMIT, hadithBookUrl } from "@/quran/lib/hadith-list";
import { BOOKS, loadHadithBook } from "@/quran/pages/hadith";
import { adhkarData } from "@/quran/pages/adhkar-category";
import { categories as duaCategories, standaloneDuas } from "@/quran/pages/duas";
import { NoteButton, ShareImageButton } from "@/quran/components/personal-actions";

type Section = "all" | "surah" | "quran" | "hadith" | "adhkar" | "duas";
interface TextHit { key: string; section: "hadith" | "adhkar" | "duas"; title: string; text: string; book?: string; category?: string; number?: number }

let hadithCorpus: Promise<TextHit[]> | null = null;
function loadHadithCorpus(): Promise<TextHit[]> {
  hadithCorpus ??= Promise.all(BOOKS.map(async (book) => {
    try {
      const data = await loadHadithBook(hadithBookUrl(book.apiKey, "ar"), true);
      return readHadithList(data).slice(0, HADITH_OFFLINE_LIMIT).map((h): TextHit => ({
        key: `hadith:${book.id}:${h.hadithnumber}`, section: "hadith", title: `${book.name} — ${h.hadithnumber}`, text: h.text, book: book.id, number: h.hadithnumber,
      }));
    } catch { return []; }
  })).then((lists) => lists.flat());
  return hadithCorpus;
}
const adhkarCorpus: TextHit[] = Object.entries(adhkarData).flatMap(([category, data]) =>
  data.items.map((item, i): TextHit => ({ key: `adhkar:${category}:${i}`, section: "adhkar", title: `${data.title} — ${item.source}`, text: item.text, category })));
const duaCorpus: TextHit[] = [...duaCategories.flatMap((c) => c.duas.map((d) => ({ ...d, label: c.label }))), ...standaloneDuas.map((d) => ({ ...d, label: "" }))]
  .map((d): TextHit => ({ key: `dua:${d.id}`, section: "duas", title: d.label ? `${d.label} — ${d.title}` : d.title, text: d.text }));

function useTextSearch(query: string, enabled: boolean) {
  const [results, setResults] = useState<TextHit[]>([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    let active = true;
    setResults([]);
    if (!enabled || query.trim().length < 2) { setLoading(false); return; }
    setLoading(true);
    const timer = setTimeout(() => {
      void loadHadithCorpus().then((hadiths) => {
        if (active) setResults([...hadiths, ...adhkarCorpus, ...duaCorpus].filter((hit) => matchesQuery(hit.text, query)));
      }).finally(() => { if (active) setLoading(false); });
    }, 350);
    return () => { active = false; clearTimeout(timer); };
  }, [query, enabled]);
  return { results, loading };
}

function Highlight({ text, query, className }: { text: string; query: string; className?: string }) {
  const ranges = highlightRanges(text, query);
  const parts: React.ReactNode[] = [];
  let at = 0;
  ranges.forEach(([a, b], i) => {
    if (a > at) parts.push(text.slice(at, a));
    parts.push(<mark key={i} className="rounded bg-accent/30 text-foreground">{text.slice(a, b)}</mark>);
    at = b;
  });
  parts.push(text.slice(at));
  return <p className={className}>{parts}</p>;
}


function useAyahSearch(query: string) {
  const [results, setResults] = useState<AyahMatch[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    setResults([]);
    setError(false);
    if (query.trim().length < 2) { setLoading(false); return; }
    setLoading(true);
    const timer = setTimeout(() => {
      loadAyahCorpus().then((corpus) => {
        if (active) setResults(filterAyahs(corpus, query));
      }).catch(() => { if (active) setError(true); })
        .finally(() => { if (active) setLoading(false); });
    }, 350);
    return () => { active = false; clearTimeout(timer); };
  }, [query]);
  return { results, loading, error };
}

function ResultActions({ surah, ayah }: { surah: number; ayah?: number }) {
  const { t: tr, dir: uiDir, language, locale } = useLanguage();
  const search = ayah ? { ayah } : {};
  return (
    <div className="flex gap-2">
      <Button asChild variant="outline" size="sm" className="flex-1">
        <Link to="/quran-written/$number" params={{ number: String(surah) }} search={search}>
          <BookOpen />{tr("قراءة")}</Link>
      </Button>
      <Button asChild size="sm" className="flex-1">
        <Link to="/quran-audio/$number" params={{ number: String(surah) }} search={search}>
          <Headphones />{tr("استماع")}</Link>
      </Button>
    </div>
  );
}

export default function Search() {
  const { t: tr, dir: uiDir, language } = useLanguage();
  const { surahs, loading: surahLoading, error: surahError } = useSurahList();
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<Section>("all");
  const [visibleCount, setVisibleCount] = useState(30);
  const filteredSurahs = useMemo(() => filterSurahs(surahs, query), [surahs, query]);
  const wantsAyahs = tab === "all" || tab === "quran";
  const wantsText = tab === "all" || tab === "hadith" || tab === "adhkar" || tab === "duas";
  const { results: ayahs, loading: ayahLoading, error } = useAyahSearch(wantsAyahs ? query : "");
  const { results: texts, loading: textLoading } = useTextSearch(query, wantsText);
  const loading = ayahLoading || textLoading;
  useEffect(() => { setVisibleCount(30); }, [query, tab]);
  const tabs: [Section, string][] = [["all", "الكل"], ["surah", "السور"], ["quran", "القرآن"], ["hadith", "الأحاديث"], ["adhkar", "الأذكار"], ["duas", "الأدعية"]];
  const shownTexts = tab === "all" ? texts : texts.filter((hit) => hit.section === tab);
  const count = (section: Section) => section === "all" ? ayahs.length + texts.length : section === "surah" ? filteredSurahs.length : section === "quran" ? ayahs.length : texts.filter((h) => h.section === section).length;
  const hasQuery = query.trim().length >= 2;
  const total = (tab === "all" || tab === "quran" ? ayahs.length : 0) + shownTexts.length;
  const items: ({ kind: "ayah"; ayah: AyahMatch } | { kind: "text"; hit: TextHit })[] = [
    ...(tab === "all" || tab === "quran" ? ayahs.map((ayah) => ({ kind: "ayah" as const, ayah })) : []),
    ...shownTexts.map((hit) => ({ kind: "text" as const, hit })),
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-5 pb-6 pt-3" dir={uiDir}>
      <button 
        onClick={() => window.history.back()}
        className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors w-fit"
      >
        <ArrowRight className="h-4 w-4" />
        <span>{tr("رجوع")}</span>
      </button>

      <h1 className="font-serif text-3xl font-bold text-primary">{tr("البحث الشامل")}</h1>
      <div className="relative">
        <SearchIcon className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
        <input type="search" aria-label={tr("كلمة البحث")}
          placeholder={tr("ابحث في القرآن والأحاديث والأذكار والأدعية…")}
          className="h-12 w-full rounded-lg border border-border bg-card pr-12 pl-10 text-base text-foreground outline-none focus:ring-2 focus:ring-ring"
          value={query} onChange={(event) => setQuery(event.target.value)} data-testid="input-search" />
        {loading && <Loader2 className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 animate-spin text-primary" />}
      </div>
      <div className="flex flex-wrap gap-2" role="tablist" aria-label={tr("تصفية حسب القسم")}>
        {tabs.map(([mode, label]) => (
          <Button key={mode} size="sm" role="tab" aria-selected={tab === mode} variant={tab === mode ? "default" : "outline"} onClick={() => setTab(mode)} data-testid={`tab-${mode}`}>
            {tr(label)}{hasQuery && !loading ? ` (${count(mode)})` : ""}
          </Button>
        ))}
      </div>
      {tab === "surah" ? (
        <>
          {surahLoading && <p role="status" className="text-center text-muted-foreground">{tr("جارٍ تحميل السور…")}</p>}
          {surahError && <p role="alert" className="text-center text-foreground">{tr("تعذر تحميل السور، حاول مجدداً.")}</p>}
          {!surahLoading && !surahError && filteredSurahs.length === 0 && <p className="py-8 text-center text-muted-foreground">{tr("لم يُعثر على سورة")}</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            {filteredSurahs.map((surah) => (
              <article key={surah.number} className="space-y-3 rounded-lg border border-border bg-card p-4" data-testid={`result-surah-${surah.number}`}>
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-sm font-bold text-primary">{surah.number}</span>
                  <div className="min-w-0">
                    <h2 className="font-serif text-2xl text-foreground">{language === "en" ? surah.englishName : surah.name}</h2>
                    <p className="text-xs text-muted-foreground">{surah.numberOfAyahs} {tr("آية")} · {surah.revelationType === "Meccan" ? tr("مكية") : tr("مدنية")}</p>
                  </div>
                </div>
                <ResultActions surah={surah.number} />
              </article>
            ))}
          </div>
        </>
      ) : (
        <>
          {!hasQuery && <p className="py-8 text-center text-muted-foreground">{tr("اكتب كلمتين أو أكثر للبحث")}</p>}
          {loading && <p role="status" className="text-center text-muted-foreground">{tr("جارٍ البحث…")}</p>}
          {error && wantsAyahs && <p role="alert" className="text-center text-foreground">{tr("تعذر تحميل الآيات، حاول مجدداً.")}</p>}
          {!loading && hasQuery && total === 0 && <p className="py-8 text-center text-muted-foreground">{tr("لا توجد نتائج")}</p>}
          {!loading && total > 0 && <p className="text-sm text-muted-foreground">{total} {tr("نتيجة")}</p>}
          <div className="space-y-3">
            {items.slice(0, visibleCount).map((item) => item.kind === "ayah" ? (
              <article key={`a${item.ayah.number}`} className="space-y-3 rounded-lg border border-border bg-card p-4" data-testid={`result-ayah-${item.ayah.number}`}>
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
                  <h2 className="font-serif text-lg text-primary">{tr("القرآن")} · {language === "en" ? item.ayah.surah.englishName : item.ayah.surah.name}</h2>
                  <span>{tr("آية")} {item.ayah.numberInSurah} · {tr("صفحة")} {item.ayah.page}</span>
                </div>
                <Highlight text={item.ayah.text} query={query} className="quran-text text-2xl leading-loose text-foreground" />
                <div className="flex gap-1">
                  <NoteButton noteKey={`ayah:${item.ayah.surah.number}:${item.ayah.numberInSurah}`} title={`${item.ayah.surah.name} ${item.ayah.numberInSurah}`} />
                  <ShareImageButton text={item.ayah.text} source={`${item.ayah.surah.name} — ${tr("الآية")} ${item.ayah.numberInSurah}`} />
                </div>
                <ResultActions surah={item.ayah.surah.number} ayah={item.ayah.numberInSurah} />
              </article>
            ) : (
              <article key={item.hit.key} className="space-y-3 rounded-lg border border-border bg-card p-4" data-testid={`result-${item.hit.key}`}>
                <h2 className="font-serif text-lg text-primary">{tr(item.hit.section === "hadith" ? "حديث" : item.hit.section === "adhkar" ? "ذكر" : "دعاء")} · {tr(item.hit.title)}</h2>
                <Highlight text={item.hit.text} query={query} className="quran-text text-lg leading-loose text-foreground" />
                <div className="flex flex-wrap items-center gap-1">
                  {item.hit.section === "hadith" && <NoteButton noteKey={item.hit.key} title={item.hit.title} />}
                  <ShareImageButton text={item.hit.text} source={item.hit.title} />
                  <Button asChild variant="outline" size="sm" className="ms-auto">
                    {item.hit.section === "hadith" && item.hit.book
                      ? <Link to="/hadith/$book" params={{ book: item.hit.book }}>{tr("فتح الكتاب")}</Link>
                      : item.hit.section === "adhkar" && item.hit.category
                        ? <Link to="/adhkar/$category" params={{ category: item.hit.category }}>{tr("فتح القسم")}</Link>
                        : <Link to="/duas">{tr("فتح الأدعية")}</Link>}
                  </Button>
                </div>
              </article>
            ))}
          </div>
          {items.length > visibleCount && <Button variant="outline" className="w-full" onClick={() => setVisibleCount((c) => c + 30)}>{tr("المزيد من النتائج")}</Button>}
        </>
      )}
    </div>
  );
}
