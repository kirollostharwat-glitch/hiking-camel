"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  FileSpreadsheet,
  Loader2,
  Mail,
  MapPin,
  Package,
  Pencil,
  Phone,
  ReceiptText,
  Save,
  Search,
  ShieldCheck,
  Store,
  Trash2,
  Truck,
  XCircle,
} from "lucide-react";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/feedback";
import { PaymentBadge, StatusBadge } from "@/components/ui/status-badge";
import { useI18n } from "@/components/providers/language-provider";
import { useToast } from "@/components/providers/toast-provider";
import { ApiClientError, apiFetch } from "@/lib/client-api";
import { ORDER_STATUSES, PAYMENT_STATUSES } from "@/lib/constants";
import {
  orderStatusLabel,
  paymentMethodLabel,
  paymentStatusLabel,
} from "@/lib/labels";
import { formatDate, formatEGP, localizedTitle } from "@/lib/format";
import type { Order, OrderStatus, PaymentStatus } from "@/lib/types";

type StatusFilter = OrderStatus | "all";
type PaymentFilter = PaymentStatus | "all";
type ActionResponse = {
  ok: true;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  changed: boolean;
};

const NEEDS_VERIFICATION: PaymentStatus = "pending_verification";

export function OrdersManager({
  initialOrders,
  initialStatus = "all",
  initialPayment = "all",
}: {
  initialOrders: Order[];
  initialStatus?: StatusFilter;
  initialPayment?: PaymentFilter;
}) {
  const { t, te, language } = useI18n();
  const { toast } = useToast();
  const [orders, setOrders] = useState(initialOrders);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>(initialStatus);
  const [payment, setPayment] = useState<PaymentFilter>(initialPayment);
  const [visible, setVisible] = useState(20);
  const [drafts, setDrafts] = useState<Record<string, OrderStatus>>({});
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [verifyTarget, setVerifyTarget] = useState<Order | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Order | null>(null);
  const [note, setNote] = useState("");
  const [acting, setActing] = useState(false);
  const [statusBusy, setStatusBusy] = useState<string | null>(null);
  const [editTarget, setEditTarget] = useState<Order | null>(null);
  const [editForm, setEditForm] = useState<Partial<{
    customerName: string;
    phone: string;
    address: string;
    notes: string;
    adminNote: string;
    items: Array<{ productId: string; quantity: number }>;
    fulfillmentMethod: "delivery" | "pickup";
    shippingZoneId: string | null;
    paymentMethod: "cod" | "instapay";
    paymentStatus: PaymentStatus;
    status: OrderStatus;
    discountType: "none" | "fixed" | "percent";
    discountValue: number;
    discountReason: string | null;
  }>>({});
  const [editBusy, setEditBusy] = useState(false);
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});
  const [products, setProducts] = useState<{ id: string; titleEn: string; titleAr: string; priceCents: number; stock: number }[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<Order | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Refs for edit modal auto-focus
  const customerNameInputRef = useRef<HTMLInputElement>(null);
  const editFormRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    setVisible(20);
  }, [query, status, payment]);

  // Auto-focus first field when edit modal opens
  useEffect(() => {
    if (editTarget && customerNameInputRef.current) {
      // Small timeout to ensure modal is rendered
      setTimeout(() => {
        customerNameInputRef.current?.focus();
      }, 50);
    }
  }, [editTarget]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return orders.filter((order) => {
      if (status !== "all" && order.status !== status) return false;
      if (payment !== "all" && order.paymentStatus !== payment) return false;
      if (!term) return true;
      return [
        order.orderNumber,
        order.customerName,
        order.phone,
        order.userEmail ?? "",
        order.items?.map((item) => `${item.titleEn} ${item.titleAr}`).join(" ") ?? "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(term);
    });
  }, [orders, query, status, payment]);

  const shown = filtered.slice(0, visible);
  const pendingCount = orders.filter(
    (order) => order.paymentStatus === NEEDS_VERIFICATION,
  ).length;
  const hasFilters = query.trim() !== "" || status !== "all" || payment !== "all";

  const patchOrder = (id: string, patch: Partial<Order>) => {
    setOrders((current) =>
      current.map((order) => (order.id === id ? { ...order, ...patch } : order)),
    );
  };

  const clearFilters = () => {
    setQuery("");
    setStatus("all");
    setPayment("all");
  };

  const openVerify = (order: Order) => {
    setReceiptOrder(null);
    setNote("");
    setVerifyTarget(order);
  };

  const openReject = (order: Order) => {
    setReceiptOrder(null);
    setNote("");
    setRejectTarget(order);
  };

  const runPaymentAction = async (
    order: Order,
    action: "verify_payment" | "reject_payment",
  ) => {
    if (acting) return;
    setActing(true);
    try {
      const data = await apiFetch<ActionResponse>(
        `/api/admin/orders/${order.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ action, note: note.trim() }),
        },
      );
      patchOrder(order.id, {
        status: data.status,
        paymentStatus: data.paymentStatus,
        adminNote: note.trim() || order.adminNote,
        verifiedAt: data.paymentStatus === "verified" ? new Date().toISOString() : order.verifiedAt,
      });
      toast(
        t(action === "verify_payment" ? "toast.paymentVerified" : "toast.paymentRejected"),
        "success",
      );
      setVerifyTarget(null);
      setRejectTarget(null);
      setNote("");
    } catch (caught) {
      toast(
        caught instanceof ApiClientError ? te(caught.code) : t("errors.generic"),
        "error",
      );
    } finally {
      setActing(false);
    }
  };

  const deleteOrder = async (order: Order) => {
    if (deleting) return;
    setDeleting(true);
    try {
      await apiFetch<{ ok: true }>(`/api/admin/orders/${order.id}`, {
        method: "DELETE",
      });
      setOrders((current) => current.filter((o) => o.id !== order.id));
      toast(t("toast.orderDeleted"), "success");
      setDeleteTarget(null);
    } catch (caught) {
      toast(
        caught instanceof ApiClientError ? te(caught.code) : t("errors.generic"),
        "error",
      );
    } finally {
      setDeleting(false);
    }
  };

  const updateStatus = async (order: Order) => {
    const target = drafts[order.id] ?? order.status;
    if (target === order.status) return;
    if (
      order.paymentMethod === "instapay" &&
      order.paymentStatus !== "verified" &&
      ["confirmed", "shipped", "delivered"].includes(target)
    ) {
      toast(t("admin.verifyFirst"), "error");
      return;
    }

    setStatusBusy(order.id);
    try {
      const data = await apiFetch<ActionResponse>(
        `/api/admin/orders/${order.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ action: "update_status", status: target }),
        },
      );
      patchOrder(order.id, { status: data.status, paymentStatus: data.paymentStatus });
      setDrafts((current) => {
        const next = { ...current };
        delete next[order.id];
        return next;
      });
      toast(t("admin.statusUpdated"), "success");
    } catch (caught) {
      toast(
        caught instanceof ApiClientError ? te(caught.code) : t("errors.generic"),
        "error",
      );
    } finally {
      setStatusBusy(null);
    }
  };

  const openEdit = async (order: Order) => {
    setEditTarget(order);
    setEditForm({
      customerName: order.customerName,
      phone: order.phone,
      address: order.address,
      notes: order.notes ?? "",
      adminNote: order.adminNote ?? "",
      items: order.items?.map((item) => ({ productId: item.productId, quantity: item.quantity })) ?? [],
      fulfillmentMethod: order.fulfillmentMethod,
      shippingZoneId: order.shippingZoneId,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      status: order.status,
      discountType: order.discountType,
      discountValue: order.discountValue,
      discountReason: order.discountReason ?? "",
    });
    setEditErrors({});
    try {
      const res = await fetch("/api/admin/products?list=1", { credentials: "same-origin" });
      if (res.ok) {
        const data = await res.json() as { products: Array<{ id: string; titleEn: string; titleAr: string; priceCents: number; stock: number }> };
        setProducts(data.products);
      }
    } catch {}
  };

  const closeEdit = () => {
    if (editBusy) return;
    setEditTarget(null);
    setEditForm({});
    setEditErrors({});
  };

  const runEditOrder = async (order: Order) => {
    if (editBusy || !editTarget) return;
    setEditBusy(true);
    setEditErrors({});
    try {
      const data = await apiFetch<{ ok: true; order: Order }>(
        `/api/admin/orders/${order.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            action: "edit",
            ...editForm,
            items: editForm.items?.map((i) => ({ productId: i.productId, quantity: i.quantity })) ?? [],
            shippingZoneId: editForm.fulfillmentMethod === "pickup" ? null : editForm.shippingZoneId,
            discountValue: editForm.discountType === "none" ? 0 : editForm.discountValue,
          }),
        },
      );
      patchOrder(order.id, data.order);
      closeEdit();
      toast(t("toast.orderEdited"), "success");
    } catch (caught) {
      if (caught instanceof ApiClientError) {
        setEditErrors(caught.fields ?? {});
        toast(te(caught.code), "error");
      } else {
        toast(t("errors.generic"), "error");
      }
    } finally {
      setEditBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Hiking Camel · {t("admin.navOrders")}</p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            {t("admin.ordersTitle")}
          </h1>
          <p className="mt-1 max-w-xl text-[12.5px] leading-relaxed text-muted">
            {t("admin.ordersSub")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {pendingCount > 0 ? (
            <button
              type="button"
              onClick={() => {
                setPayment(NEEDS_VERIFICATION);
                setStatus("all");
                setQuery("");
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] font-bold text-amber-900 transition hover:bg-amber-100"
            >
              <Clock3 size={13} aria-hidden />
              {t("admin.pendingBadge", { count: pendingCount })}
            </button>
          ) : null}
          <a href="/api/admin/export" className="btn-secondary min-h-9 px-3 text-[11px]">
            <FileSpreadsheet size={13} aria-hidden />
            {t("admin.exportExcel")}
          </a>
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
              placeholder={t("admin.searchOrders")}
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
                {ORDER_STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {orderStatusLabel(value, language)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-1.5">
              <span className="sr-only">{t("admin.filterPayment")}</span>
              <select
                value={payment}
                onChange={(event) => setPayment(event.target.value as PaymentFilter)}
                className="h-10 w-full rounded-full border border-olive/15 bg-white/85 px-3 text-[11.5px] font-medium outline-none focus:border-camel focus:ring-2 focus:ring-camel/15 sm:w-auto"
                aria-label={t("admin.filterPayment")}
              >
                <option value="all">{t("admin.filterPayment")}: {t("common.all")}</option>
                {PAYMENT_STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {paymentStatusLabel(value, language)}
                  </option>
                ))}
              </select>
            </label>
            {hasFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="col-span-2 h-10 rounded-full border border-olive/15 px-3 text-[11px] font-semibold text-muted transition hover:border-olive/30 hover:text-ink sm:col-span-1"
              >
                {t("admin.clearFilters")}
              </button>
            ) : null}
          </div>

          <span className="shrink-0 text-[11px] text-muted sm:ps-1">
            {filtered.length === 1
              ? t("admin.ordersCountOne")
              : t("admin.ordersCount", { count: filtered.length })}
          </span>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Package size={22} aria-hidden />}
          title={hasFilters ? t("admin.noMatchingOrders") : t("admin.noOrders")}
          body={hasFilters ? undefined : t("admin.ordersSub")}
          action={
            hasFilters ? (
              <button type="button" onClick={clearFilters} className="btn-secondary">
                {t("admin.clearFilters")}
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-3.5">
          {shown.map((order) => {
            const pending = order.paymentStatus === NEEDS_VERIFICATION;
            const draftStatus = drafts[order.id] ?? order.status;
            return (
              <article key={order.id} className="card overflow-hidden">
                <header className="flex flex-wrap items-start justify-between gap-2 border-b border-olive/10 bg-sand/25 px-4 py-3 sm:px-5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[12.5px] font-bold text-ink" dir="ltr">
                        {order.orderNumber}
                      </p>
                      {pending ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wide text-amber-900">
                          <Clock3 size={10} aria-hidden />
                          {t("admin.verificationNeeded")}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-[10.5px] text-muted">
                      {formatDate(order.createdAt, language)}
                      {order.userEmail ? ` · ${order.userEmail}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={order.status} />
                    <PaymentBadge status={order.paymentStatus} />
                    <span className="ms-1 text-[13px] font-bold text-olive">
                      {formatEGP(order.totalCents, language)}
                    </span>
                  </div>
                </header>

                <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[1.45fr_1fr]">
                  <div className="min-w-0">
                    <div className="grid gap-x-4 gap-y-1.5 text-[11.5px] sm:grid-cols-2">
                      <p className="font-semibold text-ink">{order.customerName}</p>
                      <p className="flex items-center gap-1.5 text-muted" dir="ltr">
                        <Phone size={12} className="shrink-0" aria-hidden />
                        {order.phone}
                      </p>
                      <p className="flex items-start gap-1.5 text-muted sm:col-span-2">
                        <MapPin size={12} className="mt-0.5 shrink-0" aria-hidden />
                        {order.address}
                      </p>
                    </div>

                    <ul className="mt-3 divide-y divide-olive/8 rounded-xl border border-olive/10 bg-white/60">
                      {order.items?.map((item) => (
                        <li key={item.id} className="flex items-center gap-2.5 px-2.5 py-2">
                          <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-olive/10 bg-sand/40">
                            <Image
                              src={item.imageUrl}
                              alt=""
                              fill
                              sizes="36px"
                              className="object-contain p-0.5"
                            />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="line-clamp-1 block text-[11px] font-semibold text-ink/85">
                              {localizedTitle(item, language)}
                            </span>
                            <span className="text-[9.5px] text-muted">
                              {formatEGP(item.unitPriceCents, language)} × {item.quantity}
                            </span>
                          </span>
                          <span className="text-[10.5px] font-bold text-olive">
                            {formatEGP(item.lineTotalCents, language)}
                          </span>
                        </li>
                      ))}
                    </ul>

                    {order.notes ? (
                      <div className="mt-2.5 rounded-xl bg-sand/50 px-3 py-2">
                        <p className="text-[9px] font-bold uppercase tracking-wide text-muted">
                          {t("admin.notesFromClient")}
                        </p>
                        <p className="mt-0.5 whitespace-pre-line text-[11px] leading-relaxed text-ink/75">
                          {order.notes}
                        </p>
                      </div>
                    ) : null}

                    {order.adminNote ? (
                      <div className="mt-2.5 rounded-xl border border-camel/20 bg-camel/[0.05] px-3 py-2">
                        <p className="text-[9px] font-bold uppercase tracking-wide text-camel">
                          {t("admin.adminNote")}
                        </p>
                        <p className="mt-0.5 whitespace-pre-line text-[11px] leading-relaxed text-ink/75">
                          {order.adminNote}
                        </p>
                      </div>
                    ) : null}
                  </div>

                  <div className="rounded-2xl border border-olive/10 bg-sand/25 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-ink">
                        <ShieldCheck size={13} className="text-camel" aria-hidden />
                        {t("admin.paymentSection")}
                      </p>
                      <span className="text-[10.5px] font-semibold text-muted">
                        {paymentMethodLabel(order.paymentMethod, language)}
                      </span>
                    </div>

                    {order.paymentMethod === "instapay" ? (
                      <div className="mt-2.5">
                        {order.receiptPath ? (
                          <button
                            type="button"
                            onClick={() => setReceiptOrder(order)}
                            className="group relative flex w-full items-center gap-2.5 rounded-xl border border-olive/10 bg-white/80 p-2 text-start transition hover:border-camel/40"
                          >
                            <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-olive/10 bg-sand/40">
                              <Image
                                src={`/api/orders/${order.id}/receipt`}
                                alt={t("admin.viewReceipt")}
                                fill
                                sizes="56px"
                                unoptimized
                                className="object-cover"
                              />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="flex items-center gap-1 text-[10.5px] font-semibold text-camel">
                                <ReceiptText size={11} aria-hidden />
                                {t("admin.viewReceipt")}
                              </span>
                              <span className="mt-0.5 block text-[9px] text-muted/70">
                                {order.receiptSize
                                  ? `${(order.receiptSize / 1024 / 1024).toFixed(2)} MB`
                                  : t("admin.receiptProof")}
                              </span>
                            </span>
                          </button>
                        ) : (
                          <p className="rounded-xl bg-amber-50 px-2.5 py-2 text-[10px] text-amber-900">
                            {t("admin.receiptMissing")}
                          </p>
                        )}
                        {order.transactionRef ? (
                          <p className="mt-1.5 truncate text-[9.5px] text-muted" dir="ltr">
                            {t("admin.transactionRef")}: {order.transactionRef}
                          </p>
                        ) : null}
                      </div>
                    ) : (
                      <p className="mt-2 rounded-xl bg-white/70 px-2.5 py-2 text-[10px] leading-relaxed text-muted">
                        {t("checkout.codNote")}
                      </p>
                    )}

                    {pending ? (
                      <div className="mt-3 rounded-xl border border-amber-300/70 bg-amber-50 px-2.5 py-2">
                        <p className="flex items-center gap-1 text-[10px] font-bold text-amber-900">
                          <AlertTriangle size={11} aria-hidden />
                          {t("admin.verificationNeeded")}
                        </p>
                        <div className="mt-2 grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => openVerify(order)}
                            className="inline-flex min-h-8 items-center justify-center gap-1 rounded-lg bg-emerald-700 px-2 text-[10.5px] font-semibold text-white transition hover:bg-emerald-800"
                          >
                            <CheckCircle2 size={12} aria-hidden />
                            {t("admin.verifyPayment")}
                          </button>
                          <button
                            type="button"
                            onClick={() => openReject(order)}
                            className="inline-flex min-h-8 items-center justify-center gap-1 rounded-lg border border-red-200 bg-white px-2 text-[10.5px] font-semibold text-red-700 transition hover:bg-red-50"
                          >
                            <XCircle size={12} aria-hidden />
                            {t("admin.rejectPayment")}
                          </button>
                        </div>
                      </div>
                    ) : null}

                    <div className="mt-3 border-t border-olive/10 pt-2.5">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor={`status-${order.id}`}
                          className="text-[9px] font-bold uppercase tracking-wide text-muted"
                        >
                          {t("admin.updateStatus")}
                        </label>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(order)}
                            disabled={statusBusy === order.id || editBusy || editTarget?.id === order.id}
                            className="h-8 shrink-0 rounded-lg border border-olive/15 bg-white px-2.5 text-[10px] font-semibold text-ink/75 transition hover:bg-sand hover:border-camel/30 disabled:opacity-40"
                          >
                            <Pencil size={13} className="mx-auto" aria-hidden />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(order)}
                            disabled={deleting || editBusy || editTarget?.id === order.id}
                            className="h-8 shrink-0 rounded-lg border border-red-200 bg-white px-2.5 text-[10px] font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-40"
                          >
                            <Trash2 size={13} className="mx-auto" aria-hidden />
                          </button>
                        </div>
                      </div>
                      <div className="mt-1 flex gap-1.5">
                        <select
                          id={`status-${order.id}`}
                          value={draftStatus}
                          onChange={(event) =>
                            setDrafts((current) => ({
                              ...current,
                              [order.id]: event.target.value as OrderStatus,
                            }))
                          }
                          className="h-8 min-w-0 flex-1 rounded-lg border border-olive/15 bg-white px-2 text-[10.5px] outline-none focus:border-camel focus:ring-2 focus:ring-camel/15"
                        >
                          {ORDER_STATUSES.map((value) => (
                            <option key={value} value={value}>
                              {orderStatusLabel(value, language)}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => void updateStatus(order)}
                          disabled={statusBusy === order.id || draftStatus === order.status}
                          className="h-8 shrink-0 rounded-lg bg-olive px-2.5 text-[10px] font-semibold text-cream transition hover:bg-olive-deep disabled:opacity-40"
                        >
                          {statusBusy === order.id ? t("common.saving") : t("common.save")}
                        </button>
                      </div>
                      <p className="mt-1.5 text-[8.5px] leading-snug text-muted/70">
                        {t("admin.ascendingNote")}
                      </p>
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-2 text-[9.5px] text-muted">
                      <a
                        href={`mailto:${order.userEmail ?? ""}?subject=${encodeURIComponent(
                          `Order ${order.orderNumber}`,
                        )}`}
                        className="inline-flex items-center gap-1 font-semibold text-camel hover:text-olive"
                      >
                        <Mail size={10} aria-hidden />
                        {t("orders.emailSupport")}
                      </a>
                      <Link
                        href={`/orders/${order.id}`}
                        className="font-semibold text-muted transition hover:text-ink"
                      >
                        {t("admin.jumpToOrder")} ↗
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}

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

      <p className="text-center text-[10.5px] text-muted/70">{t("admin.lightboxHint")}</p>

      <Modal
        open={Boolean(receiptOrder)}
        onClose={() => setReceiptOrder(null)}
        title={
          receiptOrder
            ? t("admin.receiptFor", { order: receiptOrder.orderNumber })
            : ""
        }
        description={t("admin.receiptProof")}
        size="lg"
        footer={
          receiptOrder?.paymentStatus === NEEDS_VERIFICATION ? (
            <>
              <button
                type="button"
                onClick={() => receiptOrder && openReject(receiptOrder)}
                className="btn-danger min-h-10"
              >
                <XCircle size={15} aria-hidden />
                {t("admin.rejectPayment")}
              </button>
              <button
                type="button"
                onClick={() => receiptOrder && openVerify(receiptOrder)}
                className="btn-primary min-h-10"
              >
                <CheckCircle2 size={15} aria-hidden />
                {t("admin.verifyPayment")}
              </button>
            </>
          ) : (
            <button type="button" className="btn-secondary" onClick={() => setReceiptOrder(null)}>
              {t("common.close")}
            </button>
          )
        }
      >
        {receiptOrder ? (
          <>
            <div className="rounded-2xl border border-olive/10 bg-sand/40 p-2">
              <Image
                src={`/api/orders/${receiptOrder.id}/receipt`}
                alt={t("admin.receiptProof")}
                width={1000}
                height={1300}
                unoptimized
                className="mx-auto max-h-[65vh] w-auto rounded-xl object-contain"
              />
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
              <span>
                {paymentMethodLabel(receiptOrder.paymentMethod, language)} ·{" "}
                {formatEGP(receiptOrder.totalCents, language)}
              </span>
              <a
                href={`/api/orders/${receiptOrder.id}/receipt`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-camel hover:text-olive"
              >
                {t("admin.viewReceipt")} ↗
              </a>
            </div>
            <p className="mt-2 text-[10px] leading-relaxed text-muted/70">
              {t("admin.lightboxHint")}
            </p>
          </>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(verifyTarget)}
        onClose={() => {
          if (!acting) {
            setVerifyTarget(null);
            setNote("");
          }
        }}
        onConfirm={() => verifyTarget && void runPaymentAction(verifyTarget, "verify_payment")}
        title={t("admin.verifyTitle")}
        description={
          verifyTarget ? t("admin.verifyBody", { order: verifyTarget.orderNumber }) : undefined
        }
        confirmLabel={acting ? t("common.saving") : t("admin.confirmVerify")}
        cancelLabel={t("common.cancel")}
        busy={acting}
      >
        <label htmlFor="verify-note" className="field-label">
          {t("admin.noteLabel")}
        </label>
        <textarea
          id="verify-note"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={500}
          rows={3}
          placeholder={t("admin.notePlaceholder")}
          className="field-textarea min-h-[4.5rem]"
        />
      </ConfirmDialog>

      <ConfirmDialog
        open={Boolean(rejectTarget)}
        onClose={() => {
          if (!acting) {
            setRejectTarget(null);
            setNote("");
          }
        }}
        onConfirm={() => rejectTarget && void runPaymentAction(rejectTarget, "reject_payment")}
        title={t("admin.rejectTitle")}
        description={
          rejectTarget ? t("admin.rejectBody", { order: rejectTarget.orderNumber }) : undefined
        }
        confirmLabel={acting ? t("common.saving") : t("admin.confirmReject")}
        cancelLabel={t("common.cancel")}
        busy={acting}
        tone="danger"
      >
        <label htmlFor="reject-note" className="field-label">
          {t("admin.noteLabel")}
        </label>
        <textarea
          id="reject-note"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={500}
          rows={3}
          placeholder={t("admin.notePlaceholder")}
          className="field-textarea min-h-[4.5rem]"
        />
      </ConfirmDialog>

      <Modal
        open={Boolean(editTarget)}
        onClose={closeEdit}
        title={editTarget ? t("admin.editOrderTitle", { order: editTarget.orderNumber }) : ""}
        size="lg"
        footer={
          <>
            <button type="button" onClick={closeEdit} disabled={editBusy} className="btn-secondary min-h-10">
              {t("common.cancel")}
            </button>
            <button type="button" onClick={() => editTarget && runEditOrder(editTarget)} disabled={editBusy} className="btn-primary min-h-10">
              {editBusy ? (
                <>
                  <Loader2 size={15} className="animate-spin" aria-hidden />
                  {t("common.saving")}
                </>
              ) : (
                <>
                  <Save size={15} aria-hidden />
                  {t("common.save")}
                </>
              )}
            </button>
          </>
        }
      >
        {editTarget ? (
          <form onSubmit={(e) => { e.preventDefault(); runEditOrder(editTarget); }} noValidate className="space-y-4" ref={editFormRef}>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="edit-customerName" className="field-label">
                  {t("admin.editCustomerName")}
                </label>
                <input
                  id="edit-customerName"
                  ref={customerNameInputRef}
                  value={editForm.customerName ?? ""}
                  onChange={(e) => setEditForm((c) => ({ ...c, customerName: e.target.value }))}
                  maxLength={120}
                  className="field-input"
                  aria-invalid={Boolean(editErrors.customerName)}
                  autoFocus
                />
                {editErrors.customerName ? <p className="field-error">{te(editErrors.customerName)}</p> : null}
              </div>
              <div>
                <label htmlFor="edit-phone" className="field-label">
                  {t("admin.editPhone")}
                </label>
                <input
                  id="edit-phone"
                  value={editForm.phone ?? ""}
                  onChange={(e) => setEditForm((c) => ({ ...c, phone: e.target.value }))}
                  maxLength={20}
                  className="field-input"
                  dir="ltr"
                  aria-invalid={Boolean(editErrors.phone)}
                />
                {editErrors.phone ? <p className="field-error">{te(editErrors.phone)}</p> : null}
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="edit-address" className="field-label">
                  {t("admin.editAddress")}
                </label>
                <textarea
                  id="edit-address"
                  value={editForm.address ?? ""}
                  onChange={(e) => setEditForm((c) => ({ ...c, address: e.target.value }))}
                  maxLength={500}
                  rows={3}
                  className="field-textarea"
                  aria-invalid={Boolean(editErrors.address)}
                />
                {editErrors.address ? <p className="field-error">{te(editErrors.address)}</p> : null}
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="edit-notes" className="field-label">
                  {t("admin.editNotes")}
                </label>
                <textarea
                  id="edit-notes"
                  value={editForm.notes ?? ""}
                  onChange={(e) => setEditForm((c) => ({ ...c, notes: e.target.value }))}
                  maxLength={600}
                  rows={2}
                  className="field-textarea"
                  aria-invalid={Boolean(editErrors.notes)}
                />
                {editErrors.notes ? <p className="field-error">{te(editErrors.notes)}</p> : null}
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="edit-adminNote" className="field-label">
                  {t("admin.adminNote")}
                </label>
                <textarea
                  id="edit-adminNote"
                  value={editForm.adminNote ?? ""}
                  onChange={(e) => setEditForm((c) => ({ ...c, adminNote: e.target.value }))}
                  maxLength={500}
                  rows={2}
                  className="field-textarea"
                  placeholder={t("admin.adminNotePlaceholder")}
                />
              </div>
              <div>
                <label htmlFor="edit-fulfillmentMethod" className="field-label">
                  {t("admin.editFulfillmentMethod")}
                </label>
                <select
                  id="edit-fulfillmentMethod"
                  value={editForm.fulfillmentMethod ?? "delivery"}
                  onChange={(e) => setEditForm((c) => ({ ...c, fulfillmentMethod: e.target.value as "delivery" | "pickup" }))}
                  className="field-input"
                >
                  <option value="delivery">{t("admin.fulfillmentDelivery")}</option>
                  <option value="pickup">{t("admin.fulfillmentPickup")}</option>
                </select>
              </div>
              <div>
                <label htmlFor="edit-shippingZoneId" className="field-label">
                  {t("admin.editShippingZone")}
                </label>
                <select
                  id="edit-shippingZoneId"
                  value={editForm.shippingZoneId ?? ""}
                  onChange={(e) => setEditForm((c) => ({ ...c, shippingZoneId: e.target.value || null }))}
                  className="field-input"
                  disabled={editForm.fulfillmentMethod === "pickup"}
                >
                  <option value="">{t("admin.zonePlaceholder")}</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.titleEn}
                    </option>
                  ))}
                </select>
                {editErrors.shippingZoneId ? <p className="field-error">{te(editErrors.shippingZoneId)}</p> : null}
              </div>
              <div>
                <label htmlFor="edit-paymentMethod" className="field-label">
                  {t("admin.editPaymentMethod")}
                </label>
                <select
                  id="edit-paymentMethod"
                  value={editForm.paymentMethod ?? "cod"}
                  onChange={(e) => setEditForm((c) => ({ ...c, paymentMethod: e.target.value as "cod" | "instapay" }))}
                  className="field-input"
                >
                  <option value="cod">{t("checkout.cod")}</option>
                  <option value="instapay">{t("checkout.instapay")}</option>
                </select>
              </div>
              <div>
                <label htmlFor="edit-paymentStatus" className="field-label">
                  {t("admin.editPaymentStatus")}
                </label>
                <select
                  id="edit-paymentStatus"
                  value={editForm.paymentStatus ?? "cod_unpaid"}
                  onChange={(e) => setEditForm((c) => ({ ...c, paymentStatus: e.target.value as PaymentStatus }))}
                  className="field-input"
                >
                  {PAYMENT_STATUSES.map((value) => (
                    <option key={value} value={value}>
                      {paymentStatusLabel(value, language)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="edit-status" className="field-label">
                  {t("admin.editStatus")}
                </label>
                <select
                  id="edit-status"
                  value={editForm.status ?? "pending_confirmation"}
                  onChange={(e) => setEditForm((c) => ({ ...c, status: e.target.value as OrderStatus }))}
                  className="field-input"
                >
                  {ORDER_STATUSES.map((value) => (
                    <option key={value} value={value}>
                      {orderStatusLabel(value, language)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="edit-discountType" className="field-label">
                  {t("admin.editDiscountType")}
                </label>
                <select
                  id="edit-discountType"
                  value={editForm.discountType ?? "none"}
                  onChange={(e) => setEditForm((c) => ({ ...c, discountType: e.target.value as "none" | "fixed" | "percent" }))}
                  className="field-input"
                >
                  <option value="none">{t("admin.discountNone")}</option>
                  <option value="fixed">{t("admin.discountFixed")}</option>
                  <option value="percent">{t("admin.discountPercent")}</option>
                </select>
              </div>
              <div>
                <label htmlFor="edit-discountValue" className="field-label">
                  {t("admin.editDiscountValue")}
                </label>
                <input
                  id="edit-discountValue"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step={editForm.discountType === "percent" ? "1" : "0.01"}
                  max={editForm.discountType === "percent" ? "100" : "1000000"}
                  value={editForm.discountValue ?? 0}
                  onChange={(e) => setEditForm((c) => ({ ...c, discountValue: Number(e.target.value) }))}
                  className="field-input"
                  dir="ltr"
                  disabled={editForm.discountType === "none"}
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="edit-discountReason" className="field-label">
                  {t("admin.editDiscountReason")}
                </label>
                <input
                  id="edit-discountReason"
                  value={editForm.discountReason ?? ""}
                  onChange={(e) => setEditForm((c) => ({ ...c, discountReason: e.target.value }))}
                  maxLength={300}
                  className="field-input"
                  dir={language === "ar" ? "rtl" : "ltr"}
                />
              </div>
            </div>

            <div className="border-t border-olive/10 pt-4">
              <h4 className="font-semibold text-ink">{t("admin.editItems")}</h4>
              <div className="mt-2 space-y-2 max-h-60 overflow-auto">
                {products.length > 0 ? (
                  products.map((product) => {
                    const existingItem = editForm.items?.find((i) => i.productId === product.id);
                    const qty = existingItem?.quantity ?? 0;
                    return (
                      <div key={product.id} className="flex items-center gap-3 rounded-xl border border-olive/10 bg-white/60 p-2">
                        <span className="min-w-0 flex-1 text-[11px] font-medium text-ink">{product.titleEn}</span>
                        <span className="text-[10px] text-muted">{formatEGP(product.priceCents, language)}</span>
                        <input
                          type="number"
                          min={0}
                          max={product.stock + qty}
                          value={qty}
                          onChange={(e) => setEditForm((c) => ({
                            ...c,
                            items: c.items?.filter((i) => i.productId !== product.id).concat(Number(e.target.value) > 0 ? { productId: product.id, quantity: Number(e.target.value) } : []) ?? []
                          }))}
                          className="w-16 h-8 rounded-lg border border-olive/15 bg-white px-2 text-[11px] text-center outline-none focus:border-camel"
                          dir="ltr"
                        />
                        <span className="text-[10px] text-muted">{t("admin.editStock")} {product.stock + qty}</span>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-[11px] text-muted">{t("admin.noProductsForEdit")}</p>
                )}
              </div>
            </div>
          </form>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={() => deleteTarget && deleteOrder(deleteTarget)}
        title={t("admin.deleteOrderTitle")}
        description={
          deleteTarget ? t("admin.deleteOrderBody", { order: deleteTarget.orderNumber }) : undefined
        }
        confirmLabel={deleting ? t("common.saving") : t("admin.deleteOrderConfirm")}
        cancelLabel={t("common.cancel")}
        busy={deleting}
        tone="danger"
      >
        <p className="rounded-xl bg-red-50 px-3 py-2 text-[11.5px] leading-relaxed text-red-800">
          {t("admin.deleteOrderBody", { order: deleteTarget?.orderNumber ?? "" })}
        </p>
      </ConfirmDialog>
    </div>
  );
}
