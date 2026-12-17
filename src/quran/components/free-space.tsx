import { useCallback, useEffect, useRef, useState } from "react";
import { HardDrive, LoaderCircle, RotateCcw, Trash2 } from "lucide-react";
import { useLanguage } from "@/quran/components/language-provider";
import { Button } from "@/quran/components/ui/button";
import { Progress } from "@/quran/components/ui/progress";
import { useSurahList } from "@/quran/hooks/useSurahList";
import { APP_LANGUAGES, LANGUAGE_INFO, isExtraLanguage, type ExtraLanguage } from "@/quran/lib/language";
import { listDownloadedRecitations, removeDownloadedRecitations, type DownloadedRecitation } from "@/quran/lib/offline-audio";
import { removeTranslation, savedTranslationCount, TRANSLATION_EVENT } from "@/quran/lib/quran-translation-online";
import {
  clearRecitationAssetsPath, isNativeRecitationDelivery, isRecitationPackReady, isRecitationPackRemovedByUser,
  RecitationAssets, RECITATION_PACK_EVENT, setRecitationAssetsPath, setRecitationPackRemovedByUser,
} from "@/quran/lib/recitation-assets";

const megabytes = (bytes: number) => (bytes / (1024 * 1024)).toFixed(1);
const EXTRA_LANGUAGES = APP_LANGUAGES.filter(isExtraLanguage);

