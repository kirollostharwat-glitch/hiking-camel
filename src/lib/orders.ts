import { getDb, logActivity, runInTransaction, DatabaseSync, isCloudflareEnv } from "./db";
import { ApiError } from "./security";
import {
  getOrderById,
  getProduct,
  getPromoCodeByCode,
  getSettings,
  getShippingZone,
} from "./repo";
import type {
  DashboardStats,
  DiscountType,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  SessionUser,
} from "./types";
import type { OrderEditFields, OrderFields } from "./validation";

type ReceiptInput = {
  path: string;
  mime: string;
  size: number;
} | null;

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateOrderNumber(): string {
  const date = new Date();
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  let suffix = "";
  for (let i = 0; i < 5; i += 1) {
    suffix += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return `HC-${yyyy}${mm}${dd}-${suffix}`;
}

/**
 * Prepare a statement that works with both DatabaseSync (local) and D1 wrapper (Cloudflare).
 */
interface UnifiedStatement {
  bind(...args: any[]): UnifiedStatement;
  run(...args: any[]): { changes: number; lastInsertRowid: number | bigint };
  get(...args: any[]): any;
  all(...args: any[]): any[];
}

/**
 * Prepare a statement that works with both DatabaseSync (local) and D1 wrapper (Cloudflare).
 */
function prepareStatement(db: Awaited<ReturnType<typeof getDb>>, sql: string): UnifiedStatement {
  const stmt = db.prepare(sql);
  if (isCloudflareEnv() && !(db instanceof DatabaseSync)) {
    // D1 wrapper - returns a statement that supports .bind()
    return stmt as unknown as UnifiedStatement;
  } else {
    // DatabaseSync - wrap to provide .bind() that calls .run() directly
    return {
      bind: (...args: any[]) => { stmt.run(...args); return {} as UnifiedStatement; },
      run: (...args: any[]) => stmt.run(...args) as { changes: number; lastInsertRowid: number | bigint },
      get: (...args: any[]) => stmt.get(...args),
      all: (...args: any[]) => stmt.all(...args) as any[],
    };
  }
}

async function uniqueOrderNumber(): Promise<string> {
  const db = await getDb();
  if (db instanceof DatabaseSync) {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const candidate = generateOrderNumber();
      const exists = db.prepare("SELECT 1 FROM orders WHERE order_number = ?").get(candidate);
      if (!exists) return candidate;
    }
  } else {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const candidate = generateOrderNumber();
      const stmt = db.prepare("SELECT 1 FROM orders WHERE order_number = ?");
      const exists = await stmt.bind(candidate).get();
      if (!exists) return candidate;
    }
  }
  throw new ApiError(500, "errors.generic");
}
export async function createOrder(input: {
  user: SessionUser;
  fields: OrderFields;
  receipt: ReceiptInput;
  promoCode?: string | null;
}): Promise<Order> {
  const { user, fields, receipt, promoCode } = input;
  const settings = await getSettings();

  if (fields.paymentMethod === "instapay" && !receipt) {
    throw new ApiError(400, "errors.receiptRequired", {
      fields: { receipt: "validation.receiptRequired" },
    });
  }
  if (fields.paymentMethod === "cod" && receipt) {
    throw new ApiError(400, "errors.invalidRequest");
  }

  const merged = new Map<string, number>();
  for (const item of fields.items) {
    const next = (merged.get(item.productId) ?? 0) + item.quantity;
    if (next > 10) {
      throw new ApiError(400, "errors.invalidRequest", {
        fields: { items: "validation.quantity" },
      });
    }
    merged.set(item.productId, next);
  }

  const resolved = await Promise.all(Array.from(merged.entries()).map(async ([productId, quantity]) => {
    const product = await getProduct(productId);
    if (!product || !product.active) {
      throw new ApiError(409, "errors.productUnavailable");
    }
    if (product.stock < quantity) {
      throw new ApiError(409, "errors.stock", { fields: { items: "validation.stock" } });
    }
    return { product, quantity };
  }));

  const subtotalCents = resolved.reduce(
    (sum, line) => sum + line.product.priceCents * line.quantity,
    0,
  );

  const fulfillmentMethod = fields.fulfillmentMethod;
  let shippingFee = 0;
  let shippingZoneId: string | null = null;
  let shippingZoneNameEn: string | null = null;
  let shippingZoneNameAr: string | null = null;

  if (fulfillmentMethod === "pickup") {
    if (!settings.pickupEnabled) {
      throw new ApiError(409, "errors.pickupUnavailable", {
        fields: { fulfillmentMethod: "errors.pickupUnavailable" },
      });
    }
  } else if (fields.shippingZoneId) {
    const zone = await getShippingZone(fields.shippingZoneId);
    if (!zone || !zone.active) {
      throw new ApiError(409, "errors.zoneUnavailable", {
        fields: { shippingZoneId: "errors.zoneUnavailable" },
      });
    }
    shippingZoneId = zone.id;
    shippingZoneNameEn = zone.nameEn;
    shippingZoneNameAr = zone.nameAr;
    shippingFee = Math.max(0, zone.feeCents);
  } else {
    shippingFee = Math.max(0, settings.shippingFeeCents);
  }

  const pickupLocation =
    fields.language === "ar" ? settings.pickupLocationAr : settings.pickupLocationEn;
  const address =
    fulfillmentMethod === "pickup" ? fields.address.trim() || pickupLocation : fields.address;

  // Handle promo code
  let promoDiscountCents = 0;
  let promoCodeId: string | null = null;
  let discountType: "none" | "fixed" | "percent" = "none";
  let discountValue = 0;
  let discountReason: string | null = null;

  if (promoCode && promoCode.trim() && settings.promoCodeEnabled) {
    const promo = await getPromoCodeByCode(promoCode.trim().toUpperCase());
    if (promo && promo.isActive) {
      if (!promo.expiresAt || new Date(promo.expiresAt) >= new Date()) {
        if (promo.maxUses === null || promo.usedCount < promo.maxUses) {
          if (promo.discountType === "percentage") {
            promoDiscountCents = Math.round((subtotalCents * promo.discountValue) / 100);
            discountType = "percent";
            discountValue = promo.discountValue;
          } else {
            promoDiscountCents = promo.discountValue * 100;
            discountType = "fixed";
            discountValue = promo.discountValue;
          }
          if (promoDiscountCents > subtotalCents) {
            promoDiscountCents = subtotalCents;
          }
          promoCodeId = promo.id;
          discountReason = `Promo code: ${promo.code}`;
        }
      }
    }
  }

  const totalCents = subtotalCents + shippingFee - promoDiscountCents;
  const paymentStatus: PaymentStatus =
    fields.paymentMethod === "instapay" ? "pending_verification" : "cod_unpaid";
  const status: OrderStatus =
    fields.paymentMethod === "instapay" ? "pending_payment_verification" : "pending_confirmation";
  const now = new Date().toISOString();
  const orderId = crypto.randomUUID();
  const orderNumber = await uniqueOrderNumber();

  const createdItems: OrderItem[] = await runInTransaction(async () => {
    const db = await getDb();
    const stmt = (sql: string) => prepareStatement(db, sql);

    await stmt(`
      INSERT INTO orders (
        id, order_number, user_id, customer_name, phone, address, notes,
        payment_method, payment_status, status, fulfillment_method,
        shipping_zone_id, shipping_zone_name_en, shipping_zone_name_ar, shipping_fee_cents,
        discount_type, discount_value, discount_cents, discount_reason,
        promo_code_id, promo_discount_cents,
        subtotal_cents, total_cents,
        language, transaction_ref, receipt_path, receipt_mime, receipt_size,
        admin_note, stock_restored, verified_by, verified_at, created_at, updated_at,
        promo_code_id, promo_discount_cents, admin_discount_cents, admin_discount_type, admin_discount_value
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      orderId,
      orderNumber,
      user.id,
      fields.customerName,
      fields.phone,
      address,
      fields.notes,
      fields.paymentMethod,
      paymentStatus,
      status,
      fulfillmentMethod,
      shippingZoneId,
      shippingZoneNameEn,
      shippingZoneNameAr,
      shippingFee,
      discountType,
      discountValue,
      0,
      discountReason,
      promoCodeId,
      promoDiscountCents,
      subtotalCents,
      totalCents,
      fields.language,
      fields.transactionRef,
      receipt?.path ?? null,
      receipt?.mime ?? null,
      receipt?.size ?? null,
      "",
      0,
      null,
      null,
      now,
      now,
      promoCodeId,
      promoDiscountCents,
      0,
      null,
      null,
    );

    const items: OrderItem[] = [];
    for (const { product, quantity } of resolved) {
      const stockUpdate = await stmt(
        "UPDATE products SET stock = stock - ?, updated_at = ? WHERE id = ? AND stock >= ?"
      ).bind(quantity, now, product.id, quantity).run();
      if (stockUpdate.changes !== 1) {
        throw new ApiError(409, "errors.stock", { fields: { items: "validation.stock" } });
      }

      const itemId = crypto.randomUUID();
      const lineTotal = product.priceCents * quantity;
      const originalUnitPriceCents = product.originalPriceCents ?? product.priceCents;
      const finalUnitPriceCents = product.discountPriceCents ?? product.priceCents;
      await stmt(`
        INSERT INTO order_items (
          id, order_id, product_id, title_en, title_ar, image_url,
          unit_price_cents, original_unit_price_cents, final_unit_price_cents,
          quantity, line_total_cents
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        itemId,
        orderId,
        product.id,
        product.titleEn,
        product.titleAr,
        product.imageUrl,
        product.priceCents,
        originalUnitPriceCents,
        finalUnitPriceCents,
        quantity,
        lineTotal,
      );
      items.push({
        id: itemId,
        orderId,
        productId: product.id,
        titleEn: product.titleEn,
        titleAr: product.titleAr,
        imageUrl: product.imageUrl,
        unitPriceCents: product.priceCents,
        originalUnitPriceCents,
        finalUnitPriceCents,
        quantity,
        lineTotalCents: lineTotal,
      });
    }

    // Increment promo code usage count
    if (promoCodeId) {
      db.prepare("UPDATE promo_codes SET used_count = used_count + 1, updated_at = ? WHERE id = ?").run(now, promoCodeId);
    }

    return items;
  });

  await logActivity(
    "order_created",
    `Order ${orderNumber} placed — ${fields.paymentMethod} — ${totalCents / 100} EGP`,
    user.email,
    null,
  );

  const order = await getOrderById(orderId);
  if (!order) throw new ApiError(500, "errors.generic");
  order.userEmail = user.email;
  order.items = createdItems;
  return order;
}

