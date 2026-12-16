import { getSettings } from "@/lib/repo";
import { createAndEmailBackup } from "@/lib/backup-cloudflare";
import { getCloudflareEnv, hasCloudflareEnv } from "@/lib/cloudflare-env";
import { sendEmail } from "@/lib/mailer";
import { errorResponse, safeEqual } from "@/lib/security";
import type { StoreSettings } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 120;

function authorised(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const url = new URL(request.url);
  const querySecret = url.searchParams.get("secret") ?? "";
  const authHeader = request.headers.get("authorization") ?? "";
  const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  return (
    (querySecret.length > 0 && safeEqual(querySecret, secret)) ||
    (bearer.length > 0 && safeEqual(bearer, secret))
  );
}

export async function GET(request: Request) {
  try {
    if (!process.env.CRON_SECRET?.trim()) {
      return Response.json({ error: "CRON_SECRET is not configured" }, { status: 503 });
    }
    if (!authorised(request)) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!hasCloudflareEnv()) {
      return Response.json(
        { error: "Backups require Cloudflare R2 bindings" },
        { status: 503 },
      );
    }

    // Create a CSV backup, store it in R2 and email it.
    await createAndEmailBackup(getCloudflareEnv(), async (input) =>
      sendEmail({
        to: input.to,
        subject: input.subject,
        html: input.html,
        text: input.text,
        attachments: input.attachments?.map((attachment) => ({
          filename: attachment.filename,
          content: Buffer.from(attachment.content, "base64"),
          contentType: attachment.contentType,
        })),
      }),
    );

    return Response.json(
      {
        ok: true,
        message: "Backup created and emailed successfully",
        generatedAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
