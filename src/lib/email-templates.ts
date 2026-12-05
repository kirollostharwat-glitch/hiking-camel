import { BRAND } from "./constants";
import { sendEmail } from "./mailer";
import { readPrivateFile, buildReceiptReviewUrl } from "./storage";
import { escapeHtml, getAppUrl } from "./security";
import { formatDate, formatEGP, localizedDescription, localizedTitle } from "./format";
import {
  fulfillmentMethodLabel,
  orderStatusLabel,
  paymentMethodLabel,
  paymentStatusLabel,
  preOrderStatusLabel,
} from "./labels";
import type {
  Language,
  Order,
  OrderStatus,
  PreOrder,
  StoreSettings,
  User,
} from "./types";

type Copy = { en: string; ar: string };

const t = (language: Language, en: string, ar: string) => (language === "ar" ? ar : en);
const e = (value: string | null | undefined) => escapeHtml(value ?? "");

function emailFrame(options: {
  language: Language;
  preheader: string;
  heading: string;
  intro: string;
  body: string;
  settings: StoreSettings;
}): string {
  const dir = options.language === "ar" ? "rtl" : "ltr";
  const align = options.language === "ar" ? "right" : "left";
  const font =
    options.language === "ar"
      ? "Tahoma, Arial, Helvetica, sans-serif"
      : "Helvetica, Arial, sans-serif";
  const appUrl = getAppUrl();

  return `<!doctype html>
<html lang="${options.language}" dir="${dir}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${e(options.heading)}</title></head>
<body style="margin:0;padding:0;background:#F7F4EC;font-family:${font};color:#1E2418;">
<div style="display:none;font-size:1px;color:#F7F4EC;max-height:0;overflow:hidden;">${e(options.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F7F4EC;padding:28px 12px;">
<tr><td align="center">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#FFFFFF;border-radius:18px;overflow:hidden;border:1px solid #E8E1D2;">
    <tr>
      <td style="background:#3A462B;padding:26px 30px;" align="${align}">
        <div style="font-size:12px;letter-spacing:4px;color:#C29B6B;font-weight:bold;">HIKING CAMEL</div>
        <div style="font-size:22px;color:#F7F4EC;font-weight:bold;margin-top:4px;">${e(options.heading)}</div>
        <div style="font-size:12px;color:#D7CFBE;margin-top:5px;">${t(options.language, "Gear for Every Adventure", "عتاد لكل مغامرة")}</div>
      </td>
    </tr>
    <tr><td style="padding:30px 30px 10px;" align="${align}">
      <p style="margin:0 0 16px;font-size:15px;line-height:1.75;color:#1E2418;">${e(options.intro)}</p>
      ${options.body}
    </td></tr>
    <tr><td style="padding:18px 30px 30px;" align="${align}">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #EFE9DB;padding-top:18px;">
        <tr><td style="font-size:12px;line-height:1.8;color:#6B6F61;">
          ${t(options.language, "Questions? We're happy to help.", "عندك سؤال؟ إحنا موجودين نساعدك.")}<br>
          <a href="mailto:${e(options.settings.supportEmail)}" style="color:#3A462B;">${e(options.settings.supportEmail)}</a>
          &nbsp;·&nbsp;
          <a href="${e(BRAND.instagramUrl)}" style="color:#8D673A;">@hikingcameleg</a><br>
          <a href="${e(appUrl)}" style="color:#6B6F61;">${e(appUrl.replace(/^https?:\/\//, ""))}</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
  <div style="max-width:600px;font-size:11px;color:#8A8C80;padding-top:14px;" align="center">
    © ${new Date().getFullYear()} Hiking Camel · ${t(options.language, "Cairo, Egypt", "القاهرة، مصر")}
  </div>
</td></tr>
</table>
</body></html>`;
}

