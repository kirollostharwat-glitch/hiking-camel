import fs from "node:fs";
import { getDb, getBackupDir, now } from "./db";
import type {
  AdminRole,
  AdminUser,
  BackupSnapshot,
  Category,
  CategoryEntity,
  DbUser,
  DiscountType,
  Expense,
  FulfillmentMethod,
  Language,
  Order,
  OrderItem,
  OrderListItem,
  OrderStatus,
  PasswordResetToken,
  PaymentMethod,
  PaymentStatus,
  PreOrder,
  PreOrderStatus,
  PromoCode,
  Product,
  Role,
  ShippingZone,
  StoreControl,
  StoreSettings,
  User,
} from "./types";

type Row = Record<string, unknown>;

const str = (value: unknown): string => (typeof value === "string" ? value : "");
const nullableStr = (value: unknown): string | null =>
  typeof value === "string" && value.length > 0 ? value : null;
const int = (value: unknown): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};
const bool = (value: unknown): boolean => int(value) === 1;

function mapUser(row: Row): User {
  return {
    id: str(row.id),
    email: str(row.email),
    name: str(row.name),
    phone: nullableStr(row.phone),
    role: str(row.role) as Role,
    language: (str(row.language) || "en") as Language,
    provider: (str(row.provider) || "credentials") as "credentials" | "google",
    createdAt: str(row.created_at),
    updatedAt: str(row.updated_at),
  };
}

function mapDbUser(row: Row): DbUser {
  return {
    ...mapUser(row),
    passwordHash: nullableStr(row.password_hash),
    sessionVersion: int(row.session_version),
  };
}

function mapProduct(row: Row): Product {
  return {
    id: str(row.id),
    slug: str(row.slug),
    titleEn: str(row.title_en),
    titleAr: str(row.title_ar),
    descriptionEn: str(row.description_en),
    descriptionAr: str(row.description_ar),
    priceCents: int(row.price_cents),
    originalPriceCents: row.original_price_cents === null || row.original_price_cents === undefined ? null : int(row.original_price_cents),
    discountPriceCents: row.discount_price_cents === null || row.discount_price_cents === undefined ? null : int(row.discount_price_cents),
    stock: int(row.stock),
    lowStockThreshold: row.low_stock_threshold === null || row.low_stock_threshold === undefined ? null : int(row.low_stock_threshold),
    category: str(row.category) as Category,
    imageUrl: str(row.image_url),
    active: bool(row.active),
    preorderEnabled: bool(row.preorder_enabled),
    specWeightEn: str(row.spec_weight_en),
    specWeightAr: str(row.spec_weight_ar),
    specCapacityEn: str(row.spec_capacity_en),
    specCapacityAr: str(row.spec_capacity_ar),
    specWaterproofEn: str(row.spec_waterproof_en),
    specWaterproofAr: str(row.spec_waterproof_ar),
    specMaterialEn: str(row.spec_material_en),
    specMaterialAr: str(row.spec_material_ar),
    specSizeNotesEn: str(row.spec_size_notes_en),
    specSizeNotesAr: str(row.spec_size_notes_ar),
    createdAt: str(row.created_at),
    updatedAt: str(row.updated_at),
  };
}

function mapShippingZone(row: Row): ShippingZone {
  return {
    id: str(row.id),
    nameEn: str(row.name_en),
    nameAr: str(row.name_ar),
    feeCents: int(row.fee_cents),
    active: bool(row.active),
    sortOrder: int(row.sort_order),
    createdAt: str(row.created_at),
    updatedAt: str(row.updated_at),
  };
}

function mapPreOrder(row: Row): PreOrder {
  return {
    id: str(row.id),
    userId: str(row.user_id),
    productId: nullableStr(row.product_id),
    kind: str(row.kind) === "product" ? "product" : "custom",
    customerName: str(row.customer_name),
    phone: str(row.phone),
    email: str(row.email),
    titleEn: nullableStr(row.title_en),
    titleAr: nullableStr(row.title_ar),
    details: str(row.details),
    budgetCents:
      row.budget_cents === null || row.budget_cents === undefined
        ? null
        : int(row.budget_cents),
    status: str(row.status) as PreOrderStatus,
    adminNote: nullableStr(row.admin_note),
    language: (str(row.language) || "en") as Language,
    createdAt: str(row.created_at),
    updatedAt: str(row.updated_at),
    userEmail: nullableStr(row.user_email) ?? undefined,
  };
}

function mapOrderItem(row: Row): OrderItem {
  return {
    id: str(row.id),
    orderId: str(row.order_id),
    productId: str(row.product_id),
    titleEn: str(row.title_en),
    titleAr: str(row.title_ar),
    imageUrl: str(row.image_url),
    unitPriceCents: int(row.unit_price_cents),
    originalUnitPriceCents: row.original_unit_price_cents === null || row.original_unit_price_cents === undefined ? null : int(row.original_unit_price_cents),
    finalUnitPriceCents: row.final_unit_price_cents === null || row.final_unit_price_cents === undefined ? null : int(row.final_unit_price_cents),
    quantity: int(row.quantity),
    lineTotalCents: int(row.line_total_cents),
  };
}

