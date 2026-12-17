import { useLanguage } from "@/quran/components/language-provider";
import { useState, useEffect, useRef } from "react";
import { Link, useLocation, useSearch } from "@/quran/wouter-shim";
import { ChevronRight, Play, Pause, RotateCcw, RotateCw, SkipBack, SkipForward, Heart, Shuffle, Repeat1 } from "lucide-react";
import { useSurahList } from "@/quran/hooks/useSurahList";
import { useFavorites } from "@/quran/hooks/useFavorites";
import { Skeleton } from "@/quran/components/ui/skeleton";
import { OfflineDownloadButton } from "@/quran/components/offline-download-button";
import { getCachedAudioObjectUrl, getLocalMurattalUrl, isMurattalAvailable, isSplitMurattal } from "@/quran/lib/offline-audio";
import { RECITATION_PACK_EVENT } from "@/quran/lib/recitation-assets";
import { getAyahMurattalUrl } from "@/quran/lib/quran-search";
import { useAudioClock, type ExactTimeline } from "@/quran/hooks/useAudioClock";
import { locateMp3Time, parseMp3Timeline, type Mp3Timeline } from "@/quran/lib/mp3-timeline";
import { formatAudioTime as formatTime, seekAudio } from "@/quran/lib/audio-clock";
import { useStopOnAppExit } from "@/quran/hooks/useStopOnAppExit";
import { Button } from "@/components/ui/button";
import { Link as RouterLink } from "@tanstack/react-router";
import { bumpStats, getListening, saveListening, type ListeningPosition } from "@/quran/lib/personal-store";

/* module-level flag — set before navigation so the next render can auto-play */
let _autoPlayOnMount = false;
/* The chosen play mode stays in effect across surahs until the user changes it. */
let _playMode: "off" | "auto" | "shuffle" | "repeat" = "auto";
/* Position to resume at once the next surah's recitation is ready. */
let _resumeAt: number | null = null;
const RATE_KEY = "personal:rate";

