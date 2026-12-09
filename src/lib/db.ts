import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { BRAND } from "./constants";

const globalForDb = globalThis as unknown as { __hikingCamelDb?: DatabaseSync };

function resolveDbPath(): string {
  const configured = process.env.DATABASE_PATH?.trim() || "./data/hiking-camel.db";
  return path.isAbsolute(configured)
    ? configured
    : path.join(process.cwd(), configured);
}

function resolveBackupDir(): string {
  const configured = process.env.BACKUP_DIR?.trim() || "./backups";
  return path.isAbsolute(configured)
    ? configured
    : path.join(process.cwd(), configured);
}

export const now = () => new Date().toISOString();

const SEED_PRODUCTS = [
  {
    id: "atlas-45l-backpack",
    titleEn: "Atlas 45L Trekking Backpack",
    titleAr: "حقيبة أطلس ٤٥ لتر للمشي",
    descriptionEn:
      "A balanced 45L pack with a ventilated back panel, rain cover and enough room for a three-day desert trek.",
    descriptionAr:
      "حقيبة ٤٥ لتر بتوزيع وزن مريح، ظهر مهوي، غطاء مطر، ومساحة تكفي رحلة صحراوية ثلاثة أيام.",
    priceCents: 245000,
    stock: 12,
    category: "packs",
    imageUrl: "/products/atlas-45l-backpack.svg",
  },
  {
    id: "sinai-summit-tent",
    titleEn: "Sinai Summit Tent — 2 Person",
    titleAr: "خيمة سيناء سوميت — لشخصين",
    descriptionEn:
      "A freestanding two-person tent built for wind and sun. Double walls, aluminium poles and a full-coverage fly.",
    descriptionAr:
      "خيمة مستقلة لشخصين مصممة للرياح والشمس. جدار مزدوج، أعمدة ألومنيوم، وغطاء خارجي كامل.",
    priceCents: 320000,
    stock: 6,
    category: "shelter",
    imageUrl: "/products/sinai-summit-tent.svg",
  },
  {
    id: "dune-trail-boots",
    titleEn: "Dune Trail Hiking Boots",
    titleAr: "حذاء ديون تريل للمشي",
    descriptionEn:
      "Ankle-support hiking boots with a grippy sole and a breathable upper — ready for wadis, dunes and rocky trails.",
    descriptionAr:
      "حذاء مشي يدعم الكاحل بنعل مانع للانزلاق وخامة مسامية تناسب الوديان والكثبان والمسارات الصخرية.",
    priceCents: 189000,
    stock: 18,
    category: "footwear",
    imageUrl: "/products/dune-trail-boots.svg",
  },
  {
    id: "camel-trek-poles",
    titleEn: "Camel Trek Carbon Poles",
    titleAr: "عصي كامِل تريك الكربونية",
    descriptionEn:
      "Lightweight carbon trekking poles with cork grips, quick-locks and interchangeable tips.",
    descriptionAr:
      "عصي مشي كربون خفيفة بمقابض من الفلين وأقفال سريعة وأطراف قابلة للتبديل.",
    priceCents: 95000,
    stock: 25,
    category: "accessories",
    imageUrl: "/products/camel-trek-poles.svg",
  },
  {
    id: "oasis-water-bottle",
    titleEn: "Oasis Insulated 1.5L Bottle",
    titleAr: "زجاجة واحة معزولة ١٫٥ لتر",
    descriptionEn:
      "An insulated stainless bottle that keeps water cold for 24 hours, with a wide mouth and leak-proof cap.",
    descriptionAr:
      "زجاجة ستانلس معزولة تحفظ الماء باردًا ٢٤ ساعة، بفتحة واسعة وغطاء محكم.",
    priceCents: 42000,
    stock: 40,
    category: "hydration",
    imageUrl: "/products/oasis-water-bottle.svg",
  },
  {
    id: "desert-night-headlamp",
    titleEn: "Desert Night Headlamp",
    titleAr: "كشاف ليالي الصحراء",
    descriptionEn:
      "A 400-lumen rechargeable headlamp with red night mode and a comfortable, adjustable strap.",
    descriptionAr:
      "كشاف رأس قابل للشحن بقوة ٤٠٠ لومن ووضع ليلي أحمر وحزام مريح قابل للتعديل.",
    priceCents: 65000,
    stock: 30,
    category: "accessories",
    imageUrl: "/products/desert-night-headlamp.svg",
  },
  {
    id: "siwa-softshell-jacket",
    titleEn: "Siwa Softshell Jacket",
    titleAr: "جاكيت سيوة سوفت شل",
    descriptionEn:
      "A packable softshell jacket that blocks wind and light rain without adding bulk to your pack.",
    descriptionAr:
      "جاكيت سوفت شل قابل للطي يصد الرياح والمطر الخفيف دون أن يثقل حقيبتك.",
    priceCents: 210000,
    stock: 9,
    category: "apparel",
    imageUrl: "/products/siwa-softshell-jacket.svg",
  },
  {
    id: "bedouin-camp-stove",
    titleEn: "Bedouin Camp Stove",
    titleAr: "موقد مخيم بدوي",
    descriptionEn:
      "A compact canister stove with a stable pot support, piezo ignition and a hard carrying case.",
    descriptionAr:
      "موقد غاز مدمج بقاعدة ثابتة للقدر وإشعال بيزو وعلبة صلبة للحمل.",
    priceCents: 78000,
    stock: 15,
    category: "camp",
    imageUrl: "/products/bedouin-camp-stove.svg",
  },
] as const;