async function restoreStock(orderId: string): Promise<void> {
  const db = await getDb();
  const stmt = (sql: string) => prepareStatement(db, sql);

  const order = await stmt("SELECT stock_restored FROM orders WHERE id = ?").bind(orderId).get() as
    | { stock_restored: number }
    | undefined;
  if (!order || order.stock_restored === 1) return;

  const items = await stmt("SELECT product_id, quantity FROM order_items WHERE order_id = ?").bind(orderId).all() as { product_id: string; quantity: number }[];
  const now = new Date().toISOString();
  for (const item of items) {
    await stmt("UPDATE products SET stock = stock + ?, updated_at = ? WHERE id = ?").bind(item.quantity, now, item.product_id).run();
  }
  await stmt("UPDATE orders SET stock_restored = 1, updated_at = ? WHERE id = ?").bind(now, orderId).run();
}

export async function verifyInstaPay(
  orderId: string,
  admin: SessionUser,
  note: string,
): Promise<{ order: Order; changed: boolean; previousPaymentStatus: PaymentStatus }> {
  const existing = await getOrderById(orderId);
  if (!existing) throw new ApiError(404, "errors.notFound");
  if (existing.paymentMethod !== "instapay") {
    throw new ApiError(409, "errors.invalidRequest");
  }

  const changed = existing.paymentStatus !== "verified";
  const now = new Date().toISOString();
  const nextStatus: OrderStatus =
    existing.status === "pending_payment_verification" ||
    existing.status === "pending_confirmation"
      ? "confirmed"
      : existing.status;

  await runInTransaction(async () => {
    const db = await getDb();
    const stmt = (sql: string) => prepareStatement(db, sql);
    await stmt(`
      UPDATE orders SET payment_status = 'verified', status = ?, admin_note = ?, verified_by = ?,
        verified_at = ?, updated_at = ? WHERE id = ?
    `).bind(nextStatus, note || existing.adminNote, admin.id, now, now, orderId).run();
  });

  await logActivity("payment_verified", `Payment verified for order ${existing.orderNumber}`, admin.email, null);
  const order = await getOrderById(orderId);
  if (!order) throw new ApiError(500, "errors.generic");
  return { order, changed, previousPaymentStatus: existing.paymentStatus };
}

