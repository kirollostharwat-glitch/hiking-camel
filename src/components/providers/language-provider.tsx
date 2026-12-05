"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { isTranslationKey, translate } from "@/lib/i18n";
import type { Language } from "@/lib/types";

type LanguageContextValue = {
  language: Language;
  dir: "ltr" | "rtl";
  isArabic: boolean;
  setLanguage: (language: Language) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
  te: (code: string | undefined | null) => string;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

function applyDocumentLanguage(language: Language) {
  document.documentElement.lang = language;
  document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
}

export function LanguageProvider({
  initialLanguage,
  children,
}: {
  initialLanguage: Language;
  children: React.ReactNode;
}) {
  const [language, setLanguageState] = useState<Language>(initialLanguage);
  const hydrated = useRef(false);

  useEffect(() => {
    if (hydrated.current) return;
    hydrated.current = true;
    try {
      const stored = window.localStorage.getItem("hc_lang");
      if ((stored === "en" || stored === "ar") && stored !== initialLanguage) {
        setLanguageState(stored);
        applyDocumentLanguage(stored);
        document.cookie = `hc_lang=${stored}; Max-Age=31536000; Path=/; SameSite=Lax`;
      } else {
        applyDocumentLanguage(initialLanguage);
      }
    } catch {
      applyDocumentLanguage(initialLanguage);
    }
  }, [initialLanguage]);

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(next);
    applyDocumentLanguage(next);
    try {
      window.localStorage.setItem("hc_lang", next);
      document.cookie = `hc_lang=${next}; Max-Age=31536000; Path=/; SameSite=Lax`;
    } catch {
      // Storage can be unavailable in strict private modes; UI still switches.
    }
    fetch("/api/auth/preferences", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ language: next }),
      keepalive: true,
    }).catch(() => {
      // Signed-out visitors simply keep their cookie/localStorage preference.
    });
  }, []);

  const t = useCallback(
    (key: string, params?: Record<string, string | number>) =>
      translate(language, key, params),
    [language],
  );

  const te = useCallback(
    (code: string | undefined | null) => {
      if (!code) return translate(language, "errors.generic");
      return translate(language, isTranslationKey(code) ? code : "errors.generic");
    },
    [language],
  );

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      dir: language === "ar" ? "rtl" : "ltr",
      isArabic: language === "ar",
      setLanguage,
      t,
      te,
    }),
    [language, setLanguage, t, te],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useI18n(): LanguageContextValue {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useI18n must be used within LanguageProvider");
  return context;
}
