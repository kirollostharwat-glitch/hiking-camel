export type Language = "en" | "ar";
export type Role = "client" | "admin";
export type AdminRole = "owner" | "manager" | "orders_only";
export type PaymentMethod = "cod" | "instapay";
export type FulfillmentMethod = "delivery" | "pickup";
export type DiscountType = "none" | "fixed" | "percent";
export type PreOrderStatus =
  | "submitted"
  | "reviewing"
  | "quoted"
  | "confirmed"
  | "fulfilled"
  | "cancelled";
export type PaymentStatus =
  | "cod_unpaid"
  | "pending_verification"
  | "verified"
  | "rejected";
export type OrderStatus =
  | "pending_confirmation"
  | "pending_payment_verification"
  | "confirmed"
  | "shipped"
  | "delivered"
  | "cancelled";

export type CategorySlug =
  | "packs"
  | "shelter"
  | "footwear"
  | "apparel"
  | "hydration"
  | "accessories"
  | "camp";

export interface User {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  role: Role;
  language: Language;
  provider: "credentials" | "google";
  passwordHash: string | null;
  sessionVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface DbUser extends User {
  passwordHash: string | null;
  sessionVersion: number;
}

export interface DashboardStats {
  ordersTotal: number;
  ordersToday: number;
  awaitingPayment: number;
  revenueCents: number;
  lowStock: number;
  usersTotal: number;
  activeOrders: number;
  productsTotal: number;
  preOrdersPending: number;
}

export interface Product {
  id: string;
  slug: string;
  titleEn: string;
  titleAr: string;
  descriptionEn: string;
  descriptionAr: string;
  priceCents: number;
  originalPriceCents: number | null;
  discountPriceCents: number | null;
  stock: number;
  lowStockThreshold: number | null;
  category: CategorySlug;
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
  discountType: "none" | "fixed" | "percent";
  discountValue: number;
  discountStartsAt: string | null;
  discountEndsAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ShippingZone {
  id: string;
  nameEn: string;
  nameAr: string;
  feeCents: number;
  active: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface PreOrder {
  id: string;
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
  status: PreOrderStatus;
  adminNote: string | null;
  language: Language;
  createdAt: string;
  updatedAt: string;
  userEmail?: string;
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  titleEn: string;
  titleAr: string;
  imageUrl: string;
  unitPriceCents: number;
  originalUnitPriceCents: number | null;
  finalUnitPriceCents: number | null;
  quantity: number;
  lineTotalCents: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string | null;
  customerName: string;
  phone: string;
  address: string;
  notes: string | null;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  fulfillmentMethod: FulfillmentMethod;
  shippingZoneId: string | null;
  shippingZoneNameEn: string | null;
  shippingZoneNameAr: string | null;
  shippingFeeCents: number;
  discountType: DiscountType;
  discountValue: number;
  discountCents: number;
  discountReason: string | null;
  promoCodeId: string | null;
  promoDiscountCents: number;
  adminDiscountCents: number;
  adminDiscountType: "fixed" | "percent" | null;
  adminDiscountValue: number | null;
  subtotalCents: number;
  totalCents: number;
  language: Language;
  transactionRef: string | null;
  receiptPath: string | null;
  receiptMime: string | null;
  receiptSize: number | null;
  adminNote: string | null;
  stockRestored: boolean;
  verifiedBy: string | null;
  verifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
  items?: OrderItem[];
  userEmail: string | null;
}

export interface OrderListItem extends Omit<Order, "items"> {
  itemCount: number;
  itemsPreview: string;
}

export interface StoreSettings {
  instapayIpa: string;
  instapayPhone: string;
  supportEmail: string;
  instagramUrl: string;
  shippingFeeCents: number;
  lowStockThreshold: number;
  pickupEnabled: boolean;
  pickupLocationEn: string;
  pickupLocationAr: string;
  pickupHoursEn: string;
  pickupHoursAr: string;
  whatsappNumber: string;
  announcementEnabled: boolean;
  announcementTextEn: string;
  announcementTextAr: string;
  announcementLink: string;
  announcementStyle: "bar" | "banner" | "minimal";
  announcementBgColor: string;
  announcementTextColor: string;
  promoCodeEnabled: boolean;
}

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  language: Language;
}

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
  active: boolean;
  sessionVersion: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface BackupSnapshot {
  id: string;
  filename: string;
  path: string;
  sizeBytes: number;
  productsCount: number;
  ordersCount: number;
  usersCount: number;
  integrityCheck: string;
  verified: boolean;
  createdAt: string;
}

export interface StoreControl {
  key: string;
  value: string;
  updatedBy: string | null;
  updatedAt: string;
}

export interface CategoryEntity {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  sortOrder: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PromoCode {
  id: string;
  code: string;
  discountType: "percentage" | "fixed";
  discountValue: number;
  isActive: boolean;
  expiresAt: string | null;
  maxUses: number | null;
  usedCount: number;
  startsAt: string | null;
  minOrderCents: number;
  createdAt: string;
  updatedAt: string;
}

export interface Expense {
  id: string;
  name: string;
  valueCents: number;
  createdAt: string;
}

export interface PasswordResetToken {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: string;
  used: boolean;
  createdAt: string;
}

export interface ContactMessageRow {
  id: string;
  userId: string | null;
  name: string;
  email: string;
  message: string;
  language: Language;
  emailSent: number;
  createdAt: string;
}

export interface ActivityLogEntry {
  id: string;
  actorId: string | null;
  actorEmail: string | null;
  actorRole: string | null;
  action: string;
  detail: string;
  ipAddress: string | null;
  createdAt: string;
}

export interface ApiErrorPayload {
  error: string;
  code?: string;
  fields?: Record<string, string>;
}

export interface CartSnapshotItem {
  productId: string;
  titleEn: string;
  titleAr: string;
  priceCents: number;
  imageUrl: string;
  stock: number;
  quantity: number;
}
