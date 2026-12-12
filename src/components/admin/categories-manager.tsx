"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  Eye,
  EyeOff,
  Loader2,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
  ArrowUpDown,
} from "lucide-react";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/feedback";
import { useI18n } from "@/components/providers/language-provider";
import { useToast } from "@/components/providers/toast-provider";
import {
  ApiClientError,
  apiFetch,
  errorFields,
  type UploadResult,
} from "@/lib/client-api";
import { formatEGP, localizedTitle } from "@/lib/format";
import { categoryLabel } from "@/lib/labels";
import type { CategoryEntity, SessionUser } from "@/lib/types";

type StatusFilter = "all" | "active" | "hidden";

type CategoryResponse = { ok: true; category: CategoryEntity };

export function CategoriesManager({
  initialCategories,
  user,
}: {
  initialCategories: CategoryEntity[];
  user: SessionUser;
}) {
  const { t, te, language, isArabic } = useI18n();
  const { toast } = useToast();
  const [categories, setCategories] = useState(initialCategories);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryEntity | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CategoryEntity | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [showHidden, setShowHidden] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const filtered = categories.filter((category) => {
    if (status === "active" && !category.active) return false;
    if (status === "hidden" && category.active) return false;
    const term = query.trim().toLowerCase();
    if (!term) return true;
    return [category.nameEn, category.nameAr, category.slug, category.descriptionEn, category.descriptionAr]
      .join(" ")
      .toLowerCase()
      .includes(term);
  });

  const sorted = [...filtered].sort((a, b) => a.sortOrder - b.sortOrder);

  const openCreate = () => {
    setEditing(null);
    setErrors({});
    setEditorOpen(true);
  };

  const openEdit = (category: CategoryEntity) => {
    setEditing(category);
    setErrors({});
    setEditorOpen(true);
  };

  const validateForm = (form: Record<string, string>) => {
    const next: Record<string, string> = {};
    const slug = form.slug ?? "";
    const nameEn = form.nameEn ?? "";
    const nameAr = form.nameAr ?? "";
    const descriptionEn = form.descriptionEn ?? "";
    const descriptionAr = form.descriptionAr ?? "";
    if (!slug.trim()) next.slug = "validation.required";
    else if (!/^[a-z0-9-]+$/.test(slug)) next.slug = "validation.invalid";
    if (!nameEn.trim()) next.nameEn = "validation.required";
    if (!nameAr.trim()) next.nameAr = "validation.required";
    if (descriptionEn.length > 1000) next.descriptionEn = "validation.tooLong";
    if (descriptionAr.length > 1000) next.descriptionAr = "validation.tooLong";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!formRef.current) return;
    const formData = new FormData(formRef.current);
    const form = Object.fromEntries(formData.entries()) as Record<string, string>;
    if (!validateForm(form)) return;

    setSaving(true);
    try {
      if (editing) {
        const res = await apiFetch<CategoryResponse>(`/api/admin/categories/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify(form),
        });
        setCategories((current) =>
          current.map((item) => (item.id === editing.id ? res.category : item)),
        );
        toast(t("admin.updated"), "success");
      } else {
        const res = await apiFetch<CategoryResponse>("/api/admin/categories", {
          method: "POST",
          body: JSON.stringify(form),
        });
        setCategories((current) => [res.category, ...current]);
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
      await apiFetch<{ ok: true }>(`/api/admin/categories/${deleteTarget.id}`, {
        method: "DELETE",
      });
      setCategories((current) => current.filter((item) => item.id !== deleteTarget.id));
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

  const handleReorder = async (newOrder: CategoryEntity[]) => {
    setReordering(true);
    try {
      // Update sort_order via individual PATCH requests
      for (let i = 0; i < newOrder.length; i++) {
        const cat = newOrder[i];
        if (!cat) continue;
        if (cat.sortOrder !== i * 10) {
          await apiFetch<CategoryResponse>(`/api/admin/categories/${cat.id}`, {
            method: "PATCH",
            body: JSON.stringify({ ...cat, sortOrder: i * 10 }),
          });
        }
      }
      setCategories((current) => {
        const map = new Map(newOrder.map((c, idx) => [c.id, { ...c, sortOrder: idx * 10 }]));
        return current.map((c) => map.get(c.id) ?? c);
      });
      toast(t("admin.categoryReordered"), "success");
    } catch {
      toast(t("errors.generic"), "error");
    } finally {
      setReordering(false);
    }
  };

  const moveUp = (index: number) => {
    if (index === 0) return;
    const newSorted = [...sorted];
    const itemA = newSorted[index];
    const itemB = newSorted[index - 1];
    if (!itemA || !itemB) return;
    [newSorted[index - 1], newSorted[index]] = [itemA, itemB];
    handleReorder(newSorted);
  };

  const moveDown = (index: number) => {
    if (index === sorted.length - 1) return;
    const newSorted = [...sorted];
    const itemA = newSorted[index];
    const itemB = newSorted[index + 1];
    if (!itemA || !itemB) return;
    [newSorted[index], newSorted[index + 1]] = [itemB, itemA];
    handleReorder(newSorted);
  };

  return (
    <div className="container-page py-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            {t("admin.categoriesTitle")}
          </h1>
          <p className="mt-1.5 text-[13px] text-muted">{t("admin.categoriesSub")}</p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary min-h-10 px-4 text-[12px]">
          <Plus size={15} aria-hidden />
          {t("admin.addCategory")}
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
            <label className="flex items-center gap-2 text-[12.5px] text-muted">
              <input
                type="checkbox"
                checked={showHidden}
                onChange={(e) => setShowHidden(e.target.checked)}
                className="h-4 w-4 rounded border-olive/30 accent-olive"
              />
              {t("admin.showHidden")}
            </label>
          </div>
        </div>

        {sorted.length === 0 ? (
          <div className="mx-auto mt-8 max-w-2xl">
            <EmptyState
              icon={<Package size={24} aria-hidden />}
              title={t("admin.noCategories")}
              body={t("admin.noCategoriesSub")}
              action={
                <button type="button" onClick={openCreate} className="btn-primary min-h-10 px-4">
                  <Plus size={15} aria-hidden />
                  {t("admin.addCategory")}
                </button>
              }
            />
          </div>
        ) : (
          <div className="divide-y divide-olive/10">
            {sorted.map((category, index) => (
              <div
                key={category.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5 hover:bg-sand/30 transition"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => moveUp(index)}
                    disabled={index === 0 || reordering}
                    className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-olive/10 transition disabled:opacity-30 disabled:cursor-not-allowed"
                    aria-label={t("admin.moveUp")}
                  >
                    <ArrowUpDown size={16} className="-rotate-90" aria-hidden />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveDown(index)}
                    disabled={index === sorted.length - 1 || reordering}
                    className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-olive/10 transition disabled:opacity-30 disabled:cursor-not-allowed"
                    aria-label={t("admin.moveDown")}
                  >
                    <ArrowUpDown size={16} aria-hidden />
                  </button>
                  <div className="min-w-0">
                    <p className="font-medium text-ink truncate">{language === "ar" ? category.nameAr : category.nameEn}</p>
                    <p className="text-[11px] text-muted truncate">
                      {categoryLabel(category.slug as import("@/lib/types").CategorySlug, language)} · {t("admin.sortOrder")}: {category.sortOrder}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                      category.active
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-rose-100 text-rose-800"
                    }`}
                  >
                    {category.active ? <Check size={10} aria-hidden /> : <EyeOff size={10} aria-hidden />}
                    {category.active ? t("common.active") : t("common.inactive")}
                  </span>
                  <button
                    type="button"
                    onClick={() => openEdit(category)}
                    className="btn-ghost min-h-8 px-3 text-[11px] text-ink hover:bg-olive/10"
                    aria-label={`${t("common.edit")} ${language === "ar" ? category.nameAr : category.nameEn}`}
                  >
                    <Pencil size={14} aria-hidden />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(category)}
                    className="btn-ghost min-h-8 px-3 text-[11px] text-red-600 hover:bg-red-50"
                    aria-label={`${t("common.delete")} ${language === "ar" ? category.nameAr : category.nameEn}`}
                  >
                    <Trash2 size={14} aria-hidden />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}