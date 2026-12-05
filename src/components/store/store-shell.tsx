"use client";

import { StoreFooter } from "./store-footer";
import { MobileTabBar, StoreHeader } from "./store-header";
import { ChatWidget } from "@/components/ai/chat-widget";
import type { SessionUser, StoreSettings } from "@/lib/types";

export function StoreShell({
  user,
  settings,
  children,
}: {
  user: SessionUser | null;
  settings: StoreSettings;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <StoreHeader user={user} />
      <main id="main-content" className="flex-1 pb-20 lg:pb-0">
        {children}
      </main>
      <StoreFooter settings={settings} />
      <MobileTabBar />
      <ChatWidget />
    </div>
  );
}
