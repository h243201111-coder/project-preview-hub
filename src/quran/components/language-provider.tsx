import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { LANGUAGE_INFO, LANGUAGE_KEY, resolveLanguage, type AppLanguage } from "@/quran/lib/language";
import { fromEnglish, localizeText, pickText } from "@/quran/lib/localized-content";
import { loadDictionary } from "@/quran/lib/dictionaries";

type LanguageContextValue = {
  language: AppLanguage; dir: "rtl" | "ltr"; locale: string;
  setLanguage: (language: AppLanguage) => void;
  t: (text: string, ...values: (string | number)[]) => string;
  /** Arabic/English pair written in the code; other languages use their own wording. */
  pick: (ar: string, en: string) => string;
  /** English-only text from the code, in the app language when it is not Arabic or English. */
  en: (text: string) => string;
};
const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, updateLanguage] = useState<AppLanguage>("ar");
  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(LANGUAGE_KEY); } catch { /* Storage may be restricted. */ }
    updateLanguage(resolveLanguage(saved, navigator.language));
  }, []);
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
  }, [language]);
  const setLanguage = useCallback((next: AppLanguage) => {
    updateLanguage(next);
    try { localStorage.setItem(LANGUAGE_KEY, next); } catch { /* Still usable without storage. */ }
  }, []);
  // Bumped when the wording of an added language finishes loading, so the screen re-renders in it.
  const [wording, setWording] = useState(0);
  useEffect(() => {
    let active = true;
    void loadDictionary(language).then(() => { if (active) setWording(n => n + 1); }).catch(() => { /* English stays visible. */ });
    return () => { active = false; };
  }, [language]);
  const t = useCallback((text: string, ...values: (string | number)[]) => {
    return localizeText(text, language, ...values);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, wording]);
  const pick = useCallback((ar: string, en: string) => pickText(ar, en, language),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [language, wording]);
  const en = useCallback((text: string) => fromEnglish(text, language),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [language, wording]);
  return <LanguageContext.Provider value={{ language, dir: language === "ar" ? "rtl" : "ltr", locale: LANGUAGE_INFO[language].locale, setLanguage, t, pick, en }}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("LanguageProvider is required");
  return context;
}