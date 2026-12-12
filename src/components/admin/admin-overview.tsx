"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BadgeDollarSign,
  BrainCircuit,
  CalendarDays,
  Check,
  Clock3,
  Database,
  FileSpreadsheet,
  Mail,
  Package,
  Plus,
  ShoppingBag,
  Sparkles,
  Users,
  Wifi,
  WifiOff,
} from "lucide-react";
import { PaymentBadge, StatusBadge } from "@/components/ui/status-badge";
import { useI18n } from "@/components/providers/language-provider";
import { formatDateShort, formatEGP } from "@/lib/format";
import { categoryLabel } from "@/lib/labels";
import type { DashboardStats } from "@/lib/types";
import type { OrderListItem, Product, SessionUser } from "@/lib/types";
import { useAdminEvents, type AdminStats } from "@/hooks/useAdminEvents";

export type Integrations = {
  email: boolean;
  sheets: boolean;
  ai: boolean;
  google: boolean;
  sheetUrl: string | null;
  cron: boolean;
};

type ActivityItem = {
  id: string;
  action: string;
  detail: string;
  actorEmail: string | null;
  createdAt: string;
};

// Friendly labels for activity actions
const ACTIVITY_ACTION_LABELS: Record<string, { en: string; ar: string }> = {
  settings_updated: { en: "Settings updated", ar: "تم تحديث الإعدادات" },
  product_created: { en: "Product created", ar: "تم إنشاء منتج" },
  product_updated: { en: "Product updated", ar: "تم تحديث منتج" },
  product_deleted: { en: "Product deleted", ar: "تم حذف منتج" },
  order_payment_verified: { en: "Payment verified", ar: "تم التحقق من الدفع" },
  order_payment_rejected: { en: "Payment rejected", ar: "تم رفض الدفع" },
  order_status_updated: { en: "Order status updated", ar: "تم تحديث حالة الطلب" },
  order_deleted: { en: "Order deleted", ar: "تم حذف طلب" },
  order_edited: { en: "Order edited", ar: "تم تعديل طلب" },
  team_member_created: { en: "Team member created", ar: "تم إنشاء عضو فريق" },
  team_member_updated: { en: "Team member updated", ar: "تم تحديث عضو فريق" },
  team_member_deleted: { en: "Team member deleted", ar: "تم حذف عضو فريق" },
  sessions_revoked: { en: "Sessions revoked", ar: "تم إلغاء الجلسات" },
  backup_created: { en: "Backup created", ar: "تم إنشاء نسخة احتياطية" },
  backup_restored: { en: "Backup restored", ar: "تم استعادة نسخة احتياطية" },
  backup_deleted: { en: "Backup deleted", ar: "تم حذف نسخة احتياطية" },
  backup_uploaded: { en: "Backup uploaded", ar: "تم رفع نسخة احتياطية" },
  category_created: { en: "Category created", ar: "تم إنشاء فئة" },
  category_updated: { en: "Category updated", ar: "تم تحديث فئة" },
  category_deleted: { en: "Category deleted", ar: "تم حذف فئة" },
  promo_code_created: { en: "Promo code created", ar: "تم إنشاء كود ترويجي" },
  promo_code_updated: { en: "Promo code updated", ar: "تم تحديث كود ترويجي" },
  promo_code_deleted: { en: "Promo code deleted", ar: "تم حذف كود ترويجي" },
  shipping_zone_created: { en: "Shipping zone created", ar: "تم إنشاء منطقة شحن" },
  shipping_zone_updated: { en: "Shipping zone updated", ar: "تم تحديث منطقة شحن" },
  shipping_zone_deleted: { en: "Shipping zone deleted", ar: "تم حذف منطقة شحن" },
  pre_order_updated: { en: "Pre-order updated", ar: "تم تحديث حجز مسبق" },
  controls_updated: { en: "Store controls updated", ar: "تم تحديث إعدادات المتجر" },
};

