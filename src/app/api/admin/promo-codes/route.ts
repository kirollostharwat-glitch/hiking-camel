import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth";
import { RATE_LIMITS } from "@/lib/constants";
import { listPromoCodes, createPromoCode } from "@/lib/repo";
import { now } from "@/lib/db";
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
    const promoCodes = await listPromoCodes();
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

    const promoCode = await createPromoCode({
      id: crypto.randomUUID(),
      code: data.code,
      discountType: data.discountType,
      discountValue: data.discountValue,
      active: data.isActive,
      endsAt: data.expiresAt ?? null,
      maxUses: data.maxUses ?? null,
    });

    return NextResponse.json({ ok: true, promoCode }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}