function button(href: string, label: string, language: Language): string {
  const align = language === "ar" ? "right" : "left";
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0;" align="${align}"><tr><td>
    <a href="${e(href)}" style="display:inline-block;background:#3A462B;color:#F7F4EC;text-decoration:none;padding:13px 26px;border-radius:999px;font-size:14px;font-weight:bold;">${e(label)}</a>
  </td></tr></table>`;
}

function infoRow(label: string, value: string): string {
  return `<tr>
    <td style="padding:7px 0;font-size:13px;color:#6B6F61;width:42%;vertical-align:top;">${e(label)}</td>
    <td style="padding:7px 0;font-size:13px;color:#1E2418;font-weight:bold;vertical-align:top;">${e(value)}</td>
  </tr>`;
}

function orderItemsTable(order: Order, language: Language): string {
  const rows = order.items
    .map((item) => {
      const title = localizedTitle(item, language);
      return `<tr>
        <td style="padding:11px 0;border-top:1px solid #EFE9DB;font-size:13px;color:#1E2418;">
          ${e(title)}
          <div style="font-size:11px;color:#8A8C80;margin-top:3px;">${t(language, "Qty", "الكمية")} ${item.quantity} × ${formatEGP(item.unitPriceCents, language)}</div>
        </td>
        <td style="padding:11px 0;border-top:1px solid #EFE9DB;font-size:13px;font-weight:bold;text-align:${language === "ar" ? "left" : "right"};white-space:nowrap;">${formatEGP(item.lineTotalCents, language)}</td>
      </tr>`;
    })
    .join("");

  const moneyRow = (label: string, value: string, tone = "#1E2418") =>
    `<tr><td style="padding:5px 0;font-size:13px;color:#6B6F61;">${e(label)}</td><td style="padding:5px 0;font-size:13px;text-align:${language === "ar" ? "left" : "right"};color:${tone};">${value}</td></tr>`;

  const shippingLabel =
    order.fulfillmentMethod === "pickup"
      ? t(language, "Store pickup", "استلام من المتجر")
      : `${t(language, "Delivery", "توصيل")}${
          order.shippingZoneNameEn
            ? ` · ${e(language === "ar" ? order.shippingZoneNameAr ?? order.shippingZoneNameEn : order.shippingZoneNameEn)}`
            : ""
        }`;

  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 6px;">
    <tr><td colspan="2" style="font-size:11px;letter-spacing:2px;color:#8D673A;padding-bottom:8px;">${t(language, "YOUR GEAR", "عتادك")}</td></tr>
    ${rows}
    ${moneyRow(t(language, "Subtotal", "المجموع الفرعي"), formatEGP(order.subtotalCents, language))}
    ${order.discountCents > 0 ? moneyRow(`${t(language, "Discount", "الخصم")}${order.discountReason ? ` — ${order.discountReason}` : ""}`, `− ${formatEGP(order.discountCents, language)}`, "#2F6B45") : ""}
    ${moneyRow(shippingLabel, order.shippingFeeCents === 0 ? t(language, "Free", "مجانًا") : formatEGP(order.shippingFeeCents, language))}
    <tr>
      <td style="padding:14px 0 4px;border-top:2px solid #3A462B;font-size:14px;font-weight:bold;">${t(language, "Final total", "الإجمالي النهائي")}</td>
      <td style="padding:14px 0 4px;border-top:2px solid #3A462B;font-size:16px;font-weight:bold;text-align:${language === "ar" ? "left" : "right"};">${formatEGP(order.totalCents, language)}</td>
    </tr>
  </table>`;
}

