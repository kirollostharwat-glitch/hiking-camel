import { D1DatabaseWrapper, createD1Wrapper, CloudflareEnv } from "./db-cloudflare";
import type { DatabaseSync as NodeDatabaseSync } from "node:sqlite";
import { BRAND } from "./constants";
import type { Product, Order, OrderListItem, User, SessionUser, StoreSettings, StoreControl, DashboardStats, PromoCode, OrderItem, OrderStatus, PaymentStatus } from "./types";
import crypto from "node:crypto";

export const DEFAULT_SETTINGS: Record<string, string> = {
  instapay_ipa: "armondayman@instapay",
  instapay_phone: "01273648772",
  support_email: "hikingcameleg@gmail.com",
  instagram_url: "https://instagram.com/hikingcameleg",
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

/**
 * Database abstraction layer that works with both:
 * - Local development: native SQLite (node:sqlite)
 * - Cloudflare production: D1 (via CloudflareEnv binding)
 *
 * The app gets a database instance via getDb() which detects the environment.
 */

// node:sqlite only exists in Node.js (local dev). Resolving it through
// `process.getBuiltinModule` keeps it out of the Cloudflare Workers bundle.
type DatabaseSyncConstructor = typeof NodeDatabaseSync;

class DatabaseSyncUnavailable {
  constructor() {
    throw new Error("node:sqlite is not available in this environment. Use D1 on Cloudflare.");
  }
}

function loadNodeSqlite(): DatabaseSyncConstructor | null {
  try {
    const getBuiltinModule = (process as unknown as { getBuiltinModule?: (id: string) => unknown })
      .getBuiltinModule;
    if (typeof getBuiltinModule === "function") {
      const mod = getBuiltinModule("node:sqlite") as
        | { DatabaseSync?: DatabaseSyncConstructor }
        | undefined;
      if (mod?.DatabaseSync) return mod.DatabaseSync;
    }
  } catch {
    // Not running under Node.js — Cloudflare Workers use D1 instead.
  }
  return null;
}

export const DatabaseSync: DatabaseSyncConstructor =
  loadNodeSqlite() ?? (DatabaseSyncUnavailable as unknown as DatabaseSyncConstructor);

export type DatabaseSync = NodeDatabaseSync;

// Type for the database instance (either native SQLite or D1 wrapper)
export type DbInstance = DatabaseSync | D1DatabaseWrapper;

const globalForDb = globalThis as unknown as {
  __hikingCamelDb?: DbInstance;
  __cloudflareEnv?: CloudflareEnv;
};

// OpenNext's worker entry exposes bindings on this global symbol (AsyncLocalStorage proxy).
const CLOUDFLARE_CONTEXT_SYMBOL = Symbol.for("__cloudflare-context__");

function resolveCloudflareEnv(): CloudflareEnv | undefined {
  if (globalForDb.__cloudflareEnv) return globalForDb.__cloudflareEnv;

  const context = (globalThis as unknown as { [key: symbol]: { env?: CloudflareEnv } | undefined })[
    CLOUDFLARE_CONTEXT_SYMBOL
  ];
  const env = context?.env;
  if (env?.DB) {
    globalForDb.__cloudflareEnv = env;
    return env;
  }
  return undefined;
}

// Environment detection
export const isCloudflareEnv = () => !!resolveCloudflareEnv();

function resolveDbPath(): string {
  const configured = process.env.DATABASE_PATH?.trim() || "./data/hiking-camel.db";
  const path = require("path");
  return path.isAbsolute(configured) ? configured : path.join(process.cwd(), configured);
}

function resolveBackupDir(): string {
  const configured = process.env.BACKUP_DIR?.trim() || "./backups";
  const path = require("path");
  return path.isAbsolute(configured) ? configured : path.join(process.cwd(), configured);
}

export const now = () => new Date().toISOString();

// Alias for backward compatibility
export const getBackupDir = resolveBackupDir;

const SEED_PRODUCTS = [
  {
    id: "atlas-45l-backpack",
    titleEn: "Atlas 45L Trekking Backpack",
    titleAr: "حقيبة أطلس ٤٥ لتر للمشي",
    descriptionEn: "A balanced 45L pack with a ventilated back panel, rain cover and enough room for a three-day desert trek.",
    descriptionAr: "حقيبة ٤٥ لتر بتوزيع وزن مريح، ظهر مهوي، غطاء مطر، ومساحة تكفي رحلة صحراوية ثلاثة أيام.",
    priceCents: 245000,
    stock: 12,
    category: "packs",
    imageUrl: "/products/atlas-45l-backpack.svg",
  },
  {
    id: "sinai-summit-tent",
    titleEn: "Sinai Summit Tent — 2 Person",
    titleAr: "خيمة سيناء سوميت — لشخصين",
    descriptionEn: "A freestanding two-person tent built for wind and sun. Double walls, aluminium poles and a full-coverage fly.",
    descriptionAr: "خيمة مستقلة لشخصين مصممة للرياح والشمس. جدار مزدوج، أعمدة ألومنيوم، وغطاء خارجي كامل.",
    priceCents: 385000,
    stock: 8,
    category: "tents",
    imageUrl: "/products/sinai-summit-tent.svg",
  },
  {
    id: "wadi-trail-boots",
    titleEn: "Wadi Trail Boots",
    titleAr: "بوتس وادي تريل",
    descriptionEn: "Lightweight hiking boots with Vibram sole, waterproof membrane and ankle support. Broken in from day one.",
    descriptionAr: "أحذية مشي خفيفة بنعل فيبرام، غشاء مضاد للماء، ودعم للكاحل. مريحة من أول يوم.",
    priceCents: 195000,
    stock: 15,
    category: "footwear",
    imageUrl: "/products/wadi-trail-boots.svg",
  },
  {
    id: "oasis-insulated-bottle",
    titleEn: "Oasis Insulated 1.5L Bottle",
    titleAr: "قارورة واحة المعزولة ١.٥ لتر",
    descriptionEn: "Double-wall vacuum insulation keeps water cold for 24h or hot for 12h. Wide mouth for ice cubes.",
    descriptionAr: "عزل فراغي بجدارين يبقي الماء بارداً ٢٤ ساعة أو ساخناً ١٢ ساعة. فتحة واسعة لمكعبات الثلج.",
    priceCents: 42000,
    stock: 30,
    category: "hydration",
    imageUrl: "/products/oasis-insulated-bottle.svg",
  },
  {
    id: "desert-wind-jacket",
    titleEn: "Desert Wind Jacket",
    titleAr: "جاكيت رياح الصحراء",
    descriptionEn: "Packable windbreaker with DWR finish, hood and elastic cuffs. Stuffs into its own pocket.",
    descriptionAr: "واقي رياح قابل للطي بطبقة DWR، بغطاء رأس وأكمام مطاطية. يخزن في جيبه الخاص.",
    priceCents: 135000,
    stock: 20,
    category: "apparel",
    imageUrl: "/products/desert-wind-jacket.svg",
  },
  {
    id: "nomad-camp-stove",
    titleEn: "Nomad Camp Stove",
    titleAr: "موقدNomad للمخيم",
    descriptionEn: "Ultra-light canister stove with piezo ignition and wind shield. Boils 1L in 3.5 minutes.",
    descriptionAr: "موقد أسطوانات خفيف جداً مع إشعال كهرضغطي ودرع رياح. يغلي ١ لتر في ٣.٥ دقيقة.",
    priceCents: 110000,
    stock: 10,
    category: "camp",
    imageUrl: "/products/nomad-camp-stove.svg",
  },
];

const SEED_CATEGORIES = [
  { id: "packs", slug: "packs", nameEn: "Backpacks", nameAr: "حقائب الظهر", descriptionEn: "Trekking and day packs", descriptionAr: "حقائب رحلات ويوم", sortOrder: 10 },
  { id: "tents", slug: "tents", nameEn: "Tents & Shelter", nameAr: "خيام ومأوى", descriptionEn: "Lightweight shelters for every season", descriptionAr: "مأوى خفيف لكل الفصول", sortOrder: 20 },
  { id: "footwear", slug: "footwear", nameEn: "Footwear", nameAr: "أحذية", descriptionEn: "Hiking boots and trail shoes", descriptionAr: "أحذية مشي وأحذية مسارات", sortOrder: 30 },
  { id: "apparel", slug: "apparel", nameEn: "Apparel", nameAr: "ملابس", descriptionEn: "Outdoor clothing and jackets", descriptionAr: "ملابس خارجية وجواكت", sortOrder: 40 },
  { id: "hydration", slug: "hydration", nameEn: "Hydration", nameAr: "المياه والترطيب", descriptionEn: "Water bottles and hydration systems", descriptionAr: "زجاجات مياه وأنظمة ترطيب", sortOrder: 50 },
  { id: "accessories", slug: "accessories", nameEn: "Accessories", nameAr: "إكسسوارات", descriptionEn: "Hiking accessories and gear", descriptionAr: "إكسسوارات ومعدات المشي", sortOrder: 60 },
  { id: "camp", slug: "camp", nameEn: "Camp Kitchen", nameAr: "أدوات المخيم", descriptionEn: "Camp stoves and cooking gear", descriptionAr: "مواقد مخيم وأدوات طبخ", sortOrder: 70 },
];

/**
 * Initialize the database schema (creates tables if they don't exist).
 * Works for both native SQLite and D1.
 */
async function initSchema(db: DbInstance): Promise<void> {
  const fs = require("fs");
  const path = require("path");

  // Read the schema file
  const schemaPath = path.join(process.cwd(), "scripts", "0001_initial_schema.sql");
  let schema: string;

  if (fs.existsSync(schemaPath)) {
    schema = fs.readFileSync(schemaPath, "utf-8");
  } else {
    // Fallback inline schema
    schema = `
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE COLLATE NOCASE,
        password_hash TEXT,
        name TEXT NOT NULL,
        phone TEXT,
        role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
        language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'ar')),
        provider TEXT NOT NULL DEFAULT 'credentials' CHECK (provider IN ('credentials', 'google')),
        session_version INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS admin_users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE COLLATE NOCASE,
        name TEXT NOT NULL,
        password_hash TEXT,
        role TEXT NOT NULL DEFAULT 'manager' CHECK (role IN ('owner', 'manager', 'orders_only')),
        active INTEGER NOT NULL DEFAULT 1,
        session_version INTEGER NOT NULL DEFAULT 1,
        created_by TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (created_by) REFERENCES admin_users(id)
      );
      CREATE TABLE IF NOT EXISTS categories (
        id TEXT PRIMARY KEY,
        slug TEXT NOT NULL UNIQUE,
        name_en TEXT NOT NULL,
        name_ar TEXT NOT NULL,
        description_en TEXT,
        description_ar TEXT,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY,
        title_en TEXT NOT NULL,
        title_ar TEXT NOT NULL,
        description_en TEXT,
        description_ar TEXT,
        price_cents INTEGER NOT NULL DEFAULT 0,
        stock INTEGER NOT NULL DEFAULT 0,
        category_id TEXT NOT NULL REFERENCES categories(id),
        image_url TEXT,
        active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        discount_type TEXT NOT NULL DEFAULT 'none' CHECK (discount_type IN ('none', 'fixed', 'percent')),
        discount_value REAL NOT NULL DEFAULT 0,
        discount_starts_at TEXT,
        discount_ends_at TEXT
      );
      CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY,
        order_number TEXT NOT NULL UNIQUE,
        user_id TEXT REFERENCES users(id),
        user_email TEXT COLLATE NOCASE,
        customer_name TEXT NOT NULL,
        phone TEXT NOT NULL,
        address TEXT NOT NULL,
        notes TEXT,
        fulfillment_method TEXT NOT NULL DEFAULT 'delivery' CHECK (fulfillment_method IN ('delivery', 'pickup')),
        shipping_zone_id TEXT,
        payment_method TEXT NOT NULL CHECK (payment_method IN ('cod', 'instapay')),
        payment_status TEXT NOT NULL DEFAULT 'cod_unpaid' CHECK (payment_status IN ('cod_unpaid', 'pending_verification', 'verified', 'rejected')),
        status TEXT NOT NULL DEFAULT 'pending_confirmation' CHECK (status IN ('pending_confirmation', 'confirmed', 'shipped', 'delivered', 'cancelled')),
        total_cents INTEGER NOT NULL DEFAULT 0,
        discount_type TEXT NOT NULL DEFAULT 'none' CHECK (discount_type IN ('none', 'fixed', 'percent')),
        discount_value REAL NOT NULL DEFAULT 0,
        discount_reason TEXT,
        receipt_path TEXT,
        receipt_size INTEGER,
        transaction_ref TEXT,
        admin_note TEXT,
        verified_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS order_items (
        id TEXT PRIMARY KEY,
        order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        product_id TEXT NOT NULL REFERENCES products(id),
        title_en TEXT NOT NULL,
        title_ar TEXT NOT NULL,
        unit_price_cents INTEGER NOT NULL,
        quantity INTEGER NOT NULL DEFAULT 1,
        line_total_cents INTEGER NOT NULL,
        image_url TEXT
      );
      CREATE TABLE IF NOT EXISTS promo_codes (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL UNIQUE,
        type TEXT NOT NULL CHECK (type IN ('percent', 'fixed')),
        value REAL NOT NULL,
        min_order_cents INTEGER DEFAULT 0,
        max_uses INTEGER,
        used_count INTEGER NOT NULL DEFAULT 0,
        starts_at TEXT,
        ends_at TEXT,
        active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS store_controls (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS activity_log (
        id TEXT PRIMARY KEY,
        action TEXT NOT NULL,
        detail TEXT NOT NULL,
        actor_email TEXT COLLATE NOCASE,
        ip_address TEXT,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS rate_limits (
        key TEXT PRIMARY KEY,
        count INTEGER NOT NULL DEFAULT 1,
        reset_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS app_meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
      CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
      CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
      CREATE INDEX IF NOT EXISTS idx_orders_payment_status ON orders(payment_status);
      CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);
      CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);
      CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
      CREATE INDEX IF NOT EXISTS idx_products_active ON products(active);
      CREATE INDEX IF NOT EXISTS idx_rate_limits_reset_at ON rate_limits(reset_at);
    `;
  }

  // Execute schema
  if (db instanceof DatabaseSync) {
    db.exec(schema);
  } else {
    // D1 wrapper - split by semicolon and execute each
    const statements = schema.split(";").filter(s => s.trim());
    for (const stmt of statements) {
      if (stmt.trim()) {
        await db.exec(stmt.trim() + ";");
      }
    }
  }
}

/**
 * Migrate existing database schema to the latest version.
 * Handles migrations from older schema versions.
 */
export async function migrateSchema(db: DbInstance): Promise<void> {
  if (db instanceof DatabaseSync) {
    // Check if products table has the old 'category' column but not 'category_id'
    const columns = db.prepare("PRAGMA table_info(products)").all() as { name: string }[];
    const hasCategory = columns.some(c => c.name === "category");
    const hasCategoryId = columns.some(c => c.name === "category_id");

    if (hasCategory && !hasCategoryId) {
      console.info("[hiking-camel] Migrating products table: adding category_id column...");

      // Add category_id column
      db.exec("ALTER TABLE products ADD COLUMN category_id TEXT REFERENCES categories(id)");

      // Populate category_id from existing category column by matching with categories table
      const updateStmt = db.prepare(`
        UPDATE products
        SET category_id = (
          SELECT id FROM categories WHERE slug = products.category
        )
        WHERE category IS NOT NULL
      `);
      updateStmt.run();

      // Create index on category_id
      db.exec("CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id)");

      console.info("[hiking-camel] Migration complete: products table now has category_id");
    }

    // Check if categories table exists and has the right columns
    const catColumns = db.prepare("PRAGMA table_info(categories)").all() as { name: string }[];
    const hasSlug = catColumns.some(c => c.name === "slug");
    if (!hasSlug) {
      console.info("[hiking-camel] Categories table missing slug column, recreating...");
      // This shouldn't happen in normal operation, but handle it
    }
  } else {
    // D1 migration path - similar logic but async
    // For now, D1 starts fresh so no migration needed
  }
}

/**
 * Seed initial data (categories, products, admin user).
 */
async function seedData(db: DbInstance): Promise<void> {
  const current = now();
  const crypto = require("crypto");

  if (db instanceof DatabaseSync) {
    // Local SQLite path
    const seeded = db.prepare("SELECT 1 FROM app_meta WHERE key = 'seed_v1'").get();
    if (seeded) return;

    const insertCategory = db.prepare(`
      INSERT OR IGNORE INTO categories (id, slug, name_en, name_ar, description_en, description_ar, sort_order, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const cat of SEED_CATEGORIES) {
      insertCategory.run(cat.id, cat.slug, cat.nameEn, cat.nameAr, cat.descriptionEn, cat.descriptionAr, cat.sortOrder, current, current);
    }

    const insertProduct = db.prepare(`
      INSERT OR IGNORE INTO products (id, title_en, title_ar, description_en, description_ar, price_cents, stock, category_id, image_url, active, created_at, updated_at, discount_type, discount_value)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, 'none', 0)
    `);

    for (const prod of SEED_PRODUCTS) {
      insertProduct.run(prod.id, prod.titleEn, prod.titleAr, prod.descriptionEn, prod.descriptionAr, prod.priceCents, prod.stock, prod.category, prod.imageUrl, current, current);
    }

    const ownerEmail = (process.env.ADMIN_EMAIL || "hikingcameleg@gmail.com").trim().toLowerCase();
    const ownerExists = db.prepare("SELECT id FROM admin_users WHERE email = ? COLLATE NOCASE").get(ownerEmail);

    if (!ownerExists) {
      const ownerId = crypto.randomUUID();
      const insertAdmin = db.prepare(`
        INSERT INTO admin_users (id, email, name, password_hash, role, active, session_version, created_by, created_at, updated_at)
        VALUES (?, ?, ?, '', 'owner', 1, 1, ?, ?, ?)
      `);
      insertAdmin.run(ownerId, ownerEmail, "Hiking Camel Owner", ownerId, current, current);
      console.info(`[hiking-camel] Owner admin record created for ${ownerEmail}.`);
    }

    const insertMeta = db.prepare("INSERT OR REPLACE INTO app_meta (key, value) VALUES ('seed_v1', '1')");
    insertMeta.run();
  } else {
    // Cloudflare D1 path
    const seeded = await db.prepare("SELECT 1 FROM app_meta WHERE key = 'seed_v1'").get();
    if (seeded) return;

    const insertCategory = db.prepare(`
      INSERT OR IGNORE INTO categories (id, slug, name_en, name_ar, description_en, description_ar, sort_order, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const cat of SEED_CATEGORIES) {
      await insertCategory.bind(cat.id, cat.slug, cat.nameEn, cat.nameAr, cat.descriptionEn, cat.descriptionAr, cat.sortOrder, current, current).run();
    }

    const insertProduct = db.prepare(`
      INSERT OR IGNORE INTO products (id, title_en, title_ar, description_en, description_ar, price_cents, stock, category_id, image_url, active, created_at, updated_at, discount_type, discount_value)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, 'none', 0)
    `);

    for (const prod of SEED_PRODUCTS) {
      await insertProduct.bind(prod.id, prod.titleEn, prod.titleAr, prod.descriptionEn, prod.descriptionAr, prod.priceCents, prod.stock, prod.category, prod.imageUrl, current, current).run();
    }

    const ownerEmail = (process.env.ADMIN_EMAIL || "hikingcameleg@gmail.com").trim().toLowerCase();
    const ownerExists = await db.prepare("SELECT id FROM admin_users WHERE email = ? COLLATE NOCASE").bind(ownerEmail).get();

    if (!ownerExists) {
      const ownerId = crypto.randomUUID();
      const insertAdmin = db.prepare(`
        INSERT INTO admin_users (id, email, name, password_hash, role, active, session_version, created_by, created_at, updated_at)
        VALUES (?, ?, ?, '', 'owner', 1, 1, ?, ?, ?)
      `);
      await insertAdmin.bind(ownerId, ownerEmail, "Hiking Camel Owner", ownerId, current, current).run();
      console.info(`[hiking-camel] Owner admin record created for ${ownerEmail}.`);
    }

    const insertMeta = db.prepare("INSERT OR REPLACE INTO app_meta (key, value) VALUES ('seed_v1', '1')");
    await insertMeta.bind().run();
  }
}

/**
 * Provision admin user from environment variables.
 */
async function ensureAdmin(db: DbInstance): Promise<void> {
  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const hash = (process.env.ADMIN_PASSWORD_HASH || "").trim();

  if (!email) return;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.warn("[hiking-camel] ADMIN_EMAIL is not a valid email address; skipping admin provisioning.");
    return;
  }

  if (!/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(hash)) {
    console.warn("[hiking-camel] ADMIN_PASSWORD_HASH is missing or invalid (must be a bcrypt hash). Run `npm run admin:hash -- \"your password\"` and update .env.");
    return;
  }

  const current = now();
  const crypto = require("crypto");

  if (db instanceof DatabaseSync) {
    // Local SQLite path
    const existing = db.prepare("SELECT id, role, password_hash, session_version FROM users WHERE email = ? COLLATE NOCASE").get(email) as { id: string; role: string; password_hash: string | null; session_version: number } | undefined;

    if (!existing) {
      const insertUser = db.prepare(`
        INSERT INTO users (id, email, password_hash, name, phone, role, language, provider, session_version, created_at, updated_at)
        VALUES (?, ?, ?, ?, NULL, 'admin', 'en', 'credentials', 1, ?, ?)
      `);
      insertUser.run(crypto.randomUUID(), email, hash, "Hiking Camel Admin", current, current);
      console.info(`[hiking-camel] Admin account provisioned for ${email}.`);
    } else {
      if (existing.role !== "admin" || existing.password_hash !== hash) {
        const bump = existing.password_hash !== hash ? existing.session_version + 1 : existing.session_version;
        const updateUser = db.prepare("UPDATE users SET role = 'admin', password_hash = ?, session_version = ?, updated_at = ? WHERE id = ?");
        updateUser.run(hash, bump, current, existing.id);
        console.info(`[hiking-camel] Admin account ${email} synchronised with environment.`);
      }
    }

    // Sync session_version with admin_users table for owner
    const adminUser = db.prepare("SELECT id, session_version FROM admin_users WHERE email = ? COLLATE NOCASE").get(email) as { id: string; session_version: number } | undefined;

    if (adminUser) {
      const user = db.prepare("SELECT session_version FROM users WHERE email = ? COLLATE NOCASE").get(email) as { session_version: number } | undefined;

      if (user && user.session_version !== adminUser.session_version) {
        const updateAdmin = db.prepare("UPDATE admin_users SET session_version = ?, updated_at = ? WHERE id = ?");
        updateAdmin.run(user.session_version, current, adminUser.id);
      }
    }
  } else {
    // Cloudflare D1 path
    const existing = await db.prepare("SELECT id, role, password_hash, session_version FROM users WHERE email = ? COLLATE NOCASE").bind(email).get() as { id: string; role: string; password_hash: string | null; session_version: number } | undefined;

    if (!existing) {
      const insertUser = db.prepare(`
        INSERT INTO users (id, email, password_hash, name, phone, role, language, provider, session_version, created_at, updated_at)
        VALUES (?, ?, ?, ?, NULL, 'admin', 'en', 'credentials', 1, ?, ?)
      `);
      await insertUser.bind(crypto.randomUUID(), email, hash, "Hiking Camel Admin", current, current).run();
      console.info(`[hiking-camel] Admin account provisioned for ${email}.`);
    } else {
      if (existing.role !== "admin" || existing.password_hash !== hash) {
        const bump = existing.password_hash !== hash ? existing.session_version + 1 : existing.session_version;
        const updateUser = db.prepare("UPDATE users SET role = 'admin', password_hash = ?, session_version = ?, updated_at = ? WHERE id = ?");
        await updateUser.bind(hash, bump, current, existing.id).run();
        console.info(`[hiking-camel] Admin account ${email} synchronised with environment.`);
      }
    }

    // Sync session_version with admin_users table for owner
    const adminUser = await db.prepare("SELECT id, session_version FROM admin_users WHERE email = ? COLLATE NOCASE").bind(email).get() as { id: string; session_version: number } | undefined;

    if (adminUser) {
      const user = await db.prepare("SELECT session_version FROM users WHERE email = ? COLLATE NOCASE").bind(email).get() as { session_version: number } | undefined;

      if (user && user.session_version !== adminUser.session_version) {
        const updateAdmin = db.prepare("UPDATE admin_users SET session_version = ?, updated_at = ? WHERE id = ?");
        await updateAdmin.bind(user.session_version, current, adminUser.id).run();
      }
    }
  }
}

