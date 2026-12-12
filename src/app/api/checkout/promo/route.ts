import { NextResponse } from "next/server";
import { getSettings, getPromoCodeByCode, listProducts } from "@/lib/repo";
import {
  ApiError,
  assertBodySizeLimit,
  assertSameOrigin,
  errorResponse,
  parseJson,
} from "@/lib/security";
import type { Language } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    assertBodySizeLimit(request, "json");
    const body = await parseJson<unknown>(request);
    const { code, subtotal, language } = body as {
      code?: string;
      subtotal: number;
      language: Language;
    };

    if (!code || !code.trim()) {
      throw new ApiError(400, "checkout.promoInvalid");
    }

    const normalizedCode = code.trim().toUpperCase();
    const settings = await getSettings();

    if (!settings.promoCodeEnabled) {
      throw new ApiError(400, "checkout.promoInvalid");
    }

    const promoCode = await getPromoCodeByCode(normalizedCode);
    if (!promoCode) {
      throw new ApiError(400, "checkout.promoInvalid");
    }

    if (!promoCode.isActive) {
      throw new ApiError(400, "checkout.promoInvalid");
    }

    if (promoCode.expiresAt && new Date(promoCode.expiresAt) < new Date()) {
      throw new ApiError(400, "checkout.promoInvalid");
    }

    if (promoCode.maxUses !== null && promoCode.maxUses !== undefined && promoCode.usedCount >= promoCode.maxUses) {
      throw new ApiError(400, "checkout.promoInvalid");
    }

    // Calculate discount
    let discountCents = 0;
    if (promoCode.discountType === "percentage") {
      discountCents = Math.round((subtotal * promoCode.discountValue) / 100);
    } else {
      discountCents = promoCode.discountValue * 100; // discountValue is in EGP
    }

    // Cap discount at subtotal
    if (discountCents > subtotal) {
      discountCents = subtotal;
    }

    return NextResponse.json(
      { code: promoCode.code, discountCents, discountType: promoCode.discountType, discountValue: promoCode.discountValue },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}