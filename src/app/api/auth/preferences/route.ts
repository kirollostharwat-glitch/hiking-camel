import { NextResponse } from "next/server";
import { attachLanguageCookie, requireApiUser } from "@/lib/auth";
import { updateUserLanguage } from "@/lib/repo";
import {
  ApiError,
  assertBodySizeLimit,
  assertSameOrigin,
  errorResponse,
  enforceRateLimit,
  parseJson,
} from "@/lib/security";
import { RATE_LIMITS } from "@/lib/constants";
import { preferencesSchema, validate } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    assertBodySizeLimit(request, "json");
    const user = await requireApiUser();
    enforceRateLimit("preferences", request, RATE_LIMITS.adminMutation, user.id);
    const body = await parseJson<unknown>(request);
    const data = validate(preferencesSchema, body);

    if (user.language !== data.language) {
      await updateUserLanguage(user.id, data.language);
    }

    const response = NextResponse.json(
      { ok: true, language: data.language },
      { headers: { "Cache-Control": "no-store" } },
    );
    attachLanguageCookie(response, data.language);
    return response;
  } catch (error) {
    return errorResponse(error);
  }
}
