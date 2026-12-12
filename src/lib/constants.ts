import type {
  CategorySlug,
  DiscountType,
  FulfillmentMethod,
  Language,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  PreOrderStatus,
  Role,
} from "./types";

export const BRAND = {
  nameEn: "Hiking Camel",
  nameAr: "هايكينج كامل",
  taglineEn: "Gear for Every Adventure",
  taglineAr: "عتاد لكل مغامرة",
  instagramHandle: "@hikingcameleg",
  instagramUrl: "https://instagram.com/hikingcameleg",
  supportEmail: "hikingcameleg@gmail.com",
  defaultInstapayIpa: "armondayman@instapay",
  defaultInstapayPhone: "01273648772",
} as const;

export const CATEGORIES: {
  value: CategorySlug;
  en: string;
  ar: string;
}[] = [
  { value: "packs", en: "Backpacks", ar: "حقائب الظهر" },
  { value: "shelter", en: "Tents & Shelter", ar: "الخيام والمبيت" },
  { value: "footwear", en: "Footwear", ar: "أحذية المشي" },
  { value: "apparel", en: "Apparel", ar: "الملابس" },
  { value: "hydration", en: "Hydration", ar: "المياه والترطيب" },
  { value: "accessories", en: "Accessories", ar: "الإكسسوارات" },
  { value: "camp", en: "Camp Kitchen", ar: "أدوات المخيم" },
];

export const CATEGORY_VALUES = CATEGORIES.map((category) => category.value) as [
  CategorySlug,
  ...CategorySlug[],
];

export const ORDER_STATUSES: OrderStatus[] = [
  "pending_confirmation",
  "pending_payment_verification",
  "confirmed",
  "shipped",
  "delivered",
  "cancelled",
];

export const ACTIVE_ORDER_STATUSES: OrderStatus[] = [
  "pending_confirmation",
  "pending_payment_verification",
  "confirmed",
  "shipped",
  "delivered",
];

export const PAYMENT_STATUSES: PaymentStatus[] = [
  "cod_unpaid",
  "pending_verification",
  "verified",
  "rejected",
];

export const PAYMENT_METHODS: PaymentMethod[] = ["cod", "instapay"];
export const FULFILLMENT_METHODS: FulfillmentMethod[] = ["delivery", "pickup"];
export const DISCOUNT_TYPES: DiscountType[] = ["none", "fixed", "percent"];
export const PRE_ORDER_STATUSES: PreOrderStatus[] = [
  "submitted",
  "reviewing",
  "quoted",
  "confirmed",
  "fulfilled",
  "cancelled",
];
export const ROLES: Role[] = ["client", "admin"];

export const FILE_LIMITS = {
  receiptBytes: 5 * 1024 * 1024,
  productImageBytes: 5 * 1024 * 1024,
  allowedImageMimes: ["image/jpeg", "image/png", "image/webp"] as const,
};

export const RATE_LIMITS = {
  login: { points: 12, windowMs: 15 * 60_000 },
  signup: { points: 6, windowMs: 60 * 60_000 },
  order: { points: 12, windowMs: 60 * 60_000 },
  preorder: { points: 10, windowMs: 60 * 60_000 },
  upload: { points: 30, windowMs: 60 * 60_000 },
  chat: { points: 25, windowMs: 10 * 60_000 },
  contact: { points: 5, windowMs: 60 * 60_000 },
  adminMutation: { points: 120, windowMs: 60 * 60_000 },
} as const;

export const AI_LIMITS = {
  maxMessages: 12,
  maxMessageChars: 1000,
  maxInventoryChars: 7000,
  maxReplyTokens: 500,
  timeoutMs: 20_000,
};

export const SESSION_COOKIE = "hc_session";
export const LANGUAGE_COOKIE = "hc_lang";
export const SESSION_DAYS = 7;

export const LANGUAGES: Language[] = ["en", "ar"];

export const ORDER_NUMBER_PREFIX = "HC";
