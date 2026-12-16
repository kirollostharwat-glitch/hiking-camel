import { NextResponse, after } from "next/server";
import { requireApiAdmin } from "@/lib/auth";
import { RATE_LIMITS } from "@/lib/constants";
import { logActivity } from "@/lib/db";
import { sendPreOrderStatusEmail } from "@/lib/email-templates";
import { getPreOrderById, getSettings, listPreOrders, updatePreOrderStatus } from "@/lib/repo";
import {
  ApiError,
  assertBodySizeLimit,
  assertSameOrigin,
  enforceRateLimit,
  errorResponse,
  parseJson,
} from "@/lib/security";
import { adminPreOrderActionSchema, validate } from "@/lib/validation";
import type { PreOrderStatus } from "@/lib/types";

export const runtime = "nodejs";

export async function GET() {
  try {
    await requireApiAdmin();
    return NextResponse.json(
      { ok: true, preOrders: await listPreOrders({}) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    assertBodySizeLimit(request, "json");
    const admin = await requireApiAdmin();
    const { id } = await context.params;
    enforceRateLimit("admin-preorder", request, RATE_LIMITS.adminMutation, admin.id);

    const body = await parseJson<unknown>(request);
    const data = validate(adminPreOrderActionSchema, body);

    const existing = await getPreOrderById(id);
    if (!existing) throw new (await import("@/lib/security")).ApiError(404, "errors.notFound");

    const updated = await updatePreOrderStatus(id, data.status as PreOrderStatus, data.note ?? undefined);
    if (!updated) throw new (await import("@/lib/security")).ApiError(500, "errors.generic");

    await logActivity(
      "preorder_status_changed",
      `Pre-order ${id.slice(0, 8)} status: ${existing.status} → ${data.status}`,
      admin.email,
      "api",
    );

    after(async () => {
      const settings = await getSettings();
      await sendPreOrderStatusEmail(updated, settings);
    });

    return NextResponse.json(
      { ok: true, preOrder: updated },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}