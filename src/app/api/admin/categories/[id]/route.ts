import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth";
import { RATE_LIMITS } from "@/lib/constants";
import { getCategory, updateCategory, deleteCategory, getProductCountByCategory } from "@/lib/repo";
import {
  ApiError,
  assertBodySizeLimit,
  assertSameOrigin,
  enforceRateLimit,
  errorResponse,
  parseJson,
} from "@/lib/security";
import { categorySchema, validate } from "@/lib/validation";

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
    const category = getCategory(id);
    if (!category) throw new ApiError(404, "errors.notFound");

    const body = await parseJson<unknown>(request);
    const data = validate(categorySchema, body);

    const updated = updateCategory(id, {
      slug: data.slug,
      nameEn: data.nameEn,
      nameAr: data.nameAr,
      descriptionEn: data.descriptionEn,
      descriptionAr: data.descriptionAr,
      sortOrder: data.sortOrder,
      active: data.active,
    });

    if (!updated) throw new ApiError(404, "errors.notFound");

    return NextResponse.json({ ok: true, category: updated }, { headers: { "Cache-Control": "no-store" } });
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
    const category = getCategory(id);
    if (!category) throw new ApiError(404, "errors.notFound");

    // Check if category has products
    const productCount = getProductCountByCategory(category.slug);
    if (productCount > 0) {
      throw new ApiError(400, "admin.categoryHasProducts", {
        fields: { category: `Cannot delete: ${productCount} product(s) use this category` },
      });
    }

    const deleted = deleteCategory(id);
    if (!deleted) throw new ApiError(404, "errors.notFound");

    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}