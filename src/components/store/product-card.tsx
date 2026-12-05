"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Plus, ShoppingBag } from "lucide-react";
import { useCart } from "@/components/providers/cart-provider";
import { useI18n } from "@/components/providers/language-provider";
import { useToast } from "@/components/providers/toast-provider";
import { categoryLabel } from "@/lib/labels";
import { formatEGP, localizedTitle } from "@/lib/format";
import type { Product } from "@/lib/types";

export function ProductCard({ product }: { product: Product }) {
  const { t, language } = useI18n();
  const { addItem } = useCart();
  const { toast } = useToast();
  const title = localizedTitle(product, language);
  const out = product.stock <= 0;
  const low = product.stock > 0 && product.stock <= 3;
  const [imageLoaded, setImageLoaded] = useState(false);

  const add = () => {
    if (out) return;
    addItem(
      {
        productId: product.id,
        titleEn: product.titleEn,
        titleAr: product.titleAr,
        priceCents: product.priceCents,
        imageUrl: product.imageUrl,
        stock: product.stock,
      },
      1,
    );
    toast(t("toast.addedToCart"), "success");
  };

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[1.5rem] border border-olive/10 bg-white/75 shadow-[0_18px_40px_-32px_rgba(30,36,24,0.4)] transition hover:-translate-y-0.5 hover:border-olive/20 hover:shadow-card">
      <Link
        href={`/shop/${product.id}`}
        className="relative block aspect-[4/5] overflow-hidden bg-[radial-gradient(circle_at_50%_45%,#FBF8F1,#EFE9DB)]"
        aria-label={title}
      >
        {!imageLoaded && (
          <div className="absolute inset-0 flex items-center justify-center bg-sand/50 animate-pulse" aria-hidden="true">
            <div className="h-24 w-24 rounded-full bg-olive/10" />
          </div>
        )}
        <Image
          src={product.imageUrl}
          alt={title}
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          className={`object-contain p-4 transition duration-500 group-hover:scale-[1.035] sm:p-5 ${imageLoaded ? "opacity-100" : "opacity-0"}`}
          onLoad={() => setImageLoaded(true)}
        />
        <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          <span className="rounded-full border border-olive/10 bg-white/85 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-camel backdrop-blur">
            {categoryLabel(product.category, language)}
          </span>
          {out ? (
            <span className="rounded-full bg-ink/80 px-2.5 py-1 text-[10px] font-semibold text-cream">
              {t("common.outOfStock")}
            </span>
          ) : low ? (
            <span className="rounded-full bg-camel/90 px-2.5 py-1 text-[10px] font-semibold text-cream">
              {t("shop.onlyLeft", { count: product.stock })}
            </span>
          ) : null}
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="line-clamp-2 text-[13.5px] font-semibold leading-snug text-ink">
            <Link href={`/shop/${product.id}`} className="transition hover:text-camel">
              {title}
            </Link>
          </h3>
        </div>
        <p className="mt-1.5 text-[15px] font-bold tracking-tight text-olive">
          {formatEGP(product.priceCents, language)}
        </p>
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={add}
            disabled={out}
            className={`inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-[12px] font-semibold transition ${
              out
                ? "cursor-not-allowed bg-sand text-muted"
                : "bg-olive text-cream hover:bg-olive-deep active:scale-[0.99]"
            }`}
          >
            {out ? (
              <>{t("common.outOfStock")}</>
            ) : (
              <>
                <Plus size={15} aria-hidden />
                {t("shop.addToCart")}
              </>
            )}
          </button>
          <Link
            href={`/shop/${product.id}`}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-olive/15 text-olive transition hover:border-olive/30 hover:bg-sand"
            aria-label={t("shop.viewProduct")}
          >
            <ShoppingBag size={16} aria-hidden />
          </Link>
        </div>
      </div>
    </article>
  );
}