function activityActionLabel(action: string, language: "en" | "ar"): string {
  const label = ACTIVITY_ACTION_LABELS[action];
  if (label) return language === "ar" ? label.ar : label.en;
  // Fallback: convert snake_case to Title Case
  return action
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function AdminOverview({
  user,
  stats: initialStats,
  recentOrders,
  lowStock,
  activity,
  integrations,
  settings,
}: {
  user: SessionUser;
  stats: DashboardStats;
  recentOrders: OrderListItem[];
  lowStock: Product[];
  activity: ActivityItem[];
  integrations: Integrations;
  settings: { lowStockThreshold: number; supportEmail: string };
}) {
  const { t, language } = useI18n();
  const firstName = user.name.split(" ")[0] || user.name;
  const { stats: liveStats, connected } = useAdminEvents(true);
  const [stats, setStats] = useState<DashboardStats>(initialStats);

  // Merge live stats with initial stats
  useEffect(() => {
    setStats((prev) => ({
      ...prev,
      ordersTotal: liveStats.totalOrders ?? prev.ordersTotal,
      ordersToday: liveStats.totalOrders > 0 ? liveStats.totalOrders - (prev.ordersTotal - prev.ordersToday) : prev.ordersToday,
      awaitingPayment: liveStats.pendingOrders ?? prev.awaitingPayment,
      revenueCents: liveStats.totalRevenue ?? prev.revenueCents,
      lowStock: liveStats.lowStockCount ?? prev.lowStock,
      usersTotal: liveStats.newCustomers > 0 ? prev.usersTotal + liveStats.newCustomers : prev.usersTotal,
    }));
  }, [liveStats]);

  const cards = [
    { label: t("admin.statOrders"), value: String(stats.ordersTotal), icon: ShoppingBag, tone: "bg-olive/10 text-olive" },
    { label: t("admin.statToday"), value: String(stats.ordersToday), icon: CalendarDays, tone: "bg-sky-100 text-sky-700" },
    { label: t("admin.statAwaiting"), value: String(stats.awaitingPayment), icon: Clock3, tone: "bg-amber-100 text-amber-700" },
    { label: t("admin.statRevenue"), value: formatEGP(stats.revenueCents, language), icon: BadgeDollarSign, tone: "bg-emerald-100 text-emerald-700", wide: true },
    { label: t("admin.statLowStock"), value: String(stats.lowStock), icon: AlertTriangle, tone: "bg-rose-100 text-rose-700" },
    { label: t("admin.statClients"), value: String(stats.usersTotal), icon: Users, tone: "bg-camel/15 text-camel" },
  ];

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Hiking Camel · {t("admin.badge")}</p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            {t("admin.welcome", { name: firstName })}
          </h1>
          <p className="mt-1 text-[12.5px] text-muted">{t("admin.overviewSub")}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ${connected ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
            {connected ? <Wifi size={10} aria-hidden /> : <WifiOff size={10} aria-hidden />}
            {connected ? t("admin.liveConnected") : t("admin.liveConnecting")}
          </span>
          <Link href="/admin/products" className="btn-primary min-h-10 px-4 text-[12px]">
            <Plus size={15} aria-hidden />
            {t("admin.addProduct")}
          </Link>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className={`card-flat p-3.5 sm:p-4 ${card.wide ? "col-span-2 sm:col-span-1" : ""}`}>
              <div className="flex items-center justify-between gap-2">
                <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${card.tone}`}>
                  <Icon size={15} aria-hidden />
                </span>
                {card.label === t("admin.statAwaiting") && stats.awaitingPayment > 0 ? (
                  <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-800">
                    {t("admin.pendingBadge", { count: stats.awaitingPayment })}
                  </span>
                ) : null}
              </div>
              <p className="mt-2.5 truncate text-[17px] font-bold leading-tight text-ink sm:text-lg">{card.value}</p>
              <p className="mt-0.5 truncate text-[10px] text-muted">{card.label}</p>
            </div>
          );
        })}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.55fr_1fr] xl:items-start">
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-olive/10 px-4 py-3 sm:px-5">
            <h2 className="font-display text-[15px] font-semibold text-ink">{t("admin.recentOrders")}</h2>
            <Link href="/admin/orders" className="inline-flex items-center gap-1 text-[11px] font-semibold text-camel hover:text-olive">
              {t("common.viewAll")}
              <ArrowRight size={12} className="rtl:-scale-x-100" aria-hidden />
            </Link>
          </div>
          {recentOrders.length === 0 ? (
            <p className="px-5 py-10 text-center text-[12px] text-muted">{t("admin.noOrders")}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-start text-[11.5px]">
                <thead>
                  <tr className="border-b border-olive/8 bg-sand/30 text-[9.5px] uppercase tracking-wide text-muted">
                    <th className="px-4 py-2.5 text-start font-semibold">{t("orders.orderNumber")}</th>
                    <th className="px-3 py-2.5 text-start font-semibold">{t("admin.client")}</th>
                    <th className="px-3 py-2.5 text-start font-semibold">{t("common.date")}</th>
                    <th className="px-3 py-2.5 text-start font-semibold">{t("common.total")}</th>
                    <th className="px-3 py-2.5 text-start font-semibold">{t("common.status")}</th>
                    <th className="px-3 py-2.5" />
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.map((order) => (
                    <tr key={order.id} className="border-b border-olive/8 last:border-0 hover:bg-sand/20">
                      <td className="whitespace-nowrap px-4 py-3 font-semibold text-ink" dir="ltr">{order.orderNumber}</td>
                      <td className="max-w-32 truncate px-3 py-3 text-ink/70">{order.customerName}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-muted">{formatDateShort(order.createdAt, language)}</td>
                      <td className="whitespace-nowrap px-3 py-3 font-semibold text-olive">{formatEGP(order.totalCents, language)}</td>
                      <td className="px-3 py-3"><StatusBadge status={order.status} /></td>
                      <td className="px-3 py-3 text-end">
                        <Link href={`/orders/${order.id}`} className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-camel hover:text-olive">
                          {t("common.view")}
                          <ArrowUpRight size={11} aria-hidden />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {stats.awaitingPayment > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-200/60 bg-amber-50/70 px-4 py-3">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-900">
                <Clock3 size={13} aria-hidden />
                {t("admin.pendingBadge", { count: stats.awaitingPayment })}
              </p>
              <Link href="/admin/orders?payment=pending_verification" className="text-[11px] font-bold text-amber-900 underline underline-offset-2">
                {t("admin.reviewPayments")}
              </Link>
            </div>
          ) : null}
        </section>

        <div className="space-y-4">
          <section className="card p-4 sm:p-5">
            <h2 className="font-display text-[15px] font-semibold text-ink">{t("admin.quickActions")}</h2>
            <div className="mt-3 grid gap-2">
              <Link href="/admin/products" className="flex items-center gap-2.5 rounded-xl border border-olive/10 bg-white/60 px-3 py-2.5 text-[11.5px] font-semibold text-ink/80 transition hover:border-olive/25 hover:bg-white">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-olive/10 text-olive"><ShoppingBag size={13} aria-hidden /></span>
                <span className="flex-1">{t("admin.addProduct")}</span>
                <ArrowRight size={12} className="text-muted rtl:-scale-x-100" aria-hidden />
              </Link>
              <Link href="/admin/orders?payment=pending_verification" className="flex items-center gap-2.5 rounded-xl border border-olive/10 bg-white/60 px-3 py-2.5 text-[11.5px] font-semibold text-ink/80 transition hover:border-olive/25 hover:bg-white">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-100 text-amber-700"><Clock3 size={13} aria-hidden /></span>
                <span className="flex-1">{t("admin.reviewPayments")}</span>
                {stats.awaitingPayment > 0 ? <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-800">{stats.awaitingPayment}</span> : null}
              </Link>
              <a href="/api/admin/export" className="flex items-center gap-2.5 rounded-xl border border-olive/10 bg-white/60 px-3 py-2.5 text-[11.5px] font-semibold text-ink/80 transition hover:border-olive/25 hover:bg-white">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700"><FileSpreadsheet size={13} aria-hidden /></span>
                <span className="flex-1">{t("admin.exportBackup")}</span>
                <ArrowRight size={12} className="text-muted rtl:-scale-x-100" aria-hidden />
              </a>
            </div>
          </section>

          <section className="card p-4 sm:p-5">
            <h2 className="font-display text-[15px] font-semibold text-ink">{t("admin.integrations")}</h2>
            <div className="mt-3 space-y-2">
              {[
                { label: t("admin.emailStatus"), icon: Mail, on: integrations.email },
                { label: t("admin.sheetsStatus"), icon: Database, on: integrations.sheets },
                { label: t("admin.aiStatus"), icon: BrainCircuit, on: integrations.ai },
                { label: "Google Sign-In", icon: Sparkles, on: integrations.google },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.label} className="flex items-center gap-2.5 rounded-xl bg-sand/40 px-2.5 py-2">
                    <Icon size={13} className={item.on ? "text-camel" : "text-muted/50"} aria-hidden />
                    <span className="flex-1 text-[11px] font-medium text-ink/75">{item.label}</span>
                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold ${item.on ? "bg-emerald-100 text-emerald-800" : "bg-stone-200/70 text-stone-600"}`}>
                      {item.on ? <Check size={9} aria-hidden /> : null}
                      {item.on ? t("admin.configured") : t("admin.notConfigured")}
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="mt-3 text-[10px] leading-relaxed text-muted/80">{t("admin.integrationHint")}</p>
            {integrations.sheetUrl ? (
              <a href={integrations.sheetUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-[10.5px] font-semibold text-camel hover:text-olive">
                {t("admin.sheetLink")} ↗
              </a>
            ) : null}
          </section>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.3fr_1fr] xl:items-start">
        <section className="card p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-display text-[15px] font-semibold text-ink">
              <AlertTriangle size={14} className="text-amber-600" aria-hidden />
              {t("admin.lowStockTitle")}
            </h2>
            <Link href="/admin/products" className="text-[10.5px] font-semibold text-camel hover:text-olive">{t("common.viewAll")}</Link>
          </div>
          {lowStock.length === 0 ? (
            <p className="py-5 text-center text-[11.5px] text-muted">{t("admin.lowStockEmpty")}</p>
          ) : (
            <div className="mt-2 divide-y divide-olive/8">
              {lowStock.slice(0, 5).map((product) => (
                <div key={product.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-[11.5px] font-semibold text-ink/80">{language === "ar" ? product.titleAr || product.titleEn : product.titleEn}</p>
                    <p className="text-[9.5px] text-muted">{categoryLabel(product.category, language)}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-bold ${product.stock === 0 ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800"}`}>
                    {t("admin.lowStockCount", { count: product.stock })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card p-4 sm:p-5">
          <h2 className="font-display text-[15px] font-semibold text-ink">{t("admin.activity")}</h2>
          {activity.length === 0 ? (
            <p className="py-5 text-center text-[11.5px] text-muted">{t("admin.noActivity")}</p>
          ) : (
            <ol className="mt-3 space-y-3">
              {activity.slice(0, 6).map((item) => (
                <li key={item.id} className="flex gap-2.5">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-camel" aria-hidden />
                  <div className="min-w-0">
                    <p className="text-[10.5px] font-bold uppercase tracking-wide text-camel/80">
                      {activityActionLabel(item.action, language)}
                    </p>
                    <p className="line-clamp-2 text-[11px] leading-relaxed text-ink/65">{item.detail}</p>
                    <p className="mt-0.5 text-[9.5px] text-muted/70">
                      {formatDateShort(item.createdAt, language)}
                      {item.actorEmail ? ` · ${item.actorEmail}` : ""}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <p className="text-[10px] text-muted/70">
        {t("admin.paidRevenueNote")} · {t("admin.exportNote")}
      </p>
    </div>
  );
}
