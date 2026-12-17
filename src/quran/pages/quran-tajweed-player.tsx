import { useLanguage } from "@/quran/components/language-provider";
import { useState, useEffect, useRef } from "react";
import { Link, useLocation } from "@/quran/wouter-shim";
import { ChevronRight, Play, Pause, RotateCcw, RotateCw, SkipBack, SkipForward, Heart, Shuffle, Repeat1 } from "lucide-react";
import { useSurahList } from "@/quran/hooks/useSurahList";
import { useFavorites } from "@/quran/hooks/useFavorites";
import { Skeleton } from "@/quran/components/ui/skeleton";
import { OfflineDownloadButton } from "@/quran/components/offline-download-button";
import { getCachedAudioObjectUrl } from "@/quran/lib/offline-audio";
import { useAudioClock } from "@/quran/hooks/useAudioClock";
import { formatAudioTime as formatTime, seekAudio } from "@/quran/lib/audio-clock";
import { useStopOnAppExit } from "@/quran/hooks/useStopOnAppExit";

let _autoPlayOnMount = false;
/* The chosen play mode stays in effect across surahs until the user changes it. */
let _playMode: "off" | "auto" | "shuffle" | "repeat" = "auto";

export default function QuranTajweedPlayer() {
  const { t: tr, dir: uiDir, language, locale } = useLanguage();
  const [location, setLocation] = useLocation();
  const number = parseInt(location.split("/").pop() || "1");
  const { surahs } = useSurahList();
  const surah = surahs.find((s) => s.number === number);
  const { isFavorite, toggle } = useFavorites();

  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const sourceKey = String(number);
  const { currentTime, duration } = useAudioClock(audioRef, sourceKey);
  const [buffering, setBuffering] = useState(false);
  useStopOnAppExit(audioRef, () => { setPlaying(false); setBuffering(false); });
  const [playMode, setPlayModeState] = useState(_playMode);
  const setPlayMode = (m: typeof _playMode) => { _playMode = m; setPlayModeState(m); };

  const audioUrl = `https://server10.mp3quran.net/minsh/Almusshaf-Al-Mojawwad/${number.toString().padStart(3, "0")}.mp3`;
  /* The source is tagged with its surah so a stale address from the previous surah is never played. */
  const [source, setSource] = useState({ number, url: audioUrl });
  const audioSourceUrl = source.url;
  const loadedNumberRef = useRef<number | null>(null);
  const sourceObjectUrlRef = useRef<string | null>(null);

  const prevNum  = number > 1   ? number - 1 : null;
  const nextNum  = number < 114 ? number + 1 : null;
  const prevSurah = surahs.find((s) => s.number === prevNum);
  const nextSurah = surahs.find((s) => s.number === nextNum);

  useEffect(() => {
    let active = true;
    setSource({ number, url: audioUrl });

    void getCachedAudioObjectUrl("tajweed", number)
      .then((cachedUrl) => {
        if (!cachedUrl) return;
        if (!active) {
          URL.revokeObjectURL(cachedUrl);
          return;
        }
        // Do not restart the media clock to switch to a cached copy mid-recitation.
        if (audioRef.current && (audioRef.current.currentTime > 0 || !audioRef.current.paused)) {
          URL.revokeObjectURL(cachedUrl);
          return;
        }
        if (sourceObjectUrlRef.current) URL.revokeObjectURL(sourceObjectUrlRef.current);
        sourceObjectUrlRef.current = cachedUrl;
        setSource({ number, url: cachedUrl });
      })
      .catch(() => {});

    return () => {
      active = false;
      if (sourceObjectUrlRef.current) {
        URL.revokeObjectURL(sourceObjectUrlRef.current);
        sourceObjectUrlRef.current = null;
      }
    };
  }, [number]); // eslint-disable-line react-hooks/exhaustive-deps

  /* load the surah's recitation; keep playing when the next surah was started automatically */
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !audioSourceUrl || source.number !== number) return;
    const keepPlaying = _autoPlayOnMount || (loadedNumberRef.current === number && !audio.paused);
    _autoPlayOnMount = false;
    loadedNumberRef.current = number;
    audio.pause();
    audio.dataset["sourceKey"] = sourceKey;
    audio.src = audioSourceUrl;
    audio.load();
    setPlaying(false);
    setBuffering(false);
    if (keepPlaying) {
      audio.play().then(() => setPlaying(true)).catch(() => {});
    }
  }, [number, audioSourceUrl, source.number, sourceKey]);

  function togglePlay() {
    if (!audioRef.current) return;
    if (playing) {
      audioRef.current.pause();
      setPlaying(false);
    } else {
      audioRef.current.play().then(() => setPlaying(true)).catch(() => {});
    }
  }

  function handleEnded() {
    if (loadedNumberRef.current !== number) return;
    if (playMode === "repeat") {
      const audio = audioRef.current;
      if (audio) {
        audio.currentTime = 0;
        void audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
      }
    } else if (playMode === "shuffle") {
      let randomNum = Math.floor(Math.random() * 114) + 1;
      if (randomNum === number) randomNum = (number % 114) + 1;
      _autoPlayOnMount = true;
      setLocation(`/quran-tajweed/${randomNum}`);
    } else if (playMode === "auto" && nextNum) {
      _autoPlayOnMount = true;
      setLocation(`/quran-tajweed/${nextNum}`);
    } else {
      setPlaying(false);
      }
  }

  function goNext() {
    if (!nextNum) return;
    _autoPlayOnMount = false; audioRef.current?.pause(); setPlaying(false);
    setLocation(`/quran-tajweed/${nextNum}`);
  }

  function goPrev() {
    if (!prevNum) return;
    _autoPlayOnMount = false; audioRef.current?.pause(); setPlaying(false);
    setLocation(`/quran-tajweed/${prevNum}`);
  }

  function seekBy(seconds: number) {
    const audio = audioRef.current;
    if (audio) seekAudio(audio, audio.currentTime + seconds);
  }

  return (
    <div className="max-w-lg mx-auto space-y-6 pb-10 pt-2" dir={uiDir}>
      <div className="flex items-center justify-between">
        <Link href="/quran-tajweed"
          className="flex items-center gap-1 text-muted-foreground hover:text-primary transition-colors font-sans text-sm">
          <ChevronRight className="w-5 h-5" />
          {tr("قائمة السور")}</Link>
        <div className="flex items-center gap-2">
          <OfflineDownloadButton type="tajweed" number={number} showLabel />
          <button
            onClick={() => toggle(number)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border transition-all text-sm font-sans ${
              isFavorite(number)
                ? "border-rose-400 text-rose-500 bg-rose-50"
                : "border-border text-muted-foreground hover:border-rose-400 hover:text-rose-500"
            }`}>
            <Heart className="w-4 h-4" fill={isFavorite(number) ? "currentColor" : "none"} />
            {isFavorite(number) ? tr("في المفضلة") : tr("أضف للمفضلة")}
          </button>
        </div>
      </div>

      <div className="text-center space-y-2">
        {surah ? (
          <>
            <h1 className="font-serif text-5xl text-primary">{language === "en" ? surah.englishName : surah.name}</h1>
            <p className="font-sans text-muted-foreground">{surah.englishName} — {surah.englishNameTranslation}</p>
            <p className="font-sans text-xs text-muted-foreground">
              {surah.numberOfAyahs} {tr("آية")} — {surah.revelationType === "Meccan" ? tr("مكية") : tr("مدنية")}
            </p>
          </>
        ) : <Skeleton className="h-12 w-48 mx-auto" />}
      </div>

      <div className="bg-card border border-border rounded-3xl p-6 sm:p-8 space-y-6 shadow-sm">
        {/* seek bar */}
        <div className="space-y-2">
          <input type="range" min={0} max={duration || 1} value={duration ? currentTime : 0} step="any" disabled={!duration}
            onChange={(e) => {
              const t = parseFloat(e.target.value);
              if (audioRef.current) seekAudio(audioRef.current, t);
            }}
            className="w-full h-2 accent-primary cursor-pointer" data-testid="input-tajweed-seek" />
          <div className="flex justify-between font-sans tabular-nums text-xs text-muted-foreground" dir="ltr">
            <span>{formatTime(currentTime)}</span>
            <span>{duration ? formatTime(duration) : "—:——:——"}</span>
          </div>
        </div>

        {/* central control cluster — identical to the murattal player */}
        <div className="flex items-center justify-center gap-3 sm:gap-5" dir="ltr">
          <button onClick={goPrev} disabled={!prevNum} aria-label={tr("السورة السابقة")}
            className="w-10 h-10 rounded-full border border-primary/25 bg-primary/90 text-primary-foreground hover:bg-primary disabled:opacity-30 transition-all"
            data-testid="button-tajweed-prev-surah">
            <SkipBack className="w-5 h-5 mx-auto" />
          </button>
          <button onClick={() => seekBy(10)} aria-label={tr("تقديم 10 ثوانٍ")}
            className="w-10 h-10 rounded-full bg-primary text-primary-foreground hover:bg-primary/85 transition-all"
            data-testid="button-tajweed-seek-forward">
            <span className="relative block">
              <RotateCw className="w-6 h-6 mx-auto" />
              <span className="absolute inset-0 flex items-center justify-center text-primary-foreground text-[10px]">10</span>
            </span>
          </button>
          <button onClick={togglePlay}
            className="w-20 h-20 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-lg hover:bg-primary/90 transition-all active:scale-95"
            data-testid="button-tajweed-play-pause">
            {buffering
              ? <div className="w-7 h-7 border-[3px] border-primary-foreground border-t-transparent rounded-full animate-spin" />
              : playing
                ? <Pause className="w-8 h-8" />
                : <Play className="w-8 h-8 mr-[-3px]" />
            }
          </button>
          <button onClick={() => seekBy(-10)} aria-label={tr("تأخير 10 ثوانٍ")}
            className="w-10 h-10 rounded-full bg-primary text-primary-foreground hover:bg-primary/85 transition-all"
            data-testid="button-tajweed-seek-back">
            <span className="relative block">
              <RotateCcw className="w-6 h-6 mx-auto" />
              <span className="absolute inset-0 flex items-center justify-center text-[10px] text-primary-foreground">10</span>
            </span>
          </button>
          <button onClick={goNext} disabled={!nextNum} aria-label={tr("السورة التالية")}
            className="w-10 h-10 rounded-full border border-primary/25 bg-primary/90 text-primary-foreground hover:bg-primary disabled:opacity-30 transition-all"
            data-testid="button-tajweed-next-surah">
            <SkipForward className="w-5 h-5 mx-auto" />
          </button>
        </div>

        {/* restart / quick navigation */}
        <div className="flex items-center justify-between gap-4">
          <button onClick={() => {
            if (audioRef.current) seekAudio(audioRef.current, 0);
          }} className="flex items-center gap-1.5 text-muted-foreground hover:text-primary transition-colors text-xs font-sans" data-testid="button-tajweed-restart">
            <RotateCcw className="w-4 h-4" /> {tr("إعادة")}</button>
          {prevSurah && <button onClick={goPrev} className="text-primary hover:underline text-xs font-sans">{language === "en" ? prevSurah.englishName : prevSurah.name}</button>}
          {nextSurah && <button onClick={goNext} className="text-primary hover:underline text-xs font-sans">{language === "en" ? nextSurah.englishName : nextSurah.name}</button>}
        </div>

        <div className="flex items-center justify-center gap-2 pt-4 border-t border-border">
          <select value={playMode} onChange={(e) => setPlayMode(e.target.value as typeof playMode)}
            className="bg-background border border-border rounded-xl px-3 py-2 text-xs font-sans text-foreground outline-none focus:ring-2 focus:ring-primary/30"
            aria-label={tr("خاصية التشغيل التلقائي")} data-testid="select-tajweed-play-mode">
            <option value="auto">{tr("التشغيل التلقائي")}</option>
            <option value="shuffle">{tr("التشغيل العشوائي")}</option>
            <option value="repeat">{tr("تكرار السورة")}</option>
            <option value="off">{tr("إيقاف التشغيل التلقائي")}</option>
          </select>
          {playMode === "shuffle" ? <Shuffle className="w-4 h-4 text-primary" /> : playMode === "repeat" ? <Repeat1 className="w-4 h-4 text-primary" /> : <RotateCw className={`w-4 h-4 ${playMode === "auto" ? "text-primary" : "text-muted-foreground"}`} />}
        </div>
      </div>

      <p className="text-center font-sans text-xs text-muted-foreground">
        {tr("تلاوة الشيخ محمد صديق المنشاوي — المصحف المجوّد")}</p>

      <audio ref={audioRef}
        onEnded={handleEnded}
        onWaiting={() => setBuffering(true)}
        onPlaying={() => setBuffering(false)}
        preload="metadata" />
    </div>
  );
}
