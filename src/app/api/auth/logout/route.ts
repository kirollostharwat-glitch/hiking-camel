import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth";
import { assertBodySizeLimit, assertSameOrigin, errorResponse } from "@/lib/security";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    assertBodySizeLimit(request, "json");
    const response = NextResponse.json(
      { ok: true },
      { headers: { "Cache-Control": "no-store" } },
    );
    clearSessionCookie(response);
    return response;
  } catch (error) {
    return errorResponse(error);
  }
}
