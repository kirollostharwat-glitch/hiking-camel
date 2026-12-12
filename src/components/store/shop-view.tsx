"use client";

import { useMemo, useState } from "react";
import { Compass, MessageCircle, Search, SlidersHorizontal, X } from "lucide-react";
import { ProductCard } from "@/components/store/product-card";
import { useI18n } from "@/components/providers/language-provider";
import { CATEGORIES } from "@/lib/constants";
import { categoryLabel } from "@/lib/labels";
import type { CategorySlug, Product } from "@/lib/types";

export function ShopView({ products }: { products: Product[] }) {
  const { t, language } = useI18n();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategorySlug | "all">("all");

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const product of products) {
      map.set(product.category, (map.get(product.category) ?? 0) + 1);
    }
    return map;
  }, [products]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return products.filter((product) => {
      if (category !== "all" && product.category !== category) return false;
      if (!term) return true;
      return [product.titleEn, product.titleAr, product.descriptionEn, product.descriptionAr]
        .join(" ")
        .toLowerCase()
        .includes(term);
    });
  }, [products, query, category]);

  const hasFilters = query.trim().length > 0 || category !== "all";
  const clear = () => {
    setQuery("");
    setCategory("all");
  };

  return (
    <section id="gear" className="scroll-mt-24 pb-4">
      <div className="container-page">
        <div className="flex flex-col gap-5 border-t border-olive/10 pt-10 sm:pt-12 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="eyebrow">
              <Compass size={14} aria-hidden />
              {t("shop.categories")}
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              {t("shop.featuredTitle")}
            </h2>
            <p className="mt-2 max-w-lg text-[13.5px] leading-relaxed text-muted">
              {t("shop.featuredSub")}
            </p>
          </div>

          <div className="flex w-full flex-col gap-2 sm:flex-row lg:w-auto">
            <label className="relative flex-1 sm:w-72 lg:w-80">
              <span className="sr-only">{t("common.search")}</span>
              <Search
                size={17}
                className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-muted"
                aria-hidden
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t("shop.searchPlaceholder")}
                className="h-11 w-full rounded-full border border-olive/15 bg-white/85 ps-10 pe-9 text-[13px] outline-none transition placeholder:text-muted/60 focus:border-camel focus:ring-2 focus:ring-camel/15"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute end-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-muted transition hover:bg-sand"
                  aria-label={t("shop.clearFilters")}
                >
                  <X size={13} aria-hidden />
                </button>
              ) : null}
            </label>
            <div className="flex h-11 items-center justify-center gap-1.5 rounded-full border border-olive/15 bg-white/60 px-4 text-[12px] font-semibold text-olive">
              <SlidersHorizontal size={14} aria-hidden />
              {filtered.length === 1
                ? t("shop.productsCountOne")
                : t("shop.productsCount", { count: filtered.length })}
            </div>
          </div>
        </div>

        <div className="no-scrollbar -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          <button
            type="button"
            onClick={() => setCategory("all")}
            className={`shrink-0 rounded-full border px-3.5 py-2 text-[12px] font-semibold transition ${
              category === "all"
                ? "border-olive bg-olive text-cream"
                : "border-olive/15 bg-white/70 text-ink/70 hover:border-olive/35"
            }`}
          >
            {t("common.all")}
            <span className={`ms-1.5 text-[10px] ${category === "all" ? "text-cream/60" : "text-muted"}`}>
              {products.length}
            </span>
          </button>
          {CATEGORIES.filter((entry) => (counts.get(entry.value) ?? 0) > 0).map((entry) => (
            <button
              key={entry.value}
              type="button"
              onClick={() => setCategory(entry.value)}
              className={`shrink-0 rounded-full border px-3.5 py-2 text-[12px] font-semibold transition ${
                category === entry.value
                  ? "border-olive bg-olive text-cream"
                  : "border-olive/15 bg-white/70 text-ink/70 hover:border-olive/35"
              }`}
            >
              {categoryLabel(entry.value, language)}
              <span className={`ms-1.5 text-[10px] ${category === entry.value ? "text-cream/60" : "text-muted"}`}>
                {counts.get(entry.value) ?? 0}
              </span>
            </button>
          ))}
        </div>

        {filtered.length ? (
          <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="mt-8 flex flex-col items-center rounded-3xl border border-dashed border-olive/20 bg-white/50 px-6 py-14 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-sand text-camel">
              <Search size={24} aria-hidden />
            </div>
            <h3 className="font-display text-lg font-semibold text-ink">{t("shop.noResults")}</h3>
            <p className="mt-1.5 max-w-sm text-sm text-muted">{t("shop.noResultsSub")}</p>
            {hasFilters ? (
              <button type="button" onClick={clear} className="btn-secondary mt-5">
                {t("shop.clearFilters")}
              </button>
            ) : null}
          </div>
        )}

        <div className="mt-12 overflow-hidden rounded-[2rem] border border-olive/10 bg-olive text-cream">
          <div className="relative grid gap-6 px-6 py-8 sm:px-10 sm:py-10 lg:grid-cols-[1fr_auto] lg:items-center">
            <div
              className="pointer-events-none absolute -end-16 -top-20 h-64 w-64 rounded-full bg-camel/25 blur-3xl"
              aria-hidden
            />
            <div className="relative">
              <p className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-camel-light">
                Camel Guide · EN / AR
              </p>
              <h3 className="mt-2 font-display text-2xl font-semibold tracking-tight text-cream sm:text-3xl">
                {t("shop.promoTitle")}
              </h3>
              <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-cream/65">
                {t("shop.promoBody")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("hc:open-chat"))}
              className="relative inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-full bg-cream px-5 py-2.5 text-[12.5px] font-semibold text-olive transition hover:bg-white lg:self-auto"
            >
              <MessageCircle size={16} aria-hidden />
              {t("shop.promoCta")}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

export function ShopPromises() {
  const { t } = useI18n();
  return (
    <section className="container-page py-14 sm:py-16">
      <div className="mx-auto max-w-xl text-center">
        <p className="eyebrow justify-center">Hiking Camel</p>
        <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          {t("shop.promiseTitle")}
        </h2>
      </div>
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {[
          { n: "01", title: t("shop.promise1Title"), body: t("shop.promise1Body") },
          { n: "02", title: t("shop.promise2Title"), body: t("shop.promise2Body") },
          { n: "03", title: t("shop.promise3Title"), body: t("shop.promise3Body") },
        ].map((item) => (
          <div key={item.n} className="card-flat p-6">
            <span className="font-display text-xs font-bold tracking-[0.2em] text-camel/70">{item.n}</span>
            <h3 className="mt-3 font-display text-[17px] font-semibold text-ink">{item.title}</h3>
            <p className="mt-2 text-[13px] leading-relaxed text-muted">{item.body}</p>
          </div>
        ))}
      </div>
      <p className="mt-5 text-center text-[11.5px] text-muted">{t("shop.footerNote")}</p>
    </section>
  );
}
