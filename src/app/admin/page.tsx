import type { Metadata } from "next";
import { requirePageAdmin } from "@/lib/auth";
import {
  getActivityLogs,
  getDashboardStats,
  getSettings,
  listOrders,
  listProducts,
} from "@/lib/repo";
import { isAIConfigured } from "@/lib/ai";
import { isEmailConfigured } from "@/lib/mailer";
import { isSheetsConfigured, sheetLinks } from "@/lib/sheets";
import { AdminOverview } from "@/components/admin/admin-overview";

export const metadata: Metadata = { title: "Overview" };
export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const user = await requirePageAdmin();
  const settings = await getSettings();
  const stats = await getDashboardStats();
  const recentOrders = (await listOrders({})).slice(0, 6);
  const products = await listProducts({ activeOnly: true });
  const lowStock = products
    .filter((product) => product.stock <= settings.lowStockThreshold)
    .sort((a, b) => a.stock - b.stock);
  const { logs: activity } = await getActivityLogs({ limit: 6 });
  const links = sheetLinks();

  return (
    <AdminOverview
      user={user}
      stats={stats}
      recentOrders={recentOrders}
      lowStock={lowStock}
      activity={activity}
      integrations={{
        email: isEmailConfigured(),
        sheets: isSheetsConfigured(),
        ai: isAIConfigured(),
        google: Boolean(
          process.env.GOOGLE_CLIENT_ID?.trim() &&
            process.env.GOOGLE_CLIENT_SECRET?.trim(),
        ),
        sheetUrl: links?.root ?? null,
        cron: Boolean(process.env.CRON_SECRET?.trim()) && isEmailConfigured(),
      }}
      settings={{
        lowStockThreshold: settings.lowStockThreshold,
        supportEmail: settings.supportEmail,
      }}
    />
  );
}
