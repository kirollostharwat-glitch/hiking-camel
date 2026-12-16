import { z } from "zod";
import {
  CATEGORY_VALUES,
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  PRE_ORDER_STATUSES,
} from "./constants";
import { ApiError, cleanText } from "./security";

const errorMessages = {
  required: "validation.required",
  email: "validation.email",
  password: "validation.password",
  phone: "validation.phone",
  tooLong: "validation.tooLong",
  quantity: "validation.quantity",
  price: "validation.price",
  stock: "validation.stock",
  fileRequired: "validation.fileRequired",
  fileSize: "validation.fileSize",
  fileType: "validation.fileType",
  receiptRequired: "validation.receiptRequired",
  paymentMethod: "validation.paymentMethod",
  itemsEmpty: "validation.itemsEmpty",
  title: "validation.title",
  invalid: "validation.invalid",
  invalidImage: "validation.invalidImage",
  ref: "validation.ref",
  message: "validation.message",
  invalidType: "validation.invalidType",
};

const requiredString = (max: number, min = 1) =>
  z
    .string()
    .min(min, { message: errorMessages.required })
    .max(max, { message: errorMessages.tooLong })
    .transform((value) => cleanText(value, max))
    .refine((value) => value.length >= min, { message: errorMessages.required });

const optionalString = (max: number) =>
  z
    .string()
    .max(max, { message: errorMessages.tooLong })
    .optional()
    .transform((value) => {
      if (value === undefined) return "";
      return cleanText(value, max);
    });

export function normalizeEgyptianPhone(raw: string): string | null {
  const cleaned = raw.replace(/[\s\-().]/g, "");
  // Accept 01012345678, 1012345678, 201012345678, +201012345678 and 00201012345678.
  const match = /^(?:(?:\+|00)?20|0)?(1[0125]\d{8})$/.exec(cleaned);
  if (!match) return null;
  return `0${match[1]}`;
}

const phoneSchema = z
  .string()
  .max(30, { message: errorMessages.phone })
  .transform((value, ctx) => {
    const normalized = normalizeEgyptianPhone(value);
    if (!normalized) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: errorMessages.phone });
      return z.NEVER;
    }
    return normalized;
  });

const emailSchema = z
  .string()
  .email({ message: errorMessages.email })
  .max(254, { message: errorMessages.email })
  .toLowerCase()
  .trim();

const passwordSchema = z
  .string()
  .min(8, { message: errorMessages.password })
  .max(72, { message: errorMessages.password });

const nameSchema = requiredString(80, 2);

const languageSchema = z.enum(["en", "ar"]).default("en");

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, { message: errorMessages.required }).max(72),
  language: languageSchema.optional(),
  next: z.string().max(300).optional(),
});

export const signupSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  phone: z
    .string()
    .optional()
    .transform((value, ctx) => {
      if (!value || !value.trim()) return null;
      const normalized = normalizeEgyptianPhone(value);
      if (!normalized) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: errorMessages.phone });
        return z.NEVER;
      }
      return normalized;
    }),
  language: languageSchema,
});

export const contactSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  message: requiredString(2000, 10),
  language: languageSchema,
});

const cartItemSchema = z.object({
  productId: z
    .string()
    .min(1, { message: errorMessages.required })
    .max(80, { message: errorMessages.invalid })
    .regex(/^[A-Za-z0-9_-]+$/, { message: errorMessages.invalid }),
  quantity: z
    .coerce.number()
    .int({ message: errorMessages.quantity })
    .min(1, { message: errorMessages.quantity })
    .max(10, { message: errorMessages.quantity }),
});

