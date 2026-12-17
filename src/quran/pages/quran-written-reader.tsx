import { NoteButton, ShareImageButton } from "@/quran/components/personal-actions";
import { bumpStats, getReading, saveReading } from "@/quran/lib/personal-store";
import { useLanguage } from "@/quran/components/language-provider";
import { useState, useEffect, useRef } from "react";
import { Link, useLocation, useSearch } from "@/quran/wouter-shim";
import { TafsirSheet } from "@/quran/components/tafsir-sheet";
import { TAFSIR_EDITION } from "@/quran/lib/tafsir-online";
import { BookOpenText, ChevronRight, Play, Pause, Square, SkipForward, Languages, Repeat, ListMusic, Volume2, Minus, Plus } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { englishSurahOptions } from "@/quran/lib/english-quran";
import { Skeleton } from "@/quran/components/ui/skeleton";

/* ── Types ─────────────────────────────────────────────────────────── */
interface MushafAyah {
  numberInSurah: number;
  text: string;
  page: number;
  juz: number;
  hizbQuarter: number;
  sajda: boolean;
}

interface MushafSurah {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  revelationType: string;
  numberOfAyahs: number;
  ayahs: MushafAyah[];
}

interface PageGroup {
  pageNum: number;
  juz: number;
  ayahs: MushafAyah[];
}

/* ── Data fetching ─────────────────────────────────────────────────── */
const _cache: Record<number, MushafSurah> = {};
const _pending: Record<number, Promise<MushafSurah>> = {};

function withoutBasmala(text: string, surah: number, ayah: number): string {
  if (surah === 1 || ayah !== 1) return text;
  const words = text.split(/\s+/);
  const plain = words.slice(0, 4).join(" ").replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "").replace(/ٱ/g, "ا");
  return plain === "بسم الله الرحمن الرحيم" ? words.slice(4).join(" ") : text;
}

async function fetchMushaf(n: number): Promise<MushafSurah> {
  if (_cache[n]) return _cache[n];
  if (!_pending[n]) {
    _pending[n] = fetch(`/data/quran/quran-uthmani/${n}.json`)
      .then((r) => { if (!r.ok) throw new Error("fetch failed"); return r.json(); })
      .then(({ data }) => {
        const result: MushafSurah = {
          number: data.number,
          name: data.name,
          englishName: data.englishName,
          englishNameTranslation: data.englishNameTranslation,
          revelationType: data.revelationType,
          numberOfAyahs: data.numberOfAyahs ?? data.ayahs.length,
          ayahs: data.ayahs.map((a: any): MushafAyah => ({
            numberInSurah: a.numberInSurah,
            text: withoutBasmala(a.text, data.number, a.numberInSurah),
            page: a.page,
            juz: a.juz,
            hizbQuarter: a.hizbQuarter,
            sajda: !!a.sajda,
          })),
        };
        _cache[n] = result;
        delete _pending[n];
        return result;
      })
      .catch((err) => { delete _pending[n]; throw err; });
  }
  return _pending[n];
}

function useMushaf(number: number) {
  const [surah, setSurah] = useState<MushafSurah | null>(_cache[number] ?? null);
  const [loading, setLoading] = useState(!_cache[number]);
  const [error, setError] = useState<Error | null>(null);
  useEffect(() => {
    if (!number) return;
    if (_cache[number]) { setSurah(_cache[number]); setLoading(false); return; }
    setLoading(true); setSurah(null); setError(null);
    fetchMushaf(number)
      .then((d) => { setSurah(d); setLoading(false); })
      .catch((e) => { setError(e); setLoading(false); });
  }, [number]);
  return { surah, loading, error };
}

/* ── Helpers ───────────────────────────────────────────────────────── */
function groupByPage(ayahs: MushafAyah[]): PageGroup[] {
  const map = new Map<number, { juz: number; ayahs: MushafAyah[] }>();
  for (const a of ayahs) {
    if (!map.has(a.page)) map.set(a.page, { juz: a.juz, ayahs: [] });
    map.get(a.page)?.ayahs.push(a);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a - b)
    .map(([pageNum, v]) => ({ pageNum, ...v }));
}

const EASTERN = "٠١٢٣٤٥٦٧٨٩";
function toEastern(n: number): string {
  return String(n).replace(/\d/g, (d) => EASTERN[+d]);
}