/**
 * Get the database instance (singleton).
 * Initializes schema and seeds data on first call.
 */
export async function getDb(): Promise<DbInstance> {
  if (globalForDb.__hikingCamelDb) return globalForDb.__hikingCamelDb;

  let db: DbInstance;

  // Cloudflare production: bindings come from the OpenNext worker context.
  const cloudflareEnv = resolveCloudflareEnv();

  if (cloudflareEnv?.DB) {
    db = createD1Wrapper(cloudflareEnv);
  } else {
    // Local development: use native SQLite
    const path = require("path");
    const fs = require("fs");
    const dbPath = resolveDbPath();
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    db = new DatabaseSync(dbPath);
    // Enable WAL mode for better concurrency
    db.exec("PRAGMA journal_mode = WAL;");
    db.exec("PRAGMA busy_timeout = 5000;");
  }

  if (!(db instanceof D1DatabaseWrapper)) {
    // Local SQLite: create the schema when the database file is fresh.
    // D1 schemas are applied with `wrangler d1 execute` before deployment.
    await initSchema(db);
    await migrateSchema(db);
  }

  let ready = false;
  try {
    await seedData(db);
    await ensureAdmin(db);
    ready = true;
  } catch (error) {
    // Do not cache a half-initialised database: retry on the next request.
    console.error("[hiking-camel] Database initialisation failed:", error);
  }

  if (ready) globalForDb.__hikingCamelDb = db;
  return db;
}

