"use client";

import { useEffect, useRef, useState } from "react";
import {
  CalendarClock,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Package,
  Pencil,
  Plus,
  Save,
  Search,
  Trash2,
  Tag,
} from "lucide-react";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/feedback";
import { useI18n } from "@/components/providers/language-provider";
import { useToast } from "@/components/providers/toast-provider";
import {
  ApiClientError,
  apiFetch,
  errorFields,
} from "@/lib/client-api";
import { formatDateShort, formatEGP } from "@/lib/format";
import type { PromoCode, SessionUser } from "@/lib/types";

type StatusFilter = "all" | "active" | "hidden";

type PromoCodeResponse = { ok: true; promoCode: PromoCode };

export function PromoCodesManager({
  initialPromoCodes,
  user,
}: {
  initialPromoCodes: PromoCode[];
  user: SessionUser;
}) {
  const { t, te, language } = useI18n();
  const { toast } = useToast();
  const [promoCodes, setPromoCodes] = useState(initialPromoCodes);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<PromoCode | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PromoCode | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [formValues, setFormValues] = useState({
    code: "",
    discountType: "percentage" as "percentage" | "fixed",
    discountValue: "",
    maxUses: "",
    expiresAt: "",
    isActive: true,
  });

  const filtered = promoCodes.filter((pc) => {
    if (status === "active" && !pc.isActive) return false;
    if (status === "hidden" && pc.isActive) return false;
    const term = query.trim().toLowerCase();
    if (!term) return true;
    return [pc.code, String(pc.discountValue), pc.discountType]
      .join(" ")
      .toLowerCase()
      .includes(term);
  });

  const sorted = [...filtered].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const openCreate = () => {
    setEditing(null);
    setErrors({});
    setFormValues({
      code: "",
      discountType: "percentage",
      discountValue: "",
      maxUses: "",
      expiresAt: "",
      isActive: true,
    });
    setEditorOpen(true);
  };

  const openEdit = (pc: PromoCode) => {
    setEditing(pc);
    setErrors({});
    setFormValues({
      code: pc.code,
      discountType: pc.discountType,
      discountValue: String(pc.discountValue),
      maxUses: pc.maxUses?.toString() ?? "",
      expiresAt: pc.expiresAt ? pc.expiresAt.slice(0, 16) : "",
      isActive: pc.isActive,
    });
    setEditorOpen(true);
  };

  const validateForm = (form: typeof formValues) => {
    const next: Record<string, string> = {};
    const code = form.code.trim().toUpperCase();
    if (!code) next.code = "validation.required";
    else if (!/^[A-Z0-9_-]+$/.test(code)) next.code = "validation.invalid";
    const value = Number(form.discountValue);
    if (!Number.isInteger(value) || value < 1) next.discountValue = "validation.required";
    if (form.expiresAt && form.expiresAt.trim() && isNaN(Date.parse(form.expiresAt))) next.expiresAt = "validation.invalid";
    const maxUses = form.maxUses ? Number(form.maxUses) : null;
    if (maxUses !== null && (!Number.isInteger(maxUses) || maxUses < 1)) next.maxUses = "validation.required";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!validateForm(formValues)) return;

    setSaving(true);
    try {
      const payload = {
        code: formValues.code.trim().toUpperCase(),
        discountType: formValues.discountType,
        discountValue: Number(formValues.discountValue),
        maxUses: formValues.maxUses ? Number(formValues.maxUses) : null,
        expiresAt: formValues.expiresAt?.trim() || null,
        isActive: formValues.isActive,
      };

      if (editing) {
        const res = await apiFetch<PromoCodeResponse>(`/api/admin/promo-codes/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        setPromoCodes((current) =>
          current.map((item) => (item.id === editing.id ? res.promoCode : item)),
        );
        toast(t("admin.updated"), "success");
      } else {
        const res = await apiFetch<PromoCodeResponse>("/api/admin/promo-codes", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setPromoCodes((current) => [res.promoCode, ...current]);
        toast(t("admin.created"), "success");
      }
      setEditorOpen(false);
      setEditing(null);
    } catch (caught) {
      if (caught instanceof ApiClientError) {
        if (caught.fields) setErrors(caught.fields);
        toast(te(caught.code), "error");
      } else {
        toast(t("errors.generic"), "error");
      }
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await apiFetch<{ ok: true }>(`/api/admin/promo-codes/${deleteTarget.id}`, {
        method: "DELETE",
      });
      setPromoCodes((current) => current.filter((item) => item.id !== deleteTarget.id));
      toast(t("admin.deleted"), "success");
      setDeleteTarget(null);
    } catch (caught) {
      if (caught instanceof ApiClientError) {
        if (caught.fields) toast(te(caught.fields.category || caught.code), "error");
        else toast(te(caught.code), "error");
      } else {
        toast(t("errors.generic"), "error");
      }
    } finally {
      setDeleting(false);
    }
  };

  const formatDiscount = (pc: PromoCode) => {
    if (pc.discountType === "percentage") {
      return `${pc.discountValue}%`;
    }
    return formatEGP(pc.discountValue * 100, language);
  };

  return (
    <div className="container-page py-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            {t("admin.promoTitle")}
          </h1>
          <p className="mt-1.5 text-[13px] text-muted">{t("admin.promoDesc")}</p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary min-h-10 px-4 text-[12px]">
          <Plus size={15} aria-hidden />
          {t("admin.addPromoCode")}
        </button>
      </div>

      <div className="card overflow-hidden">
        <div className="border-b border-olive/10 px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px] max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={16} aria-hidden />
              <input
                type="search"
                placeholder={t("common.search")}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="field-input pl-9 pr-3 w-full"
                aria-label={t("common.search")}
              />
            </div>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as StatusFilter)}
              className="field-input min-w-[150px]"
              aria-label={t("admin.filterStatus")}
            >
              <option value="all">{t("common.all")}</option>
              <option value="active">{t("common.active")}</option>
              <option value="hidden">{t("common.inactive")}</option>
            </select>
          </div>
        </div>

        {sorted.length === 0 ? (
          <div className="mx-auto mt-8 max-w-2xl">
            <EmptyState
              icon={<Tag size={24} aria-hidden />}
              title={t("admin.noPromoCodes")}
              body={t("admin.noPromoCodesSub")}
              action={
                <button type="button" onClick={openCreate} className="btn-primary min-h-10 px-4">
                  <Plus size={15} aria-hidden />
                  {t("admin.addPromoCode")}
                </button>
              }
            />
          </div>
        ) : (
          <div className="divide-y divide-olive/10">
            <div className="grid grid-cols-7 gap-3 px-4 py-3 text-[11px] font-semibold text-muted uppercase tracking-wider">
              <div className="col-span-2">{t("admin.promoCode")}</div>
              <div>{t("admin.discountType")}</div>
              <div className="text-right">{t("admin.discountValue")}</div>
              <div>{t("admin.status")}</div>
              <div>{t("admin.expiresAt")}</div>
              <div className="text-right">{t("admin.maxUses")}</div>
              <div className="text-right">{t("common.actions")}</div>
            </div>
            {sorted.map((pc) => (
              <div
                key={pc.id}
                className="grid grid-cols-7 gap-3 px-4 py-3 sm:px-5 items-center hover:bg-sand/30 transition"
              >
                <div className="col-span-2 font-mono text-[12px] font-semibold text-ink">{pc.code}</div>
                <div className="capitalize">{pc.discountType === "percentage" ? t("admin.percentage") : t("admin.fixed")}</div>
                <div className="text-right font-mono">{formatDiscount(pc)}</div>
                <div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                      pc.isActive
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-rose-100 text-rose-800"
                    }`}
                  >
                    {pc.isActive ? <Check size={10} aria-hidden /> : <EyeOff size={10} aria-hidden />}
                    {pc.isActive ? t("common.active") : t("common.inactive")}
                  </span>
                </div>
                <div className="text-[11px] text-muted">
                  {pc.expiresAt ? formatDateShort(pc.expiresAt, language) : t("admin.never")}
                </div>
                <div className="text-right text-[11px] text-muted">
                  {pc.maxUses ? `${pc.usedCount} / ${pc.maxUses}` : t("common.unlimited")}
                </div>
                <div className="text-right flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(pc)}
                    className="btn-ghost min-h-8 px-3 text-[11px] text-ink hover:bg-olive/10"
                    aria-label={`${t("common.edit")} ${pc.code}`}
                  >
                    <Pencil size={14} aria-hidden />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(pc)}
                    className="btn-ghost min-h-8 px-3 text-[11px] text-red-600 hover:bg-red-50"
                    aria-label={`${t("common.delete")} ${pc.code}`}
                  >
                    <Trash2 size={14} aria-hidden />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Editor Modal */}
      <Modal
        open={editorOpen}
        onClose={() => {
          setEditorOpen(false);
          setEditing(null);
          setErrors({});
        }}
        title={editing ? t("admin.editPromoCode") : t("admin.addPromoCode")}
      >
        <div className="space-y-5">
          <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label htmlFor="promoCode" className="field-label">{t("admin.promoCode")}</label>
              <input
                id="promoCode"
                name="code"
                type="text"
                value={formValues.code}
                onChange={(e) => setFormValues((v) => ({ ...v, code: e.target.value.toUpperCase() }))}
                maxLength={30}
                className="field-input"
                aria-invalid={Boolean(errors.code)}
                disabled={!!editing}
              />
              {errors.code && <p className="field-error">{te(errors.code)}</p>}
              <p className="mt-1 text-[10.5px] text-muted">{t("admin.promoCodeHint")}</p>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label htmlFor="discountType" className="field-label">{t("admin.discountType")}</label>
                <select
                  id="discountType"
                  name="discountType"
                  value={formValues.discountType}
                  onChange={(e) => setFormValues((v) => ({ ...v, discountType: e.target.value as "percentage" | "fixed" }))}
                  className="field-input"
                >
                  <option value="percentage">{t("admin.percentage")}</option>
                  <option value="fixed">{t("admin.fixed")}</option>
                </select>
              </div>
              <div>
                <label htmlFor="discountValue" className="field-label">{t("admin.discountValue")}</label>
                <input
                  id="discountValue"
                  name="discountValue"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  step="1"
                  value={formValues.discountValue}
                  onChange={(e) => setFormValues((v) => ({ ...v, discountValue: e.target.value }))}
                  className="field-input"
                  aria-invalid={Boolean(errors.discountValue)}
                />
                {errors.discountValue && <p className="field-error">{te(errors.discountValue)}</p>}
              </div>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label htmlFor="maxUses" className="field-label">{t("admin.maxUses")}</label>
                <input
                  id="maxUses"
                  name="maxUses"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  step="1"
                  value={formValues.maxUses}
                  onChange={(e) => setFormValues((v) => ({ ...v, maxUses: e.target.value }))}
                  className="field-input"
                  aria-invalid={Boolean(errors.maxUses)}
                />
                {errors.maxUses && <p className="field-error">{te(errors.maxUses)}</p>}
                <p className="mt-1 text-[10.5px] text-muted">{t("admin.maxUsesHint")}</p>
              </div>
              <div>
                <label htmlFor="expiresAt" className="field-label">{t("admin.expiresAt")}</label>
                <input
                  id="expiresAt"
                  name="expiresAt"
                  type="datetime-local"
                  value={formValues.expiresAt}
                  onChange={(e) => setFormValues((v) => ({ ...v, expiresAt: e.target.value }))}
                  className="field-input"
                  aria-invalid={Boolean(errors.expiresAt)}
                />
                {errors.expiresAt && <p className="field-error">{te(errors.expiresAt)}</p>}
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-olive/12 bg-white/60 px-3 py-2.5">
              <input
                name="isActive"
                type="checkbox"
                checked={formValues.isActive}
                onChange={(e) => setFormValues((v) => ({ ...v, isActive: e.target.checked }))}
                className="h-4 w-4 rounded border-olive/30 accent-olive"
              />
              <span className="text-[12.5px] font-semibold text-ink">{t("admin.isActive")}</span>
            </label>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button type="button" onClick={() => { setEditorOpen(false); setEditing(null); setErrors({}); }} className="btn-secondary min-h-10 px-4 text-[12px]">
                {t("common.cancel")}
              </button>
              <button type="submit" disabled={saving} className="btn-primary min-h-10 px-4 text-[12px]">
                {saving ? (<><Loader2 size={15} className="animate-spin" aria-hidden />{t("common.saving")}</>) : (<><Save size={15} aria-hidden />{editing ? t("admin.saveChanges") : t("admin.createPromoCode")}</>)}
              </button>
            </div>
          </form>
        </div>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title={t("admin.deletePromoCodeTitle", { code: deleteTarget?.code ?? "" })}
        description={t("admin.deletePromoCodeBody")}
        confirmLabel={t("admin.deleteConfirm")}
        cancelLabel={t("common.cancel")}
        tone="danger"
        busy={deleting}
      />
    </div>
  );
}