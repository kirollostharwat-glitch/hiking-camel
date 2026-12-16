import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth";
import { getDashboardStats } from "@/lib/repo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireApiAdmin();
  } catch {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  try {
    const stats = await getDashboardStats();
    return NextResponse.json({
      type: "stats",
      payload: {
        totalOrders: stats.ordersTotal,
        pendingOrders: stats.awaitingPayment,
        lowStockCount: stats.lowStock,
        totalRevenue: stats.revenueCents,
        newCustomers: stats.usersTotal, // This would need a time window; using total for now
      },
      timestamp: Date.now(),
    });
  } catch (error) {
    console.error("Admin events stats error:", error);
    return NextResponse.json({ error: "Failed to fetch stats" }, { status: 500 });
  }
}