export async function rejectInstaPay(
  orderId: string,
  admin: SessionUser,
  note: string,
): Promise<{ order: Order; changed: boolean; previousPaymentStatus: PaymentStatus }> {
  const existing = await getOrderById(orderId);
  if (!existing) throw new ApiError(404, "errors.notFound");
  if (existing.paymentMethod !== "instapay") {
    throw new ApiError(409, "errors.invalidRequest");
  }

  const changed = existing.paymentStatus !== "rejected";
  const now = new Date().toISOString();

  await runInTransaction(async () => {
    await restoreStock(orderId);
    const db = await getDb();
    const stmt = (sql: string) => prepareStatement(db, sql);
    await stmt(`
      UPDATE orders SET payment_status = 'rejected', status = 'cancelled', admin_note = ?,
        updated_at = ? WHERE id = ?
    `).bind(note || existing.adminNote, now, orderId).run();
  });

  await logActivity("payment_rejected", `Payment rejected for order ${existing.orderNumber}`, admin.email, null);
  const order = await getOrderById(orderId);
  if (!order) throw new ApiError(500, "errors.generic");
  return { order, changed, previousPaymentStatus: existing.paymentStatus };
}

export async function updateOrderStatus(
  orderId: string,
  admin: SessionUser,
  nextStatus: OrderStatus,
): Promise<{ order: Order; previousStatus: OrderStatus; changed: boolean }> {
  const existing = await getOrderById(orderId);
  if (!existing) throw new ApiError(404, "errors.notFound");
  if (existing.status === nextStatus) {
    return { order: existing, previousStatus: existing.status, changed: false };
  }
  if (existing.status === "cancelled" && nextStatus !== "cancelled") {
    throw new ApiError(409, "errors.invalidStatus", { fields: { status: "errors.invalidStatus" } });
  }

  const now = new Date().toISOString();
  await runInTransaction(async () => {
    if (nextStatus === "cancelled") {
      await restoreStock(orderId);
    }
    const db = await getDb();
    const stmt = (sql: string) => prepareStatement(db, sql);
    await stmt("UPDATE orders SET status = ?, updated_at = ? WHERE id = ?").bind(nextStatus, now, orderId).run();
  });

  await logActivity(
    "order_status_changed",
    `Order ${existing.orderNumber}: ${existing.status} → ${nextStatus}`,
    admin.email,
    null,
  );
  const order = await getOrderById(orderId);
  if (!order) throw new ApiError(500, "errors.generic");
  return { order, previousStatus: existing.status, changed: true };
}

