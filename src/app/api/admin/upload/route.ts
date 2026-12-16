import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth";
import { RATE_LIMITS } from "@/lib/constants";
import { logActivity } from "@/lib/repo";
import { saveProductImage } from "@/lib/storage";
import {
  ApiError,
  assertBodySizeLimit,
  assertSameOrigin,
  enforceRateLimit,
  errorResponse,
  BODY_SIZE_LIMITS,
} from "@/lib/security";

export const runtime = "nodejs";

const MAX_FORM_BYTES = BODY_SIZE_LIMITS.form;

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    assertBodySizeLimit(request, "form");
    const admin = await requireApiAdmin();
    enforceRateLimit("upload", request, RATE_LIMITS.upload, admin.id);

    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      throw new ApiError(400, "errors.invalidRequest");
    }

    const file = form.get("file");
    if (typeof File === "undefined" || !(file instanceof File)) {
      throw new ApiError(400, "validation.fileRequired");
    }

    const saved = await saveProductImage(file);
    await logActivity(
      "product_image_uploaded",
      `Product image uploaded: ${saved.path}`,
      admin.email,
      "api",
    );

    return NextResponse.json(
      { ok: true, url: saved.url },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
