import { useEffect, useState } from "react";
import { LoaderCircle, RotateCcw, ShieldCheck } from "lucide-react";
import { useLanguage } from "./language-provider";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "./ui/dialog";
import { Progress } from "./ui/progress";
import { Button } from "./ui/button";
import { isNativeRecitationDelivery, loadBaseRecitationFiles, RecitationAssets, setRecitationAssetsPath, type AssetState } from "../lib/recitation-assets";

export function AppPreparation() {
  const { language } = useLanguage();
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
          setState(null);
          return;
        }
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
  const en = language !== "ar";
  const confirm = state?.status === "confirmation" || state?.status === "wifi";
  return <Dialog open={state !== null}>
    <DialogContent overlayClassName="z-[1200]" className="z-[1201] max-w-[min(22rem,calc(100vw-2rem))] rounded-lg text-center [&>button:last-child]:hidden"
      onEscapeKeyDown={event => event.preventDefault()} onPointerDownOutside={event => event.preventDefault()}>
      <ShieldCheck className="mx-auto size-9 text-primary" aria-hidden="true" />
      <DialogTitle>{en ? "Preparing the app" : "جاري تهيئة التطبيق"}</DialogTitle>
      <DialogDescription>{state?.status === "error"
        ? (en ? "Check your internet connection and try again." : "تحقق من اتصال الإنترنت وأعد المحاولة.")
        : confirm ? (en ? "Your approval may be needed to continue." : "قد يلزم تأكيدك لاستكمال التهيئة.")
        : (en ? "Please wait a moment…" : "يرجى الانتظار قليلًا…")}</DialogDescription>
      <Progress value={state?.progress ?? 0} aria-label={en ? "Preparation progress" : "تقدم التهيئة"} />
      <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground" aria-live="polite">
        <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" />
        <span>{state?.progress ?? 0}%</span>
      </div>
      {state?.status === "error" && <Button onClick={() => setAttempt(value => value + 1)}><RotateCcw className="size-4" />{en ? "Try again" : "إعادة المحاولة"}</Button>}
      {confirm && <Button onClick={() => { void RecitationAssets.confirm().then(() => setAttempt(value => value + 1)).catch(() => setState({ status: "error", progress: state?.progress ?? 0 })); }}>{en ? "Continue" : "متابعة"}</Button>}
    </DialogContent>
  </Dialog>;
}
