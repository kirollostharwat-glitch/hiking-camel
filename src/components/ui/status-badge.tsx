"use client";

import { useI18n } from "@/components/providers/language-provider";
import {
  orderStatusLabel,
  paymentStatusLabel,
} from "@/lib/labels";
import type { OrderStatus, PaymentStatus } from "@/lib/types";

const ORDER_TONES: Record<OrderStatus, string> = {
  pending_confirmation: "border-amber-300/60 bg-amber-50 text-amber-900",
  pending_payment_verification: "border-amber-300/60 bg-amber-50 text-amber-900",
  confirmed: "border-olive/20 bg-olive/10 text-olive-deep",
  shipped: "border-sky-300/60 bg-sky-50 text-sky-900",
  delivered: "border-emerald-300/60 bg-emerald-50 text-emerald-900",
  cancelled: "border-red-300/60 bg-red-50 text-red-800",
};

const PAYMENT_TONES: Record<PaymentStatus, string> = {
  cod_unpaid: "border-stone-300/70 bg-stone-50 text-stone-700",
  pending_verification: "border-amber-300/60 bg-amber-50 text-amber-900",
  verified: "border-emerald-300/60 bg-emerald-50 text-emerald-900",
  rejected: "border-red-300/60 bg-red-50 text-red-800",
};

const DOT_TONES: Record<OrderStatus, string> = {
  pending_confirmation: "bg-amber-500",
  pending_payment_verification: "bg-amber-500",
  confirmed: "bg-olive",
  shipped: "bg-sky-600",
  delivered: "bg-emerald-600",
  cancelled: "bg-red-600",
};

export function StatusBadge({
  status,
  className = "",
}: {
  status: OrderStatus;
  className?: string;
}) {
  const { language } = useI18n();
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11.5px] font-semibold ${ORDER_TONES[status] ?? ORDER_TONES.pending_confirmation} ${className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${DOT_TONES[status] ?? "bg-amber-500"}`} aria-hidden />
      {orderStatusLabel(status, language)}
    </span>
  );
}

export function PaymentBadge({
  status,
  className = "",
}: {
  status: PaymentStatus;
  className?: string;
}) {
  const { language } = useI18n();
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-1 text-[11.5px] font-semibold ${PAYMENT_TONES[status] ?? PAYMENT_TONES.cod_unpaid} ${className}`}
    >
      {paymentStatusLabel(status, language)}
    </span>
  );
}

export function Badge({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "olive" | "camel" | "red";
}) {
  const tones = {
    neutral: "border-olive/12 bg-sand/80 text-ink/70",
    olive: "border-olive/20 bg-olive/10 text-olive-deep",
    camel: "border-camel/25 bg-camel/10 text-camel",
    red: "border-red-200 bg-red-50 text-red-700",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${tones[tone]}`}
    >
      {children}
    </span>
  );
}
