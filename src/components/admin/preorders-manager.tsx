"use client";

import { useState } from "react";
import { Loader2, Pencil, Search, ShieldCheck, Truck, X } from "lucide-react";
import { useI18n } from "@/components/providers/language-provider";
import { useToast } from "@/components/providers/toast-provider";
import { ApiClientError, apiFetch } from "@/lib/client-api";
import { formatDate, formatEGP } from "@/lib/format";
import { PRE_ORDER_STATUSES } from "@/lib/constants";
import { preOrderStatusLabel } from "@/lib/labels";
import type { PreOrder, PreOrderStatus } from "@/lib/types";

type StatusFilter = PreOrderStatus | "all";

export function PreOrdersManager({
  initialPreOrders,
}: {
  initialPreOrders: PreOrder[];
}) {
  const { t, te, language } = useI18n();
  const { toast } = useToast();
  const [preOrders, setPreOrders] = useState(initialPreOrders);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [visible, setVisible] = useState(20);
  const [editing, setEditing] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ status: "submitted" as PreOrderStatus, note: "" });
  const [acting, setActing] = useState(false);

  const filtered = preOrders.filter((po) => {
    if (status !== "all" && po.status !== status) return false;
    const term = query.trim().toLowerCase();
    if (!term) return true;
    return [
      po.id,
      po.customerName,
      po.email,
      po.phone,
      po.details,
      po.titleEn ?? "",
      po.titleAr ?? "",
    ]
      .join(" ")
      .toLowerCase()
      .includes(term);
  });

  const shown = filtered.slice(0, visible);

  const openEdit = (po: PreOrder) => {
    setEditing(po.id);
    setEditForm({ status: po.status, note: po.adminNote ?? "" });
  };

  const closeEdit = () => {
    if (acting) return;
    setEditing(null);
  };

  const saveEdit = async (preOrder: PreOrder) => {
    if (acting || !editing) return;
    setActing(true);
    try {
      const data = await apiFetch<{ ok: true; preOrder: PreOrder }>(
        `/api/admin/pre-orders/${editing}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            status: editForm.status,
            note: editForm.note.trim() || null,
          }),
        },
      );
      setPreOrders((current) =>
        current.map((po) => (po.id === editing ? data.preOrder : po)),
      );
      setEditing(null);
      toast(t("toast.preorderUpdated"), "success");
    } catch (caught) {
      toast(
        caught instanceof ApiClientError ? te(caught.code) : t("errors.generic"),
        "error",
      );
    } finally {
      setActing(false);
    }
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Hiking Camel · {t("admin.navPreOrders")}</p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            {t("admin.preOrdersTitle")}
          </h1>
          <p className="mt-1 max-w-xl text-[12.5px] leading-relaxed text-muted">
            {t("admin.preOrdersSub")}
          </p>
        </div>
      </header>

      <div className="card p-3 sm:p-4">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <label className="relative flex-1">
            <span className="sr-only">{t("common.search")}</span>
            <Search
              size={16}
              className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-muted"
              aria-hidden
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("admin.searchPreOrders")}
              className="h-10 w-full rounded-full border border-olive/15 bg-white/85 ps-10 pe-4 text-[12px] outline-none transition placeholder:text-muted/60 focus:border-camel focus:ring-2 focus:ring-camel/15"
            />
          </label>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <label className="flex items-center gap-1.5">
              <span className="sr-only">{t("admin.filterStatus")}</span>
              <select
                value={status}
                onChange={(event) => setStatus(event.target.value as StatusFilter)}
                className="h-10 w-full rounded-full border border-olive/15 bg-white/85 px-3 text-[11.5px] font-medium outline-none focus:border-camel focus:ring-2 focus:ring-camel/15 sm:w-auto"
                aria-label={t("admin.filterStatus")}
              >
                <option value="all">{t("admin.filterStatus")}: {t("common.all")}</option>
                {PRE_ORDER_STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {preOrderStatusLabel(value, language)}
                  </option>
                ))}
              </select>
            </label>
            {query.trim() !== "" || status !== "all" ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setStatus("all");
                }}
                className="col-span-2 h-10 rounded-full border border-olive/15 px-3 text-[11px] font-semibold text-muted transition hover:border-olive/30 hover:text-ink sm:col-span-1"
              >
                {t("admin.clearFilters")}
              </button>
            ) : null}
          </div>

          <span className="shrink-0 text-[11px] text-muted sm:ps-1">
            {filtered.length === 1
              ? t("admin.preOrdersCountOne")
              : t("admin.preOrdersCount", { count: filtered.length })}
          </span>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card p-8 text-center">
          <Truck size={28} className="mx-auto text-muted/40" aria-hidden />
          <p className="mt-3 font-semibold text-ink">{query || status !== "all" ? t("admin.noMatchingPreOrders") : t("admin.noPreOrders")}</p>
          <p className="mt-1 text-[12px] text-muted">
            {query || status !== "all" ? t("admin.clearFilters") : t("admin.preOrdersSub")}
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {shown.map((po) => (
            <article key={po.id} className="card overflow-hidden">
              <header className="flex flex-wrap items-start justify-between gap-2 border-b border-olive/10 bg-sand/25 px-4 py-3 sm:px-5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[12.5px] font-bold text-ink" dir="ltr">
                      {po.id.slice(0, 8).toUpperCase()}
                    </p>
                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wide ${
                      po.status === "submitted" || po.status === "reviewing" || po.status === "quoted"
                        ? "bg-camel/15 text-camel"
                        : po.status === "confirmed" || po.status === "fulfilled"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-stone-200/70 text-stone-600"
                    }`}>
                      {preOrderStatusLabel(po.status, language)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[10.5px] text-muted">
                    {formatDate(po.createdAt, language)} · {po.kind === "product" ? t("admin.preOrderKindProduct") : t("admin.preOrderKindCustom")}
                  </p>
                </div>
                <span className="ms-1 text-[13px] font-bold text-olive">
                  {po.budgetCents ? formatEGP(po.budgetCents, language) : t("admin.noBudget")}
                </span>
              </header>

              <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[1.45fr_1fr]">
                <div className="min-w-0">
                  <div className="grid gap-x-4 gap-y-1.5 text-[11.5px] sm:grid-cols-2">
                    <p className="font-semibold text-ink">{po.customerName}</p>
                    <p className="flex items-center gap-1.5 text-muted" dir="ltr">
                      <span aria-hidden>📞</span>
                      {po.phone}
                    </p>
                    <p className="flex items-center gap-1.5 text-muted sm:col-span-2" dir="ltr">
                      <span aria-hidden>✉️</span>
                      {po.email}
                    </p>
                  </div>

                  <div className="mt-3 rounded-xl border border-olive/10 bg-white/60 p-3">
                    <p className="text-[9px] font-bold uppercase tracking-wide text-muted">
                      {t("admin.preOrderItem")}
                    </p>
                    <p className="mt-1 text-[12px] font-semibold text-ink">
                      {po.kind === "product" ? (po.titleEn ?? po.titleAr ?? t("admin.unknownProduct")) : t("admin.preOrderKindCustom")}
                    </p>
                  </div>

                  <div className="mt-2.5 rounded-xl bg-sand/50 px-3 py-2">
                    <p className="text-[9px] font-bold uppercase tracking-wide text-muted">
                      {t("admin.preOrderDetails")}
                    </p>
                    <p className="mt-0.5 whitespace-pre-line text-[11px] leading-relaxed text-ink/75">
                      {po.details}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-olive/10 bg-sand/25 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-ink">
                      <ShieldCheck size={13} className="text-camel" aria-hidden />
                      {t("admin.preOrderActions")}
                    </p>
                  </div>

                  {editing === po.id ? (
                    <form onSubmit={(e) => { e.preventDefault(); saveEdit(po); }} className="mt-3 space-y-3">
                      <div>
                        <label htmlFor={`status-${po.id}`} className="field-label">
                          {t("admin.preOrderStatus")}
                        </label>
                        <select
                          id={`status-${po.id}`}
                          value={editForm.status}
                          onChange={(e) => setEditForm((c) => ({ ...c, status: e.target.value as PreOrderStatus }))}
                          className="field-input"
                        >
                          {PRE_ORDER_STATUSES.map((value) => (
                            <option key={value} value={value}>
                              {preOrderStatusLabel(value, language)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor={`note-${po.id}`} className="field-label">
                          {t("admin.adminNote")}
                        </label>
                        <textarea
                          id={`note-${po.id}`}
                          value={editForm.note}
                          onChange={(e) => setEditForm((c) => ({ ...c, note: e.target.value }))}
                          maxLength={500}
                          rows={3}
                          className="field-textarea"
                          placeholder={t("admin.adminNotePlaceholder")}
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <button type="button" onClick={closeEdit} disabled={acting} className="btn-secondary min-h-9 px-3 text-[11.5px]">
                          {t("common.cancel")}
                        </button>
                        <button type="submit" disabled={acting} className="btn-primary min-h-9 px-3 text-[11.5px]">
                          {acting ? (
                            <>
                              <Loader2 size={14} className="animate-spin" aria-hidden />
                              {t("common.saving")}
                            </>
                          ) : (
                            <>
                              <Pencil size={14} aria-hidden />
                              {t("common.save")}
                            </>
                          )}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openEdit(po)}
                      className="mt-2 w-full btn-secondary min-h-9"
                    >
                      <Pencil size={14} aria-hidden />
                      {t("admin.editPreOrder")}
                    </button>
                  )}

                  <div className="mt-2 flex items-center justify-between gap-2 text-[9.5px] text-muted">
                    <a
                      href={`mailto:${po.email}?subject=${encodeURIComponent(`Pre-order ${po.id.slice(0, 8)}`)}`}
                      className="inline-flex items-center gap-1 font-semibold text-camel hover:text-olive"
                    >
                      <span aria-hidden>✉️</span>
                      {t("orders.emailSupport")}
                    </a>
                  </div>
                </div>
              </div>
            </article>
          ))}

          {filtered.length > visible ? (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => setVisible((value) => value + 20)}
                className="btn-secondary min-h-10 px-5 text-[11.5px]"
              >
                {t("common.viewAll")} ({filtered.length - visible})
              </button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}