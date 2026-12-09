"use client";

import { useEffect, useState } from "react";
import { X, ExternalLink } from "lucide-react";
import { useI18n } from "@/components/providers/language-provider";
import type { StoreSettings } from "@/lib/types";

export function AnnouncementBar({ settings }: { settings: StoreSettings }) {
  const { t, isArabic, language } = useI18n();
  const [visible, setVisible] = useState(true);

  const text = isArabic ? settings.announcementTextAr : settings.announcementTextEn;
  const link = settings.announcementLink;

  useEffect(() => {
    const saved = localStorage.getItem("announcement_dismissed");
    if (saved === "true") setVisible(false);
  }, []);

  if (!settings.announcementEnabled || !text.trim() || !visible) return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-[80] w-full bg-olive text-cream shadow-md animate-slide-down">
      <div className="container mx-auto px-4 py-2 flex items-center justify-between gap-3">
        <div className="flex-1 flex items-center gap-3 min-w-0">
          <span className="text-[12.5px] leading-relaxed whitespace-nowrap overflow-hidden text-ellipsis" dir={isArabic ? "rtl" : "ltr"}>
            {text}
          </span>
          {link && (
            <a
              href={link}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-cream/20 hover:bg-cream/30 text-[11px] font-medium transition whitespace-nowrap"
            >
              {t("common.view")}
              <ExternalLink size={12} aria-hidden />
            </a>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            setVisible(false);
            localStorage.setItem("announcement_dismissed", "true");
          }}
          className="p-1.5 rounded hover:bg-cream/20 transition text-cream/70 hover:text-cream"
          aria-label={t("common.dismiss")}
        >
          <X size={16} aria-hidden />
        </button>
      </div>
    </div>
  );
}