export const orderFieldsSchema = z
  .object({
    customerName: nameSchema,
    phone: phoneSchema,
    address: optionalString(500),
    notes: optionalString(600).transform((value) => (value.length ? value : null)),
    paymentMethod: z.enum(["cod", "instapay"], { message: errorMessages.paymentMethod }),
    fulfillmentMethod: z.enum(["delivery", "pickup"]).default("delivery"),
    shippingZoneId: optionalString(80).transform((value) => (value.length ? value : null)),
    transactionRef: optionalString(80).transform((value) => (value.length ? value : null)),
    items: z
      .array(cartItemSchema)
      .min(1, { message: errorMessages.itemsEmpty })
      .max(30, { message: errorMessages.itemsEmpty }),
    language: languageSchema,
    email: z.string().email().optional(),
    promoCode: optionalString(50).transform((value) => (value.length ? value.toUpperCase() : null)),
    discountType: z.enum(["none", "fixed", "percent"]).default("none"),
    discountValue: z.number().default(0),
    discountReason: optionalString(200).transform((value) => (value.length ? value : null)),
  })
  .superRefine((value, ctx) => {
    if (value.fulfillmentMethod === "delivery" && value.address.trim().length < 10) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["address"],
        message: errorMessages.required,
      });
    }
  });

export type OrderFields = z.infer<typeof orderFieldsSchema>;

const imageUrlSchema = z
  .string()
  .optional()
  .transform((value) => (value ?? "").trim())
  .refine(
    (value) =>
      value === "" ||
      /^\/products\/[a-z0-9-]+\.svg$/.test(value) ||
      /^\/api\/product-images\/[a-f0-9-]+\.(jpg|png|webp)$/.test(value) ||
      value === "/brand/logo-emblem.jpg",
    { message: errorMessages.invalidImage },
  );

export const productSchema = z
  .object({
    id: z.string().uuid().optional(),
    titleEn: requiredString(120).or(z.literal("")),
    titleAr: requiredString(120).or(z.literal("")),
    descriptionEn: optionalString(3000),
    descriptionAr: optionalString(3000),
    price: z.coerce.number().min(0, { message: errorMessages.price }).max(1_000_000, { message: errorMessages.price }),
    originalPrice: z.coerce.number().min(0).max(1_000_000).optional().nullable(),
    discountPrice: z.coerce.number().min(0).max(1_000_000).optional().nullable(),
    stock: z.coerce.number().int({ message: errorMessages.stock }).min(0, { message: errorMessages.stock }).max(100_000, { message: errorMessages.stock }),
    lowStockThreshold: z.coerce.number().int().min(0).max(1000).optional().nullable(),
    category: z.enum(CATEGORY_VALUES as [string, ...string[]], { message: errorMessages.required }),
    imageUrl: imageUrlSchema,
    active: z.boolean().default(true),
    preorderEnabled: z.boolean().default(false),
    specWeightEn: optionalString(200),
    specWeightAr: optionalString(200),
    specCapacityEn: optionalString(200),
    specCapacityAr: optionalString(200),
    specWaterproofEn: optionalString(200),
    specWaterproofAr: optionalString(200),
    specMaterialEn: optionalString(200),
    specMaterialAr: optionalString(200),
    specSizeNotesEn: optionalString(300),
    specSizeNotesAr: optionalString(300),
  })
  .refine((value) => Boolean(value.titleEn || value.titleAr), {
    message: errorMessages.title,
    path: ["titleEn"],
  });

