import { NextResponse, after } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { RATE_LIMITS } from "@/lib/constants";
import { sendOrderEmails } from "@/lib/email-templates";
import { createOrder } from "@/lib/orders";
import { getSettings, getAllStoreControls } from "@/lib/repo";
import { syncOrderToSheet } from "@/lib/sheets";
import { deleteStoredFile, saveReceipt } from "@/lib/storage";
import {
  ApiError,
  assertSameOrigin,
  enforceRateLimit,
  errorResponse,
} from "@/lib/security";
import { orderFieldsSchema, validate } from "@/lib/validation";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_FORM_BYTES = 8 * 1024 * 1024;

export async function POST(request: Request) {
  let savedReceiptPath: string | null = null;
  try {
    assertSameOrigin(request);
    const user = await requireApiUser();
    enforceRateLimit("order", request, RATE_LIMITS.order, user.id);

    // Check maintenance mode
    const controls = getAllStoreControls();
    const controlsMap = new Map(controls.map((c) => [c.key, c.value]));
    if (controlsMap.get("maintenance_mode") === "1") {
      throw new ApiError(409, "checkout.maintenanceMode");
    }

    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (Number.isFinite(contentLength) && contentLength > MAX_FORM_BYTES) {
      throw new ApiError(413, "validation.fileSize");
    }

    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      throw new ApiError(400, "errors.invalidRequest");
    }

    let items: unknown = [];
    try {
      items = JSON.parse(String(form.get("items") ?? "[]"));
    } catch {
      throw new ApiError(400, "errors.invalidRequest", {
        fields: { items: "validation.required" },
      });
    }

    const fields = validate(orderFieldsSchema, {
      customerName: form.get("customerName"),
      phone: form.get("phone"),
      address: form.get("address"),
      notes: form.get("notes") ?? "",
      paymentMethod: form.get("paymentMethod"),
      transactionRef: form.get("transactionRef") ?? "",
      items,
      language: form.get("language") || user.language,
    });

    let receipt = null;
    const file = form.get("receipt");
    const hasReceiptFile = typeof File !== "undefined" && file instanceof File && file.size > 0;

    if (fields.paymentMethod === "instapay") {
      if (!hasReceiptFile) {
        throw new ApiError(400, "errors.receiptRequired", {
          fields: { receipt: "validation.receiptRequired" },
        });
      }
      const saved = await saveReceipt(file as File);
      savedReceiptPath = saved.relativePath;
      receipt = { path: saved.relativePath, mime: saved.mime, size: saved.size };
    }

    const order = await createOrder({
      user,
      fields,
      receipt,
      promoCode: form.get("promoCode") as string | null,
    });

    after(async () => {
      const settings = getSettings();
      await Promise.allSettled([sendOrderEmails(order, settings), syncOrderToSheet(order)]);
    });

    return NextResponse.json(
      {
        ok: true,
        order: {
          id: order.id,
          orderNumber: order.orderNumber,
          status: order.status,
          paymentStatus: order.paymentStatus,
          totalCents: order.totalCents,
        },
      },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (savedReceiptPath) {
      if (!(error instanceof ApiError) || error.status >= 500) {
        await deleteStoredFile(savedReceiptPath);
      } else if (error.code === "errors.stock" || error.code === "errors.productUnavailable") {
        await deleteStoredFile(savedReceiptPath);
      } else {
        // Validation failures happen before saving, so any remaining path here
        // belongs to a failed order and should be removed.
        await deleteStoredFile(savedReceiptPath);
      }
    }
    return errorResponse(error);
  }
}
