import { SignJWT, importPKCS8 } from "jose";
import type { Order, Product, User } from "./types";
import { spreadsheetSafe, getAppUrl } from "./security";
import { formatDate } from "./format";
import { buildReceiptReviewUrl } from "./storage";

type ServiceAccount = {
  client_email: string;
  private_key: string;
};

type CachedToken = { value: string; expiresAt: number };
type SheetPlan = {
  name: string;
  headers: string[];
  widths: number[];
};

const SHEETS: Record<"inventory" | "orders" | "users", SheetPlan> = {
  inventory: {
    name: "Inventory",
    headers: [
      "Product ID",
      "Title EN",
      "Title AR",
      "Category",
      "Price (EGP)",
      "Stock",
      "Active",
      "Updated At",
    ],
    widths: [150, 260, 260, 120, 100, 80, 80, 160],
  },
  orders: {
    name: "Orders",
    headers: [
      "Order #",
      "Created At",
      "Client",
      "Email",
      "Phone",
      "Address",
      "Items",
      "Subtotal (EGP)",
      "Shipping (EGP)",
      "Discount (EGP)",
      "Discount Reason",
      "Total (EGP)",
      "Fulfillment",
      "Shipping Zone",
      "Payment Method",
      "Payment Status",
      "Order Status",
      "Transaction Ref",
      "Receipt Image Link",
      "Notes",
      "Language",
    ],
    widths: [150, 160, 180, 240, 130, 300, 100, 100, 100, 120, 100, 100, 120, 140, 160, 160, 150, 280, 260, 80],
  },
  users: {
    name: "Users",
    headers: ["User ID", "Name", "Email", "Role", "Language", "Provider", "Joined"],
    widths: [280, 180, 240, 90, 90, 120, 160],
  },
};

const globalForSheets = globalThis as unknown as {
  __hcSheetToken?: CachedToken;
  __hcSheetPrepared?: Set<string>;
};

export function isSheetsConfigured(): boolean {
  return Boolean(process.env.GOOGLE_SHEETS_CREDENTIALS?.trim() && process.env.GOOGLE_SHEET_ID?.trim());
}

function getCredentials(): ServiceAccount {
  const raw = process.env.GOOGLE_SHEETS_CREDENTIALS?.trim();
  if (!raw) throw new Error("GOOGLE_SHEETS_CREDENTIALS is not set");
  let parsedText = raw;
  if (!raw.startsWith("{")) {
    parsedText = Buffer.from(raw, "base64").toString("utf8");
  }
  const parsed = JSON.parse(parsedText) as Partial<ServiceAccount>;
  if (!parsed.client_email || !parsed.private_key) {
    throw new Error("Google service account JSON is missing client_email or private_key");
  }
  return {
    client_email: parsed.client_email,
    private_key: parsed.private_key.replace(/\\n/g, "\n"),
  };
}

async function getAccessToken(): Promise<string> {
  const cached = globalForSheets.__hcSheetToken;
  if (cached && cached.expiresAt > Date.now() + 60_000) return cached.value;

  const credentials = getCredentials();
  const now = Math.floor(Date.now() / 1000);
  const assertion = await new SignJWT({
    scope: "https://www.googleapis.com/auth/spreadsheets",
  })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(credentials.client_email)
    .setAudience("https://oauth2.googleapis.com/token")
    .setIssuedAt(now)
    .setExpirationTime(now + 3600)
    .sign(await importPKCS8(credentials.private_key, "RS256"));

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    throw new Error(`Google token exchange failed (${response.status})`);
  }
  const data = (await response.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) throw new Error("Google token response did not contain an access token");

  globalForSheets.__hcSheetToken = {
    value: data.access_token,
    expiresAt: Date.now() + Math.max(300, data.expires_in ?? 3600) * 1000,
  };
  return data.access_token;
}

