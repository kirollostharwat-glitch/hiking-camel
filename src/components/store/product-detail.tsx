"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Minus,
  Plus,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from "lucide-react";
import { ProductCard } from "@/components/store/product-card";
import { useCart } from "@/components/providers/cart-provider";
import { useI18n } from "@/components/providers/language-provider";
import { useToast } from "@/components/providers/toast-provider";
import { categoryLabel } from "@/lib/labels";
import { formatEGP, localizedDescription, localizedTitle } from "@/lib/format";
import { trackViewContent, trackAddToCart } from "@/components/analytics";
import type { Product, StoreSettings } from "@/lib/types";

export function ProductDetail({
  product,
  related,
  settings,
}: {
  product: Product;
  related: Product[];
  settings: StoreSettings;
}) {
  const { t, language } = useI18n();
  const { addItem } = useCart();
  const { toast } = useToast();
  const router = useRouter();
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [openDelivery, setOpenDelivery] = useState(true);
  const [openPayment, setOpenPayment] = useState(false);

  const title = localizedTitle(product, language);
  const description = localizedDescription(product, language);
  const out = product.stock <= 0;
  const cap = Math.max(1, Math.min(product.stock, 10));

  const cartSnapshot = useMemo(
    () => ({
      productId: product.id,
      titleEn: product.titleEn,
      titleAr: product.titleAr,
      priceCents: product.priceCents,
      imageUrl: product.imageUrl,
      stock: product.stock,
    }),
    [product],
  );

  // Track product view for analytics
  useEffect(() => {
    trackViewContent(product.id, title, product.priceCents / 100);
  }, [product.id, title, product.priceCents]);

  const add = () => {
    if (out) return;
    addItem(cartSnapshot, quantity);
    trackAddToCart(product.id, title, product.priceCents / 100, quantity);
    setAdded(true);
    toast(t("toast.addedToCart"), "success");
    window.setTimeout(() => setAdded(false), 4000);
  };

  const buyNow = () => {
    if (out) return;
    addItem(cartSnapshot, quantity);
    router.push("/checkout");
  };

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title, text: description.slice(0, 140), url });
        return;
      }
    } catch {
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      toast(t("product.shareCopied"), "success");
    } catch {
      toast(t("common.copyFailed"), "error");
    }
  };

  return (
    <div className="container-page pb-4 pt-5 sm:pt-8">
      <nav className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-muted" aria-label="Breadcrumb">
        <Link href="/shop" className="inline-flex items-center gap-1 transition hover:text-olive">
          <ArrowLeft size={13} className="rtl:-scale-x-100" aria-hidden />
          {t("product.breadcrumbShop")}
        </Link>
        <span aria-hidden>/</span>
        <span className="text-ink/60">{categoryLabel(product.category, language)}</span>
        <span aria-hidden>/</span>
        <span className="line-clamp-1 max-w-[55vw] text-ink/80">{title}</span>
      </nav>

      <div className="mt-5 grid gap-7 lg:grid-cols-[1.02fr_0.98fr] lg:gap-12">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <div className="relative mx-auto aspect-square w-full max-w-[28rem] overflow-hidden rounded-[2rem] border border-olive/10 bg-[radial-gradient(circle_at_50%_42%,#FBF8F1_0%,#EFE9DB_65%,#E8DFCB_100%)] shadow-card lg:max-w-none">
            <Image
              src={product.imageUrl}
              alt={title}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-contain p-8 sm:p-12"
            />
            <div className="absolute inset-x-4 top-4 flex items-start justify-between gap-2">
              <span className="rounded-full border border-olive/10 bg-white/85 px-3 py-1.5 text-[10.5px] font-bold uppercase tracking-wide text-camel backdrop-blur">
                {categoryLabel(product.category, language)}
              </span>
              {product.stock > 0 && product.stock <= 3 ? (
                <span className="rounded-full bg-camel px-3 py-1.5 text-[10.5px] font-semibold text-cream">
                  {t("shop.onlyLeft", { count: product.stock })}
                </span>
              ) : null}
            </div>
            <div className="absolute bottom-4 start-4 flex h-11 w-11 items-center justify-center rounded-full border border-olive/10 bg-white/65 p-1 backdrop-blur">
              <Image src="/brand/logo-emblem.jpg" alt="" width={44} height={44} className="h-full w-full object-cover" />
            </div>
          </div>
          <p className="mt-3 hidden text-center text-[10.5px] text-muted/60 lg:block">
            {t("brand.handle")} · Hiking Camel
          </p>
        </div>

        <div className="min-w-0">
          <p className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-camel">
            Hiking Camel · {t("shop.trustInstagramSub")}
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold leading-[1.08] tracking-tight text-ink text-balance sm:text-[2.6rem]">
            {title}
          </h1>

          <div className="mt-4 flex flex-wrap items-end gap-x-4 gap-y-2">
            <p className="text-2xl font-bold tracking-tight text-olive sm:text-[1.75rem]">
              {formatEGP(product.priceCents, language)}
            </p>
            {settings.shippingFeeCents === 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-olive/8 px-2.5 py-1 text-[10.5px] font-semibold text-olive">
                <Truck size={12} aria-hidden />
                {t("common.free")} {t("cart.delivery").toLowerCase()}
              </span>
            ) : (
              <span className="text-[11.5px] text-muted">
                + {formatEGP(settings.shippingFeeCents, language)} {t("cart.delivery").toLowerCase()}
              </span>
            )}
          </div>

          <div className="mt-3 flex items-center gap-2 text-[12.5px]">
            {out ? (
              <span className="font-semibold text-red-700">{t("common.outOfStock")}</span>
            ) : (
              <>
                <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden />
                <span className="font-medium text-emerald-800">
                  {t("product.stockLeft", { count: product.stock })}
                </span>
              </>
            )}
          </div>

          <p className="mt-5 whitespace-pre-line text-[14px] leading-[1.75] text-ink/70">
            {description || t("common.notAvailable")}
          </p>

          <div className="mt-6 rounded-2xl border border-olive/10 bg-white/65 p-4">
            {out ? (
              <p className="text-[12.5px] leading-relaxed text-muted">{t("product.outOfStockNote")}</p>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center rounded-full border border-olive/15 bg-white">
                    <button
                      type="button"
                      onClick={() => setQuantity((value) => Math.max(1, value - 1))}
                      disabled={quantity <= 1}
                      className="flex h-10 w-10 items-center justify-center rounded-full text-olive transition hover:bg-sand disabled:opacity-35"
                      aria-label={t("common.remove")}
                    >
                      <Minus size={15} aria-hidden />
                    </button>
                    <span className="w-8 text-center text-sm font-bold" aria-live="polite">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((value) => Math.min(cap, value + 1))}
                      disabled={quantity >= cap}
                      className="flex h-10 w-10 items-center justify-center rounded-full text-olive transition hover:bg-sand disabled:opacity-35"
                      aria-label={t("common.add")}
                    >
                      <Plus size={15} aria-hidden />
                    </button>
                  </div>
                  <p className="text-[11px] text-muted">{t("product.maxQty", { count: cap })}</p>
                </div>

                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <button type="button" onClick={add} className="btn-primary min-h-12 flex-1">
                    <ShoppingBag size={17} aria-hidden />
                    {t("product.addToCart")}
                  </button>
                  <button type="button" onClick={buyNow} className="btn-camel min-h-12 flex-1">
                    {t("product.buyNow")}
                  </button>
                </div>

                <div className="mt-3 flex items-center justify-between gap-3">
                  <p className={`text-[11.5px] ${added ? "font-semibold text-emerald-700" : "text-muted"}`} aria-live="polite">
                    {added ? (
                      <span className="inline-flex items-center gap-1">
                        <Check size={13} aria-hidden />
                        {t("product.added")}
                      </span>
                    ) : (
                      t("checkout.codNote")
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={share}
                    className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-olive transition hover:text-camel"
                  >
                    <Share2 size={14} aria-hidden />
                    {t("product.share")}
                  </button>
                </div>
              </>
            )}
          </div>

          <div className="mt-4 divide-y divide-olive/10 rounded-2xl border border-olive/10 bg-white/50">
            <div>
              <button
                type="button"
                onClick={() => setOpenDelivery((value) => !value)}
                aria-expanded={openDelivery}
                className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-start"
              >
                <span className="flex items-center gap-2 text-[12.5px] font-semibold text-ink">
                  <Truck size={16} className="text-camel" aria-hidden />
                  {t("product.deliveryTitle")}
                </span>
                {openDelivery ? <ChevronUp size={15} className="text-muted" /> : <ChevronDown size={15} className="text-muted" />}
              </button>
              {openDelivery ? (
                <p className="px-4 pb-4 text-[12px] leading-relaxed text-muted">
                  {t("product.deliveryBody")}
                  {settings.shippingFeeCents > 0
                    ? ` ${t("cart.delivery")}: ${formatEGP(settings.shippingFeeCents, language)}.`
                    : ""}
                </p>
              ) : null}
            </div>
            <div>
              <button
                type="button"
                onClick={() => setOpenPayment((value) => !value)}
                aria-expanded={openPayment}
                className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-start"
              >
                <span className="flex items-center gap-2 text-[12.5px] font-semibold text-ink">
                  <ShieldCheck size={16} className="text-camel" aria-hidden />
                  {t("product.paymentTitle")}
                </span>
                {openPayment ? <ChevronUp size={15} className="text-muted" /> : <ChevronDown size={15} className="text-muted" />}
              </button>
              {openPayment ? (
                <p className="px-4 pb-4 text-[12px] leading-relaxed text-muted">{t("product.paymentBody")}</p>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {(product.specWeightEn || product.specWeightAr || product.specCapacityEn || product.specCapacityAr ||
        product.specWaterproofEn || product.specWaterproofAr || product.specMaterialEn || product.specMaterialAr ||
        product.specSizeNotesEn || product.specSizeNotesAr) ? (
        <section className="mt-10 border-t border-olive/10 pt-8" dir={language === "ar" ? "rtl" : "ltr"}>
          <h2 className="font-display text-xl font-semibold text-ink">{t("product.specifications")}</h2>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            {product.specWeightEn || product.specWeightAr ? (
              <>
                <dt className="text-[12.5px] font-semibold text-ink/70">{t("product.specWeight")}</dt>
                <dd className="text-[13px] text-ink">
                  {language === "ar" ? product.specWeightAr : product.specWeightEn}
                </dd>
              </>
            ) : null}
            {product.specCapacityEn || product.specCapacityAr ? (
              <>
                <dt className="text-[12.5px] font-semibold text-ink/70">{t("product.specCapacity")}</dt>
                <dd className="text-[13px] text-ink">
                  {language === "ar" ? product.specCapacityAr : product.specCapacityEn}
                </dd>
              </>
            ) : null}
            {product.specWaterproofEn || product.specWaterproofAr ? (
              <>
                <dt className="text-[12.5px] font-semibold text-ink/70">{t("product.specWaterproof")}</dt>
                <dd className="text-[13px] text-ink">
                  {language === "ar" ? product.specWaterproofAr : product.specWaterproofEn}
                </dd>
              </>
            ) : null}
            {product.specMaterialEn || product.specMaterialAr ? (
              <>
                <dt className="text-[12.5px] font-semibold text-ink/70">{t("product.specMaterial")}</dt>
                <dd className="text-[13px] text-ink">
                  {language === "ar" ? product.specMaterialAr : product.specMaterialEn}
                </dd>
              </>
            ) : null}
            {product.specSizeNotesEn || product.specSizeNotesAr ? (
              <>
                <dt className="text-[12.5px] font-semibold text-ink/70">{t("product.specSizeNotes")}</dt>
                <dd className="text-[13px] text-ink">
                  {language === "ar" ? product.specSizeNotesAr : product.specSizeNotesEn}
                </dd>
              </>
            ) : null}
          </dl>
        </section>
      ) : null}

      {related.length ? (
        <section className="mt-14 border-t border-olive/10 pt-10">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="eyebrow">{categoryLabel(product.category, language)}</p>
              <h2 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-ink">
                {t("product.related")}
              </h2>
            </div>
            <Link href="/shop" className="text-[12px] font-semibold text-camel transition hover:text-olive">
              {t("common.viewAll")}
            </Link>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
