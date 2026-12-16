import { NextResponse, after } from "next/server";
import { requireApiAdmin } from "@/lib/auth";
import { RATE_LIMITS } from "@/lib/constants";
import { logActivity } from "@/lib/db";
import { createProduct, listProducts } from "@/lib/repo";
import { syncProductToSheet } from "@/lib/sheets";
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
  const descriptionEn = data.descriptionEn || data.descriptionAr;
  const descriptionAr = data.descriptionAr || data.descriptionEn;

  // Generate slug from titleEn
  const slug = titleEn.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  const id = data.id || crypto.randomUUID();

  return {
    id,
    slug,
    titleEn,
    titleAr,
    descriptionEn,
    descriptionAr,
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

export async function GET(request: Request) {
  try {
    await requireApiAdmin();
    const { searchParams } = new URL(request.url);
    if (searchParams.get("list") === "1") {
      const products = (await listProducts()).map((p) => ({
        id: p.id,
        titleEn: p.titleEn,
        titleAr: p.titleAr,
        priceCents: p.priceCents,
        stock: p.stock,
      }));
      return NextResponse.json({ products }, { headers: { "Cache-Control": "no-store" } });
    }
    return NextResponse.json({ products: await listProducts() }, { headers: { "Cache-Control": "no-store" } });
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
    const data = validate(productSchema, body);
    const product = await createProduct(normaliseProduct(data));

    await logActivity(
      "product_created",
      `Product created: ${product.titleEn}`,
      admin.email,
      "api",
    );
    after(async () => {
      await syncProductToSheet(product);
    });

    return NextResponse.json({ ok: true, product }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}
