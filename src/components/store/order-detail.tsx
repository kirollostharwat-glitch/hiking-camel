"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  CreditCard,
  HelpCircle,
  Mail,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { PaymentBadge, StatusBadge } from "@/components/ui/status-badge";
import { useCart } from "@/components/providers/cart-provider";
import { useI18n } from "@/components/providers/language-provider";
import { useToast } from "@/components/providers/toast-provider";
import { formatDate, formatEGP, localizedTitle } from "@/lib/format";
import { orderStatusLabel, paymentMethodLabel } from "@/lib/labels";
import { trackPurchase } from "@/components/analytics";
import type { Order, Product, StoreSettings } from "@/lib/types";

export function OrderDetail({
  order,
  products,
  settings,
  placed,
}: {
  order: Order;
  products: Product[];
  settings: StoreSettings;
  placed: boolean;
}) {
  const { t, language } = useI18n();
  const { addItem } = useCart();
  const { toast } = useToast();
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [reordered, setReordered] = useState(false);

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const itemCount = order.items?.reduce((sum, item) => sum + item.quantity, 0) ?? 0;
  const isPickup = order.fulfillmentMethod === "pickup";
  const shippingLabel = isPickup
    ? t("orders.pickupOption")
    : `${t("cart.delivery")}${order.shippingZoneNameEn ? ` · ${language === "ar" ? order.shippingZoneNameAr ?? order.shippingZoneNameEn : order.shippingZoneNameEn}` : ""}`;

  const steps = useMemo(() => {
    if (order.status === "cancelled") {
      return [
        { label: t("orders.placedOn"), state: "done" as const },
        { label: orderStatusLabel("cancelled", language), state: "failed" as const },
      ];
    }
    const rank =
      order.status === "confirmed"
        ? 1
        : order.status === "shipped"
          ? 2
          : order.status === "delivered"
            ? 3
            : 0;
    const list: { label: string; state: "done" | "current" | "upcoming" }[] = [
      { label: t("orders.placedOn"), state: "done" },
    ];
    if (order.paymentMethod === "instapay") {
      const paymentState =
        order.paymentStatus === "verified"
          ? "done"
          : order.paymentStatus === "rejected"
            ? "current"
            : "current";
      list.push({ label: orderStatusLabel("pending_payment_verification", language), state: paymentState });
    }
    list.push({ label: orderStatusLabel("confirmed", language), state: rank >= 1 ? "done" : rank === 0 ? "current" : "upcoming" });
    list.push({ label: orderStatusLabel("shipped", language), state: rank >= 2 ? "done" : rank === 1 ? "current" : "upcoming" });
    list.push({ label: orderStatusLabel("delivered", language), state: rank >= 3 ? "done" : rank === 2 ? "current" : "upcoming" });
    return list;
  }, [order.status, order.paymentMethod, order.paymentStatus, language, t]);

  const reorder = () => {
    let added = 0;
    for (const item of order.items ?? []) {
      const product = productMap.get(item.productId);
      if (!product || product.stock <= 0) continue;
      addItem(
        {
          productId: product.id,
          titleEn: product.titleEn,
          titleAr: product.titleAr,
          priceCents: product.priceCents,
          imageUrl: product.imageUrl,
          stock: product.stock,
        },
        Math.min(item.quantity, product.stock, 10),
      );
      added += 1;
    }
    if (added > 0) {
      setReordered(true);
      toast(t("toast.addedToCart"), "success");
    } else {
      toast(t("errors.productUnavailable"), "error");
    }
  };

  // Track purchase for analytics when order is first placed
  useEffect(() => {
    if (placed) {
      trackPurchase(
        order.orderNumber,
        order.items?.map((item) => ({
          productId: item.productId,
          name: localizedTitle(item, language),
          price: item.unitPriceCents / 100,
          quantity: item.quantity,
        })) ?? [],
        order.totalCents / 100
      );
    }
  }, [placed, order, language]);

  return (
    <div className="container-page py-8 sm:py-10">
      {placed ? (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-emerald-900 animate-rise">
          <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-emerald-600" aria-hidden />
          <div>
            <p className="text-[13.5px] font-semibold">{t("orders.confirmationTitle")}</p>
            <p className="mt-0.5 text-[12px] leading-relaxed text-emerald-800/80">
              {t("orders.confirmationSub")}
            </p>
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/orders" className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-muted transition hover:text-olive">
            <ArrowLeft size={13} className="rtl:-scale-x-100" aria-hidden />
            {t("orders.back")}
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl" dir="ltr">
              {order.orderNumber}
            </h1>
            <StatusBadge status={order.status} />
            <PaymentBadge status={order.paymentStatus} />
          </div>
          <p className="mt-1 text-[11.5px] text-muted">
            {t("orders.placedOn")} {formatDate(order.createdAt, language)}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <button type="button" onClick={reorder} className="btn-secondary min-h-9 px-3.5 text-[11.5px]">
            <RefreshCw size={13} aria-hidden />
            {t("orders.reorder")}
          </button>
          {reordered ? (
            <Link href="/cart" className="text-[11px] font-semibold text-camel hover:text-olive">
              {t("product.viewCart")}
            </Link>
          ) : null}
        </div>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.55fr_1fr] lg:items-start">
        <div className="space-y-4">
          <section className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-olive/10 bg-sand/30 px-4 py-3 sm:px-5">
              <h2 className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                <Package size={15} className="text-camel" aria-hidden />
                {t("orders.itemsTitle")}
              </h2>
              <span className="text-[11px] text-muted">
                {itemCount === 1
                  ? t("orders.itemCountOne")
                  : t("orders.itemCount", { count: itemCount })}
              </span>
            </div>
            <ul className="divide-y divide-olive/10">
              {order.items?.map((item) => (
                <li key={item.id} className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                  <Link
                    href={`/shop/${item.productId}`}
                    className="relative h-16 w-14 shrink-0 overflow-hidden rounded-xl border border-olive/10 bg-sand/50 sm:h-20 sm:w-16"
                  >
                    <Image src={item.imageUrl} alt={localizedTitle(item, language)} fill sizes="64px" className="object-contain p-1.5" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link href={`/shop/${item.productId}`} className="line-clamp-2 text-[12.5px] font-semibold leading-snug text-ink hover:text-camel">
                      {localizedTitle(item, language)}
                    </Link>
                    <p className="mt-1 text-[11px] text-muted">
                      {formatEGP(item.unitPriceCents, language)} × {item.quantity}
                    </p>
                  </div>
                  <p className="shrink-0 text-[12.5px] font-bold text-olive">
                    {formatEGP(item.lineTotalCents, language)}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <div className="grid gap-4 sm:grid-cols-2">
            <section className="card p-4 sm:p-5">
              <h2 className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                <Truck size={15} className="text-camel" aria-hidden />
                {t("orders.deliveryTo")}
              </h2>
              <p className="mt-3 text-[13px] font-semibold text-ink">{order.customerName}</p>
              <p className="mt-1 flex items-start gap-1.5 text-[12px] leading-relaxed text-muted">
                <MapPin size={13} className="mt-0.5 shrink-0" aria-hidden />
                {order.address}
              </p>
              <p className="mt-2 flex items-center gap-1.5 text-[12px] text-muted" dir="ltr">
                <Phone size={13} className="shrink-0" aria-hidden />
                {order.phone}
              </p>
            </section>

            <section className="card p-4 sm:p-5">
              <h2 className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                <CreditCard size={15} className="text-camel" aria-hidden />
                {t("orders.payment")}
              </h2>
              <p className="mt-3 text-[12.5px] font-semibold text-ink">
                {paymentMethodLabel(order.paymentMethod, language)}
              </p>
              <div className="mt-2">
                <PaymentBadge status={order.paymentStatus} />
              </div>
              {order.transactionRef ? (
                <p className="mt-2 text-[11px] text-muted">
                  {t("orders.transactionRef")}: <span className="font-semibold text-ink/75" dir="ltr">{order.transactionRef}</span>
                </p>
              ) : null}

              {order.paymentMethod === "instapay" ? (
                <div className="mt-3">
                  {order.receiptPath ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setReceiptOpen(true)}
                        className="group relative block h-32 w-full overflow-hidden rounded-xl border border-olive/10 bg-sand/40"
                      >
                        <Image
                          src={`/api/orders/${order.id}/receipt`}
                          alt={t("orders.paymentProof")}
                          fill
                          sizes="320px"
                          unoptimized
                          className="object-contain p-1.5 transition group-hover:scale-[1.02]"
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => setReceiptOpen(true)}
                        className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-camel hover:text-olive"
                      >
                        <ReceiptText size={12} aria-hidden />
                        {t("orders.viewReceipt")}
                      </button>
                    </>
                  ) : (
                    <p className="mt-3 text-[11px] text-muted">{t("orders.noReceipt")}</p>
                  )}
                </div>
              ) : null}

              {order.paymentStatus === "pending_verification" ? (
                <p className="mt-3 rounded-xl bg-amber-50 px-2.5 py-2 text-[10.5px] leading-relaxed text-amber-800">
                  {t("orders.instapayPendingNote")}
                </p>
              ) : null}
            </section>
          </div>

          {order.notes ? (
            <section className="card p-4 sm:p-5">
              <h2 className="text-[13px] font-semibold text-ink">{t("orders.notes")}</h2>
              <p className="mt-2 whitespace-pre-line text-[12px] leading-relaxed text-muted">{order.notes}</p>
            </section>
          ) : null}

          {order.adminNote ? (
            <section className="rounded-2xl border border-camel/25 bg-camel/[0.06] p-4 sm:p-5">
              <h2 className="text-[12px] font-semibold text-camel">{t("orders.adminNote")}</h2>
              <p className="mt-1.5 whitespace-pre-line text-[12px] leading-relaxed text-ink/75">{order.adminNote}</p>
            </section>
          ) : null}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24">
          <section className="card p-5">
            <h2 className="font-display text-lg font-semibold text-ink">{t("orders.summary")}</h2>
            <dl className="mt-3 space-y-2 text-[12.5px]">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted">{t("common.subtotal")}</dt>
                <dd className="font-semibold">{formatEGP(order.subtotalCents, language)}</dd>
              </div>
              {order.discountCents > 0 ? (
                <div className="flex items-center justify-between gap-2 text-emerald-700">
                  <dt className="text-muted">{t("orders.discount")}{order.discountReason ? ` — ${order.discountReason}` : ""}</dt>
                  <dd className="font-semibold">− {formatEGP(order.discountCents, language)}</dd>
                </div>
              ) : null}
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted">{shippingLabel}</dt>
                <dd className={order.shippingFeeCents === 0 ? "font-semibold text-emerald-700" : "font-semibold"}>
                  {order.shippingFeeCents === 0 ? t("cart.freeDelivery") : formatEGP(order.shippingFeeCents, language)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-olive/10 pt-2.5">
                <dt className="font-semibold text-ink">{t("orders.finalTotal")}</dt>
                <dd className="text-xl font-bold text-olive">{formatEGP(order.totalCents, language)}</dd>
              </div>
            </dl>
            <div className="mt-3 flex items-center gap-1.5 rounded-xl bg-sand/60 px-2.5 py-2 text-[10.5px] text-muted">
              <ShieldCheck size={12} className="text-camel" aria-hidden />
              {t("checkout.secure")}
            </div>
          </section>

          <section className="card p-5">
            <h2 className="text-[13px] font-semibold text-ink">{t("orders.timeline")}</h2>
            <ol className="mt-3 space-y-0">
              {steps.map((step, index) => {
                const done = step.state === "done";
                const failed = step.state === "failed";
                const current = step.state === "current";
                return (
                  <li key={`${step.label}-${index}`} className="relative flex gap-3 pb-4 last:pb-0">
                    {index < steps.length - 1 ? (
                      <span
                        className={`absolute start-[9px] top-4 h-full w-px ${done ? "bg-olive/25" : "bg-olive/10"}`}
                        aria-hidden
                      />
                    ) : null}
                    <span
                      className={`relative z-10 mt-0.5 flex h-[19px] w-[19px] shrink-0 items-center justify-center rounded-full ${
                        failed
                          ? "bg-red-100 text-red-700"
                          : done
                            ? "bg-olive text-cream"
                            : current
                              ? "border-2 border-camel bg-white text-camel"
                              : "border border-olive/20 bg-white text-muted/40"
                      }`}
                    >
                      {done ? (
                        <CheckCircle2 size={11} aria-hidden />
                      ) : current ? (
                        <Clock size={11} aria-hidden />
                      ) : (
                        <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
                      )}
                    </span>
                    <span className={`text-[12px] leading-[19px] ${current ? "font-semibold text-ink" : done ? "text-ink/70" : "text-muted/70"}`}>
                      {step.label}
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>

          <section className="rounded-2xl border border-olive/10 bg-sand/40 p-4">
            <h2 className="flex items-center gap-2 text-[12.5px] font-semibold text-ink">
              <HelpCircle size={14} className="text-camel" aria-hidden />
              {t("orders.needHelp")}
            </h2>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted">{t("contact.responseTime")}</p>
            <a
              href={`mailto:${settings.supportEmail}?subject=${encodeURIComponent(`Order ${order.orderNumber}`)}`}
              className="mt-2.5 inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-camel hover:text-olive"
            >
              <Mail size={13} aria-hidden />
              {t("orders.emailSupport")}
            </a>
            <a
              href={`https://wa.me/${settings.whatsappNumber || "201273648772"}?text=${encodeURIComponent(
                language === "ar"
                  ? t("orders.whatsappMessage", { orderNumber: order.orderNumber })
                  : t("orders.whatsappMessage", { orderNumber: order.orderNumber })
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-camel hover:text-olive"
            >
              <MessageCircle size={13} aria-hidden />
              {t("orders.whatsapp")}
            </a>
          </section>
        </aside>
      </div>

      <Modal
        open={receiptOpen}
        onClose={() => setReceiptOpen(false)}
        title={t("admin.receiptFor", { order: order.orderNumber })}
        description={t("orders.paymentProof")}
        size="lg"
      >
        <div className="rounded-2xl border border-olive/10 bg-sand/40 p-2">
          <Image
            src={`/api/orders/${order.id}/receipt`}
            alt={t("orders.paymentProof")}
            width={1000}
            height={1300}
            unoptimized
            className="mx-auto max-h-[68vh] w-auto rounded-xl object-contain"
          />
        </div>
        <div className="mt-3 flex items-center justify-between gap-3 text-[11px] text-muted">
          <span>{formatDate(order.createdAt, language)}</span>
          <a
            href={`/api/orders/${order.id}/receipt`}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-camel hover:text-olive"
          >
            {t("orders.viewReceipt")} ↗
          </a>
        </div>
      </Modal>
    </div>
  );
}
