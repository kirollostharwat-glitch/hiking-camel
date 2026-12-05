import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth";
import { RATE_LIMITS } from "@/lib/constants";
import { logActivity } from "@/lib/db";
import { saveProductImage } from "@/lib/storage";
import {
  ApiError,
  assertSameOrigin,
  enforceRateLimit,
  errorResponse,
} from "@/lib/security";

export const runtime = "nodejs";

const MAX_FORM_BYTES = 6 * 1024 * 1024;

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const admin = await requireApiAdmin();
    enforceRateLimit("upload", request, RATE_LIMITS.upload, admin.id);

    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (Number.isFinite(contentLength) && contentLength > MAX_FORM_BYTES) {
      throw new ApiError(413, "validation.fileSize");
    }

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
    logActivity("product_image_uploaded", `Product image uploaded: ${saved.path}`, {
      id: admin.id,
      email: admin.email,
    });

    return NextResponse.json(
      { ok: true, url: saved.url },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
