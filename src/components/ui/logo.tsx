"use client";

import Image from "next/image";
import Link from "next/link";
import { useI18n } from "@/components/providers/language-provider";

const sizes = {
  sm: { box: "h-9 w-9", text: "text-lg", sub: "text-[10px]" },
  md: { box: "h-11 w-11", text: "text-xl", sub: "text-[11px]" },
  lg: { box: "h-16 w-16", text: "text-3xl", sub: "text-xs" },
  xl: { box: "h-24 w-24", text: "text-4xl", sub: "text-sm" },
} as const;

export function Logo({
  size = "md",
  light = false,
  withWordmark = true,
  withTagline = true,
  href,
  className = "",
}: {
  size?: keyof typeof sizes;
  light?: boolean;
  withWordmark?: boolean;
  withTagline?: boolean;
  href?: string;
  className?: string;
}) {
  const { t } = useI18n();
  const style = sizes[size];

  const content = (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <span
        className={`relative block shrink-0 overflow-hidden rounded-full bg-sand ring-1 ${
          light ? "ring-cream/25" : "ring-olive/15"
        } ${style.box}`}
      >
        <Image
          src="/brand/logo-emblem.jpg"
          alt={t("brand.name")}
          fill
          sizes="96px"
          priority={size === "xl" || size === "lg"}
          className="object-cover"
        />
      </span>
      {withWordmark ? (
        <span className="flex flex-col leading-none">
          <span
            className={`font-display font-semibold tracking-tight ${style.text} ${
              light ? "text-cream" : "text-ink"
            }`}
          >
            {t("brand.name")}
          </span>
          {withTagline ? (
            <span
              className={`mt-1 font-medium uppercase tracking-[0.16em] ${style.sub} ${
                light ? "text-cream/60" : "text-camel"
              }`}
            >
              {t("brand.tagline")}
            </span>
          ) : null}
        </span>
      ) : null}
    </span>
  );

  if (href) {
    return (
      <Link href={href} aria-label={t("brand.name")} className="inline-flex rounded-full">
        {content}
      </Link>
    );
  }
  return content;
}