async function sheetsApi(path: string, init: RequestInit = {}): Promise<Response> {
  const token = await getAccessToken();
  const response = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
    signal: AbortSignal.timeout(12_000),
    cache: "no-store",
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Google Sheets API error ${response.status}: ${detail.slice(0, 300)}`);
  }
  return response;
}

function spreadsheetId(): string {
  const id = process.env.GOOGLE_SHEET_ID?.trim();
  if (!id) throw new Error("GOOGLE_SHEET_ID is not set");
  return id;
}

function colLetter(index: number): string {
  let result = "";
  let n = index;
  while (n > 0) {
    const remainder = (n - 1) % 26;
    result = String.fromCharCode(65 + remainder) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result;
}

async function prepareSheet(plan: SheetPlan): Promise<void> {
  const id = spreadsheetId();
  const prepared = globalForSheets.__hcSheetPrepared ?? new Set<string>();
  globalForSheets.__hcSheetPrepared = prepared;
  const cacheKey = `${id}:${plan.name}`;
  if (prepared.has(cacheKey)) return;

  const metadata = (await (
    await sheetsApi(`${id}?fields=sheets.properties.title`)
  ).json()) as { sheets?: { properties?: { title?: string } }[] };
  const exists = metadata.sheets?.some((sheet) => sheet.properties?.title === plan.name);

  if (!exists) {
    await sheetsApi(`${id}:batchUpdate`, {
      method: "POST",
      body: JSON.stringify({
        requests: [
          {
            addSheet: {
              properties: {
                title: plan.name,
                gridProperties: { frozenRowCount: 1 },
              },
            },
          },
        ],
      }),
    });
  }

  const lastCol = colLetter(plan.headers.length);
  const headerResponse = await (
    await sheetsApi(`${id}/values/${plan.name}!A1:${lastCol}1?valueRenderOption=UNFORMATTED_VALUE`)
  ).json() as { values?: unknown[][] };
  const firstHeader = headerResponse.values?.[0]?.[0];
  if (firstHeader !== plan.headers[0]) {
    await sheetsApi(`${id}/values/${plan.name}!A1:${lastCol}1?valueInputOption=RAW`, {
      method: "PUT",
      body: JSON.stringify({ values: [plan.headers] }),
    });

    const targetSheetId = await sheetIdForName(plan.name);
    const requests = [
      {
        repeatCell: {
          range: { sheetId: targetSheetId, startRowIndex: 0, endRowIndex: 1 },
          cell: {
            userEnteredFormat: {
              backgroundColor: { red: 0.227, green: 0.275, blue: 0.169 },
              textFormat: { bold: true, foregroundColor: { red: 0.969, green: 0.957, blue: 0.925 } },
              horizontalAlignment: "CENTER",
            },
          },
          fields: "userEnteredFormat(backgroundColor,textFormat,horizontalAlignment)",
        },
      },
      ...plan.widths.map((width, index) => ({
        updateDimensionProperties: {
          range: {
            sheetId: targetSheetId,
            dimension: "COLUMNS",
            startIndex: index,
            endIndex: index + 1,
          },
          properties: { pixelSize: width },
          fields: "pixelSize",
        },
      })),
    ];

    await sheetsApi(`${id}:batchUpdate`, {
      method: "POST",
      body: JSON.stringify({ requests }),
    });
  }

  prepared.add(cacheKey);
}

async function sheetIdForName(name: string): Promise<number> {
  const id = spreadsheetId();
  const metadata = (await (
    await sheetsApi(`${id}?fields=sheets.properties`)
  ).json()) as {
    sheets?: { properties?: { sheetId?: number; title?: string } }[];
  };
  const sheet = metadata.sheets?.find((entry) => entry.properties?.title === name);
  if (!sheet?.properties?.sheetId && sheet?.properties?.sheetId !== 0) {
    throw new Error(`Sheet "${name}" was not found`);
  }
  return sheet.properties.sheetId;
}

async function upsertRow(plan: SheetPlan, key: string, row: (string | number)[]): Promise<void> {
  await prepareSheet(plan);
  const id = spreadsheetId();
  const existing = (await (
    await sheetsApi(`${id}/values/${plan.name}!A1:A10000?valueRenderOption=UNFORMATTED_VALUE`)
  ).json()) as { values?: unknown[][] };

  const values = existing.values ?? [];
  const rowIndex = values.findIndex((entry, index) => index > 0 && String(entry[0] ?? "") === key);
  const lastCol = colLetter(plan.headers.length);

  if (rowIndex > 0) {
    await sheetsApi(
      `${id}/values/${plan.name}!A${rowIndex + 1}:${lastCol}${rowIndex + 1}?valueInputOption=RAW`,
      { method: "PUT", body: JSON.stringify({ values: [row] }) },
    );
    return;
  }

  await sheetsApi(`${id}/values/${plan.name}!A1:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
    method: "POST",
    body: JSON.stringify({ values: [row] }),
  });
}

async function safeSync(task: () => Promise<void>): Promise<boolean> {
  if (!isSheetsConfigured()) return false;
  try {
    await task();
    return true;
  } catch (error) {
    console.error("[hiking-camel] Google Sheets sync failed:", error);
    globalForSheets.__hcSheetPrepared = new Set<string>();
    globalForSheets.__hcSheetToken = undefined;
    return false;
  }
}