/** Settings section: delete recitations and translations kept on the phone, and get them back later. */
export function FreeSpace() {
  const { t, language } = useLanguage();
  const { surahs } = useSurahList();
  const [items, setItems] = useState<DownloadedRecitation[] | null>(null);
  const [translations, setTranslations] = useState<{ language: ExtraLanguage; count: number }[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const native = isNativeRecitationDelivery();
  const [pack, setPack] = useState<{ status: "ready" | "removed" | "downloading" | "waiting"; progress: number }>(
    () => ({ status: isRecitationPackReady() ? "ready" : isRecitationPackRemovedByUser() ? "removed" : "waiting", progress: 0 }));
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const refresh = useCallback(async () => {
    try { const list = await listDownloadedRecitations(); if (alive.current) setItems(list); }
    catch { if (alive.current) setItems([]); }
    const saved = await Promise.all(EXTRA_LANGUAGES.map(async code => ({ language: code, count: await savedTranslationCount(code) })));
    if (alive.current) setTranslations(saved.filter(entry => entry.count > 0));
  }, []);
  useEffect(() => {
    void refresh();
    const update = () => { void refresh(); };
    const packUpdate = () => setPack(current => current.status === "downloading" && !isRecitationPackReady() ? current
      : { status: isRecitationPackReady() ? "ready" : isRecitationPackRemovedByUser() ? "removed" : "waiting", progress: 0 });
    window.addEventListener("quran-offline-audio-updated", update);
    window.addEventListener(TRANSLATION_EVENT, update);
    window.addEventListener(RECITATION_PACK_EVENT, packUpdate);
    return () => {
      window.removeEventListener("quran-offline-audio-updated", update);
      window.removeEventListener(TRANSLATION_EVENT, update);
      window.removeEventListener(RECITATION_PACK_EVENT, packUpdate);
    };
  }, [refresh]);

  const surahName = (number: number) => {
    const surah = surahs.find(s => s.number === number);
    return surah ? (language === "ar" ? surah.name : surah.englishName) : String(number);
  };
  const run = async (action: () => Promise<void>, done: string) => {
    if (busy) return;
    setBusy(true); setNotice("");
    try { await action(); if (alive.current) setNotice(t(done)); }
    catch { if (alive.current) setNotice(t("تعذّر الحذف. حاول مرة أخرى.")); }
    finally { if (alive.current) setBusy(false); void refresh(); }
  };
  const removeItems = (list: DownloadedRecitation[]) => {
    if (!window.confirm(t("هل تريد حذف هذه التلاوات من هاتفك؟ يمكنك تنزيلها مرة أخرى في أي وقت."))) return;
    void run(() => removeDownloadedRecitations(list), "تم الحذف.");
  };

  const removePack = () => {
    if (!window.confirm(t("هل تريد حذف هذه التلاوات من هاتفك؟ يمكنك تنزيلها مرة أخرى في أي وقت."))) return;
    void run(async () => {
      // Remember the choice first, so a failed or interrupted removal never triggers an automatic download.
      setRecitationPackRemovedByUser(true);
      try { await RecitationAssets.remove(); }
      catch (error) { setRecitationPackRemovedByUser(false); throw error; }
      clearRecitationAssetsPath();
      if (alive.current) setPack({ status: "removed", progress: 0 });
    }, "تم الحذف.");
  };
  /* Follows the real Google Play progress until the recitations are back on the phone. */
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const followPack = useCallback(async () => {
    try {
      const next = await RecitationAssets.getState();
      if (!alive.current) return;
      if (next.status === "ready" && next.assetsPath) {
        setRecitationPackRemovedByUser(false);
        setRecitationAssetsPath(next.assetsPath);
        setPack({ status: "ready", progress: 100 });
        setNotice(t("تم تنزيل التلاوات."));
        return;
      }
      if (next.status === "confirmation" || next.status === "wifi") { try { await RecitationAssets.confirm(); } catch { /* asked again on the next check */ } }
      if (next.status === "error") { setPack({ status: "removed", progress: 0 }); setNotice(t("تعذّر التنزيل. تحقق من الاتصال وحاول مجددًا.")); return; }
      setPack({ status: "downloading", progress: next.progress });
    } catch {
      if (!alive.current) return;
      setPack({ status: "removed", progress: 0 }); setNotice(t("تعذّر التنزيل. تحقق من الاتصال وحاول مجددًا.")); return;
    }
    timer.current = setTimeout(() => { void followPack(); }, 1500);
  }, [t]);
  const restorePack = async () => {
    if (pack.status === "downloading") return;
    setNotice(""); setPack({ status: "downloading", progress: 0 });
    try { setRecitationPackRemovedByUser(false); await RecitationAssets.start(); }
    catch { setRecitationPackRemovedByUser(true); setPack({ status: "removed", progress: 0 }); setNotice(t("تعذّر التنزيل. تحقق من الاتصال وحاول مجددًا.")); return; }
    void followPack();
  };

  const total = (items ?? []).reduce((sum, item) => sum + item.bytes, 0);
  return (
    <section className="space-y-4 rounded-xl border border-border bg-card p-4" aria-labelledby="free-space-title">
      <div className="flex items-start gap-3">
        <HardDrive className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
        <div className="min-w-0">
          <h2 id="free-space-title" className="font-semibold text-foreground">{t("تحرير المساحة")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("احذف من هاتفك ما لا تحتاجه، ويمكنك تنزيله مرة أخرى في أي وقت.")}</p>
        </div>
      </div>

      {native && (
        <div className="space-y-2 border-t border-border pt-4">
          <h3 className="text-sm font-semibold text-foreground">{t("التلاوات المرتلة المضافة بعد التثبيت")}</h3>
          <p className="text-sm text-muted-foreground">{t("تُحذف السور التي نُزّلت بعد تثبيت التطبيق، وتبقى السور المضمّنة في التطبيق نفسه تعمل كما هي.")}</p>
          {pack.status === "downloading" && <div className="space-y-1"><Progress value={pack.progress} aria-label={t("جارٍ التحميل {0}%", pack.progress)} /><p className="text-xs text-muted-foreground" aria-live="polite">{t("جارٍ التحميل {0}%", pack.progress)}</p></div>}
          {pack.status === "ready" && <Button variant="outline" size="sm" disabled={busy} onClick={removePack}><Trash2 />{t("حذف من الهاتف")}</Button>}
          {pack.status === "removed" && <Button size="sm" onClick={() => { void restorePack(); }}><RotateCcw />{t("تنزيل مرة أخرى")}</Button>}
          {pack.status === "waiting" && <p className="text-sm text-muted-foreground">{t("لم يكتمل تنزيل هذه التلاوات بعد.")}</p>}
        </div>
      )}

      <div className="space-y-2 border-t border-border pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-foreground">{t("التلاوات التي حمّلتها")}{total > 0 && <span className="font-normal text-muted-foreground" dir="ltr"> · {megabytes(total)} MB</span>}</h3>
          {items && items.length > 1 && <Button variant="outline" size="sm" disabled={busy} onClick={() => removeItems(items)}><Trash2 />{t("حذف الكل")}</Button>}
        </div>
        {items === null ? <LoaderCircle className="size-4 text-muted-foreground motion-safe:animate-spin" aria-label={t("جارٍ التحميل…")} />
          : items.length === 0 ? <p className="text-sm text-muted-foreground">{t("لا توجد تلاوات محمّلة. يمكنك تحميل أي سورة من صفحة التلاوة.")}</p>
          : <ul className="divide-y divide-border">
            {items.map(item => (
              <li key={`${item.type}-${item.number}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2">
                <span className="min-w-0 text-sm text-foreground">
                  <span className="block truncate">{item.number}. {surahName(item.number)}</span>
                  <span className="block text-xs text-muted-foreground">{t(item.type === "tajweed" ? "مجوّد" : "مرتل")}{item.bytes > 0 && <span dir="ltr"> · {megabytes(item.bytes)} MB</span>}</span>
                </span>
                <Button variant="ghost" size="icon" disabled={busy} aria-label={`${t("حذف")} ${surahName(item.number)}`} onClick={() => removeItems([item])}><Trash2 /></Button>
              </li>
            ))}
          </ul>}
      </div>

      {translations.length > 0 && (
        <div className="space-y-2 border-t border-border pt-4">
          <h3 className="text-sm font-semibold text-foreground">{t("ترجمات القرآن المحفوظة")}</h3>
          <ul className="divide-y divide-border">
            {translations.map(entry => (
              <li key={entry.language} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2">
                <span className="min-w-0 truncate text-sm text-foreground" lang={entry.language}>{LANGUAGE_INFO[entry.language].label} <span className="text-xs text-muted-foreground" dir="ltr">· {entry.count}/114</span></span>
                <Button variant="ghost" size="icon" disabled={busy} aria-label={`${t("حذف")} ${LANGUAGE_INFO[entry.language].label}`} onClick={() => { void run(() => removeTranslation(entry.language), "تم الحذف."); }}><Trash2 /></Button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {notice && <p role="status" className="text-sm text-foreground">{notice}</p>}
    </section>
  );
}
