import { useEffect, useRef, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { X, CheckCircle2, XCircle } from "lucide-react";
import { useLanguage } from "@/quran/components/language-provider";
import { useKnowledge } from "@/quran/components/knowledge-provider";
import { dailyPool } from "@/quran/data/knowledge-categories";
import { shouldShowDaily } from "@/quran/lib/knowledge-progress";
import { DAILY_QUESTION_POINTS, type AppText } from "@/quran/lib/knowledge-types";

type Phase = "idle" | "spinning" | "question" | "result";

/** Closable window shown at most once every 24 hours; alternates between the slot machine and the crystal orb. */
export function DailyQuestion() {
  const { language, dir } = useLanguage();
  const L = (t: AppText) => (language === "ar" ? t.ar : t.en);
  const tr = (ar: string, en: string) => (language === "ar" ? ar : en);
  const { progress, ready, recordDailyShown, rewardDaily } = useKnowledge();
  const path = useRouterState({ select: s => s.location.pathname });
  const [open, setOpen] = useState(false);
  const [show, setShow] = useState(0);
  const [phase, setPhase] = useState<Phase>("idle");
  const [chosen, setChosen] = useState<number | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const checked = useRef(false);

  useEffect(() => {
    if (!ready || checked.current || path.startsWith("/knowledge/play")) return;
    const now = Date.now();
    if (!shouldShowDaily(progress.dailyLastShownAt, now)) { checked.current = true; return; }
    // Wait for the startup screen to finish before opening.
    const timer = setTimeout(() => {
      checked.current = true;
      setShow(progress.dailyShows + 1);
      recordDailyShown(Date.now());
      setOpen(true);
    }, 3500);
    return () => clearTimeout(timer);
  }, [ready, path, progress.dailyLastShownAt, progress.dailyShows, recordDailyShown]);

  if (!open) return null;
  const machine = show % 2 === 1;
  const name = machine ? "question-machine" : "question-orb";
  const q = dailyPool[(show * 7) % dailyPool.length];
  if (!q) return null;
  const base = import.meta.env.BASE_URL;

  function start() {
    if (phase !== "idle") return;
    setPhase("spinning");
    const v = video.current;
    if (!v) { setPhase("question"); return; }
    v.currentTime = 0;
    v.play().catch(() => setPhase("question"));
  }
  function answer(i: number) {
    if (chosen !== null) return;
    setChosen(i);
    setPhase("result");
    if (i === q.correct) rewardDaily(true);
    setTimeout(() => setOpen(false), i === q.correct ? 2600 : 4200);
  }

  const panel = (
    <div className={`rounded-xl p-3 text-center text-sm font-semibold leading-6 shadow-lg ${machine ? "bg-[oklch(0.42_0.1_155)] text-[oklch(0.98_0.01_95)]" : "bg-[oklch(0.15_0.01_260)] text-[oklch(0.95_0.03_90)] ring-1 ring-[oklch(0.8_0.12_85/0.6)]"}`}>
      {phase === "idle" && tr(machine ? "اضغط على الماكينة لتدور وتخرج لك سؤالًا" : "اضغط على البلورة ليكشف ضوؤها السؤال", machine ? "Tap the machine to spin for a question" : "Tap the orb to reveal a question")}
      {phase === "spinning" && <span className="animate-pulse">{tr("…", "…")}</span>}
      {(phase === "question" || phase === "result") && L(q.prompt)}
    </div>
  );

  return (
    <div className="fixed inset-x-0 top-0 z-[60] flex items-center justify-center bg-foreground/60 p-4 backdrop-blur-sm" style={{ bottom: "var(--ad-banner-height, 0px)" }} dir={dir} role="dialog" aria-modal="true" aria-label={tr("سؤال اليوم", "Question of the day")}>
      <div className="relative w-full max-w-sm overflow-hidden rounded-3xl border border-border bg-card shadow-2xl">
        <button onClick={() => setOpen(false)} className="absolute end-3 top-3 z-10 grid size-9 place-items-center rounded-full bg-background/90 text-primary shadow" aria-label={tr("إغلاق", "Close")}><X className="size-5" /></button>
        <div className="px-5 pb-1 pt-5 text-center">
          <h2 className="font-serif text-xl font-bold text-primary">{tr("سؤال اليوم", "Question of the day")}</h2>
          <p className="text-xs text-muted-foreground">{tr(`أجب صحيحًا واربح ${DAILY_QUESTION_POINTS} نقاط`, `Answer correctly to win ${DAILY_QUESTION_POINTS} points`)}</p>
        </div>
        <div className="space-y-3 p-4">
          {!machine && panel}
          <button onClick={start} className="relative block w-full overflow-hidden rounded-2xl" aria-label={tr("ابدأ", "Start")}>
            <video ref={video} src={`${base}knowledge/${name}.mp4`} poster={`${base}knowledge/${name}-poster.png`} playsInline muted preload="auto"
              className={`w-full ${phase === "idle" ? "animate-pulse" : ""}`} onEnded={() => setPhase(p => (p === "spinning" ? "question" : p))} />
            {!machine && phase !== "idle" && <span className="pointer-events-none absolute left-1/2 top-0 h-1/2 w-16 -translate-x-1/2 bg-linear-to-t from-[oklch(0.9_0.12_85/0.7)] to-transparent blur-md" />}
          </button>
          {machine && panel}
          {(phase === "question" || phase === "result") && (
            <div className="space-y-2">
              {q.options.map((opt, i) => {
                const style = chosen === null ? "border-border bg-background" : i === q.correct ? "border-accent bg-accent/15" : i === chosen ? "border-destructive bg-destructive/10" : "border-border opacity-50";
                return <button key={i} onClick={() => answer(i)} className={`flex w-full items-center justify-between gap-2 rounded-xl border p-3 text-start text-sm font-semibold text-primary ${style}`}><span className="min-w-0">{L(opt)}</span>{chosen !== null && i === q.correct && <CheckCircle2 className="size-4 shrink-0 text-accent" />}{chosen === i && i !== q.correct && <XCircle className="size-4 shrink-0 text-destructive" />}</button>;
              })}
            </div>
          )}
          {phase === "result" && (
            <p className="text-center text-sm font-semibold text-primary" role="status">
              {chosen === q.correct ? tr(`إجابة صحيحة! +${DAILY_QUESTION_POINTS} نقاط 🎉`, `Correct! +${DAILY_QUESTION_POINTS} points 🎉`) : tr("إجابة خاطئة — الصحيحة موضّحة باللون الأخضر", "Wrong answer — the correct one is highlighted")}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
