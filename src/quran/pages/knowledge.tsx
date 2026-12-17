import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Lock, CheckCircle2, Play, Coins, Clapperboard, ArrowLeft, ArrowRight, Trophy, BookOpen, Landmark, Sparkles, GraduationCap, Flag, Sprout, Compass, Swords, Medal, Crown, Star, Flame } from "lucide-react";
import { Button } from "@/quran/components/ui/button";
import { useLanguage } from "@/quran/components/language-provider";
import { useKnowledge } from "@/quran/components/knowledge-provider";
import { quizCategories, getCategory } from "@/quran/data/knowledge-categories";
import { LEVEL_UNLOCK_COST, REWARDED_AD_POINTS, STAGES_PER_LEVEL, type AppText, type QuizCategoryId } from "@/quran/lib/knowledge-types";
import { checkPointUnlock, completedLevels, isStageUnlocked } from "@/quran/lib/knowledge-progress";
import { adsAvailable, showRewarded } from "@/quran/lib/ads";
const levelIcons = [Sprout, Compass, Swords, Medal, Crown];
const categoryIcons = { fiqh: GraduationCap, quran: BookOpen, history: Landmark, mixed: Sparkles };

export default function KnowledgePage() {
  const { language, dir } = useLanguage();
  const L = (t: AppText) => (language === "ar" ? t.ar : t.en);
  const tr = (ar: string, en: string) => language === "ar" ? ar : en;
  const { progress, buyNextLevel, earnPoints } = useKnowledge();
  const [active, setActive] = useState<QuizCategoryId>("fiqh");
  const [notice, setNotice] = useState("");
  const [watching, setWatching] = useState(false);
  const category = getCategory(active);
  const difficultyCounts = { medium: 0, hard: 0, "very-hard": 0 };
  for (const question of category.levels.flatMap(level => level.stages.flat())) {
    if (question.difficulty) difficultyCounts[question.difficulty] += 1;
  }
  const done = new Set(completedLevels(progress, active));
  const unlock = checkPointUnlock(progress, active);
  const Back = dir === "rtl" ? ArrowRight : ArrowLeft;
  async function watchAd() {
    if (!adsAvailable()) { setNotice(tr("الإعلانات متاحة داخل تطبيق الهاتف فقط.", "Video ads are available in the phone app only.")); return; }
    setWatching(true);
    try {
      const ok = await showRewarded();
      if (ok) { earnPoints(REWARDED_AD_POINTS); setNotice(tr(`أُضيفت ${REWARDED_AD_POINTS} نقطة إلى رصيدك 🎉`, `${REWARDED_AD_POINTS} points added 🎉`)); }
      else setNotice(tr("لم يكتمل الإعلان أو لا يتوفر إعلان الآن، ولم تخسر شيئًا.", "The ad didn't finish or none is available; you lost nothing."));
    } finally { setWatching(false); }
  }
  function buy() {
    if (unlock.ok) { buyNextLevel(active); setNotice(tr(`فُتح المستوى ${unlock.level}!`, `Level ${unlock.level} unlocked!`)); return; }
    setNotice({ points: tr(`تحتاج ${LEVEL_UNLOCK_COST} نقطة لفتح المستوى التالي.`, `You need ${LEVEL_UNLOCK_COST} points to unlock the next level.`),
      limit: tr("لا يمكن فتح أكثر من مستويين قبل إنهاء أحدهما.", "You can't have more than two open levels; finish one first."),
      none: tr("كل المستويات مفتوحة.", "All levels are open."), sequence: tr("افتح المستويات بالترتيب.", "Unlock levels in order.") }[unlock.reason]);
  }
  return (
    <main dir={dir} className="quiz-screen mx-auto min-h-screen max-w-xl px-1 pb-[calc(3rem+var(--ad-banner-height,0px))] pt-3">
      <div className="mb-5 flex items-center justify-between">
        <Button asChild variant="ghost" className="text-primary"><Link to="/"><Back />{tr("الرئيسية", "Home")}</Link></Button>
        <span className="flex items-center gap-2 text-sm font-bold text-accent"><Trophy className="size-4" />{done.size}/5</span>
      </div>
      <header className="mb-6 text-center">
        <span className="quiz-trophy mx-auto mb-3 grid size-14 place-items-center rounded-full"><Trophy className="size-7" /></span>
        <h1 className="font-serif text-3xl font-bold text-primary">{tr("ألغاز دينية وإسلامية", "Islamic Quizzes & Riddles")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{tr("رحلتك إلى لقب بطل المعرفة", "Your journey to knowledge champion")}</p><p className="mt-2 inline-flex items-center gap-1 rounded-full bg-accent/10 px-3 py-1 text-xs font-bold text-accent"><Flame className="size-4" />{tr("كل مرحلة تقرّبك من التاج 👑", "Every stage brings you closer to the crown 👑")}</p>
      </header>
      <section className="mb-6 flex flex-wrap items-center justify-between gap-3 border-y border-border py-4">
        <div className="flex items-center gap-3"><Coins className="size-7 text-accent" /><div><p className="text-xs text-muted-foreground">{tr("رصيد النقاط", "Your points")}</p><p className="text-2xl font-bold text-primary" data-testid="knowledge-points">{progress.points}</p></div></div>
        <Button onClick={watchAd} disabled={watching} className="whitespace-normal text-center"><Clapperboard />{watching ? tr("جارٍ التحميل…", "Loading…") : tr(`شاهد إعلانًا +${REWARDED_AD_POINTS}`, `Watch ad +${REWARDED_AD_POINTS}`)}</Button>
      </section>
      <div className="mb-4 grid grid-cols-4 gap-2" role="tablist" aria-label={tr("الأقسام", "Categories")}>
        {quizCategories.map(c => { const Icon = categoryIcons[c.id]; return (
          <Button key={c.id} role="tab" aria-selected={c.id === active} variant="ghost" onClick={() => { setActive(c.id); setNotice(""); }}
            className={`quiz-category h-auto min-w-0 flex-col whitespace-normal px-1 py-3 text-xs ${c.id === active ? "quiz-category-active" : ""}`}><span className="quiz-category-icon grid size-9 place-items-center rounded-full"><Icon className="size-5" /></span><span>{L(c.title)}</span></Button>
        ); })}
      </div>
      <p className="mb-4 text-center text-sm text-muted-foreground">{L(category.description)}</p>
      <div className="mb-6 flex flex-wrap justify-center gap-x-4 gap-y-2 text-xs font-semibold">
        <span className="quiz-medium-text">● {tr(`${difficultyCounts.medium} متوسط`, `${difficultyCounts.medium} medium`)}</span><span className="quiz-hard-text">● {tr(`${difficultyCounts.hard} صعب`, `${difficultyCounts.hard} hard`)}</span><span className="quiz-expert-text">● {tr(`${difficultyCounts["very-hard"]} صعب جدًا`, `${difficultyCounts["very-hard"]} very hard`)}</span>
      </div>
      {notice && <p className="mb-4 rounded-lg bg-accent/10 p-3 text-center text-sm text-primary" role="status">{notice}</p>}
      <div className="space-y-4">
        {category.levels.map(level => {
          const open = progress.unlocked[active].includes(level.number);
          const finished = done.has(level.number);
          const stagesDone = progress.completedStages[`${active}:${level.number}`] ?? [];
          return (
            <article key={level.number} className={`quiz-level rounded-lg border p-4 ${open ? "border-border bg-card" : "border-dashed border-border bg-muted/25"}`} data-level={level.number}>
              <div className="mb-4 flex items-center gap-3">
                <span className={`quiz-level-number grid size-11 shrink-0 place-items-center rounded-full text-lg font-bold ${!open ? "opacity-50" : ""}`}>{(() => { const LevelIcon = levelIcons[level.number - 1] ?? Star; return finished ? <CheckCircle2 className="size-6" /> : <LevelIcon className="size-6" />; })()}</span>
                <div className="min-w-0 flex-1"><h2 className="font-bold text-primary">{tr(`المستوى ${level.number}`, `Level ${level.number}`)} · {L(level.difficulty)}</h2><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-accent transition-all" style={{ width: `${stagesDone.length / STAGES_PER_LEVEL * 100}%` }} /></div><p className="mt-1 text-xs text-muted-foreground">{tr(`${stagesDone.length} من ${STAGES_PER_LEVEL} مراحل مكتملة`, `${stagesDone.length} of ${STAGES_PER_LEVEL} stages complete`)}</p></div>
                {!open ? <Lock className="size-5 text-muted-foreground" /> : finished ? <Trophy className="size-5 text-accent" /> : <Flag className="size-5 text-accent" />}
              </div>
              {open ? <div className="grid grid-cols-5 gap-2">
                {Array.from({ length: STAGES_PER_LEVEL }, (_, i) => i + 1).map(stage => {
                  const can = isStageUnlocked(progress, active, level.number, stage);
                  const ok = stagesDone.includes(stage);
                  return can ? <Button asChild key={stage} variant="ghost" className={`quiz-stage h-auto aspect-square flex-col gap-1 px-0 ${ok ? "quiz-stage-done" : "quiz-stage-ready"}`}><Link to="/knowledge/play" search={{ c: active, l: level.number, s: stage }} aria-label={tr(`المرحلة ${stage}`, `Stage ${stage}`)}>{ok ? <Star className="fill-current" /> : <Play className="fill-current" />}{stage}</Link></Button>
                    : <span key={stage} className="flex aspect-square flex-col items-center justify-center gap-1 rounded-lg bg-muted/60 text-sm text-muted-foreground"><Lock className="size-4" />{stage}</span>;
                })}
              </div> : <Button onClick={buy} variant="ghost" className="h-auto w-full whitespace-normal border border-border bg-background py-3 text-center text-xs leading-6 text-primary"><Coins />{tr(`أنهِ السابق أو افتحه بـ ${LEVEL_UNLOCK_COST} نقطة`, `Finish the previous level or unlock for ${LEVEL_UNLOCK_COST} points`)}</Button>}
            </article>
          );
        })}
      </div>
    </main>
  );
}