/* Hizb quarter indicator shown at quarter-hizb boundaries */
const HIZB_LABELS: Record<number, string> = { 1: "ربع", 2: "نصف", 3: "ثلاثة أرباع" };
function hizbLabel(hq: number): string | null {
  const q = hq % 4;
  if (q === 0 && hq > 0) return "حزب";
  return HIZB_LABELS[q] ?? null;
}

/* ── Per-ayah recitation (Minshawi murattal, needs internet) ───────── */
type PlayMode = "ayah" | "surah" | "continuous";
function ayahAudioUrl(surah: number, ayah: number) {
  const pad = (n: number) => String(n).padStart(3, "0");
  return `https://everyayah.com/data/Minshawy_Murattal_128kbps/${pad(surah)}${pad(ayah)}.mp3`;
}
const TR_KEY = "written-show-translation";

/* ── Ayah end-marker ──────────────────────────────────────────────── */
function AyahMarker({ n }: { n: number }) {
  return (
    <span
      className="inline-flex items-center justify-center align-middle mx-[3px]"
      style={{ width: "1.6em", height: "1.6em", verticalAlign: "middle" }}
    >
      <svg viewBox="0 0 32 32" width="1.5em" height="1.5em">
        <circle cx="16" cy="16" r="15" fill="none"
          stroke="currentColor" strokeWidth="1.4" opacity="0.5" />
        <text x="16" y="21" textAnchor="middle"
          fontFamily="Amiri,serif" fontSize="13" fill="currentColor" opacity="0.75">
          {toEastern(n)}
        </text>
      </svg>
    </span>
  );
}

/* ── Page ornament divider ─────────────────────────────────────────── */
function PageDivider({ label }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 my-1">
      <div className="flex-1 h-px bg-primary/15" />
      {label ? (
        <span className="font-serif text-xs text-primary/50 px-2">{label}</span>
      ) : (
        <svg width="12" height="12" viewBox="0 0 12 12" className="text-primary/30">
          <polygon points="6,0 8,4 12,4.5 9,7.5 9.5,12 6,10 2.5,12 3,7.5 0,4.5 4,4" fill="currentColor" />
        </svg>
      )}
      <div className="flex-1 h-px bg-primary/15" />
    </div>
  );
}

/* ── Page card ─────────────────────────────────────────────────────── */
function MushafPage({
  page,
  surahName,
  highlightAyah,
  ayahRefs,
  playingAyah,
  translations,
  onAyahTap,
}: {
  page: PageGroup;
  surahName: string;
  highlightAyah: number | null;
  ayahRefs: React.MutableRefObject<Record<number, HTMLSpanElement | null>>;
  playingAyah: number | null;
  translations: Record<number, string> | null;
  onAyahTap: (ayah: number) => void;
}) {
  const { t: tr, dir: uiDir, language, locale } = useLanguage();
  return (
    <div className="bg-card border border-border/60 rounded-2xl overflow-hidden shadow-sm">
      {/* Header row: juz | surah name | page number */}
      <div className="flex items-center justify-between px-5 pt-3 pb-1 text-xs text-muted-foreground font-sans">
        <span className="text-[18px]">{tr("جزء")}{(page.juz).toLocaleString(locale)}</span>
        <span className="font-serif text-primary/80 font-bold text-[28px]">{surahName}</span>
        <span className="text-[18px]">{tr("صفحة")}{(page.pageNum).toLocaleString(locale)}</span>
      </div>
      <div className="px-4">
        <PageDivider />
      </div>
      {/* Continuous ayah text (Mushaf style) */}
      <p
        dir="rtl" lang="ar" className="quran-text px-5 pb-4 text-foreground leading-[2.8] text-justify"
        style={{ fontSize: "1.5rem" }}
      >
        {page.ayahs.map((ayah) => {
          const isHL = highlightAyah === ayah.numberInSurah || playingAyah === ayah.numberInSurah;
          const hq = hizbLabel(ayah.hizbQuarter);
          return (
            <span key={ayah.numberInSurah} className={translations ? "block" : undefined}>
              {hq && (
                <span className="inline-block text-[0.6rem] text-primary/50 font-sans align-top translate-y-1 ml-1">
                  {tr(hq)}
                </span>
              )}
              <span
                ref={(el) => { ayahRefs.current[ayah.numberInSurah] = el; }}
                data-ayah={ayah.numberInSurah}
                data-highlighted={isHL || undefined}
                role="button"
                tabIndex={0}
                onClick={() => onAyahTap(ayah.numberInSurah)}
                className={`cursor-pointer transition-colors duration-500 rounded text-[28px] ${isHL ? "bg-accent/30 text-primary" : ""}`}
              >
                {ayah.text}
                {ayah.sajda && (
                  <span className="text-primary/40 text-base mx-0.5">۩</span>
                )}
                <AyahMarker n={ayah.numberInSurah} />
              </span>
              {translations?.[ayah.numberInSurah] && (
                <span dir="ltr" className="block font-sans text-left text-[15px] leading-relaxed text-muted-foreground bg-primary/5 rounded-lg px-3 py-2 my-2">
                  <span className="text-primary/60 font-semibold mr-1">{ayah.numberInSurah}.</span>
                  {translations[ayah.numberInSurah]}
                </span>
              )}
            </span>
          );
        })}
      </p>
      {/* Bottom: page number centered */}
      <div className="px-4 mb-3">
        <PageDivider label={(page.pageNum).toLocaleString(locale)} />
      </div>
    </div>
  );
}

