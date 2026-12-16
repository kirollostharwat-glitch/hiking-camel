import { NextResponse } from "next/server";
import { requireApiManagerOrOwner } from "@/lib/auth";
import { RATE_LIMITS } from "@/lib/constants";
import { logActivityWithContext } from "@/lib/repo";
import { getAllStoreControls, setStoreControl } from "@/lib/repo";
import {
  ApiError,
  assertBodySizeLimit,
  assertSameOrigin,
  enforceRateLimit,
  errorResponse,
  getClientIp,
  parseJson,
} from "@/lib/security";
import { z } from "zod";

export const runtime = "nodejs";

const controlsUpdateSchema = z.object({
  maintenance_mode: z.boolean().optional(),
  maintenance_message_en: z.string().max(500).optional(),
  maintenance_message_ar: z.string().max(500).optional(),
  instapay_enabled: z.boolean().optional(),
  cod_enabled: z.boolean().optional(),
});

export async function GET() {
  try {
    await requireApiManagerOrOwner();
    const controls = await getAllStoreControls();
    return NextResponse.json({ controls }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    assertSameOrigin(request);
    assertBodySizeLimit(request, "json");
    const admin = await requireApiManagerOrOwner();
    enforceRateLimit("admin-controls", request, RATE_LIMITS.adminMutation, admin.id);

    const body = await parseJson<unknown>(request);
    const data = controlsUpdateSchema.parse(body);

    const current = await getAllStoreControls();
    const currentMap = new Map(current.map((c) => [c.key, c]));

    const changes: string[] = [];

    if (data.maintenance_mode !== undefined) {
      const prev = currentMap.get("maintenance_mode")?.value === "1";
      if (prev !== data.maintenance_mode) {
        await setStoreControl("maintenance_mode", data.maintenance_mode ? "1" : "0", admin.email);
        changes.push(`Maintenance mode: ${prev ? "on" : "off"} → ${data.maintenance_mode ? "on" : "off"}`);
      }
    }
    if (data.maintenance_message_en !== undefined) {
      const prev = currentMap.get("maintenance_message_en")?.value ?? "";
      if (prev !== data.maintenance_message_en) {
        await setStoreControl("maintenance_message_en", data.maintenance_message_en, admin.email);
        changes.push("Maintenance message (EN) updated");
      }
    }
    if (data.maintenance_message_ar !== undefined) {
      const prev = currentMap.get("maintenance_message_ar")?.value ?? "";
      if (prev !== data.maintenance_message_ar) {
        await setStoreControl("maintenance_message_ar", data.maintenance_message_ar, admin.email);
        changes.push("Maintenance message (AR) updated");
      }
    }
    if (data.instapay_enabled !== undefined) {
      const prev = currentMap.get("instapay_enabled")?.value === "1";
      if (prev !== data.instapay_enabled) {
        await setStoreControl("instapay_enabled", data.instapay_enabled ? "1" : "0", admin.email);
        changes.push(`InstaPay: ${prev ? "enabled" : "disabled"} → ${data.instapay_enabled ? "enabled" : "disabled"}`);
      }
    }
    if (data.cod_enabled !== undefined) {
      const prev = currentMap.get("cod_enabled")?.value === "1";
      if (prev !== data.cod_enabled) {
        await setStoreControl("cod_enabled", data.cod_enabled ? "1" : "0", admin.email);
        changes.push(`Cash on Delivery: ${prev ? "enabled" : "disabled"} → ${data.cod_enabled ? "enabled" : "disabled"}`);
      }
    }

    if (changes.length > 0) {
      await logActivityWithContext(
        "store_controls_updated",
        changes.join("; "),
        admin.email,
        getClientIp(request),
      );
    }

    const updated = await getAllStoreControls();
    return NextResponse.json({ ok: true, controls: updated }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}