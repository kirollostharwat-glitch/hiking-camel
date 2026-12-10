import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { Logo } from "@/components/ui/logo";
import { LanguageToggle } from "@/components/ui/language-toggle";
import { ArrowRight, Package, Shield, Truck, CreditCard } from "lucide-react";
import { useI18n } from "@/components/providers/language-provider";

export const dynamic = "force-dynamic";

export default async function RootPage() {
  const user = await getSessionUser();

  // If authenticated, redirect to appropriate dashboard
  if (user) {
    // This runs server-side before render; redirect is handled by middleware for unauth
    // But we still handle it here for completeness
    return null; // Middleware won't redirect authenticated users
  }

  return <HomePageContent />;
}

function HomePageContent() {
  const { t, isArabic } = useI18n();

  const features = [
    { icon: Package, titleKey: "shop.promise1Title", descKey: "shop.promise1Body" },
    { icon: Truck, titleKey: "shop.promise2Title", descKey: "shop.promise2Body" },
    { icon: CreditCard, titleKey: "shop.promise3Title", descKey: "shop.promise3Body" },
  ];

  return (
    <div className="min-h-dvh bg-gradient-to-b from-cream/50 to-sand/30">
      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-[url('/brand/hero-pattern.svg')] opacity-5" aria-hidden />
        <div className="relative container mx-auto px-4 py-20 sm:py-28 lg:py-36">
          <div className="max-w-3xl mx-auto text-center">
            <Logo size="lg" light className="mx-auto mb-6" withTagline />
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-ink mb-4">
              {t("shop.heroTitleA")} <span className="text-olive">{t("shop.heroTitleB")}</span>
            </h1>
            <p className="mt-4 text-lg sm:text-xl leading-relaxed text-muted max-w-2xl mx-auto">
              {t("shop.heroSub")}
            </p>
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link href="/shop" className="btn-primary min-h-12 px-8 text-lg inline-flex items-center gap-2">
                {t("shop.browseGear")}
                <ArrowRight size={18} aria-hidden />
              </Link>
              <Link href="/contact" className="btn-secondary min-h-12 px-8 text-lg">
                {t("shop.askGuide")}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Trust Indicators */}
      <section className="py-12 border-y border-olive/10 bg-white/50">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
            {[
              { icon: Shield, title: t("shop.trustDelivery"), desc: t("shop.trustDeliverySub") },
              { icon: CreditCard, title: t("shop.trustPayment"), desc: t("shop.trustPaymentSub") },
              { icon: Truck, title: t("shop.trustSupport"), desc: t("shop.trustSupportSub") },
              { icon: Package, title: t("shop.trustInstagram"), desc: t("shop.trustInstagramSub") },
            ].map(({ icon: Icon, title, desc }, i) => (
              <div key={i} className="p-4">
                <div className="flex h-12 w-12 mx-auto items-center justify-center rounded-xl bg-olive/10 text-olive mb-3">
                  <Icon size={20} aria-hidden />
                </div>
                <h3 className="font-semibold text-ink">{title}</h3>
                <p className="mt-1 text-sm text-muted">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-16 sm:py-20 lg:py-24">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-ink">
              {t("shop.heroEyebrow")}
            </h2>
          </div>
          <div className="grid md:grid-cols-3 gap-6 max-w-4xl mx-auto">
            {features.map(({ icon: Icon, titleKey, descKey }, i) => (
              <article key={i} className="card p-6 text-center hover:shadow-lg transition-shadow">
                <div className="flex h-14 w-14 mx-auto items-center justify-center rounded-2xl bg-olive/10 text-olive mb-4">
                  <Icon size={24} aria-hidden />
                </div>
                <h3 className="font-display text-lg font-semibold text-ink">{t(titleKey)}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{t(descKey)}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 sm:py-20 lg:py-24 bg-olive/5">
        <div className="container mx-auto px-4 text-center">
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-ink mb-4">
            {t("shop.promoTitle")}
          </h2>
          <p className="mx-auto max-w-xl text-muted mb-8">{t("shop.promoBody")}</p>
          <Link href="/shop" className="btn-primary min-h-12 px-8 text-lg inline-flex items-center gap-2">
            {t("shop.promoCta")}
            <ArrowRight size={18} aria-hidden />
          </Link>
        </div>
      </section>

      {/* Footer Note */}
      <footer className="py-8 border-t border-olive/10">
        <div className="container mx-auto px-4 text-center">
          <p className="text-sm text-muted">{t("shop.footerNote")}</p>
        </div>
      </footer>
    </div>
  );
}