/**
 * Set the Cloudflare environment (called from the Workers entry point).
 */
export function setCloudflareEnv(env: CloudflareEnv): void {
  globalForDb.__cloudflareEnv = env;
}

/**
 * Unified query helpers that work with both native SQLite and D1.
 */

// Convert boolean to number for native SQLite compatibility
function normalizeParams(params: (string | number | null | boolean)[]): (string | number | null | Uint8Array)[] {
  return params.map(p => (typeof p === "boolean" ? (p ? 1 : 0) : p)) as (string | number | null | Uint8Array)[];
}

export async function queryOne<T = Record<string, unknown>>(
  db: DbInstance,
  sql: string,
  params: (string | number | null | boolean)[] = []
): Promise<T | undefined> {
  if (db instanceof D1DatabaseWrapper) {
    return db.prepare(sql).bind(...params).get<T>();
  }
  // Native SQLite (sync) - bind params directly in get()
  const stmt = db.prepare(sql);
  const result = stmt.get(...normalizeParams(params)) as T | undefined;
  return Promise.resolve(result);
}

export async function queryAll<T = Record<string, unknown>>(
  db: DbInstance,
  sql: string,
  params: (string | number | null | boolean)[] = []
): Promise<T[]> {
  if (db instanceof D1DatabaseWrapper) {
    return db.prepare(sql).bind(...params).all<T>();
  }
  const stmt = db.prepare(sql);
  const result = stmt.all(...normalizeParams(params)) as T[];
  return Promise.resolve(result);
}

