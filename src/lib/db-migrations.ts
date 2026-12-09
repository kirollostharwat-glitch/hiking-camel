/**
 * Phase 1 Database Migrations
 * Run these via the migrateSchema function in db.ts
 * This file documents the required schema changes for Phase 1 features.
 */

// Categories table - Feature 4
const CREATE_CATEGORIES_TABLE = `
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
`;

// Announcement Bar settings - Feature 5 (stored in existing settings table)
// announcement_enabled: '1' | '0'
// announcement_text_en: string
// announcement_text_ar: string
// announcement_link: string (optional)

// Add low_stock_threshold to products table - Feature 2
const ADD_LOW_STOCK_THRESHOLD_TO_PRODUCTS = `
  ALTER TABLE products ADD COLUMN low_stock_threshold INTEGER;
`;

// Add original_price_cents and discount_price_cents to products - Feature 9
const ADD_DISCOUNT_FIELDS_TO_PRODUCTS = `
  ALTER TABLE products ADD COLUMN original_price_cents INTEGER;
  ALTER TABLE products ADD COLUMN discount_price_cents INTEGER;
`;

// Promo codes table - Feature 7
const CREATE_PROMO_CODES_TABLE = `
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
`;

// Add promo_code_enabled to settings table - Feature 7
// promo_code_enabled: '1' | '0'

// Add promo code fields to orders table - Feature 7
const ADD_PROMO_FIELDS_TO_ORDERS = `
  ALTER TABLE orders ADD COLUMN promo_code_id TEXT;
  ALTER TABLE orders ADD COLUMN promo_discount_cents INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE orders ADD COLUMN admin_discount_cents INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE orders ADD COLUMN admin_discount_type TEXT CHECK (admin_discount_type IN ('fixed', 'percent'));
  ALTER TABLE orders ADD COLUMN admin_discount_value INTEGER;
`;

// Add original_unit_price_cents and final_unit_price_cents to order_items - Feature 9
const ADD_PRICE_SNAPSHOT_TO_ORDER_ITEMS = `
  ALTER TABLE order_items ADD COLUMN original_unit_price_cents INTEGER;
  ALTER TABLE order_items ADD COLUMN final_unit_price_cents INTEGER;
`;

// Expenses table - Feature 6
const CREATE_EXPENSES_TABLE = `
  CREATE TABLE IF NOT EXISTS expenses (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    value_cents INTEGER NOT NULL CHECK (value_cents > 0),
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_expenses_created ON expenses(created_at DESC);
`;

// Password reset tokens table - Feature 1
const CREATE_PASSWORD_RESET_TOKENS_TABLE = `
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
`;

// DeepSeek AI settings (stored in settings table)
// deepseek_api_key: string
// deepseek_base_url: string (default: https://api.deepseek.com)
// deepseek_model: string (default: deepseek-chat)

// Client-facing AI chat - Feature 3 uses existing chat infrastructure

// User categories for client order history - Feature 10 uses existing users/orders tables
// No new tables needed for Feature 10 - just queries

export const PHASE1_MIGRATIONS = {
  categories: CREATE_CATEGORIES_TABLE,
  lowStockThreshold: ADD_LOW_STOCK_THRESHOLD_TO_PRODUCTS,
  productDiscounts: ADD_DISCOUNT_FIELDS_TO_PRODUCTS,
  promoCodes: CREATE_PROMO_CODES_TABLE,
  orderPromoFields: ADD_PROMO_FIELDS_TO_ORDERS,
  orderItemPriceSnapshot: ADD_PRICE_SNAPSHOT_TO_ORDER_ITEMS,
  expenses: CREATE_EXPENSES_TABLE,
  passwordResetTokens: CREATE_PASSWORD_RESET_TOKENS_TABLE,
};