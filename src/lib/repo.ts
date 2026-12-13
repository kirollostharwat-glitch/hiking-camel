import { getDb, DatabaseSync } from "./db";
import type { Product, Order, OrderListItem, User, SessionUser, CategoryEntity, CategorySlug, StoreSettings, StoreControl, DashboardStats, PromoCode, OrderItem, OrderStatus, PaymentStatus } from "./types";
import { formatEGP, localizedTitle } from "./format";
import { now } from "./db";
import { v4 as uuidv4 } from "uuid";

/**
 * Repository layer — all database queries for Cloudflare D1.
 * All functions are async and work with Cloudflare D1 Database.
 */

// ===================== Type Helpers =====================

function mapRowToProduct(row: Record<string, unknown>): Product {
  return {
    id: row.id as string,
    slug: row.slug as string,
    titleEn: row.title_en as string,
    titleAr: row.title_ar as string,
    descriptionEn: (row.description_en as string) ?? "",
    descriptionAr: (row.description_ar as string) ?? "",
    priceCents: row.price_cents as number,
    originalPriceCents: row.original_price_cents as number | null,
    discountPriceCents: row.discount_price_cents as number | null,
    stock: row.stock as number,
    lowStockThreshold: row.low_stock_threshold as number | null,
    category: row.category_id as CategorySlug,
    imageUrl: (row.image_url as string) ?? "",
    active: Boolean(row.active),
    preorderEnabled: Boolean(row.preorder_enabled),
    specWeightEn: (row.spec_weight_en as string) ?? "",
    specWeightAr: (row.spec_weight_ar as string) ?? "",
    specCapacityEn: (row.spec_capacity_en as string) ?? "",
    specCapacityAr: (row.spec_capacity_ar as string) ?? "",
    specWaterproofEn: (row.spec_waterproof_en as string) ?? "",
    specWaterproofAr: (row.spec_waterproof_ar as string) ?? "",
    specMaterialEn: (row.spec_material_en as string) ?? "",
    specMaterialAr: (row.spec_material_ar as string) ?? "",
    specSizeNotesEn: (row.spec_size_notes_en as string) ?? "",
    specSizeNotesAr: (row.spec_size_notes_ar as string) ?? "",
    discountType: row.discount_type as "none" | "fixed" | "percent",
    discountValue: row.discount_value as number,
    discountStartsAt: row.discount_starts_at as string | null,
    discountEndsAt: row.discount_ends_at as string | null,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

function mapRowToCategory(row: Record<string, unknown>): CategoryEntity {
  return {
    id: row.id as string,
    slug: row.slug as string,
    nameEn: row.name_en as string,
    nameAr: row.name_ar as string,
    descriptionEn: (row.description_en as string) ?? "",
    descriptionAr: (row.description_ar as string) ?? "",
    sortOrder: row.sort_order as number,
    active: Boolean(row.active),
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

function mapRowToOrder(row: Record<string, unknown>): Order {
  return {
    id: row.id as string,
    orderNumber: row.order_number as string,
    userId: row.user_id as string | null,
    userEmail: (row.user_email as string) ?? "",
    customerName: row.customer_name as string,
    phone: row.phone as string,
    address: row.address as string,
    notes: row.notes as string | null,
    fulfillmentMethod: row.fulfillment_method as "delivery" | "pickup",
    shippingZoneId: row.shipping_zone_id as string | null,
    shippingZoneNameEn: (row.shipping_zone_name_en as string) ?? "",
    shippingZoneNameAr: (row.shipping_zone_name_ar as string) ?? "",
    shippingFeeCents: row.shipping_fee_cents as number,
    paymentMethod: row.payment_method as "cod" | "instapay",
    paymentStatus: row.payment_status as PaymentStatus,
    status: row.status as OrderStatus,
    discountType: row.discount_type as "none" | "fixed" | "percent",
    discountValue: row.discount_value as number,
    discountCents: row.discount_cents as number,
    discountReason: row.discount_reason as string | null,
    promoCodeId: row.promo_code_id as string | null,
    promoDiscountCents: row.promo_discount_cents as number,
    adminDiscountCents: row.admin_discount_cents as number,
    adminDiscountType: row.admin_discount_type as "fixed" | "percent" | null,
    adminDiscountValue: row.admin_discount_value as number | null,
    subtotalCents: row.subtotal_cents as number,
    totalCents: row.total_cents as number,
    language: row.language as "en" | "ar",
    transactionRef: row.transaction_ref as string | null,
    receiptPath: row.receipt_path as string | null,
    receiptSize: row.receipt_size as number | null,
    receiptMime: row.receipt_mime as string | null,
    adminNote: row.admin_note as string | null,
    stockRestored: Boolean(row.stock_restored),
    verifiedBy: row.verified_by as string | null,
    verifiedAt: row.verified_at as string | null,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

function mapRowToOrderItem(row: Record<string, unknown>): OrderItem {
  return {
    id: row.id as string,
    orderId: row.order_id as string,
    productId: row.product_id as string,
    titleEn: row.title_en as string,
    titleAr: row.title_ar as string,
    imageUrl: (row.image_url as string) ?? "",
    unitPriceCents: row.unit_price_cents as number,
    originalUnitPriceCents: row.original_unit_price_cents as number | null,
    finalUnitPriceCents: row.final_unit_price_cents as number | null,
    quantity: row.quantity as number,
    lineTotalCents: row.line_total_cents as number,
  };
}

function mapRowToUser(row: Record<string, unknown>): User {
  return {
    id: row.id as string,
    email: row.email as string,
    passwordHash: row.password_hash as string | null,
    name: row.name as string,
    phone: row.phone as string | null,
    role: row.role as "client" | "admin",
    language: row.language as "en" | "ar",
    provider: row.provider as "credentials" | "google",
    sessionVersion: row.session_version as number,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

function mapRowToPromoCode(row: Record<string, unknown>): PromoCode {
  return {
    id: row.id as string,
    code: row.code as string,
    discountType: row.type === "percent" ? "percentage" : "fixed",
    discountValue: row.value as number,
    isActive: Boolean(row.active),
    expiresAt: row.ends_at as string | null,
    maxUses: row.max_uses as number | null,
    usedCount: row.used_count as number,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

function mapRowToSessionUser(row: Record<string, unknown>): SessionUser {
  return {
    id: row.id as string,
    email: row.email as string,
    name: row.name as string,
    role: row.role as "client" | "admin",
    language: row.language as "en" | "ar",
  };
}

// ===================== Products =====================

export async function listProducts(options: { activeOnly?: boolean; category?: string; limit?: number; offset?: number } = {}): Promise<Product[]> {
  const db = await getDb();
  const { activeOnly = false, category, limit, offset } = options;

  let sql = "SELECT * FROM products WHERE 1=1";
  const params: (string | number)[] = [];

  if (activeOnly) {
    sql += " AND active = 1";
  }
  if (category) {
    sql += " AND category_id = ?";
    params.push(category);
  }
  sql += " ORDER BY created_at DESC";
  if (limit) {
    sql += " LIMIT ?";
    params.push(limit);
  }
  if (offset) {
    sql += " OFFSET ?";
    params.push(offset);
  }

  if (db instanceof DatabaseSync) {
    const stmt = db.prepare(sql);
    const rows = params.length ? stmt.all(...params) : stmt.all();
    return rows.map(mapRowToProduct);
  } else {
    const stmt = db.prepare(sql);
    if (params.length) stmt.bind(...params);
    const rows = await stmt.all();
    return rows.map(mapRowToProduct);
  }
}

export async function getProductCountByCategory(categoryId: string): Promise<number> {
  const db = await getDb();
  if (db instanceof DatabaseSync) {
    const row = db.prepare("SELECT COUNT(*) as count FROM products WHERE category_id = ? AND active = 1").get(categoryId) as { count: number } | null;
    return row?.count ?? 0;
  } else {
    const row = await db.prepare("SELECT COUNT(*) as count FROM products WHERE category_id = ? AND active = 1").bind(categoryId).get() as { count: number } | null;
    return row?.count ?? 0;
  }
}

export async function getProduct(id: string): Promise<Product | null> {
  const db = await getDb();
  if (db instanceof DatabaseSync) {
    const row = db.prepare("SELECT * FROM products WHERE id = ?").get(id);
    return row ? mapRowToProduct(row) : null;
  } else {
    const row = await db.prepare("SELECT * FROM products WHERE id = ?").bind(id).get();
    return row ? mapRowToProduct(row) : null;
  }
}

export async function createProduct(data: Omit<Product, "createdAt" | "updatedAt">): Promise<Product> {
  const db = await getDb();
  const current = now();
  const id = data.id || uuidv4();

  if (db instanceof DatabaseSync) {
    db.prepare(`
      INSERT INTO products (id, title_en, title_ar, description_en, description_ar, price_cents, stock, category_id, image_url, active, created_at, updated_at, discount_type, discount_value, discount_starts_at, discount_ends_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      data.titleEn,
      data.titleAr,
      data.descriptionEn ?? null,
      data.descriptionAr ?? null,
      data.priceCents,
      data.stock,
      data.category,
      data.imageUrl ?? null,
      data.active ? 1 : 0,
      current,
      current,
      data.discountType,
      data.discountValue,
      data.discountStartsAt ?? null,
      data.discountEndsAt ?? null
    );
  } else {
    await db.prepare(`
      INSERT INTO products (id, title_en, title_ar, description_en, description_ar, price_cents, stock, category_id, image_url, active, created_at, updated_at, discount_type, discount_value, discount_starts_at, discount_ends_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      id,
      data.titleEn,
      data.titleAr,
      data.descriptionEn ?? null,
      data.descriptionAr ?? null,
      data.priceCents,
      data.stock,
      data.category,
      data.imageUrl ?? null,
      data.active ? 1 : 0,
      current,
      current,
      data.discountType,
      data.discountValue,
      data.discountStartsAt ?? null,
      data.discountEndsAt ?? null
    ).run();
  }

  const product = await getProduct(id);
  if (!product) throw new Error("Product creation failed");
  return product;
}

export async function updateProduct(id: string, data: Partial<Product>): Promise<Product> {
  const db = await getDb();
  const current = now();
  const fields: string[] = [];
  const params: (string | number | null)[] = [];

  const allowedFields = ["titleEn", "titleAr", "descriptionEn", "descriptionAr", "priceCents", "stock", "category", "imageUrl", "active", "discountType", "discountValue", "discountStartsAt", "discountEndsAt"];
  const fieldMap: Record<string, string> = {
    titleEn: "title_en",
    titleAr: "title_ar",
    descriptionEn: "description_en",
    descriptionAr: "description_ar",
    priceCents: "price_cents",
    stock: "stock",
    category: "category_id",
    imageUrl: "image_url",
    active: "active",
    discountType: "discount_type",
    discountValue: "discount_value",
    discountStartsAt: "discount_starts_at",
    discountEndsAt: "discount_ends_at",
  };

  for (const [key, value] of Object.entries(data)) {
    if (allowedFields.includes(key) && value !== undefined) {
      fields.push(`${fieldMap[key]} = ?`);
      params.push(value === null ? null : (typeof value === "boolean" ? (value ? 1 : 0) : value));
    }
  }

  if (fields.length === 0) {
    const existing = await getProduct(id);
    if (!existing) throw new Error("Product not found");
    return existing;
  }

  fields.push("updated_at = ?");
  params.push(current);
  params.push(id);

  if (db instanceof DatabaseSync) {
    db.prepare(`UPDATE products SET ${fields.join(", ")} WHERE id = ?`).run(...params);
  } else {
    await db.prepare(`UPDATE products SET ${fields.join(", ")} WHERE id = ?`).bind(...params).run();
  }

  const product = await getProduct(id);
  if (!product) throw new Error("Product not found after update");
  return product;
}

export async function deleteProduct(id: string): Promise<void> {
  const db = await getDb();
  if (db instanceof DatabaseSync) {
    db.prepare("DELETE FROM products WHERE id = ?").run(id);
  } else {
    await db.prepare("DELETE FROM products WHERE id = ?").bind(id).run();
  }
}

// ===================== Categories =====================

export async function listCategories(): Promise<CategoryEntity[]> {
  const db = await getDb();
  const rows = await db.prepare("SELECT * FROM categories ORDER BY sort_order, name_en").all();
  return rows.map((row: Record<string, unknown>) => ({
    id: row.id as string,
    slug: row.slug as string,
    nameEn: row.name_en as string,
    nameAr: row.name_ar as string,
    descriptionEn: (row.description_en as string) ?? "",
    descriptionAr: (row.description_ar as string) ?? "",
    sortOrder: row.sort_order as number,
    active: Boolean(row.active),
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  }));
}

export async function getCategory(id: string): Promise<CategoryEntity | null> {
  const db = await getDb();
  if (db instanceof DatabaseSync) {
    const row = db.prepare("SELECT * FROM categories WHERE id = ?").get(id);
    return row ? {
      id: row.id as string,
      slug: row.slug as string,
      nameEn: row.name_en as string,
      nameAr: row.name_ar as string,
      descriptionEn: (row.description_en as string) ?? "",
      descriptionAr: (row.description_ar as string) ?? "",
      sortOrder: row.sort_order as number,
      active: Boolean(row.active),
      createdAt: row.created_at as string,
      updatedAt: row.updated_at as string,
    } : null;
  } else {
    const row = await db.prepare("SELECT * FROM categories WHERE id = ?").bind(id).get();
    return row ? {
      id: row.id as string,
      slug: row.slug as string,
      nameEn: row.name_en as string,
      nameAr: row.name_ar as string,
      descriptionEn: (row.description_en as string) ?? "",
      descriptionAr: (row.description_ar as string) ?? "",
      sortOrder: row.sort_order as number,
      active: Boolean(row.active),
      createdAt: row.created_at as string,
      updatedAt: row.updated_at as string,
    } : null;
  }
}

export async function createCategory(data: Omit<CategoryEntity, "createdAt" | "updatedAt" | "id"> & { id?: string }): Promise<CategoryEntity> {
  const db = await getDb();
  const current = now();
  const id = data.id || uuidv4();

  if (db instanceof DatabaseSync) {
    db.prepare(`
      INSERT INTO categories (id, slug, name_en, name_ar, description_en, description_ar, sort_order, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, data.slug, data.nameEn, data.nameAr, data.descriptionEn ?? null, data.descriptionAr ?? null, data.sortOrder, current, current);
  } else {
    await db.prepare(`
      INSERT INTO categories (id, slug, name_en, name_ar, description_en, description_ar, sort_order, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(id, data.slug, data.nameEn, data.nameAr, data.descriptionEn ?? null, data.descriptionAr ?? null, data.sortOrder, current, current).run();
  }

  const cat = await getCategory(id);
  if (!cat) throw new Error("Category creation failed");
  return cat;
}

export async function updateCategory(id: string, data: Partial<CategoryEntity>): Promise<CategoryEntity> {
  const db = await getDb();
  const current = now();
  const fields: string[] = [];
  const params: (string | number | null)[] = [];

  const allowedFields = ["slug", "nameEn", "nameAr", "descriptionEn", "descriptionAr", "sortOrder"];
  const fieldMap: Record<string, string> = {
    slug: "slug",
    nameEn: "name_en",
    nameAr: "name_ar",
    descriptionEn: "description_en",
    descriptionAr: "description_ar",
    sortOrder: "sort_order",
  };

  for (const [key, value] of Object.entries(data)) {
    if (["slug", "nameEn", "nameAr", "descriptionEn", "descriptionAr", "sortOrder"].includes(key) && value !== undefined) {
      fields.push(`${key === "slug" ? "slug" : key === "nameEn" ? "name_en" : key === "nameAr" ? "name_ar" : key === "descriptionEn" ? "description_en" : key === "descriptionAr" ? "description_ar" : "sort_order"} = ?`);
      params.push(typeof value === "boolean" ? (value ? 1 : 0) : value);
    }
  }

  if (fields.length === 0) {
    const existing = await getCategory(id);
    if (!existing) throw new Error("Category not found");
    return existing;
  }

  fields.push("updated_at = ?");
  params.push(current);
  params.push(id);

  if (db instanceof DatabaseSync) {
    db.prepare(`UPDATE categories SET ${fields.join(", ")} WHERE id = ?`).run(...params);
  } else {
    await db.prepare(`UPDATE categories SET ${fields.join(", ")} WHERE id = ?`).bind(...params).run();
  }

  const cat = await getCategory(id);
  if (!cat) throw new Error("Category not found after update");
  return cat;
}

export async function deleteCategory(id: string): Promise<void> {
  const db = await getDb();
  if (db instanceof DatabaseSync) {
    db.prepare("DELETE FROM categories WHERE id = ?").run(id);
  } else {
    await db.prepare("DELETE FROM categories WHERE id = ?").bind(id).run();
  }
}

// ===================== Orders =====================

export async function listOrders(options: { status?: OrderStatus | "all"; payment?: PaymentStatus | "all"; limit?: number; offset?: number; userId?: string } = {}): Promise<OrderListItem[]> {
  const db = await getDb();
  const { status, payment, limit, offset, userId } = options;

  let sql = `
    SELECT o.*, COUNT(oi.id) as item_count
    FROM orders o
    LEFT JOIN order_items oi ON oi.order_id = o.id
    WHERE 1=1
  `;
  const params: (string | number)[] = [];

  if (status && status !== "all") {
    sql += " AND o.status = ?";
    params.push(status);
  }
  if (payment && payment !== "all") {
    sql += " AND o.payment_status = ?";
    params.push(payment);
  }
  if (userId) {
    sql += " AND o.user_id = ?";
    params.push(userId);
  }

  sql += " GROUP BY o.id ORDER BY o.created_at DESC";

  if (limit) {
    sql += " LIMIT ?";
    params.push(limit);
  }
  if (offset) {
    sql += " OFFSET ?";
    params.push(offset);
  }

  if (db instanceof DatabaseSync) {
    const stmt = db.prepare(sql);
    const rows = params.length ? stmt.all(...params) : stmt.all();
    return rows.map((row: Record<string, unknown>) => ({
      id: row.id as string,
      orderNumber: row.order_number as string,
      userId: row.user_id as string | null,
      userEmail: (row.user_email as string) ?? "",
      customerName: row.customer_name as string,
      phone: row.phone as string,
      address: row.address as string,
      notes: row.notes as string | null,
      fulfillmentMethod: row.fulfillment_method as "delivery" | "pickup",
      shippingZoneId: row.shipping_zone_id as string | null,
      shippingZoneNameEn: (row.shipping_zone_name_en as string) ?? "",
      shippingZoneNameAr: (row.shipping_zone_name_ar as string) ?? "",
      shippingFeeCents: row.shipping_fee_cents as number,
      paymentMethod: row.payment_method as "cod" | "instapay",
      paymentStatus: row.payment_status as PaymentStatus,
      status: row.status as OrderStatus,
      discountType: row.discount_type as "none" | "fixed" | "percent",
      discountValue: row.discount_value as number,
      discountCents: row.discount_cents as number,
      discountReason: row.discount_reason as string | null,
      promoCodeId: row.promo_code_id as string | null,
      promoDiscountCents: row.promo_discount_cents as number,
      adminDiscountCents: row.admin_discount_cents as number,
      adminDiscountType: row.admin_discount_type as "fixed" | "percent" | null,
      adminDiscountValue: row.admin_discount_value as number | null,
      subtotalCents: row.subtotal_cents as number,
      totalCents: row.total_cents as number,
      language: row.language as "en" | "ar",
      transactionRef: row.transaction_ref as string | null,
      receiptPath: row.receipt_path as string | null,
      receiptSize: row.receipt_size as number | null,
      receiptMime: row.receipt_mime as string | null,
      adminNote: row.admin_note as string | null,
      stockRestored: Boolean(row.stock_restored),
      verifiedBy: row.verified_by as string | null,
      verifiedAt: row.verified_at as string | null,
      createdAt: row.created_at as string,
      updatedAt: row.updated_at as string,
      itemCount: row.item_count as number,
      itemsPreview: "", // Will be populated by caller if needed
    }));
  } else {
    const stmt = db.prepare(sql);
    if (params.length) stmt.bind(...params);
    const rows = await stmt.all();
    return rows.map((row: Record<string, unknown>) => ({
      id: row.id as string,
      orderNumber: row.order_number as string,
      userId: row.user_id as string | null,
      userEmail: (row.user_email as string) ?? "",
      customerName: row.customer_name as string,
      phone: row.phone as string,
      address: row.address as string,
      notes: row.notes as string | null,
      fulfillmentMethod: row.fulfillment_method as "delivery" | "pickup",
      shippingZoneId: row.shipping_zone_id as string | null,
      shippingZoneNameEn: (row.shipping_zone_name_en as string) ?? "",
      shippingZoneNameAr: (row.shipping_zone_name_ar as string) ?? "",
      shippingFeeCents: row.shipping_fee_cents as number,
      paymentMethod: row.payment_method as "cod" | "instapay",
      paymentStatus: row.payment_status as PaymentStatus,
      status: row.status as OrderStatus,
      discountType: row.discount_type as "none" | "fixed" | "percent",
      discountValue: row.discount_value as number,
      discountCents: row.discount_cents as number,
      discountReason: row.discount_reason as string | null,
      promoCodeId: row.promo_code_id as string | null,
      promoDiscountCents: row.promo_discount_cents as number,
      adminDiscountCents: row.admin_discount_cents as number,
      adminDiscountType: row.admin_discount_type as "fixed" | "percent" | null,
      adminDiscountValue: row.admin_discount_value as number | null,
      subtotalCents: row.subtotal_cents as number,
      totalCents: row.total_cents as number,
      language: row.language as "en" | "ar",
      transactionRef: row.transaction_ref as string | null,
      receiptPath: row.receipt_path as string | null,
      receiptSize: row.receipt_size as number | null,
      receiptMime: row.receipt_mime as string | null,
      adminNote: row.admin_note as string | null,
      stockRestored: Boolean(row.stock_restored),
      verifiedBy: row.verified_by as string | null,
      verifiedAt: row.verified_at as string | null,
      createdAt: row.created_at as string,
      updatedAt: row.updated_at as string,
      itemCount: row.item_count as number,
      itemsPreview: "", // Will be populated by caller if needed
    }));
  }
}

export async function getOrder(id: string): Promise<Order | null> {
  const db = await getDb();
  if (db instanceof DatabaseSync) {
    const row = db.prepare("SELECT * FROM orders WHERE id = ?").get(id);
    return row ? mapRowToOrder(row) : null;
  } else {
    const row = await db.prepare("SELECT * FROM orders WHERE id = ?").bind(id).get();
    return row ? mapRowToOrder(row) : null;
  }
}

export async function getOrderById(id: string): Promise<Order | null> {
  return getOrder(id);
}

export async function getOrderWithItems(id: string): Promise<{ order: Order; items: OrderItem[] } | null> {
  const db = await getDb();
  if (db instanceof DatabaseSync) {
    const orderRow = db.prepare("SELECT * FROM orders WHERE id = ?").get(id);
    if (!orderRow) return null;

    const itemsRows = db.prepare("SELECT * FROM order_items WHERE order_id = ?").all(id);
    const items = itemsRows.map(mapRowToOrderItem);

    return { order: mapRowToOrder(orderRow), items };
  } else {
    const orderRow = await db.prepare("SELECT * FROM orders WHERE id = ?").bind(id).get();
    if (!orderRow) return null;

    const itemsRows = await db.prepare("SELECT * FROM order_items WHERE order_id = ?").bind(id).all();
    const items = itemsRows.map(mapRowToOrderItem);

    return { order: mapRowToOrder(orderRow), items };
  }
}

export async function createOrder(data: Omit<Order, "id" | "createdAt" | "updatedAt"> & { items: Omit<OrderItem, "id" | "orderId" | "lineTotalCents">[] }): Promise<Order> {
  const db = await getDb();
  const current = now();
  const id = uuidv4();

  // Calculate line totals
  const itemsWithTotals = data.items.map(item => ({
    ...item,
    lineTotalCents: item.unitPriceCents * item.quantity,
  }));

  const totalCents = itemsWithTotals.reduce((sum, item) => sum + item.lineTotalCents, 0);
  const discountCents = data.discountType === "fixed" ? Math.round(data.discountValue * 100) : data.discountType === "percent" ? Math.round(totalCents * data.discountValue / 100) : 0;
  const finalTotal = Math.max(0, totalCents - discountCents);

  // Generate order number
  const orderNumber = `HC-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;

  // Insert order
  if (db instanceof DatabaseSync) {
    db.prepare(`
      INSERT INTO orders (id, order_number, user_id, user_email, customer_name, phone, address, notes, fulfillment_method, shipping_zone_id, payment_method, payment_status, status, total_cents, discount_type, discount_value, discount_reason, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      orderNumber,
      data.userId ?? null,
      data.userEmail ?? null,
      data.customerName,
      data.phone,
      data.address,
      data.notes ?? null,
      data.fulfillmentMethod,
      data.shippingZoneId ?? null,
      data.paymentMethod,
      data.paymentStatus,
      data.status,
      finalTotal,
      data.discountType,
      data.discountValue,
      data.discountReason ?? null,
      current,
      current
    );
  } else {
    await db.prepare(`
      INSERT INTO orders (id, order_number, user_id, user_email, customer_name, phone, address, notes, fulfillment_method, shipping_zone_id, payment_method, payment_status, status, total_cents, discount_type, discount_value, discount_reason, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      id,
      orderNumber,
      data.userId ?? null,
      data.userEmail ?? null,
      data.customerName,
      data.phone,
      data.address,
      data.notes ?? null,
      data.fulfillmentMethod,
      data.shippingZoneId ?? null,
      data.paymentMethod,
      data.paymentStatus,
      data.status,
      finalTotal,
      data.discountType,
      data.discountValue,
      data.discountReason ?? null,
      current,
      current
    ).run();
  }

  // Insert items
  for (const item of data.items) {
    if (db instanceof DatabaseSync) {
      db.prepare(`
        INSERT INTO order_items (id, order_id, product_id, title_en, title_ar, unit_price_cents, quantity, line_total_cents, image_url)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        uuidv4(),
        id,
        item.productId,
        item.titleEn,
        item.titleAr,
        item.unitPriceCents,
        item.quantity,
        item.lineTotalCents,
        item.imageUrl ?? null
      );
    } else {
      await db.prepare(`
        INSERT INTO order_items (id, order_id, product_id, title_en, title_ar, unit_price_cents, quantity, line_total_cents, image_url)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        uuidv4(),
        id,
        item.productId,
        item.titleEn,
        item.titleAr,
        item.unitPriceCents,
        item.quantity,
        item.lineTotalCents,
        item.imageUrl ?? null
      ).run();
    }
  }

  const order = await getOrder(id);
  if (!order) throw new Error("Order creation failed");
  return order;
}

export async function updateOrder(id: string, data: Partial<Order>): Promise<Order> {
  const db = await getDb();
  const current = now();
  const fields: string[] = [];
  const params: (string | number | null)[] = [];

  const allowedFields = ["customerName", "phone", "address", "notes", "fulfillmentMethod", "shippingZoneId", "paymentMethod", "paymentStatus", "status", "discountType", "discountValue", "discountReason", "adminNote", "transactionRef", "verifiedAt"];
  const fieldMap: Record<string, string> = {
    customerName: "customer_name",
    phone: "phone",
    address: "address",
    notes: "notes",
    fulfillmentMethod: "fulfillment_method",
    shippingZoneId: "shipping_zone_id",
    paymentMethod: "payment_method",
    paymentStatus: "payment_status",
    status: "status",
    discountType: "discount_type",
    discountValue: "discount_value",
    discountReason: "discount_reason",
    adminNote: "admin_note",
    transactionRef: "transaction_ref",
    verifiedAt: "verified_at",
  };

  // Filter data to only allowed fields to avoid type issues with Order.items
  const filteredData: Record<string, unknown> = {};
  for (const key of allowedFields) {
    if (key in data && data[key as keyof typeof data] !== undefined) {
      filteredData[key] = data[key as keyof typeof data];
    }
  }

  for (const [key, value] of Object.entries(filteredData)) {
    if (value === undefined) continue;
    fields.push(`${fieldMap[key]} = ?`);
    const paramValue: string | number | null = value === null ? null : (typeof value === "boolean" ? (value ? 1 : 0) : value as string | number);
    params.push(paramValue);
  }

  if (fields.length > 0) {
    fields.push("updated_at = ?");
    params.push(current);
    params.push(id);
    if (db instanceof DatabaseSync) {
      db.prepare(`UPDATE orders SET ${fields.join(", ")} WHERE id = ?`).run(...params);
    } else {
      await db.prepare(`UPDATE orders SET ${fields.join(", ")} WHERE id = ?`).bind(...params).run();
    }
  }

  const order = await getOrder(id);
  if (!order) throw new Error("Order not found");
  return order;
}

export async function deleteOrder(id: string): Promise<void> {
  const db = await getDb();
  if (db instanceof DatabaseSync) {
    db.prepare("DELETE FROM orders WHERE id = ?").run(id);
  } else {
    await db.prepare("DELETE FROM orders WHERE id = ?").bind(id).run();
  }
}

export async function listAllOrdersWithItems(): Promise<Order[]> {
  const db = await getDb();
  if (db instanceof DatabaseSync) {
    const rows = db.prepare("SELECT * FROM orders ORDER BY created_at DESC").all();
    const orders = rows.map(mapRowToOrder);
    return orders;
  } else {
    const rows = await db.prepare("SELECT * FROM orders ORDER BY created_at DESC").all();
    const orders = rows.map(mapRowToOrder);
    return orders;
}
}

// ===================== Users =====================

export async function getUserByEmail(email: string): Promise<User | null> {
  const db = await getDb();
  if (db instanceof DatabaseSync) {
    const row = db.prepare("SELECT * FROM users WHERE email = ? COLLATE NOCASE").get(email);
    return row ? mapRowToUser(row) : null;
  } else {
    const row = await db.prepare("SELECT * FROM users WHERE email = ? COLLATE NOCASE").bind(email).get();
    return row ? mapRowToUser(row) : null;
  }
}

export async function getUserById(id: string): Promise<User | null> {
  const db = await getDb();
  if (db instanceof DatabaseSync) {
    const row = db.prepare("SELECT * FROM users WHERE id = ?").get(id);
    return row ? mapRowToUser(row) : null;
  } else {
    const row = await db.prepare("SELECT * FROM users WHERE id = ?").bind(id).get();
    return row ? mapRowToUser(row) : null;
  }
}

export async function createUser(data: Omit<User, "id" | "createdAt" | "updatedAt" | "sessionVersion">): Promise<User> {
  const db = await getDb();
  const current = now();
  const id = uuidv4();

  if (db instanceof DatabaseSync) {
    db.prepare(`
      INSERT INTO users (id, email, password_hash, name, phone, role, language, provider, session_version, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `).run(id, data.email, data.passwordHash, data.name, data.phone ?? null, data.role, data.language, data.provider, current, current);
  } else {
    await db.prepare(`
      INSERT INTO users (id, email, password_hash, name, phone, role, language, provider, session_version, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `).bind(id, data.email, data.passwordHash, data.name, data.phone ?? null, data.role, data.language, data.provider, current, current).run();
  }

  const user = await getUserById(id);
  if (!user) throw new Error("User creation failed");
  return user;
}

export async function updateUserLanguage(id: string, language: "en" | "ar"): Promise<void> {
  const db = await getDb();
  const current = now();
  if (db instanceof DatabaseSync) {
    db.prepare("UPDATE users SET language = ?, updated_at = ? WHERE id = ?").run(language, current, id);
  } else {
    await db.prepare("UPDATE users SET language = ?, updated_at = ? WHERE id = ?").bind(language, current, id).run();
  }
}

export async function updateUserSessionVersion(id: string, sessionVersion: number): Promise<void> {
  const db = await getDb();
  const current = now();
  if (db instanceof DatabaseSync) {
    db.prepare("UPDATE users SET session_version = ?, updated_at = ? WHERE id = ?").run(sessionVersion, current, id);
  } else {
    await db.prepare("UPDATE users SET session_version = ?, updated_at = ? WHERE id = ?").bind(sessionVersion, current, id).run();
  }
}

// ===================== Settings =====================

function getDefaultSettings(): StoreSettings {
  return {
    instapayIpa: "",
    instapayPhone: "",
    supportEmail: "hikingcameleg@gmail.com",
    instagramUrl: "https://instagram.com/hikingcameleg",
    shippingFeeCents: 5000,
    lowStockThreshold: 5,
    pickupEnabled: false,
    pickupLocationEn: "",
    pickupLocationAr: "",
    pickupHoursEn: "",
    pickupHoursAr: "",
    whatsappNumber: "",
    announcementEnabled: false,
    announcementTextEn: "",
    announcementTextAr: "",
    announcementLink: "",
    announcementStyle: "bar",
    announcementBgColor: "#3A462B",
    announcementTextColor: "#F7F4EC",
    promoCodeEnabled: true,
  };
}

export async function getSettings(): Promise<StoreSettings> {
  const db = await getDb();
  const defaults = getDefaultSettings();
  const validKeys = new Set(Object.keys(defaults) as (keyof StoreSettings)[]);
  if (db instanceof DatabaseSync) {
    const rows = db.prepare("SELECT key, value FROM app_settings").all();
    const settings: Record<string, string> = {};
    for (const k of Object.keys(defaults)) {
      const v = defaults[k as keyof StoreSettings];
      settings[k] = typeof v === 'string' ? v : String(v);
    }
    for (const row of rows) {
      const key = row.key as string;
      if (validKeys.has(key as keyof StoreSettings)) {
        settings[key] = row.value as string;
      }
    }
    return settings as unknown as StoreSettings;
  } else {
    const rows = await db.prepare("SELECT key, value FROM app_settings").all();
    const settings: Record<string, string> = {};
    for (const k of Object.keys(defaults)) {
      const v = defaults[k as keyof StoreSettings];
      settings[k] = typeof v === 'string' ? v : String(v);
    }
    for (const row of rows) {
      const key = row.key as string;
      if (validKeys.has(key as keyof StoreSettings)) {
        settings[key] = row.value as string;
      }
    }
    return settings as unknown as StoreSettings;
  }
}

export async function updateSettings(settings: Partial<StoreSettings>): Promise<StoreSettings> {
  const db = await getDb();
  const convertValue = (v: unknown): string | number => {
    if (typeof v === 'boolean') return v ? 1 : 0;
    return v as string | number;
  };
  if (db instanceof DatabaseSync) {
    for (const [key, value] of Object.entries(settings)) {
      db.prepare("INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)").run(key, convertValue(value));
    }
  } else {
    for (const [key, value] of Object.entries(settings)) {
      await db.prepare("INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)").bind(key, convertValue(value)).run();
    }
  }
  return getSettings();
}

export async function saveSetting(key: string, value: string): Promise<void> {
  const db = await getDb();
  if (db instanceof DatabaseSync) {
    db.prepare("INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)").run(key, value);
  } else {
    await db.prepare("INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)").bind(key, value).run();
  }
}

export async function getStoreControls(): Promise<StoreControl[]> {
  const db = await getDb();
  if (db instanceof DatabaseSync) {
    const rows = db.prepare("SELECT key, value, updated_by, updated_at FROM store_controls").all();
    return rows.map(row => ({
      key: row.key as string,
      value: row.value as string,
      updatedBy: row.updated_by as string,
      updatedAt: row.updated_at as string,
    }));
  } else {
    const rows = await db.prepare("SELECT key, value, updated_by, updated_at FROM store_controls").all();
    return rows.map(row => ({
      key: row.key as string,
      value: row.value as string,
      updatedBy: row.updated_by as string,
      updatedAt: row.updated_at as string,
    }));
  }
}

export async function updateStoreControls(controls: Partial<Record<string, string>>): Promise<StoreControl[]> {
  const db = await getDb();
  const current = now();
  if (db instanceof DatabaseSync) {
    for (const [key, value] of Object.entries(controls)) {
      if (value === undefined) continue;
      db.prepare("INSERT OR REPLACE INTO store_controls (key, value, updated_by, updated_at) VALUES (?, ?, ?, ?)").run(key, value, "api", current);
    }
  } else {
    for (const [key, value] of Object.entries(controls)) {
      if (value === undefined) continue;
      await db.prepare("INSERT OR REPLACE INTO store_controls (key, value, updated_by, updated_at) VALUES (?, ?, ?, ?)").bind(key, value, "api", current).run();
    }
  }
  return getStoreControls();
}

export async function setStoreControl(key: string, value: string, actorEmail?: string): Promise<void> {
  const db = await getDb();
  const current = now();
  if (db instanceof DatabaseSync) {
    db.prepare("INSERT OR REPLACE INTO store_controls (key, value, updated_by, updated_at) VALUES (?, ?, ?, ?)").run(key, value, actorEmail ?? "api", current);
  } else {
    await db.prepare("INSERT OR REPLACE INTO store_controls (key, value, updated_by, updated_at) VALUES (?, ?, ?, ?)").bind(key, value, actorEmail ?? "api", current).run();
  }
  if (actorEmail) {
    await logActivity("controls_updated", `Updated ${key} to ${value}`, actorEmail, "api");
  }
}

// ===================== Dashboard Stats =====================

export async function getDashboardStats(lowStockThreshold: number): Promise<DashboardStats> {
  const db = await getDb();

  if (db instanceof DatabaseSync) {
    const [ordersTotal, ordersToday, awaitingPayment, revenueCents, lowStock, usersTotal] = [
      db.prepare("SELECT COUNT(*) as count FROM orders").get() as { count: number },
      db.prepare("SELECT COUNT(*) as count FROM orders WHERE date(created_at) = date('now')").get() as { count: number },
      db.prepare("SELECT COUNT(*) as count FROM orders WHERE payment_status = 'pending_verification'").get() as { count: number },
      db.prepare("SELECT COALESCE(SUM(total_cents), 0) as total FROM orders WHERE payment_status = 'verified'").get() as { total: number },
      db.prepare("SELECT COUNT(*) as count FROM products WHERE stock > 0 AND stock <= ? AND active = 1").get(lowStockThreshold) as { count: number },
      db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'customer'").get() as { count: number },
    ];

    return {
      ordersTotal: ordersTotal.count,
      ordersToday: ordersToday.count,
      awaitingPayment: awaitingPayment.count,
      revenueCents: revenueCents.total,
      lowStock: lowStock.count,
      usersTotal: usersTotal.count,
    };
  } else {
    const [ordersTotal, ordersToday, awaitingPayment, revenueCents, lowStock, usersTotal] = await Promise.all([
      db.prepare("SELECT COUNT(*) as count FROM orders").bind().get() as Promise<{ count: number }>,
      db.prepare("SELECT COUNT(*) as count FROM orders WHERE date(created_at) = date('now')").bind().get() as Promise<{ count: number }>,
      db.prepare("SELECT COUNT(*) as count FROM orders WHERE payment_status = 'pending_verification'").bind().get() as Promise<{ count: number }>,
      db.prepare("SELECT COALESCE(SUM(total_cents), 0) as total FROM orders WHERE payment_status = 'verified'").bind().get() as Promise<{ total: number }>,
      db.prepare("SELECT COUNT(*) as count FROM products WHERE stock > 0 AND stock <= ? AND active = 1").bind(lowStockThreshold).get() as Promise<{ count: number }>,
      db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'customer'").bind().get() as Promise<{ count: number }>,
    ]);

    return {
      ordersTotal: ordersTotal.count,
      ordersToday: ordersToday.count,
      awaitingPayment: awaitingPayment.count,
      revenueCents: revenueCents.total,
      lowStock: lowStock.count,
      usersTotal: usersTotal.count,
    };
  }
}

// ===================== Activity =====================

export async function getActivity(limit: number = 10): Promise<{ id: string; action: string; detail: string; actorEmail: string | null; createdAt: string }[]> {
  const db = await getDb();
  if (db instanceof DatabaseSync) {
    const rows = db.prepare("SELECT * FROM activity_log ORDER BY created_at DESC LIMIT ?").all(limit);
    return rows.map(row => ({
      id: row.id as string,
      action: row.action as string,
      detail: row.detail as string,
      actorEmail: row.actor_email as string | null,
      createdAt: row.created_at as string,
    }));
  } else {
    const rows = await db.prepare("SELECT * FROM activity_log ORDER BY created_at DESC LIMIT ?").bind(limit).all();
    return rows.map(row => ({
      id: row.id as string,
      action: row.action as string,
      detail: row.detail as string,
      actorEmail: row.actor_email as string | null,
      createdAt: row.created_at as string,
    }));
  }
}

export async function logActivity(action: string, detail: string, actorEmail: string | null, ipAddress: string | null): Promise<void> {
  const db = await getDb();
  const current = now();
  if (db instanceof DatabaseSync) {
    db.prepare("INSERT INTO activity_log (id, action, detail, actor_email, ip_address, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(uuidv4(), action, detail, actorEmail, ipAddress, current);
  } else {
    await db.prepare("INSERT INTO activity_log (id, action, detail, actor_email, ip_address, created_at) VALUES (?, ?, ?, ?, ?, ?)").bind(uuidv4(), action, detail, actorEmail, ipAddress, current).run();
  }
}

// ===================== Promo Codes =====================

export async function getPromoCodeByCode(code: string): Promise<PromoCode | null> {
  const db = await getDb();
  if (db instanceof DatabaseSync) {
    const row = db.prepare("SELECT * FROM promo_codes WHERE code = ? AND active = 1").get(code);
    if (!row) return null;
    const promo = mapRowToPromoCode(row);
    if (promo.expiresAt && new Date(promo.expiresAt) < new Date()) return null;
    return promo;
  } else {
    const row = await db.prepare("SELECT * FROM promo_codes WHERE code = ? AND active = 1").bind(code).get();
    if (!row) return null;
    const promo = mapRowToPromoCode(row);
    if (promo.expiresAt && new Date(promo.expiresAt) < new Date()) return null;
    return promo;
  }
}

export async function getPromoCode(code: string): Promise<PromoCode | null> {
  return getPromoCodeByCode(code);
}

export async function validateAndUsePromoCode(code: string): Promise<{ promo: PromoCode; discountCents: number } | null> {
  const promo = await getPromoCodeByCode(code);
  if (!promo) return null;

  const db = await getDb();
  if (db instanceof DatabaseSync) {
    db.prepare("UPDATE promo_codes SET used_count = used_count + 1 WHERE id = ?").run(promo.id);
  } else {
    await db.prepare("UPDATE promo_codes SET used_count = used_count + 1 WHERE id = ?").bind(promo.id).run();
  }

  return { promo, discountCents: promo.discountType === "fixed" ? Math.round(promo.discountValue * 100) : Math.round(promo.discountValue * promo.discountValue / 100) };
}

interface CreatePromoCodeData {
  code: string;
  discountType: "percentage" | "fixed";
  discountValue: number;
  isActive: boolean;
  expiresAt: string | null;
  maxUses: number | null;
  minOrderCents?: number;
  startsAt?: string | null;
  endsAt?: string | null;
}

export async function createPromoCode(data: CreatePromoCodeData): Promise<PromoCode> {
  const db = await getDb();
  const current = now();
  const id = uuidv4();

  const type = data.discountType === "percentage" ? "percent" : "fixed";
  const value = data.discountValue;
  const minOrderCents = data.minOrderCents ?? 0;
  const maxUses = data.maxUses ?? null;
  const startsAt = data.startsAt ?? null;
  const endsAt = data.endsAt ?? null;
  const active = data.isActive ? 1 : 0;

  if (db instanceof DatabaseSync) {
    db.prepare(`
      INSERT INTO promo_codes (id, code, type, value, min_order_cents, max_uses, used_count, starts_at, ends_at, active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)
    `).run(id, data.code, type, value, minOrderCents, maxUses, data.startsAt ?? null, data.endsAt ?? null, active, now(), now());
  } else {
    await db.prepare(`
      INSERT INTO promo_codes (id, code, type, value, min_order_cents, max_uses, used_count, starts_at, ends_at, active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)
    `).bind(id, data.code, type, value, minOrderCents, maxUses, data.startsAt ?? null, data.endsAt ?? null, active, now(), now()).run();
  }

  return getPromoCodeByCode(data.code) as Promise<PromoCode>;
}

export async function listPromoCodes(): Promise<PromoCode[]> {
  const db = await getDb();
  if (db instanceof DatabaseSync) {
    const rows = db.prepare("SELECT * FROM promo_codes ORDER BY created_at DESC").all();
    return rows.map(mapRowToPromoCode);
  } else {
    const rows = await db.prepare("SELECT * FROM promo_codes ORDER BY created_at DESC").all();
    return rows.map(mapRowToPromoCode);
  }
}

export async function updatePromoCode(id: string, data: Partial<PromoCode>): Promise<PromoCode> {
  const db = await getDb();
  const current = now();
  const fields: string[] = [];
  const params: (string | number | null)[] = [];

  const allowedFields = ["code", "discountType", "discountValue", "isActive", "expiresAt", "maxUses", "usedCount"];
  const fieldMap: Record<string, string> = {
    code: "code",
    discountType: "type",
    discountValue: "value",
    isActive: "active",
    expiresAt: "ends_at",
    maxUses: "max_uses",
    usedCount: "used_count",
  };

  for (const [key, value] of Object.entries(data)) {
    if (allowedFields.includes(key) && value !== undefined) {
      const field = fieldMap[key] || key;
      fields.push(`${field} = ?`);
      if (key === "isActive") {
        params.push(value ? 1 : 0);
      } else if (key === "discountType") {
        params.push(value === "percentage" ? "percent" : "fixed");
      } else {
        params.push(value === null ? null : (typeof value === "boolean" ? (value ? 1 : 0) : value));
      }
    }
  }

  if (fields.length === 0) {
    throw new Error("No valid fields to update");
  }

  fields.push("updated_at = ?");
  params.push(current);
  params.push(id);

  if (db instanceof DatabaseSync) {
    db.prepare(`UPDATE promo_codes SET ${fields.join(", ")} WHERE id = ?`).run(...params);
  } else {
    await db.prepare(`UPDATE promo_codes SET ${fields.join(", ")} WHERE id = ?`).bind(...params).run();
  }

  const promo = await getPromoCodeByCode(id);
  if (!promo) throw new Error("Promo code not found after update");
  return promo;
}

export async function deletePromoCode(id: string): Promise<void> {
  const db = await getDb();
  if (db instanceof DatabaseSync) {
    db.prepare("DELETE FROM promo_codes WHERE id = ?").run(id);
  } else {
    await db.prepare("DELETE FROM promo_codes WHERE id = ?").bind(id).run();
  }
}

// ===================== Shipping Zones =====================

export async function getShippingZone(id: string): Promise<any> {
  const db = await getDb();
  if (db instanceof DatabaseSync) {
    const row = db.prepare("SELECT * FROM shipping_zones WHERE id = ?").get(id);
    return row || null;
  } else {
    const row = await db.prepare("SELECT * FROM shipping_zones WHERE id = ?").bind(id).get();
    return row || null;
  }
}

export async function getShippingZoneByCode(code: string): Promise<any> {
  const db = await getDb();
  if (db instanceof DatabaseSync) {
    const row = db.prepare("SELECT * FROM shipping_zones WHERE code = ?").get(code);
    return row || null;
  } else {
    const row = await db.prepare("SELECT * FROM shipping_zones WHERE code = ?").bind(code).get();
    return row || null;
  }
}

export async function listShippingZones(options: { activeOnly?: boolean } = {}): Promise<any[]> {
  const db = await getDb();
  const { activeOnly = false } = options;
  let sql = "SELECT * FROM shipping_zones WHERE 1=1";
  const params: (string | number)[] = [];

  if (activeOnly) {
    sql += " AND active = 1";
  }

  sql += " ORDER BY sort_order";

  if (db instanceof DatabaseSync) {
    const stmt = db.prepare(sql);
    const rows = params.length ? stmt.all(...params) : stmt.all();
    return rows;
  } else {
    const stmt = db.prepare(sql);
    if (params.length) stmt.bind(...params);
    const rows = await stmt.all();
    return rows;
  }
}

export async function createShippingZone(data: { nameEn: string; nameAr: string; code: string; feeCents: number; active?: boolean; sortOrder?: number }): Promise<any> {
  const db = await getDb();
  const current = now();
  const id = uuidv4();
  if (db instanceof DatabaseSync) {
    db.prepare(`
      INSERT INTO shipping_zones (id, name_en, name_ar, code, fee_cents, active, sort_order, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, data.nameEn, data.nameAr, data.code, data.feeCents, data.active ? 1 : 0, data.sortOrder ?? 0, current, current);
  } else {
    await db.prepare(`
      INSERT INTO shipping_zones (id, name_en, name_ar, code, fee_cents, active, sort_order, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(id, data.nameEn, data.nameAr, data.code, data.feeCents, data.active ? 1 : 0, data.sortOrder ?? 0, current, current).run();
  }
  return getShippingZone(id);
}

export async function updateShippingZone(id: string, data: Partial<{ nameEn: string; nameAr: string; code: string; feeCents: number; active: boolean; sortOrder: number }>): Promise<any> {
  const db = await getDb();
  const current = now();
  const fields: string[] = [];
  const params: (string | number | null)[] = [];

  const allowedFields = ["nameEn", "nameAr", "code", "feeCents", "active", "sortOrder"];
  const fieldMap: Record<string, string> = {
    nameEn: "name_en",
    nameAr: "name_ar",
    code: "code",
    feeCents: "fee_cents",
    active: "active",
    sortOrder: "sort_order",
  };

  for (const [key, value] of Object.entries(data)) {
    if (allowedFields.includes(key) && value !== undefined) {
      fields.push(`${fieldMap[key]} = ?`);
      params.push(value === null ? null : (typeof value === "boolean" ? (value ? 1 : 0) : value));
    }
  }

  if (fields.length === 0) {
    const existing = await getShippingZone(id);
    if (!existing) throw new Error("Shipping zone not found");
    return existing;
  }

  fields.push("updated_at = ?");
  params.push(current);
  params.push(id);

  if (db instanceof DatabaseSync) {
    db.prepare(`UPDATE shipping_zones SET ${fields.join(", ")} WHERE id = ?`).run(...params);
  } else {
    await db.prepare(`UPDATE shipping_zones SET ${fields.join(", ")} WHERE id = ?`).bind(...params).run();
  }

  const zone = await getShippingZone(id);
  if (!zone) throw new Error("Shipping zone not found after update");
  return zone;
}

export async function deleteShippingZone(id: string): Promise<void> {
  const db = await getDb();
  if (db instanceof DatabaseSync) {
    db.prepare("DELETE FROM shipping_zones WHERE id = ?").run(id);
  } else {
    await db.prepare("DELETE FROM shipping_zones WHERE id = ?").bind(id).run();
  }
}

// ===================== Users =====================

export async function listUsers(options: { role?: string; limit?: number; offset?: number } = {}): Promise<any[]> {
  const db = await getDb();
  const { role, limit, offset } = options;

  let sql = "SELECT * FROM users WHERE 1=1";
  const params: (string | number)[] = [];

  if (role) {
    sql += " AND role = ?";
    params.push(role);
  }

  sql += " ORDER BY created_at DESC";

  if (limit) {
    sql += " LIMIT ?";
    params.push(limit);
  }
  if (offset) {
    sql += " OFFSET ?";
    params.push(offset);
  }

  if (db instanceof DatabaseSync) {
    const stmt = db.prepare(sql);
    const rows = params.length ? stmt.all(...params) : stmt.all();
    return rows.map((row: Record<string, unknown>) => ({
      id: row.id as string,
      email: row.email as string,
      passwordHash: row.password_hash as string | null,
      name: row.name as string,
      phone: row.phone as string | null,
      role: row.role as "client" | "admin",
      language: row.language as "en" | "ar",
      provider: row.provider as "credentials" | "google",
      sessionVersion: row.session_version as number,
      createdAt: row.created_at as string,
      updatedAt: row.updated_at as string,
    }));
  } else {
    const stmt = db.prepare(sql);
    if (params.length) stmt.bind(...params);
    const rows = await stmt.all();
    return rows.map((row: Record<string, unknown>) => ({
      id: row.id as string,
      email: row.email as string,
      passwordHash: row.password_hash as string | null,
      name: row.name as string,
      phone: row.phone as string | null,
      role: row.role as "client" | "admin",
      language: row.language as "en" | "ar",
      provider: row.provider as "credentials" | "google",
      sessionVersion: row.session_version as number,
      createdAt: row.created_at as string,
      updatedAt: row.updated_at as string,
    }));
  }
}

// ===================== Admin Users =====================

export async function getAdminUserByEmail(email: string): Promise<any> {
  const db = await getDb();
  if (db instanceof DatabaseSync) {
    const row = db.prepare("SELECT * FROM admin_users WHERE email = ? COLLATE NOCASE").get(email);
    return row || null;
  } else {
    const row = await db.prepare("SELECT * FROM admin_users WHERE email = ? COLLATE NOCASE").bind(email).get();
    return row || null;
  }
}

export async function listAdminUsers(): Promise<any[]> {
  const db = await getDb();
  if (db instanceof DatabaseSync) {
    const rows = db.prepare("SELECT * FROM admin_users ORDER BY created_at DESC").all();
    return rows;
  } else {
    const rows = await db.prepare("SELECT * FROM admin_users ORDER BY created_at DESC").all();
    return rows;
  }
}

export async function createAdminUser(data: { email: string; name: string; passwordHash: string; role: string; createdBy: string }): Promise<any> {
  const db = await getDb();
  const current = now();
  const id = uuidv4();
  if (db instanceof DatabaseSync) {
    db.prepare(`
      INSERT INTO admin_users (id, email, name, password_hash, role, active, session_version, created_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, 1, 1, ?, ?, ?)
    `).run(id, data.email, data.name, data.passwordHash, data.role, data.createdBy, current, current);
  } else {
    await db.prepare(`
      INSERT INTO admin_users (id, email, name, password_hash, role, active, session_version, created_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, 1, 1, ?, ?, ?)
    `).bind(id, data.email, data.name, data.passwordHash, data.role, data.createdBy, current, current).run();
  }
  return { id, ...data, active: 1, sessionVersion: 1, createdAt: current, updatedAt: current };
}

export async function updateAdminUser(id: string, data: Partial<{ email: string; name: string; passwordHash: string; role: string; active: boolean }>): Promise<any> {
  const db = await getDb();
  const current = now();
  const fields: string[] = [];
  const params: (string | number | null)[] = [];

  const allowedFields = ["email", "name", "passwordHash", "role", "active"];
  const fieldMap: Record<string, string> = {
    email: "email",
    name: "name",
    passwordHash: "password_hash",
    role: "role",
    active: "active",
  };

  for (const [key, value] of Object.entries(data)) {
    if (["email", "name", "passwordHash", "role", "active"].includes(key) && value !== undefined) {
      fields.push(`${key === "passwordHash" ? "password_hash" : key === "active" ? "active" : key} = ?`);
      params.push(value === null ? null : (typeof value === "boolean" ? (value ? 1 : 0) : value));
    }
  }

  if (fields.length === 0) {
    const existing = await getAdminUserById(id);
    if (!existing) throw new Error("Admin user not found");
    return existing;
  }

  fields.push("updated_at = ?");
  params.push(current);
  params.push(id);

  if (db instanceof DatabaseSync) {
    db.prepare(`UPDATE admin_users SET ${fields.join(", ")} WHERE id = ?`).run(...params);
  } else {
    await db.prepare(`UPDATE admin_users SET ${fields.join(", ")} WHERE id = ?`).bind(...params).run();
  }

  const admin = await getAdminUserById(id);
  if (!admin) throw new Error("Admin user not found after update");
  return admin;
}

export async function getAdminUserById(id: string): Promise<any> {
  const db = await getDb();
  if (db instanceof DatabaseSync) {
    const row = db.prepare("SELECT * FROM admin_users WHERE id = ?").get(id);
    return row || null;
  } else {
    const row = await db.prepare("SELECT * FROM admin_users WHERE id = ?").bind(id).get();
    return row || null;
  }
}

export async function deleteAdminUser(id: string): Promise<void> {
  const db = await getDb();
  if (db instanceof DatabaseSync) {
    db.prepare("DELETE FROM admin_users WHERE id = ?").run(id);
  } else {
    await db.prepare("DELETE FROM admin_users WHERE id = ?").bind(id).run();
  }
}

export async function revokeAdminUserSessions(email: string): Promise<void> {
  const db = await getDb();
  if (db instanceof DatabaseSync) {
    db.prepare("UPDATE admin_users SET session_version = session_version + 1 WHERE email = ? COLLATE NOCASE").run(email);
  } else {
    await db.prepare("UPDATE admin_users SET session_version = session_version + 1 WHERE email = ? COLLATE NOCASE").bind(email).run();
  }
}

export async function logActivityWithContext(action: string, detail: string, actorEmail: string, ipAddress: string): Promise<void> {
  const db = await getDb();
  const current = now();
  const id = uuidv4();
  if (db instanceof DatabaseSync) {
    db.prepare("INSERT INTO activity_log (id, action, detail, actor_email, ip_address, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(id, action, detail, actorEmail, ipAddress, current);
  } else {
    await db.prepare("INSERT INTO activity_log (id, action, detail, actor_email, ip_address, created_at) VALUES (?, ?, ?, ?, ?, ?)").bind(id, action, detail, actorEmail, ipAddress, current).run();
  }
}

// ===================== Pre-Orders =====================

export async function listPreOrdersByUser(userId: string): Promise<any[]> {
  const db = await getDb();
  if (db instanceof DatabaseSync) {
    const rows = db.prepare("SELECT * FROM pre_orders WHERE user_id = ? ORDER BY created_at DESC").all(userId);
    return rows;
  } else {
    const rows = await db.prepare("SELECT * FROM pre_orders WHERE user_id = ? ORDER BY created_at DESC").bind(userId).all();
    return rows;
  }
}

export async function listPreOrders(options: { status?: string; limit?: number; offset?: number } = {}): Promise<any[]> {
  const db = await getDb();
  const { status, limit, offset } = options;

  let sql = "SELECT * FROM pre_orders WHERE 1=1";
  const params: (string | number)[] = [];

  if (status) {
    sql += " AND status = ?";
    params.push(status);
  }

  sql += " ORDER BY created_at DESC";

  if (limit) {
    sql += " LIMIT ?";
    params.push(limit);
  }
  if (offset) {
    sql += " OFFSET ?";
    params.push(offset);
  }

  if (db instanceof DatabaseSync) {
    const stmt = db.prepare(sql);
    const rows = params.length ? stmt.all(...params) : stmt.all();
    return rows;
  } else {
    const stmt = db.prepare(sql);
    if (params.length) stmt.bind(...params);
    const rows = await stmt.all();
    return rows;
  }
}

export async function createPreOrder(data: any): Promise<any> {
  const db = await getDb();
  const current = now();
  const id = uuidv4();
  if (db instanceof DatabaseSync) {
    db.prepare(`
      INSERT INTO pre_orders (id, user_id, kind, product_id, full_name, email, phone, budget, details, language, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted', ?, ?)
    `).run(id, data.userId, data.kind, data.productId ?? null, data.fullName, data.email, data.phone, data.budget ?? null, data.details, data.language ?? "en", current, current);
  } else {
    await db.prepare(`
      INSERT INTO pre_orders (id, user_id, kind, product_id, full_name, email, phone, budget, details, language, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted', ?, ?)
    `).bind(id, data.userId, data.kind, data.productId ?? null, data.fullName, data.email, data.phone, data.budget ?? null, data.details, data.language ?? "en", current, current).run();
  }
  return { id, ...data, status: 'submitted', createdAt: current };
}

export async function getPreOrderById(id: string): Promise<any> {
  const db = await getDb();
  if (db instanceof DatabaseSync) {
    const row = db.prepare("SELECT * FROM pre_orders WHERE id = ?").get(id);
    return row || null;
  } else {
    const row = await db.prepare("SELECT * FROM pre_orders WHERE id = ?").bind(id).get();
    return row || null;
  }
}

export async function updatePreOrderStatus(id: string, status: string, note?: string): Promise<any> {
  const db = await getDb();
  const current = now();
  if (db instanceof DatabaseSync) {
    db.prepare("UPDATE pre_orders SET status = ?, updated_at = ? WHERE id = ?").run(status, current, id);
  } else {
    await db.prepare("UPDATE pre_orders SET status = ?, updated_at = ? WHERE id = ?").bind(status, current, id).run();
  }
  return getPreOrderById(id);
}

// ===================== Contact Messages =====================

export async function createContactMessage(data: { name: string; email: string; message: string }): Promise<any> {
  const db = await getDb();
  const current = now();
  const id = uuidv4();
  if (db instanceof DatabaseSync) {
    db.prepare(`
      INSERT INTO contact_messages (id, name, email, message, created_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(id, data.name, data.email, data.message, current);
  } else {
    await db.prepare(`
      INSERT INTO contact_messages (id, name, email, message, created_at)
      VALUES (?, ?, ?, ?, ?)
    `).bind(id, data.name, data.email, data.message, current).run();
  }
  return { id, ...data, createdAt: current };
}

export async function markContactEmailSent(id: string): Promise<void> {
  const db = await getDb();
  if (db instanceof DatabaseSync) {
    db.prepare("UPDATE contact_messages SET email_sent = 1, sent_at = ? WHERE id = ?").run(now(), id);
  } else {
    await db.prepare("UPDATE contact_messages SET email_sent = 1, sent_at = ? WHERE id = ?").bind(now(), id).run();
  }
}

export async function getAllStoreControls(): Promise<any[]> {
  const db = await getDb();
  if (db instanceof DatabaseSync) {
    const rows = db.prepare("SELECT key, value FROM store_controls").all();
    return rows.map(row => ({ key: row.key, value: row.value }));
  } else {
    const rows = await db.prepare("SELECT key, value FROM store_controls").all();
    return rows.map(row => ({ key: row.key, value: row.value }));
  }
}

// ===================== Helpers =====================

export function toPublicUser(user: any): any {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    language: user.language,
  };
}

// ===================== Backup Snapshots =====================

const BACKUP_SNAPSHOT_SELECT = `
  SELECT * FROM backup_snapshots
`;

function mapBackupSnapshot(row: any): any {
  return {
    id: row.id,
    filename: row.filename,
    path: row.path,
    sizeBytes: row.size_bytes,
    productsCount: row.products_count,
    ordersCount: row.orders_count,
    usersCount: row.users_count,
    integrityCheck: row.integrity_check,
    createdAt: row.created_at,
    verified: Boolean(row.verified),
  };
}

export async function listBackupSnapshots(): Promise<any[]> {
  const db = await getDb();
  if (db instanceof DatabaseSync) {
    const rows = db.prepare(`${BACKUP_SNAPSHOT_SELECT} ORDER BY created_at DESC`).all();
    return rows.map(mapBackupSnapshot);
  } else {
    const rows = await db.prepare(`${BACKUP_SNAPSHOT_SELECT} ORDER BY created_at DESC`).all();
    return rows.map(mapBackupSnapshot);
  }
}

export async function getBackupSnapshot(id: string): Promise<any | null> {
  const db = await getDb();
  if (db instanceof DatabaseSync) {
    const row = db.prepare(`${BACKUP_SNAPSHOT_SELECT} WHERE id = ?`).get(id);
    return row ? mapBackupSnapshot(row) : null;
  } else {
    const row = await db.prepare(`${BACKUP_SNAPSHOT_SELECT} WHERE id = ?`).bind(id).get();
    return row ? mapBackupSnapshot(row) : null;
  }
}

export async function createBackupSnapshotRecord(input: {
  id: string;
  filename: string;
  path: string;
  sizeBytes: number;
  productsCount: number;
  ordersCount: number;
  usersCount: number;
  integrityCheck: string;
  verified: boolean;
}): Promise<any> {
  const db = await getDb();
  const current = now();
  if (db instanceof DatabaseSync) {
    db.prepare(`
      INSERT INTO backup_snapshots (
        id, filename, path, size_bytes, products_count, orders_count, users_count,
        integrity_check, verified, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      input.id,
      input.filename,
      input.path,
      input.sizeBytes,
      input.productsCount,
      input.ordersCount,
      input.usersCount,
      input.integrityCheck,
      input.verified ? 1 : 0,
      current,
    );
  } else {
    await db.prepare(`
      INSERT INTO backup_snapshots (
        id, filename, path, size_bytes, products_count, orders_count, users_count,
        integrity_check, verified, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      input.id,
      input.filename,
      input.path,
      input.sizeBytes,
      input.productsCount,
      input.ordersCount,
      input.usersCount,
      input.integrityCheck,
      input.verified ? 1 : 0,
      current,
    ).run();
  }
  return getBackupSnapshot(input.id);
}

export async function deleteBackupSnapshot(id: string): Promise<void> {
  const db = await getDb();
  if (db instanceof DatabaseSync) {
    db.prepare("DELETE FROM backup_snapshots WHERE id = ?").run(id);
  } else {
    await db.prepare("DELETE FROM backup_snapshots WHERE id = ?").bind(id).run();
  }
}

export async function getLatestBackupInfo(): Promise<any | null> {
  const db = await getDb();
  if (db instanceof DatabaseSync) {
    const row = db.prepare(`${BACKUP_SNAPSHOT_SELECT} WHERE verified = 1 ORDER BY created_at DESC LIMIT 1`).get();
    return row ? { timestamp: row.created_at, verified: Boolean(row.verified) } : null;
  } else {
    const row = await db.prepare(`${BACKUP_SNAPSHOT_SELECT} WHERE verified = 1 ORDER BY created_at DESC LIMIT 1`).get();
    return row ? { timestamp: row.created_at, verified: Boolean(row.verified) } : null;
  }
}

export async function pruneOldBackups(keep: number = 14): Promise<number> {
  const db = await getDb();
  const oldSnapshots = db instanceof DatabaseSync
    ? db.prepare("SELECT id, path FROM backup_snapshots ORDER BY created_at DESC LIMIT -1 OFFSET ?").all(keep)
    : await db.prepare("SELECT id, path FROM backup_snapshots ORDER BY created_at DESC LIMIT -1 OFFSET ?").bind(keep).all();

  let deleted = 0;
  for (const snap of oldSnapshots as { id: string; path: string }[]) {
    try {
      const fs = await import("node:fs");
      if (fs.existsSync(snap.path)) fs.unlinkSync(snap.path);
    } catch {}
    if (db instanceof DatabaseSync) {
      db.prepare("DELETE FROM backup_snapshots WHERE id = ?").run(snap.id);
    } else {
      await db.prepare("DELETE FROM backup_snapshots WHERE id = ?").bind(snap.id).run();
    }
    deleted++;
  }
  return deleted;
}

export function getBackupDir(): string {
  const configured = process.env.BACKUP_DIR?.trim() || "./backups";
  const nodePath = require("node:path");
  return nodePath.isAbsolute(configured) ? configured : nodePath.join(process.cwd(), configured);
}

