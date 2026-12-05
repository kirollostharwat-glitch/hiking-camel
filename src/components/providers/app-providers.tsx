"use client";

import type { Language } from "@/lib/types";
import { CartProvider } from "./cart-provider";
import { LanguageProvider } from "./language-provider";
import { ToastProvider } from "./toast-provider";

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
        <CartProvider>{children}</CartProvider>
      </ToastProvider>
    </LanguageProvider>
  );
}
