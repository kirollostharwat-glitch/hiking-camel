import { getDb, runInTransaction, queryOne, queryAll, execute } from "./db";
import { ApiError } from "./security";
import {
  getOrderById,
  getProduct,
  getPromoCodeByCode,
  getSettings,
  getShippingZone,
  incrementPromoCodeUsage,
  logActivityWithContext,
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

async function uniqueOrderNumber(): Promise<string> {
  for (let i = 0; i < 10; i += 1) {
    const num = generateOrderNumber();
    const existing = await queryOne<{ id: string }>(await getDb(), "SELECT id FROM orders WHERE order_number = ?", [num]);
    if (!existing) return num;
  }
  throw new Error("Unable to generate unique order number");
}

function calculateDiscount(subtotalCents: number, discountType: DiscountType, discountValue: number): number {
  if (discountType === "percent") {
    return Math.round(subtotalCents * discountValue / 100);
  }
  if (discountType === "fixed") {
    return Math.min(discountValue * 100, subtotalCents);
  }
  return 0;
}

export async function createOrder(fields: OrderFields, user: SessionUser | null, receipt: ReceiptInput): Promise<Order> {
  const db = await getDb();
  const settings = await getSettings();
  const current = new Date().toISOString();

  // Validate and fetch products
  const items: Array<{
    product: Awaited<ReturnType<typeof getProduct>>;
    quantity: number;
    unitPriceCents: number;
    originalUnitPriceCents: number | null;
    finalUnitPriceCents: number | null;
  }> = [];

  let subtotalCents = 0;

  for (const item of fields.items) {
    const product = await getProduct(item.productId);
    if (!product) throw new ApiError(400, "PRODUCT_NOT_FOUND", { fields: { productId: `Product ${item.productId} not found` } });
    if (!product.active) throw new ApiError(400, "PRODUCT_INACTIVE", { fields: { productId: `Product ${product.titleEn} is not available` } });
    if (product.stock < item.quantity) throw new ApiError(400, "INSUFFICIENT_STOCK", { fields: { productId: `Only ${product.stock} left for ${product.titleEn}` } });

    // Determine unit price (apply product-level discount if active)
    let unitPriceCents = product.priceCents;
    let originalUnitPriceCents: number | null = product.priceCents;
    let finalUnitPriceCents: number | null = product.priceCents;

    if (product.discountType !== "none" && product.discountValue > 0) {
      const now_ = new Date();
      const startsAt = product.discountStartsAt ? new Date(product.discountStartsAt) : null;
      const endsAt = product.discountEndsAt ? new Date(product.discountEndsAt) : null;
      if ((!startsAt || startsAt <= now_) && (!endsAt || endsAt >= now_)) {
        if (product.discountType === "percent") {
          finalUnitPriceCents = Math.round(product.priceCents * (1 - product.discountValue / 100));
        } else {
          finalUnitPriceCents = Math.max(0, product.priceCents - product.discountValue * 100);
        }
        unitPriceCents = finalUnitPriceCents;
      }
    }

    const lineTotal = unitPriceCents * item.quantity;
    subtotalCents += lineTotal;

    items.push({
      product,
      quantity: item.quantity,
      unitPriceCents,
      originalUnitPriceCents,
      finalUnitPriceCents,
    });
  }

  // Promo code discount
  let promoCodeId: string | null = null;
  let promoDiscountCents = 0;
  if (fields.promoCode) {
    const promoResult = await validateAndUsePromoCode(fields.promoCode, subtotalCents);
    if (promoResult) {
      promoCodeId = promoResult.promoCode.id;
      promoDiscountCents = promoResult.discountCents;
    }
  }

  // Shipping
  let shippingZoneId: string | null = null;
  let shippingZoneNameEn: string | null = null;
  let shippingZoneNameAr: string | null = null;
  let shippingFeeCents = 0;

  if (fields.fulfillmentMethod === "delivery" && fields.shippingZoneId) {
    const zone = await getShippingZone(fields.shippingZoneId);
    if (zone && zone.active) {
      shippingZoneId = zone.id;
      shippingZoneNameEn = zone.nameEn;
      shippingZoneNameAr = zone.nameAr;
      shippingFeeCents = zone.feeCents;
    }
  } else if (fields.fulfillmentMethod === "pickup") {
    const pickupEnabled = await getStoreControl("pickup_enabled");
    if (!pickupEnabled || pickupEnabled.value !== "1") {
      throw new ApiError(400, "PICKUP_DISABLED", { message: "Store pickup is currently disabled" });
    }
  }

  // Admin discount (not applicable on customer orders)
  const adminDiscountCents = 0;
  const adminDiscountType: "fixed" | "percent" | null = null;
  const adminDiscountValue: number | null = null;

  // Calculate total
  const discountCents = calculateDiscount(subtotalCents, fields.discountType, fields.discountValue);
  const totalCents = subtotalCents - discountCents - promoDiscountCents + shippingFeeCents;

  const orderNumber = await uniqueOrderNumber();
  const orderId = crypto.randomUUID();

  // Create order and items in transaction
  return runInTransaction(async (tx: Awaited<ReturnType<typeof getDb>>) => {
    // Insert order
    await execute(tx, `
      INSERT INTO orders (
        id, order_number, user_id, user_email, customer_name, phone, address, notes,
        payment_method, payment_status, status, fulfillment_method,
        shipping_zone_id, shipping_zone_name_en, shipping_zone_name_ar, shipping_fee_cents,
        discount_type, discount_value, discount_cents, discount_reason,
        promo_code_id, promo_discount_cents,
        admin_discount_cents, admin_discount_type, admin_discount_value,
        subtotal_cents, total_cents, language,
        transaction_ref, receipt_path, receipt_mime, receipt_size,
        admin_note, stock_restored, verified_by, verified_at,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, NULL, ?, ?)
    `, [
      orderId, orderNumber,
      user?.id ?? null,
      user?.email ?? fields.email ?? null,
      fields.customerName,
      fields.phone,
      fields.address,
      fields.notes ?? null,
      fields.paymentMethod,
      fields.paymentMethod === "instapay" ? "pending_verification" : "cod_unpaid",
      "pending_confirmation",
      fields.fulfillmentMethod,
      shippingZoneId,
      shippingZoneNameEn,
      shippingZoneNameAr,
      shippingFeeCents,
      fields.discountType,
      fields.discountValue,
      discountCents,
      fields.discountReason ?? null,
      promoCodeId,
      promoDiscountCents,
      adminDiscountCents,
      adminDiscountType,
      adminDiscountValue,
      subtotalCents,
      totalCents,
      fields.language,
      fields.transactionRef ?? null,
      receipt?.path ?? null,
      receipt?.mime ?? null,
      receipt?.size ?? null,
      null,
      current,
      current,
    ]);

    // Insert order items and decrement stock
    for (const item of items) {
      const itemId = crypto.randomUUID();
      const lineTotal = item.unitPriceCents * item.quantity;
      await execute(tx, `
        INSERT INTO order_items (
          id, order_id, product_id, title_en, title_ar, image_url,
          unit_price_cents, original_unit_price_cents, final_unit_price_cents,
          quantity, line_total_cents
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        itemId, orderId, item.product!.id, item.product!.titleEn, item.product!.titleAr, item.product!.imageUrl,
        item.unitPriceCents, item.originalUnitPriceCents, item.finalUnitPriceCents,
        item.quantity, lineTotal,
      ]);

      // Decrement stock
      await execute(tx, "UPDATE products SET stock = stock - ?, updated_at = ? WHERE id = ?", [item.quantity, current, item.product!.id]);
    }

    // Increment promo code usage
    if (promoCodeId) {
      await incrementPromoCodeUsage(promoCodeId);
    }

    // Log activity
    await logActivityWithContext("order_created", `Order ${orderNumber} created`, user ? { id: user.id, email: user.email, role: user.role } : (fields.email ?? "unknown"), null);

    // Return full order
    const order = await getOrderById(orderId);
    if (!order) throw new Error("Failed to retrieve created order");
    return order;
  });
}

// Re-export validateAndUsePromoCode from repo for internal use
import { validateAndUsePromoCode } from "./repo";
import crypto from "node:crypto";
import { getStoreControl } from "./repo";

export async function verifyInstaPay(orderId: string, admin: SessionUser, transactionRef: string): Promise<{ order: Order; changed: boolean }> {
  const db = await getDb();
  const current = new Date().toISOString();

  return runInTransaction(async (tx: Awaited<ReturnType<typeof getDb>>) => {
    const order = await getOrderById(orderId);
    if (!order) throw new ApiError(404, "ORDER_NOT_FOUND");
    if (order.paymentMethod !== "instapay") throw new ApiError(400, "NOT_INSTAPAY_ORDER");
    if (order.paymentStatus === "verified") throw new ApiError(400, "ALREADY_VERIFIED");

    await execute(tx, `
      UPDATE orders
      SET payment_status = 'verified', status = 'confirmed', transaction_ref = ?, verified_by = ?, verified_at = ?, updated_at = ?
      WHERE id = ?
    `, [transactionRef, admin.id, current, current, orderId]);

    await logActivityWithContext("order_payment_verified", `Order ${order.orderNumber} payment verified via InstaPay`, admin, null);

    const updated = await getOrderById(orderId);
    if (!updated) throw new Error("Failed to retrieve updated order");
    return { order: updated, changed: true };
  });
}

export async function rejectInstaPay(orderId: string, admin: SessionUser, reason: string): Promise<{ order: Order; changed: boolean }> {
  const db = await getDb();
  const current = new Date().toISOString();

  return runInTransaction(async (tx: Awaited<ReturnType<typeof getDb>>) => {
    const order = await getOrderById(orderId);
    if (!order) throw new ApiError(404, "ORDER_NOT_FOUND");
    if (order.paymentMethod !== "instapay") throw new ApiError(400, "NOT_INSTAPAY_ORDER");
    if (order.paymentStatus === "rejected") throw new ApiError(400, "ALREADY_REJECTED");

    await execute(tx, `
      UPDATE orders
      SET payment_status = 'rejected', status = 'cancelled', discount_reason = ?, updated_at = ?
      WHERE id = ?
    `, [reason, current, orderId]);

    // Restore stock
    if (order.items) {
      for (const item of order.items) {
        await execute(tx, "UPDATE products SET stock = stock + ?, updated_at = ? WHERE id = ?", [item.quantity, current, item.productId]);
      }
    }
    await execute(tx, "UPDATE orders SET stock_restored = 1 WHERE id = ?", [orderId]);

    await logActivityWithContext("order_payment_rejected", `Order ${order.orderNumber} payment rejected: ${reason}`, admin, null);

    const updated = await getOrderById(orderId);
    if (!updated) throw new Error("Failed to retrieve updated order");
    return { order: updated, changed: true };
  });
}

export async function updateOrderStatus(orderId: string, status: OrderStatus, admin: SessionUser): Promise<{ order: Order; changed: boolean }> {
  const db = await getDb();
  const current = new Date().toISOString();

  const validTransitions: Record<OrderStatus, OrderStatus[]> = {
    pending_confirmation: ["confirmed", "cancelled"],
    pending_payment_verification: ["confirmed", "cancelled"],
    confirmed: ["shipped", "cancelled"],
    shipped: ["delivered", "cancelled"],
    delivered: [],
    cancelled: [],
  };

  return runInTransaction(async (tx: Awaited<ReturnType<typeof getDb>>) => {
    const order = await getOrderById(orderId);
    if (!order) throw new ApiError(404, "ORDER_NOT_FOUND");

    const allowed = validTransitions[order.status] ?? [];
    if (!allowed.includes(status)) {
      throw new ApiError(400, "INVALID_STATUS_TRANSITION", { fields: { status: `Cannot change from ${order.status} to ${status}` } });
    }

    // If cancelling, restore stock (if not already restored)
    if (status === "cancelled" && !order.stockRestored && order.items) {
      for (const item of order.items) {
        await execute(tx, "UPDATE products SET stock = stock + ?, updated_at = ? WHERE id = ?", [item.quantity, current, item.productId]);
      }
      await execute(tx, "UPDATE orders SET stock_restored = 1 WHERE id = ?", [orderId]);
    }

    await execute(tx, "UPDATE orders SET status = ?, updated_at = ? WHERE id = ?", [status, current, orderId]);

    await logActivityWithContext("order_status_changed", `Order ${order.orderNumber} status changed from ${order.status} to ${status}`, admin, null);

    const updated = await getOrderById(orderId);
    if (!updated) throw new Error("Failed to retrieve updated order");
    return { order: updated, changed: true };
  });
}

function discountFor(order: Order, type: "admin" | "promo"): number {
  if (type === "admin") return order.adminDiscountCents;
  return order.promoDiscountCents;
}

export async function editOrder(orderId: string, fields: OrderEditFields, admin: SessionUser): Promise<{ order: Order; previousStatus: OrderStatus }> {
  const db = await getDb();
  const current = new Date().toISOString();

  return runInTransaction(async (tx: Awaited<ReturnType<typeof getDb>>) => {
    const existing = await getOrderById(orderId);
    if (!existing) throw new ApiError(404, "ORDER_NOT_FOUND");

    const previousStatus = existing.status;

    // If status is being changed, use updateOrderStatus logic
    if (fields.status && fields.status !== existing.status) {
      const result = await updateOrderStatus(orderId, fields.status as OrderStatus, admin);
      return { order: result.order, previousStatus };
    }

    // Calculate new totals if items are being updated
    let itemsToUpdate = existing.items || [];
    let subtotalCents = existing.subtotalCents;

    if (fields.items) {
      // Validate new items
      const newItems: Array<{
        productId: string;
        quantity: number;
        unitPriceCents: number;
        originalUnitPriceCents: number | null;
        finalUnitPriceCents: number | null;
      }> = [];

      let newSubtotal = 0;
      for (const item of fields.items) {
        const product = await getProduct(item.productId);
        if (!product) throw new ApiError(400, "PRODUCT_NOT_FOUND", { fields: { productId: `Product ${item.productId} not found` } });

        let unitPriceCents = product.priceCents;
        let originalUnitPriceCents: number | null = product.priceCents;
        let finalUnitPriceCents: number | null = product.priceCents;

        if (product.discountType !== "none" && product.discountValue > 0) {
          const now_ = new Date();
          const startsAt = product.discountStartsAt ? new Date(product.discountStartsAt) : null;
          const endsAt = product.discountEndsAt ? new Date(product.discountEndsAt) : null;
          if ((!startsAt || startsAt <= now_) && (!endsAt || endsAt >= now_)) {
            if (product.discountType === "percent") {
              finalUnitPriceCents = Math.round(product.priceCents * (1 - product.discountValue / 100));
            } else {
              finalUnitPriceCents = Math.max(0, product.priceCents - product.discountValue * 100);
            }
            unitPriceCents = finalUnitPriceCents;
          }
        }

        const lineTotal = unitPriceCents * item.quantity;
        newSubtotal += lineTotal;

        newItems.push({
          productId: product.id,
          quantity: item.quantity,
          unitPriceCents,
          originalUnitPriceCents,
          finalUnitPriceCents,
        });
      }

      // Calculate stock delta
      const existingQtys = new Map(existing.items?.map(i => [i.productId, i.quantity]) || []);
      for (const item of newItems) {
        const oldQty = existingQtys.get(item.productId) || 0;
        const delta = item.quantity - oldQty;
        if (delta > 0) {
          const product = await getProduct(item.productId);
          if (product && product.stock < delta) {
            throw new ApiError(400, "INSUFFICIENT_STOCK", { fields: { productId: `Only ${product?.stock} left for ${product?.titleEn}` } });
          }
        }
      }

      // Apply stock changes
      for (const item of newItems) {
        const oldQty = existingQtys.get(item.productId) || 0;
        const delta = item.quantity - oldQty;
        if (delta !== 0) {
          await execute(tx, "UPDATE products SET stock = stock - ?, updated_at = ? WHERE id = ?", [delta, current, item.productId]);
        }
      }

      // Delete old items and insert new ones
      await execute(tx, "DELETE FROM order_items WHERE order_id = ?", [orderId]);
      for (const item of newItems) {
        const itemId = crypto.randomUUID();
        const lineTotal = item.unitPriceCents * item.quantity;
        const product = await getProduct(item.productId);
        await execute(tx, `
          INSERT INTO order_items (
            id, order_id, product_id, title_en, title_ar, image_url,
            unit_price_cents, original_unit_price_cents, final_unit_price_cents,
            quantity, line_total_cents
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
          itemId, orderId, item.productId,
          product?.titleEn ?? "",
          product?.titleAr ?? "",
          product?.imageUrl ?? "",
          item.unitPriceCents, item.originalUnitPriceCents, item.finalUnitPriceCents,
          item.quantity, lineTotal,
        ]);
      }

      const productPromises = newItems.map(i => getProduct(i.productId));
      const products = await Promise.all(productPromises);
      itemsToUpdate = newItems.map((i, index) => ({
        ...i,
        id: crypto.randomUUID(),
        orderId,
        titleEn: products[index]?.titleEn ?? "",
        titleAr: products[index]?.titleAr ?? "",
        imageUrl: products[index]?.imageUrl ?? "",
        lineTotalCents: i.unitPriceCents * i.quantity,
      })) as OrderItem[];

      subtotalCents = newSubtotal;
    }

    // Recalculate discounts
    const discountCents = calculateDiscount(subtotalCents, existing.discountType, existing.discountValue);
    const promoDiscount = discountFor(existing, "promo");
    const adminDiscount = discountFor(existing, "admin");

    // Shipping fee (unchanged unless fulfillment method changes)
    let shippingFeeCents = existing.shippingFeeCents;
    if (fields.fulfillmentMethod && fields.fulfillmentMethod !== existing.fulfillmentMethod) {
      if (fields.fulfillmentMethod === "pickup") {
        shippingFeeCents = 0;
      } else if (fields.shippingZoneId) {
        const zone = await getShippingZone(fields.shippingZoneId);
        shippingFeeCents = zone?.feeCents ?? 0;
      }
    }

    const totalCents = subtotalCents - discountCents - promoDiscount - adminDiscount + shippingFeeCents;

    // Update order
    await execute(tx, `
      UPDATE orders SET
        customer_name = ?, phone = ?, address = ?, notes = ?,
        fulfillment_method = ?, shipping_zone_id = ?, shipping_zone_name_en = ?, shipping_zone_name_ar = ?, shipping_fee_cents = ?,
        discount_type = ?, discount_value = ?, discount_cents = ?, discount_reason = ?,
        subtotal_cents = ?, total_cents = ?, admin_note = ?, updated_at = ?
      WHERE id = ?
    `, [
      fields.customerName ?? existing.customerName,
      fields.phone ?? existing.phone,
      fields.address ?? existing.address,
      fields.notes ?? existing.notes,
      fields.fulfillmentMethod ?? existing.fulfillmentMethod,
      fields.shippingZoneId ?? existing.shippingZoneId,
      existing.shippingZoneNameEn,
      existing.shippingZoneNameAr,
      shippingFeeCents,
      fields.discountType ?? existing.discountType,
      fields.discountValue ?? existing.discountValue,
      discountCents,
      fields.discountReason ?? existing.discountReason,
      subtotalCents,
      totalCents,
      fields.adminNote ?? existing.adminNote,
      current,
      orderId,
    ]);

    await logActivityWithContext("order_edited", `Order ${existing.orderNumber} edited by admin`, admin, null);

    const updated = await getOrderById(orderId);
    if (!updated) throw new Error("Failed to retrieve updated order");
    return { order: updated, previousStatus };
  });
}

export function orderStatusTone(status: OrderStatus): "default" | "info" | "success" | "warning" | "destructive" {
  switch (status) {
    case "pending_confirmation":
    case "pending_payment_verification":
      return "info";
    case "confirmed":
      return "default";
    case "shipped":
      return "success";
    case "delivered":
      return "success";
    case "cancelled":
      return "destructive";
    default:
      return "default";
  }
}

export async function deleteOrder(orderId: string, admin: SessionUser): Promise<void> {
  const db = await getDb();
  const current = new Date().toISOString();

  return runInTransaction(async (tx: Awaited<ReturnType<typeof getDb>>) => {
    const order = await getOrderById(orderId);
    if (!order) throw new ApiError(404, "ORDER_NOT_FOUND");

    // Restore stock if not already restored
    if (!order.stockRestored && order.items) {
      for (const item of order.items) {
        await execute(tx, "UPDATE products SET stock = stock + ?, updated_at = ? WHERE id = ?", [item.quantity, current, item.productId]);
      }
    }

    await execute(tx, "DELETE FROM orders WHERE id = ?", [orderId]);

    await logActivityWithContext("order_deleted", `Order ${order.orderNumber} deleted by admin`, admin, null);
  });
}