function orderDetailsTable(order: Order, language: Language): string {
  const shippingLine =
    order.fulfillmentMethod === "pickup"
      ? t(language, "Free store pickup", "استلام مجاني من المتجر")
      : order.shippingZoneNameEn
        ? `${language === "ar" ? order.shippingZoneNameAr ?? order.shippingZoneNameEn : order.shippingZoneNameEn} · ${formatEGP(order.shippingFeeCents, language)}`
        : `${t(language, "Delivery", "توصيل")} · ${order.shippingFeeCents === 0 ? t(language, "Free", "مجانًا") : formatEGP(order.shippingFeeCents, language)}`;

  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F7F4EC;border-radius:14px;padding:16px 18px;margin:14px 0;">
    ${infoRow(t(language, "Order number", "رقم الطلب"), order.orderNumber)}
    ${infoRow(t(language, "Order date", "تاريخ الطلب"), formatDate(order.createdAt, language))}
    ${infoRow(t(language, "Fulfillment", "طريقة الاستلام"), fulfillmentMethodLabel(order.fulfillmentMethod, language))}
    ${infoRow(t(language, "Shipping", "الشحن"), shippingLine)}
    ${infoRow(t(language, "Payment method", "طريقة الدفع"), paymentMethodLabel(order.paymentMethod, language))}
    ${infoRow(t(language, "Payment status", "حالة الدفع"), paymentStatusLabel(order.paymentStatus, language))}
    ${infoRow(t(language, "Order status", "حالة الطلب"), orderStatusLabel(order.status, language))}
    ${infoRow(
      order.fulfillmentMethod === "pickup"
        ? t(language, "Pickup location", "مكان الاستلام")
        : t(language, "Delivery address", "عنوان التوصيل"),
      order.address,
    )}
    ${infoRow(t(language, "Phone", "رقم الهاتف"), order.phone)}
    ${order.discountCents > 0 ? infoRow(t(language, "Discount", "الخصم"), `${formatEGP(order.discountCents, language)}${order.discountReason ? ` — ${order.discountReason}` : ""}`) : ""}
    ${order.transactionRef ? infoRow(t(language, "Transaction reference", "رقم عملية التحويل"), order.transactionRef) : ""}
  </table>`;
}

/* ── Welcome ────────────────────────────────────────────────────────────── */

export async function sendWelcomeEmail(
  user: Pick<User, "email" | "name">,
  language: Language,
  settings: StoreSettings,
): Promise<void> {
  const appUrl = getAppUrl();
  const heading = t(language, "Welcome to the trail", "أهلاً بيك في الرحلة");
  const intro = t(
    language,
    `Hi ${user.name}, your Hiking Camel account is ready. Discover carefully chosen gear for every trail, season and budget.`,
    `أهلاً ${user.name}، حسابك في Hiking Camel جاهز. اكتشف عتادًا مختارًا بعناية لكل مسار وموسم وميزانية.`,
  );
  const body = `<p style="margin:0 0 8px;font-size:14px;line-height:1.8;">${t(
    language,
    "Browse the store, add your gear to the cart, and choose Cash on Delivery or an InstaPay transfer at checkout.",
    "اتفرج على المتجر، ضيف عتادك للسلة، واختار الدفع عند الاستلام أو تحويل إنستاباي عند الشراء.",
  )}</p>
  ${button(`${appUrl}/shop`, t(language, "Explore the gear", "اتفرج على العتاد"), language)}`;

  const ok = await sendEmail({
    to: user.email,
    subject: t(language, "Welcome to Hiking Camel", "أهلاً بك في Hiking Camel"),
    html: emailFrame({
      language,
      preheader: t(language, "Your adventure starts here.", "مغامرتك تبدأ من هنا."),
      heading,
      intro,
      body,
      settings,
    }),
    text: t(
      language,
      `Welcome to Hiking Camel, ${user.name}. Your account is ready. Visit ${appUrl}/shop`,
      `أهلاً بك في Hiking Camel، ${user.name}. حسابك جاهز. تفضل بزيارة ${appUrl}/shop`,
    ),
  });
  void ok;
}

/* ── New order: client receipt + admin alert ────────────────────────────── */

export async function sendOrderEmails(order: Order, settings: StoreSettings): Promise<void> {
  const language = order.language;
  const appUrl = getAppUrl();
  const clientEmail = order.userEmail;
  const paymentLine = t(
    language,
    order.paymentMethod === "cod"
      ? "You chose Cash on Delivery. Please have the total ready when your order arrives."
      : "You chose an InstaPay transfer. Your screenshot is with our team and the payment is being verified.",
    order.paymentMethod === "cod"
      ? "اخترت الدفع عند الاستلام. يرجى تجهيز المبلغ عند وصول الطلب."
      : "اخترت التحويل عبر إنستاباي. صورة التحويل وصلت لفريقنا وجاري مراجعة الدفع.",
  );
  const instapayBlock =
    order.paymentMethod === "instapay"
      ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EFE9DB;border-radius:14px;padding:14px 18px;margin:12px 0;">
          ${infoRow(t(language, "InstaPay address", "عنوان إنستاباي"), settings.instapayIpa)}
          ${infoRow(t(language, "InstaPay phone", "رقم إنستاباي"), settings.instapayPhone)}
        </table>`
      : "";

  if (clientEmail) {
    await sendEmail({
      to: clientEmail,
      subject: t(
        language,
        `Order ${order.orderNumber} received — Hiking Camel`,
        `تم استلام طلبك ${order.orderNumber} — Hiking Camel`,
      ),
      html: emailFrame({
        language,
        preheader: t(
          language,
          `We received your order ${order.orderNumber}.`,
          `استلمنا طلبك ${order.orderNumber}.`,
        ),
        heading: t(language, "Order received", "تم استلام الطلب"),
        intro: t(
          language,
          `Thank you, ${order.customerName}. We're getting your gear ready.`,
          `شكرًا ${order.customerName}. بنجهز عتادك حالًا.`,
        ),
        body: `${orderDetailsTable(order, language)}
          ${orderItemsTable(order, language)}
          ${instapayBlock}
          <p style="margin:10px 0;font-size:13px;line-height:1.8;color:#6B6F61;">${e(paymentLine)}</p>
          ${button(`${appUrl}/orders/${order.id}`, t(language, "Track your order", "تابع طلبك"), language)}`,
        settings,
      }),
      text: `${order.orderNumber}\n${paymentLine}\nTotal: ${formatEGP(order.totalCents, language)}\n${appUrl}/orders/${order.id}`,
    });
  }

  const receipt = order.receiptPath ? await readPrivateFile(order.receiptPath) : null;
  const receiptLink = order.receiptPath ? buildReceiptReviewUrl(order.id) : null;
  const adminUrl = `${appUrl}/admin/orders?order=${encodeURIComponent(order.id)}`;
  const attachments = receipt
    ? [
        {
          filename: `instapay-receipt-${order.orderNumber}.${receipt.mime === "image/png" ? "png" : receipt.mime === "image/webp" ? "webp" : "jpg"}`,
          content: receipt.buffer,
          contentType: receipt.mime,
        },
      ]
    : [];

  const adminOrderRows = order.items
    .map(
      (item) =>
        `<tr><td style="padding:6px 0;border-top:1px solid #EFE9DB;font-size:12px;">${e(item.titleEn)} / ${e(item.titleAr)}</td><td style="padding:6px 0;border-top:1px solid #EFE9DB;font-size:12px;">${item.quantity}</td><td style="padding:6px 0;border-top:1px solid #EFE9DB;font-size:12px;text-align:right;">${formatEGP(item.lineTotalCents, "en")}</td></tr>`,
    )
    .join("");

  const adminBody = orderDetailsTable(order, "en") + `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0;">
      <tr><td style="font-size:11px;letter-spacing:2px;color:#8D673A;padding-bottom:6px;">ITEMS</td></tr>
      ${adminOrderRows}
      <tr><td style="padding-top:12px;font-size:14px;font-weight:bold;">Total</td><td></td><td style="padding-top:12px;font-size:14px;font-weight:bold;text-align:right;">${formatEGP(order.totalCents, "en")}</td></tr>
    </table>
    ${receiptLink ? `<p style="font-size:13px;line-height:1.8;"><strong>InstaPay receipt:</strong> <a href="${e(receiptLink)}" style="color:#3A462B;">Open the secure receipt link</a> (link expires in 30 days). The image is also attached.</p>` : ""}
    ${button(adminUrl, "Open in admin dashboard", "en")}
    <p style="font-size:12px;color:#6B6F61;">Client email: ${e(clientEmail)}<br>Language: ${order.language.toUpperCase()}<br>Transaction ref: ${e(order.transactionRef ?? "—")}</p>
  `;

  await sendEmail({
    to: settings.supportEmail,
    replyTo: clientEmail ?? undefined,
    subject: `New order ${order.orderNumber} — ${order.customerName} — ${formatEGP(order.totalCents, "en")}`,
    html: emailFrame({
      language: "en",
      preheader: `New ${order.paymentMethod === "instapay" ? "InstaPay" : "cash"} order for ${formatEGP(order.totalCents, "en")}.`,
      heading: "New store order",
      intro: `${order.customerName} just placed order ${order.orderNumber}.`,
      body: adminBody,
      settings,
    }),
    text: `New order ${order.orderNumber}\nClient: ${order.customerName} <${clientEmail}>\nPayment: ${order.paymentMethod}\nTotal: ${formatEGP(order.totalCents, "en")}\nReceipt: ${receiptLink ?? "n/a"}\nAdmin: ${adminUrl}`,
    attachments,
  });
}

