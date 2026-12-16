import {
  getDb,
  isCloudflareEnv,
  runInTransaction,
  queryOne,
  queryAll,
  execute,
  executeBatch,
  type DbInstance,
} from "./db";
import type {
  Product,
  Order,
  OrderItem,
  OrderListItem,
  User,
  DbUser,
  SessionUser,
  AdminUser,
  StoreSettings,
  StoreControl,
  DashboardStats,
  PromoCode,
  ShippingZone,
  PreOrder,
  CategoryEntity,
  Expense,
  PasswordResetToken,
  ActivityLogEntry,
  BackupSnapshot,
  ContactMessageRow,
  Language,
  Role,
  AdminRole,
  OrderStatus,
  PaymentStatus,
  PaymentMethod,
  FulfillmentMethod,
  DiscountType,
  PreOrderStatus,
  CategorySlug,
} from "./types";
import { now, DEFAULT_SETTINGS } from "./db";
import { BRAND } from "./constants";
import { createHash } from "node:crypto";
import crypto from "node:crypto";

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

function generateSlug(title: string, id: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .substring(0, 80);
  return base || id;
}

/* ── Type mappers ───────────────────────────────────────────────────────────── */

function mapUser(row: Record<string, unknown>): User {
  return {
    id: row.id as string,
    email: row.email as string,
    name: row.name as string,
    phone: (row.phone as string) ?? null,
    role: (row.role as Role) ?? "client",
    language: (row.language as Language) ?? "en",
    provider: (row.provider as "credentials" | "google") ?? "credentials",
    passwordHash: (row.password_hash as string) ?? null,
    sessionVersion: (row.session_version as number) ?? 1,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

export function toPublicUser(user: DbUser): Omit<User, "passwordHash" | "sessionVersion"> {
  const { passwordHash, sessionVersion, ...publicUser } = user;
  return publicUser;
}

function mapAdminUser(row: Record<string, unknown>): AdminUser {
  return {
    id: row.id as string,
    email: row.email as string,
    name: row.name as string,
    role: row.role as AdminRole,
    active: Boolean(row.active),
    sessionVersion: row.session_version as number,
    createdBy: row.created_by as string,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

function mapProduct(row: Record<string, unknown>): Product {
  return {
    id: row.id as string,
    slug: row.slug as string,
    titleEn: row.title_en as string,
    titleAr: row.title_ar as string,
    descriptionEn: row.description_en as string,
    descriptionAr: row.description_ar as string,
    priceCents: row.price_cents as number,
    originalPriceCents: (row.original_price_cents as number) ?? null,
    discountPriceCents: (row.discount_price_cents as number) ?? null,
    stock: row.stock as number,
    lowStockThreshold: (row.low_stock_threshold as number) ?? null,
    category: row.category as CategorySlug,
    imageUrl: row.image_url as string,
    active: Boolean(row.active),
    preorderEnabled: Boolean(row.preorder_enabled),
    specWeightEn: row.spec_weight_en as string,
    specWeightAr: row.spec_weight_ar as string,
    specCapacityEn: row.spec_capacity_en as string,
    specCapacityAr: row.spec_capacity_ar as string,
    specWaterproofEn: row.spec_waterproof_en as string,
    specWaterproofAr: row.spec_waterproof_ar as string,
    specMaterialEn: row.spec_material_en as string,
    specMaterialAr: row.spec_material_ar as string,
    specSizeNotesEn: row.spec_size_notes_en as string,
    specSizeNotesAr: row.spec_size_notes_ar as string,
    discountType: row.discount_type as "none" | "fixed" | "percent",
    discountValue: row.discount_value as number,
    discountStartsAt: (row.discount_starts_at as string) ?? null,
    discountEndsAt: (row.discount_ends_at as string) ?? null,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

function mapOrderItem(row: Record<string, unknown>): OrderItem {
  return {
    id: row.id as string,
    orderId: row.order_id as string,
    productId: row.product_id as string,
    titleEn: row.title_en as string,
    titleAr: row.title_ar as string,
    imageUrl: row.image_url as string,
    unitPriceCents: row.unit_price_cents as number,
    originalUnitPriceCents: (row.original_unit_price_cents as number) ?? null,
    finalUnitPriceCents: (row.final_unit_price_cents as number) ?? null,
    quantity: row.quantity as number,
    lineTotalCents: row.line_total_cents as number,
  };
}

function mapOrder(row: Record<string, unknown>, items: OrderItem[] = []): Order {
  return {
    id: row.id as string,
    orderNumber: row.order_number as string,
    userId: (row.user_id as string) ?? null,
    userEmail: (row.user_email as string) ?? null,
    customerName: row.customer_name as string,
    phone: row.phone as string,
    address: row.address as string,
    notes: (row.notes as string) ?? null,
    paymentMethod: row.payment_method as PaymentMethod,
    paymentStatus: row.payment_status as PaymentStatus,
    status: row.status as OrderStatus,
    fulfillmentMethod: row.fulfillment_method as FulfillmentMethod,
    shippingZoneId: (row.shipping_zone_id as string) ?? null,
    shippingZoneNameEn: (row.shipping_zone_name_en as string) ?? null,
    shippingZoneNameAr: (row.shipping_zone_name_ar as string) ?? null,
    shippingFeeCents: row.shipping_fee_cents as number,
    discountType: row.discount_type as DiscountType,
    discountValue: row.discount_value as number,
    discountCents: row.discount_cents as number,
    discountReason: (row.discount_reason as string) ?? null,
    promoCodeId: (row.promo_code_id as string) ?? null,
    promoDiscountCents: row.promo_discount_cents as number,
    adminDiscountCents: row.admin_discount_cents as number,
    adminDiscountType: (row.admin_discount_type as "fixed" | "percent") ?? null,
    adminDiscountValue: (row.admin_discount_value as number) ?? null,
    subtotalCents: row.subtotal_cents as number,
    totalCents: row.total_cents as number,
    language: row.language as Language,
    transactionRef: (row.transaction_ref as string) ?? null,
    receiptPath: (row.receipt_path as string) ?? null,
    receiptMime: (row.receipt_mime as string) ?? null,
    receiptSize: (row.receipt_size as number) ?? null,
    adminNote: (row.admin_note as string) ?? null,
    stockRestored: Boolean(row.stock_restored),
    verifiedBy: (row.verified_by as string) ?? null,
    verifiedAt: (row.verified_at as string) ?? null,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
    items,
  };
}

function mapOrderListItem(row: Record<string, unknown>): OrderListItem {
  const itemsPreview = "";
  return {
    id: row.id as string,
    orderNumber: row.order_number as string,
    userId: (row.user_id as string) ?? null,
    userEmail: (row.user_email as string) ?? null,
    customerName: row.customer_name as string,
    phone: row.phone as string,
    address: row.address as string,
    notes: (row.notes as string) ?? null,
    paymentMethod: row.payment_method as PaymentMethod,
    paymentStatus: row.payment_status as PaymentStatus,
    status: row.status as OrderStatus,
    fulfillmentMethod: row.fulfillment_method as FulfillmentMethod,
    shippingZoneId: (row.shipping_zone_id as string) ?? null,
    shippingZoneNameEn: (row.shipping_zone_name_en as string) ?? null,
    shippingZoneNameAr: (row.shipping_zone_name_ar as string) ?? null,
    shippingFeeCents: row.shipping_fee_cents as number,
    discountType: row.discount_type as DiscountType,
    discountValue: row.discount_value as number,
    discountCents: row.discount_cents as number,
    discountReason: (row.discount_reason as string) ?? null,
    promoCodeId: (row.promo_code_id as string) ?? null,
    promoDiscountCents: row.promo_discount_cents as number,
    adminDiscountCents: row.admin_discount_cents as number,
    adminDiscountType: (row.admin_discount_type as "fixed" | "percent") ?? null,
    adminDiscountValue: (row.admin_discount_value as number) ?? null,
    subtotalCents: row.subtotal_cents as number,
    totalCents: row.total_cents as number,
    language: row.language as Language,
    transactionRef: (row.transaction_ref as string) ?? null,
    receiptPath: (row.receipt_path as string) ?? null,
    receiptMime: (row.receipt_mime as string) ?? null,
    receiptSize: (row.receipt_size as number) ?? null,
    adminNote: (row.admin_note as string) ?? null,
    stockRestored: Boolean(row.stock_restored),
    verifiedBy: (row.verified_by as string) ?? null,
    verifiedAt: (row.verified_at as string) ?? null,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
    itemCount: row.item_count as number,
    itemsPreview,
  };
}

function mapCategory(row: Record<string, unknown>): CategoryEntity {
  return {
    id: row.id as string,
    slug: row.slug as string,
    nameEn: row.name_en as string,
    nameAr: row.name_ar as string,
    descriptionEn: row.description_en as string,
    descriptionAr: row.description_ar as string,
    sortOrder: row.sort_order as number,
    active: Boolean(row.active),
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

function mapPromoCode(row: Record<string, unknown>): PromoCode {
  return {
    id: row.id as string,
    code: row.code as string,
    discountType: row.type as "percentage" | "fixed",
    discountValue: row.value as number,
    isActive: Boolean(row.active),
    expiresAt: (row.ends_at as string) ?? null,
    maxUses: (row.max_uses as number) ?? null,
    usedCount: row.used_count as number,
    startsAt: (row.starts_at as string) ?? null,
    minOrderCents: (row.min_order_cents as number) ?? 0,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

function mapShippingZone(row: Record<string, unknown>): ShippingZone {
  return {
    id: row.id as string,
    nameEn: row.name_en as string,
    nameAr: row.name_ar as string,
    feeCents: row.fee_cents as number,
    active: Boolean(row.active),
    sortOrder: row.sort_order as number,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

function mapPreOrder(row: Record<string, unknown>): PreOrder {
  return {
    id: row.id as string,
    userId: (row.user_id as string) ?? null,
    productId: (row.product_id as string) ?? null,
    kind: row.kind as "product" | "custom",
    customerName: row.customer_name as string,
    phone: row.phone as string,
    email: row.email as string,
    titleEn: (row.title_en as string) ?? null,
    titleAr: (row.title_ar as string) ?? null,
    details: row.details as string,
    budgetCents: (row.budget_cents as number) ?? null,
    status: row.status as PreOrderStatus,
    adminNote: (row.admin_note as string) ?? null,
    language: row.language as Language,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

function mapExpense(row: Record<string, unknown>): Expense {
  return {
    id: row.id as string,
    name: row.name as string,
    valueCents: row.value_cents as number,
    createdAt: row.created_at as string,
  };
}

function mapPasswordResetToken(row: Record<string, unknown>): PasswordResetToken {
  return {
    id: row.id as string,
    userId: row.user_id as string,
    tokenHash: row.token_hash as string,
    expiresAt: row.expires_at as string,
    used: Boolean(row.used),
    createdAt: row.created_at as string,
  };
}

function mapActivityLogEntry(row: Record<string, unknown>): ActivityLogEntry {
  return {
    id: row.id as string,
    actorId: (row.actor_id as string) ?? null,
    actorEmail: (row.actor_email as string) ?? null,
    actorRole: (row.actor_role as string) ?? null,
    action: row.action as string,
    detail: row.detail as string,
    ipAddress: (row.ip_address as string) ?? null,
    createdAt: row.created_at as string,
  };
}

function mapContactMessage(row: Record<string, unknown>): ContactMessageRow {
  return {
    id: row.id as string,
    userId: (row.user_id as string) ?? null,
    name: row.name as string,
    email: row.email as string,
    message: row.message as string,
    language: row.language as Language,
    emailSent: row.email_sent as number,
    createdAt: row.created_at as string,
  };
}

function mapBackupSnapshot(row: Record<string, unknown>): BackupSnapshot {
  return {
    id: row.id as string,
    filename: row.filename as string,
    path: row.path as string,
    sizeBytes: row.size_bytes as number,
    productsCount: row.products_count as number,
    ordersCount: row.orders_count as number,
    usersCount: row.users_count as number,
    integrityCheck: row.integrity_check as string,
    verified: Boolean(row.verified),
    createdAt: row.created_at as string,
  };
}

function mapStoreControl(row: Record<string, unknown>): StoreControl {
  return {
    key: row.key as string,
    value: row.value as string,
    updatedBy: (row.updated_by as string) ?? null,
    updatedAt: row.updated_at as string,
  };
}

/* ── Database getter ────────────────────────────────────────────────────────── */

async function getDbInstance(): Promise<DbInstance> {
  return getDb();
}

/* ── Users ─────────────────────────────────────────────────────────────────── */

export async function getUserById(id: string): Promise<DbUser | undefined> {
  const db = await getDbInstance();
  const row = await queryOne<Record<string, unknown>>(db, "SELECT * FROM users WHERE id = ?", [id]);
  return row ? mapUser(row) : undefined;
}

export async function getUserByEmail(email: string): Promise<DbUser | undefined> {
  const db = await getDbInstance();
  const row = await queryOne<Record<string, unknown>>(db, "SELECT * FROM users WHERE email = ? COLLATE NOCASE", [email]);
  return row ? mapUser(row) : undefined;
}

export async function getUserByProviderId(provider: "google", providerId: string): Promise<DbUser | undefined> {
  const db = await getDbInstance();
  const row = await queryOne<Record<string, unknown>>(db, "SELECT * FROM users WHERE provider = ? AND email = ? COLLATE NOCASE", [provider, providerId]);
  return row ? mapUser(row) : undefined;
}

export async function createUser(data: {
  id: string;
  email: string;
  passwordHash: string | null;
  name: string;
  phone: string | null;
  role: Role;
  language: Language;
  provider: "credentials" | "google";
}): Promise<DbUser> {
  const db = await getDbInstance();
  const current = now();
  await execute(db, `
    INSERT INTO users (id, email, password_hash, name, phone, role, language, provider, session_version, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `, [data.id, data.email, data.passwordHash, data.name, data.phone, data.role, data.language, data.provider, current, current]);
  const user = await getUserById(data.id);
  if (!user) throw new Error("Failed to create user");
  return user;
}

export async function updateUserLanguage(id: string, language: Language): Promise<void> {
  const db = await getDbInstance();
  await execute(db, "UPDATE users SET language = ?, updated_at = ? WHERE id = ?", [language, now(), id]);
}

export async function updateUserProfile(id: string, data: { name?: string; phone?: string | null }): Promise<void> {
  const db = await getDbInstance();
  const updates: string[] = [];
  const params: (string | number | null | boolean)[] = [];
  if (data.name !== undefined) {
    updates.push("name = ?");
    params.push(data.name);
  }
  if (data.phone !== undefined) {
    updates.push("phone = ?");
    params.push(data.phone);
  }
  if (updates.length === 0) return;
  updates.push("updated_at = ?");
  params.push(now());
  params.push(id);
  await execute(db, `UPDATE users SET ${updates.join(", ")} WHERE id = ?`, params);
}

export async function listUsers(): Promise<Omit<User, "passwordHash" | "sessionVersion">[]> {
  const db = await getDbInstance();
  const rows = await queryAll<Record<string, unknown>>(db, "SELECT id, email, name, phone, role, language, provider, created_at, updated_at FROM users ORDER BY created_at DESC");
  return rows.map(row => ({
    id: row.id as string,
    email: row.email as string,
    name: row.name as string,
    phone: (row.phone as string) ?? null,
    role: (row.role as Role) ?? "client",
    language: (row.language as Language) ?? "en",
    provider: (row.provider as "credentials" | "google") ?? "credentials",
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  }));
}

export async function countUsers(): Promise<number> {
  const db = await getDbInstance();
  const row = await queryOne<{ count: number }>(db, "SELECT COUNT(*) as count FROM users");
  return row?.count ?? 0;
}

export async function updateUserSessionVersion(id: string, sessionVersion: number): Promise<void> {
  const db = await getDbInstance();
  await execute(db, "UPDATE users SET session_version = ?, updated_at = ? WHERE id = ?", [sessionVersion, now(), id]);
}

/* ── Admin Users ───────────────────────────────────────────────────────────── */

export async function getAdminUserByEmail(email: string): Promise<AdminUser | undefined> {
  const db = await getDbInstance();
  const row = await queryOne<Record<string, unknown>>(db, "SELECT * FROM admin_users WHERE email = ? COLLATE NOCASE", [email]);
  return row ? mapAdminUser(row) : undefined;
}

export async function getAdminUserById(id: string): Promise<AdminUser | undefined> {
  const db = await getDbInstance();
  const row = await queryOne<Record<string, unknown>>(db, "SELECT * FROM admin_users WHERE id = ?", [id]);
  return row ? mapAdminUser(row) : undefined;
}

export async function listAdminUsers(): Promise<AdminUser[]> {
  const db = await getDbInstance();
  const rows = await queryAll<Record<string, unknown>>(db, "SELECT * FROM admin_users ORDER BY created_at DESC");
  return rows.map(mapAdminUser);
}

export async function createAdminUser(data: {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  role: AdminRole;
  createdBy: string;
}): Promise<AdminUser> {
  const db = await getDbInstance();
  const current = now();
  await execute(db, `
    INSERT INTO admin_users (id, email, name, password_hash, role, active, session_version, created_by, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 1, 1, ?, ?, ?)
  `, [data.id, data.email, data.name, data.passwordHash, data.role, data.createdBy, current, current]);
  const admin = await getAdminUserById(data.id);
  if (!admin) throw new Error("Failed to create admin user");
  return admin;
}

export async function updateAdminUser(id: string, data: { name?: string; role?: AdminRole; active?: boolean; passwordHash?: string }): Promise<AdminUser | undefined> {
  const db = await getDbInstance();
  const current = now();
  const updates: string[] = [];
  const params: (string | number | null | boolean)[] = [];
  if (data.name !== undefined) { updates.push("name = ?"); params.push(data.name); }
  if (data.role !== undefined) { updates.push("role = ?"); params.push(data.role); }
  if (data.active !== undefined) { updates.push("active = ?"); params.push(data.active ? 1 : 0); }
  if (data.passwordHash !== undefined) { updates.push("password_hash = ?"); updates.push("session_version = session_version + 1"); params.push(data.passwordHash); }
  if (updates.length === 0) return getAdminUserById(id);
  updates.push("updated_at = ?");
  params.push(current);
  params.push(id);
  await execute(db, `UPDATE admin_users SET ${updates.join(", ")} WHERE id = ?`, params);
  return getAdminUserById(id);
}

export async function deleteAdminUser(id: string, requesterId: string): Promise<boolean> {
  const db = await getDbInstance();
  const requester = await getAdminUserById(requesterId);
  if (!requester || requester.role !== "owner") {
    throw new Error("Only owner can delete admin users");
  }
  const target = await getAdminUserById(id);
  if (!target || target.role === "owner") return false;
  await execute(db, "DELETE FROM admin_users WHERE id = ?", [id]);
  return true;
}

export async function revokeAdminUserSessions(id: string): Promise<void> {
  const db = await getDbInstance();
  await execute(db, "UPDATE admin_users SET session_version = session_version + 1, updated_at = ? WHERE id = ?", [now(), id]);
}

/* ── Categories ────────────────────────────────────────────────────────────── */

export async function getCategoryBySlug(slug: string): Promise<CategoryEntity | undefined> {
  const db = await getDbInstance();
  const row = await queryOne<Record<string, unknown>>(db, "SELECT * FROM categories WHERE slug = ?", [slug]);
  return row ? mapCategory(row) : undefined;
}

export async function getCategoryById(id: string): Promise<CategoryEntity | undefined> {
  const db = await getDbInstance();
  const row = await queryOne<Record<string, unknown>>(db, "SELECT * FROM categories WHERE id = ?", [id]);
  return row ? mapCategory(row) : undefined;
}

// Alias for backward compatibility
export const getCategory = getCategoryById;

export async function listCategories(activeOnly = true): Promise<CategoryEntity[]> {
  const db = await getDbInstance();
  const sql = activeOnly
    ? "SELECT * FROM categories WHERE active = 1 ORDER BY sort_order, name_en"
    : "SELECT * FROM categories ORDER BY sort_order, name_en";
  const rows = await queryAll<Record<string, unknown>>(db, sql);
  return rows.map(mapCategory);
}

export async function createCategory(data: {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  descriptionEn?: string;
  descriptionAr?: string;
  sortOrder?: number;
}): Promise<CategoryEntity> {
  const db = await getDbInstance();
  const current = now();
  await execute(db, `
    INSERT INTO categories (id, slug, name_en, name_ar, description_en, description_ar, sort_order, active, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `, [data.id, data.slug, data.nameEn, data.nameAr, data.descriptionEn ?? "", data.descriptionAr ?? "", data.sortOrder ?? 0, current, current]);
  const cat = await getCategoryById(data.id);
  if (!cat) throw new Error("Failed to create category");
  return cat;
}

export async function updateCategory(id: string, data: {
  nameEn?: string;
  nameAr?: string;
  descriptionEn?: string;
  descriptionAr?: string;
  sortOrder?: number;
  active?: boolean;
}): Promise<CategoryEntity | undefined> {
  const db = await getDbInstance();
  const current = now();
  const updates: string[] = [];
  const params: (string | number | null | boolean)[] = [];
  if (data.nameEn !== undefined) { updates.push("name_en = ?"); params.push(data.nameEn); }
  if (data.nameAr !== undefined) { updates.push("name_ar = ?"); params.push(data.nameAr); }
  if (data.descriptionEn !== undefined) { updates.push("description_en = ?"); params.push(data.descriptionEn); }
  if (data.descriptionAr !== undefined) { updates.push("description_ar = ?"); params.push(data.descriptionAr); }
  if (data.sortOrder !== undefined) { updates.push("sort_order = ?"); params.push(data.sortOrder); }
  if (data.active !== undefined) { updates.push("active = ?"); params.push(data.active ? 1 : 0); }
  if (updates.length === 0) return getCategoryById(id);
  updates.push("updated_at = ?");
  params.push(current);
  params.push(id);
  await execute(db, `UPDATE categories SET ${updates.join(", ")} WHERE id = ?`, params);
  return getCategoryById(id);
}

export async function deleteCategory(id: string): Promise<boolean> {
  const db = await getDbInstance();
  const result = await execute(db, "DELETE FROM categories WHERE id = ?", [id]);
  return result.changes > 0;
}

/* ── Products ──────────────────────────────────────────────────────────────── */

export async function getProduct(id: string): Promise<Product | undefined> {
  const db = await getDbInstance();
  const row = await queryOne<Record<string, unknown>>(db, "SELECT * FROM products WHERE id = ?", [id]);
  return row ? mapProduct(row) : undefined;
}

export async function getProductBySlug(slug: string): Promise<Product | undefined> {
  const db = await getDbInstance();
  const row = await queryOne<Record<string, unknown>>(db, "SELECT * FROM products WHERE slug = ?", [slug]);
  return row ? mapProduct(row) : undefined;
}

export async function listProducts(options: { activeOnly?: boolean; category?: string; limit?: number; offset?: number } = {}): Promise<Product[]> {
  const db = await getDbInstance();
  const { activeOnly = true, category, limit, offset } = options;
  let sql = "SELECT * FROM products WHERE 1=1";
  const params: (string | number | null | boolean)[] = [];
  if (activeOnly) { sql += " AND active = 1"; }
  if (category) { sql += " AND category = ?"; params.push(category); }
  sql += " ORDER BY created_at DESC";
  if (limit) { sql += " LIMIT ?"; params.push(limit); }
  if (offset) { sql += " OFFSET ?"; params.push(offset); }
  const rows = await queryAll<Record<string, unknown>>(db, sql, params);
  return rows.map(mapProduct);
}

export async function getProductCountByCategory(category: string): Promise<number> {
  const db = await getDbInstance();
  const row = await queryOne<{ count: number }>(db, "SELECT COUNT(*) as count FROM products WHERE category = ? AND active = 1", [category]);
  return row?.count ?? 0;
}

export async function createProduct(data: Omit<Product, "createdAt" | "updatedAt"> & { slug?: string }): Promise<Product> {
  const db = await getDbInstance();
  const current = now();
  const slug = data.slug || generateSlug(data.titleEn, data.id);
  await execute(db, `
    INSERT INTO products (
      id, slug, title_en, title_ar, description_en, description_ar,
      price_cents, original_price_cents, discount_price_cents, stock, low_stock_threshold,
      category, image_url, active, preorder_enabled,
      spec_weight_en, spec_weight_ar, spec_capacity_en, spec_capacity_ar,
      spec_waterproof_en, spec_waterproof_ar, spec_material_en, spec_material_ar,
      spec_size_notes_en, spec_size_notes_ar,
      discount_type, discount_value, discount_starts_at, discount_ends_at,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [
    data.id, slug, data.titleEn, data.titleAr, data.descriptionEn, data.descriptionAr,
    data.priceCents, data.originalPriceCents, data.discountPriceCents, data.stock, data.lowStockThreshold,
    data.category, data.imageUrl, data.active ? 1 : 0, data.preorderEnabled ? 1 : 0,
    data.specWeightEn, data.specWeightAr, data.specCapacityEn, data.specCapacityAr,
    data.specWaterproofEn, data.specWaterproofAr, data.specMaterialEn, data.specMaterialAr,
    data.specSizeNotesEn, data.specSizeNotesAr,
    data.discountType, data.discountValue, data.discountStartsAt, data.discountEndsAt,
    current, current,
  ]);
  const product = await getProduct(data.id);
  if (!product) throw new Error("Failed to create product");
  return product;
}

export async function updateProduct(id: string, data: Partial<Omit<Product, "id" | "createdAt" | "updatedAt">>): Promise<Product | undefined> {
  const db = await getDbInstance();
  const current = now();
  const updates: string[] = [];
  const params: (string | number | null | boolean)[] = [];
  const fields: Array<[string, unknown]> = [
    ["slug", data.slug], ["title_en", data.titleEn], ["title_ar", data.titleAr],
    ["description_en", data.descriptionEn], ["description_ar", data.descriptionAr],
    ["price_cents", data.priceCents], ["original_price_cents", data.originalPriceCents],
    ["discount_price_cents", data.discountPriceCents], ["stock", data.stock],
    ["low_stock_threshold", data.lowStockThreshold], ["category", data.category],
    ["image_url", data.imageUrl], ["active", data.active], ["preorder_enabled", data.preorderEnabled],
    ["spec_weight_en", data.specWeightEn], ["spec_weight_ar", data.specWeightAr],
    ["spec_capacity_en", data.specCapacityEn], ["spec_capacity_ar", data.specCapacityAr],
    ["spec_waterproof_en", data.specWaterproofEn], ["spec_waterproof_ar", data.specWaterproofAr],
    ["spec_material_en", data.specMaterialEn], ["spec_material_ar", data.specMaterialAr],
    ["spec_size_notes_en", data.specSizeNotesEn], ["spec_size_notes_ar", data.specSizeNotesAr],
    ["discount_type", data.discountType], ["discount_value", data.discountValue],
    ["discount_starts_at", data.discountStartsAt], ["discount_ends_at", data.discountEndsAt],
  ];
  for (const [col, val] of fields) {
    if (val !== undefined) {
      updates.push(`${col} = ?`);
      params.push(val as string | number | null | boolean);
    }
  }
  if (updates.length === 0) return getProduct(id);
  updates.push("updated_at = ?");
  params.push(current);
  params.push(id);
  await execute(db, `UPDATE products SET ${updates.join(", ")} WHERE id = ?`, params);
  return getProduct(id);
}

export async function deleteProduct(id: string): Promise<boolean> {
  const db = await getDbInstance();
  const result = await execute(db, "DELETE FROM products WHERE id = ?", [id]);
  return result.changes > 0;
}

/* ── Orders ────────────────────────────────────────────────────────────────── */

const ORDER_LIST_SELECT = `
  SELECT
    o.*,
    (SELECT COUNT(*) FROM order_items WHERE order_id = o.id) as item_count
  FROM orders o
`;

export async function listOrders(options: {
  status?: OrderStatus;
  paymentStatus?: PaymentStatus;
  payment?: PaymentStatus; // alias for paymentStatus
  search?: string;
  userId?: string;
  limit?: number;
  offset?: number;
} = {}): Promise<OrderListItem[]> {
  const db = await getDbInstance();
  const { status, paymentStatus, payment, search, userId, limit, offset } = options;
  const effectivePaymentStatus = paymentStatus ?? payment;
  let sql = ORDER_LIST_SELECT + " WHERE 1=1";
  const params: (string | number | null | boolean)[] = [];
  if (status) { sql += " AND o.status = ?"; params.push(status); }
  if (effectivePaymentStatus) { sql += " AND o.payment_status = ?"; params.push(effectivePaymentStatus); }
  if (userId) { sql += " AND o.user_id = ?"; params.push(userId); }
  if (search) {
    const term = `%${search}%`;
    sql += " AND (o.order_number LIKE ? OR o.customer_name LIKE ? OR o.phone LIKE ? OR o.user_email LIKE ?)";
    params.push(term, term, term, term);
  }
  sql += " ORDER BY o.created_at DESC";
  if (limit) { sql += " LIMIT ?"; params.push(limit); }
  if (offset) { sql += " OFFSET ?"; params.push(offset); }
  const rows = await queryAll<Record<string, unknown>>(db, sql, params);
  return rows.map(mapOrderListItem);
}

export async function listAllOrdersWithItems(): Promise<Order[]> {
  const db = await getDbInstance();
  const orderRows = await queryAll<Record<string, unknown>>(db, "SELECT * FROM orders ORDER BY created_at DESC");
  const itemRows = await queryAll<Record<string, unknown>>(db, "SELECT * FROM order_items ORDER BY order_id, created_at");
  const itemsByOrder = new Map<string, OrderItem[]>();
  for (const row of itemRows) {
    const item = mapOrderItem(row);
    const list = itemsByOrder.get(item.orderId) || [];
    list.push(item);
    itemsByOrder.set(item.orderId, list);
  }
  return orderRows.map(row => mapOrder(row, itemsByOrder.get(row.id as string) || []));
}

export async function getOrderById(id: string): Promise<Order | undefined> {
  const db = await getDbInstance();
  const orderRow = await queryOne<Record<string, unknown>>(db, "SELECT * FROM orders WHERE id = ?", [id]);
  if (!orderRow) return undefined;
  const itemRows = await queryAll<Record<string, unknown>>(db, "SELECT * FROM order_items WHERE order_id = ?", [id]);
  const items = itemRows.map(mapOrderItem);
  return mapOrder(orderRow, items);
}

export async function getOrderByNumber(orderNumber: string): Promise<Order | undefined> {
  const db = await getDbInstance();
  const orderRow = await queryOne<Record<string, unknown>>(db, "SELECT * FROM orders WHERE order_number = ?", [orderNumber]);
  if (!orderRow) return undefined;
  const itemRows = await queryAll<Record<string, unknown>>(db, "SELECT * FROM order_items WHERE order_id = ?", [orderRow.id as string]);
  const items = itemRows.map(mapOrderItem);
  return mapOrder(orderRow, items);
}

export async function listOrdersByUser(userId: string): Promise<Order[]> {
  const db = await getDbInstance();
  const orderRows = await queryAll<Record<string, unknown>>(db, "SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC", [userId]);
  const itemRows = await queryAll<Record<string, unknown>>(db, `
    SELECT oi.* FROM order_items oi
    JOIN orders o ON oi.order_id = o.id
    WHERE o.user_id = ?
  `, [userId]);
  const itemsByOrder = new Map<string, OrderItem[]>();
  for (const row of itemRows) {
    const item = mapOrderItem(row);
    const list = itemsByOrder.get(item.orderId) || [];
    list.push(item);
    itemsByOrder.set(item.orderId, list);
  }
  return orderRows.map(row => mapOrder(row, itemsByOrder.get(row.id as string) || []));
}

export async function getOrderWithItems(id: string): Promise<Order | undefined> {
  return getOrderById(id);
}

export async function updateOrder(id: string, data: Partial<Omit<Order, "id" | "createdAt" | "updatedAt" | "items">>): Promise<Order | undefined> {
  const db = await getDbInstance();
  const current = now();
  const updates: string[] = [];
  const params: (string | number | null | boolean)[] = [];
  const fields: Array<[string, unknown]> = [
    ["order_number", data.orderNumber], ["user_id", data.userId], ["user_email", data.userEmail],
    ["customer_name", data.customerName], ["phone", data.phone], ["address", data.address],
    ["notes", data.notes], ["payment_method", data.paymentMethod], ["payment_status", data.paymentStatus],
    ["status", data.status], ["fulfillment_method", data.fulfillmentMethod],
    ["shipping_zone_id", data.shippingZoneId], ["shipping_zone_name_en", data.shippingZoneNameEn],
    ["shipping_zone_name_ar", data.shippingZoneNameAr], ["shipping_fee_cents", data.shippingFeeCents],
    ["discount_type", data.discountType], ["discount_value", data.discountValue],
    ["discount_cents", data.discountCents], ["discount_reason", data.discountReason],
    ["promo_code_id", data.promoCodeId], ["promo_discount_cents", data.promoDiscountCents],
    ["admin_discount_cents", data.adminDiscountCents], ["admin_discount_type", data.adminDiscountType],
    ["admin_discount_value", data.adminDiscountValue], ["subtotal_cents", data.subtotalCents],
    ["total_cents", data.totalCents], ["language", data.language], ["transaction_ref", data.transactionRef],
    ["receipt_path", data.receiptPath], ["receipt_mime", data.receiptMime], ["receipt_size", data.receiptSize],
    ["admin_note", data.adminNote], ["stock_restored", data.stockRestored],
    ["verified_by", data.verifiedBy], ["verified_at", data.verifiedAt],
  ];
  for (const [col, val] of fields) {
    if (val !== undefined) {
      updates.push(`${col} = ?`);
      params.push(val as string | number | null | boolean);
    }
  }
  if (updates.length === 0) return getOrderById(id);
  updates.push("updated_at = ?");
  params.push(current);
  params.push(id);
  await execute(db, `UPDATE orders SET ${updates.join(", ")} WHERE id = ?`, params);
  return getOrderById(id);
}

export async function deleteOrder(id: string): Promise<boolean> {
  const db = await getDbInstance();
  const result = await execute(db, "DELETE FROM orders WHERE id = ?", [id]);
  return result.changes > 0;
}

/* ── Promo Codes ───────────────────────────────────────────────────────────── */

export async function getPromoCodeByCode(code: string): Promise<PromoCode | undefined> {
  const db = await getDbInstance();
  const row = await queryOne<Record<string, unknown>>(db, "SELECT * FROM promo_codes WHERE code = ? COLLATE NOCASE", [code.toUpperCase()]);
  return row ? mapPromoCode(row) : undefined;
}

export async function getPromoCode(id: string): Promise<PromoCode | undefined> {
  const db = await getDbInstance();
  const row = await queryOne<Record<string, unknown>>(db, "SELECT * FROM promo_codes WHERE id = ?", [id]);
  return row ? mapPromoCode(row) : undefined;
}

export async function listPromoCodes(activeOnly = false): Promise<PromoCode[]> {
  const db = await getDbInstance();
  const sql = activeOnly
    ? "SELECT * FROM promo_codes WHERE active = 1 ORDER BY created_at DESC"
    : "SELECT * FROM promo_codes ORDER BY created_at DESC";
  const rows = await queryAll<Record<string, unknown>>(db, sql);
  return rows.map(mapPromoCode);
}

export async function createPromoCode(data: {
  id: string;
  code: string;
  discountType: "percentage" | "fixed";
  discountValue: number;
  minOrderCents?: number;
  maxUses?: number | null;
  startsAt?: string | null;
  endsAt?: string | null;
  active?: boolean;
}): Promise<PromoCode> {
  const db = await getDbInstance();
  const current = now();
  await execute(db, `
    INSERT INTO promo_codes (id, code, type, value, min_order_cents, max_uses, used_count, starts_at, ends_at, active, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)
  `, [
    data.id,
    data.code.toUpperCase(),
    data.discountType === "percentage" ? "percent" : "fixed",
    data.discountValue,
    data.minOrderCents ?? 0,
    data.maxUses ?? null,
    data.startsAt ?? null,
    data.endsAt ?? null,
    data.active ?? true ? 1 : 0,
    current,
    current,
  ]);
  const promo = await getPromoCodeByCode(data.code);
  if (!promo) throw new Error("Failed to create promo code");
  return promo;
}

export async function updatePromoCode(id: string, data: {
  code?: string;
  discountType?: "percentage" | "fixed";
  discountValue?: number;
  minOrderCents?: number;
  maxUses?: number | null;
  startsAt?: string | null;
  endsAt?: string | null;
  active?: boolean;
}): Promise<PromoCode | undefined> {
  const db = await getDbInstance();
  const current = now();
  const updates: string[] = [];
  const params: (string | number | null | boolean)[] = [];
  if (data.code !== undefined) { updates.push("code = ?"); params.push(data.code.toUpperCase()); }
  if (data.discountType !== undefined) { updates.push("type = ?"); params.push(data.discountType === "percentage" ? "percent" : "fixed"); }
  if (data.discountValue !== undefined) { updates.push("value = ?"); params.push(data.discountValue); }
  if (data.minOrderCents !== undefined) { updates.push("min_order_cents = ?"); params.push(data.minOrderCents); }
  if (data.maxUses !== undefined) { updates.push("max_uses = ?"); params.push(data.maxUses); }
  if (data.startsAt !== undefined) { updates.push("starts_at = ?"); params.push(data.startsAt); }
  if (data.endsAt !== undefined) { updates.push("ends_at = ?"); params.push(data.endsAt); }
  if (data.active !== undefined) { updates.push("active = ?"); params.push(data.active ? 1 : 0); }
  if (updates.length === 0) return getPromoCode(id);
  updates.push("updated_at = ?");
  params.push(current);
  params.push(id);
  await execute(db, `UPDATE promo_codes SET ${updates.join(", ")} WHERE id = ?`, params);
  return getPromoCode(id);
}

export async function deletePromoCode(id: string): Promise<boolean> {
  const db = await getDbInstance();
  const result = await execute(db, "DELETE FROM promo_codes WHERE id = ?", [id]);
  return result.changes > 0;
}

export async function incrementPromoCodeUsage(id: string): Promise<void> {
  const db = await getDbInstance();
  await execute(db, "UPDATE promo_codes SET used_count = used_count + 1, updated_at = ? WHERE id = ?", [now(), id]);
}

export async function validateAndUsePromoCode(code: string, subtotalCents: number): Promise<{ promoCode: PromoCode; discountCents: number } | null> {
  const promo = await getPromoCodeByCode(code);
  if (!promo || !promo.isActive) return null;
  if (promo.expiresAt && new Date(promo.expiresAt) < new Date()) return null;
  if (promo.maxUses && promo.usedCount >= promo.maxUses) return null;
  if (promo.startsAt && new Date(promo.startsAt) > new Date()) return null;
  if (subtotalCents < promo.minOrderCents) return null;

  let discountCents = 0;
  if (promo.discountType === "percentage") {
    discountCents = Math.round(subtotalCents * promo.discountValue / 100);
  } else {
    discountCents = Math.min(promo.discountValue * 100, subtotalCents);
  }

  await incrementPromoCodeUsage(promo.id);
  return { promoCode: promo, discountCents };
}

/* ── Shipping Zones ────────────────────────────────────────────────────────── */

export async function getShippingZone(id: string): Promise<ShippingZone | undefined> {
  const db = await getDbInstance();
  const row = await queryOne<Record<string, unknown>>(db, "SELECT * FROM shipping_zones WHERE id = ?", [id]);
  return row ? mapShippingZone(row) : undefined;
}

export async function listShippingZones(options: { activeOnly?: boolean } = {}): Promise<ShippingZone[]> {
  const db = await getDbInstance();
  const { activeOnly = true } = options;
  const sql = activeOnly
    ? "SELECT * FROM shipping_zones WHERE active = 1 ORDER BY sort_order, name_en"
    : "SELECT * FROM shipping_zones ORDER BY sort_order, name_en";
  const rows = await queryAll<Record<string, unknown>>(db, sql);
  return rows.map(mapShippingZone);
}

export async function createShippingZone(data: {
  id: string;
  nameEn: string;
  nameAr: string;
  feeCents: number;
  active?: boolean;
  sortOrder?: number;
}): Promise<ShippingZone> {
  const db = await getDbInstance();
  const current = now();
  await execute(db, `
    INSERT INTO shipping_zones (id, name_en, name_ar, fee_cents, active, sort_order, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `, [data.id, data.nameEn, data.nameAr, data.feeCents, data.active ?? true ? 1 : 0, data.sortOrder ?? 0, current, current]);
  const zone = await getShippingZone(data.id);
  if (!zone) throw new Error("Failed to create shipping zone");
  return zone;
}

export async function updateShippingZone(id: string, data: {
  nameEn?: string;
  nameAr?: string;
  feeCents?: number;
  active?: boolean;
  sortOrder?: number;
}): Promise<ShippingZone | undefined> {
  const db = await getDbInstance();
  const current = now();
  const updates: string[] = [];
  const params: (string | number | null | boolean)[] = [];
  if (data.nameEn !== undefined) { updates.push("name_en = ?"); params.push(data.nameEn); }
  if (data.nameAr !== undefined) { updates.push("name_ar = ?"); params.push(data.nameAr); }
  if (data.feeCents !== undefined) { updates.push("fee_cents = ?"); params.push(data.feeCents); }
  if (data.active !== undefined) { updates.push("active = ?"); params.push(data.active ? 1 : 0); }
  if (data.sortOrder !== undefined) { updates.push("sort_order = ?"); params.push(data.sortOrder); }
  if (updates.length === 0) return getShippingZone(id);
  updates.push("updated_at = ?");
  params.push(current);
  params.push(id);
  await execute(db, `UPDATE shipping_zones SET ${updates.join(", ")} WHERE id = ?`, params);
  return getShippingZone(id);
}

export async function deleteShippingZone(id: string): Promise<boolean> {
  const db = await getDbInstance();
  const result = await execute(db, "DELETE FROM shipping_zones WHERE id = ?", [id]);
  return result.changes > 0;
}

/* ── Pre-Orders ────────────────────────────────────────────────────────────── */

export async function listPreOrders(options: { status?: PreOrderStatus; userId?: string; limit?: number; offset?: number } = {}): Promise<PreOrder[]> {
  const db = await getDbInstance();
  const { status, userId, limit, offset } = options;
  let sql = "SELECT * FROM pre_orders WHERE 1=1";
  const params: (string | number | null | boolean)[] = [];
  if (status) { sql += " AND status = ?"; params.push(status); }
  if (userId) { sql += " AND user_id = ?"; params.push(userId); }
  sql += " ORDER BY created_at DESC";
  if (limit) { sql += " LIMIT ?"; params.push(limit); }
  if (offset) { sql += " OFFSET ?"; params.push(offset); }
  const rows = await queryAll<Record<string, unknown>>(db, sql, params);
  return rows.map(mapPreOrder);
}

export async function listPreOrdersByUser(userId: string): Promise<PreOrder[]> {
  return listPreOrders({ userId });
}

export async function getPreOrder(id: string): Promise<PreOrder | undefined> {
  const db = await getDbInstance();
  const row = await queryOne<Record<string, unknown>>(db, "SELECT * FROM pre_orders WHERE id = ?", [id]);
  return row ? mapPreOrder(row) : undefined;
}

// Alias for backward compatibility
export const getPreOrderById = getPreOrder;

export async function createPreOrder(data: {
  id: string;
  userId?: string | null;
  productId?: string | null;
  kind: "product" | "custom";
  customerName: string;
  phone: string;
  email: string;
  titleEn?: string | null;
  titleAr?: string | null;
  details: string;
  budgetCents?: number | null;
  language: Language;
}): Promise<PreOrder> {
  const db = await getDbInstance();
  const current = now();
  await execute(db, `
    INSERT INTO pre_orders (id, user_id, product_id, kind, customer_name, phone, email, title_en, title_ar, details, budget_cents, status, admin_note, language, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted', NULL, ?, ?, ?)
  `, [data.id, data.userId ?? null, data.productId ?? null, data.kind, data.customerName, data.phone, data.email, data.titleEn ?? null, data.titleAr ?? null, data.details, data.budgetCents ?? null, data.language, current, current]);
  const preOrder = await getPreOrder(data.id);
  if (!preOrder) throw new Error("Failed to create pre-order");
  return preOrder;
}

export async function updatePreOrderStatus(id: string, status: PreOrderStatus, adminNote?: string): Promise<PreOrder | undefined> {
  const db = await getDbInstance();
  const current = now();
  const updates = ["status = ?", "updated_at = ?"];
  const params: (string | number | null | boolean)[] = [status, current];
  if (adminNote !== undefined) { updates.push("admin_note = ?"); params.push(adminNote); }
  params.push(id);
  await execute(db, `UPDATE pre_orders SET ${updates.join(", ")} WHERE id = ?`, params);
  return getPreOrder(id);
}

export async function countPendingPreOrders(): Promise<number> {
  const db = await getDbInstance();
  const row = await queryOne<{ count: number }>(db, "SELECT COUNT(*) as count FROM pre_orders WHERE status = 'submitted' OR status = 'reviewing'");
  return row?.count ?? 0;
}

/* ── Contact Messages ──────────────────────────────────────────────────────── */

export async function createContactMessage(data: {
  id: string;
  userId?: string | null;
  name: string;
  email: string;
  message: string;
  language: Language;
}): Promise<ContactMessageRow> {
  const db = await getDbInstance();
  const current = now();
  await execute(db, `
    INSERT INTO contact_messages (id, user_id, name, email, message, language, email_sent, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 0, ?)
  `, [data.id, data.userId ?? null, data.name, data.email, data.message, data.language, current]);
  const row = await queryOne<Record<string, unknown>>(db, "SELECT * FROM contact_messages WHERE id = ?", [data.id]);
  if (!row) throw new Error("Failed to create contact message");
  return mapContactMessage(row);
}

export async function listContactMessages(limit = 100, offset = 0): Promise<ContactMessageRow[]> {
  const db = await getDbInstance();
  const rows = await queryAll<Record<string, unknown>>(db, "SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT ? OFFSET ?", [limit, offset]);
  return rows.map(mapContactMessage);
}

export async function markContactEmailSent(id: string): Promise<void> {
  const db = await getDbInstance();
  await execute(db, "UPDATE contact_messages SET email_sent = 1 WHERE id = ?", [id]);
}

/* ── Settings ──────────────────────────────────────────────────────────────── */

const SETTINGS_DEFAULTS: Record<string, string> = {
  instapay_ipa: BRAND.defaultInstapayIpa,
  instapay_phone: BRAND.defaultInstapayPhone,
  support_email: BRAND.supportEmail,
  instagram_url: BRAND.instagramUrl,
  shipping_fee_cents: "7500",
  low_stock_threshold: "5",
  pickup_enabled: "1",
  pickup_location_en: "Hiking Camel pickup point — Maadi, Cairo",
  pickup_location_ar: "نقطة استلام Hiking Camel — المعادي، القاهرة",
  pickup_hours_en: "Daily, 11:00 AM – 8:00 PM",
  pickup_hours_ar: "يومياً، ١١:٠٠ ص – ٨:٠٠ م",
  whatsapp_number: "201273648772",
  announcement_enabled: "0",
  announcement_text_en: "",
  announcement_text_ar: "",
  announcement_link: "",
  announcement_style: "bar",
  announcement_bg_color: "#4A6B3A",
  announcement_text_color: "#F5F0E1",
  promo_code_enabled: "0",
};

export async function getSettings(): Promise<StoreSettings> {
  const db = await getDbInstance();
  const rows = await queryAll<{ key: string; value: string }>(db, "SELECT key, value FROM settings");
  const map: Record<string, string | undefined> = {};
  for (const row of rows) {
    map[row.key] = row.value;
  }
  // Use type assertions since we know the values are strings from the database
  return {
    instapayIpa: (map.instapay_ipa ?? SETTINGS_DEFAULTS.instapay_ipa) as string,
    instapayPhone: (map.instapay_phone ?? SETTINGS_DEFAULTS.instapay_phone) as string,
    supportEmail: (map.support_email ?? SETTINGS_DEFAULTS.support_email) as string,
    instagramUrl: (map.instagram_url ?? SETTINGS_DEFAULTS.instagram_url) as string,
    shippingFeeCents: parseInt((map.shipping_fee_cents ?? SETTINGS_DEFAULTS.shipping_fee_cents) as string, 10),
    lowStockThreshold: parseInt((map.low_stock_threshold ?? SETTINGS_DEFAULTS.low_stock_threshold) as string, 10),
    pickupEnabled: ((map.pickup_enabled ?? SETTINGS_DEFAULTS.pickup_enabled) as string) === "1",
    pickupLocationEn: (map.pickup_location_en ?? SETTINGS_DEFAULTS.pickup_location_en) as string,
    pickupLocationAr: (map.pickup_location_ar ?? SETTINGS_DEFAULTS.pickup_location_ar) as string,
    pickupHoursEn: (map.pickup_hours_en ?? SETTINGS_DEFAULTS.pickup_hours_en) as string,
    pickupHoursAr: (map.pickup_hours_ar ?? SETTINGS_DEFAULTS.pickup_hours_ar) as string,
    whatsappNumber: (map.whatsapp_number ?? SETTINGS_DEFAULTS.whatsapp_number) as string,
    announcementEnabled: ((map.announcement_enabled ?? SETTINGS_DEFAULTS.announcement_enabled) as string) === "1",
    announcementTextEn: (map.announcement_text_en ?? "") as string,
    announcementTextAr: (map.announcement_text_ar ?? "") as string,
    announcementLink: (map.announcement_link ?? "") as string,
    announcementStyle: ((map.announcement_style ?? "bar") as "bar" | "banner" | "minimal"),
    announcementBgColor: (map.announcement_bg_color ?? "#4A6B3A") as string,
    announcementTextColor: (map.announcement_text_color ?? "#F5F0E1") as string,
    promoCodeEnabled: ((map.promo_code_enabled ?? SETTINGS_DEFAULTS.promo_code_enabled) as string) === "1",
  };
}

export async function saveSetting(key: string, value: string): Promise<void> {
  const db = await getDbInstance();
  await execute(db, `
    INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
  `, [key, value, now()]);
}

export async function updateSettings(data: Partial<StoreSettings>): Promise<StoreSettings> {
  const entries: Array<[string, string | undefined]> = [
    ["instapay_ipa", data.instapayIpa],
    ["instapay_phone", data.instapayPhone],
    ["support_email", data.supportEmail],
    ["instagram_url", data.instagramUrl],
    ["shipping_fee_cents", data.shippingFeeCents?.toString()],
    ["low_stock_threshold", data.lowStockThreshold?.toString()],
    ["pickup_enabled", data.pickupEnabled ? "1" : "0"],
    ["pickup_location_en", data.pickupLocationEn],
    ["pickup_location_ar", data.pickupLocationAr],
    ["pickup_hours_en", data.pickupHoursEn],
    ["pickup_hours_ar", data.pickupHoursAr],
    ["whatsapp_number", data.whatsappNumber],
    ["announcement_enabled", data.announcementEnabled ? "1" : "0"],
    ["announcement_text_en", data.announcementTextEn],
    ["announcement_text_ar", data.announcementTextAr],
    ["announcement_link", data.announcementLink],
    ["announcement_style", data.announcementStyle],
    ["announcement_bg_color", data.announcementBgColor],
    ["announcement_text_color", data.announcementTextColor],
    ["promo_code_enabled", data.promoCodeEnabled ? "1" : "0"],
  ];
  const db = await getDbInstance();
  for (const [key, value] of entries) {
    if (value !== undefined) {
      await saveSetting(key, value);
    }
  }
  return getSettings();
}

/* ── Store Controls ────────────────────────────────────────────────────────── */

const DEFAULT_CONTROLS: Record<string, string> = {
  maintenance_mode: "0",
  maintenance_message_en: "We're temporarily closed for maintenance. Please check back soon!",
  maintenance_message_ar: "نحن مغلقون مؤقتاً للصيانة. يرجى التحقق مرة أخرى قريباً!",
  instapay_enabled: "1",
  cod_enabled: "1",
};

export async function getStoreControl(key: string): Promise<StoreControl | undefined> {
  const db = await getDbInstance();
  const row = await queryOne<Record<string, unknown>>(db, "SELECT * FROM store_controls WHERE key = ?", [key]);
  if (row) return mapStoreControl(row);
  // Fallback to defaults
  const defaultValue = DEFAULT_CONTROLS[key];
  if (defaultValue !== undefined) {
    return { key, value: defaultValue, updatedBy: null, updatedAt: now() };
  }
  return undefined;
}

export async function setStoreControl(key: string, value: string, updatedBy?: string): Promise<StoreControl> {
  const db = await getDbInstance();
  const current = now();
  await execute(db, `
    INSERT INTO store_controls (key, value, updated_by, updated_at) VALUES (?, ?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at
  `, [key, value, updatedBy ?? null, current]);
  return { key, value, updatedBy: updatedBy ?? null, updatedAt: current };
}

export async function getAllStoreControls(): Promise<StoreControl[]> {
  const db = await getDbInstance();
  const rows = await queryAll<Record<string, unknown>>(db, "SELECT * FROM store_controls");
  const controls = rows.map(mapStoreControl);
  // Merge with defaults
  for (const [key, value] of Object.entries(DEFAULT_CONTROLS)) {
    if (!controls.some(c => c.key === key)) {
      controls.push({ key, value, updatedBy: null, updatedAt: now() });
    }
  }
  return controls;
}

export async function updateStoreControls(controls: Array<{ key: string; value: string }>, updatedBy: string): Promise<StoreControl[]> {
  const db = await getDbInstance();
  const current = now();
  for (const c of controls) {
    await execute(db, `
      INSERT INTO store_controls (key, value, updated_by, updated_at) VALUES (?, ?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at
    `, [c.key, c.value, updatedBy, current]);
  }
  return getAllStoreControls();
}

export async function getStoreControls(): Promise<Record<string, string>> {
  const controls = await getAllStoreControls();
  const map: Record<string, string> = {};
  for (const c of controls) map[c.key] = c.value;
  return map;
}

/* ── Dashboard Stats ───────────────────────────────────────────────────────── */

export async function getDashboardStats(): Promise<DashboardStats> {
  const db = await getDbInstance();
  const today = new Date().toISOString().split("T")[0] ?? "";
  const [
    ordersTotalRow,
    ordersTodayRow,
    awaitingPaymentRow,
    revenueRow,
    lowStockRow,
    usersTotalRow,
    activeOrdersRow,
    productsTotalRow,
    preOrdersPendingRow,
  ] = await Promise.all([
    queryOne<{ count: number }>(db, "SELECT COUNT(*) as count FROM orders"),
    queryOne<{ count: number }>(db, "SELECT COUNT(*) as count FROM orders WHERE date(created_at) = ?", [today]),
    queryOne<{ count: number }>(db, "SELECT COUNT(*) as count FROM orders WHERE payment_status = 'pending_verification' OR payment_status = 'cod_unpaid'"),
    queryOne<{ sum: number }>(db, "SELECT COALESCE(SUM(total_cents), 0) as sum FROM orders WHERE payment_status = 'verified'"),
    queryOne<{ count: number }>(db, "SELECT COUNT(*) as count FROM products WHERE active = 1 AND stock > 0 AND stock <= COALESCE(low_stock_threshold, 5)"),
    queryOne<{ count: number }>(db, "SELECT COUNT(*) as count FROM users WHERE role = 'client'"),
    queryOne<{ count: number }>(db, "SELECT COUNT(*) as count FROM orders WHERE status IN ('pending_confirmation', 'pending_payment_verification', 'confirmed', 'shipped')"),
    queryOne<{ count: number }>(db, "SELECT COUNT(*) as count FROM products WHERE active = 1"),
    queryOne<{ count: number }>(db, "SELECT COUNT(*) as count FROM pre_orders WHERE status IN ('submitted', 'reviewing', 'quoted')"),
  ]);
  return {
    ordersTotal: ordersTotalRow?.count ?? 0,
    ordersToday: ordersTodayRow?.count ?? 0,
    awaitingPayment: awaitingPaymentRow?.count ?? 0,
    revenueCents: revenueRow?.sum ?? 0,
    lowStock: lowStockRow?.count ?? 0,
    usersTotal: usersTotalRow?.count ?? 0,
    activeOrders: activeOrdersRow?.count ?? 0,
    productsTotal: productsTotalRow?.count ?? 0,
    preOrdersPending: preOrdersPendingRow?.count ?? 0,
  };
}

/* ── Expenses ──────────────────────────────────────────────────────────────── */

export async function listExpenses(): Promise<Expense[]> {
  const db = await getDbInstance();
  const rows = await queryAll<Record<string, unknown>>(db, "SELECT * FROM expenses ORDER BY created_at DESC");
  return rows.map(mapExpense);
}

export async function createExpense(data: { id: string; name: string; valueCents: number }): Promise<Expense> {
  const db = await getDbInstance();
  const current = now();
  await execute(db, "INSERT INTO expenses (id, name, value_cents, created_at) VALUES (?, ?, ?, ?)", [data.id, data.name, data.valueCents, current]);
  const row = await queryOne<Record<string, unknown>>(db, "SELECT * FROM expenses WHERE id = ?", [data.id]);
  if (!row) throw new Error("Failed to create expense");
  return mapExpense(row);
}

export async function deleteExpense(id: string): Promise<boolean> {
  const db = await getDbInstance();
  const result = await execute(db, "DELETE FROM expenses WHERE id = ?", [id]);
  return result.changes > 0;
}

export async function getTotalExpenses(): Promise<number> {
  const db = await getDbInstance();
  const row = await queryOne<{ sum: number }>(db, "SELECT COALESCE(SUM(value_cents), 0) as sum FROM expenses");
  return row?.sum ?? 0;
}

/* ── Password Reset Tokens ─────────────────────────────────────────────────── */

export async function createPasswordResetToken(data: { id: string; userId: string; tokenHash: string; expiresAt: string }): Promise<PasswordResetToken> {
  const db = await getDbInstance();
  const current = now();
  await execute(db, "INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at, used, created_at) VALUES (?, ?, ?, ?, 0, ?)", [data.id, data.userId, data.tokenHash, data.expiresAt, current]);
  const row = await queryOne<Record<string, unknown>>(db, "SELECT * FROM password_reset_tokens WHERE id = ?", [data.id]);
  if (!row) throw new Error("Failed to create password reset token");
  return mapPasswordResetToken(row);
}

export async function getValidPasswordResetToken(tokenHash: string): Promise<PasswordResetToken | undefined> {
  const db = await getDbInstance();
  const row = await queryOne<Record<string, unknown>>(db, "SELECT * FROM password_reset_tokens WHERE token_hash = ? AND used = 0 AND expires_at > ?", [tokenHash, now()]);
  return row ? mapPasswordResetToken(row) : undefined;
}

export async function markPasswordResetTokenUsed(id: string): Promise<void> {
  const db = await getDbInstance();
  await execute(db, "UPDATE password_reset_tokens SET used = 1 WHERE id = ?", [id]);
}

/* ── Activity Log ──────────────────────────────────────────────────────────── */

export async function logActivity(action: string, detail: string, actor: string | { id: string; email: string; role?: string } | null, ipAddress: string | null = null): Promise<void> {
  const db = await getDbInstance();
  const current = now();
  const id = crypto.randomUUID();
  let actorId: string | null = null;
  let actorEmail: string | null = null;
  let actorRole: string | null = null;
  if (typeof actor === "string") {
    actorEmail = actor;
  } else if (actor) {
    actorId = actor.id;
    actorEmail = actor.email;
    actorRole = actor.role ?? null;
  }
  await execute(db, "INSERT INTO activity_log (id, actor_id, actor_email, actor_role, action, detail, ip_address, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", [id, actorId, actorEmail, actorRole, action, detail.slice(0, 1000), ipAddress, current]);
}

export async function logActivityWithContext(action: string, detail: string, actor: string | { id: string; email: string; role?: string } | null, ipAddress: string | null = null): Promise<void> {
  return logActivity(action, detail, actor, ipAddress);
}

export async function getActivityLogs(options: { limit?: number; page?: number; search?: string; action?: string; dateFrom?: string; dateTo?: string } = {}): Promise<{ logs: ActivityLogEntry[]; total: number }> {
  const db = await getDbInstance();
  const { limit = 50, page = 1, search, action, dateFrom, dateTo } = options;
  let where = "WHERE 1=1";
  const params: (string | number | null | boolean)[] = [];
  if (search) { where += " AND (action LIKE ? OR detail LIKE ? OR actor_email LIKE ?)"; const term = `%${search}%`; params.push(term, term, term); }
  if (action) { where += " AND action = ?"; params.push(action); }
  if (dateFrom) { where += " AND created_at >= ?"; params.push(dateFrom); }
  if (dateTo) { where += " AND created_at <= ?"; params.push(dateTo); }
  const totalRow = await queryOne<{ count: number }>(db, `SELECT COUNT(*) as count FROM activity_log ${where}`, params);
  const total = totalRow?.count ?? 0;
  const offset = (page - 1) * limit;
  const rows = await queryAll<Record<string, unknown>>(db, `SELECT * FROM activity_log ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`, [...params, limit, offset]);
  return { logs: rows.map(mapActivityLogEntry), total };
}

/* ── Backup Snapshots ──────────────────────────────────────────────────────── */

export async function createBackupSnapshotRecord(data: {
  id: string;
  filename: string;
  path: string;
  sizeBytes: number;
  productsCount: number;
  ordersCount: number;
  usersCount: number;
  integrityCheck: string;
  verified?: boolean;
}): Promise<BackupSnapshot> {
  const db = await getDbInstance();
  const current = now();
  await execute(db, `
    INSERT INTO backup_snapshots (id, filename, path, size_bytes, products_count, orders_count, users_count, integrity_check, verified, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [data.id, data.filename, data.path, data.sizeBytes, data.productsCount, data.ordersCount, data.usersCount, data.integrityCheck, data.verified ? 1 : 0, current]);
  const row = await queryOne<Record<string, unknown>>(db, "SELECT * FROM backup_snapshots WHERE id = ?", [data.id]);
  if (!row) throw new Error("Failed to create backup snapshot record");
  return mapBackupSnapshot(row);
}

export async function listBackupSnapshots(limit = 50, offset = 0): Promise<BackupSnapshot[]> {
  const db = await getDbInstance();
  const rows = await queryAll<Record<string, unknown>>(db, "SELECT * FROM backup_snapshots ORDER BY created_at DESC LIMIT ? OFFSET ?", [limit, offset]);
  return rows.map(mapBackupSnapshot);
}

export async function getBackupSnapshot(id: string): Promise<BackupSnapshot | undefined> {
  const db = await getDbInstance();
  const row = await queryOne<Record<string, unknown>>(db, "SELECT * FROM backup_snapshots WHERE id = ?", [id]);
  return row ? mapBackupSnapshot(row) : undefined;
}

export async function deleteBackupSnapshot(id: string): Promise<boolean> {
  const db = await getDbInstance();
  const result = await execute(db, "DELETE FROM backup_snapshots WHERE id = ?", [id]);
  return result.changes > 0;
}

export async function updateBackupSnapshotVerified(id: string, verified: boolean): Promise<void> {
  const db = await getDbInstance();
  await execute(db, "UPDATE backup_snapshots SET verified = ? WHERE id = ?", [verified ? 1 : 0, id]);
}

export async function getLatestBackupInfo(): Promise<BackupSnapshot | undefined> {
  const db = await getDbInstance();
  const row = await queryOne<Record<string, unknown>>(db, "SELECT * FROM backup_snapshots ORDER BY created_at DESC LIMIT 1");
  return row ? mapBackupSnapshot(row) : undefined;
}

export async function pruneOldBackups(keepCount: number): Promise<number> {
  const db = await getDbInstance();
  const snapshots = await listBackupSnapshots(1000, 0);
  if (snapshots.length <= keepCount) return 0;
  const toDelete = snapshots.slice(keepCount);
  let deleted = 0;
  for (const s of toDelete) {
    const ok = await deleteBackupSnapshot(s.id);
    if (ok) deleted++;
  }
  return deleted;
}

/* ── Backup Directory (local only) ─────────────────────────────────────────── */

export function getBackupDir(): string {
  const configured = process.env.BACKUP_DIR?.trim() || "./backups";
  const path = require("path");
  return path.isAbsolute(configured) ? configured : path.join(process.cwd(), configured);
}