function mapOrder(row: Row, items: OrderItem[] = []): Order {
  return {
    id: str(row.id),
    orderNumber: str(row.order_number),
    userId: str(row.user_id),
    customerName: str(row.customer_name),
    phone: str(row.phone),
    address: str(row.address),
    notes: nullableStr(row.notes),
    paymentMethod: str(row.payment_method) as PaymentMethod,
    paymentStatus: str(row.payment_status) as PaymentStatus,
    status: str(row.status) as OrderStatus,
    fulfillmentMethod: (str(row.fulfillment_method) || "delivery") as FulfillmentMethod,
    shippingZoneId: nullableStr(row.shipping_zone_id),
    shippingZoneNameEn: nullableStr(row.shipping_zone_name_en),
    shippingZoneNameAr: nullableStr(row.shipping_zone_name_ar),
    shippingFeeCents: int(row.shipping_fee_cents),
    discountType: (str(row.discount_type) || "none") as DiscountType,
    discountValue: int(row.discount_value),
    discountCents: int(row.discount_cents),
    discountReason: nullableStr(row.discount_reason),
    promoCodeId: nullableStr(row.promo_code_id),
    promoDiscountCents: int(row.promo_discount_cents),
    adminDiscountCents: int(row.admin_discount_cents),
    adminDiscountType: nullableStr(row.admin_discount_type) as "fixed" | "percent" | null,
    adminDiscountValue: row.admin_discount_value === null || row.admin_discount_value === undefined ? null : int(row.admin_discount_value),
    subtotalCents: int(row.subtotal_cents),
    totalCents: int(row.total_cents),
    language: (str(row.language) || "en") as Language,
    transactionRef: nullableStr(row.transaction_ref),
    receiptPath: nullableStr(row.receipt_path),
    receiptMime: nullableStr(row.receipt_mime),
    receiptSize: row.receipt_size === null || row.receipt_size === undefined ? null : int(row.receipt_size),
    adminNote: nullableStr(row.admin_note),
    stockRestored: bool(row.stock_restored),
    verifiedBy: nullableStr(row.verified_by),
    verifiedAt: nullableStr(row.verified_at),
    createdAt: str(row.created_at),
    updatedAt: str(row.updated_at),
    items,
    userEmail: nullableStr(row.user_email) ?? undefined,
  };
}

function mapOrderListItem(row: Row): OrderListItem {
  return {
    ...mapOrder(row),
    itemCount: int(row.item_count),
    itemsPreview: str(row.items_preview),
  };
}

function mapAdminUser(row: Row): AdminUser {
  return {
    id: str(row.id),
    email: str(row.email),
    name: str(row.name),
    role: str(row.role) as AdminRole,
    active: bool(row.active),
    sessionVersion: int(row.session_version),
    createdBy: str(row.created_by),
    createdAt: str(row.created_at),
    updatedAt: str(row.updated_at),
  };
}

function mapBackupSnapshot(row: Row): BackupSnapshot {
  return {
    id: str(row.id),
    filename: str(row.filename),
    path: str(row.path),
    sizeBytes: int(row.size_bytes),
    productsCount: int(row.products_count),
    ordersCount: int(row.orders_count),
    usersCount: int(row.users_count),
    integrityCheck: str(row.integrity_check),
    verified: bool(row.verified),
    createdAt: str(row.created_at),
  };
}

function mapStoreControl(row: Row): StoreControl {
  return {
    key: str(row.key),
    value: str(row.value),
    updatedBy: nullableStr(row.updated_by),
    updatedAt: str(row.updated_at),
  };
}

function mapCategory(row: Row): CategoryEntity {
  return {
    id: str(row.id),
    slug: str(row.slug),
    nameEn: str(row.name_en),
    nameAr: str(row.name_ar),
    descriptionEn: str(row.description_en),
    descriptionAr: str(row.description_ar),
    sortOrder: int(row.sort_order),
    active: bool(row.active),
    createdAt: str(row.created_at),
    updatedAt: str(row.updated_at),
  };
}

function mapPromoCode(row: Row): PromoCode {
  return {
    id: str(row.id),
    code: str(row.code),
    discountType: str(row.discount_type) as "percentage" | "fixed",
    discountValue: int(row.discount_value),
    isActive: bool(row.is_active),
    expiresAt: nullableStr(row.expires_at),
    maxUses: row.max_uses === null || row.max_uses === undefined ? null : int(row.max_uses),
    usedCount: int(row.used_count),
    createdAt: str(row.created_at),
    updatedAt: str(row.updated_at),
  };
}

function mapExpense(row: Row): Expense {
  return {
    id: str(row.id),
    name: str(row.name),
    valueCents: int(row.value_cents),
    createdAt: str(row.created_at),
  };
}

function mapPasswordResetToken(row: Row): PasswordResetToken {
  return {
    id: str(row.id),
    userId: str(row.user_id),
    tokenHash: str(row.token_hash),
    expiresAt: str(row.expires_at),
    used: bool(row.used),
    createdAt: str(row.created_at),
  };
}

function mapActivityLogEntry(row: Row): {
  id: string;
  actorId: string | null;
  actorEmail: string | null;
  actorRole: string | null;
  action: string;
  detail: string;
  ipAddress: string | null;
  createdAt: string;
} {
  return {
    id: str(row.id),
    actorId: nullableStr(row.actor_id),
    actorEmail: nullableStr(row.actor_email),
    actorRole: nullableStr(row.actor_role),
    action: str(row.action),
    detail: str(row.detail),
    ipAddress: nullableStr(row.ip_address),
    createdAt: str(row.created_at),
  };
}

const ORDER_LIST_SELECT = `
  SELECT o.*, u.email AS user_email,
    (SELECT COALESCE(SUM(quantity), 0) FROM order_items oi WHERE oi.order_id = o.id) AS item_count,
    (SELECT GROUP_CONCAT(title_en || ' × ' || quantity, ', ') FROM order_items oi WHERE oi.order_id = o.id) AS items_preview
  FROM orders o
  JOIN users u ON u.id = o.user_id
`;

/* ── Users ──────────────────────────────────────────────────────────────── */

export function getUserByEmail(email: string): DbUser | null {
  const row = getDb()
    .prepare("SELECT * FROM users WHERE email = ? COLLATE NOCASE")
    .get(email.trim().toLowerCase()) as Row | undefined;
  return row ? mapDbUser(row) : null;
}

export function getUserById(id: string): DbUser | null {
  const row = getDb().prepare("SELECT * FROM users WHERE id = ?").get(id) as Row | undefined;
  return row ? mapDbUser(row) : null;
}

