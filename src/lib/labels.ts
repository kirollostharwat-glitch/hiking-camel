import type {
  CategorySlug,
  FulfillmentMethod,
  Language,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  PreOrderStatus,
} from "./types";

export const ORDER_STATUS_LABELS: Record<OrderStatus, { en: string; ar: string }> = {
  pending_confirmation: { en: "Pending confirmation", ar: "بانتظار التأكيد" },
  pending_payment_verification: {
    en: "Pending payment verification",
    ar: "بانتظار مراجعة الدفع",
  },
  confirmed: { en: "Confirmed", ar: "تم التأكيد" },
  shipped: { en: "Shipped", ar: "تم الشحن" },
  delivered: { en: "Delivered", ar: "تم التوصيل" },
  cancelled: { en: "Cancelled", ar: "ملغي" },
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, { en: string; ar: string }> = {
  cod_unpaid: { en: "Cash on delivery — unpaid", ar: "الدفع عند الاستلام — غير مدفوع" },
  pending_verification: { en: "Pending verification", ar: "بانتظار التحقق" },
  verified: { en: "Verified", ar: "تم التحقق" },
  rejected: { en: "Rejected", ar: "مرفوض" },
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, { en: string; ar: string }> = {
  cod: { en: "Cash on delivery", ar: "الدفع عند الاستلام" },
  instapay: { en: "InstaPay transfer", ar: "تحويل إنستاباي" },
};

export const FULFILLMENT_METHOD_LABELS: Record<FulfillmentMethod, { en: string; ar: string }> = {
  delivery: { en: "Delivery", ar: "توصيل" },
  pickup: { en: "Store pickup", ar: "استلام من المتجر" },
};

export const PRE_ORDER_STATUS_LABELS: Record<PreOrderStatus, { en: string; ar: string }> = {
  submitted: { en: "Submitted", ar: "تم الإرسال" },
  reviewing: { en: "Reviewing", ar: "قيد المراجعة" },
  quoted: { en: "Quote sent", ar: "تم إرسال عرض السعر" },
  confirmed: { en: "Confirmed", ar: "تم التأكيد" },
  fulfilled: { en: "Fulfilled", ar: "تم التنفيذ" },
  cancelled: { en: "Cancelled", ar: "ملغي" },
};

export const CATEGORY_LABELS: Record<CategorySlug, { en: string; ar: string }> = {
  packs: { en: "Backpacks", ar: "حقائب الظهر" },
  shelter: { en: "Tents & Shelter", ar: "الخيام والمبيت" },
  footwear: { en: "Footwear", ar: "أحذية المشي" },
  apparel: { en: "Apparel", ar: "الملابس" },
  hydration: { en: "Hydration", ar: "المياه والترطيب" },
  accessories: { en: "Accessories", ar: "الإكسسوارات" },
  camp: { en: "Camp Kitchen", ar: "أدوات المخيم" },
};

export function labelFor<T extends { en: string; ar: string }>(
  label: T | undefined,
  language: Language,
): string {
  if (!label) return "";
  return language === "ar" ? label.ar : label.en;
}

export function orderStatusLabel(status: OrderStatus, language: Language): string {
  return labelFor(ORDER_STATUS_LABELS[status], language);
}

export function paymentStatusLabel(status: PaymentStatus, language: Language): string {
  return labelFor(PAYMENT_STATUS_LABELS[status], language);
}

export function paymentMethodLabel(method: PaymentMethod, language: Language): string {
  return labelFor(PAYMENT_METHOD_LABELS[method], language);
}

export function fulfillmentMethodLabel(method: FulfillmentMethod, language: Language): string {
  return labelFor(FULFILLMENT_METHOD_LABELS[method], language);
}

export function preOrderStatusLabel(status: PreOrderStatus, language: Language): string {
  return labelFor(PRE_ORDER_STATUS_LABELS[status], language);
}

export function categoryLabel(category: CategorySlug | string, language: Language): string {
  // Normalize legacy "tents" to canonical "shelter"
  const normalizedCategory = category === "tents" ? "shelter" : category;
  const label = CATEGORY_LABELS[normalizedCategory as CategorySlug];
  return label ? labelFor(label, language) : normalizedCategory;
}
