import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth";
import { RATE_LIMITS } from "@/lib/constants";
import { logActivity } from "@/lib/db";
import { createShippingZone, listShippingZones } from "@/lib/repo";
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

export async function GET() {
  try {
    await requireApiAdmin();
    return NextResponse.json(
      { zones: listShippingZones() },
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
    const admin = await requireApiAdmin();
    enforceRateLimit("admin-shipping-zone", request, RATE_LIMITS.adminMutation, admin.id);

    const body = await parseJson<unknown>(request);
    const data = validate(shippingZoneSchema, body);
    const zone = await createShippingZone({
      nameEn: data.nameEn,
      nameAr: data.nameAr,
      code: data.nameEn.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""),
      feeCents: Math.round(data.fee * 100),
      active: data.active,
      sortOrder: data.sortOrder,
    });

    logActivity(
      "shipping_zone_created",
      `Shipping zone created: ${zone.nameEn} — ${zone.feeCents / 100} EGP`,
      admin.email,
      "api",
    );

    return NextResponse.json(
      { ok: true, zone },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