/* ── Main component ────────────────────────────────────────────────── */
export default function QuranWrittenReader() {
  const { t: tr, dir: uiDir, language, locale } = useLanguage();
  const [location] = useLocation();
  const searchStr = useSearch();
  const number = parseInt(location.split("/").pop() || "1");
  const targetAyah = parseInt(new URLSearchParams(searchStr).get("ayah") || "0");

  const { surah, loading, error } = useMushaf(number);
  const ayahRefs = useRef<Record<number, HTMLSpanElement | null>>({});
  const [highlightAyah, setHighlightAyah] = useState<number | null>(
    targetAyah > 0 ? targetAyah : null
  );

  const pages = surah ? groupByPage(surah.ayahs) : [];
  const autoPlay = new URLSearchParams(searchStr).get("play") === "1";

  /* Translation toggle (persisted) */
  const [showTr, setShowTr] = useState(false);
  useEffect(() => { setShowTr(localStorage.getItem(TR_KEY) === "1"); }, []);
  const toggleTr = () => setShowTr((v) => { localStorage.setItem(TR_KEY, v ? "0" : "1"); return !v; });
  const { data: english } = useQuery({ ...englishSurahOptions(number), enabled: showTr });
  const translations = showTr && english
    ? Object.fromEntries(english.ayahs.map((a) => [a.number, a.text])) as Record<number, string>
    : null;

  /* Recitation */
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingAyah, setPlayingAyah] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const modeRef = useRef<PlayMode>("surah");
  const [menuAyah, setMenuAyah] = useState<number | null>(null);
  const [tafsirAyah, setTafsirAyah] = useState<number | null>(null);
  const [, navigate] = useLocation();

  const curRef = useRef<number | null>(null);
  const stopAudio = () => {
    curRef.current = null;
    audioRef.current?.pause();
    setPlayingAyah(null); setPaused(false);
  };
  const followRef = useRef(true);
  const playAyah = (n: number) => {
    if (!audioRef.current) audioRef.current = new Audio();
    const a = audioRef.current;
    curRef.current = n; followRef.current = true;
    a.onended = () => {
      const cur = curRef.current;
      if (cur == null || !surah || modeRef.current === "ayah") { curRef.current = null; setPlayingAyah(null); return; }
      if (cur < surah.numberOfAyahs) { playAyah(cur + 1); return; }
      curRef.current = null; setPlayingAyah(null);
      if (modeRef.current === "continuous" && number < 114) navigate(`/quran-written/${number + 1}?play=1`);
    };
    a.onerror = () => { setAudioError(true); curRef.current = null; setPlayingAyah(null); };
    a.ontimeupdate = () => {
      const el = curRef.current ? ayahRefs.current[curRef.current] : null;
      if (!el || !followRef.current || !a.duration) return;
      const header = (document.querySelector("[data-reader-header]") as HTMLElement | null)?.offsetHeight ?? 0;
      const r = el.getBoundingClientRect();
      const avail = window.innerHeight - header - 24;
      const top = r.top + window.scrollY - header - 12;
      const extra = Math.max(0, r.height - avail * 0.7);
      const target = top + extra * Math.min(1, a.currentTime / a.duration);
      if (Math.abs(target - window.scrollY) > 8) window.scrollTo({ top: target, behavior: "smooth" });
    };
    a.src = ayahAudioUrl(number, n);
    setPlayingAyah(n); setPaused(false); setAudioError(false);
    a.play().catch(() => { setAudioError(true); curRef.current = null; setPlayingAyah(null); });
  };
  useEffect(() => { if (menuAyah) saveReading({ surah: number, ayah: menuAyah, savedAt: Date.now() }); }, [menuAyah, number]);
  useEffect(() => {
    const prev = getReading();
    if (!prev || prev.surah !== number) saveReading({ surah: number, ayah: targetAyah > 0 ? targetAyah : 1, savedAt: Date.now() });
    bumpStats({ readSessions: 1 });
  }, [number]);
  const start = (n: number, mode: PlayMode) => { modeRef.current = mode; setMenuAyah(null); playAyah(n); };
  const stopAll = () => { curRef.current = null; stopAudio(); };

  useEffect(() => () => { curRef.current = null; audioRef.current?.pause(); }, []);
  useEffect(() => { stopAll(); }, [number]);
  useEffect(() => {
    if (autoPlay && surah && surah.number === number) start(1, "continuous");
  }, [autoPlay, surah]);
  const togglePause = () => {
    const a = audioRef.current; if (!a) return;
    if (a.paused) { a.play(); setPaused(false); } else { a.pause(); setPaused(true); }
  };

  useEffect(() => {
    setHighlightAyah(targetAyah > 0 ? targetAyah : null);
  }, [number, targetAyah]);
  /* Scroll to & highlight target ayah */
  useEffect(() => {
    if (!highlightAyah || !surah || pages.length === 0) return;
    let clearHighlight: ReturnType<typeof setTimeout> | undefined;
    const attempt = () => {
      const el = ayahRefs.current[highlightAyah];
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        clearHighlight = setTimeout(() => setHighlightAyah(null), 3500);
        return true;
      }
      return false;
    };
    const retry = !attempt() ? setTimeout(attempt, 500) : undefined;
    return () => { clearTimeout(retry); clearTimeout(clearHighlight); };
  }, [highlightAyah, surah]);

  return (
    <div className="pb-10" dir={uiDir}>
      {/* Sticky header */}
      <div data-reader-header className="sticky top-0 z-30 bg-background/95 backdrop-blur border-b border-border px-2 py-2 mb-4">
        <div className="flex items-center gap-3 flex-row text-[#2d241b]">
          <Link href="/quran-written"
            className="text-muted-foreground hover:text-primary transition-colors"
            data-testid="link-back-list">
            <ChevronRight className="w-6 h-6" />
          </Link>
          {surah ? (
            <div>
              <h1 className="font-serif text-primary font-bold text-[25px] text-center">
                {language === "en" ? surah.englishName : surah.name}
              </h1>
              <p className="text-muted-foreground font-sans text-[16px]">
                {surah.englishName} — {surah.numberOfAyahs} {tr("آية")} —{" "}
                {surah.revelationType === "Meccan" ? tr("مكية") : tr("مدنية")}
              </p>
            </div>
          ) : (
            <Skeleton className="h-6 w-32" />
          )}
          <div className="ms-auto flex items-center gap-1">
            <button onClick={() => playingAyah ? togglePause() : start(1, "surah")}
              aria-label={tr("تشغيل السورة")}
              className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center">
              {playingAyah && !paused ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
            </button>
            <button onClick={() => number < 114 && navigate(`/quran-written/${number + 1}`)} disabled={number >= 114}
              aria-label={tr("السورة التالية")}
              className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center disabled:opacity-40">
              <SkipForward className="w-5 h-5 rtl:rotate-180" />
            </button>
            <button onClick={toggleTr} aria-label={tr("الترجمة الإنجليزية")}
              className={`h-10 px-2 rounded-full flex items-center gap-1 text-xs font-sans font-bold ${showTr ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary"}`}>
              <Languages className="w-4 h-4" />EN
            </button>
          </div>
        </div>
        {playingAyah && (
          <div className="flex items-center justify-center gap-3 pt-2 font-sans text-sm text-primary">
            <Volume2 className="w-4 h-4" />
            <span>{tr("الآية")} {(playingAyah).toLocaleString(locale)}</span>
            <button onClick={stopAudio} aria-label={tr("إيقاف")} className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center"><Square className="w-3.5 h-3.5" /></button>
          </div>
        )}
        {audioError && (
          <p className="pt-2 text-center font-sans text-xs text-red-600">{tr("تعذّر تشغيل التلاوة. تأكد من الاتصال بالإنترنت.")}</p>
        )}
      </div>

      {/* Ayah action menu */}
      {menuAyah != null && (
        <div className="fixed inset-x-0 top-0 bottom-[var(--ad-banner-height,0px)] z-50 bg-black/30 flex items-end justify-center" onClick={() => setMenuAyah(null)}>
          <div className="w-full max-w-md bg-card rounded-t-3xl p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] space-y-2" onClick={(e) => e.stopPropagation()}>
            <p className="text-center font-serif text-primary text-lg mb-2">{tr("الآية")} {(menuAyah).toLocaleString(locale)}</p>
            <div className="flex justify-center gap-2 pb-1">
              <NoteButton noteKey={`ayah:${number}:${menuAyah}`} title={`${surah ? surah.name : ""} ${menuAyah}`} className="border border-border" />
              <ShareImageButton text={surah?.ayahs.find((x) => x.numberInSurah === menuAyah)?.text ?? ""} source={`${surah ? surah.name : ""} — ${tr("الآية")} ${menuAyah}`} className="border border-border" />
            </div>
            <button onClick={() => { setTafsirAyah(menuAyah); setMenuAyah(null); }}
              className="w-full flex items-center gap-3 rounded-xl bg-primary/5 hover:bg-primary/10 px-4 py-3 font-sans text-foreground">
              <BookOpenText className="w-5 h-5 text-primary" />{tr("عرض التفسير")}
            </button>
            {([
              ["ayah", Play, "الاستماع للآية"],
              ["surah", ListMusic, "الاستماع للسورة من هذه الآية"],
              ["continuous", Repeat, "التشغيل المستمر"],
            ] as const).map(([mode, Icon, label]) => (
              <button key={mode} onClick={() => start(menuAyah, mode)}
                className="w-full flex items-center gap-3 rounded-xl bg-primary/5 hover:bg-primary/10 px-4 py-3 font-sans text-foreground">
                <Icon className="w-5 h-5 text-primary" />{tr(label)}
              </button>
            ))}
          </div>
        </div>
      )}
      {tafsirAyah != null && (
        <TafsirSheet surah={number} ayah={tafsirAyah} edition={language === "en" ? TAFSIR_EDITION.enBrief : TAFSIR_EDITION.ar} onClose={() => setTafsirAyah(null)} />
      )}
      {/* Loading */}
      {loading && (
        <div className="space-y-4 px-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="border border-border rounded-2xl p-6 space-y-3">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-4 w-1/2 mx-auto" />
            </div>
          ))}
        </div>
      )}
      {/* Error */}
      {error && (
        <div className="mx-2 p-4 bg-red-50 text-red-600 rounded-xl text-center font-sans text-sm">
          {tr("تعذّر تحميل السورة. يرجى المحاولة لاحقاً.")}</div>
      )}
      {/* Pages */}
      {surah && (
        <div className="space-y-4 px-2">
          {pages.map((page, idx) => (
            <MushafPage
              key={page.pageNum}
              page={page}
              surahName={language === "en" ? surah.englishName : surah.name}
              highlightAyah={highlightAyah}
              ayahRefs={ayahRefs}
              playingAyah={playingAyah}
              translations={translations}
              onAyahTap={setMenuAyah}
            />
          ))}

          {/* Surah navigation */}
          <div className="flex items-center justify-between pt-4 pb-2 border-t border-border px-1">
            {number > 1 ? (
              <Link href={`/quran-written/${number - 1}`}
                className="flex items-center gap-1 text-primary font-sans text-sm hover:underline"
                data-testid="link-prev-surah">
                <ChevronRight className="w-4 h-4" />
                {tr("السورة السابقة")}</Link>
            ) : <span />}
            {number < 114 ? (
              <Link href={`/quran-written/${number + 1}`}
                className="flex items-center gap-1 text-primary font-sans hover:underline text-[22px]"
                data-testid="link-next-surah">
                {tr("السورة التالية")}<ChevronRight className="w-4 h-4 rotate-180" />
              </Link>
            ) : <span />}
          </div>
        </div>
      )}
    </div>
  );
}
