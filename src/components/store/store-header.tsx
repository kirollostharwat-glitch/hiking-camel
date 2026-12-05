"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  MessageCircle,
  Package,
  ShoppingBag,
  ShoppingCart,
  X,
} from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { LanguageToggle } from "@/components/ui/language-toggle";
import { useCart } from "@/components/providers/cart-provider";
import { useI18n } from "@/components/providers/language-provider";
import { useToast } from "@/components/providers/toast-provider";
import type { SessionUser } from "@/lib/types";

const NAV = [
  { href: "/shop", key: "nav.shop" },
  { href: "/orders", key: "nav.orders" },
  { href: "/contact", key: "nav.contact" },
] as const;

export function StoreHeader({ user }: { user: SessionUser | null }) {
  const { t, language } = useI18n();
  const { count } = useCart();
  const pathname = usePathname();
  const router = useRouter();
  const { toast } = useToast();
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMenuOpen(false);
    setAccountOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!accountOpen) return;
    const onClick = (event: MouseEvent) => {
      if (!accountRef.current?.contains(event.target as Node)) setAccountOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAccountOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [accountOpen]);

  const signOut = async () => {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
      toast(t("toast.loggedOut"), "info");
      router.push("/login");
      router.refresh();
    } catch {
      toast(t("toast.genericError"), "error");
      setSigningOut(false);
    }
  };

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const initials = user?.name.trim().charAt(0).toUpperCase() || "H";
  const cartLabel = language === "ar" ? "السلة" : "Cart";

  return (
    <>
      <div className="bg-olive text-cream">
        <div className="container-page flex min-h-8 items-center justify-center gap-2 py-1.5 text-center text-[11.5px] font-medium tracking-wide">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-camel-light" aria-hidden />
          {t("shop.deliveryBanner")}
        </div>
      </div>
      <header className="sticky top-0 z-50 border-b border-olive/10 bg-cream/85 backdrop-blur-lg">
        <div className="container-page flex h-[4.25rem] items-center justify-between gap-3">
          <div className="flex items-center gap-1 lg:hidden">
            <button
              type="button"
              className="btn-icon -ms-1 border-transparent bg-transparent"
              onClick={() => setMenuOpen((value) => !value)}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              aria-label={t("nav.menu")}
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>

          <Logo size="sm" href="/shop" withTagline={false} className="shrink-0" />

          <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-full px-4 py-2 text-[13.5px] font-semibold transition ${
                  isActive(item.href)
                    ? "bg-olive/10 text-olive-deep"
                    : "text-ink/70 hover:bg-olive/5 hover:text-ink"
                }`}
              >
                {t(item.key)}
              </Link>
            ))}
            <a
              href="https://instagram.com/hikingcameleg"
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full px-4 py-2 text-[13.5px] font-semibold text-ink/70 transition hover:bg-olive/5 hover:text-ink"
            >
              {t("nav.instagram")}
            </a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <div className="hidden sm:block">
              <LanguageToggle />
            </div>
            <Link
              href="/cart"
              className="btn-icon relative border-transparent bg-transparent"
              aria-label={`${cartLabel}${count ? ` (${count})` : ""}`}
            >
              <ShoppingBag size={19} />
              {count > 0 ? (
                <span className="absolute -end-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-camel px-1 text-[10px] font-bold text-cream">
                  {count > 99 ? "99+" : count}
                </span>
              ) : null}
            </Link>

            {user ? (
              <div className="relative hidden lg:block" ref={accountRef}>
                <button
                  type="button"
                  onClick={() => setAccountOpen((value) => !value)}
                  aria-expanded={accountOpen}
                  aria-haspopup="menu"
                  className="flex items-center gap-2 rounded-full border border-olive/15 bg-white/70 py-1 ps-1 pe-2.5 transition hover:border-olive/30"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-olive text-[13px] font-bold text-cream">
                    {initials}
                  </span>
                  <span className="max-w-24 truncate text-[12.5px] font-semibold text-ink/80">
                    {user.name.split(" ")[0]}
                  </span>
                </button>
                {accountOpen ? (
                  <div
                    role="menu"
                    className="absolute end-0 top-12 w-64 overflow-hidden rounded-2xl border border-olive/12 bg-white p-2 shadow-soft animate-rise"
                  >
                    <div className="border-b border-olive/10 px-3 pb-3 pt-2">
                      <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
                      <p className="truncate text-xs text-muted">{user.email}</p>
                    </div>
                    <Link
                      href="/orders"
                      role="menuitem"
                      className="mt-1 flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-ink/80 transition hover:bg-sand"
                    >
                      <Package size={16} className="text-camel" aria-hidden />
                      {t("nav.orders")}
                    </Link>
                    {user.role === "admin" ? (
                      <Link
                        href="/admin"
                        role="menuitem"
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-ink/80 transition hover:bg-sand"
                      >
                        <LayoutDashboard size={16} className="text-camel" aria-hidden />
                        {t("nav.admin")}
                      </Link>
                    ) : null}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={signOut}
                      disabled={signingOut}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-start text-sm text-red-700 transition hover:bg-red-50 disabled:opacity-60"
                    >
                      <LogOut size={16} aria-hidden />
                      {t("nav.signOut")}
                    </button>
                  </div>
                ) : null}
              </div>
            ) : (
              <Link
                href="/login?next=%2Fcheckout"
                className="hidden items-center gap-1.5 rounded-full border border-olive/15 bg-white/70 px-3.5 py-2 text-[12.5px] font-semibold text-ink/80 transition hover:border-olive/30 lg:flex"
              >
                <LogIn size={15} aria-hidden />
                {t("nav.signIn")}
              </Link>
            )}
            {user ? (
              <button
                type="button"
                onClick={signOut}
                disabled={signingOut}
                className="btn-icon border-transparent bg-transparent lg:hidden"
                aria-label={t("nav.signOut")}
              >
                <LogOut size={18} />
              </button>
            ) : (
              <Link
                href="/login?next=%2Fcheckout"
                className="btn-icon border-transparent bg-transparent lg:hidden"
                aria-label={t("nav.signIn")}
              >
                <LogIn size={18} />
              </Link>
            )}
          </div>
        </div>

        {menuOpen ? (
          <div id="mobile-menu" className="border-t border-olive/10 bg-cream px-4 pb-5 pt-3 lg:hidden">
            <div className="mb-3 flex items-center justify-between rounded-2xl border border-olive/10 bg-white/70 px-3 py-2.5">
              {user ? (
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-olive text-sm font-bold text-cream">
                    {initials}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{user.name}</p>
                    <p className="truncate text-[11px] text-muted">{user.email}</p>
                  </div>
                </div>
              ) : (
                <Link
                  href="/login?next=%2Fcheckout"
                  className="flex min-w-0 items-center gap-2.5 text-sm font-semibold text-olive"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-olive/10">
                    <LogIn size={16} aria-hidden />
                  </span>
                  {t("nav.signIn")}
                </Link>
              )}
              <LanguageToggle compact />
            </div>
            <nav className="grid gap-1" aria-label="Mobile">
              {NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center justify-between rounded-xl px-3 py-3 text-sm font-semibold ${
                    isActive(item.href) ? "bg-olive/10 text-olive-deep" : "text-ink/75"
                  }`}
                >
                  {t(item.key)}
                  <span aria-hidden className="text-camel">→</span>
                </Link>
              ))}
              <a
                href="https://instagram.com/hikingcameleg"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl px-3 py-3 text-sm font-semibold text-ink/75"
              >
                {t("nav.instagram")} · @hikingcameleg
              </a>
              {user?.role === "admin" ? (
                <Link href="/admin" className="rounded-xl px-3 py-3 text-sm font-semibold text-camel">
                  {t("nav.admin")}
                </Link>
              ) : null}
              {user ? (
                <button
                  type="button"
                  onClick={signOut}
                  disabled={signingOut}
                  className="mt-1 flex items-center gap-2 rounded-xl px-3 py-3 text-start text-sm font-semibold text-red-700"
                >
                  <LogOut size={16} aria-hidden />
                  {t("nav.signOut")}
                </button>
              ) : (
                <Link
                  href="/login?next=%2Fcheckout"
                  className="mt-1 flex items-center gap-2 rounded-xl px-3 py-3 text-start text-sm font-semibold text-olive"
                >
                  <LogIn size={16} aria-hidden />
                  {t("nav.signIn")}
                </Link>
              )}
            </nav>
          </div>
        ) : null}
      </header>
    </>
  );
}

export function MobileTabBar() {
  const { t } = useI18n();
  const { count } = useCart();
  const pathname = usePathname();
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  const items = [
    { href: "/shop", label: t("nav.shop"), icon: ShoppingBag },
    { href: "/orders", label: t("nav.orders"), icon: Package },
    { href: "/cart", label: t("nav.cart"), icon: ShoppingCart, badge: count },
    { href: "/contact", label: t("nav.contact"), icon: MessageCircle },
  ] as const;

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-olive/12 bg-cream/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg lg:hidden"
      aria-label="Quick navigation"
    >
      <div className="grid grid-cols-4">
        {items.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex flex-col items-center gap-1 py-2.5 text-[10.5px] font-semibold ${
                active ? "text-olive" : "text-muted"
              }`}
            >
              <Icon size={20} strokeWidth={active ? 2.3 : 1.8} aria-hidden />
              {item.label}
              {"badge" in item && item.badge > 0 ? (
                <span className="absolute end-[calc(50%-18px)] top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-camel px-1 text-[9px] font-bold text-cream">
                  {item.badge > 9 ? "9+" : item.badge}
                </span>
              ) : null}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
