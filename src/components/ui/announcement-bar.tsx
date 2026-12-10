"use client";

import { useEffect, useState } from "react";
import { X, ExternalLink } from "lucide-react";
import { useI18n } from "@/components/providers/language-provider";
import type { StoreSettings } from "@/lib/types";

export function AnnouncementBar({ settings }: { settings: StoreSettings }) {
  const { t, isArabic } = useI18n();
  const [visible, setVisible] = useState(true);

  const text = isArabic ? settings.announcementTextAr : settings.announcementTextEn;
  const link = settings.announcementLink;
  const style = settings.announcementStyle ?? "bar";
  const bgColor = settings.announcementBgColor ?? "#4A6B3A";
  const textColor = settings.announcementTextColor ?? "#F5F0E1";

  useEffect(() => {
    const saved = localStorage.getItem("announcement_dismissed");
    if (saved === "true") setVisible(false);
  }, []);

  if (!settings.announcementEnabled || !text.trim() || !visible) return null;

  const containerStyles: Record<string, React.CSSProperties> = {
    bar: {
      position: "fixed",
      top: 0,
      left: 0,
      right: 0,
      zIndex: 80,
      width: "100%",
      backgroundColor: bgColor,
      color: textColor,
      boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -2px rgba(0, 0, 0, 0.1)",
      animation: "slideDown 0.3s ease-out",
    },
    banner: {
      position: "fixed",
      top: 16,
      left: 16,
      right: 16,
      zIndex: 80,
      maxWidth: "1200px",
      margin: "0 auto",
      backgroundColor: bgColor,
      color: textColor,
      borderRadius: "12px",
      boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -4px rgba(0, 0, 0, 0.1)",
      animation: "slideDown 0.3s ease-out",
    },
    minimal: {
      position: "fixed",
      top: 0,
      left: 0,
      right: 0,
      zIndex: 80,
      width: "100%",
      backgroundColor: bgColor,
      color: textColor,
      borderBottom: `1px solid ${textColor}33`,
      animation: "slideDown 0.3s ease-out",
    },
  };

  const innerStyles: Record<string, React.CSSProperties> = {
    bar: {
      padding: "8px 16px",
    },
    banner: {
      padding: "12px 20px",
    },
    minimal: {
      padding: "6px 16px",
    },
  };

  const linkStyle: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    gap: "4px",
    padding: "4px 10px",
    borderRadius: "6px",
    backgroundColor: `${textColor}33`,
    fontSize: "11px",
    fontWeight: 500,
    transition: "background-color 0.2s",
    whiteSpace: "nowrap",
  };

  const dismissStyle: React.CSSProperties = {
    padding: "6px",
    borderRadius: "6px",
    backgroundColor: "transparent",
    color: `${textColor}B3`,
    transition: "background-color 0.2s, color 0.2s",
  };

  return (
    <>
      <style jsx global>{`
        @keyframes slideDown {
          from {
            opacity: 0;
            transform: translateY(-100%);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
      <div style={containerStyles[style]} className="w-full">
        <div style={innerStyles[style]} className="container mx-auto px-4 flex items-center justify-between gap-3 min-w-0">
          <div className="flex-1 flex items-center gap-3 min-w-0">
            <span className="text-[12.5px] leading-relaxed whitespace-nowrap overflow-hidden text-ellipsis" dir={isArabic ? "rtl" : "ltr"}>
              {text}
            </span>
            {link && (
              <a
                href={link}
                target="_blank"
                rel="noopener noreferrer"
                style={linkStyle}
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
            style={dismissStyle}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = `${textColor}1A`;
              e.currentTarget.style.color = textColor;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = "transparent";
              e.currentTarget.style.color = `${textColor}B3`;
            }}
            aria-label={t("common.dismiss")}
          >
            <X size={16} aria-hidden />
          </button>
        </div>
      </div>
    </>
  );
}