/* ── Payment decision ───────────────────────────────────────────────────── */

export async function sendPaymentDecisionEmail(
  order: Order,
  decision: "verified" | "rejected",
  note: string,
  settings: StoreSettings,
): Promise<void> {
  if (!order.userEmail) return;
  const language = order.language;
  const appUrl = getAppUrl();
  const verified = decision === "verified";
  const heading = verified
    ? t(language, "Payment verified", "تم التحقق من الدفع")
    : t(language, "Payment needs attention", "الدفع محتاج مراجعة");
  const intro = verified
    ? t(
        language,
        `Good news — we verified your InstaPay transfer for order ${order.orderNumber}. Your order is confirmed.`,
        `خبر حلو — تم التحقق من تحويل إنستاباي لطلبك ${order.orderNumber}. طلبك اتأكد.`,
      )
    : t(
        language,
        `We couldn't verify the InstaPay transfer for order ${order.orderNumber}.`,
        `مش قادرين نتحقق من تحويل إنستاباي لطلبك ${order.orderNumber}.`,
      );

  await sendEmail({
    to: order.userEmail,
    subject: verified
      ? t(language, `Payment verified for order ${order.orderNumber}`, `تم التحقق من دفع الطلب ${order.orderNumber}`)
      : t(language, `Payment issue with order ${order.orderNumber}`, `مشكلة في دفع الطلب ${order.orderNumber}`),
    html: emailFrame({
      language,
      preheader: intro,
      heading,
      intro,
      body: `${note ? `<table role="presentation" width="100%" style="background:#F7F4EC;border-radius:14px;padding:14px 18px;margin:0 0 6px;"><tr><td style="font-size:13px;line-height:1.8;color:#1E2418;">${e(note)}</td></tr></table>` : ""}
        ${orderDetailsTable(order, language)}
        ${orderItemsTable(order, language)}
        ${button(`${appUrl}/orders/${order.id}`, t(language, "View your order", "شوف طلبك"), language)}`,
      settings,
    }),
    text: `${order.orderNumber}\n${intro}\n${note}`,
  });
}

