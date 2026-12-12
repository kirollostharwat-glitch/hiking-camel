"use client";

import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import type { StoreSettings } from "@/lib/types";

type SettingsContextValue = {
  settings: StoreSettings | null;
  loading: boolean;
};

const SettingsContext = createContext<SettingsContextValue>({ settings: null, loading: true });

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    async function fetchSettings() {
      try {
        const res = await fetch("/api/settings", { credentials: "same-origin", cache: "no-store" });
        if (res.ok) {
          const data = await res.json() as { settings: StoreSettings };
          if (mounted) setSettings(data.settings);
        }
      } catch {
        // Silently fail, settings will remain null
      } finally {
        if (mounted) setLoading(false);
      }
    }
    fetchSettings();
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <SettingsContext.Provider value={{ settings, loading }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error("useSettings must be used within a SettingsProvider");
  }
  return context;
}