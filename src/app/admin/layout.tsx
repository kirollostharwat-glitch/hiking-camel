import type { Metadata } from "next";
import { requirePageAdmin } from "@/lib/auth";
import { getDashboardStats, getSettings, getAdminUserByEmail } from "@/lib/repo";
import { AdminShell } from "@/components/admin/admin-shell";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false, nocache: true },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageAdmin();
  const settings = await getSettings();
  const stats = await getDashboardStats(settings.lowStockThreshold);
  const adminUser = await getAdminUserByEmail(user.email);
  const isOwner = adminUser?.role === "owner";

  return (
    <AdminShell user={user} pendingCount={stats.awaitingPayment} isOwner={isOwner}>
      {children}
    </AdminShell>
  );
}