export function createUser(input: {
  email: string;
  name: string;
  phone?: string | null;
  passwordHash?: string | null;
  language: Language;
  provider: "credentials" | "google";
  role?: Role;
}): User {
  const db = getDb();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO users (
      id, email, password_hash, name, phone, role, language, provider,
      session_version, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `).run(
    id,
    input.email.trim().toLowerCase(),
    input.passwordHash ?? null,
    input.name,
    input.phone ?? null,
    input.role ?? "client",
    input.language,
    input.provider,
    now,
    now,
  );
  const created = getUserById(id);
  if (!created) throw new Error("User creation failed");
  return created;
}

export function updateUserLanguage(userId: string, language: Language): void {
  getDb()
    .prepare("UPDATE users SET language = ?, updated_at = ? WHERE id = ?")
    .run(language, new Date().toISOString(), userId);
}

export function updateUserProfile(
  userId: string,
  input: { name?: string; phone?: string | null; language?: Language },
): void {
  const db = getDb();
  const current = getUserById(userId);
  if (!current) throw new Error("User not found");
  db.prepare("UPDATE users SET name = ?, phone = ?, language = ?, updated_at = ? WHERE id = ?").run(
    input.name ?? current.name,
    input.phone === undefined ? current.phone : input.phone,
    input.language ?? current.language,
    new Date().toISOString(),
    userId,
  );
}

export function listUsers(): User[] {
  return (getDb().prepare("SELECT * FROM users ORDER BY created_at DESC").all() as Row[]).map(mapUser);
}

export function countUsers(): number {
  return int((getDb().prepare("SELECT COUNT(*) AS c FROM users").get() as Row).c);
}

/* ── Admin Users (Team Management) ─────────────────────────────────────── */

export function listAdminUsers(): AdminUser[] {
  return (getDb().prepare("SELECT * FROM admin_users ORDER BY created_at DESC").all() as Row[]).map(mapAdminUser);
}

export function getAdminUserByEmail(email: string): AdminUser | null {
  const row = getDb()
    .prepare("SELECT * FROM admin_users WHERE email = ? COLLATE NOCASE")
    .get(email.trim().toLowerCase()) as Row | undefined;
  return row ? mapAdminUser(row) : null;
}

export function getAdminUserById(id: string): AdminUser | null {
  const row = getDb().prepare("SELECT * FROM admin_users WHERE id = ?").get(id) as Row | undefined;
  return row ? mapAdminUser(row) : null;
}

export function createAdminUser(input: {
  email: string;
  name: string;
  passwordHash: string;
  role: AdminRole;
  createdBy: string;
}): AdminUser {
  const db = getDb();
  const id = crypto.randomUUID();
  const current = new Date().toISOString();
  db.prepare(`
    INSERT INTO admin_users (
      id, email, name, password_hash, role, active, session_version, created_by, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, 1, 1, ?, ?, ?)
  `).run(
    id,
    input.email.trim().toLowerCase(),
    input.name,
    input.passwordHash,
    input.role,
    input.createdBy,
    current,
    current,
  );
  const created = getAdminUserById(id);
  if (!created) throw new Error("Admin user creation failed");
  return created;
}

export function updateAdminUser(
  id: string,
  input: Partial<{
    name: string;
    role: AdminRole;
    active: boolean;
    passwordHash: string;
  }>,
): AdminUser | null {
  const existing = getAdminUserById(id);
  if (!existing) return null;
  const db = getDb();
  const sessionBump = input.passwordHash ? existing.sessionVersion + 1 : existing.sessionVersion;
  db.prepare(`
    UPDATE admin_users SET
      name = ?,
      role = ?,
      active = ?,
      password_hash = COALESCE(NULLIF(?, ''), password_hash),
      session_version = ?,
      updated_at = ?
    WHERE id = ?
  `).run(
    input.name ?? existing.name,
    input.role ?? existing.role,
    input.active ?? existing.active ? 1 : 0,
    input.passwordHash ?? "",
    sessionBump,
    new Date().toISOString(),
    id,
  );
  return getAdminUserById(id);
}

export function deleteAdminUser(id: string): boolean {
  // Prevent deleting the owner
  const user = getAdminUserById(id);
  if (user?.role === "owner") return false;
  return getDb().prepare("DELETE FROM admin_users WHERE id = ?").run(id).changes > 0;
}

export function revokeAdminUserSessions(id: string): AdminUser | null {
  const existing = getAdminUserById(id);
  if (!existing) return null;
  getDb()
    .prepare("UPDATE admin_users SET session_version = session_version + 1, updated_at = ? WHERE id = ?")
    .run(new Date().toISOString(), id);
  // Also revoke in users table if they have a credentials account
  getDb()
    .prepare("UPDATE users SET session_version = session_version + 1, updated_at = ? WHERE email = ? COLLATE NOCASE")
    .run(new Date().toISOString(), existing.email);
  return getAdminUserById(id);
}

/* ── Products ───────────────────────────────────────────────────────────── */

export function listProducts(options: { activeOnly?: boolean } = {}): Product[] {
  const sql = options.activeOnly
    ? "SELECT * FROM products WHERE active = 1 ORDER BY created_at DESC"
    : "SELECT * FROM products ORDER BY active DESC, created_at DESC";
  return (getDb().prepare(sql).all() as Row[]).map(mapProduct);
}

export function getProduct(id: string): Product | null {
  const row = getDb().prepare("SELECT * FROM products WHERE id = ?").get(id) as Row | undefined;
  return row ? mapProduct(row) : null;
}

export function createProduct(input: {
  titleEn: string;
  titleAr: string;
  descriptionEn: string;
  descriptionAr: string;
  priceCents: number;
  originalPriceCents?: number | null;
  discountPriceCents?: number | null;
  stock: number;
  lowStockThreshold?: number | null;
  category: Category;
  imageUrl: string;
  active: boolean;
  preorderEnabled?: boolean;
  specWeightEn?: string;
  specWeightAr?: string;
  specCapacityEn?: string;
  specCapacityAr?: string;
  specWaterproofEn?: string;
  specWaterproofAr?: string;
  specMaterialEn?: string;
  specMaterialAr?: string;
  specSizeNotesEn?: string;
  specSizeNotesAr?: string;
}): Product {
  const db = getDb();
  const id = crypto.randomUUID();
  const slug = input.titleEn
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .substring(0, 80) || id;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO products (
      id, slug, title_en, title_ar, description_en, description_ar,
      price_cents, stock, category, image_url, active, preorder_enabled,
      created_at, updated_at,
      spec_weight_en, spec_weight_ar, spec_capacity_en, spec_capacity_ar,
      spec_waterproof_en, spec_waterproof_ar, spec_material_en, spec_material_ar,
      spec_size_notes_en, spec_size_notes_ar,
      original_price_cents, discount_price_cents, low_stock_threshold
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    slug,
    input.titleEn,
    input.titleAr,
    input.descriptionEn,
    input.descriptionAr,
    input.priceCents,
    input.stock,
    input.category,
    input.imageUrl,
    input.active ? 1 : 0,
    input.preorderEnabled ? 1 : 0,
    now,
    now,
    input.specWeightEn ?? "",
    input.specWeightAr ?? "",
    input.specCapacityEn ?? "",
    input.specCapacityAr ?? "",
    input.specWaterproofEn ?? "",
    input.specWaterproofAr ?? "",
    input.specMaterialEn ?? "",
    input.specMaterialAr ?? "",
    input.specSizeNotesEn ?? "",
    input.specSizeNotesAr ?? "",
    input.originalPriceCents ?? null,
    input.discountPriceCents ?? null,
    input.lowStockThreshold ?? null,
  );
  const created = getProduct(id);
  if (!created) throw new Error("Product creation failed");
  return created;
}

export function updateProduct(
  id: string,
  input: Partial<{
    titleEn: string;
    titleAr: string;
    descriptionEn: string;
    descriptionAr: string;
    priceCents: number;
    originalPriceCents: number | null;
    discountPriceCents: number | null;
    stock: number;
    lowStockThreshold: number | null;
    category: Category;
    imageUrl: string;
    active: boolean;
    preorderEnabled: boolean;
    specWeightEn: string;
    specWeightAr: string;
    specCapacityEn: string;
    specCapacityAr: string;
    specWaterproofEn: string;
    specWaterproofAr: string;
    specMaterialEn: string;
    specMaterialAr: string;
    specSizeNotesEn: string;
    specSizeNotesAr: string;
  }>,
): Product | null {
  const existing = getProduct(id);
  if (!existing) return null;
  getDb()
    .prepare(`
      UPDATE products SET
        title_en = ?, title_ar = ?, description_en = ?, description_ar = ?,
        price_cents = ?, original_price_cents = ?, discount_price_cents = ?, stock = ?, low_stock_threshold = ?,
        category = ?, image_url = ?, active = ?,
        preorder_enabled = ?,
        spec_weight_en = ?, spec_weight_ar = ?, spec_capacity_en = ?, spec_capacity_ar = ?,
        spec_waterproof_en = ?, spec_waterproof_ar = ?, spec_material_en = ?, spec_material_ar = ?,
        spec_size_notes_en = ?, spec_size_notes_ar = ?,
        updated_at = ?
      WHERE id = ?
    `)
    .run(
      input.titleEn ?? existing.titleEn,
      input.titleAr ?? existing.titleAr,
      input.descriptionEn ?? existing.descriptionEn,
      input.descriptionAr ?? existing.descriptionAr,
      input.priceCents ?? existing.priceCents,
      input.originalPriceCents ?? existing.originalPriceCents,
      input.discountPriceCents ?? existing.discountPriceCents,
      input.stock ?? existing.stock,
      input.lowStockThreshold ?? existing.lowStockThreshold,
      input.category ?? existing.category,
      input.imageUrl ?? existing.imageUrl,
      (input.active ?? existing.active) ? 1 : 0,
      (input.preorderEnabled ?? existing.preorderEnabled) ? 1 : 0,
      input.specWeightEn ?? existing.specWeightEn,
      input.specWeightAr ?? existing.specWeightAr,
      input.specCapacityEn ?? existing.specCapacityEn,
      input.specCapacityAr ?? existing.specCapacityAr,
      input.specWaterproofEn ?? existing.specWaterproofEn,
      input.specWaterproofAr ?? existing.specWaterproofAr,
      input.specMaterialEn ?? existing.specMaterialEn,
      input.specMaterialAr ?? existing.specMaterialAr,
      input.specSizeNotesEn ?? existing.specSizeNotesEn,
      input.specSizeNotesAr ?? existing.specSizeNotesAr,
      new Date().toISOString(),
      id,
    );
  return getProduct(id);
}

export function deleteProduct(id: string): boolean {
  return getDb().prepare("DELETE FROM products WHERE id = ?").run(id).changes > 0;
}

export function countProducts(): number {
  return int((getDb().prepare("SELECT COUNT(*) AS c FROM products").get() as Row).c);
}

export function getProductCountByCategory(slug: string): number {
  return int((getDb().prepare("SELECT COUNT(*) AS c FROM products WHERE category = ?").get(slug) as Row).c);
}

/* ── Backup Snapshots ──────────────────────────────────────────────────── */

export function listBackupSnapshots(): BackupSnapshot[] {
  return (getDb().prepare("SELECT * FROM backup_snapshots ORDER BY created_at DESC").all() as Row[]).map(mapBackupSnapshot);
}

export function getBackupSnapshot(id: string): BackupSnapshot | null {
  const row = getDb().prepare("SELECT * FROM backup_snapshots WHERE id = ?").get(id) as Row | undefined;
  return row ? mapBackupSnapshot(row) : null;
}

export function createBackupSnapshotRecord(input: {
  id: string;
  filename: string;
  path: string;
  sizeBytes: number;
  productsCount: number;
  ordersCount: number;
  usersCount: number;
  integrityCheck: string;
  verified: boolean;
}): BackupSnapshot {
  const db = getDb();
  const current = new Date().toISOString();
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
  const created = getBackupSnapshot(input.id);
  if (!created) throw new Error("Backup snapshot record creation failed");
  return created;
}

export function updateBackupSnapshotVerified(id: string, verified: boolean, integrityCheck: string): void {
  getDb()
    .prepare("UPDATE backup_snapshots SET verified = ?, integrity_check = ? WHERE id = ?")
    .run(verified ? 1 : 0, integrityCheck, id);
}

export function deleteBackupSnapshot(id: string): boolean {
  return getDb().prepare("DELETE FROM backup_snapshots WHERE id = ?").run(id).changes > 0;
}

export function pruneOldBackups(keep: number = 14): number {
  const db = getDb();
  const oldSnapshots = db
    .prepare("SELECT id, path FROM backup_snapshots ORDER BY created_at DESC LIMIT -1 OFFSET ?")
    .all(keep) as { id: string; path: string }[];
  let deleted = 0;
  for (const snap of oldSnapshots) {
    try {
      if (fs.existsSync(snap.path)) fs.unlinkSync(snap.path);
    } catch {}
    db.prepare("DELETE FROM backup_snapshots WHERE id = ?").run(snap.id);
    deleted++;
  }
  return deleted;
}

/* ── Store Controls ────────────────────────────────────────────────────── */

export function getStoreControl(key: string): StoreControl | null {
  const row = getDb().prepare("SELECT * FROM store_controls WHERE key = ?").get(key) as Row | undefined;
  return row ? mapStoreControl(row) : null;
}

export function getAllStoreControls(): StoreControl[] {
  return (getDb().prepare("SELECT * FROM store_controls").all() as Row[]).map(mapStoreControl);
}

export function setStoreControl(key: string, value: string, updatedBy: string | null): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO store_controls (key, value, updated_by, updated_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at
  `).run(key, value, updatedBy, new Date().toISOString());
}

