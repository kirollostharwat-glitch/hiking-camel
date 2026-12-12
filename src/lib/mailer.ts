import { logActivity } from "./repo";
import { BRAND } from "./constants";

type Attachment = {
  filename: string;
  content: Buffer;
  contentType?: string;
};

export type MailInput = {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  attachments?: Attachment[];
};

const RESEND_API_URL = "https://api.resend.com/emails";

function getResendApiKey(): string | null {
  // In Cloudflare, use RESEND_API_KEY from secrets
  // In local dev, use RESEND_API_KEY from .env
  return process.env.RESEND_API_KEY?.trim() || null;
}

function getFromEmail(): string | null {
  return process.env.EMAIL_FROM?.trim() || process.env.GMAIL_USER?.trim() || null;
}

export function isEmailConfigured(): boolean {
  return Boolean(getResendApiKey() && getFromEmail());
}

/**
 * Send email via Resend API (works in Cloudflare Workers and Node.js)
 * Falls back to console logging if not configured.
 */
export async function sendEmail(input: MailInput): Promise<boolean> {
  const to = input.to.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return false;

  const apiKey = getResendApiKey();
  const fromEmail = getFromEmail();

  if (!apiKey || !fromEmail) {
    console.info(`[hiking-camel] Email skipped (Resend not configured): "${input.subject}" -> ${to}`);
    return false;
  }

  const subject = input.subject.replace(/[\r\n]+/g, " ").slice(0, 200);

  try {
    const body: Record<string, unknown> = {
      from: `${BRAND.nameEn} <${fromEmail}>`,
      to,
      subject,
      html: input.html,
      text: input.text,
    };

    if (input.replyTo) {
      body.reply_to = input.replyTo;
    }

    if (input.attachments && input.attachments.length > 0) {
      body.attachments = input.attachments.map(a => ({
        filename: a.filename,
        content: a.content.toString("base64"),
        contentType: a.contentType || "application/octet-stream",
      }));
    }

    const response = await fetch(RESEND_API_URL, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const error = await response.text();
      console.error(`[hiking-camel] Resend API error: ${response.status} ${error}`);
      await logActivity("email_failed", `Resend API error: ${subject} (${response.status})`, null, null);
      return false;
    }

    return true;
  } catch (error) {
    console.error(`[hiking-camel] Email failed: "${subject}" -> ${to}`, error);
    await logActivity("email_failed", `Email delivery failed: ${subject}`, null, null);
    return false;
  }
}

/**
 * Legacy SMTP check - kept for admin UI compatibility
 * @deprecated Use isEmailConfigured() instead
 */
export function isSmtpConfigured(): boolean {
  return isEmailConfigured();
}