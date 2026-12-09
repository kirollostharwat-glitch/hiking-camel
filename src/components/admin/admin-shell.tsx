"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  Folder,
  ClipboardList,
  Database,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  ShoppingBag,
  Shield,
  Users,
  X,
} from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { LanguageToggle } from "@/components/ui/language-toggle";
import { useI18n } from "@/components/providers/language-provider";
import { useToast } from "@/components/providers/toast-provider";
import type { SessionUser } from "@/lib/types";

export function AdminShell({
  user,
  pendingCount,
  children,
  isOwner = false,
}: {
  user: SessionUser;
  pendingCount: number;
  children: React.ReactNode;
  isOwner?: boolean;
}) {
  const { t } = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const nav = [
    { href: "/admin", label: t("admin.navOverview"), icon: LayoutDashboard, exact: true, badge: 0 },
    { href: "/admin/orders", label: t("admin.navOrders"), icon: Package, exact: false, badge: pendingCount },
    { href: "/admin/preorders", label: t("admin.navPreOrders"), icon: ClipboardList, exact: false, badge: 0 },
    { href: "/admin/products", label: t("admin.navProducts"), icon: ShoppingBag, exact: false, badge: 0 },
    { href: "/admin/categories", label: t("admin.navCategories"), icon: Folder, exact: false, badge: 0 },
    { href: "/admin/team", label: t("admin.navTeam"), icon: Users, exact: false, badge: 0, ownerOnly: true },
    { href: "/admin/backups", label: t("admin.navBackups"), icon: Database, exact: false, badge: 0, ownerOnly: true },
    { href: "/admin/activity", label: t("admin.navActivity"), icon: Shield, exact: false, badge: 0 },
    { href: "/admin/settings", label: t("admin.navSettings"), icon: Settings, exact: false, badge: 0 },
  ];

  const isActive = (href: string, exact: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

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

  const links = (
    <>
      {nav
        .filter((item) => !item.ownerOnly || isOwner)
        .map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href, item.exact);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[12.5px] font-semibold transition ${
                active
                  ? "bg-cream/12 text-cream shadow-sm"
                  : "text-cream/60 hover:bg-cream/[0.06] hover:text-cream/90"
              }`}
            >
              <Icon size={16} className={active ? "text-camel-light" : "text-cream/40"} aria-hidden />
              <span className="flex-1">{item.label}</span>
              {item.badge > 0 ? (
                <span className="rounded-full bg-camel px-1.5 py-0.5 text-[9.5px] font-bold text-cream">
                  {item.badge > 99 ? "99+" : item.badge}
                </span>
              ) : null}
            </Link>
          );
        })}
    </>
  );

  return (
    <div className="min-h-dvh bg-[#F3EFE4] lg:grid lg:grid-cols-[16rem_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-e border-olive/20 bg-olive p-4 text-cream lg:flex">
        <Logo size="sm" light href="/admin" withTagline={false} />
        <div className="mt-3 inline-flex w-fit items-center gap-1 rounded-full border border-cream/12 bg-cream/[0.06] px-2 py-1 text-[9.5px] font-bold uppercase tracking-[0.16em] text-camel-light">
          <BadgeCheck size={11} aria-hidden />
          {t("admin.badge")}
        </div>

        <nav className="mt-6 flex flex-col gap-1" aria-label="Admin">
          {links}
        </nav>

        <div className="mt-auto space-y-2 border-t border-cream/10 pt-3">
          <div className="flex items-center justify-between gap-2">
            <LanguageToggle compact />
            <Link
              href="/shop"
              className="inline-flex items-center gap-1.5 rounded-full border border-cream/12 px-3 py-2 text-[10.5px] font-semibold text-cream/70 transition hover:border-cream/25 hover:text-cream"
            >
              <ArrowLeft size={12} className="rtl:-scale-x-100" aria-hidden />
              {t("admin.backStore")}
            </Link>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-cream/[0.05] px-2.5 py-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-camel text-[12px] font-bold text-cream">
              {user.name.charAt(0)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11.5px] font-semibold text-cream/90">{user.name}</p>
              <p className="truncate text-[9.5px] text-cream/40">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={signOut}
              disabled={signingOut}
              className="rounded-full p-1.5 text-cream/50 transition hover:bg-cream/10 hover:text-cream"
              aria-label={t("nav.signOut")}
            >
              <LogOut size={14} aria-hidden />
            </button>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-40 flex h-16 items-center justify-between gap-3 border-b border-olive/10 bg-[#F3EFE4]/90 px-4 backdrop-blur-lg sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="btn-icon border-transparent bg-transparent lg:hidden"
              aria-label={t("nav.menu")}
            >
              <Menu size={20} />
            </button>
            <Logo size="sm" href="/admin" withTagline={false} className="lg:hidden" />
            <div className="hidden lg:block">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-camel">{t("admin.badge")}</p>
              <p className="text-[11.5px] text-muted">{t("admin.signedIn", { email: user.email })}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="hidden sm:block">
              <LanguageToggle />
            </div>
            <Link href="/shop" className="btn-secondary min-h-9 px-3 text-[11px]">
              {t("admin.viewStore")}
            </Link>
          </div>
        </header>

        <main id="main-content" className="p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>

      {open ? (
        <div className="fixed inset-0 z-[80] lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-ink/45 backdrop-blur-[2px]"
            onClick={() => setOpen(false)}
            aria-label={t("common.close")}
          />
          <aside className="relative flex h-full w-[17rem] max-w-[85vw] flex-col border-e border-olive/20 bg-olive p-4 text-cream animate-rise">
            <div className="flex items-center justify-between gap-2">
              <Logo size="sm" light href="/admin" withTagline={false} />
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full p-2 text-cream/60 hover:bg-cream/10 hover:text-cream"
                aria-label={t("common.close")}
              >
                <X size={18} aria-hidden />
              </button>
            </div>
            <div className="mt-3 inline-flex w-fit items-center gap-1 rounded-full border border-cream/12 bg-cream/[0.06] px-2 py-1 text-[9.5px] font-bold uppercase tracking-[0.16em] text-camel-light">
              <BadgeCheck size={11} aria-hidden />
              {t("admin.badge")}
            </div>
            <nav className="mt-6 flex flex-col gap-1" aria-label="Admin mobile">
              {nav
                .filter((item) => !item.ownerOnly || isOwner)
                .map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.href, item.exact);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setOpen(false)}
                      className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[12.5px] font-semibold transition ${
                        active
                          ? "bg-cream/12 text-cream shadow-sm"
                          : "text-cream/60 hover:bg-cream/[0.06] hover:text-cream/90"
                      }`}
                    >
                      <Icon size={16} className={active ? "text-camel-light" : "text-cream/40"} aria-hidden />
                      <span className="flex-1">{item.label}</span>
                      {item.badge > 0 ? (
                        <span className="rounded-full bg-camel px-1.5 py-0.5 text-[9.5px] font-bold text-cream">
                          {item.badge > 99 ? "99+" : item.badge}
                        </span>
                      ) : null}
                    </Link>
                  );
                })}
            </nav>
            <div className="mt-auto space-y-3 border-t border-cream/10 pt-3">
              <LanguageToggle />
              <Link href="/shop" className="btn-secondary w-full border-cream/15 bg-cream/5 text-cream hover:bg-cream/10">
                {t("admin.backStore")}
              </Link>
              <button type="button" onClick={signOut} disabled={signingOut} className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-[12.5px] font-semibold text-cream/65 hover:bg-cream/[0.06]">
                <LogOut size={15} aria-hidden />
                {t("nav.signOut")}
              </button>
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
