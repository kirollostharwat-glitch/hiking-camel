"use client";

import { usePathname } from "next/navigation";
import { useSettings } from "./settings-provider";
import { AnnouncementBar } from "@/components/ui/announcement-bar";

export function AnnouncementWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { settings, loading } = useSettings();
  
  // Don't show announcement bar on admin routes
  const isAdminRoute = pathname?.startsWith("/admin");
  
  if (loading || !settings || isAdminRoute) return <>{children}</>;
  
  return (
    <>
      <AnnouncementBar settings={settings} />
      {children}
    </>
  );
}