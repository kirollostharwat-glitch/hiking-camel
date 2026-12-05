import type { Language } from "./types";

/** Money is stored in piastres to avoid floating point drift. */
export function formatEGP(cents: number, language: Language, withDecimals = false): string {
  const amount = cents / 100;
  const formatted = new Intl.NumberFormat("en-EG", {
    minimumFractionDigits: withDecimals || amount % 1 !== 0 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(amount);
  return language === "ar" ? `${formatted} ج.م` : `${formatted} EGP`;
}

export function formatNumber(value: number, language: Language): string {
  return new Intl.NumberFormat(language === "ar" ? "ar-EG" : "en-EG").format(value);
}

export function formatDate(iso: string, language: Language): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(language === "ar" ? "ar-EG" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Cairo",
  }).format(date);
}

export function formatDateShort(iso: string, language: Language): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(language === "ar" ? "ar-EG" : "en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Cairo",
  }).format(date);
}

export function localizedTitle(
  item: { titleEn: string; titleAr: string },
  language: Language,
): string {
  if (language === "ar") return item.titleAr.trim() || item.titleEn.trim();
  return item.titleEn.trim() || item.titleAr.trim();
}

export function localizedDescription(
  item: { descriptionEn: string; descriptionAr: string },
  language: Language,
): string {
  if (language === "ar") return item.descriptionAr.trim() || item.descriptionEn.trim();
  return item.descriptionEn.trim() || item.descriptionAr.trim();
}

export function isArabicText(text: string): boolean {
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(text);
}

export function pluralize(
  count: number,
  language: Language,
  en: [string, string],
  ar: [string, string],
): string {
  if (language === "ar") return count === 1 ? ar[0] : ar[1];
  return count === 1 ? en[0] : en[1];
}

export function priceInputValue(cents: number): string {
  return (cents / 100).toFixed(cents % 100 === 0 ? 0 : 2);
}
