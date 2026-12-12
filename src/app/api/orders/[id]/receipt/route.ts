import { requireApiUser } from "@/lib/auth";
import { getOrderById } from "@/lib/repo";
import { readPrivateFile } from "@/lib/storage";
import { ApiError, errorResponse } from "@/lib/security";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireApiUser();
    const { id } = await context.params;
    const order = await getOrderById(id);
    if (!order) throw new ApiError(404, "errors.notFound");
    if (user.role !== "admin" && order.userId !== user.id) {
      throw new ApiError(403, "errors.forbidden");
    }
    if (!order.receiptPath) throw new ApiError(404, "errors.notFound");

    const file = await readPrivateFile(order.receiptPath);
    if (!file) throw new ApiError(404, "errors.notFound");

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
