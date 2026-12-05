"use client";

import Link from "next/link";
import { Instagram, Mail, MapPin, ShieldCheck, Truck, MessageCircle } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { useI18n } from "@/components/providers/language-provider";
import type { StoreSettings } from "@/lib/types";

export function StoreFooter({ settings }: { settings: StoreSettings }) {
  const { t } = useI18n();
  const year = new Date().getFullYear();
  const whatsappUrl = `https://wa.me/${settings.whatsappNumber || "201273648772"}`;

  return (
    <footer className="mt-16 bg-olive text-cream/80">
      <div className="container-page py-12 sm:py-14">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1.2fr]">
          <div>
            <Logo size="md" light href="/shop" withTagline={false} />
            <p className="mt-4 max-w-xs text-[13.5px] leading-relaxed text-cream/65">
              {t("footer.blurb")}
            </p>
            <div className="mt-5 flex items-center gap-2 text-[12px] text-cream/55">
              <MapPin size={14} className="text-camel-light" aria-hidden />
              {t("footer.address")}
            </div>
          </div>

          <div>
            <h3 className="mb-4 text-[11px] font-bold uppercase tracking-[0.18em] text-camel-light">
              {t("footer.shop")}
            </h3>
            <ul className="space-y-2.5 text-[13.5px]">
              <li><Link href="/shop" className="transition hover:text-cream">{t("nav.shop")}</Link></li>
              <li><Link href="/cart" className="transition hover:text-cream">{t("nav.cart")}</Link></li>
              <li><Link href="/orders" className="transition hover:text-cream">{t("footer.orders")}</Link></li>
              <li><Link href="/contact" className="transition hover:text-cream">{t("footer.contact")}</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="mb-4 text-[11px] font-bold uppercase tracking-[0.18em] text-camel-light">
              {t("footer.support")}
            </h3>
            <ul className="space-y-2.5 text-[13.5px]">
              <li>
                <a href={`mailto:${settings.supportEmail}`} className="inline-flex items-center gap-2 transition hover:text-cream">
                  <Mail size={14} className="text-camel-light" aria-hidden />
                  {settings.supportEmail}
                </a>
              </li>
              <li className="flex items-center gap-2">
                <Truck size={14} className="text-camel-light" aria-hidden />
                {t("footer.shipping")}
              </li>
              <li className="flex items-center gap-2">
                <ShieldCheck size={14} className="text-camel-light" aria-hidden />
                {t("footer.secure")}
              </li>
              <li className="text-[12px] text-cream/50">{t("contact.hours")}</li>
              <li>
                <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 transition hover:text-cream">
                  <MessageCircle size={14} className="text-camel-light" aria-hidden />
                  {t("footer.whatsapp")}
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="mb-4 text-[11px] font-bold uppercase tracking-[0.18em] text-camel-light">
              {t("footer.follow")}
            </h3>
            <a
              href={settings.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-[13.5px] transition hover:text-cream"
            >
              <Instagram size={16} className="text-camel-light" aria-hidden />
              @hikingcameleg
            </a>
            <div className="mt-5 rounded-2xl border border-cream/10 bg-cream/5 p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-camel-light">
                {t("footer.payment")}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <span className="rounded-full border border-cream/15 px-2.5 py-1 text-[11px]">{t("footer.cash")}</span>
                <span className="rounded-full border border-cream/15 px-2.5 py-1 text-[11px]">InstaPay</span>
              </div>
            </div>
            <div className="mt-4">
              <h3 className="mb-3 text-[11px] font-bold uppercase tracking-[0.18em] text-camel-light">
                {t("footer.policies")}
              </h3>
              <ul className="space-y-2 text-[12.5px]">
                <li><Link href="/policies/returns" className="transition hover:text-cream">{t("footer.returns")}</Link></li>
                <li><Link href="/policies/shipping" className="transition hover:text-cream">{t("footer.shippingPolicy")}</Link></li>
                <li><Link href="/policies/privacy" className="transition hover:text-cream">{t("footer.privacy")}</Link></li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-cream/10 pt-6 text-[11.5px] text-cream/45 sm:flex-row sm:items-center sm:justify-between">
          <p>{t("footer.rights", { year })}</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <span>{t("footer.builtFor")}</span>
            <Link href="/admin" className="transition hover:text-cream/80">{t("footer.adminLink")}</Link>
            <span>{t("footer.credit")}</span>
          </div>
        </div>
      </div>
      <div className="h-16 lg:hidden" aria-hidden />
    </footer>
  );
}
