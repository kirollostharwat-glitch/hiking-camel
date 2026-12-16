import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth";
import { RATE_LIMITS } from "@/lib/constants";
import { logActivityWithContext } from "@/lib/repo";
import { getSettings, saveSetting } from "@/lib/repo";
import {
  ApiError,
  assertBodySizeLimit,
  assertSameOrigin,
  enforceRateLimit,
  errorResponse,
  parseJson,
} from "@/lib/security";
import { settingsSchema, validate } from "@/lib/validation";

export const runtime = "nodejs";

export async function PATCH(request: Request) {
  try {
    assertSameOrigin(request);
    assertBodySizeLimit(request, "json");
    const admin = await requireApiAdmin();
    enforceRateLimit("admin-settings", request, RATE_LIMITS.adminMutation, admin.id);

    const body = await parseJson<unknown>(request);
    const data = validate(settingsSchema, body);

    await saveSetting("instapay_ipa", data.instapayIpa);
    await saveSetting("instapay_phone", data.instapayPhone);
    await saveSetting("support_email", data.supportEmail);
    await saveSetting("instagram_url", data.instagramUrl.replace(/\/$/, ""));
    await saveSetting("shipping_fee_cents", String(Math.round(data.shippingFee * 100)));
    await saveSetting("low_stock_threshold", String(data.lowStockThreshold));
    await saveSetting("pickup_enabled", data.pickupEnabled ? "1" : "0");
    await saveSetting("pickup_location_en", data.pickupLocationEn);
    await saveSetting("pickup_location_ar", data.pickupLocationAr);
    await saveSetting("pickup_hours_en", data.pickupHoursEn);
    await saveSetting("pickup_hours_ar", data.pickupHoursAr);
    await saveSetting("whatsapp_number", data.whatsappNumber);
    await saveSetting("announcement_enabled", data.announcementEnabled ? "1" : "0");
    await saveSetting("announcement_text_en", data.announcementTextEn ?? "");
    await saveSetting("announcement_text_ar", data.announcementTextAr ?? "");
    await saveSetting("announcement_link", data.announcementLink ?? "");
    await saveSetting("announcement_style", data.announcementStyle ?? "bar");
    await saveSetting("announcement_bg_color", data.announcementBgColor ?? "#4A6B3A");
    await saveSetting("announcement_text_color", data.announcementTextColor ?? "#F5F0E1");
    await saveSetting("promo_code_enabled", data.promoCodeEnabled ? "1" : "0");

    await logActivityWithContext(
      "settings_updated",
      "Payment and store settings updated",
      admin.email,
      "api",
    );

    return NextResponse.json(
      { ok: true, settings: await getSettings() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