/* ── Categories ───────────────────────────────────────────────────────────── */

export function listCategories(options: { activeOnly?: boolean } = {}): CategoryEntity[] {
  const sql = options.activeOnly
    ? "SELECT * FROM categories WHERE active = 1 ORDER BY sort_order ASC, name_en ASC"
    : "SELECT * FROM categories ORDER BY sort_order ASC, name_en ASC";
  return (getDb().prepare(sql).all() as Row[]).map(mapCategory);
}

export function getCategory(id: string): CategoryEntity | null {
  const row = getDb().prepare("SELECT * FROM categories WHERE id = ?").get(id) as Row | undefined;
  return row ? mapCategory(row) : null;
}

export function getCategoryBySlug(slug: string): CategoryEntity | null {
  const row = getDb().prepare("SELECT * FROM categories WHERE slug = ?").get(slug) as Row | undefined;
  return row ? mapCategory(row) : null;
}

export function createCategory(input: {
  slug: string;
  nameEn: string;
  nameAr: string;
  descriptionEn?: string;
  descriptionAr?: string;
  sortOrder?: number;
  active?: boolean;
}): CategoryEntity {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  getDb()
    .prepare(`
      INSERT INTO categories (
        id, slug, name_en, name_ar, description_en, description_ar, sort_order, active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      id,
      input.slug,
      input.nameEn,
      input.nameAr,
      input.descriptionEn ?? "",
      input.descriptionAr ?? "",
      input.sortOrder ?? 0,
      input.active ? 1 : 0,
      now,
      now,
    );
  const created = getCategory(id);
  if (!created) throw new Error("Category creation failed");
  return created;
}

export function updateCategory(
  id: string,
  input: Partial<{
    slug: string;
    nameEn: string;
    nameAr: string;
    descriptionEn: string;
    descriptionAr: string;
    sortOrder: number;
    active: boolean;
  }>,
): CategoryEntity | null {
  const existing = getCategory(id);
  if (!existing) return null;
  getDb()
    .prepare(`
      UPDATE categories SET
        slug = ?, name_en = ?, name_ar = ?, description_en = ?, description_ar = ?,
        sort_order = ?, active = ?, updated_at = ?
      WHERE id = ?
    `)
    .run(
      input.slug ?? existing.slug,
      input.nameEn ?? existing.nameEn,
      input.nameAr ?? existing.nameAr,
      input.descriptionEn ?? existing.descriptionEn,
      input.descriptionAr ?? existing.descriptionAr,
      input.sortOrder ?? existing.sortOrder,
      (input.active ?? existing.active) ? 1 : 0,
      new Date().toISOString(),
      id,
    );
  return getCategory(id);
}

export function deleteCategory(id: string): boolean {
  return getDb().prepare("DELETE FROM categories WHERE id = ?").run(id).changes > 0;
}

/* ── Promo Codes ──────────────────────────────────────────────────────────── */

export function listPromoCodes(options: { activeOnly?: boolean } = {}): PromoCode[] {
  const sql = options.activeOnly
    ? "SELECT * FROM promo_codes WHERE is_active = 1 ORDER BY created_at DESC"
    : "SELECT * FROM promo_codes ORDER BY created_at DESC";
  return (getDb().prepare(sql).all() as Row[]).map(mapPromoCode);
}

export function getPromoCode(id: string): PromoCode | null {
  const row = getDb().prepare("SELECT * FROM promo_codes WHERE id = ?").get(id) as Row | undefined;
  return row ? mapPromoCode(row) : null;
}

export function getPromoCodeByCode(code: string): PromoCode | null {
  const row = getDb().prepare("SELECT * FROM promo_codes WHERE code = ? COLLATE NOCASE").get(code.toUpperCase()) as Row | undefined;
  return row ? mapPromoCode(row) : null;
}

export function createPromoCode(input: {
  code: string;
  discountType: "percentage" | "fixed";
  discountValue: number;
  isActive?: boolean;
  expiresAt?: string | null;
  maxUses?: number | null;
}): PromoCode {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const normalizedCode = input.code.toUpperCase().trim();
  getDb()
    .prepare(`
      INSERT INTO promo_codes (
        id, code, discount_type, discount_value, is_active, expires_at, max_uses, used_count, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
    `)
    .run(
      id,
      normalizedCode,
      input.discountType,
      input.discountValue,
      input.isActive ? 1 : 0,
      input.expiresAt ?? null,
      input.maxUses ?? null,
      now,
      now,
    );
  const created = getPromoCode(id);
  if (!created) throw new Error("Promo code creation failed");
  return created;
}

export function updatePromoCode(
  id: string,
  input: Partial<{
    code: string;
    discountType: "percentage" | "fixed";
    discountValue: number;
    isActive: boolean;
    expiresAt: string | null;
    maxUses: number | null;
  }>,
): PromoCode | null {
  const existing = getPromoCode(id);
  if (!existing) return null;
  const normalizedCode = input.code ? input.code.toUpperCase().trim() : existing.code;
  getDb()
    .prepare(`
      UPDATE promo_codes SET
        code = ?, discount_type = ?, discount_value = ?, is_active = ?,
        expires_at = ?, max_uses = ?, updated_at = ?
      WHERE id = ?
    `)
    .run(
      normalizedCode,
      input.discountType ?? existing.discountType,
      input.discountValue ?? existing.discountValue,
      (input.isActive ?? existing.isActive) ? 1 : 0,
      input.expiresAt ?? existing.expiresAt,
      input.maxUses ?? existing.maxUses,
      new Date().toISOString(),
      id,
    );
  return getPromoCode(id);
}

export function deletePromoCode(id: string): boolean {
  return getDb().prepare("DELETE FROM promo_codes WHERE id = ?").run(id).changes > 0;
}

export function incrementPromoCodeUsage(id: string): void {
  getDb().prepare("UPDATE promo_codes SET used_count = used_count + 1, updated_at = ? WHERE id = ?").run(new Date().toISOString(), id);
}

/* ── Expenses ─────────────────────────────────────────────────────────────── */

export function listExpenses(): Expense[] {
  return (getDb().prepare("SELECT * FROM expenses ORDER BY created_at DESC").all() as Row[]).map(mapExpense);
}

export function createExpense(input: { name: string; valueCents: number }): Expense {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  getDb()
    .prepare(`
      INSERT INTO expenses (id, name, value_cents, created_at)
      VALUES (?, ?, ?, ?)
    `)
    .run(id, input.name, input.valueCents, now);
  const created = getDb().prepare("SELECT * FROM expenses WHERE id = ?").get(id) as Row | undefined;
  if (!created) throw new Error("Expense creation failed");
  return mapExpense(created);
}

export function deleteExpense(id: string): boolean {
  return getDb().prepare("DELETE FROM expenses WHERE id = ?").run(id).changes > 0;
}

export function getTotalExpenses(): number {
  const row = getDb().prepare("SELECT COALESCE(SUM(value_cents), 0) AS total FROM expenses").get() as Row | undefined;
  return row ? int(row.total) : 0;
}

/* ── Password Reset Tokens ────────────────────────────────────────────────── */

export function createPasswordResetToken(userId: string, tokenHash: string, expiresAt: string): PasswordResetToken {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  getDb()
    .prepare(`
      INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at, used, created_at)
      VALUES (?, ?, ?, ?, 0, ?)
    `)
    .run(id, userId, tokenHash, expiresAt, now);
  const created = getDb().prepare("SELECT * FROM password_reset_tokens WHERE id = ?").get(id) as Row | undefined;
  if (!created) throw new Error("Password reset token creation failed");
  return mapPasswordResetToken(created);
}

export function getValidPasswordResetToken(tokenHash: string): PasswordResetToken | null {
  const now = new Date().toISOString();
  const row = getDb()
    .prepare("SELECT * FROM password_reset_tokens WHERE token_hash = ? AND expires_at > ? AND used = 0")
    .get(tokenHash, now) as Row | undefined;
  return row ? mapPasswordResetToken(row) : null;
}

export function markPasswordResetTokenUsed(id: string): void {
  getDb().prepare("UPDATE password_reset_tokens SET used = 1 WHERE id = ?").run(id);
}

/* ── Settings ───────────────────────────────────────────────────────────── */

export function getSettings(): StoreSettings {
  const rows = getDb().prepare("SELECT key, value FROM settings").all() as Row[];
  const map = new Map(rows.map((row) => [str(row.key), str(row.value)]));
  const number = (key: string, fallback: number) => {
    const parsed = Number(map.get(key));
    return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : fallback;
  };
  return {
    instapayIpa: map.get("instapay_ipa") || "armondayman@instapay",
    instapayPhone: map.get("instapay_phone") || "01273648772",
    supportEmail: map.get("support_email") || "hikingcameleg@gmail.com",
    instagramUrl: map.get("instagram_url") || "https://instagram.com/hikingcameleg",
    shippingFeeCents: number("shipping_fee_cents", 0),
    lowStockThreshold: number("low_stock_threshold", 5),
    pickupEnabled: (map.get("pickup_enabled") ?? "1") === "1",
    pickupLocationEn:
      map.get("pickup_location_en") || "Hiking Camel pickup point — Maadi, Cairo",
    pickupLocationAr:
      map.get("pickup_location_ar") || "نقطة استلام Hiking Camel — المعادي، القاهرة",
    pickupHoursEn: map.get("pickup_hours_en") || "Daily, 11:00 AM – 8:00 PM",
    pickupHoursAr: map.get("pickup_hours_ar") || "يوميًا، ١١ ص – ٨ م",
    whatsappNumber: map.get("whatsapp_number") || "201273648772",
    announcementEnabled: (map.get("announcement_enabled") ?? "0") === "1",
    announcementTextEn: map.get("announcement_text_en") || "",
    announcementTextAr: map.get("announcement_text_ar") || "",
    announcementLink: map.get("announcement_link") || "",
    announcementStyle: (map.get("announcement_style") as "bar" | "banner" | "minimal") || "bar",
    announcementBgColor: map.get("announcement_bg_color") || "#4A6B3A",
    announcementTextColor: map.get("announcement_text_color") || "#F5F0E1",
    promoCodeEnabled: (map.get("promo_code_enabled") ?? "0") === "1",
  };
}

export function saveSetting(key: string, value: string): void {
  getDb()
    .prepare(
      `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    )
    .run(key, value, new Date().toISOString());
}

