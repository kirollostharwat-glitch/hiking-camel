import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { AI_LIMITS, RATE_LIMITS } from "@/lib/constants";
import { respondToChat } from "@/lib/ai";
import { getSettings } from "@/lib/repo";
import {
  ApiError,
  assertBodySizeLimit,
  assertSameOrigin,
  enforceRateLimit,
  errorResponse,
  parseJson,
} from "@/lib/security";
import { chatSchema, validate } from "@/lib/validation";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    assertBodySizeLimit(request, "json");
    const user = await getSessionUser();
    enforceRateLimit("chat", request, RATE_LIMITS.chat, user?.id);

    const body = await parseJson<unknown>(request);
    const data = validate(chatSchema, body);

    const last = data.messages[data.messages.length - 1];
    if (!last || last.role !== "user") {
      throw new ApiError(400, "errors.invalidRequest", {
        fields: { messages: "validation.required" },
      });
    }

    const settings = await getSettings();
    const { reply, source } = await respondToChat(
      data.messages.slice(-AI_LIMITS.maxMessages),
      settings,
      data.language,
    );

    return NextResponse.json(
      { reply, source },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
