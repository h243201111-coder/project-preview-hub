import { useEffect, useState } from "react";
import { LoaderCircle, RotateCcw, ShieldCheck } from "lucide-react";
import { useLanguage } from "./language-provider";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "./ui/dialog";
import { Progress } from "./ui/progress";
import { Button } from "./ui/button";
import { isNativeRecitationDelivery, isRecitationPackRemovedByUser, loadBaseRecitationFiles, RecitationAssets, setRecitationAssetsPath, setRecitationPackRemovedByUser, type AssetState } from "../lib/recitation-assets";

export function AppPreparation() {
  const { pick } = useLanguage();
  const [state, setState] = useState<AssetState | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!isNativeRecitationDelivery()) return;
    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let requested = false;
    const check = async () => {
      try {
        const next = await RecitationAssets.getState();
        if (disposed) return;
        if (next.status === "ready" && next.assetsPath) {
          setRecitationAssetsPath(next.assetsPath);
          setRecitationPackRemovedByUser(false);
          setState(null);
          return;
        }
        // The user freed this space from Settings: never download it again without being asked.
        if (isRecitationPackRemovedByUser()) { setState(null); return; }
        setState(next);
        if (!requested && (next.status === "missing" || next.status === "error")) {
          requested = true;
          await RecitationAssets.start();
        }
      } catch {
        if (!disposed) setState({ status: "error", progress: 0 });
      }
      if (!disposed) timer = setTimeout(check, 1500);
    };
    void loadBaseRecitationFiles().then(check);
    return () => { disposed = true; if (timer) clearTimeout(timer); };
  }, [attempt]);
  const confirm = state?.status === "confirmation" || state?.status === "wifi";
  return <Dialog open={state !== null}>
    <DialogContent overlayClassName="z-[1200]" className="z-[1201] max-w-[min(22rem,calc(100vw-2rem))] rounded-lg text-center [&>button:last-child]:hidden"
      onEscapeKeyDown={event => event.preventDefault()} onPointerDownOutside={event => event.preventDefault()}>
      <ShieldCheck className="mx-auto size-9 text-primary" aria-hidden="true" />
      <DialogTitle>{pick("جاري تهيئة التطبيق", "Preparing the app")}</DialogTitle>
      <DialogDescription>{state?.status === "error"
        ? pick("تحقق من اتصال الإنترنت وأعد المحاولة.", "Check your internet connection and try again.")
        : confirm ? pick("قد يلزم تأكيدك لاستكمال التهيئة.", "Your approval may be needed to continue.")
        : pick("يرجى الانتظار قليلًا…", "Please wait a moment…")}</DialogDescription>
      <Progress value={state?.progress ?? 0} aria-label={pick("تقدم التهيئة", "Preparation progress")} />
      <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground" aria-live="polite">
        <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" />
        <span>{state?.progress ?? 0}%</span>
      </div>
      {state?.status === "error" && <Button onClick={() => setAttempt(value => value + 1)}><RotateCcw className="size-4" />{pick("إعادة المحاولة", "Try again")}</Button>}
      {confirm && <Button onClick={() => { void RecitationAssets.confirm().then(() => setAttempt(value => value + 1)).catch(() => setState({ status: "error", progress: state?.progress ?? 0 })); }}>{pick("متابعة", "Continue")}</Button>}
    </DialogContent>
  </Dialog>;
}