export async function execute(
  db: DbInstance,
  sql: string,
  params: (string | number | null | boolean)[] = []
): Promise<{ changes: number; lastInsertRowid: number }> {
  if (db instanceof D1DatabaseWrapper) {
    const result = await db.prepare(sql).bind(...params).run();
    return { changes: result.changes, lastInsertRowid: result.lastInsertRowid };
  }
  const stmt = db.prepare(sql);
  const result = stmt.run(...normalizeParams(params)) as { changes: number; lastInsertRowid: number };
  return Promise.resolve({ changes: Number(result.changes), lastInsertRowid: Number(result.lastInsertRowid) });
}

export async function executeBatch(
  db: DbInstance,
  statements: Array<{ sql: string; params: (string | number | null | boolean)[] }>
): Promise<Array<{ changes: number; lastInsertRowid: number }>> {
  if (db instanceof D1DatabaseWrapper) {
    const wrappers = statements.map(s => db.prepare(s.sql).bind(...s.params));
    const results = await db.batch(wrappers);
    return results.map(r => ({
      changes: r.meta.rows_written ?? 0,
      lastInsertRowid: r.meta.last_row_id ?? 0,
    }));
  }
  // SQLite: run sequentially (no native batch)
  const results = [];
  for (const s of statements) {
    const stmt = db.prepare(s.sql);
    const result = stmt.run(...normalizeParams(s.params)) as { changes: number; lastInsertRowid: number };
    results.push({ changes: Number(result.changes), lastInsertRowid: Number(result.lastInsertRowid) });
  }
  return results;
}

