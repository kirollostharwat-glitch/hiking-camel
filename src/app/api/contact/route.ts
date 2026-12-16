import { NextResponse, after } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { RATE_LIMITS } from "@/lib/constants";
import { logActivity } from "@/lib/db";
import { sendContactEmail } from "@/lib/email-templates";
import { createContactMessage, getSettings, markContactEmailSent } from "@/lib/repo";
import {
  ApiError,
  assertBodySizeLimit,
  assertSameOrigin,
  enforceRateLimit,
  errorResponse,
  parseJson,
} from "@/lib/security";
import { contactSchema, validate } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    assertBodySizeLimit(request, "json");
    const user = await getSessionUser();
    enforceRateLimit("contact", request, RATE_LIMITS.contact, user?.id);

    const body = await parseJson<unknown>(request);
    const data = validate(contactSchema, body);
    const settings = await getSettings();

    const message = await createContactMessage({
      id: crypto.randomUUID(),
      name: data.name,
      email: data.email,
      message: data.message,
      language: data.language,
    });

    await logActivity(
      "contact_message",
      `Support message from ${data.email}`,
      user?.email ?? "anonymous",
      "api",
    );

    after(async () => {
      const sent = await sendContactEmail({
        name: data.name,
        email: data.email,
        message: data.message,
        language: data.language,
        settings,
      });
      if (sent) await markContactEmailSent(message.id);
    });

    return NextResponse.json(
      { ok: true },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
