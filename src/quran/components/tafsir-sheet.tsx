import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useLanguage } from "@/quran/components/language-provider";
import { loadTafsirAyah, TAFSIR_EDITION, type TafsirEdition } from "@/quran/lib/tafsir-online";

/** Small window showing the tafsir of one ayah, loaded from the internet. */
export function TafsirSheet({ surah, ayah, edition, onClose }: { surah: number; ayah: number; edition: TafsirEdition; onClose: () => void }) {
  const { t: tr } = useLanguage();
  const [text, setText] = useState("");
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const arabic = edition === TAFSIR_EDITION.ar;

  useEffect(() => {
    let active = true;
    setState("loading");
    loadTafsirAyah(edition, surah, ayah)
      .then((value) => { if (active) { setText(value); setState("ready"); } })
      .catch(() => { if (active) setState("error"); });
    return () => { active = false; };
  }, [edition, surah, ayah]);

  return (
    <div className="fixed inset-x-0 top-0 bottom-[var(--ad-banner-height,0px)] z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose} data-testid="tafsir-sheet">
      <div role="dialog" aria-modal="true" aria-label={tr("عرض التفسير")} dir={arabic ? "rtl" : "ltr"}
        className="w-full max-w-md max-h-[70%] flex flex-col bg-card rounded-3xl border border-border shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <p className="font-serif text-primary text-lg font-bold">{arabic ? "التفسير الميسّر" : "Al-Mukhtasar tafsir"} · {surah}:{ayah}</p>
          <button onClick={onClose} aria-label={tr("إغلاق")} className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-4 py-4">
          {state === "loading" && <p className="text-center font-sans text-sm text-muted-foreground">{tr("جارٍ التحميل…")}</p>}
          {state === "error" && <p className="text-center font-sans text-sm text-destructive">{tr("تعذّر تحميل التفسير. تأكد من اتصالك بالإنترنت.")}</p>}
          {state === "ready" && <p className={arabic ? "font-serif text-lg leading-9 text-foreground" : "font-sans text-base leading-7 text-foreground"} style={{ whiteSpace: "pre-line" }}>{text}</p>}
        </div>
      </div>
    </div>
  );
}
