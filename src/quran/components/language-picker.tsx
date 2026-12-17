import { Languages } from "lucide-react";
import { APP_LANGUAGES, LANGUAGE_INFO } from "@/quran/lib/language";
import { useLanguage } from "./language-provider";
import { Button } from "./ui/button";

export function LanguagePicker() {
  const { language, setLanguage, pick } = useLanguage();
  return <div className="flex flex-wrap items-center gap-2" dir="ltr" role="group" aria-label={pick("لغة التطبيق", "App language")}>
    <Languages className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    {APP_LANGUAGES.map(code => <Button key={code} size="sm" lang={code} variant={language === code ? "default" : "outline"} aria-pressed={language === code} onClick={() => setLanguage(code)}>{LANGUAGE_INFO[code].label}</Button>)}
  </div>;
}
