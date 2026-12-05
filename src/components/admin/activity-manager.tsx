"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Download, Filter, Loader2, Search, Shield } from "lucide-react";
import { useI18n } from "@/components/providers/language-provider";
import { useToast } from "@/components/providers/toast-provider";
import { apiFetch, ApiClientError } from "@/lib/client-api";
import { formatDate, formatDateShort } from "@/lib/format";

type ActivityLogEntry = {
  id: string;
  actorId: string | null;
  actorEmail: string | null;
  actorRole: string | null;
  action: string;
  detail: string;
  ipAddress: string | null;
  createdAt: string;
};

export function ActivityManager() {
  const { t, te, language } = useI18n();
  const { toast } = useToast();
  const [logs, setLogs] = useState<ActivityLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [query, setQuery] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const PAGE_SIZE = 50;

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        limit: String(PAGE_SIZE),
        page: String(page),
      });
      if (query.trim()) params.set("search", query.trim());
      if (actionFilter) params.set("action", actionFilter);
      if (dateFrom) params.set("dateFrom", dateFrom);
      if (dateTo) params.set("dateTo", dateTo);

      const data = await apiFetch<{ logs: ActivityLogEntry[]; total: number }>(
        `/api/admin/activity?${params.toString()}`,
      );
      setLogs(data.logs);
      setTotalPages(Math.ceil(data.total / PAGE_SIZE));
    } catch (caught) {
      toast(caught instanceof ApiClientError ? te(caught.code) : t("errors.generic"), "error");
    } finally {
      setLoading(false);
    }
  }, [page, query, actionFilter, dateFrom, dateTo, t, te, toast]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const getUniqueActions = () => {
    const actions = new Set(logs.map((l) => l.action));
    return Array.from(actions).sort();
  };

  const formatAction = (action: string) => {
    return action.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  };

  const formatRole = (role: string | null) => {
    if (!role) return "—";
    const labels: Record<string, { en: string; ar: string }> = {
      owner: { en: "Owner", ar: "المالك" },
      manager: { en: "Manager", ar: "مدير" },
      orders_only: { en: "Orders Only", ar: "الطلبات فقط" },
      admin: { en: "Admin", ar: "مشرف" },
      client: { en: "Client", ar: "عميل" },
    };
    const label = labels[role];
    return label ? (language === "ar" ? label.ar : label.en) : role;
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Hiking Camel · {t("admin.badge")}</p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            {t("admin.activityTitle")}
          </h1>
          <p className="mt-1 max-w-xl text-[12.5px] leading-relaxed text-muted">
            {t("admin.activitySub")}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            // TODO: Implement CSV export
            toast(t("admin.exportNotImplemented"), "info");
          }}
          className="btn-secondary min-h-9 px-3 text-[11px]"
        >
          <Download size={13} aria-hidden />
          {t("admin.exportCsv")}
        </button>
      </header>

      {/* Filters */}
      <div className="card p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="relative flex-1 sm:max-w-xs">
            <span className="sr-only">{t("common.search")}</span>
            <Search size={16} className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => { setQuery(e.target.value); setPage(1); }}
              placeholder={t("admin.searchActivity")}
              className="h-10 w-full rounded-full border border-olive/15 bg-white/85 ps-10 pe-4 text-[12px] outline-none transition placeholder:text-muted/60 focus:border-camel focus:ring-2 focus:ring-camel/15"
            />
          </label>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <label className="flex items-center gap-1.5 sm:flex-1">
              <span className="sr-only">{t("admin.filterAction")}</span>
              <select
                value={actionFilter}
                onChange={(e) => { setActionFilter(e.target.value); setPage(1); }}
                className="h-10 w-full rounded-full border border-olive/15 bg-white/85 px-3 text-[11.5px] font-medium outline-none focus:border-camel focus:ring-2 focus:ring-camel/15"
                aria-label={t("admin.filterAction")}
              >
                <option value="">{t("admin.filterAction")}: {t("common.all")}</option>
                {getUniqueActions().map((action) => (
                  <option key={action} value={action}>{formatAction(action)}</option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-1.5 sm:flex-1">
              <span className="sr-only">{t("admin.dateFrom")}</span>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
                className="h-10 w-full rounded-full border border-olive/15 bg-white/85 px-3 text-[11.5px] font-medium outline-none focus:border-camel focus:ring-2 focus:ring-camel/15"
                aria-label={t("admin.dateFrom")}
              />
            </label>
            <label className="flex items-center gap-1.5 sm:flex-1">
              <span className="sr-only">{t("admin.dateTo")}</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
                className="h-10 w-full rounded-full border border-olive/15 bg-white/85 px-3 text-[11.5px] font-medium outline-none focus:border-camel focus:ring-2 focus:ring-camel/15"
                aria-label={t("admin.dateTo")}
              />
            </label>
            {(query || actionFilter || dateFrom || dateTo) && (
              <button
                type="button"
                onClick={() => { setQuery(""); setActionFilter(""); setDateFrom(""); setDateTo(""); setPage(1); }}
                className="h-10 rounded-full border border-olive/15 px-3 text-[11px] font-semibold text-muted transition hover:border-olive/30 hover:text-ink"
              >
                {t("admin.clearFilters")}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Logs Table */}
      <section className="card overflow-hidden">
        {logs.length === 0 && !loading ? (
          <div className="p-8 text-center">
            <Shield size={32} className="mx-auto text-muted/30" aria-hidden />
            <p className="mt-3 text-[13px] text-muted">{t("admin.noActivity")}</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[800px] text-start text-[11.5px]">
                <thead>
                  <tr className="border-b border-olive/8 bg-sand/30 text-[9.5px] uppercase tracking-wide text-muted">
                    <th className="px-4 py-2.5 text-start font-semibold">{t("common.date")}</th>
                    <th className="px-3 py-2.5 text-start font-semibold">{t("admin.actor")}</th>
                    <th className="px-3 py-2.5 text-start font-semibold">{t("admin.role")}</th>
                    <th className="px-3 py-2.5 text-start font-semibold">{t("admin.action")}</th>
                    <th className="px-4 py-2.5 text-start font-semibold">{t("admin.detail")}</th>
                    <th className="px-3 py-2.5 text-start font-semibold">{t("admin.ipAddress")}</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <tr key={log.id} className="border-b border-olive/8 last:border-0 hover:bg-sand/20">
                      <td className="whitespace-nowrap px-4 py-3 text-muted">{formatDate(log.createdAt, language)}</td>
                      <td className="px-3 py-3">
                        <div className="font-medium text-ink/80">{log.actorEmail || t("common.notAvailable")}</div>
                        {log.actorId && <div className="text-[9px] text-muted font-mono" dir="ltr">{log.actorId.slice(0, 8)}…</div>}
                      </td>
                      <td className="px-3 py-3">
                        <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold bg-sky-100 text-sky-800">
                          {formatRole(log.actorRole)}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold bg-camel-100 text-camel">
                          {formatAction(log.action)}
                        </span>
                      </td>
                      <td className="px-4 py-3 max-w-xs truncate text-ink/70">{log.detail || "—"}</td>
                      <td className="px-3 py-3 font-mono text-[10px] text-muted" dir="ltr">{log.ipAddress || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 border-t border-olive/10 px-4 py-3">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1 || loading}
                  className="h-9 w-9 rounded-lg border border-olive/15 bg-white/60 text-olive transition hover:bg-sand hover:border-camel/30 disabled:opacity-40"
                  aria-label={t("common.previous")}
                >
                  <ChevronLeft size={16} aria-hidden />
                </button>
                <span className="text-[12px] font-medium text-ink/80">
                  {t("admin.pageOf", { current: page, total: totalPages })}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages || loading}
                  className="h-9 w-9 rounded-lg border border-olive/15 bg-white/60 text-olive transition hover:bg-sand hover:border-camel/30 disabled:opacity-40"
                  aria-label={t("common.next")}
                >
                  <ChevronRight size={16} aria-hidden />
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {loading && (
        <div className="flex justify-center py-8">
          <Loader2 size={24} className="animate-spin text-camel" aria-hidden />
        </div>
      )}
    </div>
  );
}