export async function syncUserToSheet(user: User): Promise<boolean> {
  return safeSync(async () => {
    await upsertRow(SHEETS.users, user.email, [
      spreadsheetSafe(user.id),
      spreadsheetSafe(user.name),
      spreadsheetSafe(user.email),
      user.role,
      user.language.toUpperCase(),
      user.provider,
      spreadsheetSafe(formatDate(user.createdAt, "en")),
    ]);
  });
}

export async function syncProductToSheet(product: Product): Promise<boolean> {
  return safeSync(async () => {
    await upsertRow(SHEETS.inventory, product.id, [
      spreadsheetSafe(product.id),
      spreadsheetSafe(product.titleEn),
      spreadsheetSafe(product.titleAr),
      product.category,
      product.priceCents / 100,
      product.stock,
      product.active ? "Yes" : "No",
      spreadsheetSafe(formatDate(product.updatedAt, "en")),
    ]);
  });
}

export async function removeProductFromSheet(productId: string): Promise<boolean> {
  return safeSync(async () => {
    await prepareSheet(SHEETS.inventory);
    const id = spreadsheetId();
    const existing = (await (
      await sheetsApi(`${id}/values/Inventory!A1:A10000?valueRenderOption=UNFORMATTED_VALUE`)
    ).json()) as { values?: unknown[][] };
    const values = existing.values ?? [];
    const rowIndex = values.findIndex(
      (entry, index) => index > 0 && String(entry[0] ?? "") === productId,
    );
    if (rowIndex <= 0) return;
    const targetSheetId = await sheetIdForName(SHEETS.inventory.name);
    await sheetsApi(`${id}:batchUpdate`, {
      method: "POST",
      body: JSON.stringify({
        requests: [
          {
            deleteDimension: {
              range: {
                sheetId: targetSheetId,
                dimension: "ROWS",
                startIndex: rowIndex,
                endIndex: rowIndex + 1,
              },
            },
          },
        ],
      }),
    });
  });
}

export async function syncOrderToSheet(order: Order): Promise<boolean> {
  return safeSync(async () => {
    const items = order.items
      .map((item) => `${item.titleEn} × ${item.quantity}`)
      .join(" | ");
    const receiptLink =
      order.receiptPath && order.paymentMethod === "instapay"
        ? buildReceiptReviewUrl(order.id)
        : "";
    const shippingLabel =
      order.fulfillmentMethod === "pickup"
        ? "Store pickup"
        : order.shippingZoneNameEn
          ? `${order.shippingZoneNameEn} · ${order.shippingFeeCents / 100} EGP`
          : `Delivery · ${order.shippingFeeCents === 0 ? "Free" : order.shippingFeeCents / 100 + " EGP"}`;
    await upsertRow(SHEETS.orders, order.orderNumber, [
      spreadsheetSafe(order.orderNumber),
      spreadsheetSafe(formatDate(order.createdAt, "en")),
      spreadsheetSafe(order.customerName),
      spreadsheetSafe(order.userEmail ?? ""),
      spreadsheetSafe(order.phone),
      spreadsheetSafe(order.address),
      spreadsheetSafe(items),
      order.subtotalCents / 100,
      order.shippingFeeCents / 100,
      order.discountCents / 100,
      spreadsheetSafe(order.discountReason ?? ""),
      order.totalCents / 100,
      order.fulfillmentMethod === "pickup" ? "Store pickup" : "Delivery",
      spreadsheetSafe(order.shippingZoneNameEn ?? ""),
      order.paymentMethod === "instapay" ? "InstaPay" : "Cash on delivery",
      spreadsheetSafe(order.paymentStatus),
      spreadsheetSafe(order.status),
      spreadsheetSafe(order.transactionRef ?? ""),
      receiptLink ? receiptLink : "",
      spreadsheetSafe(order.notes ?? ""),
      order.language.toUpperCase(),
    ]);
  });
}

export function sheetLinks() {
  if (!isSheetsConfigured()) return null;
  const id = process.env.GOOGLE_SHEET_ID!.trim();
  return {
    root: `https://docs.google.com/spreadsheets/d/${encodeURIComponent(id)}/edit`,
    orders: `https://docs.google.com/spreadsheets/d/${encodeURIComponent(id)}/edit#gid=0`,
  };
}

export function sheetAppUrl(path = ""): string {
  return `${getAppUrl()}${path}`;
}
