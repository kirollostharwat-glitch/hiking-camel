"use client";

import Link from "next/link";
import { ArrowRight, Package, ReceiptText } from "lucide-react";
import { EmptyState } from "@/components/ui/feedback";
import { PaymentBadge, StatusBadge } from "@/components/ui/status-badge";
import { useI18n } from "@/components/providers/language-provider";
import { formatDateShort, formatEGP } from "@/lib/format";
import { paymentMethodLabel } from "@/lib/labels";
import type { OrderListItem } from "@/lib/types";

export function OrdersList({ orders }: { orders: OrderListItem[] }) {
  const { t, language } = useI18n();

  return (
    <div className="container-page py-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            {t("orders.title")}
          </h1>
          <p className="mt-1.5 text-[13px] text-muted">{t("orders.subtitle")}</p>
        </div>
        <Link href="/shop" className="btn-ghost min-h-9 px-3.5 text-[12px]">
          {t("cart.continue")}
        </Link>
      </div>

      {orders.length === 0 ? (
        <div className="mx-auto mt-8 max-w-2xl">
          <EmptyState
            icon={<Package size={24} aria-hidden />}
            title={t("orders.empty")}
            body={t("orders.emptySub")}
            action={
              <Link href="/shop" className="btn-primary">
                {t("orders.browse")}
                <ArrowRight size={16} className="rtl:-scale-x-100" aria-hidden />
              </Link>
            }
          />
        </div>
      ) : (
        <div className="mt-6 grid gap-3.5">
          {orders.map((order) => (
            <article key={order.id} className="card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-olive/10 bg-sand/30 px-4 py-3 sm:px-5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <p className="text-[12.5px] font-bold text-ink" dir="ltr">{order.orderNumber}</p>
                  <span className="text-[11px] text-muted">
                    {t("orders.placedOn")} {formatDateShort(order.createdAt, language)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusBadge status={order.status} />
                  <PaymentBadge status={order.paymentStatus} />
                </div>
              </div>

              <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <div className="min-w-0">
                  <p className="line-clamp-2 text-[13px] font-medium leading-relaxed text-ink/80">
                    {order.itemsPreview || t("common.noResults")}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
                    <span>
                      {order.itemCount === 1
                        ? t("orders.itemCountOne")
                        : t("orders.itemCount", { count: order.itemCount })}
                    </span>
                    <span aria-hidden>·</span>
                    <span className="inline-flex items-center gap-1">
                      <ReceiptText size={12} className="text-camel" aria-hidden />
                      {paymentMethodLabel(order.paymentMethod, language)}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                  <div className="text-end">
                    <p className="text-[9.5px] uppercase tracking-wide text-muted">{t("orders.total")}</p>
                    <p className="text-[15px] font-bold text-olive">{formatEGP(order.totalCents, language)}</p>
                  </div>
                  <Link href={`/orders/${order.id}`} className="btn-secondary min-h-9 px-3.5 text-[11.5px]">
                    {t("orders.view")}
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <p className="mt-6 text-center text-[11px] text-muted">{t("orders.shippingNote")}</p>
    </div>
  );
}
