import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  KNOWLEDGE_STORAGE_KEY,
  addKnowledgePoints,
  claimDailyReward,
  completeStage,
  defaultKnowledgeProgress,
  markDailyShown,
  initializeDailyClock,
  sanitizeKnowledgeProgress,
  unlockWithPoints,
  type KnowledgeProgress,
} from "@/quran/lib/knowledge-progress";
import type { QuizCategoryId } from "@/quran/lib/knowledge-types";

type KnowledgeContextValue = {
  progress: KnowledgeProgress;
  ready: boolean;
  finishStage: (category: QuizCategoryId, level: number, stage: number) => void;
  buyNextLevel: (category: QuizCategoryId) => void;
  earnPoints: (amount: number) => void;
  recordDailyShown: (now: number) => void;
  rewardDaily: (correct: boolean) => void;
};

const KnowledgeContext = createContext<KnowledgeContextValue | null>(null);

export function KnowledgeProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState<KnowledgeProgress>(defaultKnowledgeProgress);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(KNOWLEDGE_STORAGE_KEY);
      setProgress(initializeDailyClock(saved ? sanitizeKnowledgeProgress(JSON.parse(saved)) : defaultKnowledgeProgress(), Date.now()));
    } catch { setProgress(initializeDailyClock(defaultKnowledgeProgress(), Date.now())); }
    finally { setReady(true); }
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(KNOWLEDGE_STORAGE_KEY, JSON.stringify(progress)); } catch { /* Keep playing in memory. */ }
  }, [progress, ready]);

  const finishStage = useCallback((category: QuizCategoryId, level: number, stage: number) => {
    setProgress(current => completeStage(current, category, level, stage));
  }, []);
  const buyNextLevel = useCallback((category: QuizCategoryId) => {
    setProgress(current => unlockWithPoints(current, category));
  }, []);
  const earnPoints = useCallback((amount: number) => {
    setProgress(current => addKnowledgePoints(current, amount));
  }, []);
  const recordDailyShown = useCallback((now: number) => {
    setProgress(current => markDailyShown(current, now));
  }, []);
  const rewardDaily = useCallback((correct: boolean) => {
    setProgress(current => claimDailyReward(current, correct));
  }, []);

  const value = useMemo(() => ({ progress, ready, finishStage, buyNextLevel, earnPoints, recordDailyShown, rewardDaily }), [
    progress, ready, finishStage, buyNextLevel, earnPoints, recordDailyShown, rewardDaily,
  ]);
  return <KnowledgeContext.Provider value={value}>{children}</KnowledgeContext.Provider>;
}

export function useKnowledge() {
  const context = useContext(KnowledgeContext);
  if (!context) throw new Error("KnowledgeProvider is required");
  return context;
}
