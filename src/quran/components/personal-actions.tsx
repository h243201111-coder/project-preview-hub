import { useEffect, useState } from "react";
import { NotebookPen, Share2, Loader2 } from "lucide-react";
import { useLanguage } from "@/quran/components/language-provider";
import { getNotes, setNote } from "@/quran/lib/personal-store";
import { shareAsImage } from "@/quran/lib/share-image";

/** Personal note for an ayah ("ayah:2:255") or hadith ("hadith:bukhari:1"), kept on the device. */
export function NoteButton({ noteKey, title, className = "" }: { noteKey: string; title: string; className?: string }) {
  const { t: tr } = useLanguage();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [has, setHas] = useState(false);
  useEffect(() => { setHas(Boolean(getNotes()[noteKey])); }, [noteKey, open]);
  return (
    <>
      <button type="button" onClick={(e) => { e.stopPropagation(); setText(getNotes()[noteKey] ?? ""); setOpen(true); }}
        aria-label={tr("ملاحظة شخصية")} data-testid={`button-note-${noteKey}`}
        className={`inline-flex items-center justify-center gap-1.5 h-8 px-2.5 rounded-full font-sans text-xs transition-colors ${has ? "text-primary bg-primary/10" : "text-muted-foreground hover:text-primary hover:bg-primary/10"} ${className}`}>
        <NotebookPen className="w-4 h-4" /><span className="hidden sm:inline">{tr("ملاحظة")}</span>
      </button>
      {open && (
        <div className="fixed inset-x-0 top-0 bottom-[var(--ad-banner-height,0px)] z-[60] bg-black/30 flex items-end justify-center" onClick={() => setOpen(false)}>
          <div className="w-full max-w-md bg-card rounded-t-3xl p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] space-y-3" onClick={(e) => e.stopPropagation()}>
            <p className="text-center font-serif text-primary text-lg">{tr("ملاحظتي")} — {title}</p>
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} autoFocus
              className="w-full rounded-xl border border-border bg-background p-3 font-sans text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/30"
              placeholder={tr("اكتب ملاحظتك هنا…")} data-testid="input-note" />
            <div className="flex gap-2">
              <button onClick={() => { setNote(noteKey, text); setOpen(false); }} className="flex-1 rounded-xl bg-primary py-2.5 font-sans text-sm text-primary-foreground" data-testid="button-save-note">{tr("حفظ")}</button>
              {has && <button onClick={() => { setNote(noteKey, ""); setOpen(false); }} className="rounded-xl border border-border px-4 py-2.5 font-sans text-sm text-muted-foreground">{tr("حذف")}</button>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function ShareImageButton({ text, source, className = "" }: { text: string; source: string; className?: string }) {
  const { t: tr } = useLanguage();
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" disabled={busy} aria-label={tr("مشاركة كصورة")}
      onClick={(e) => { e.stopPropagation(); setBusy(true); void shareAsImage(text, source).catch(() => {}).finally(() => setBusy(false)); }}
      className={`inline-flex items-center justify-center gap-1.5 h-8 px-2.5 rounded-full font-sans text-xs text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors ${className}`}>
      {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Share2 className="w-4 h-4" />}<span className="hidden sm:inline">{tr("مشاركة")}</span>
    </button>
  );
}
