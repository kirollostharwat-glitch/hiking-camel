"use client";

import { useSettings } from "./settings-provider";
import { AnnouncementBar } from "@/components/ui/announcement-bar";

export function AnnouncementWrapper({ children }: { children: React.ReactNode }) {
  const { settings, loading } = useSettings();
  
  if (loading || !settings) return <>{children}</>;
  
  return (
    <>
      <AnnouncementBar settings={settings} />
      {children}
    </>
  );
}