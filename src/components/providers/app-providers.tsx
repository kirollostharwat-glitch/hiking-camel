"use client";

import type { Language } from "@/lib/types";
import { CartProvider } from "./cart-provider";
import { LanguageProvider } from "./language-provider";
import { ToastProvider } from "./toast-provider";
import { SettingsProvider } from "./settings-provider";
import { AnnouncementWrapper } from "./announcement-wrapper";

export function AppProviders({
  initialLanguage,
  children,
}: {
  initialLanguage: Language;
  children: React.ReactNode;
}) {
  return (
    <LanguageProvider initialLanguage={initialLanguage}>
      <ToastProvider>
        <SettingsProvider>
          <CartProvider>
            <AnnouncementWrapper>
              {children}
            </AnnouncementWrapper>
          </CartProvider>
        </SettingsProvider>
      </ToastProvider>
    </LanguageProvider>
  );
}