export default function QuranAudioPlayer() {
  const { t: tr, dir: uiDir, language, locale } = useLanguage();
  const [location, setLocation] = useLocation();
  const number = parseInt(location.split("/").pop() || "1");
  const { surahs } = useSurahList();
  const surah = surahs.find((s) => s.number === number);
  const { isFavorite, toggle } = useFavorites();
  const searchStr = useSearch();
  const selectedAyah = Number(new URLSearchParams(searchStr).get("ayah"));
  const targetAyah = Number.isInteger(selectedAyah) && selectedAyah > 0 && selectedAyah <= (surah?.numberOfAyahs ?? 286) ? selectedAyah : null;

  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const sourceKey = `${number}:${targetAyah ?? "surah"}`;
  /* Exact frame map of the loaded recitation; seeks play a slice from the exact frame instead of the browser's rough VBR seek. */
  const exactRef = useRef<{ key: string; blob: Blob; timeline: Mp3Timeline } | null>(null);
  const clockTimelineRef = useRef<ExactTimeline | null>(null);
  const sliceUrlRef = useRef<string | null>(null);
  const { currentTime, duration } = useAudioClock(audioRef, sourceKey, clockTimelineRef);
  const [buffering, setBuffering] = useState(false);
  useStopOnAppExit(audioRef, () => { setPlaying(false); setBuffering(false); });
  const [audioError, setAudioError] = useState(false);
  /* Android: the surah may have been removed from the phone with "Free up space". */
  const [onPhone, setOnPhone] = useState(true);
  useEffect(() => {
    const check = () => setOnPhone(isMurattalAvailable(number));
    check();
    window.addEventListener(RECITATION_PACK_EVENT, check);
    return () => window.removeEventListener(RECITATION_PACK_EVENT, check);
  }, [number]);
  const [playMode, setPlayModeState] = useState(_playMode);
  const setPlayMode = (m: typeof _playMode) => { _playMode = m; setPlayModeState(m); };
  const [rate, setRate] = useState(1);
  const [sleep, setSleep] = useState<{ mode: "off" | "time" | "end"; endsAt: number }>({ mode: "off", endsAt: 0 });
  const [repeatCount, setRepeatCount] = useState(1);
  const repeatsDoneRef = useRef(0);
  const [segment, setSegment] = useState<{ a: number | null; b: number | null }>({ a: null, b: null });
  const [resume, setResume] = useState<ListeningPosition | null>(null);
  const pendingResumeRef = useRef<number | null>(null);
  const [now, setNow] = useState(0);
  const [ayahInput, setAyahInput] = useState("");

  const audioUrl = targetAyah ? getAyahMurattalUrl(number, targetAyah) : isSplitMurattal(number) ? "" : getLocalMurattalUrl(number);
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
    if (targetAyah) return;

    void getCachedAudioObjectUrl("murattal", number)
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
      .catch(() => {
        // A large surah could not be assembled: report it instead of spinning forever.
        if (active && !audioUrl) { setBuffering(false); setPlaying(false); setAudioError(true); }
      });

    return () => {
      active = false;
      if (sourceObjectUrlRef.current) {
        URL.revokeObjectURL(sourceObjectUrlRef.current);
        sourceObjectUrlRef.current = null;
      }
    };
  }, [number, audioUrl, targetAyah]);

  /* load the surah's recitation; keep playing when the next surah was started automatically */
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!audioSourceUrl || source.number !== number) {
      // The new surah's recitation is still being prepared (large surahs are assembled first):
      // drop the previous surah's audio now so its time and length never show or play here.
      if (loadedNumberRef.current !== null && loadedNumberRef.current !== number) {
        loadedNumberRef.current = null;
        clearSlice();
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
        setPlaying(false);
        setAudioError(false);
        setBuffering(_autoPlayOnMount);
      }
      return;
    }
    clearSlice();
    // Same surah switching to its saved offline copy: keep playing if it already was.
    const keepPlaying = _autoPlayOnMount || (loadedNumberRef.current === number && !audio.paused);
    if (_resumeAt !== null) { pendingResumeRef.current = _resumeAt; _resumeAt = null; }
    _autoPlayOnMount = false;
    loadedNumberRef.current = number;
    audio.pause();
    audio.dataset["sourceKey"] = sourceKey;
    audio.src = audioSourceUrl;
    audio.load();
    setPlaying(false);
    setBuffering(false);
    setAudioError(false);

    if (keepPlaying) {
      setBuffering(true);
      audio.play()
        .then(() => { setPlaying(true); setBuffering(false); })
        .catch(() => { setBuffering(false); });
    }
  }, [number, audioSourceUrl, source.number, sourceKey]);

  /* Map every frame of the loaded recitation so the timer and seeks are exact. */
  useEffect(() => {
    exactRef.current = null;
    if (targetAyah || !audioSourceUrl || source.number !== number) return;
    let active = true;
    void fetch(audioSourceUrl)
      .then((response) => (response.ok ? response.blob() : Promise.reject(new Error(String(response.status)))))
      .then(async (blob) => {
        const timeline = parseMp3Timeline(new Uint8Array(await blob.arrayBuffer()));
        if (active && timeline) {
          exactRef.current = { key: sourceKey, blob, timeline };
          const pending = pendingResumeRef.current;
          if (pending !== null) { pendingResumeRef.current = null; seekTo(pending, true); }
        }
      })
      .catch(() => { /* Fall back to the media element's own seeking. */ });
    return () => { active = false; };
  }, [number, audioSourceUrl, source.number, sourceKey, targetAyah]);

  useEffect(() => () => { if (sliceUrlRef.current) URL.revokeObjectURL(sliceUrlRef.current); }, []);

  function clearSlice() {
    clockTimelineRef.current = null;
    if (sliceUrlRef.current) URL.revokeObjectURL(sliceUrlRef.current);
    sliceUrlRef.current = null;
  }

  function elapsedNow() {
    const audio = audioRef.current;
    if (!audio) return 0;
    const exact = clockTimelineRef.current;
    return exact ? exact.base + audio.currentTime : audio.currentTime;
  }

  function seekTo(seconds: number, resume?: boolean) {
    const audio = audioRef.current;
    if (!audio) return;
    const exact = exactRef.current;
    if (!exact || exact.key !== sourceKey) { seekAudio(audio, seconds); return; }
    const { offset, time } = locateMp3Time(exact.timeline, Math.min(Math.max(0, seconds), exact.timeline.total));
    const keepPlaying = resume ?? !audio.paused;
    const previousSlice = sliceUrlRef.current;
    const url = URL.createObjectURL(exact.blob.slice(offset, exact.blob.size, "audio/mpeg"));
    sliceUrlRef.current = url;
    clockTimelineRef.current = { base: time, total: exact.timeline.total };
    audio.src = url;
    audio.load();
    if (previousSlice) URL.revokeObjectURL(previousSlice);
    if (keepPlaying) {
      audio.play().then(() => { setPlaying(true); setBuffering(false); }).catch(() => setBuffering(false));
    }
  }

  function togglePlay() {
    const audio = audioRef.current;
    if (!audio) return;
    if (!audio.getAttribute("src")) {
      // Recitation still loading: start it as soon as it is ready.
      _autoPlayOnMount = !_autoPlayOnMount;
      setBuffering(_autoPlayOnMount);
      return;
    }
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      setAudioError(false);
      setBuffering(true);
      audio.play()
        .then(() => { setPlaying(true); setBuffering(false); })
        .catch(() => { setBuffering(false); setAudioError(true); });
    }
  }

  function restartRecording() {
    const audio = audioRef.current;
    if (audio && clockTimelineRef.current) seekTo(0, true);
    else if (audio) {
      audio.currentTime = 0;
      void audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    }
  }

  function handleEnded() {
    if (loadedNumberRef.current !== number) return;
    if (repeatsDoneRef.current < repeatCount - 1 && segment.a === null) { repeatsDoneRef.current++; restartRecording(); return; }
    repeatsDoneRef.current = 0;
    if (sleep.mode === "end") { setSleep({ mode: "off", endsAt: 0 }); setPlaying(false); return; }
    if (targetAyah) { setPlaying(false); return; }
    if (playMode === "repeat") {
      const audio = audioRef.current;
      if (audio && clockTimelineRef.current) seekTo(0, true);
      else if (audio) {
        audio.currentTime = 0;
        void audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
      }
    } else if (playMode === "shuffle") {
      let randomNum = Math.floor(Math.random() * 114) + 1;
      if (randomNum === number) randomNum = (number % 114) + 1;
      _autoPlayOnMount = true;
      setLocation(`/quran-audio/${randomNum}`);
    } else if (playMode === "auto" && nextNum) {
      _autoPlayOnMount = true;
      setLocation(`/quran-audio/${nextNum}`);
    } else {
      setPlaying(false);
      }
  }

  function goNext() {
    if (!nextNum) return;
    _autoPlayOnMount = false; audioRef.current?.pause(); setPlaying(false); setBuffering(false);
    setLocation(`/quran-audio/${nextNum}`);
  }

  function goPrev() {
    if (!prevNum) return;
    _autoPlayOnMount = false; audioRef.current?.pause(); setPlaying(false); setBuffering(false);
    setLocation(`/quran-audio/${prevNum}`);
  }

  /* Remembered position, speed, sleep timer, A–B segment repeat and lock-screen controls. */
  useEffect(() => {
    const saved = getListening();
    setResume(saved && !(saved.surah === number && saved.time < 5) ? saved : null);
    const r = Number(localStorage.getItem(RATE_KEY));
    if ([0.75, 1, 1.25, 1.5].includes(r)) setRate(r);
  }, [number]);
  useEffect(() => { repeatsDoneRef.current = 0; setSegment({ a: null, b: null }); }, [sourceKey]);
  useEffect(() => {
    const audio = audioRef.current;
    if (audio) { audio.defaultPlaybackRate = rate; audio.playbackRate = rate; }
  }, [rate, audioSourceUrl]);
  useEffect(() => {
    if (!playing || targetAyah) return;
    const id = setInterval(() => {
      const time = elapsedNow();
      if (time > 0) saveListening({ surah: number, time, savedAt: Date.now() });
      bumpStats({ listenSeconds: 5 });
    }, 5000);
    return () => clearInterval(id);
  }, [playing, number, targetAyah]);
  useEffect(() => {
    if (sleep.mode !== "time") return;
    const id = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= sleep.endsAt) { audioRef.current?.pause(); setPlaying(false); setSleep({ mode: "off", endsAt: 0 }); }
    }, 1000);
    return () => clearInterval(id);
  }, [sleep]);
  useEffect(() => {
    const { a, b } = segment;
    if (a === null || b === null || !playing || currentTime < b) return;
    if (repeatsDoneRef.current < repeatCount - 1) { repeatsDoneRef.current++; seekTo(a, true); }
    else { repeatsDoneRef.current = 0; setSegment({ a: null, b: null }); }
  }, [currentTime]);
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator) || !surah) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title: surah.name, artist: "محمد صديق المنشاوي", album: "تقوى القلوب" });
      navigator.mediaSession.setActionHandler("play", () => { if (audioRef.current?.paused) togglePlay(); });
      navigator.mediaSession.setActionHandler("pause", () => { if (audioRef.current && !audioRef.current.paused) togglePlay(); });
      navigator.mediaSession.setActionHandler("nexttrack", nextNum ? goNext : null);
      navigator.mediaSession.setActionHandler("previoustrack", prevNum ? goPrev : null);
    } catch { /* unsupported */ }
  }, [surah, number, playing]);

  function resumeListening() {
    if (!resume) return;
    setResume(null);
    if (resume.surah === number) { seekTo(resume.time, true); return; }
    _resumeAt = resume.time;
    _autoPlayOnMount = true;
    audioRef.current?.pause();
    setLocation(`/quran-audio/${resume.surah}`);
  }
  const resumeSurah = resume ? surahs.find((x) => x.number === resume.surah) : undefined;
  const sleepLeft = sleep.mode === "time" ? Math.max(0, Math.round((sleep.endsAt - (now || Date.now())) / 1000)) : 0;

  function seekBy(seconds: number) {
    seekTo(elapsedNow() + seconds);
  }

  return (
    <div className="max-w-lg mx-auto space-y-6 pb-10 pt-2" dir={uiDir}>
      {/* back */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/quran-audio" className="text-muted-foreground hover:text-primary transition-colors" data-testid="link-back-list">
            <ChevronRight className="w-6 h-6" />
          </Link>
          <p className="text-muted-foreground text-sm font-sans">{tr("قائمة السور")}</p>
        </div>
        {/* favourite */}
        <div className="flex items-center gap-2">
          <OfflineDownloadButton type="murattal" number={number} showLabel />
          <button
            onClick={() => toggle(number)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border transition-all text-sm font-sans ${
              isFavorite(number)
                ? "border-rose-400 text-rose-500 bg-rose-50"
                : "border-border text-muted-foreground hover:border-rose-400 hover:text-rose-500"
            }`}
            data-testid="btn-fav-player">
            <Heart className="w-4 h-4" fill={isFavorite(number) ? "currentColor" : "none"} />
            {isFavorite(number) ? tr("في المفضلة") : tr("أضف للمفضلة")}
          </button>
        </div>
      </div>
      {/* surah title */}
      <div className="text-center space-y-2">
        {surah ? (
          <>
            <h1 className="font-serif text-5xl text-primary">{language !== "ar" ? surah.englishName : surah.name}</h1>
            <p className="font-sans text-muted-foreground">{surah.englishName} — {surah.englishNameTranslation}</p>
            <p className="font-sans text-xs text-muted-foreground">
              {surah.numberOfAyahs} {tr("آية")} — {surah.revelationType === "Meccan" ? tr("مكية") : tr("مدنية")}
            </p>
          </>
        ) : <Skeleton className="h-12 w-48 mx-auto" />}
      </div>
      {targetAyah && (
        <div className="space-y-3 border-y border-border py-4 text-center">
          <p className="font-serif text-xl text-primary">{tr("الآية")}{targetAyah}</p>
          <p className="text-xs text-muted-foreground">{tr("تلاوة الآية تتطلب اتصالاً بالإنترنت")}</p>
          <Button asChild variant="outline" size="sm">
            <RouterLink to="/quran-audio/$number" params={{ number: String(number) }} search={{}}>{tr("استماع للسورة كاملة")}</RouterLink>
          </Button>
        </div>
      )}
      {resume && resumeSurah && !targetAyah && (
        <button onClick={resumeListening} data-testid="button-resume-listening"
          className="w-full flex items-center justify-between gap-3 rounded-2xl bg-primary px-4 py-3 text-primary-foreground shadow-sm">
          <span className="flex items-center gap-2 font-sans text-sm font-semibold"><Play className="w-4 h-4" />{tr("متابعة من حيث توقفت")}</span>
          <span className="font-sans text-sm" dir={uiDir}>{language !== "ar" ? resumeSurah.englishName : resumeSurah.name} · <span dir="ltr">{formatTime(resume.time)}</span></span>
        </button>
      )}
      {!onPhone && !targetAyah
        ? <p role="alert" className="text-center text-sm text-foreground">{tr("هذه السورة محذوفة من الهاتف لتوفير المساحة.")} <Link href="/settings" className="font-semibold text-primary underline">{tr("نزّلها مرة أخرى من الإعدادات")}</Link></p>
        : audioError && <p role="alert" className="text-center text-sm text-foreground">{tr("تعذر تشغيل التلاوة. تحقق من الاتصال وحاول مجدداً.")}</p>}
      {/* player card */}
      <div className="bg-card border border-border rounded-3xl p-6 sm:p-8 space-y-6 shadow-sm pt-[24px] pb-[24px] pl-[24px] pr-[24px] mb-[400px] mt-[0px] ml-[0px] mr-[0px] text-left">
        {/* seek bar */}
        <div className="space-y-2">
          <input type="range" min={0} max={duration || 1} value={duration ? currentTime : 0} step="any" disabled={!duration}
            onChange={(e) => {
              const t = parseFloat(e.target.value);
              seekTo(t);
            }}
            className="w-full h-2 accent-primary cursor-pointer" data-testid="input-seek" />
          <div className="flex justify-between font-sans tabular-nums text-xs text-muted-foreground" dir="ltr">
            <span>{formatTime(currentTime)}</span>
            <span>{duration ? formatTime(duration) : "—:——:——"}</span>
          </div>
        </div>

        {/* central control cluster */}
        <div className="flex items-center justify-center gap-3 sm:gap-5" dir="ltr">
          <button onClick={goPrev} disabled={!prevNum} aria-label={tr("السورة السابقة")}
            className="w-10 h-10 rounded-full border border-primary/25 bg-primary/90 text-primary-foreground hover:bg-primary disabled:opacity-30 transition-all"
            data-testid="button-prev-surah">
            <SkipBack className="w-5 h-5 mx-auto" />
          </button>
          <button onClick={() => seekBy(10)} aria-label={tr("تقديم 10 ثوانٍ")}
            className="w-10 h-10 rounded-full bg-primary text-primary-foreground hover:bg-primary/85 transition-all"
            data-testid="button-seek-backward">
            <span className="relative block">
              <RotateCw className="w-6 h-6 mx-auto" />
              <span className="absolute inset-0 flex items-center justify-center text-primary-foreground text-[10px] font-normal">10</span>
            </span>
          </button>
          <button onClick={togglePlay} aria-label={playing ? tr("إيقاف التلاوة مؤقتاً") : tr("تشغيل التلاوة")}
            className="w-20 h-20 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-lg hover:bg-primary/90 transition-all active:scale-95"
            data-testid="button-play-pause">
            {buffering
              ? <div className="w-7 h-7 border-[3px] border-primary-foreground border-t-transparent rounded-full animate-spin" />
              : playing
                ? <Pause className="w-8 h-8" />
                : <Play className="w-8 h-8 mr-[-3px]" />
            }
          </button>
          <button onClick={() => seekBy(-10)} aria-label={tr("تأخير 10 ثوانٍ")}
            className="w-10 h-10 rounded-full bg-primary text-primary-foreground hover:bg-primary/85 transition-all"
            data-testid="button-seek-forward">
            <span className="relative block">
              <RotateCcw className="w-6 h-6 mx-auto" />
              <span className="absolute inset-0 flex items-center justify-center text-[10px] font-normal text-primary-foreground">10</span>
            </span>
          </button>
          <button onClick={goNext} disabled={!nextNum} aria-label={tr("السورة التالية")}
            className="w-10 h-10 rounded-full border border-primary/25 bg-primary/90 text-primary-foreground hover:bg-primary disabled:opacity-30 transition-all"
            data-testid="button-next-surah">
            <SkipForward className="w-5 h-5 mx-auto" />
          </button>
        </div>

        {/* restart / quick navigation */}
        <div className="flex items-center justify-center gap-6 text-xs font-sans">
          <button onClick={() => {
            seekTo(0);
          }} className="flex items-center gap-1.5 text-muted-foreground hover:text-primary transition-colors" data-testid="button-restart">
            <RotateCcw className="w-4 h-4" /> {tr("إعادة")}</button>
          {prevSurah && <button onClick={goPrev} className="text-primary hover:underline">{language !== "ar" ? prevSurah.englishName : prevSurah.name}</button>}
          {nextSurah && <button onClick={goNext} className="text-primary hover:underline">{language !== "ar" ? nextSurah.englishName : nextSurah.name}</button>}
        </div>

        {/* playback mode */}
        <div className="flex items-center justify-center gap-2 pt-4 border-t border-border">
          <select value={playMode} onChange={(e) => setPlayMode(e.target.value as typeof playMode)}
            className="bg-background border border-border rounded-xl px-3 py-2 text-xs font-sans text-foreground outline-none focus:ring-2 focus:ring-primary/30"
            aria-label={tr("خاصية التشغيل التلقائي")} data-testid="select-play-mode">
            <option value="auto">{tr("التشغيل التلقائي")}</option>
            <option value="shuffle">{tr("التشغيل العشوائي")}</option>
            <option value="repeat">{tr("تكرار السورة")}</option>
            <option value="off">{tr("إيقاف التشغيل التلقائي")}</option>
          </select>
          {playMode === "shuffle" ? <Shuffle className="w-4 h-4 text-primary" /> : playMode === "repeat" ? <Repeat1 className="w-4 h-4 text-primary" /> : <RotateCw className={`w-4 h-4 ${playMode === "auto" ? "text-primary" : "text-muted-foreground"}`} />}
        </div>

        {/* listening tools */}
        <div className="space-y-3 pt-4 border-t border-border font-sans text-xs" dir={uiDir}>
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1"><span className="text-muted-foreground">{tr("سرعة التلاوة")}</span>
              <select value={rate} onChange={(e) => { const r = Number(e.target.value); setRate(r); localStorage.setItem(RATE_KEY, String(r)); }}
                className="w-full bg-background border border-border rounded-xl px-2 py-2 text-foreground" data-testid="select-rate">
                {[0.75, 1, 1.25, 1.5].map((r) => <option key={r} value={r}>{r}×</option>)}
              </select></label>
            <label className="space-y-1"><span className="text-muted-foreground">{tr("مؤقت النوم")}{sleep.mode === "time" ? ` (${formatTime(sleepLeft)})` : ""}</span>
              <select value={sleep.mode === "end" ? "end" : sleep.mode === "time" ? "on" : "off"} data-testid="select-sleep"
                onChange={(e) => { const v = e.target.value; setNow(Date.now()); setSleep(v === "off" ? { mode: "off", endsAt: 0 } : v === "end" ? { mode: "end", endsAt: 0 } : { mode: "time", endsAt: Date.now() + Number(v) * 60000 }); }}
                className="w-full bg-background border border-border rounded-xl px-2 py-2 text-foreground">
                <option value="off">{tr("إيقاف")}</option>
                {sleep.mode === "time" && <option value="on">{tr("يعمل")}</option>}
                {[15, 30, 45, 60].map((m) => <option key={m} value={m}>{m} {tr("دقيقة")}</option>)}
                <option value="end">{tr("عند نهاية السورة")}</option>
              </select></label>
          </div>
          <label className="flex items-center justify-between gap-2"><span className="text-muted-foreground">{tr(segment.a !== null ? "عدد مرات تكرار المقطع" : targetAyah ? "عدد مرات تكرار الآية" : "عدد مرات تكرار السورة")}</span>
            <select value={repeatCount} onChange={(e) => { repeatsDoneRef.current = 0; setRepeatCount(Number(e.target.value)); }}
              className="bg-background border border-border rounded-xl px-2 py-2 text-foreground" data-testid="select-repeat-count">
              {[1, 2, 3, 5, 7, 10].map((n) => <option key={n} value={n}>{n}</option>)}
            </select></label>
          {!targetAyah && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-muted-foreground">{tr("تكرار مقطع")}:</span>
              <button onClick={() => { repeatsDoneRef.current = 0; setSegment({ a: elapsedNow(), b: null }); }} className="rounded-full border border-border px-3 py-1.5 text-foreground" data-testid="button-segment-start">{tr("البداية")}{segment.a !== null ? ` ${formatTime(segment.a)}` : ""}</button>
              <button disabled={segment.a === null} onClick={() => { const b = elapsedNow(); if (segment.a !== null && b > segment.a + 1) { repeatsDoneRef.current = 0; setSegment({ a: segment.a, b }); seekTo(segment.a, true); } }} className="rounded-full border border-border px-3 py-1.5 text-foreground disabled:opacity-40" data-testid="button-segment-end">{tr("النهاية")}{segment.b !== null ? ` ${formatTime(segment.b)}` : ""}</button>
              {segment.a !== null && <button onClick={() => setSegment({ a: null, b: null })} className="rounded-full px-3 py-1.5 text-muted-foreground">{tr("إلغاء")}</button>}
            </div>
          )}
          {surah && (
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">{tr("تكرار آية رقم")}</span>
              <input type="number" min={1} max={surah.numberOfAyahs} value={ayahInput} onChange={(e) => setAyahInput(e.target.value)}
                className="w-16 bg-background border border-border rounded-xl px-2 py-1.5 text-foreground" data-testid="input-repeat-ayah" />
              <button onClick={() => { const n = Number(ayahInput); if (n >= 1 && n <= surah.numberOfAyahs) setLocation(`/quran-audio/${number}?ayah=${n}`); }}
                className="rounded-full bg-primary/10 px-3 py-1.5 text-primary">{tr("اذهب")}</button>
              <span className="text-[10px] text-muted-foreground">{tr("(يتطلب الإنترنت)")}</span>
            </div>
          )}
        </div>
      </div>
      <audio ref={audioRef}
        onEnded={handleEnded}
        onWaiting={() => setBuffering(true)}
        onPlaying={() => setBuffering(false)}
        onLoadedMetadata={(e) => { e.currentTarget.playbackRate = rate; }}
        onPause={(e) => { if (!e.currentTarget.ended && !targetAyah && loadedNumberRef.current === number) { const t = elapsedNow(); if (t > 0) saveListening({ surah: number, time: t, savedAt: Date.now() }); } }}
        onError={() => { if (!audioRef.current?.getAttribute("src")) return; setAudioError(true); setBuffering(false); setPlaying(false); }}
        preload="metadata" />
      <p className="font-sans text-xs text-center text-muted-foreground">
        {tr("تلاوة الشيخ محمد صديق المنشاوي — رحمه الله")}</p>
    </div>
  );
}