export function discountFor(
  subtotalCents: number,
  type: DiscountType,
  value: number,
): number {
  if (type === "none") return 0;
  const safeValue = Math.max(0, value);
  const raw =
    type === "fixed"
      ? Math.round(safeValue)
      : Math.round((subtotalCents * Math.min(safeValue, 100)) / 100);
  return Math.min(Math.max(raw, 0), subtotalCents);
}

export async function editOrder(
  orderId: string,
  admin: SessionUser,
  fields: OrderEditFields,
): Promise<{ order: Order; previousStatus: OrderStatus; changed: boolean }> {
  const existing = await getOrderById(orderId);
  if (!existing) throw new ApiError(404, "errors.notFound");
  if (existing.status === "cancelled") {
    throw new ApiError(409, "errors.invalidStatus", {
      fields: { status: "errors.invalidStatus" },
    });
  }

  const merged = new Map<string, number>();
  for (const item of fields.items) {
    const next = (merged.get(item.productId) ?? 0) + item.quantity;
    if (next > 10) {
      throw new ApiError(400, "errors.invalidRequest", {
        fields: { items: "validation.quantity" },
      });
    }
    merged.set(item.productId, next);
  }
  if (merged.size === 0) {
    throw new ApiError(400, "errors.invalidRequest", {
      fields: { items: "validation.itemsEmpty" },
    });
  }

  const previousByProduct = new Map(existing.items?.map((item) => [item.productId, item]) ?? []);
  const resolved = await Promise.all(Array.from(merged.entries()).map(async ([productId, quantity]) => {
    const product = await getProduct(productId);
    if (!product) {
      throw new ApiError(409, "errors.productUnavailable", {
        fields: { items: "errors.productUnavailable" },
      });
    }
    const snapshot = previousByProduct.get(productId);
    return {
      product,
      quantity,
      unitPriceCents: snapshot?.unitPriceCents ?? product.priceCents,
    };
  }));

  const subtotalCents = resolved.reduce(
    (sum, line) => sum + line.unitPriceCents * line.quantity,
    0,
  );
  const discountCents = discountFor(
    subtotalCents,
    fields.discountType as DiscountType,
    fields.discountValue,
  );

  // Admin discount
  let adminDiscountCents = 0;
  let adminDiscountType: "fixed" | "percent" | null = null;
  let adminDiscountValue: number | null = null;
  if (fields.adminDiscountType && fields.adminDiscountValue !== null && fields.adminDiscountValue !== undefined) {
    if (fields.adminDiscountType === "percent") {
      adminDiscountCents = Math.round((subtotalCents * fields.adminDiscountValue) / 100);
    } else {
      adminDiscountCents = Math.round(fields.adminDiscountValue * 100);
    }
    if (adminDiscountCents > subtotalCents) {
      adminDiscountCents = subtotalCents;
    }
  }

  const settings = await getSettings();

  let shippingFee = 0;
  let shippingZoneId: string | null = null;
  let shippingZoneNameEn: string | null = null;
  let shippingZoneNameAr: string | null = null;

  if (fields.fulfillmentMethod === "pickup") {
    if (!settings.pickupEnabled) {
      throw new ApiError(409, "errors.pickupUnavailable", {
        fields: { fulfillmentMethod: "errors.pickupUnavailable" },
      });
    }
  } else if (fields.shippingZoneId) {
    const zone = await getShippingZone(fields.shippingZoneId);
    if (!zone || !zone.active) {
      throw new ApiError(409, "errors.zoneUnavailable", {
        fields: { shippingZoneId: "errors.zoneUnavailable" },
      });
    }
    shippingZoneId = zone.id;
    shippingZoneNameEn = zone.nameEn;
    shippingZoneNameAr = zone.nameAr;
    shippingFee = Math.max(0, zone.feeCents);
  } else {
    shippingFee = Math.max(0, settings.shippingFeeCents);
  }

  const nextStatus = fields.status as OrderStatus;
  const nextPaymentStatus = fields.paymentStatus as PaymentStatus;
  const pickupLocation =
    existing.language === "ar" ? settings.pickupLocationAr : settings.pickupLocationEn;
  const address =
    fields.fulfillmentMethod === "pickup"
      ? fields.address.trim() || pickupLocation
      : fields.address;
  const totalCents = Math.max(0, subtotalCents + shippingFee - discountCents - adminDiscountCents);
  const now = new Date().toISOString();
  const previousQuantities = new Map(
    existing.items?.map((item) => [item.productId, item.quantity]) ?? [],
  );
  const productIds = new Set<string>([
    ...previousQuantities.keys(),
    ...merged.keys(),
  ]);

  await runInTransaction(async () => {
    const db = await getDb();
    const stmt = (sql: string) => prepareStatement(db, sql);

    for (const productId of productIds) {
      const before = previousQuantities.get(productId) ?? 0;
      const after = merged.get(productId) ?? 0;
      const delta = after - before;
      if (delta > 0) {
        const update = await stmt(
          "UPDATE products SET stock = stock - ?, updated_at = ? WHERE id = ? AND stock >= ?"
        ).bind(delta, now, productId, delta).run();
        if (update.changes !== 1) {
          throw new ApiError(409, "errors.stock", {
            fields: { items: "validation.stock" },
          });
        }
      } else if (delta < 0) {
        await stmt("UPDATE products SET stock = stock + ?, updated_at = ? WHERE id = ?").bind(-delta, now, productId).run();
      }
    }

    if (nextStatus === "cancelled") {
      for (const [productId, quantity] of merged.entries()) {
        await stmt("UPDATE products SET stock = stock + ?, updated_at = ? WHERE id = ?").bind(quantity, now, productId).run();
      }
    }

    await stmt("DELETE FROM order_items WHERE order_id = ?").bind(orderId).run();
    const insertItem = stmt(`
      INSERT INTO order_items (
        id, order_id, product_id, title_en, title_ar, image_url,
        unit_price_cents, quantity, line_total_cents
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const line of resolved) {
      await insertItem.bind(
        crypto.randomUUID(),
        orderId,
        line.product.id,
        line.product.titleEn,
        line.product.titleAr,
        line.product.imageUrl,
        line.unitPriceCents,
        line.quantity,
        line.unitPriceCents * line.quantity,
      );
    }

    const verifiedBy =
      nextPaymentStatus === "verified" ? existing.verifiedBy ?? admin.id : null;
    const verifiedAt =
      nextPaymentStatus === "verified" ? existing.verifiedAt ?? now : null;

    await stmt(`
      UPDATE orders SET
        customer_name = ?, phone = ?, address = ?, notes = ?,
        payment_method = ?, payment_status = ?, status = ?,
        fulfillment_method = ?, shipping_zone_id = ?, shipping_zone_name_en = ?,
        shipping_zone_name_ar = ?, shipping_fee_cents = ?,
        discount_type = ?, discount_value = ?, discount_cents = ?, discount_reason = ?,
        admin_discount_type = ?, admin_discount_value = ?, admin_discount_cents = ?,
        subtotal_cents = ?, total_cents = ?, admin_note = ?, stock_restored = ?,
        verified_by = ?, verified_at = ?, updated_at = ?
      WHERE id = ?
    `).bind(
      fields.customerName,
      fields.phone,
      address,
      fields.notes,
      fields.paymentMethod,
      nextPaymentStatus,
      nextStatus,
      fields.fulfillmentMethod,
      shippingZoneId,
      shippingZoneNameEn,
      shippingZoneNameAr,
      shippingFee,
      fields.discountType,
      Math.round(fields.discountValue),
      discountCents,
      fields.discountReason,
      fields.adminDiscountType ?? null,
      fields.adminDiscountValue ?? null,
      adminDiscountCents,
      subtotalCents,
      totalCents,
      fields.adminNote,
      nextStatus === "cancelled" ? 1 : 0,
      verifiedBy,
      verifiedAt,
      now,
      orderId,
    ).run();
  });

  await logActivity(
    "order_edited",
    `Order ${existing.orderNumber} edited — total ${totalCents / 100} EGP`,
    admin.email,
    null,
  );

  const order = await getOrderById(orderId);
  if (!order) throw new ApiError(500, "errors.generic");
  return { order, previousStatus: existing.status, changed: true };
}

export function orderStatusTone(status: OrderStatus): string {
  switch (status) {
    case "confirmed":
      return "olive";
    case "shipped":
      return "amber";
    case "delivered":
      return "green";
    case "cancelled":
      return "red";
    case "pending_payment_verification":
    case "pending_confirmation":
    default:
      return "sand";
  }
}

export async function deleteOrder(orderId: string, admin: SessionUser): Promise<void> {
  const existing = await getOrderById(orderId);
  if (!existing) throw new ApiError(404, "errors.notFound");

  const now = new Date().toISOString();

  await runInTransaction(async () => {
    const db = await getDb();
    const stmt = (sql: string) => prepareStatement(db, sql);

    // Restore stock if order is not cancelled
    if (existing.status !== "cancelled") {
      const items = await stmt("SELECT product_id, quantity FROM order_items WHERE order_id = ?").bind(orderId).all() as { product_id: string; quantity: number }[];
      for (const item of items) {
        await stmt("UPDATE products SET stock = stock + ?, updated_at = ? WHERE id = ?").bind(item.quantity, now, item.product_id).run();
      }
    }

    // Delete order items
    await stmt("DELETE FROM order_items WHERE order_id = ?").bind(orderId).run();

    // Delete order
    await stmt("DELETE FROM orders WHERE id = ?").bind(orderId).run();
  });

  await logActivity("order_deleted", `Order ${existing.orderNumber} deleted`, admin.email, null);
}

// Types are exported from ./types
