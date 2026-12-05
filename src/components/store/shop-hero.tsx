"use client";

import Image from "next/image";
import { ArrowRight, MessageCircle, ShieldCheck, Sparkles, Truck } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { useI18n } from "@/components/providers/language-provider";
import { formatEGP, localizedTitle } from "@/lib/format";
import type { Product } from "@/lib/types";

function openGuide() {
  window.dispatchEvent(new CustomEvent("hc:open-chat"));
}

export function ShopHero({
  featured,
  userName,
}: {
  featured: Product | null;
  userName: string;
}) {
  const { t, language } = useI18n();
  const firstName = userName.split(" ")[0];

  return (
    <section className="relative overflow-hidden">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[36rem] bg-[radial-gradient(ellipse_at_75%_20%,rgba(194,155,107,0.22),transparent_55%),radial-gradient(ellipse_at_15%_40%,rgba(58,70,43,0.08),transparent_50%)]"
        aria-hidden
      />
      <div className="container-page grid items-center gap-10 pb-12 pt-8 sm:pt-12 lg:grid-cols-[1.02fr_0.98fr] lg:gap-14 lg:pb-20 lg:pt-16">
        <div className="animate-rise">
          <div className="inline-flex items-center gap-2.5 rounded-full border border-olive/10 bg-white/65 py-1.5 pe-4 ps-1.5 shadow-sm backdrop-blur">
            <Logo size="sm" withWordmark={false} />
            <span className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-camel">
              {t("shop.heroEyebrow")}
            </span>
          </div>

          <h1 className="mt-5 max-w-xl font-display text-[2.8rem] font-semibold leading-[0.98] tracking-[-0.035em] text-ink text-balance sm:text-6xl lg:text-[4.4rem]">
            {t("shop.heroTitleA")}{" "}
            <span className="relative inline-block text-camel">
              {t("shop.heroTitleB")}
              <svg
                viewBox="0 0 300 18"
                className="absolute -bottom-1 start-0 h-3 w-full text-camel/30"
                fill="none"
                aria-hidden
                preserveAspectRatio="none"
              >
                <path d="M2 12C68 4 130 3 187 8c40 3 76 4 111 1" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
              </svg>
            </span>
          </h1>

          <p className="mt-5 max-w-lg text-[14.5px] leading-relaxed text-ink/65 sm:text-[15.5px]">
            {t("shop.heroSub")}
          </p>

          <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <a href="#gear" className="btn-primary min-h-12 px-6">
              {t("shop.browseGear")}
              <ArrowRight size={17} className="rtl:-scale-x-100" aria-hidden />
            </a>
            <button type="button" onClick={openGuide} className="btn-secondary min-h-12 px-6">
              <MessageCircle size={17} className="text-camel" aria-hidden />
              {t("shop.askGuide")}
            </button>
          </div>

          {firstName ? (
            <p className="mt-5 text-[12px] font-medium text-muted">
              <span className="text-camel">●</span>{" "}
              {language === "ar" ? `أهلاً ${firstName} — نورت المسار.` : `Welcome, ${firstName} — good to see you on the trail.`}
            </p>
          ) : null}

          <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 border-t border-olive/10 pt-5">
            {[
              { icon: Truck, title: t("shop.trustDelivery"), sub: t("shop.trustDeliverySub") },
              { icon: ShieldCheck, title: t("shop.trustPayment"), sub: t("shop.trustPaymentSub") },
              { icon: Sparkles, title: t("shop.trustSupport"), sub: t("shop.trustSupportSub") },
            ].map(({ icon: Icon, title, sub }) => (
              <div key={title} className="flex items-center gap-2.5">
                <Icon size={16} className="text-camel" aria-hidden />
                <div>
                  <p className="text-[12px] font-semibold leading-tight text-ink/80">{title}</p>
                  <p className="text-[10.5px] text-muted">{sub}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-md lg:max-w-none">
          <div className="relative overflow-hidden rounded-[2rem] border border-olive/10 bg-gradient-to-b from-sand to-cream shadow-soft">
            <div className="absolute inset-x-8 top-8 bottom-8 rounded-t-[9rem] border border-olive/10 bg-[radial-gradient(circle_at_50%_35%,rgba(194,155,107,0.35),rgba(247,244,236,0.4)_62%)]" aria-hidden />
            <div className="absolute start-0 top-10 h-40 w-40 rounded-full bg-camel/20 blur-3xl" aria-hidden />
            <div className="relative flex aspect-[4/4.5] items-center justify-center sm:aspect-[4/4.2]">
              {featured ? (
                <div className="relative h-[76%] w-[80%] animate-float">
                  <Image
                    src={featured.imageUrl}
                    alt={localizedTitle(featured, language)}
                    fill
                    priority
                    sizes="(max-width: 1024px) 90vw, 40vw"
                    className="object-contain drop-shadow-[0_30px_35px_rgba(30,36,24,0.18)]"
                  />
                </div>
              ) : (
                <Logo size="xl" withWordmark={false} />
              )}
            </div>

            <div className="absolute inset-x-5 top-5 flex items-start justify-between">
              <span className="rounded-full border border-cream/40 bg-white/70 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-olive backdrop-blur">
                {t("brand.tagline")}
              </span>
              <div className="h-10 w-10 rounded-full border border-olive/10 bg-white/60 p-1 backdrop-blur">
                <Image src="/brand/logo-emblem.jpg" alt="" width={40} height={40} className="h-full w-full object-cover" />
              </div>
            </div>

            {featured ? (
              <div className="absolute inset-x-4 bottom-4 rounded-2xl border border-white/60 bg-white/85 p-3.5 shadow-card backdrop-blur">
                <p className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-camel">
                  {t("shop.featuredTitle")}
                </p>
                <div className="mt-1 flex items-end justify-between gap-3">
                  <p className="line-clamp-1 text-[13.5px] font-semibold text-ink">
                    {localizedTitle(featured, language)}
                  </p>
                  <p className="shrink-0 text-[13px] font-bold text-olive">
                    {formatEGP(featured.priceCents, language)}
                  </p>
                </div>
              </div>
            ) : null}
          </div>

          <div className="absolute -bottom-4 -start-2 rounded-2xl border border-olive/10 bg-white/90 px-3.5 py-2.5 shadow-soft backdrop-blur sm:-start-5">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-olive/10 text-olive">
                <Truck size={15} aria-hidden />
              </span>
              <div>
                <p className="text-[11px] font-bold text-ink">{t("shop.trustDelivery")}</p>
                <p className="text-[9.5px] text-muted">{t("shop.trustDeliverySub")}</p>
              </div>
            </div>
          </div>

          <div className="absolute -top-3 end-1 flex items-center gap-1.5 rounded-full border border-olive/10 bg-white/90 px-3 py-2 shadow-soft backdrop-blur sm:end-4">
            <span className="text-camel" aria-hidden>★</span>
            <span className="text-[10.5px] font-bold text-ink">{t("shop.trustInstagramSub")}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
