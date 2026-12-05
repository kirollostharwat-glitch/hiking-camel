"use client";

import { Languages } from "lucide-react";
import { useI18n } from "@/components/providers/language-provider";

export function LanguageToggle({ compact = false }: { compact?: boolean }) {
  const { language, setLanguage, t } = useI18n();

  return (
    <button
      type="button"
      onClick={() => setLanguage(language === "en" ? "ar" : "en")}
      aria-label={t("lang.toggleAria")}
      title={language === "en" ? t("lang.arabicFull") : t("lang.englishFull")}
      className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-olive/15 bg-white/70 text-olive transition hover:border-olive/35 hover:bg-white ${
        compact ? "h-10 w-10" : "px-3 text-[12px] font-bold tracking-wide"
      }`}
    >
      <Languages size={15} aria-hidden />
      {compact ? null : (
        <span aria-hidden>{language === "en" ? "عربي" : "EN"}</span>
      )}
    </button>
  );
}
