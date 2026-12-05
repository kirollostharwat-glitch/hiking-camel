"use client";

import { useEffect, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Minus, Plus, ShieldCheck, ShoppingBag, Trash2, Truck } from "lucide-react";
import { useCart } from "@/components/providers/cart-provider";
import { useI18n } from "@/components/providers/language-provider";
import { useToast } from "@/components/providers/toast-provider";
import { EmptyState } from "@/components/ui/feedback";
import { cartSubtotal, resolvedTitle, resolveCartItems } from "@/lib/cart";
import { formatEGP } from "@/lib/format";
import type { Product, ShippingZone } from "@/lib/types";

export function CartView({
  products,
  shippingFeeCents,
  zones,
  pickupEnabled,
}: {
  products: Product[];
  shippingFeeCents: number;
  zones: ShippingZone[];
  pickupEnabled: boolean;
}) {
  const { t, language } = useI18n();
  const { items, setQuantity, removeItem, hydrated } = useCart();
  const { toast } = useToast();

  const resolved = useMemo(
    () => resolveCartItems(items, products, language),
    [items, products, language],
  );
  const subtotal = cartSubtotal(resolved);
  const activeCount = resolved.reduce(
    (sum, item) => (item.available ? sum + item.quantity : sum),
    0,
  );
  const shipping =
    activeCount > 0
      ? zones.length
        ? Math.min(...zones.map((zone) => zone.feeCents))
        : shippingFeeCents
      : 0;
  const total = subtotal + shipping;
  const hasUnavailable = resolved.some((item) => !item.available);

  useEffect(() => {
    for (const item of resolved) {
      if (item.available && item.stock < 10 && item.quantity > item.stock) {
        setQuantity(item.productId, Math.max(1, item.stock));
      }
    }
  }, [resolved, setQuantity]);

  const remove = (productId: string) => {
    removeItem(productId);
    toast(t("toast.removedFromCart"), "info");
  };

  if (!hydrated) {
    return (
      <div className="container-page py-16">
        <div className="mx-auto h-56 max-w-lg animate-pulse rounded-3xl bg-sand/70" />
      </div>
    );
  }

  if (!items.length) {
    return (
      <div className="container-page py-12 sm:py-16">
        <div className="mx-auto max-w-2xl text-center">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            {t("cart.title")}
          </h1>
          <p className="mt-2 text-[13.5px] text-muted">{t("cart.subtitle")}</p>
        </div>
        <div className="mx-auto mt-8 max-w-2xl">
          <EmptyState
            icon={<ShoppingBag size={24} aria-hidden />}
            title={t("cart.empty")}
            body={t("cart.emptySub")}
            action={
              <Link href="/shop" className="btn-primary">
                {t("cart.continue")}
                <ArrowRight size={16} className="rtl:-scale-x-100" aria-hidden />
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  return (
    <div className="container-page py-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            {t("cart.title")}
          </h1>
          <p className="mt-1.5 text-[13px] text-muted">{t("cart.subtitle")}</p>
        </div>
        <Link href="/shop" className="btn-ghost min-h-9 px-3.5 text-[12px]">
          {t("cart.continue")}
        </Link>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.5fr_1fr] lg:items-start">
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-olive/10 bg-sand/40 px-4 py-3">
            <span className="text-[11.5px] font-semibold uppercase tracking-wide text-muted">
              {activeCount === 1
                ? t("cart.itemsCountOne")
                : t("cart.itemsCount", { count: activeCount })}
            </span>
            <span className="text-[11.5px] text-muted">{t("cart.priceChanged")}</span>
          </div>
          <ul className="divide-y divide-olive/10">
            {resolved.map((item) => (
              <li key={item.productId} className="flex gap-3 p-3.5 sm:gap-4 sm:p-4">
                <Link
                  href={`/shop/${item.productId}`}
                  className="relative h-24 w-20 shrink-0 overflow-hidden rounded-xl border border-olive/10 bg-sand/60 sm:h-28 sm:w-24"
                >
                  <Image
                    src={item.imageUrl}
                    alt={resolvedTitle(item, language)}
                    fill
                    sizes="96px"
                    className="object-contain p-2"
                  />
                </Link>

                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        href={`/shop/${item.productId}`}
                        className="line-clamp-2 text-[13px] font-semibold leading-snug text-ink transition hover:text-camel sm:text-sm"
                      >
                        {resolvedTitle(item, language)}
                      </Link>
                      <p className="mt-1 text-[12px] text-muted">
                        {formatEGP(item.priceCents, language)} {t("common.pricePerUnit")}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => remove(item.productId)}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-red-50 hover:text-red-700"
                      aria-label={t("cart.removeItem", { name: resolvedTitle(item, language) })}
                    >
                      <Trash2 size={15} aria-hidden />
                    </button>
                  </div>

                  {!item.available ? (
                    <p className="mt-2 rounded-lg bg-red-50 px-2 py-1.5 text-[11px] font-medium text-red-700">
                      {t("errors.productUnavailable")}
                    </p>
                  ) : item.quantity > item.stock ? (
                    <p className="mt-2 rounded-lg bg-amber-50 px-2 py-1.5 text-[11px] font-medium text-amber-800">
                      {t("shop.onlyLeft", { count: item.stock })}
                    </p>
                  ) : null}

                  <div className="mt-auto flex items-end justify-between gap-2 pt-3">
                    <div className="flex items-center rounded-full border border-olive/15 bg-white">
                      <button
                        type="button"
                        onClick={() => setQuantity(item.productId, item.quantity - 1)}
                        disabled={item.quantity <= 1 || !item.available}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-olive transition hover:bg-sand disabled:opacity-35"
                        aria-label={t("common.remove")}
                      >
                        <Minus size={13} aria-hidden />
                      </button>
                      <span className="w-7 text-center text-[12px] font-bold">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => setQuantity(item.productId, item.quantity + 1)}
                        disabled={
                          !item.available ||
                          item.quantity >= Math.min(item.stock, 10)
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-full text-olive transition hover:bg-sand disabled:opacity-35"
                        aria-label={t("common.add")}
                      >
                        <Plus size={13} aria-hidden />
                      </button>
                    </div>
                    <p className="text-[14px] font-bold text-olive">
                      {formatEGP(item.priceCents * item.quantity, language)}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <aside className="lg:sticky lg:top-24">
          <div className="card p-5">
            <h2 className="font-display text-lg font-semibold text-ink">{t("cart.orderSummary")}</h2>
            <dl className="mt-4 space-y-2.5 text-[13px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">{t("common.subtotal")}</dt>
                <dd className="font-semibold text-ink">{formatEGP(subtotal, language)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-1.5 text-muted">
                  <Truck size={14} className="text-camel" aria-hidden />
                  {zones.length > 0 ? t("cart.deliveryFrom") : t("cart.delivery")}
                </dt>
                <dd className={shipping === 0 ? "font-semibold text-emerald-700" : "font-semibold text-ink"}>
                  {shipping === 0 ? t("cart.freeDelivery") : formatEGP(shipping, language)}
                </dd>
              </div>
              {zones.length > 0 || pickupEnabled ? (
                <p className="text-[10.5px] leading-relaxed text-muted/80">
                  {zones.length > 0 ? t("cart.zoneEstimate") : ""}
                  {zones.length > 0 && pickupEnabled ? " " : ""}
                  {pickupEnabled ? t("cart.pickupAvailable") : ""}
                </p>
              ) : null}
              <div className="flex items-center justify-between gap-3 border-t border-olive/10 pt-3">
                <dt className="text-[13px] font-semibold text-ink">{t("common.total")}</dt>
                <dd className="text-xl font-bold text-olive">{formatEGP(total, language)}</dd>
              </div>
            </dl>

            {hasUnavailable ? (
              <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-[11.5px] leading-relaxed text-red-700">
                {t("errors.productUnavailable")}
              </p>
            ) : null}

            <Link
              href="/checkout"
              aria-disabled={hasUnavailable}
              className={`mt-4 w-full ${hasUnavailable ? "btn-primary pointer-events-none opacity-50" : "btn-primary"}`}
            >
              {t("cart.checkout")}
              <ArrowRight size={16} className="rtl:-scale-x-100" aria-hidden />
            </Link>

            <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[10.5px] leading-relaxed text-muted">
              <ShieldCheck size={12} className="text-camel" aria-hidden />
              {t("cart.secureNote")}
            </p>
            <p className="mt-2 text-center text-[10.5px] text-muted/70">{t("cart.giftNote")}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
