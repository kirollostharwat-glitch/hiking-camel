import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth";
import { RATE_LIMITS } from "@/lib/constants";
import { listPromoCodes, createPromoCode } from "@/lib/repo";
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

export async function GET() {
  try {
    await requireApiAdmin();
    const promoCodes = listPromoCodes({ activeOnly: false });
    return NextResponse.json({ promoCodes }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    assertBodySizeLimit(request, "json");
    const admin = await requireApiAdmin();
    enforceRateLimit("admin-mutation", request, RATE_LIMITS.adminMutation, admin.id);

    const body = await parseJson<unknown>(request);
    const data = validate(promoCodeSchema, body);

    const promoCode = createPromoCode({
      code: data.code,
      discountType: data.discountType,
      discountValue: data.discountValue,
      isActive: data.isActive,
      expiresAt: data.expiresAt,
      maxUses: data.maxUses,
    });

    return NextResponse.json({ ok: true, promoCode }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}