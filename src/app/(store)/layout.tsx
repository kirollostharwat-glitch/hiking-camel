import type { Metadata } from "next";
import { getSessionUser } from "@/lib/auth";
import { getSettings } from "@/lib/repo";
import { StoreShell } from "@/components/store/store-shell";

export const metadata: Metadata = {
  title: "Shop",
};

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  const settings = getSettings();

  return (
    <StoreShell user={user} settings={settings}>
      {children}
    </StoreShell>
  );
}