/* ── Shipping zones ─────────────────────────────────────────────────────── */

export function listShippingZones(options: { activeOnly?: boolean } = {}): ShippingZone[] {
  const sql = options.activeOnly
    ? "SELECT * FROM shipping_zones WHERE active = 1 ORDER BY sort_order ASC, name_en ASC"
    : "SELECT * FROM shipping_zones ORDER BY sort_order ASC, name_en ASC";
  return (getDb().prepare(sql).all() as Row[]).map(mapShippingZone);
}

export function getShippingZone(id: string): ShippingZone | null {
  const row = getDb()
    .prepare("SELECT * FROM shipping_zones WHERE id = ?")
    .get(id) as Row | undefined;
  return row ? mapShippingZone(row) : null;
}

export function createShippingZone(input: {
  nameEn: string;
  nameAr: string;
  feeCents: number;
  active: boolean;
  sortOrder: number;
}): ShippingZone {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  getDb()
    .prepare(`
      INSERT INTO shipping_zones (
        id, name_en, name_ar, fee_cents, active, sort_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      id,
      input.nameEn,
      input.nameAr,
      input.feeCents,
      input.active ? 1 : 0,
      input.sortOrder,
      now,
      now,
    );
  const created = getShippingZone(id);
  if (!created) throw new Error("Shipping zone creation failed");
  return created;
}

export function updateShippingZone(
  id: string,
  input: Partial<{
    nameEn: string;
    nameAr: string;
    feeCents: number;
    active: boolean;
    sortOrder: number;
  }>,
): ShippingZone | null {
  const existing = getShippingZone(id);
  if (!existing) return null;
  getDb()
    .prepare(`
      UPDATE shipping_zones SET
        name_en = ?, name_ar = ?, fee_cents = ?, active = ?, sort_order = ?, updated_at = ?
      WHERE id = ?
    `)
    .run(
      input.nameEn ?? existing.nameEn,
      input.nameAr ?? existing.nameAr,
      input.feeCents ?? existing.feeCents,
      (input.active ?? existing.active) ? 1 : 0,
      input.sortOrder ?? existing.sortOrder,
      new Date().toISOString(),
      id,
    );
  return getShippingZone(id);
}

export function deleteShippingZone(id: string): boolean {
  return getDb().prepare("DELETE FROM shipping_zones WHERE id = ?").run(id).changes > 0;
}

/* ── Pre-orders / custom gear requests ──────────────────────────────────── */

const PRE_ORDER_SELECT = `
  SELECT p.*, u.email AS user_email
  FROM pre_orders p
  JOIN users u ON u.id = p.user_id
`;

export function createPreOrder(input: {
  userId: string;
  productId: string | null;
  kind: "product" | "custom";
  customerName: string;
  phone: string;
  email: string;
  titleEn: string | null;
  titleAr: string | null;
  details: string;
  budgetCents: number | null;
  language: Language;
}): PreOrder {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  getDb()
    .prepare(`
      INSERT INTO pre_orders (
        id, user_id, product_id, kind, customer_name, phone, email,
        title_en, title_ar, details, budget_cents, status, admin_note, language,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted', NULL, ?, ?, ?)
    `)
    .run(
      id,
      input.userId,
      input.productId,
      input.kind,
      input.customerName,
      input.phone,
      input.email,
      input.titleEn,
      input.titleAr,
      input.details,
      input.budgetCents,
      input.language,
      now,
      now,
    );
  const created = getPreOrderById(id);
  if (!created) throw new Error("Pre-order creation failed");
  return created;
}

export function getPreOrderById(id: string): PreOrder | null {
  const row = getDb()
    .prepare(`${PRE_ORDER_SELECT} WHERE p.id = ?`)
    .get(id) as Row | undefined;
  return row ? mapPreOrder(row) : null;
}

export function listPreOrders(filters: {
  status?: PreOrderStatus | "all";
  search?: string;
} = {}): PreOrder[] {
  const clauses: string[] = [];
  const params: string[] = [];
  if (filters.status && filters.status !== "all") {
    clauses.push("p.status = ?");
    params.push(filters.status);
  }
  if (filters.search?.trim()) {
    const term = `%${filters.search.trim().slice(0, 80)}%`;
    clauses.push(
      "(p.customer_name LIKE ? OR p.email LIKE ? OR p.phone LIKE ? OR p.details LIKE ? OR p.title_en LIKE ? OR p.title_ar LIKE ?)",
    );
    params.push(term, term, term, term, term, term);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  return (
    getDb()
      .prepare(`${PRE_ORDER_SELECT} ${where} ORDER BY p.created_at DESC LIMIT 500`)
      .all(...params) as Row[]
  ).map(mapPreOrder);
}

export function updatePreOrderStatus(
  id: string,
  status: PreOrderStatus,
  adminNote: string | null,
): PreOrder | null {
  const existing = getPreOrderById(id);
  if (!existing) return null;
  getDb()
    .prepare("UPDATE pre_orders SET status = ?, admin_note = ?, updated_at = ? WHERE id = ?")
    .run(status, adminNote, new Date().toISOString(), id);
  return getPreOrderById(id);
}

export function countPendingPreOrders(): number {
  return int(
    (getDb()
      .prepare(
        "SELECT COUNT(*) AS c FROM pre_orders WHERE status IN ('submitted','reviewing','quoted')",
      )
      .get() as Row).c,
  );
}

export function listPreOrdersByUser(userId: string): PreOrder[] {
  return (
    getDb()
      .prepare(`${PRE_ORDER_SELECT} WHERE p.user_id = ? ORDER BY p.created_at DESC`)
      .all(userId) as Row[]
  ).map(mapPreOrder);
}

/* ── Orders ─────────────────────────────────────────────────────────────── */

export function getOrderById(id: string): Order | null {
  const row = getDb().prepare("SELECT * FROM orders WHERE id = ?").get(id) as Row | undefined;
  if (!row) return null;
  const items = (
    getDb()
      .prepare("SELECT * FROM order_items WHERE order_id = ? ORDER BY rowid ASC")
      .all(id) as Row[]
  ).map(mapOrderItem);
  const user = getDb()
    .prepare("SELECT email FROM users WHERE id = ?")
    .get(str(row.user_id)) as Row | undefined;
  const order = mapOrder({ ...row, user_email: user ? user.email : null }, items);
  return order;
}

export function getOrderByNumber(orderNumber: string): Order | null {
  const row = getDb()
    .prepare("SELECT id FROM orders WHERE order_number = ?")
    .get(orderNumber) as Row | undefined;
  return row ? getOrderById(str(row.id)) : null;
}

export function listOrdersByUser(userId: string): OrderListItem[] {
  return (
    getDb()
      .prepare(`${ORDER_LIST_SELECT} WHERE o.user_id = ? ORDER BY o.created_at DESC`)
      .all(userId) as Row[]
  ).map(mapOrderListItem);
}

export function listOrders(filters: {
  status?: OrderStatus | "all";
  paymentStatus?: PaymentStatus | "all";
  search?: string;
}): OrderListItem[] {
  const clauses: string[] = [];
  const params: (string | number)[] = [];
  if (filters.status && filters.status !== "all") {
    clauses.push("o.status = ?");
    params.push(filters.status);
  }
  if (filters.paymentStatus && filters.paymentStatus !== "all") {
    clauses.push("o.payment_status = ?");
    params.push(filters.paymentStatus);
  }
  if (filters.search?.trim()) {
    const term = `%${filters.search.trim().slice(0, 80)}%`;
    clauses.push(
      "(o.order_number LIKE ? OR o.customer_name LIKE ? OR o.phone LIKE ? OR u.email LIKE ?)",
    );
    params.push(term, term, term, term);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  return (
    getDb()
      .prepare(`${ORDER_LIST_SELECT} ${where} ORDER BY o.created_at DESC LIMIT 500`)
      .all(...params) as Row[]
  ).map(mapOrderListItem);
}

export function listAllOrdersWithItems(): Order[] {
  const rows = getDb()
    .prepare(`${ORDER_LIST_SELECT} ORDER BY o.created_at DESC`)
    .all() as Row[];
  const itemRows = getDb().prepare("SELECT * FROM order_items ORDER BY rowid ASC").all() as Row[];
  const itemsByOrder = new Map<string, OrderItem[]>();
  for (const itemRow of itemRows) {
    const item = mapOrderItem(itemRow);
    const list = itemsByOrder.get(item.orderId) ?? [];
    list.push(item);
    itemsByOrder.set(item.orderId, list);
  }
  return rows.map((row) => mapOrder(row, itemsByOrder.get(str(row.id)) ?? []));
}

export type DashboardStats = {
  ordersTotal: number;
  ordersToday: number;
  awaitingPayment: number;
  activeOrders: number;
  revenueCents: number;
  lowStock: number;
  usersTotal: number;
  productsTotal: number;
  preOrdersPending: number;
};

export function getDashboardStats(lowStockThreshold: number): DashboardStats {
  const db = getDb();
  const one = (sql: string) => int((db.prepare(sql).get() as Row).c);
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  return {
    ordersTotal: one("SELECT COUNT(*) AS c FROM orders"),
    ordersToday: one(
      `SELECT COUNT(*) AS c FROM orders WHERE created_at >= '${startOfDay.toISOString()}'`,
    ),
    awaitingPayment: one(
      "SELECT COUNT(*) AS c FROM orders WHERE payment_status = 'pending_verification'",
    ),
    activeOrders: one(
      "SELECT COUNT(*) AS c FROM orders WHERE status IN ('pending_confirmation','pending_payment_verification','confirmed','shipped')",
    ),
    revenueCents: int(
      (db
        .prepare(
          "SELECT COALESCE(SUM(total_cents), 0) AS c FROM orders WHERE payment_status = 'verified' AND status != 'cancelled'",
        )
        .get() as Row).c,
    ),
    lowStock: (db
      .prepare("SELECT id FROM products WHERE active = 1 AND stock <= ?")
      .all(lowStockThreshold) as Row[]).length,
    usersTotal: one("SELECT COUNT(*) AS c FROM users"),
    productsTotal: one("SELECT COUNT(*) AS c FROM products"),
    preOrdersPending: one(
      "SELECT COUNT(*) AS c FROM pre_orders WHERE status IN ('submitted','reviewing','quoted')",
    ),
  };
}

export function getActivity(limit = 8): {
  id: string;
  action: string;
  detail: string;
  actorEmail: string | null;
  createdAt: string;
}[] {
  return (getDb()
    .prepare("SELECT * FROM activity_log ORDER BY created_at DESC LIMIT ?")
    .all(Math.min(Math.max(limit, 1), 50)) as Row[]).map((row) => ({
    id: str(row.id),
    action: str(row.action),
    detail: str(row.detail),
    actorEmail: nullableStr(row.actor_email),
    createdAt: str(row.created_at),
  }));
}

export function getActivityLogs(limit = 100): {
  id: string;
  actorId: string | null;
  actorEmail: string | null;
  actorRole: string | null;
  action: string;
  detail: string;
  ipAddress: string | null;
  createdAt: string;
}[] {
  return (getDb()
    .prepare("SELECT * FROM activity_log ORDER BY created_at DESC LIMIT ?")
    .all(Math.min(Math.max(limit, 1), 500)) as Row[]).map(mapActivityLogEntry);
}

export function logActivityWithContext(
  action: string,
  detail: string,
  actor: { id: string; email: string; role: string } | null,
  ipAddress: string | null,
): void {
  try {
    getDb()
      .prepare(
        "INSERT INTO activity_log (id, actor_id, actor_email, actor_role, action, detail, ip_address, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      )
      .run(
        crypto.randomUUID(),
        actor?.id ?? null,
        actor?.email ?? null,
        actor?.role ?? null,
        action,
        detail.slice(0, 1000),
        ipAddress,
        now(),
      );
  } catch (error) {
    console.error("[hiking-camel] Failed to write activity log", error);
  }
}

/* ── Contact ────────────────────────────────────────────────────────────── */

export type ContactMessageRow = {
  id: string;
  userId: string | null;
  name: string;
  email: string;
  message: string;
  language: Language;
  emailSent: boolean;
  createdAt: string;
};

export function createContactMessage(input: {
  userId: string | null;
  name: string;
  email: string;
  message: string;
  language: Language;
}): ContactMessageRow {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  getDb()
    .prepare(`
      INSERT INTO contact_messages (id, user_id, name, email, message, language, email_sent, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 0, ?)
    `)
    .run(id, input.userId, input.name, input.email, input.message, input.language, now);
  return {
    id,
    userId: input.userId,
    name: input.name,
    email: input.email,
    message: input.message,
    language: input.language,
    emailSent: false,
    createdAt: now,
  };
}

export function markContactEmailSent(id: string): void {
  getDb().prepare("UPDATE contact_messages SET email_sent = 1 WHERE id = ?").run(id);
}

export function toPublicUser(user: DbUser): User {
  const { passwordHash: _passwordHash, sessionVersion: _sessionVersion, ...publicUser } = user;
  void _passwordHash;
  void _sessionVersion;
  return publicUser;
}

// Re-export the ContactMessageRow symbol for consumers importing from types.
export type { ContactMessageRow as ContactMessage };