export const settingsSchema = z.object({
  instapayIpa: requiredString(120, 3).refine((value) => !/\s/.test(value), { message: errorMessages.invalid }),
  instapayPhone: phoneSchema,
  supportEmail: emailSchema,
  instagramUrl: z
    .string()
    .max(200, { message: errorMessages.tooLong })
    .refine((value) => /^https:\/\/instagram\.com\/[A-Za-z0-9._]{1,60}\/?$/.test(value), { message: errorMessages.invalid }),
  shippingFee: z.coerce.number().min(0, { message: errorMessages.price }).max(1000, { message: errorMessages.price }),
  lowStockThreshold: z.coerce.number().int().min(0).max(1000),
  pickupEnabled: z.boolean().default(true),
  pickupLocationEn: requiredString(300, 3),
  pickupLocationAr: requiredString(300, 3),
  pickupHoursEn: requiredString(200, 3),
  pickupHoursAr: requiredString(200, 3),
  whatsappNumber: z.string().trim().max(30).optional().transform((value) => {
    if (!value) return "";
    const cleaned = value.replace(/[\s\-().+]/g, "");
    // Accept 201273648772, +201273648772, 00201273648772, 01273648772
    if (/^(?:(?:\+|00)?20|0)?1[0125]\d{8}$/.test(cleaned)) {
      // Return normalized with country code but no +/00
      const match = /^(?:(?:\+|00)?20|0)?(1[0125]\d{8})$/.exec(cleaned);
      return match ? `20${match[1]}` : "";
    }
    return "";
  }),
  announcementEnabled: z.boolean().default(false),
  announcementTextEn: z.string().max(300).optional().default(""),
  announcementTextAr: z.string().max(300).optional().default(""),
  announcementLink: z.string().max(300).optional().default(""),
  announcementStyle: z.enum(["bar", "banner", "minimal"]).default("bar"),
  announcementBgColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#4A6B3A"),
  announcementTextColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#F5F0E1"),
  promoCodeEnabled: z.boolean().default(false),
});

export const categorySchema = z.object({
  slug: z
    .string()
    .min(2, { message: errorMessages.required })
    .max(80, { message: errorMessages.tooLong })
    .regex(/^[a-z0-9-]+$/, { message: "validation.invalid" })
    .transform((value) => value.toLowerCase()),
  nameEn: requiredString(120, 2),
  nameAr: requiredString(120, 2),
  descriptionEn: optionalString(1000),
  descriptionAr: optionalString(1000),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  active: z.boolean().default(true),
});

export const promoCodeSchema = z.object({
  code: z
    .string()
    .min(2, { message: errorMessages.required })
    .max(30, { message: errorMessages.tooLong })
    .regex(/^[A-Z0-9_-]+$/, { message: "validation.invalid" })
    .transform((value) => value.toUpperCase()),
  discountType: z.enum(["percentage", "fixed"], { message: errorMessages.required }),
  discountValue: z.coerce.number().int().min(1, { message: errorMessages.required }).max(1_000_000),
  isActive: z.boolean().default(true),
  expiresAt: z.string().datetime({ offset: true }).optional().nullable(),
  maxUses: z.coerce.number().int().min(1).max(1_000_000).optional().nullable(),
});

export const shippingZoneSchema = z.object({
  nameEn: requiredString(80, 2),
  nameAr: requiredString(80, 2),
  fee: z.coerce.number().min(0, { message: errorMessages.price }).max(1000, { message: errorMessages.price }),
  active: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
});

export const preOrderSchema = z
  .object({
    kind: z.enum(["product", "custom"]).default("custom"),
    productId: optionalString(80).transform((value) => (value.length ? value : null)),
    customerName: nameSchema,
    phone: phoneSchema,
    email: emailSchema,
    details: requiredString(2000, 10),
    budget: z.coerce.number().min(0, { message: errorMessages.price }).max(1_000_000, { message: errorMessages.price }).optional(),
    language: languageSchema,
  })
  .superRefine((value, ctx) => {
    if (value.kind === "product" && !value.productId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["productId"],
        message: errorMessages.required,
      });
    }
  });

export const adminPreOrderActionSchema = z.object({
  status: z.enum(PRE_ORDER_STATUSES as [string, ...string[]]),
  note: optionalString(500).transform((value) => (value.length ? value : null)),
});