/* ── Order status update ────────────────────────────────────────────────── */

export async function sendStatusUpdateEmail(
  order: Order,
  oldStatus: OrderStatus,
  settings: StoreSettings,
): Promise<void> {
  if (!order.userEmail || oldStatus === order.status) return;
  const language = order.language;
  const appUrl = getAppUrl();
  const status = orderStatusLabel(order.status, language);
  const intro = t(
    language,
    `Your order ${order.orderNumber} is now: ${status}.`,
    `حالة طلبك ${order.orderNumber} بقت: ${status}.`,
  );

  await sendEmail({
    to: order.userEmail,
    subject: t(
      language,
      `Order ${order.orderNumber} update: ${status}`,
      `تحديث طلبك ${order.orderNumber}: ${status}`,
    ),
    html: emailFrame({
      language,
      preheader: intro,
      heading: t(language, "Order update", "تحديث الطلب"),
      intro,
      body: `${orderDetailsTable(order, language)}
        ${button(`${appUrl}/orders/${order.id}`, t(language, "Track your order", "تابع طلبك"), language)}`,
      settings,
    }),
    text: intro,
  });
}

/* ── Contact / support ──────────────────────────────────────────────────── */

export async function sendContactEmail(input: {
  name: string;
  email: string;
  message: string;
  language: Language;
  settings: StoreSettings;
}): Promise<boolean> {
  const appUrl = getAppUrl();
  return sendEmail({
    to: input.settings.supportEmail,
    replyTo: input.email,
    subject: `Support message from ${input.name}`,
    html: emailFrame({
      language: "en",
      preheader: `New support message from ${input.name}.`,
      heading: "New support message",
      intro: `${input.name} <${input.email}> wrote to Hiking Camel. They used the ${input.language.toUpperCase()} interface.`,
      body: `<table role="presentation" width="100%" style="background:#F7F4EC;border-radius:14px;padding:16px 18px;"><tr><td style="font-size:14px;line-height:1.8;white-space:pre-wrap;">${e(input.message)}</td></tr></table>
        ${button(`mailto:${encodeURIComponent(input.email)}`, "Reply by email", "en")}
        <p style="font-size:12px;color:#6B6F61;">Received via the ${e(appUrl)} support form.</p>`,
      settings: input.settings,
    }),
    text: `From: ${input.name} <${input.email}>\nLanguage: ${input.language}\n\n${input.message}`,
  });
}

/* ── Pre-orders / custom gear requests ─────────────────────────────────── */

