import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { CheckCircle2, XCircle, Lock, ArrowLeft, ArrowRight, RotateCcw, Star, Flame, Zap, Lightbulb, PartyPopper, Trophy } from "lucide-react";
import { Button } from "@/quran/components/ui/button";
import { useLanguage } from "@/quran/components/language-provider";
import { useKnowledge } from "@/quran/components/knowledge-provider";
import { getCategory } from "@/quran/data/knowledge-categories";
import { isStageUnlocked } from "@/quran/lib/knowledge-progress";
import { STAGE_COMPLETE_POINTS, type AppText, type QuizCategoryId } from "@/quran/lib/knowledge-types";
export const PASS_SCORE = 7;
export default function QuizPlay({ category, level, stage }: { category: QuizCategoryId; level: number; stage: number }) {
  const { language, dir } = useLanguage();
  const L = (t: AppText) => (language === "ar" ? t.ar : t.en);
  const tr = (ar: string, en: string) => language === "ar" ? ar : en;
  const { progress, ready, finishStage } = useKnowledge();
  const cat = getCategory(category);
  const questions = cat.levels[level - 1]?.stages[stage - 1] ?? [];
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [streak, setStreak] = useState(0);
  const Back = dir === "rtl" ? ArrowRight : ArrowLeft;
  const back = <Button asChild variant="ghost" className="text-primary"><Link to="/knowledge"><Back />{tr("المستويات", "Levels")}</Link></Button>;
  if (ready && !isStageUnlocked(progress, category, level, stage) && !finished) {
    return <main dir={dir} className="flex min-h-[70vh] flex-col items-center justify-center gap-4 px-6 text-center"><Lock className="size-10 text-muted-foreground" /><p className="text-primary">{tr("هذه المرحلة مغلقة بعد.", "This stage is still locked.")}</p>{back}</main>;
  }
  const q = questions[index];
  if (finished || !q) {
    const passed = score >= PASS_SCORE;
    return <main dir={dir} className="quiz-screen mx-auto flex min-h-[80vh] max-w-xl flex-col items-center justify-center gap-5 px-4 text-center">
      <span className={`grid size-24 place-items-center rounded-full ${passed ? "quiz-stage-done" : "bg-destructive/10 text-destructive"}`}>{passed ? <PartyPopper className="size-12" /> : <Zap className="size-12" />}</span>
      <div className="flex gap-2 text-accent">{[1, 2, 3].map(n => <Star key={n} className={`size-7 ${score >= n * 3 ? "fill-current" : "opacity-30"}`} />)}</div>
      <h1 className="font-serif text-3xl font-bold text-primary">{passed ? tr("أحسنت! اجتزت المرحلة", "Well done! Stage passed") : tr("اقتربت! حاول مرة أخرى", "So close! Try again")}</h1>
      <p className="text-2xl font-bold text-primary">{score}/{questions.length}</p>
      {passed && <p className="quiz-stage-reward inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold"><Trophy className="size-4" />{tr(`+${STAGE_COMPLETE_POINTS} نقطة`, `+${STAGE_COMPLETE_POINTS} points`)}</p>}
      {!passed && <p className="text-sm text-muted-foreground">{tr(`تحتاج ${PASS_SCORE} إجابات صحيحة للاجتياز`, `You need ${PASS_SCORE} correct answers to pass`)}</p>}
      <div className="flex flex-wrap justify-center gap-3">{!passed && <Button onClick={() => { setIndex(0); setScore(0); setStreak(0); setChosen(null); setFinished(false); }}><RotateCcw />{tr("إعادة المرحلة", "Retry stage")}</Button>}{back}</div>
    </main>;
  }
  function answer(i: number) { if (chosen !== null || !q) return; setChosen(i); if (i === q.correct) { setScore(s => s + 1); setStreak(s => s + 1); } else setStreak(0); }
  function next() {
    if (chosen === null) return;
    if (index + 1 >= questions.length) { if (score >= PASS_SCORE) finishStage(category, level, stage); setFinished(true); return; }
    setIndex(index + 1); setChosen(null);
  }
  const difficulty = q.difficulty === "hard" ? tr("صعب", "Hard") : q.difficulty === "very-hard" ? tr("صعب جدًا", "Very hard") : tr("متوسط", "Medium");
  return <main dir={dir} className="quiz-screen mx-auto min-h-screen max-w-xl px-1 pb-[calc(3rem+var(--ad-banner-height,0px))] pt-3">
    <div className="mb-4 flex items-center justify-between gap-2">{back}<span className="flex items-center gap-3 text-sm font-bold">{streak >= 2 && <span className="quiz-streak flex items-center gap-1 rounded-full px-2 py-0.5"><Flame className="size-4" />{streak}</span>}<span className="flex items-center gap-1 text-accent"><Star className="size-4 fill-current" />{score}</span></span></div>
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground"><span>{L(cat.title)} · {tr(`المستوى ${level} · المرحلة ${stage}`, `Level ${level} · Stage ${stage}`)}</span><span>{index + 1}/{questions.length}</span></div>
    <div className="mb-6 grid grid-cols-10 gap-1" aria-label={tr("تقدم الأسئلة", "Question progress")}>{questions.map((item, i) => <span key={item.id} className={`h-2 rounded-full ${i < index || i === index && chosen !== null ? "bg-primary" : i === index ? "bg-accent" : "bg-muted"}`} />)}</div>
    <span className={`quiz-difficulty inline-flex rounded-full px-3 py-1 text-xs font-bold quiz-${q.difficulty ?? "easy"}`}>{difficulty}</span>
    <h1 className="mb-6 mt-4 whitespace-pre-line font-serif text-2xl font-bold leading-9 text-primary">{L(q.prompt)}</h1>
    <div className="space-y-3">{q.options.map((opt, i) => {
      const state = chosen === null ? "border-border bg-card" : i === q.correct ? "quiz-answer-correct" : i === chosen ? "border-destructive bg-destructive/10" : "border-border bg-card opacity-60";
      return <Button key={i} disabled={chosen !== null} variant="ghost" onClick={() => answer(i)} className={`quiz-answer h-auto w-full justify-between whitespace-normal rounded-lg border p-4 text-start text-sm font-semibold leading-7 text-primary disabled:opacity-100 ${state}`}>
        <span className="flex min-w-0 items-start gap-3"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-xs">{language === "ar" ? ["أ", "ب", "ج"][i] : ["A", "B", "C"][i]}</span><span className="min-w-0">{L(opt)}</span></span>
        {chosen !== null && i === q.correct && <CheckCircle2 className="shrink-0 text-primary" />}{chosen === i && i !== q.correct && <XCircle className="shrink-0 text-destructive" />}
      </Button>;
    })}</div>
    {chosen !== null && <div className="mt-5 space-y-4" aria-live="polite"><p className="whitespace-pre-line rounded-lg bg-muted/50 p-4 text-sm leading-7 text-primary"><Lightbulb className="mb-1 inline size-4 text-accent" /> <strong>{chosen === q.correct ? tr("إجابة صحيحة! ✓\n", "Correct! ✓\n") : tr("لا بأس، تعلّمت شيئًا جديدًا ✨\n", "A new thing learned ✨\n")}</strong>{L(q.explanation)}</p><Button onClick={next} className="w-full py-3">{index + 1 >= questions.length ? tr("عرض النتيجة", "See result") : tr("السؤال التالي", "Next question")}{dir === "rtl" ? <ArrowLeft /> : <ArrowRight />}</Button></div>}
  </main>;
}
