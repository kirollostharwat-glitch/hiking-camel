-- table activity_log
CREATE TABLE activity_log (
      id TEXT PRIMARY KEY,
      actor_id TEXT,
      actor_email TEXT,
      actor_role TEXT,
      action TEXT NOT NULL,
      detail TEXT NOT NULL DEFAULT '',
      ip_address TEXT,
      created_at TEXT NOT NULL
    );

-- table admin_users
CREATE TABLE admin_users (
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

-- table app_meta
CREATE TABLE app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

-- table app_settings (legacy - kept for compatibility)
CREATE TABLE app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- table backup_snapshots
CREATE TABLE backup_snapshots (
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

-- table categories
CREATE TABLE categories (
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

-- table contact_messages
CREATE TABLE contact_messages (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id),
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      message TEXT NOT NULL,
      language TEXT NOT NULL DEFAULT 'en',
      email_sent INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      sent_at TEXT
    );

-- table expenses
CREATE TABLE expenses (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      value_cents INTEGER NOT NULL CHECK (value_cents > 0),
      created_at TEXT NOT NULL
    );

-- table order_items
CREATE TABLE order_items (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id TEXT NOT NULL,
      title_en TEXT NOT NULL,
      title_ar TEXT NOT NULL,
      image_url TEXT NOT NULL,
      unit_price_cents INTEGER NOT NULL,
      quantity INTEGER NOT NULL,
      line_total_cents INTEGER NOT NULL,
      original_unit_price_cents INTEGER,
      final_unit_price_cents INTEGER
    );

-- table orders
CREATE TABLE orders (
      id TEXT PRIMARY KEY,
      order_number TEXT NOT NULL UNIQUE,
      user_id TEXT REFERENCES users(id),
      user_email TEXT COLLATE NOCASE,
      customer_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      address TEXT NOT NULL,
      notes TEXT,
      payment_method TEXT NOT NULL CHECK (payment_method IN ('cod', 'instapay')),
      payment_status TEXT NOT NULL DEFAULT 'cod_unpaid',
      status TEXT NOT NULL DEFAULT 'pending_confirmation',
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

-- table password_reset_tokens
CREATE TABLE password_reset_tokens (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

-- table pre_orders
CREATE TABLE pre_orders (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id),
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

-- table products
CREATE TABLE products (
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
      discount_type TEXT NOT NULL DEFAULT 'none' CHECK (discount_type IN ('none', 'fixed', 'percent')),
      discount_value INTEGER NOT NULL DEFAULT 0,
      discount_starts_at TEXT,
      discount_ends_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

-- table promo_codes
CREATE TABLE promo_codes (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE COLLATE NOCASE,
      type TEXT NOT NULL CHECK (type IN ('percent', 'fixed')),
      value INTEGER NOT NULL CHECK (value > 0),
      min_order_cents INTEGER NOT NULL DEFAULT 0,
      max_uses INTEGER,
      used_count INTEGER NOT NULL DEFAULT 0,
      starts_at TEXT,
      ends_at TEXT,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

-- table rate_limits
CREATE TABLE rate_limits (
      key TEXT PRIMARY KEY,
      count INTEGER NOT NULL,
      reset_at INTEGER NOT NULL
    );

-- table settings (canonical settings table)
CREATE TABLE settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

-- table shipping_zones
CREATE TABLE shipping_zones (
      id TEXT PRIMARY KEY,
      name_en TEXT NOT NULL,
      name_ar TEXT NOT NULL,
      fee_cents INTEGER NOT NULL DEFAULT 0 CHECK (fee_cents >= 0),
      active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

-- table store_controls
CREATE TABLE store_controls (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_by TEXT,
      updated_at TEXT NOT NULL
    );

-- table users
CREATE TABLE users (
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

-- index idx_activity_created
CREATE INDEX idx_activity_created ON activity_log(created_at DESC);

-- index idx_admin_users_active
CREATE INDEX idx_admin_users_active ON admin_users(active);

-- index idx_admin_users_email
CREATE INDEX idx_admin_users_email ON admin_users(email);

-- index idx_backup_created
CREATE INDEX idx_backup_created ON backup_snapshots(created_at DESC);

-- index idx_categories_active
CREATE INDEX idx_categories_active ON categories(active, sort_order);

-- index idx_contact_created
CREATE INDEX idx_contact_created ON contact_messages(created_at DESC);

-- index idx_expenses_created
CREATE INDEX idx_expenses_created ON expenses(created_at DESC);

-- index idx_order_items_order
CREATE INDEX idx_order_items_order ON order_items(order_id);

-- index idx_orders_created
CREATE INDEX idx_orders_created ON orders(created_at DESC);

-- index idx_orders_payment_status
CREATE INDEX idx_orders_payment_status ON orders(payment_status);

-- index idx_orders_status
CREATE INDEX idx_orders_status ON orders(status);

-- index idx_orders_user
CREATE INDEX idx_orders_user ON orders(user_id, created_at DESC);

-- index idx_password_reset_expires
CREATE INDEX idx_password_reset_expires ON password_reset_tokens(expires_at);

-- index idx_password_reset_user
CREATE INDEX idx_password_reset_user ON password_reset_tokens(user_id);

-- index idx_pre_orders_status
CREATE INDEX idx_pre_orders_status ON pre_orders(status, created_at DESC);

-- index idx_pre_orders_user
CREATE INDEX idx_pre_orders_user ON pre_orders(user_id, created_at DESC);

-- index idx_products_active
CREATE INDEX idx_products_active ON products(active);

-- index idx_products_category
CREATE INDEX idx_products_category ON products(category);

-- index idx_promo_codes_active
CREATE INDEX idx_promo_codes_active ON promo_codes(active);

-- index idx_rate_limits_reset_at
CREATE INDEX idx_rate_limits_reset_at ON rate_limits(reset_at);

-- index idx_shipping_zones_active
CREATE INDEX idx_shipping_zones_active ON shipping_zones(active, sort_order);

-- index idx_users_email
CREATE INDEX idx_users_email ON users(email);