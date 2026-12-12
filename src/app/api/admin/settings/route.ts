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

    saveSetting("instapay_ipa", data.instapayIpa);
    saveSetting("instapay_phone", data.instapayPhone);
    saveSetting("support_email", data.supportEmail);
    saveSetting("instagram_url", data.instagramUrl.replace(/\/$/, ""));
    saveSetting("shipping_fee_cents", String(Math.round(data.shippingFee * 100)));
    saveSetting("low_stock_threshold", String(data.lowStockThreshold));
    saveSetting("pickup_enabled", data.pickupEnabled ? "1" : "0");
    saveSetting("pickup_location_en", data.pickupLocationEn);
    saveSetting("pickup_location_ar", data.pickupLocationAr);
    saveSetting("pickup_hours_en", data.pickupHoursEn);
    saveSetting("pickup_hours_ar", data.pickupHoursAr);
    saveSetting("whatsapp_number", data.whatsappNumber);
    saveSetting("announcement_enabled", data.announcementEnabled ? "1" : "0");
    saveSetting("announcement_text_en", data.announcementTextEn ?? "");
    saveSetting("announcement_text_ar", data.announcementTextAr ?? "");
    saveSetting("announcement_link", data.announcementLink ?? "");
    saveSetting("announcement_style", data.announcementStyle ?? "bar");
    saveSetting("announcement_bg_color", data.announcementBgColor ?? "#4A6B3A");
    saveSetting("announcement_text_color", data.announcementTextColor ?? "#F5F0E1");
    saveSetting("promo_code_enabled", data.promoCodeEnabled ? "1" : "0");

    logActivityWithContext(
      "settings_updated",
      "Payment and store settings updated",
      admin.email,
      "api",
    );

    return NextResponse.json(
      { ok: true, settings: getSettings() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
