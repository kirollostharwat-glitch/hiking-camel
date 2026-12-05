import { buildWorkbookBuffer, backupFilename } from "@/lib/excel";
import { getSettings } from "@/lib/repo";
import { createVerifiedBackup, getBackupDir } from "@/lib/backup";
import { errorResponse, safeEqual } from "@/lib/security";
import { sendEmail } from "@/lib/mailer";
import { escapeHtml } from "@/lib/security";
import fs from "node:fs";
import path from "node:path";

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

    const settings = getSettings();

    // Create verified SQLite backup
    const backupResult = await createVerifiedBackup();

    // Build Excel workbook
    const excelBuffer = await buildWorkbookBuffer();
    const excelFilename = backupFilename();
    const dateLabel = excelFilename.replace("hiking-camel-backup-", "").replace(".xlsx", "");

    // Prepare attachments: both .db and .xlsx
    const dbBuffer = fs.readFileSync(backupResult.path);
    const attachments = [
      {
        filename: backupResult.filename,
        content: dbBuffer,
        contentType: "application/x-sqlite3",
      },
      {
        filename: excelFilename,
        content: excelBuffer,
        contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      },
    ];

    // Send email with both attachments
    const emailSent = await sendDailyBackupEmailWithAttachments(attachments, dateLabel, settings, backupResult);

    return Response.json(
      {
        ok: true,
        emailSent,
        backup: {
          filename: backupResult.filename,
          sizeBytes: backupResult.sizeBytes,
          productsCount: backupResult.productsCount,
          ordersCount: backupResult.ordersCount,
          usersCount: backupResult.usersCount,
          integrityCheck: backupResult.integrityCheck,
        },
        excel: {
          filename: excelFilename,
          sizeBytes: excelBuffer.length,
        },
        generatedAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}

async function sendDailyBackupEmailWithAttachments(
  attachments: Array<{ filename: string; content: Buffer; contentType: string }>,
  dateLabel: string,
  settings: ReturnType<typeof getSettings>,
  backupResult: { filename: string; sizeBytes: number; productsCount: number; ordersCount: number; usersCount: number; integrityCheck: string },
): Promise<boolean> {
  const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Hiking Camel Daily Backup</title></head>
<body style="margin:0;padding:0;background:#F7F4EC;font-family:Helvetica,Arial,sans-serif;color:#1E2418;">
<div style="display:none;font-size:1px;color:#F7F4EC;max-height:0;overflow:hidden;">Your scheduled store backup is attached.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F7F4EC;padding:28px 12px;">
<tr><td align="center">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#FFFFFF;border-radius:18px;overflow:hidden;border:1px solid #E8E1D2;">
    <tr>
      <td style="background:#3A462B;padding:26px 30px;" align="left">
        <div style="font-size:12px;letter-spacing:4px;color:#C29B6B;font-weight:bold;">HIKING CAMEL</div>
        <div style="font-size:22px;color:#F7F4EC;font-weight:bold;margin-top:4px;">Daily Store Backup</div>
        <div style="font-size:12px;color:#D7CFBE;margin-top:5px;">Gear for Every Adventure</div>
      </td>
    </tr>
    <tr><td style="padding:30px 30px 10px;" align="left">
      <p style="margin:0 0 16px;font-size:15px;line-height:1.75;color:#1E2418;">The automated daily backup for ${escapeHtml(dateLabel)} has completed successfully.</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F7F4EC;border-radius:14px;padding:16px 18px;margin:14px 0;">
        <tr><td style="font-size:13px;color:#6B6F61;width:42%;vertical-align:top;">Backup File</td><td style="font-size:13px;color:#1E2418;font-weight:bold;vertical-align:top;">${escapeHtml(backupResult.filename)}</td></tr>
        <tr><td style="font-size:13px;color:#6B6F61;">Size</td><td style="font-size:13px;color:#1E2418;font-weight:bold;">${(backupResult.sizeBytes / 1024 / 1024).toFixed(2)} MB</td></tr>
        <tr><td style="font-size:13px;color:#6B6F61;">Products</td><td style="font-size:13px;color:#1E2418;font-weight:bold;">${backupResult.productsCount}</td></tr>
        <tr><td style="font-size:13px;color:#6B6F61;">Orders</td><td style="font-size:13px;color:#1E2418;font-weight:bold;">${backupResult.ordersCount}</td></tr>
        <tr><td style="font-size:13px;color:#6B6F61;">Users</td><td style="font-size:13px;color:#1E2418;font-weight:bold;">${backupResult.usersCount}</td></tr>
        <tr><td style="font-size:13px;color:#6B6F61;">Integrity</td><td style="font-size:13px;color:#2F6B45;font-weight:bold;">${escapeHtml(backupResult.integrityCheck)}</td></tr>
      </table>
      <p style="font-size:13px;line-height:1.8;color:#6B6F61;">Both the SQLite database snapshot (.db) and Excel workbook (.xlsx) are attached.</p>
    </td></tr>
    <tr><td style="padding:18px 30px 30px;" align="left">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #EFE9DB;padding-top:18px;">
        <tr><td style="font-size:12px;line-height:1.8;color:#6B6F61;">
          Questions? We're happy to help.<br>
          <a href="mailto:${escapeHtml(settings.supportEmail)}" style="color:#3A462B;">${escapeHtml(settings.supportEmail)}</a>
          &nbsp;·&nbsp;
          <a href="${escapeHtml("https://instagram.com/hikingcameleg")}" style="color:#8D673A;">@hikingcameleg</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
  <div style="max-width:600px;font-size:11px;color:#8A8C80;padding-top:14px;" align="center">
    © ${new Date().getFullYear()} Hiking Camel · Cairo, Egypt
  </div>
</td></tr>
</table>
</body></html>`;

  return sendEmail({
    to: settings.supportEmail,
    subject: `Hiking Camel daily backup — ${dateLabel}`,
    html,
    text: `Hiking Camel daily backup for ${dateLabel}. SQLite: ${backupResult.filename} (${(backupResult.sizeBytes / 1024 / 1024).toFixed(2)} MB, ${backupResult.productsCount} products, ${backupResult.ordersCount} orders, ${backupResult.usersCount} users, integrity: ${backupResult.integrityCheck}). Excel: ${dateLabel}.xlsx. See attachments.`,
    attachments,
  });
}