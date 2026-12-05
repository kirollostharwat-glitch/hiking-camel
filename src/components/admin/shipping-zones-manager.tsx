"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, Plus, Save, Trash2, Truck, X } from "lucide-react";
import { useI18n } from "@/components/providers/language-provider";
import { useToast } from "@/components/providers/toast-provider";
import { ApiClientError, apiFetch } from "@/lib/client-api";
import { priceInputValue } from "@/lib/format";
import type { ShippingZone } from "@/lib/types";

type ZoneForm = {
  nameEn: string;
  nameAr: string;
  fee: string;
  sortOrder: string;
  active: boolean;
};

const EMPTY: ZoneForm = {
  nameEn: "",
  nameAr: "",
  fee: "",
  sortOrder: "0",
  active: true,
};

export function ShippingZonesManager({ zones }: { zones: ShippingZone[] }) {
  const { t, te, language } = useI18n();
  const { toast } = useToast();
  const router = useRouter();
  const [items, setItems] = useState(zones);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState<ZoneForm>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  const openNew = () => {
    setEditing("new");
    setForm({ ...EMPTY, sortOrder: String((items.at(-1)?.sortOrder ?? 0) + 10) });
    setErrors({});
  };

  const openEdit = (zone: ShippingZone) => {
    setEditing(zone.id);
    setForm({
      nameEn: zone.nameEn,
      nameAr: zone.nameAr,
      fee: priceInputValue(zone.feeCents),
      sortOrder: String(zone.sortOrder),
      active: zone.active,
    });
    setErrors({});
  };

  const close = () => {
    if (saving) return;
    setEditing(null);
    setErrors({});
  };

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving || !editing) return;

    const next: Record<string, string> = {};
    if (form.nameEn.trim().length < 2) next.nameEn = "validation.required";
    if (form.nameAr.trim().length < 2) next.nameAr = "validation.required";
    const fee = Number(form.fee.replace(",", "."));
    if (!Number.isFinite(fee) || fee < 0) next.fee = "validation.price";
    const sortOrder = Number(form.sortOrder);
    if (!Number.isInteger(sortOrder) || sortOrder < 0) next.sortOrder = "validation.invalid";
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      const payload = {
        nameEn: form.nameEn.trim(),
        nameAr: form.nameAr.trim(),
        fee,
        sortOrder,
        active: form.active,
      };
      const result = await apiFetch<{ ok: true; zone: ShippingZone }>(
        editing === "new" ? "/api/admin/shipping-zones" : `/api/admin/shipping-zones/${editing}`,
        {
          method: editing === "new" ? "POST" : "PATCH",
          body: JSON.stringify(payload),
        },
      );
      setItems((current) => {
        const without = current.filter((zone) => zone.id !== result.zone.id);
        return [...without, result.zone].sort(
          (a, b) => a.sortOrder - b.sortOrder || a.nameEn.localeCompare(b.nameEn),
        );
      });
      setEditing(null);
      setErrors({});
      toast(t("admin.zoneSaved"), "success");
      router.refresh();
    } catch (caught) {
      if (caught instanceof ApiClientError) {
        setErrors(caught.fields ?? {});
        toast(te(caught.code), "error");
      } else {
        toast(t("errors.generic"), "error");
      }
    } finally {
      setSaving(false);
    }
  };

  const remove = async (zone: ShippingZone) => {
    if (deleting) return;
    if (!window.confirm(t("admin.zoneDeleteConfirm", { name: zone.nameEn }))) return;
    setDeleting(zone.id);
    try {
      await apiFetch<{ ok: true }>(`/api/admin/shipping-zones/${zone.id}`, {
        method: "DELETE",
      });
      setItems((current) => current.filter((entry) => entry.id !== zone.id));
      if (editing === zone.id) setEditing(null);
      toast(t("admin.zoneDeleted"), "success");
      router.refresh();
    } catch (caught) {
      toast(caught instanceof ApiClientError ? te(caught.code) : t("errors.generic"), "error");
    } finally {
      setDeleting(null);
    }
  };

  const set =
    (key: keyof ZoneForm) =>
    (event: React.ChangeEvent<HTMLInputElement>) => {
      setForm((current) => ({ ...current, [key]: event.target.value }));
      setErrors((current) => {
        if (!current[key]) return current;
        const next = { ...current };
        delete next[key];
        return next;
      });
    };

  return (
    <section className="card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-olive/10 text-olive">
            <Truck size={17} aria-hidden />
          </span>
          <div>
            <h2 className="font-display text-[15px] font-semibold text-ink">
              {t("admin.zonesTitle")}
            </h2>
            <p className="mt-0.5 max-w-xl text-[11px] leading-relaxed text-muted">
              {t("admin.zonesDesc")}
            </p>
          </div>
        </div>
        {!editing ? (
          <button type="button" onClick={openNew} className="btn-secondary min-h-9 px-3 text-[11.5px]">
            <Plus size={14} aria-hidden />
            {t("admin.addZone")}
          </button>
        ) : null}
      </div>

      <div className="mt-4 space-y-2">
        {items.length === 0 ? (
          <p className="rounded-xl bg-sand/50 px-3 py-3 text-[12px] text-muted">
            {t("admin.noZones")}
          </p>
        ) : null}

        {items.map((zone) => (
          <div
            key={zone.id}
            className="flex flex-wrap items-center gap-2 rounded-xl border border-olive/10 bg-white/60 px-3 py-2.5"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12.5px] font-semibold text-ink">
                {language === "ar" ? zone.nameAr : zone.nameEn}
              </p>
              <p className="truncate text-[10.5px] text-muted">
                {language === "ar" ? zone.nameEn : zone.nameAr} · {t("admin.zoneSort")} {zone.sortOrder}
              </p>
            </div>
            <span className="text-[12px] font-bold text-olive">
              {priceInputValue(zone.feeCents)} {t("common.egp")}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
                zone.active ? "bg-emerald-100 text-emerald-800" : "bg-stone-200/70 text-stone-600"
              }`}
            >
              {zone.active ? t("admin.zoneActive") : t("admin.zoneInactive")}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => openEdit(zone)}
                disabled={Boolean(editing)}
                className="rounded-full p-1.5 text-muted transition hover:bg-sand hover:text-ink disabled:opacity-40"
                aria-label={t("admin.editZone")}
                title={t("admin.editZone")}
              >
                <Pencil size={14} aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => void remove(zone)}
                disabled={deleting === zone.id || Boolean(editing)}
                className="rounded-full p-1.5 text-red-600 transition hover:bg-red-50 disabled:opacity-40"
                aria-label={t("admin.deleteZone")}
                title={t("admin.deleteZone")}
              >
                {deleting === zone.id ? (
                  <Loader2 size={14} className="animate-spin" aria-hidden />
                ) : (
                  <Trash2 size={14} aria-hidden />
                )}
              </button>
            </div>
          </div>
        ))}
      </div>

      {editing ? (
        <form onSubmit={save} noValidate className="mt-4 rounded-2xl border border-olive/15 bg-sand/30 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[12.5px] font-semibold text-ink">
              {editing === "new" ? t("admin.newZone") : t("admin.editZone")}
            </h3>
            <button
              type="button"
              onClick={close}
              disabled={saving}
              className="rounded-full p-1 text-muted transition hover:bg-white hover:text-ink"
              aria-label={t("common.cancel")}
            >
              <X size={15} aria-hidden />
            </button>
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="zoneNameEn" className="field-label">
                {t("admin.zoneNameEn")}
              </label>
              <input
                id="zoneNameEn"
                value={form.nameEn}
                onChange={set("nameEn")}
                maxLength={80}
                className="field-input"
                aria-invalid={Boolean(errors.nameEn)}
              />
              {errors.nameEn ? <p className="field-error">{te(errors.nameEn)}</p> : null}
            </div>
            <div>
              <label htmlFor="zoneNameAr" className="field-label">
                {t("admin.zoneNameAr")}
              </label>
              <input
                id="zoneNameAr"
                value={form.nameAr}
                onChange={set("nameAr")}
                maxLength={80}
                className="field-input"
                dir="rtl"
                aria-invalid={Boolean(errors.nameAr)}
              />
              {errors.nameAr ? <p className="field-error">{te(errors.nameAr)}</p> : null}
            </div>
            <div>
              <label htmlFor="zoneFee" className="field-label">
                {t("admin.zoneFee")}
              </label>
              <input
                id="zoneFee"
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                value={form.fee}
                onChange={set("fee")}
                className="field-input"
                dir="ltr"
                aria-invalid={Boolean(errors.fee)}
              />
              {errors.fee ? <p className="field-error">{te(errors.fee)}</p> : null}
            </div>
            <div>
              <label htmlFor="zoneSort" className="field-label">
                {t("admin.zoneSort")}
              </label>
              <input
                id="zoneSort"
                type="number"
                inputMode="numeric"
                min={0}
                step="1"
                value={form.sortOrder}
                onChange={set("sortOrder")}
                className="field-input"
                dir="ltr"
                aria-invalid={Boolean(errors.sortOrder)}
              />
              {errors.sortOrder ? <p className="field-error">{te(errors.sortOrder)}</p> : null}
            </div>
          </div>

          <label className="mt-3 flex cursor-pointer items-center gap-2.5 text-[12px] font-medium text-ink/80">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(event) =>
                setForm((current) => ({ ...current, active: event.target.checked }))
              }
              className="h-4 w-4 rounded border-olive/30 accent-olive"
            />
            {t("admin.zoneActive")}
          </label>

          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={close}
              disabled={saving}
              className="btn-secondary min-h-9 px-3 text-[11.5px]"
            >
              {t("common.cancel")}
            </button>
            <button type="submit" disabled={saving} className="btn-primary min-h-9 px-3 text-[11.5px]">
              {saving ? (
                <>
                  <Loader2 size={14} className="animate-spin" aria-hidden />
                  {t("common.saving")}
                </>
              ) : (
                <>
                  <Save size={14} aria-hidden />
                  {t("common.save")}
                </>
              )}
            </button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
