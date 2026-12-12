import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireApiAdmin } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireApiAdmin();
  } catch {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const encoder = new TextEncoder();
  let interval: NodeJS.Timeout;

  const stream = new ReadableStream({
    start(controller) {
      // Send initial connection message
      controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "connected", timestamp: Date.now() })}\n\n`));

      // Send updates every 10 seconds
      interval = setInterval(async () => {
        try {
          const db = await getDb();
          
          // Get counts for real-time updates
          const stats = {
            totalOrders: db.prepare("SELECT COUNT(*) as count FROM orders").get() as { count: number },
            pendingOrders: db.prepare("SELECT COUNT(*) as count FROM orders WHERE paymentStatus = 'pending_verification'").get() as { count: number },
            lowStockCount: db.prepare("SELECT COUNT(*) as count FROM products WHERE stock > 0 AND stock <= 5 AND active = 1").get() as { count: number },
            totalRevenue: db.prepare("SELECT COALESCE(SUM(totalCents), 0) as total FROM orders WHERE paymentStatus = 'verified'").get() as { total: number },
            newCustomers: db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'customer' AND created_at > datetime('now', '-1 hour')").get() as { count: number },
          };

          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "stats", payload: stats, timestamp: Date.now() })}\n\n`));
        } catch (err) {
          console.error("SSE stats error:", err);
        }
      }, 10000);
    },
    cancel() {
      if (interval) clearInterval(interval);
    },
  });

  return new NextResponse(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}