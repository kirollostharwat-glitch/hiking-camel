import { getOrderById } from "@/lib/repo";
import { readPrivateFile, verifyReceiptToken } from "@/lib/storage";
import { errorResponse, enforceRateLimit } from "@/lib/security";

export const runtime = "nodejs";

/**
 * Signed, expiring access for admin email / spreadsheet links. Normal users
 * read receipts through the authenticated /api/orders/[id]/receipt route.
 */
export async function GET(request: Request) {
  try {
    enforceRateLimit("receipt-view", request, { points: 120, windowMs: 60 * 60_000 });
    const token = new URL(request.url).searchParams.get("token") ?? "";
    const verified = verifyReceiptToken(token);
    if (!verified) return new Response("This receipt link is invalid or has expired.", { status: 401 });

    const order = await getOrderById(verified.orderId);
    if (!order?.receiptPath) return new Response("Receipt not found.", { status: 404 });

    const file = await readPrivateFile(order.receiptPath);
    if (!file) return new Response("Receipt not found.", { status: 404 });

    return new Response(new Uint8Array(file.buffer), {
      status: 200,
      headers: {
        "Content-Type": file.mime,
        "Content-Length": String(file.buffer.length),
        "Cache-Control": "private, no-store",
        "Content-Disposition": `inline; filename="receipt-${order.orderNumber.replace(/[^A-Za-z0-9-]/g, "")}.jpg"`,
        "X-Content-Type-Options": "nosniff",
        "X-Robots-Tag": "noindex, nofollow, noarchive",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
