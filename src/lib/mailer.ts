import nodemailer, { type Transporter } from "nodemailer";
import { logActivity } from "./db";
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

const globalForMailer = globalThis as unknown as { __hcTransporter?: Transporter };

export function isEmailConfigured(): boolean {
  return Boolean(process.env.GMAIL_USER?.trim() && process.env.GMAIL_APP_PASSWORD?.trim());
}

function getTransporter(): Transporter | null {
  if (!isEmailConfigured()) return null;
  if (globalForMailer.__hcTransporter) return globalForMailer.__hcTransporter;

  const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: {
      user: process.env.GMAIL_USER!.trim(),
      pass: process.env.GMAIL_APP_PASSWORD!.trim(),
    },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
    pool: true,
    maxConnections: 2,
    maxMessages: 50,
  });

  globalForMailer.__hcTransporter = transporter;
  return transporter;
}

/**
 * Every email is best-effort: a Gmail outage must never break a signup or an
 * order. Failures are logged to the admin activity feed instead of thrown.
 */
export async function sendEmail(input: MailInput): Promise<boolean> {
  const to = input.to.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return false;

  const transporter = getTransporter();
  if (!transporter) {
    console.info(`[hiking-camel] Email skipped (SMTP not configured): "${input.subject}" -> ${to}`);
    return false;
  }

  const subject = input.subject.replace(/[\r\n]+/g, " ").slice(0, 200);
  const fromUser = process.env.GMAIL_USER!.trim();
  const fromName = BRAND.nameEn;

  try {
    await transporter.sendMail({
      from: `"${fromName}" <${fromUser}>`,
      to,
      subject,
      html: input.html,
      text: input.text,
      replyTo: input.replyTo,
      attachments: input.attachments,
      headers: { "X-Entity-Ref-ID": crypto.randomUUID() },
    });
    return true;
  } catch (error) {
    console.error(`[hiking-camel] Email failed: "${subject}" -> ${to}`, error);
    logActivity("email_failed", `Email delivery failed: ${subject}`);
    return false;
  }
}
