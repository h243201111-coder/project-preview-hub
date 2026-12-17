import { useEffect, useMemo, useState } from "react";
import { Mic, Square, Eye, EyeOff, RotateCcw } from "lucide-react";
import { useLanguage } from "@/quran/components/language-provider";
import { useSpeechRecognition } from "@/quran/hooks/useSpeechRecognition";
import { MAKHARIJ, alignRecitation, letterHints, splitWords, type ExpectedWord } from "@/quran/lib/recitation-check";

const COLORS = { pending: "text-foreground", correct: "text-emerald-600", skipped: "text-orange-500", wrong: "text-red-600" } as const;

export function RecitationTrainer({ ayahs }: { ayahs: { numberInSurah: number; text: string }[] }) {
  const { t: tr } = useLanguage();
  const { transcript, listening, error, start, stop } = useSpeechRecognition();
  const [hidden, setHidden] = useState(false);
  const [finished, setFinished] = useState(false);
  const words: ExpectedWord[] = useMemo(() => splitWords(ayahs), [ayahs]);
  const { status, said, position } = useMemo(() => alignRecitation(words, transcript), [words, transcript]);
  useEffect(() => { if (listening && position >= words.length && words.length) { stop(); setFinished(true); } }, [listening, position, words.length, stop]);

  const counts = { correct: 0, skipped: 0, wrong: 0, pending: 0 };
  status.forEach((s) => counts[s]++);
  const hints = useMemo(() => {
    const map = new Map<string, (typeof MAKHARIJ)[number] & { words: string[] }>();
    status.forEach((s, i) => {
      if (s !== "wrong") return;
      letterHints(words[i]!.norm, said[i] ?? "").forEach((m) => {
        const e = map.get(m.name) ?? { ...m, words: [] }; e.words.push(words[i]!.text); map.set(m.name, e);
      });
    });
    return [...map.values()];
  }, [status, said, words]);

  const byAyah = ayahs.map((a) => ({ a, items: words.map((w, i) => ({ w, i })).filter((x) => x.w.ayah === a.numberInSurah) }));
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2 font-sans text-sm">
        {!listening ? (
          <button onClick={() => { setFinished(false); void start(); }} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary py-3 font-semibold text-primary-foreground" data-testid="button-start-reading">
            <Mic className="h-5 w-5" />{transcript ? tr("إعادة القراءة") : tr("ابدأ القراءة")}</button>
        ) : (
          <button onClick={() => { stop(); setFinished(true); }} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 py-3 font-semibold text-white">
            <Square className="h-5 w-5" />{tr("إنهاء القراءة")}</button>
        )}
        <button onClick={() => setHidden((h) => !h)} className="flex items-center gap-1 rounded-xl border border-border px-3">
          {hidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}{hidden ? tr("إظهار") : tr("إخفاء الآيات")}</button>
      </div>
      {error && <p className="rounded-xl bg-red-50 p-3 font-sans text-sm text-red-700">{tr(error)}</p>}
      {listening && <p className="flex items-center gap-2 font-sans text-xs text-muted-foreground"><span className="h-2 w-2 animate-pulse rounded-full bg-red-600" />{tr("أستمع إليك… اقرأ بصوت واضح")}</p>}
      <div className="flex flex-wrap gap-3 font-sans text-[11px]">
        <span className="text-emerald-600">● {tr("صحيح")}</span><span className="text-orange-500">● {tr("منسي / متخطّى")}</span><span className="text-red-600">● {tr("خطأ في النطق")}</span>
      </div>
      <div className="space-y-2 rounded-xl border border-border bg-background p-3 text-right quran-text text-2xl leading-[2.4]" dir="rtl">
        {byAyah.map(({ a, items }) => (
          <p key={a.numberInSurah}>
            {items.map(({ w, i }) => {
              const s = status[i]!;
              const show = !hidden || s !== "pending";
              return <span key={i} className={`${COLORS[s]} ${show ? "" : "rounded bg-muted text-transparent select-none"} transition-colors`}>{w.text} </span>;
            })}
            <span className="text-sm text-primary">﴿{a.numberInSurah}﴾</span>
          </p>
        ))}
      </div>

      {finished && transcript && (
        <div className="space-y-2 rounded-xl border border-border bg-card p-3 font-sans text-sm">
          <h3 className="font-serif text-lg text-primary">{tr("نتيجة القراءة")}</h3>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-emerald-50 p-2 text-emerald-700"><b className="text-lg">{counts.correct}</b><br />{tr("صحيحة")}</div>
            <div className="rounded-lg bg-orange-50 p-2 text-orange-700"><b className="text-lg">{counts.skipped + counts.pending}</b><br />{tr("منسية")}</div>
            <div className="rounded-lg bg-red-50 p-2 text-red-700"><b className="text-lg">{counts.wrong}</b><br />{tr("أخطاء")}</div>
          </div>
          {hints.length > 0 ? (
            <div className="space-y-2">
              <p className="font-semibold">{tr("مخارج تحتاج تركيزاً")}:</p>
              {hints.map((h) => (
                <div key={h.name} className="rounded-lg border border-border p-2">
                  <p className="font-semibold text-primary">{tr(h.name)} <span className="quran-text">({h.letters.split("").join(" ")})</span></p>
                  <p className="text-xs text-muted-foreground">{tr(h.tip)}</p>
                  <p className="quran-text text-base text-red-600">{h.words.join(" · ")}</p>
                </div>
              ))}
            </div>
          ) : counts.wrong === 0 && <p className="text-emerald-700">{tr("أحسنت! لم تظهر أخطاء في النطق.")}</p>}
          <button onClick={() => { setFinished(false); void start(); }} className="flex items-center gap-1 text-xs underline"><RotateCcw className="h-3 w-3" />{tr("حاول مرة أخرى")}</button>
        </div>
      )}

      <details className="rounded-xl border border-border bg-card p-3 font-sans text-sm">
        <summary className="cursor-pointer font-serif text-lg text-primary">{tr("شرح مخارج الحروف")}</summary>
        <div className="mt-2 space-y-2">
          {MAKHARIJ.map((m) => (
            <div key={m.name} className="rounded-lg border border-border p-2">
              <p className="font-semibold">{tr(m.name)} <span className="quran-text text-primary">({m.letters.split("").join(" ")})</span></p>
              <p className="text-xs text-muted-foreground">{tr(m.tip)}</p>
            </div>
          ))}
          <p className="text-[11px] text-muted-foreground">{tr("التصحيح الآلي تقريبي ويعتمد على خدمة التعرف على الكلام؛ لا يغني عن شيخ متقن.")}</p>
        </div>
      </details>
    </div>
  );
}