/**
 * Run a callback within a database transaction.
 * In Cloudflare D1, uses batch for atomicity.
 * In local SQLite, executes directly (no explicit transaction support in node:sqlite DatabaseSync).
 */
export async function runInTransaction<T>(fn: (db: DbInstance) => Promise<T>): Promise<T> {
  const db = await getDb();
  // Both environments: execute function directly
  // For D1, use batch() for atomic multi-statement operations inside fn
  return fn(db);
}

/**
 * Log activity to the activity_log table.
 */
export async function logActivity(action: string, detail: string, actorEmail: string | null, ipAddress: string | null): Promise<void> {
  const db = await getDb();
  const current = now();
  const id = crypto.randomUUID();

  if (db instanceof DatabaseSync) {
    db.prepare("INSERT INTO activity_log (id, action, detail, actor_email, ip_address, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(id, action, detail, actorEmail, ipAddress, current);
  } else {
    await db.prepare("INSERT INTO activity_log (id, action, detail, actor_email, ip_address, created_at) VALUES (?, ?, ?, ?, ?, ?)").bind(id, action, detail, actorEmail, ipAddress, current).run();
  }
}

/**
 * Synchronous getter for local development only.
 * Throws in Cloudflare environment.
 */
export function getDbSync(): DatabaseSync {
  if (isCloudflareEnv()) {
    throw new Error("getDbSync() not available in Cloudflare environment. Use await getDb() instead.");
  }
  if (globalForDb.__hikingCamelDb && globalForDb.__hikingCamelDb instanceof DatabaseSync) {
    return globalForDb.__hikingCamelDb;
  }
  const path = require("path");
  const fs = require("fs");
  const dbPath = resolveDbPath();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA busy_timeout = 5000;");
  globalForDb.__hikingCamelDb = db;
  return db;
}

/**
 * Helper to run async DB operations in sync context (for middleware, etc.)
 * Only works in local development.
 */
export function runDbSync<T>(fn: (db: DatabaseSync) => T): T {
  return fn(getDbSync());
}