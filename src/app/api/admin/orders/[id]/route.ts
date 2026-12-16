import { NextResponse, after } from "next/server";
import { requireApiAdmin, requireApiManagerOrOwner } from "@/lib/auth";
import { RATE_LIMITS } from "@/lib/constants";
import { sendPaymentDecisionEmail, sendStatusUpdateEmail } from "@/lib/email-templates";
import { deleteOrder, editOrder, rejectInstaPay, updateOrderStatus, verifyInstaPay } from "@/lib/orders";
import { getOrderById, getSettings } from "@/lib/repo";
import { syncOrderToSheet } from "@/lib/sheets";
import {
  ApiError,
  assertBodySizeLimit,
  assertSameOrigin,
  enforceRateLimit,
  errorResponse,
  parseJson,
} from "@/lib/security";
import { adminOrderActionSchema, validate } from "@/lib/validation";
import type { OrderStatus } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    assertBodySizeLimit(request, "json");
    const admin = await requireApiAdmin();
    const { id } = await context.params;
    enforceRateLimit("admin-order", request, RATE_LIMITS.adminMutation, admin.id);

    const existing = await getOrderById(id);
    if (!existing) throw new ApiError(404, "errors.notFound");

    await deleteOrder(id, admin);
    return NextResponse.json(
      { ok: true },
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
    const { id } = await context.params;
    const body = await parseJson<unknown>(request);
    const data = validate(adminOrderActionSchema, body);

    // For edit action, require manager or owner role
    const admin = data.action === "edit"
      ? await requireApiManagerOrOwner()
      : await requireApiAdmin();

    enforceRateLimit("admin-order", request, RATE_LIMITS.adminMutation, admin.id);

    const existing = await getOrderById(id);
    if (!existing) throw new ApiError(404, "errors.notFound");

    if (data.action === "verify_payment") {
      const { order, changed } = await verifyInstaPay(id, admin, data.note ?? "");
      if (changed) {
        after(async () => {
          const settings = await getSettings();
          await Promise.allSettled([
            sendPaymentDecisionEmail(order, "verified", data.note ?? "", settings),
            syncOrderToSheet(order),
          ]);
        });
      }
      return NextResponse.json(
        {
          ok: true,
          status: order.status,
          paymentStatus: order.paymentStatus,
          changed,
        },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    if (data.action === "reject_payment") {
      const { order, changed } = await rejectInstaPay(id, admin, data.note ?? "");
      if (changed) {
        after(async () => {
          const settings = await getSettings();
          await Promise.allSettled([
            sendPaymentDecisionEmail(order, "rejected", data.note ?? "", settings),
            syncOrderToSheet(order),
          ]);
        });
      }
      return NextResponse.json(
        {
          ok: true,
          status: order.status,
          paymentStatus: order.paymentStatus,
          changed,
        },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    if (data.action === "edit") {
      const { order, previousStatus } = await editOrder(id, data, admin);
      after(async () => {
        const settings = await getSettings();
        await Promise.allSettled([
          sendStatusUpdateEmail(order, previousStatus, settings),
          syncOrderToSheet(order),
        ]);
      });
      return NextResponse.json(
        { ok: true, order, status: order.status, paymentStatus: order.paymentStatus, changed: true },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    const status = data.status as OrderStatus;
    const { order, changed } = await updateOrderStatus(id, status, admin);
    if (changed) {
      after(async () => {
        const settings = await getSettings();
        await Promise.allSettled([
          sendStatusUpdateEmail(order, existing.status, settings),
          syncOrderToSheet(order),
        ]);
      });
    }

    return NextResponse.json(
      {
        ok: true,
        status: order.status,
        paymentStatus: order.paymentStatus,
        changed,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
