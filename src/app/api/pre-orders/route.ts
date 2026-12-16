import { NextResponse, after } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { RATE_LIMITS } from "@/lib/constants";
import { logActivity } from "@/lib/db";
import { sendPreOrderAdminEmail } from "@/lib/email-templates";
import { createPreOrder, getProduct, getSettings, listPreOrdersByUser } from "@/lib/repo";
import {
  ApiError,
  assertBodySizeLimit,
  assertSameOrigin,
  enforceRateLimit,
  errorResponse,
  parseJson,
} from "@/lib/security";
import { preOrderSchema, validate } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await requireApiUser();
    return NextResponse.json(
      { ok: true, preOrders: await listPreOrdersByUser(user.id) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    assertBodySizeLimit(request, "json");
    const user = await requireApiUser();
    enforceRateLimit("preorder", request, RATE_LIMITS.preorder, user.id);

    const body = await parseJson<unknown>(request);
    const data = validate(preOrderSchema, body);

    const product =
      data.kind === "product" && data.productId ? await getProduct(data.productId) : null;
    if (data.kind === "product" && !product) {
      return errorResponse(
        new (await import("@/lib/security")).ApiError(404, "errors.notFound", {
          fields: { productId: "errors.notFound" },
        }),
      );
    }

    const preOrder = await createPreOrder({
      id: crypto.randomUUID(),
      userId: user.id,
      productId: product?.id ?? null,
      kind: data.kind,
      customerName: data.customerName,
      phone: data.phone,
      email: data.email,
      titleEn: product?.titleEn ?? null,
      titleAr: product?.titleAr ?? null,
      details: data.details,
      budgetCents:
        data.budget === undefined || Number.isNaN(data.budget)
          ? null
          : Math.round(data.budget * 100),
      language: data.language,
    });

    await logActivity(
      "preorder_submitted",
      `${data.kind === "product" ? "Pre-order" : "Custom gear request"} from ${data.email}`,
      user.email,
      "api",
    );

    after(async () => {
      const settings = await getSettings();
      await sendPreOrderAdminEmail(preOrder, settings);
    });

    return NextResponse.json(
      { ok: true, preOrder },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
