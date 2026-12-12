import { getSettings } from "@/lib/repo";
import { createAndEmailBackup } from "@/lib/backup-cloudflare";
import { getCloudflareEnv } from "@/lib/cloudflare-env";
import { errorResponse, safeEqual } from "@/lib/security";
import { escapeHtml } from "@/lib/security";
import type { StoreSettings } from "@/lib/types";

// No Node.js runtime - Cloudflare Workers only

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

    const settings = await getSettings();

    // Get Cloudflare environment
    const env = getCloudflareEnv();

    // Create and email backup (includes SQL dump + Excel)
    await createAndEmailBackup(env, async (emailInput) => {
      const { sendEmail } = await import("@/lib/mailer");
      // Convert base64 attachments to Buffer for Resend
      const mailInput = {
        ...emailInput,
        attachments: emailInput.attachments?.map((att) => ({
          ...att,
          content: Buffer.from(att.content, "base64"),
        })),
      };
      return sendEmail(mailInput);
    });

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