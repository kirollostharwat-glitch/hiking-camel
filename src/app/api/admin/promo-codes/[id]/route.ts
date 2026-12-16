import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth";
import { RATE_LIMITS } from "@/lib/constants";
import { getPromoCode, updatePromoCode, deletePromoCode } from "@/lib/repo";
import {
  ApiError,
  assertBodySizeLimit,
  assertSameOrigin,
  enforceRateLimit,
  errorResponse,
  parseJson,
} from "@/lib/security";
import { promoCodeSchema, validate } from "@/lib/validation";

export const runtime = "nodejs";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    assertBodySizeLimit(request, "json");
    const admin = await requireApiAdmin();
    enforceRateLimit("admin-mutation", request, RATE_LIMITS.adminMutation, admin.id);

    const { id } = await context.params;
    const promoCode = await getPromoCode(id);
    if (!promoCode) throw new ApiError(404, "errors.notFound");

    const body = await parseJson<unknown>(request);
    const data = validate(promoCodeSchema, body);

    const updated = await updatePromoCode(id, {
      code: data.code,
      discountType: data.discountType,
      discountValue: data.discountValue,
      active: data.isActive,
      endsAt: data.expiresAt ?? null,
      maxUses: data.maxUses,
    });

    if (!updated) throw new ApiError(404, "errors.notFound");

    return NextResponse.json({ ok: true, promoCode: updated }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    assertBodySizeLimit(request, "json");
    const admin = await requireApiAdmin();
    enforceRateLimit("admin-mutation", request, RATE_LIMITS.adminMutation, admin.id);

    const { id } = await context.params;
    const promoCode = await getPromoCode(id);
    if (!promoCode) throw new ApiError(404, "errors.notFound");

    const deleted = await deletePromoCode(id);
    if (!deleted) throw new ApiError(404, "errors.notFound");

    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}