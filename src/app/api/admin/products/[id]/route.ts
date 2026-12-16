import { NextResponse, after } from "next/server";
import { requireApiAdmin } from "@/lib/auth";
import { RATE_LIMITS } from "@/lib/constants";
import { logActivity } from "@/lib/db";
import { deleteProduct, getProduct, updateProduct } from "@/lib/repo";
import { removeProductFromSheet, syncProductToSheet } from "@/lib/sheets";
import {
  ApiError,
  assertBodySizeLimit,
  assertSameOrigin,
  enforceRateLimit,
  errorResponse,
  parseJson,
} from "@/lib/security";
import { productSchema, validate, type ProductInput } from "@/lib/validation";
import type { CategorySlug } from "@/lib/types";

export const runtime = "nodejs";

function normaliseProduct(data: ProductInput) {
  const titleEn = data.titleEn || data.titleAr;
  const titleAr = data.titleAr || data.titleEn;
  if (!titleEn || !titleAr) throw new ApiError(400, "validation.title");
  return {
    titleEn,
    titleAr,
    descriptionEn: data.descriptionEn || data.descriptionAr,
    descriptionAr: data.descriptionAr || data.descriptionEn,
    priceCents: Math.round(data.price * 100),
    originalPriceCents: data.originalPrice !== undefined && data.originalPrice !== null ? Math.round(data.originalPrice * 100) : null,
    discountPriceCents: data.discountPrice !== undefined && data.discountPrice !== null ? Math.round(data.discountPrice * 100) : null,
    stock: data.stock,
    lowStockThreshold: data.lowStockThreshold !== undefined && data.lowStockThreshold !== null ? data.lowStockThreshold : null,
    category: data.category as CategorySlug,
    imageUrl: data.imageUrl || "/brand/logo-emblem.jpg",
    active: data.active ?? true,
    preorderEnabled: data.preorderEnabled ?? false,
    specWeightEn: data.specWeightEn,
    specWeightAr: data.specWeightAr,
    specCapacityEn: data.specCapacityEn,
    specCapacityAr: data.specCapacityAr,
    specWaterproofEn: data.specWaterproofEn,
    specWaterproofAr: data.specWaterproofAr,
    specMaterialEn: data.specMaterialEn,
    specMaterialAr: data.specMaterialAr,
    specSizeNotesEn: data.specSizeNotesEn,
    specSizeNotesAr: data.specSizeNotesAr,
    discountType: "none" as const,
    discountValue: 0,
    discountStartsAt: null,
    discountEndsAt: null,
  };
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
    enforceRateLimit("admin-mutation", request, RATE_LIMITS.adminMutation, admin.id);

    if (!await getProduct(id)) throw new ApiError(404, "errors.notFound");

    const body = await parseJson<unknown>(request);
    const data = validate(productSchema, body);
    const product = await updateProduct(id, normaliseProduct(data));
    if (!product) throw new ApiError(404, "errors.notFound");

    await logActivity(
      "product_updated",
      `Product updated: ${product.titleEn}`,
      admin.email,
      "api",
    );
    after(async () => {
      await syncProductToSheet(product);
    });

    return NextResponse.json({ ok: true, product }, { headers: { "Cache-Control": "no-store" } });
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
    const { id } = await context.params;
    enforceRateLimit("admin-mutation", request, RATE_LIMITS.adminMutation, admin.id);

    const product = await getProduct(id);
    if (!product) throw new ApiError(404, "errors.notFound");

    await deleteProduct(id);
    await logActivity(
      "product_deleted",
      `Product deleted: ${product.titleEn}`,
      admin.email,
      "api",
    );
    after(async () => {
      await removeProductFromSheet(id);
    });

    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}