export async function sendPreOrderAdminEmail(
  preOrder: PreOrder,
  settings: StoreSettings,
): Promise<void> {
  const appUrl = getAppUrl();
  const title =
    preOrder.kind === "product"
      ? preOrder.titleEn || preOrder.titleAr || "Product pre-order"
      : "Custom gear request";
  const budget =
    preOrder.budgetCents === null ? "—" : formatEGP(preOrder.budgetCents, "en");

  await sendEmail({
    to: settings.supportEmail,
    replyTo: preOrder.email,
    subject: `New ${preOrder.kind === "product" ? "pre-order" : "custom gear request"} — ${preOrder.customerName}`,
    html: emailFrame({
      language: "en",
      preheader: `${preOrder.customerName} sent a new gear request.`,
      heading: "New gear request",
      intro: `${preOrder.customerName} sent a ${preOrder.kind === "product" ? "product pre-order" : "custom gear request"} through Hiking Camel.`,
      body: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F7F4EC;border-radius:14px;padding:16px 18px;margin:14px 0;">
          ${infoRow("Type", preOrder.kind === "product" ? "Product pre-order" : "Custom gear request")}
          ${infoRow("Item", title)}
          ${infoRow("Name", preOrder.customerName)}
          ${infoRow("Phone", preOrder.phone)}
          ${infoRow("Email", preOrder.email)}
          ${infoRow("Budget", budget)}
          ${infoRow("Language", preOrder.language.toUpperCase())}
        </table>
        <table role="presentation" width="100%" style="background:#FFFFFF;border:1px solid #EFE9DB;border-radius:14px;padding:16px 18px;">
          <tr><td style="font-size:14px;line-height:1.8;white-space:pre-wrap;">${e(preOrder.details)}</td></tr>
        </table>
        ${button(`${appUrl}/admin/preorders`, "Open pre-orders in admin", "en")}`,
      settings,
    }),
    text: `New ${preOrder.kind} request from ${preOrder.customerName}\nItem: ${title}\nPhone: ${preOrder.phone}\nEmail: ${preOrder.email}\nBudget: ${budget}\n\n${preOrder.details}`,
  });
}

export async function sendPreOrderStatusEmail(
  preOrder: PreOrder,
  settings: StoreSettings,
): Promise<void> {
  const language = preOrder.language;
  const appUrl = getAppUrl();
  const status = preOrderStatusLabel(preOrder.status, language);
  const intro = t(
    language,
    `Your gear request is now: ${status}.`,
    `حالة طلب العتاد بتاعك بقت: ${status}.`,
  );

  await sendEmail({
    to: preOrder.email,
    subject: t(
      language,
      `Your Hiking Camel gear request: ${status}`,
      `طلب العتاد من Hiking Camel: ${status}`,
    ),
    html: emailFrame({
      language,
      preheader: intro,
      heading: t(language, "Gear request update", "تحديث طلب العتاد"),
      intro,
      body: `${preOrder.adminNote ? `<table role="presentation" width="100%" style="background:#F7F4EC;border-radius:14px;padding:14px 18px;margin:0 0 10px;"><tr><td style="font-size:13px;line-height:1.8;">${e(preOrder.adminNote)}</td></tr></table>` : ""}
        ${button(`${appUrl}/request`, t(language, "View your requests", "شوف طلباتك"), language)}`,
      settings,
    }),
    text: `${intro}\n${preOrder.adminNote ?? ""}`,
  });
}

/* ── Daily Excel backup ─────────────────────────────────────────────────── */

export async function sendDailyBackupEmail(
  buffer: Buffer,
  dateLabel: string,
  settings: StoreSettings,
): Promise<boolean> {
  return sendEmail({
    to: settings.supportEmail,
    subject: `Hiking Camel daily backup — ${dateLabel}`,
    html: emailFrame({
      language: "en",
      preheader: "Your scheduled store backup is attached.",
      heading: "Daily store backup",
      intro: `The multi-sheet Excel backup for ${dateLabel} is attached to this email.`,
      body: `<p style="font-size:13px;line-height:1.8;color:#6B6F61;">Includes Inventory, Orders, Order Items and Users sheets with full Arabic support.</p>`,
      settings,
    }),
    text: `Hiking Camel daily backup for ${dateLabel}. See attachment.`,
    attachments: [
      {
        filename: `hiking-camel-backup-${dateLabel}.xlsx`,
        content: buffer,
        contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      },
    ],
  });
}

export type { Copy };