const adminOrderEditBaseSchema = z.object({
  action: z.literal("edit"),
  customerName: nameSchema,
  phone: phoneSchema,
  address: optionalString(500),
  notes: optionalString(600).transform((value) => (value.length ? value : null)),
  adminNote: optionalString(500).transform((value) => (value.length ? value : null)),
  items: z
    .array(cartItemSchema)
    .min(1, { message: errorMessages.itemsEmpty })
    .max(30, { message: errorMessages.itemsEmpty }),
  fulfillmentMethod: z.enum(["delivery", "pickup"]),
  shippingZoneId: optionalString(80).transform((value) => (value.length ? value : null)),
  paymentMethod: z.enum(["cod", "instapay"]),
  paymentStatus: z.enum(PAYMENT_STATUSES as [string, ...string[]]),
  status: z.enum(ORDER_STATUSES as [string, ...string[]]),
  discountType: z.enum(["none", "fixed", "percent"]).default("none"),
  discountValue: z.coerce.number().min(0, { message: errorMessages.price }).max(1_000_000, { message: errorMessages.price }).default(0),
  discountReason: optionalString(300).transform((value) => (value.length ? value : null)),
  adminDiscountType: z.enum(["fixed", "percent"]).optional().nullable(),
  adminDiscountValue: z.coerce.number().min(0, { message: errorMessages.price }).max(1_000_000, { message: errorMessages.price }).optional().nullable(),
});

export type OrderEditFields = z.infer<typeof adminOrderEditBaseSchema>;
export type PreOrderFields = z.infer<typeof preOrderSchema>;

export const adminOrderActionSchema = z
  .discriminatedUnion("action", [
    z.object({
      action: z.literal("verify_payment"),
      note: optionalString(500),
    }),
    z.object({
      action: z.literal("reject_payment"),
      note: optionalString(500),
    }),
    z.object({
      action: z.literal("update_status"),
      status: z.enum(ORDER_STATUSES as [string, ...string[]]),
    }),
    adminOrderEditBaseSchema,
  ])
  .superRefine((value, ctx) => {
    if (value.action !== "edit") return;
    if (value.fulfillmentMethod === "delivery" && value.address.trim().length < 10) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["address"],
        message: errorMessages.required,
      });
    }
    if (value.discountType === "percent" && value.discountValue > 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["discountValue"],
        message: errorMessages.price,
      });
    }
  });

export const chatSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: requiredString(1000, 1),
      }),
    )
    .min(1, { message: errorMessages.required })
    .max(12, { message: errorMessages.tooLong }),
  language: languageSchema,
});

export const preferencesSchema = z.object({
  language: languageSchema,
});

export const contactEmailSchemaLog = emailSchema;

export const adminTeamCreateSchema = z.object({
  email: emailSchema,
  name: requiredString(80, 2),
  password: z.string().min(8, { message: errorMessages.password }).max(72, { message: errorMessages.password }),
  role: z.enum(["owner", "manager", "orders_only"], { message: errorMessages.required }),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: errorMessages.password,
  path: ["confirmPassword"],
});

export type AdminTeamCreateInput = z.infer<typeof adminTeamCreateSchema>;

export const adminTeamUpdateSchema = z.object({
  name: requiredString(80, 2).optional(),
  role: z.enum(["manager", "orders_only"]).optional(), // owner cannot be changed
  active: z.boolean().optional(),
  password: z.string().min(8, { message: errorMessages.password }).max(72, { message: errorMessages.password }).optional(),
  confirmPassword: z.string().optional(),
}).refine((data) => !data.password || data.password === data.confirmPassword, {
  message: errorMessages.password,
  path: ["confirmPassword"],
});

export type AdminTeamUpdateInput = z.infer<typeof adminTeamUpdateSchema>;

export type ProductInput = z.infer<typeof productSchema>;

export function validate<S extends z.ZodTypeAny>(schema: S, data: unknown): z.infer<S> {
  const result = schema.safeParse(data);
  if (result.success) return result.data;

  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const path = issue.path.length ? issue.path.join(".") : "form";
    if (!fields[path]) {
      fields[path] = issue.message.startsWith("validation.") ? issue.message : "validation.invalid";
    }
  }
  throw new ApiError(400, "errors.invalidRequest", { fields });
}

export function zodFieldErrors(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const path = issue.path.length ? issue.path.join(".") : "form";
    if (!fields[path]) {
      fields[path] = issue.message.startsWith("validation.") ? issue.message : "validation.invalid";
    }
  }
  return fields;
}