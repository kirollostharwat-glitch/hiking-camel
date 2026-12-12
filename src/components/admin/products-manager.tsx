"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import {
  AlertTriangle,
  Check,
  ImagePlus,
  Loader2,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/feedback";
import { useI18n } from "@/components/providers/language-provider";
import { useToast } from "@/components/providers/toast-provider";
import {
  ApiClientError,
  apiFetch,
  errorFields,
  uploadWithProgress,
  type UploadResult,
} from "@/lib/client-api";
import { CATEGORIES, FILE_LIMITS } from "@/lib/constants";
import { categoryLabel } from "@/lib/labels";
import {
  formatEGP,
  localizedTitle,
  priceInputValue,
} from "@/lib/format";
import type { CategorySlug, Product } from "@/lib/types";

type StatusFilter = "all" | "active" | "hidden";

type ProductResponse = { ok: true; product: Product };

export function ProductsManager({ initialProducts }: { initialProducts: Product[] }) {
  const { t, te, language } = useI18n();
  const { toast } = useToast();
  const [products, setProducts] = useState(initialProducts);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return products.filter((product) => {
      if (status === "active" && !product.active) return false;
      if (status === "hidden" && product.active) return false;
      if (!term) return true;
      return [product.titleEn, product.titleAr, product.category]
        .join(" ")
        .toLowerCase()
        .includes(term);
    });
  }, [products, query, status]);

  const openCreate = () => {
    setEditing(null);
    setEditorOpen(true);
  };

  const openEdit = (product: Product) => {
    setEditing(product);
    setEditorOpen(true);
  };

  const handleSaved = (product: Product) => {
    setProducts((current) => {
      const exists = current.some((item) => item.id === product.id);
      return exists
        ? current.map((item) => (item.id === product.id ? product : item))
        : [product, ...current];
    });
    setEditorOpen(false);
    setEditing(null);
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await apiFetch<{ ok: true }>(`/api/admin/products/${deleteTarget.id}`, {
        method: "DELETE",
      });
      setProducts((current) => current.filter((item) => item.id !== deleteTarget.id));
      toast(t("admin.deleted"), "success");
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

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Hiking Camel · {t("admin.navProducts")}</p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            {t("admin.productsTitle")}
          </h1>
          <p className="mt-1 max-w-xl text-[12.5px] leading-relaxed text-muted">
            {t("admin.productsSub")}
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary min-h-10 px-4 text-[12px]">
          <Plus size={15} aria-hidden />
          {t("admin.newProduct")}
        </button>
      </header>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <label className="relative flex-1 sm:max-w-sm">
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
            placeholder={t("common.search")}
            className="h-10 w-full rounded-full border border-olive/15 bg-white/85 ps-10 pe-4 text-[12.5px] outline-none transition placeholder:text-muted/60 focus:border-camel focus:ring-2 focus:ring-camel/15"
          />
        </label>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { value: "all", label: t("common.all") },
              { value: "active", label: t("common.active") },
              { value: "hidden", label: t("common.inactive") },
            ] as const
          ).map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setStatus(option.value)}
              className={`rounded-full border px-3.5 py-2 text-[11.5px] font-semibold transition ${
                status === option.value
                  ? "border-olive bg-olive text-cream"
                  : "border-olive/15 bg-white/70 text-ink/70 hover:border-olive/35"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
        <span className="text-[11px] text-muted sm:ms-auto">
          {filtered.length === 1
            ? t("shop.productsCountOne")
            : t("shop.productsCount", { count: filtered.length })}
        </span>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Package size={22} aria-hidden />}
          title={t("admin.noProducts")}
          body={t("admin.fallbackHint")}
          action={
            <button type="button" onClick={openCreate} className="btn-primary">
              <Plus size={15} aria-hidden />
              {t("admin.addProduct")}
            </button>
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((product) => {
            const title = localizedTitle(product, language);
            return (
              <article
                key={product.id}
                className={`card overflow-hidden transition hover:shadow-card ${
                  product.active ? "" : "opacity-75"
                }`}
              >
                <div className="flex gap-3 p-3.5">
                  <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-xl border border-olive/10 bg-sand/50">
                    <Image
                      src={product.imageUrl}
                      alt={title}
                      fill
                      sizes="80px"
                      className="object-contain p-1.5"
                    />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="line-clamp-2 text-[13px] font-semibold leading-snug text-ink">
                          {title}
                        </h2>
                        <p className="mt-1 text-[10.5px] font-semibold uppercase tracking-wide text-camel">
                          {categoryLabel(product.category, language)}
                        </p>
                        {product.preorderEnabled ? (
                          <span className="mt-1 inline-flex rounded-full bg-camel/15 px-2 py-0.5 text-[9px] font-bold text-camel">
                            {t("admin.preorderBadge")}
                          </span>
                        ) : null}
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-bold ${
                          product.active
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-stone-200/80 text-stone-600"
                        }`}
                      >
                        {product.active ? t("common.active") : t("common.inactive")}
                      </span>
                    </div>

                    <div className="mt-auto flex items-end justify-between gap-2 pt-2">
                      <div>
                        <p className="text-[14px] font-bold text-olive">
                          {formatEGP(product.priceCents, language)}
                        </p>
                        <p
                          className={`mt-0.5 inline-flex items-center gap-1 text-[10.5px] font-medium ${
                            product.stock === 0
                              ? "text-red-700"
                              : product.stock <= 5
                                ? "text-amber-700"
                                : "text-muted"
                          }`}
                        >
                          {product.stock === 0 ? (
                            <AlertTriangle size={11} aria-hidden />
                          ) : null}
                          {product.stock === 0
                            ? t("admin.outOfStockLabel")
                            : t("admin.tableStock") + `: ${product.stock}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(product)}
                          className="flex h-8 w-8 items-center justify-center rounded-full border border-olive/15 text-olive transition hover:border-olive/30 hover:bg-sand"
                          aria-label={t("admin.edit")}
                          title={t("admin.edit")}
                        >
                          <Pencil size={13} aria-hidden />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(product)}
                          className="flex h-8 w-8 items-center justify-center rounded-full border border-red-200 text-red-700 transition hover:bg-red-50"
                          aria-label={t("admin.delete")}
                          title={t("admin.delete")}
                        >
                          <Trash2 size={13} aria-hidden />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ProductEditor
        open={editorOpen}
        product={editing}
        onClose={() => {
          setEditorOpen(false);
          setEditing(null);
        }}
        onSaved={handleSaved}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={confirmDelete}
        title={t("admin.deleteTitle")}
        description={
          deleteTarget
            ? t("admin.deleteBody", { name: localizedTitle(deleteTarget, language) })
            : undefined
        }
        confirmLabel={deleting ? t("common.saving") : t("admin.deleteConfirm")}
        cancelLabel={t("common.cancel")}
        busy={deleting}
        tone="danger"
      >
        <p className="rounded-xl bg-red-50 px-3 py-2 text-[11.5px] leading-relaxed text-red-800">
          {t("admin.deleteBody", {
            name: deleteTarget ? localizedTitle(deleteTarget, language) : "",
          })}
        </p>
      </ConfirmDialog>
    </div>
  );
}

function ProductEditor({
  open,
  product,
  onClose,
  onSaved,
}: {
  open: boolean;
  product: Product | null;
  onClose: () => void;
  onSaved: (product: Product) => void;
}) {
  const { t, te, language } = useI18n();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({
    titleEn: "",
    titleAr: "",
    descriptionEn: "",
    descriptionAr: "",
    price: "",
    stock: "0",
    category: "packs" as CategorySlug,
    imageUrl: "",
    active: true,
    preorderEnabled: false,
    specWeightEn: "",
    specWeightAr: "",
    specCapacityEn: "",
    specCapacityAr: "",
    specWaterproofEn: "",
    specWaterproofAr: "",
    specMaterialEn: "",
    specMaterialAr: "",
    specSizeNotesEn: "",
    specSizeNotesAr: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setBanner(null);
    setUploading(false);
    setUploadProgress(0);
    setForm(
      product
        ? {
            titleEn: product.titleEn,
            titleAr: product.titleAr,
            descriptionEn: product.descriptionEn,
            descriptionAr: product.descriptionAr,
            price: priceInputValue(product.priceCents),
            stock: String(product.stock),
            category: product.category,
            imageUrl: product.imageUrl,
            active: product.active,
            preorderEnabled: product.preorderEnabled,
            specWeightEn: product.specWeightEn,
            specWeightAr: product.specWeightAr,
            specCapacityEn: product.specCapacityEn,
            specCapacityAr: product.specCapacityAr,
            specWaterproofEn: product.specWaterproofEn,
            specWaterproofAr: product.specWaterproofAr,
            specMaterialEn: product.specMaterialEn,
            specMaterialAr: product.specMaterialAr,
            specSizeNotesEn: product.specSizeNotesEn,
            specSizeNotesAr: product.specSizeNotesAr,
          }
        : {
            titleEn: "",
            titleAr: "",
            descriptionEn: "",
            descriptionAr: "",
            price: "",
            stock: "0",
            category: "packs",
            imageUrl: "",
            active: true,
            preorderEnabled: false,
            specWeightEn: "",
            specWeightAr: "",
            specCapacityEn: "",
            specCapacityAr: "",
            specWaterproofEn: "",
            specWaterproofAr: "",
            specMaterialEn: "",
            specMaterialAr: "",
            specSizeNotesEn: "",
            specSizeNotesAr: "",
          },
    );
  }, [open, product]);

  const set =
    (key: keyof typeof form) =>
    (
      event: React.ChangeEvent<
        HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      >,
    ) => {
      setForm((current) => ({ ...current, [key]: event.target.value }));
      setErrors((current) => {
        if (!current[key]) return current;
        const next = { ...current };
        delete next[key];
        return next;
      });
    };

  const upload = async (file: File | null) => {
    if (!file) return;
    setBanner(null);
    if (
      !(FILE_LIMITS.allowedImageMimes as readonly string[]).includes(file.type)
    ) {
      setBanner("validation.fileType");
      return;
    }
    if (file.size > FILE_LIMITS.productImageBytes) {
      setBanner("validation.fileSize");
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    try {
      const data = new FormData();
      data.set("file", file);
      const result = await uploadWithProgress<UploadResult>(
        "/api/admin/upload",
        data,
        setUploadProgress,
      );
      setForm((current) => ({ ...current, imageUrl: result.url }));
      toast(t("toast.uploadSuccess"), "success");
    } catch (caught) {
      if (caught instanceof ApiClientError) setBanner(caught.code);
      else setBanner("admin.uploadFailed");
    } finally {
      setUploading(false);
    }
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving || uploading) return;

    const next: Record<string, string> = {};
    if (!form.titleEn.trim() && !form.titleAr.trim()) {
      next.titleEn = "validation.title";
    }
    const price = Number(form.price.replace(",", "."));
    if (!Number.isFinite(price) || price < 0) next.price = "validation.price";
    const stock = Number(form.stock);
    if (!Number.isInteger(stock) || stock < 0) next.stock = "validation.stock";
    setErrors(next);
    setBanner(null);
    if (Object.keys(next).length) {
      setBanner("admin.requiredFields");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        titleEn: form.titleEn,
        titleAr: form.titleAr,
        descriptionEn: form.descriptionEn,
        descriptionAr: form.descriptionAr,
        price,
        stock,
        category: form.category,
        imageUrl: form.imageUrl,
        active: form.active,
        preorderEnabled: form.preorderEnabled,
      };
      const result = await apiFetch<ProductResponse>(
        product
          ? `/api/admin/products/${product.id}`
          : "/api/admin/products",
        {
          method: product ? "PATCH" : "POST",
          body: JSON.stringify(payload),
        },
      );
      toast(product ? t("admin.updated") : t("admin.created"), "success");
      onSaved(result.product);
    } catch (caught) {
      if (caught instanceof ApiClientError) {
        setErrors(errorFields(caught));
        if (caught.code !== "errors.invalidRequest") setBanner(caught.code);
        else if (!Object.keys(errorFields(caught)).length)
          setBanner("admin.requiredFields");
      } else {
        setBanner("errors.generic");
      }
    } finally {
      setSaving(false);
    }
  };

  const currentImage = form.imageUrl || "/brand/logo-emblem.jpg";

  return (
    <Modal
      open={open}
      onClose={saving ? () => undefined : onClose}
      title={product ? t("admin.editProduct") : t("admin.newProduct")}
      description={t("admin.fallbackHint")}
      size="lg"
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>
            {t("common.cancel")}
          </button>
          <button
            type="submit"
            form="product-editor-form"
            className="btn-primary min-h-11"
            disabled={saving || uploading}
          >
            {saving ? (
              <>
                <Loader2 size={16} className="animate-spin" aria-hidden />
                {t("common.saving")}
              </>
            ) : (
              <>
                <Check size={16} aria-hidden />
                {product ? t("admin.saveProduct") : t("admin.createProduct")}
              </>
            )}
          </button>
        </>
      }
    >
      <form id="product-editor-form" onSubmit={submit} noValidate className="space-y-4">
        {banner ? (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12px] font-medium leading-relaxed text-red-800"
          >
            {te(banner)}
          </div>
        ) : null}

        <div className="flex flex-col gap-4 sm:flex-row">
          <div className="shrink-0">
            <div className="relative h-36 w-32 overflow-hidden rounded-2xl border border-olive/10 bg-sand/50">
              <Image
                src={currentImage}
                alt={t("admin.productImage")}
                fill
                sizes="128px"
                unoptimized
                className="object-contain p-2"
              />
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(event) => {
                void upload(event.target.files?.[0] ?? null);
                event.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="btn-secondary mt-2 min-h-9 w-32 px-2 text-[11px]"
            >
              {uploading ? (
                <>
                  <Loader2 size={13} className="animate-spin" aria-hidden />
                  {t("admin.uploadingImage")}
                </>
              ) : (
                <>
                  <ImagePlus size={13} aria-hidden />
                  {form.imageUrl ? t("admin.changeImage") : t("admin.chooseImage")}
                </>
              )}
            </button>
            {uploading ? (
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-sand">
                <div
                  className="h-full rounded-full bg-camel transition-all"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            ) : null}
            <p className="mt-1 w-32 text-[9px] leading-snug text-muted/70">
              {t("admin.imageHint")}
            </p>
          </div>

          <div className="min-w-0 flex-1 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="titleEn" className="field-label">
                  {t("admin.titleEn")}
                </label>
                <input
                  id="titleEn"
                  value={form.titleEn}
                  onChange={set("titleEn")}
                  maxLength={120}
                  className="field-input"
                  dir="ltr"
                  aria-invalid={Boolean(errors.titleEn)}
                />
                {errors.titleEn ? <p className="field-error">{te(errors.titleEn)}</p> : null}
              </div>
              <div>
                <label htmlFor="titleAr" className="field-label">
                  {t("admin.titleAr")}
                </label>
                <input
                  id="titleAr"
                  value={form.titleAr}
                  onChange={set("titleAr")}
                  maxLength={120}
                  className="field-input"
                  dir="rtl"
                  aria-invalid={Boolean(errors.titleAr)}
                />
                {errors.titleAr ? <p className="field-error">{te(errors.titleAr)}</p> : null}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="price" className="field-label">
                  {t("admin.priceEgp")}
                </label>
                <input
                  id="price"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="0.01"
                  value={form.price}
                  onChange={set("price")}
                  className="field-input"
                  dir="ltr"
                  aria-invalid={Boolean(errors.price)}
                />
                {errors.price ? <p className="field-error">{te(errors.price)}</p> : null}
              </div>
              <div>
                <label htmlFor="stock" className="field-label">
                  {t("admin.stockQty")}
                </label>
                <input
                  id="stock"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step="1"
                  value={form.stock}
                  onChange={set("stock")}
                  className="field-input"
                  dir="ltr"
                  aria-invalid={Boolean(errors.stock)}
                />
                {errors.stock ? <p className="field-error">{te(errors.stock)}</p> : null}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
              <div>
                <label htmlFor="category" className="field-label">
                  {t("admin.category")}
                </label>
                <select
                  id="category"
                  value={form.category}
                  onChange={set("category")}
                  className="field-input"
                >
                  {CATEGORIES.map((category) => (
                    <option key={category.value} value={category.value}>
                      {categoryLabel(category.value, language)}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={form.active}
                onClick={() => setForm((current) => ({ ...current, active: !current.active }))}
                className={`flex min-h-11 items-center gap-2 rounded-xl border px-3 text-[11.5px] font-semibold transition ${
                  form.active
                    ? "border-olive/25 bg-olive/10 text-olive"
                    : "border-olive/15 bg-white/60 text-muted"
                }`}
              >
                <span
                  className={`relative h-5 w-9 rounded-full transition ${
                    form.active ? "bg-olive" : "bg-stone-300"
                  }`}
                  aria-hidden
                >
                  <span
                    className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
                      form.active ? "start-[1.125rem]" : "start-0.5"
                    }`}
                  />
                </span>
                {t("admin.activeToggle")}
              </button>
            </div>

            <div className="rounded-xl border border-olive/12 bg-white/60 px-3 py-2.5">
              <button
                type="button"
                role="switch"
                aria-checked={form.preorderEnabled}
                onClick={() =>
                  setForm((current) => ({
                    ...current,
                    preorderEnabled: !current.preorderEnabled,
                  }))
                }
                className="flex w-full items-center justify-between gap-3 text-start"
              >
                <span className="min-w-0">
                  <span className="block text-[11.5px] font-semibold text-ink">
                    {t("admin.preorderToggle")}
                  </span>
                  <span className="mt-0.5 block text-[10px] leading-relaxed text-muted">
                    {t("admin.preorderToggleHint")}
                  </span>
                </span>
                <span
                  className={`relative h-5 w-9 shrink-0 rounded-full transition ${
                    form.preorderEnabled ? "bg-camel" : "bg-stone-300"
                  }`}
                  aria-hidden
                >
                  <span
                    className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
                      form.preorderEnabled ? "start-[1.125rem]" : "start-0.5"
                    }`}
                  />
                </span>
              </button>
            </div>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="descriptionEn" className="field-label">
              {t("admin.descEn")}
            </label>
            <textarea
              id="descriptionEn"
              value={form.descriptionEn}
              onChange={set("descriptionEn")}
              maxLength={3000}
              rows={4}
              className="field-textarea"
              dir="ltr"
            />
          </div>
          <div>
            <label htmlFor="descriptionAr" className="field-label">
              {t("admin.descAr")}
            </label>
            <textarea
              id="descriptionAr"
              value={form.descriptionAr}
              onChange={set("descriptionAr")}
              maxLength={3000}
              rows={4}
              className="field-textarea"
              dir="rtl"
            />
          </div>
        </div>

        <div className="border-t border-olive/10 pt-4">
          <h4 className="font-semibold text-ink mb-3">{t("admin.specifications")}</h4>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="specWeightEn" className="field-label">
                {t("admin.specWeightEn")}
              </label>
              <input
                id="specWeightEn"
                value={form.specWeightEn}
                onChange={set("specWeightEn")}
                maxLength={200}
                className="field-input"
                dir="ltr"
              />
            </div>
            <div>
              <label htmlFor="specWeightAr" className="field-label">
                {t("admin.specWeightAr")}
              </label>
              <input
                id="specWeightAr"
                value={form.specWeightAr}
                onChange={set("specWeightAr")}
                maxLength={200}
                className="field-input"
                dir="rtl"
              />
            </div>
            <div>
              <label htmlFor="specCapacityEn" className="field-label">
                {t("admin.specCapacityEn")}
              </label>
              <input
                id="specCapacityEn"
                value={form.specCapacityEn}
                onChange={set("specCapacityEn")}
                maxLength={200}
                className="field-input"
                dir="ltr"
              />
            </div>
            <div>
              <label htmlFor="specCapacityAr" className="field-label">
                {t("admin.specCapacityAr")}
              </label>
              <input
                id="specCapacityAr"
                value={form.specCapacityAr}
                onChange={set("specCapacityAr")}
                maxLength={200}
                className="field-input"
                dir="rtl"
              />
            </div>
            <div>
              <label htmlFor="specWaterproofEn" className="field-label">
                {t("admin.specWaterproofEn")}
              </label>
              <input
                id="specWaterproofEn"
                value={form.specWaterproofEn}
                onChange={set("specWaterproofEn")}
                maxLength={200}
                className="field-input"
                dir="ltr"
              />
            </div>
            <div>
              <label htmlFor="specWaterproofAr" className="field-label">
                {t("admin.specWaterproofAr")}
              </label>
              <input
                id="specWaterproofAr"
                value={form.specWaterproofAr}
                onChange={set("specWaterproofAr")}
                maxLength={200}
                className="field-input"
                dir="rtl"
              />
            </div>
            <div>
              <label htmlFor="specMaterialEn" className="field-label">
                {t("admin.specMaterialEn")}
              </label>
              <input
                id="specMaterialEn"
                value={form.specMaterialEn}
                onChange={set("specMaterialEn")}
                maxLength={200}
                className="field-input"
                dir="ltr"
              />
            </div>
            <div>
              <label htmlFor="specMaterialAr" className="field-label">
                {t("admin.specMaterialAr")}
              </label>
              <input
                id="specMaterialAr"
                value={form.specMaterialAr}
                onChange={set("specMaterialAr")}
                maxLength={200}
                className="field-input"
                dir="rtl"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="specSizeNotesEn" className="field-label">
                {t("admin.specSizeNotesEn")}
              </label>
              <input
                id="specSizeNotesEn"
                value={form.specSizeNotesEn}
                onChange={set("specSizeNotesEn")}
                maxLength={300}
                className="field-input"
                dir="ltr"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="specSizeNotesAr" className="field-label">
                {t("admin.specSizeNotesAr")}
              </label>
              <input
                id="specSizeNotesAr"
                value={form.specSizeNotesAr}
                onChange={set("specSizeNotesAr")}
                maxLength={300}
                className="field-input"
                dir="rtl"
              />
            </div>
          </div>
        </div>

        {errors.form ? <p className="field-error">{te(errors.form)}</p> : null}
        <p className="flex items-center gap-1.5 text-[10.5px] leading-relaxed text-muted/80">
          <UploadCloud size={12} className="text-camel" aria-hidden />
          {t("admin.bilingual")} · {t("admin.fallbackHint")}
        </p>
      </form>
    </Modal>
  );
}
