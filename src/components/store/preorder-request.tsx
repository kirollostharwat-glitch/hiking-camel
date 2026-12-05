"use client";

import { useState } from "react";
import { ArrowRight, MessageSquare, Package, Send, Truck } from "lucide-react";
import Link from "next/link";
import { useI18n } from "@/components/providers/language-provider";
import { useToast } from "@/components/providers/toast-provider";
import { ApiClientError, apiFetch } from "@/lib/client-api";
import { formatEGP, localizedTitle } from "@/lib/format";
import { CATEGORIES, RATE_LIMITS } from "@/lib/constants";
import { categoryLabel } from "@/lib/labels";
import type { Category, Product } from "@/lib/types";

type PreOrderForm = {
  kind: "product" | "custom";
  productId: string;
  customerName: string;
  phone: string;
  email: string;
  details: string;
  budget: string;
  language: "en" | "ar";
};

const EMPTY: PreOrderForm = {
  kind: "custom",
  productId: "",
  customerName: "",
  phone: "",
  email: "",
  details: "",
  budget: "",
  language: "en",
};

export function PreOrderRequestPage({
  products,
}: {
  products: Product[];
}) {
  const { t, te, language, setLanguage } = useI18n();
  const { toast } = useToast();
  const [form, setForm] = useState<PreOrderForm>({ ...EMPTY, language });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const filteredProducts = products.filter(
    (p) => p.active && p.preorderEnabled,
  );

  const setField = (key: keyof PreOrderForm) => (value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const handleKindChange = (kind: "product" | "custom") => {
    setForm((current) => ({ ...current, kind, productId: "" }));
    setErrors((current) => {
      const next = { ...current };
      delete next.productId;
      return next;
    });
  };

  const validateForm = () => {
    const next: Record<string, string> = {};
    if (form.customerName.trim().length < 2) next.customerName = "validation.required";
    if (form.phone.trim().length < 10) next.phone = "validation.phone";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) next.email = "validation.email";
    if (form.details.trim().length < 10) next.details = "validation.required";
    if (form.kind === "product" && !form.productId) next.productId = "validation.required";
    if (form.budget && (Number(form.budget) < 0 || Number.isNaN(Number(form.budget)))) {
      next.budget = "validation.price";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting || !validateForm()) return;

    setSubmitting(true);
    try {
      await apiFetch<{ ok: true }>("/api/pre-orders", {
        method: "POST",
        body: JSON.stringify({
          kind: form.kind,
          productId: form.productId || null,
          customerName: form.customerName.trim(),
          phone: form.phone.trim(),
          email: form.email.trim(),
          details: form.details.trim(),
          budget: form.budget ? Number(form.budget) : undefined,
          language: form.language,
        }),
      });
      setSuccess(true);
      setForm({ ...EMPTY, language });
      toast(t("toast.preorderSubmitted"), "success");
    } catch (caught) {
      if (caught instanceof ApiClientError) {
        setErrors(caught.fields ?? {});
        toast(te(caught.code), "error");
      } else {
        toast(t("errors.generic"), "error");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4">
        <div className="text-center max-w-md">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100">
            <Package size={32} className="text-emerald-700" aria-hidden />
          </div>
          <h1 className="font-display text-2xl font-semibold text-ink">{t("request.successTitle")}</h1>
          <p className="mt-3 text-[14px] leading-relaxed text-muted">{t("request.successBody")}</p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <Link href="/shop" className="btn-primary min-h-10 px-5">
              <ArrowRight size={15} aria-hidden />
              {t("request.browseGear")}
            </Link>
            <button
              type="button"
              onClick={() => setSuccess(false)}
              className="btn-secondary min-h-10 px-5"
            >
              {t("request.anotherRequest")}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      <header className="space-y-2">
        <p className="eyebrow">{t("request.eyebrow")}</p>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
          {t("request.title")}
        </h1>
        <p className="max-w-2xl text-[14px] leading-relaxed text-muted">{t("request.subtitle")}</p>
      </header>

      <div className="rounded-2xl border border-olive/12 bg-white/60 p-4 sm:p-5">
        <fieldset className="space-y-3">
          <legend className="text-[12.5px] font-semibold text-ink">{t("request.type")}</legend>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <label
              className={`relative flex cursor-pointer items-center justify-center gap-2 rounded-xl border p-3 transition ${form.kind === "product" ? "border-camel bg-camel/[0.055] ring-1 ring-camel/20" : "border-olive/15 bg-white/60 hover:border-olive/30"}`}
            >
              <input
                type="radio"
                name="kind"
                value="product"
                checked={form.kind === "product"}
                onChange={() => handleKindChange("product")}
                className="sr-only"
              />
              <Package size={18} className={form.kind === "product" ? "text-camel" : "text-muted"} aria-hidden />
              <span className="text-[13px] font-semibold text-ink">{t("request.typeProduct")}</span>
            </label>
            <label
              className={`relative flex cursor-pointer items-center justify-center gap-2 rounded-xl border p-3 transition ${form.kind === "custom" ? "border-camel bg-camel/[0.055] ring-1 ring-camel/20" : "border-olive/15 bg-white/60 hover:border-olive/30"}`}
            >
              <input
                type="radio"
                name="kind"
                value="custom"
                checked={form.kind === "custom"}
                onChange={() => handleKindChange("custom")}
                className="sr-only"
              />
              <MessageSquare size={18} className={form.kind === "custom" ? "text-camel" : "text-muted"} aria-hidden />
              <span className="text-[13px] font-semibold text-ink">{t("request.typeCustom")}</span>
            </label>
          </div>
        </fieldset>

        {form.kind === "product" && filteredProducts.length > 0 ? (
          <div className="mt-4">
            <label htmlFor="productId" className="field-label">
              {t("request.product")}
            </label>
            <select
              id="productId"
              value={form.productId}
              onChange={(e) => setField("productId")(e.target.value)}
              className="field-input"
              aria-invalid={Boolean(errors.productId)}
            >
              <option value="">{t("request.productPlaceholder")}</option>
              {filteredProducts.map((product) => (
                <option key={product.id} value={product.id}>
                  {localizedTitle(product, language)} · {formatEGP(product.priceCents, language)}
                </option>
              ))}
            </select>
            {errors.productId ? <p className="field-error">{te(errors.productId)}</p> : null}
          </div>
        ) : form.kind === "product" ? (
          <p className="mt-4 rounded-xl bg-sand/50 px-3 py-2.5 text-[12px] text-muted">
            {t("request.noPreorderProducts")}
          </p>
        ) : null}

        <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
          <div>
            <label htmlFor="customerName" className="field-label">
              {t("request.fullName")}
            </label>
            <input
              id="customerName"
              type="text"
              value={form.customerName}
              onChange={(e) => setField("customerName")(e.target.value)}
              maxLength={120}
              className="field-input"
              aria-invalid={Boolean(errors.customerName)}
              autoComplete="name"
            />
            {errors.customerName ? <p className="field-error">{te(errors.customerName)}</p> : null}
          </div>
          <div>
            <label htmlFor="email" className="field-label">
              {t("request.email")}
            </label>
            <input
              id="email"
              type="email"
              value={form.email}
              onChange={(e) => setField("email")(e.target.value)}
              maxLength={160}
              className="field-input"
              dir="ltr"
              aria-invalid={Boolean(errors.email)}
              autoComplete="email"
            />
            {errors.email ? <p className="field-error">{te(errors.email)}</p> : null}
          </div>
          <div>
            <label htmlFor="phone" className="field-label">
              {t("request.phone")}
            </label>
            <input
              id="phone"
              type="tel"
              value={form.phone}
              onChange={(e) => setField("phone")(e.target.value)}
              maxLength={20}
              className="field-input"
              dir="ltr"
              placeholder="01xxxxxxxxx"
              aria-invalid={Boolean(errors.phone)}
              autoComplete="tel"
            />
            {errors.phone ? <p className="field-error">{te(errors.phone)}</p> : null}
          </div>
          <div>
            <label htmlFor="budget" className="field-label">
              {t("request.budget")}
            </label>
            <input
              id="budget"
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              value={form.budget}
              onChange={(e) => setField("budget")(e.target.value)}
              className="field-input"
              dir="ltr"
              placeholder={t("request.budgetPlaceholder")}
              aria-invalid={Boolean(errors.budget)}
            />
            {errors.budget ? <p className="field-error">{te(errors.budget)}</p> : null}
            <p className="field-hint">{t("request.budgetHint")}</p>
          </div>
        </div>

        <div className="mt-4">
          <label htmlFor="details" className="field-label">
            {t("request.details")}
          </label>
          <textarea
            id="details"
            value={form.details}
            onChange={(e) => setField("details")(e.target.value)}
            maxLength={2000}
            rows={5}
            className="field-textarea"
            dir={form.language === "ar" ? "rtl" : "ltr"}
            aria-invalid={Boolean(errors.details)}
            placeholder={t("request.detailsPlaceholder")}
          />
          {errors.details ? <p className="field-error">{te(errors.details)}</p> : null}
        </div>

        <div className="mt-4">
          <label htmlFor="language" className="field-label">
            {t("request.language")}
          </label>
          <select
            id="language"
            value={form.language}
            onChange={(e) => setField("language")(e.target.value)}
            className="field-input w-auto"
          >
            <option value="en">{t("lang.englishFull")}</option>
            <option value="ar">{t("lang.arabicFull")}</option>
          </select>
        </div>
      </div>

      <div className="sticky bottom-3 z-20 flex justify-end">
        <button type="submit" disabled={submitting} className="btn-primary min-h-10 px-6 text-[12px]">
          {submitting ? (
            <>
              <Send size={14} className="animate-spin" aria-hidden />
              {t("common.sending")}
            </>
          ) : (
            <>
              <Send size={14} aria-hidden />
              {t("request.submit")}
            </>
          )}
        </button>
      </div>

      <p className="text-center text-[11px] text-muted/70">{t("request.note")}</p>
    </form>
  );
}