const DEFAULT_SETTINGS: Record<string, string> = {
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
  pickup_hours_ar: "يوميًا، ١١ ص – ٨ م",
  announcement_enabled: "0",
  announcement_text_en: "",
  announcement_text_ar: "",
  announcement_link: "",
  promo_code_enabled: "0",
};

function createSchema(db: DatabaseSync) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;

    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT,
      name TEXT NOT NULL,
      phone TEXT,
      role TEXT NOT NULL DEFAULT 'client' CHECK (role IN ('client', 'admin')),
      language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'ar')),
      provider TEXT NOT NULL DEFAULT 'credentials' CHECK (provider IN ('credentials', 'google')),
      session_version INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      title_en TEXT NOT NULL,
      title_ar TEXT NOT NULL DEFAULT '',
      description_en TEXT NOT NULL DEFAULT '',
      description_ar TEXT NOT NULL DEFAULT '',
      price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
      original_price_cents INTEGER,
      discount_price_cents INTEGER,
      stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
      low_stock_threshold INTEGER,
      category TEXT NOT NULL,
      image_url TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      preorder_enabled INTEGER NOT NULL DEFAULT 0,
      spec_weight_en TEXT NOT NULL DEFAULT '',
      spec_weight_ar TEXT NOT NULL DEFAULT '',
      spec_capacity_en TEXT NOT NULL DEFAULT '',
      spec_capacity_ar TEXT NOT NULL DEFAULT '',
      spec_waterproof_en TEXT NOT NULL DEFAULT '',
      spec_waterproof_ar TEXT NOT NULL DEFAULT '',
      spec_material_en TEXT NOT NULL DEFAULT '',
      spec_material_ar TEXT NOT NULL DEFAULT '',
      spec_size_notes_en TEXT NOT NULL DEFAULT '',
      spec_size_notes_ar TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_products_active ON products(active);
    CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      order_number TEXT NOT NULL UNIQUE,
      user_id TEXT NOT NULL REFERENCES users(id),
      customer_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      address TEXT NOT NULL,
      notes TEXT,
      payment_method TEXT NOT NULL CHECK (payment_method IN ('cod', 'instapay')),
      payment_status TEXT NOT NULL,
      status TEXT NOT NULL,
      fulfillment_method TEXT NOT NULL DEFAULT 'delivery' CHECK (fulfillment_method IN ('delivery', 'pickup')),
      shipping_zone_id TEXT,
      shipping_zone_name_en TEXT,
      shipping_zone_name_ar TEXT,
      shipping_fee_cents INTEGER NOT NULL DEFAULT 0,
      discount_type TEXT NOT NULL DEFAULT 'none' CHECK (discount_type IN ('none', 'fixed', 'percent')),
      discount_value INTEGER NOT NULL DEFAULT 0,
      discount_cents INTEGER NOT NULL DEFAULT 0,
      discount_reason TEXT,
      promo_code_id TEXT,
      promo_discount_cents INTEGER NOT NULL DEFAULT 0,
      admin_discount_cents INTEGER NOT NULL DEFAULT 0,
      admin_discount_type TEXT CHECK (admin_discount_type IN ('fixed', 'percent')),
      admin_discount_value INTEGER,
      subtotal_cents INTEGER NOT NULL,
      total_cents INTEGER NOT NULL,
      language TEXT NOT NULL DEFAULT 'en',
      transaction_ref TEXT,
      receipt_path TEXT,
      receipt_mime TEXT,
      receipt_size INTEGER,
      admin_note TEXT,
      stock_restored INTEGER NOT NULL DEFAULT 0,
      verified_by TEXT,
      verified_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
    CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at DESC);

    CREATE TABLE IF NOT EXISTS order_items (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id TEXT NOT NULL,
      title_en TEXT NOT NULL,
      title_ar TEXT NOT NULL,
      image_url TEXT NOT NULL,
      unit_price_cents INTEGER NOT NULL,
      original_unit_price_cents INTEGER,
      final_unit_price_cents INTEGER,
      quantity INTEGER NOT NULL,
      line_total_cents INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

    CREATE TABLE IF NOT EXISTS shipping_zones (
      id TEXT PRIMARY KEY,
      name_en TEXT NOT NULL,
      name_ar TEXT NOT NULL,
      fee_cents INTEGER NOT NULL DEFAULT 0 CHECK (fee_cents >= 0),
      active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_shipping_zones_active ON shipping_zones(active, sort_order);

    CREATE TABLE IF NOT EXISTS pre_orders (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id),
      product_id TEXT,
      kind TEXT NOT NULL DEFAULT 'custom' CHECK (kind IN ('product', 'custom')),
      customer_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL,
      title_en TEXT,
      title_ar TEXT,
      details TEXT NOT NULL,
      budget_cents INTEGER,
      status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'reviewing', 'quoted', 'confirmed', 'fulfilled', 'cancelled')),
      admin_note TEXT,
      language TEXT NOT NULL DEFAULT 'en',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_pre_orders_status ON pre_orders(status, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_pre_orders_user ON pre_orders(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS rate_limits (
      key TEXT PRIMARY KEY,
      count INTEGER NOT NULL,
      reset_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id),
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      message TEXT NOT NULL,
      language TEXT NOT NULL DEFAULT 'en',
      email_sent INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS activity_log (
      id TEXT PRIMARY KEY,
      actor_id TEXT,
      actor_email TEXT,
      actor_role TEXT,
      action TEXT NOT NULL,
      detail TEXT NOT NULL DEFAULT '',
      ip_address TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_log(created_at DESC);

    CREATE TABLE IF NOT EXISTS admin_users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'orders_only' CHECK (role IN ('owner', 'manager', 'orders_only')),
      active INTEGER NOT NULL DEFAULT 1,
      session_version INTEGER NOT NULL DEFAULT 1,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (created_by) REFERENCES admin_users(id)
    );
    CREATE INDEX IF NOT EXISTS idx_admin_users_email ON admin_users(email);
    CREATE INDEX IF NOT EXISTS idx_admin_users_active ON admin_users(active);

    CREATE TABLE IF NOT EXISTS backup_snapshots (
      id TEXT PRIMARY KEY,
      filename TEXT NOT NULL UNIQUE,
      path TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      products_count INTEGER NOT NULL,
      orders_count INTEGER NOT NULL,
      users_count INTEGER NOT NULL,
      integrity_check TEXT NOT NULL DEFAULT 'pending',
      verified INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_backup_created ON backup_snapshots(created_at DESC);

    CREATE TABLE IF NOT EXISTS store_controls (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_by TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name_en TEXT NOT NULL,
      name_ar TEXT NOT NULL DEFAULT '',
      description_en TEXT NOT NULL DEFAULT '',
      description_ar TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_categories_active ON categories(active, sort_order);

    CREATE TABLE IF NOT EXISTS promo_codes (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE COLLATE NOCASE,
      discount_type TEXT NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
      discount_value INTEGER NOT NULL CHECK (discount_value > 0),
      is_active INTEGER NOT NULL DEFAULT 1,
      expires_at TEXT,
      max_uses INTEGER,
      used_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_promo_codes_active ON promo_codes(is_active);

    CREATE TABLE IF NOT EXISTS expenses (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      value_cents INTEGER NOT NULL CHECK (value_cents > 0),
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_expenses_created ON expenses(created_at DESC);

    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_password_reset_user ON password_reset_tokens(user_id);
    CREATE INDEX IF NOT EXISTS idx_password_reset_expires ON password_reset_tokens(expires_at);
  `);
}

function migrateSchema(db: DatabaseSync) {
  const columnsFor = (table: string): Set<string> =>
    new Set(
      (db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map(
        (column) => column.name,
      ),
    );

  const addColumn = (table: string, column: string, definition: string) => {
    if (!columnsFor(table).has(column)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    }
  };

  addColumn("products", "preorder_enabled", "INTEGER NOT NULL DEFAULT 0");
  addColumn("products", "spec_weight_en", "TEXT NOT NULL DEFAULT ''");
  addColumn("products", "spec_weight_ar", "TEXT NOT NULL DEFAULT ''");
  addColumn("products", "spec_capacity_en", "TEXT NOT NULL DEFAULT ''");
  addColumn("products", "spec_capacity_ar", "TEXT NOT NULL DEFAULT ''");
  addColumn("products", "spec_waterproof_en", "TEXT NOT NULL DEFAULT ''");
  addColumn("products", "spec_waterproof_ar", "TEXT NOT NULL DEFAULT ''");
  addColumn("products", "spec_material_en", "TEXT NOT NULL DEFAULT ''");
  addColumn("products", "spec_material_ar", "TEXT NOT NULL DEFAULT ''");
  addColumn("products", "spec_size_notes_en", "TEXT NOT NULL DEFAULT ''");
  addColumn("products", "spec_size_notes_ar", "TEXT NOT NULL DEFAULT ''");
  addColumn("products", "original_price_cents", "INTEGER");
  addColumn("products", "discount_price_cents", "INTEGER");
  addColumn("products", "low_stock_threshold", "INTEGER");
  addColumn("orders", "fulfillment_method", "TEXT NOT NULL DEFAULT 'delivery'");
  addColumn("orders", "shipping_zone_id", "TEXT");
  addColumn("orders", "shipping_zone_name_en", "TEXT");
  addColumn("orders", "shipping_zone_name_ar", "TEXT");
  addColumn("orders", "shipping_fee_cents", "INTEGER NOT NULL DEFAULT 0");
  addColumn("orders", "discount_type", "TEXT NOT NULL DEFAULT 'none'");
  addColumn("orders", "discount_value", "INTEGER NOT NULL DEFAULT 0");
  addColumn("orders", "discount_cents", "INTEGER NOT NULL DEFAULT 0");
  addColumn("orders", "discount_reason", "TEXT");
  addColumn("orders", "promo_code_id", "TEXT");
  addColumn("orders", "promo_discount_cents", "INTEGER NOT NULL DEFAULT 0");
  addColumn("orders", "admin_discount_cents", "INTEGER NOT NULL DEFAULT 0");
  addColumn("orders", "admin_discount_type", "TEXT");
  addColumn("orders", "admin_discount_value", "INTEGER");
  addColumn("order_items", "original_unit_price_cents", "INTEGER");
  addColumn("order_items", "final_unit_price_cents", "INTEGER");
  addColumn("activity_log", "actor_role", "TEXT");
  addColumn("activity_log", "ip_address", "TEXT");
  addColumn("users", "session_version", "INTEGER NOT NULL DEFAULT 1");
}

function seed(db: DatabaseSync) {
  const current = now();

  const settingStatement = db.prepare(
    "INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES (?, ?, ?)",
  );
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    settingStatement.run(key, value, current);
  }

  const zonesSeeded = db
    .prepare("SELECT value FROM app_meta WHERE key = ?")
    .get("shipping_zones_seed_v1") as { value: string } | undefined;
  if (!zonesSeeded) {
    const insertZone = db.prepare(`
      INSERT OR IGNORE INTO shipping_zones (
        id, name_en, name_ar, fee_cents, active, sort_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, 1, ?, ?, ?)
    `);
    insertZone.run("cairo", "Cairo", "القاهرة", 5000, 10, current, current);
    insertZone.run("giza", "Giza", "الجيزة", 6500, 20, current, current);
    db.prepare("INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)").run(
      "shipping_zones_seed_v1",
      current,
    );
  }

  const seeded = db
    .prepare("SELECT value FROM app_meta WHERE key = ?")
    .get("product_seed_v1") as { value: string } | undefined;
  if (!seeded) {
    const insert = db.prepare(`
      INSERT OR IGNORE INTO products (
        id, slug, title_en, title_ar, description_en, description_ar,
        price_cents, stock, category, image_url, active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `);
    for (const product of SEED_PRODUCTS) {
      insert.run(
        product.id,
        product.id,
        product.titleEn,
        product.titleAr,
        product.descriptionEn,
        product.descriptionAr,
        product.priceCents,
        product.stock,
        product.category,
        product.imageUrl,
        current,
        current,
      );
    }
    db.prepare("INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)").run(
      "product_seed_v1",
      current,
    );
  }

  // Seed default store controls
  const defaultControls: Record<string, string> = {
    maintenance_mode: "0",
    maintenance_message_en: "We're temporarily closed for maintenance. Please check back soon!",
    maintenance_message_ar: "نحن مغلقون مؤقتًا للصيانة. يرجى التحقق لاحقًا!",
    instapay_enabled: "1",
    cod_enabled: "1",
  };
  const controlStmt = db.prepare(
    "INSERT OR IGNORE INTO store_controls (key, value, updated_at) VALUES (?, ?, ?)",
  );
  for (const [key, value] of Object.entries(defaultControls)) {
    controlStmt.run(key, value, current);
  }

  // Seed default categories
  const categoriesSeeded = db
    .prepare("SELECT value FROM app_meta WHERE key = ?")
    .get("categories_seed_v1") as { value: string } | undefined;
  if (!categoriesSeeded) {
    const insertCategory = db.prepare(`
      INSERT OR IGNORE INTO categories (
        id, slug, name_en, name_ar, description_en, description_ar, sort_order, active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `);
    insertCategory.run("packs", "packs", "Backpacks", "حقائب الظهر", "Backpacks for hiking and trekking", "حقائب ظهر للمشي والرحلات", 10, current, current);
    insertCategory.run("shelter", "shelter", "Tents & Shelter", "الخيام والمبيت", "Tents and shelter for camping", "خيام ومبيت للتخييم", 20, current, current);
    insertCategory.run("footwear", "footwear", "Footwear", "أحذية المشي", "Hiking boots and trail shoes", "أحذية مشي وأحذية مسارات", 30, current, current);
    insertCategory.run("apparel", "apparel", "Apparel", "الملابس", "Outdoor clothing and jackets", "ملابس خارجية وجواكت", 40, current, current);
    insertCategory.run("hydration", "hydration", "Hydration", "المياه والترطيب", "Water bottles and hydration systems", "زجاجات مياه وأنظمة ترطيب", 50, current, current);
    insertCategory.run("accessories", "accessories", "Accessories", "الإكسسوارات", "Hiking accessories and gear", "إكسسوارات ومعدات المشي", 60, current, current);
    insertCategory.run("camp", "camp", "Camp Kitchen", "أدوات المخيم", "Camp stoves and cooking gear", "مواقد مخيم وأدوات طبخ", 70, current, current);
    db.prepare("INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)").run(
      "categories_seed_v1",
      current,
    );
  }

  // Ensure owner exists in admin_users table
  const ownerEmail = (process.env.ADMIN_EMAIL || "hikingcameleg@gmail.com").trim().toLowerCase();
  const ownerExists = db
    .prepare("SELECT id FROM admin_users WHERE email = ? COLLATE NOCASE")
    .get(ownerEmail);
  if (!ownerExists) {
    const ownerId = crypto.randomUUID();
    // Owner has no password_hash in admin_users (uses ADMIN_PASSWORD_HASH from env)
    // We store a placeholder; actual auth uses users table + session_version
    db.prepare(`
      INSERT INTO admin_users (
        id, email, name, password_hash, role, active, session_version, created_by, created_at, updated_at
      ) VALUES (?, ?, ?, '', 'owner', 1, 1, ?, ?, ?)
    `).run(ownerId, ownerEmail, "Hiking Camel Owner", ownerId, current, current);
    console.info(`[hiking-camel] Owner admin record created for ${ownerEmail}.`);
  }
}

/**
 * Env-driven admin provisioning. The plaintext password never touches the
 * codebase or the browser — only ADMIN_PASSWORD_HASH is read on the server.
 */
function ensureAdmin(db: DatabaseSync) {
  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const hash = (process.env.ADMIN_PASSWORD_HASH || "").trim();
  if (!email) return;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.warn("[hiking-camel] ADMIN_EMAIL is not a valid email address; skipping admin provisioning.");
    return;
  }
  if (!/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(hash)) {
    console.warn(
      "[hiking-camel] ADMIN_PASSWORD_HASH is missing or invalid (must be a bcrypt hash). " +
        "Run `npm run admin:hash -- \"your password\"` and update .env.",
    );
    return;
  }

  const existing = db
    .prepare(
      "SELECT id, role, password_hash, session_version FROM users WHERE email = ? COLLATE NOCASE",
    )
    .get(email) as
    | { id: string; role: string; password_hash: string | null; session_version: number }
    | undefined;

  const current = now();

  if (!existing) {
    db.prepare(`
      INSERT INTO users (
        id, email, password_hash, name, phone, role, language, provider,
        session_version, created_at, updated_at
      ) VALUES (?, ?, ?, ?, NULL, 'admin', 'en', 'credentials', 1, ?, ?)
    `).run(
      crypto.randomUUID(),
      email,
      hash,
      "Hiking Camel Admin",
      current,
      current,
    );
    console.info(`[hiking-camel] Admin account provisioned for ${email}.`);
  } else {
    if (existing.role !== "admin" || existing.password_hash !== hash) {
      const bump = existing.password_hash !== hash ? existing.session_version + 1 : existing.session_version;
      db.prepare(
        "UPDATE users SET role = 'admin', password_hash = ?, session_version = ?, updated_at = ? WHERE id = ?",
      ).run(hash, bump, current, existing.id);
      console.info(`[hiking-camel] Admin account ${email} synchronised with environment.`);
    }
  }

  // Sync session_version with admin_users table for owner
  const adminUser = db
    .prepare("SELECT id, session_version FROM admin_users WHERE email = ? COLLATE NOCASE")
    .get(email) as { id: string; session_version: number } | undefined;
  if (adminUser) {
    const user = db.prepare("SELECT session_version FROM users WHERE email = ? COLLATE NOCASE").get(email) as { session_version: number } | undefined;
    if (user && user.session_version !== adminUser.session_version) {
      db.prepare("UPDATE admin_users SET session_version = ?, updated_at = ? WHERE id = ?")
        .run(user.session_version, current, adminUser.id);
    }
  }
}

export function getDb(): DatabaseSync {
  if (globalForDb.__hikingCamelDb) return globalForDb.__hikingCamelDb;

  const dbPath = resolveDbPath();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const backupDir = resolveBackupDir();
  fs.mkdirSync(backupDir, { recursive: true });

  const db = new DatabaseSync(dbPath);
  createSchema(db);
  migrateSchema(db);
  seed(db);
  ensureAdmin(db);

  globalForDb.__hikingCamelDb = db;
  return db;
}

export function getBackupDir(): string {
  return resolveBackupDir();
}

export function runInTransaction<T>(work: () => T): T {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = work();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // Ignore rollback failures; surface the original error.
    }
    throw error;
  }
}

export function logActivity(
  action: string,
  detail: string,
  actor?: { id: string; email: string } | null,
): void {
  try {
    getDb()
      .prepare(
        "INSERT INTO activity_log (id, actor_id, actor_email, action, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      )
      .run(
        crypto.randomUUID(),
        actor?.id ?? null,
        actor?.email ?? null,
        action,
        detail.slice(0, 1000),
        now(),
      );
  } catch (error) {
    console.error("[hiking-camel] Failed to write activity log", error);
  }
}
