"use client";

import Link from "next/link";
import { ArrowRight, Compass } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { useI18n } from "@/components/providers/language-provider";

export default function NotFound() {
  const { t } = useI18n();

  return (
    <div className="relative isolate flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-cream px-6 py-16 text-center">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-72 bg-[radial-gradient(ellipse_at_50%_0%,rgba(194,155,107,0.3),transparent_65%)]"
        aria-hidden
      />
      <Logo size="lg" href="/" withTagline={false} />
      <span className="mt-8 flex h-14 w-14 items-center justify-center rounded-2xl bg-sand text-camel">
        <Compass size={26} aria-hidden />
      </span>
      <p className="mt-4 font-display text-5xl font-semibold tracking-tight text-olive/25">404</p>
      <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
        {t("common.notFoundTitle")}
      </h1>
      <p className="mt-2 max-w-md text-[13.5px] leading-relaxed text-muted">
        {t("common.notFoundBody")}
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        <Link href="/shop" className="btn-primary min-h-11 px-5">
          {t("common.goShop")}
          <ArrowRight size={16} className="rtl:-scale-x-100" aria-hidden />
        </Link>
        <Link href="/contact" className="btn-secondary min-h-11 px-5">
          {t("nav.contact")}
        </Link>
      </div>
      <p className="mt-8 text-[10.5px] text-muted/60">
        Hiking Camel · @hikingcameleg
      </p>
    </div>
  );
}
