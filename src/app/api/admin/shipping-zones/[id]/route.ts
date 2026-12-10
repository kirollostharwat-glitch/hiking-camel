import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth";
import { RATE_LIMITS } from "@/lib/constants";
import { logActivity } from "@/lib/db";
import { deleteShippingZone, getShippingZone, updateShippingZone } from "@/lib/repo";
import {
  ApiError,
  assertBodySizeLimit,
  assertSameOrigin,
  enforceRateLimit,
  errorResponse,
  parseJson,
} from "@/lib/security";
import { shippingZoneSchema, validate } from "@/lib/validation";

export const runtime = "nodejs";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    assertBodySizeLimit(request, "json");
    const admin = await requireApiAdmin();
    const { id } = await context.params;
    enforceRateLimit("admin-shipping-zone", request, RATE_LIMITS.adminMutation, admin.id);

    if (!getShippingZone(id)) throw new ApiError(404, "errors.notFound");

    const body = await parseJson<unknown>(request);
    const data = validate(shippingZoneSchema, body);
    const zone = updateShippingZone(id, {
      nameEn: data.nameEn,
      nameAr: data.nameAr,
      feeCents: Math.round(data.fee * 100),
      active: data.active,
      sortOrder: data.sortOrder,
    });
    if (!zone) throw new ApiError(404, "errors.notFound");

    logActivity(
      "shipping_zone_updated",
      `Shipping zone updated: ${zone.nameEn} — ${zone.feeCents / 100} EGP`,
      { id: admin.id, email: admin.email },
    );

    return NextResponse.json(
      { ok: true, zone },
      { headers: { "Cache-Control": "no-store" } },
    );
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
    enforceRateLimit("admin-shipping-zone", request, RATE_LIMITS.adminMutation, admin.id);

    const zone = getShippingZone(id);
    if (!zone) throw new ApiError(404, "errors.notFound");
    deleteShippingZone(id);

    logActivity("shipping_zone_deleted", `Shipping zone deleted: ${zone.nameEn}`, {
      id: admin.id,
      email: admin.email,
    });

    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}
