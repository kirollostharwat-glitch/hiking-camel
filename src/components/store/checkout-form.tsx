"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Banknote,
  Check,
  ImagePlus,
  Loader2,
  Lock,
  MapPin,
  Smartphone,
  Store,
  Tag,
  Trash2,
  Truck,
  UploadCloud,
  Wrench,
} from "lucide-react";
import { CopyButton } from "@/components/ui/copy-button";
import { EmptyState } from "@/components/ui/feedback";
import { useCart } from "@/components/providers/cart-provider";
import { useI18n } from "@/components/providers/language-provider";
import { useToast } from "@/components/providers/toast-provider";
import {
  ApiClientError,
  errorCode,
  errorFields,
  uploadWithProgress,
} from "@/lib/client-api";
import { cartSubtotal, resolvedTitle, resolveCartItems } from "@/lib/cart";
import { formatEGP } from "@/lib/format";
import { trackInitiateCheckout, trackAddToCart } from "@/components/analytics";
import type { FulfillmentMethod, Product, ShippingZone, StoreSettings, StoreControl } from "@/lib/types";

const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];
const PHONE_RE = /^(?:(?:\+|00)?20|0)?1[0125]\d{8}$/;

type OrderResponse = {
  ok: true;
  order: { id: string; orderNumber: string };
};

export function CheckoutForm({
  products,
  settings,
  zones,
  controls,
  defaults,
}: {
  products: Product[];
  settings: StoreSettings;
  zones: ShippingZone[];
  controls: StoreControl[];
  defaults: { name: string; email: string; phone: string };
}) {
  const { t, te, language } = useI18n();
  const { items, hydrated, clear } = useCart();
  const { toast } = useToast();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);

  // Parse store controls
  const controlsMap = new Map(controls.map((c) => [c.key, c.value]));
  const maintenanceMode = controlsMap.get("maintenance_mode") === "1";
  const maintenanceMessageEn = controlsMap.get("maintenance_message_en") || "";
  const maintenanceMessageAr = controlsMap.get("maintenance_message_ar") || "";
  const instapayEnabled = controlsMap.get("instapay_enabled") !== "0";
  const codEnabled = controlsMap.get("cod_enabled") !== "0";

  const [form, setForm] = useState({
    customerName: defaults.name,
    phone: defaults.phone,
    address: "",
    notes: "",
    paymentMethod: (codEnabled ? "cod" : instapayEnabled ? "instapay" : "cod") as "cod" | "instapay",
    transactionRef: "",
    fulfillmentMethod: "delivery" as FulfillmentMethod,
    shippingZoneId: zones[0]?.id ?? "",
  });
  const [receipt, setReceipt] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [promoCode, setPromoCode] = useState("");
  const [appliedPromoCode, setAppliedPromoCode] = useState<{ code: string; discountCents: number } | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [applyingPromoCode, setApplyingPromoCode] = useState(false);
  const [showPromoInput, setShowPromoInput] = useState(false);

  useEffect(() => {
    if (!receipt) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(receipt);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [receipt]);

  const resolved = useMemo(
    () => resolveCartItems(items, products, language),
    [items, products, language],
  );
  const subtotal = cartSubtotal(resolved);
  const isPickup = form.fulfillmentMethod === "pickup";
  const selectedZone = zones.find((zone) => zone.id === form.shippingZoneId) ?? null;
  const shipping = isPickup ? 0 : selectedZone?.feeCents ?? settings.shippingFeeCents;
  const promoDiscount = appliedPromoCode?.discountCents ?? 0;
  const total = Math.max(0, subtotal + shipping - promoDiscount);
  const hasUnavailable = resolved.some((item) => !item.available);
  const itemCount = resolved.reduce((sum, item) => sum + item.quantity, 0);

  // Track checkout initiation for analytics
  useEffect(() => {
    if (hydrated && items.length > 0) {
      trackInitiateCheckout(
        resolved.map((item) => ({
          productId: item.productId,
          name: resolvedTitle(item, language),
          price: item.priceCents / 100,
          quantity: item.quantity,
        })),
        total / 100
      );
    }
  }, [hydrated, items, resolved, language, total]);

  const set = (key: keyof typeof form) => (
    event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    setForm((current) => ({ ...current, [key]: event.target.value }));
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const choosePayment = (method: "cod" | "instapay") => {
    setForm((current) => ({ ...current, paymentMethod: method }));
    setErrors((current) => {
      const next = { ...current };
      delete next.receipt;
      return next;
    });
  };

  const chooseFulfillment = (method: FulfillmentMethod) => {
    setForm((current) => ({
      ...current,
      fulfillmentMethod: method,
      shippingZoneId: method === "delivery" ? current.shippingZoneId || zones[0]?.id || "" : "",
    }));
    setErrors((current) => {
      const next = { ...current };
      delete next.address;
      delete next.shippingZoneId;
      return next;
    });
  };

  const chooseZone = (event: React.ChangeEvent<HTMLSelectElement>) => {
    setForm((current) => ({ ...current, shippingZoneId: event.target.value }));
    setErrors((current) => {
      const next = { ...current };
      delete next.shippingZoneId;
      return next;
    });
  };

  const handleApplyPromoCode = async () => {
    if (!promoCode.trim() || applyingPromoCode) return;
    setApplyingPromoCode(true);
    setPromoError(null);
    try {
      const res = await fetch("/api/checkout/promo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: promoCode.trim().toUpperCase(), subtotal, language }),
        credentials: "same-origin",
      });
      const data = await res.json() as { error?: string; code: string; discountCents: number };
      if (!res.ok) {
        setPromoError(data.error || "checkout.promoInvalid");
        return;
      }
      setAppliedPromoCode({ code: data.code, discountCents: data.discountCents });
      setShowPromoInput(false);
      setPromoCode("");
    } catch {
      setPromoError(t("checkout.promoError"));
    } finally {
      setApplyingPromoCode(false);
    }
  };

  const handleRemovePromoCode = () => {
    setAppliedPromoCode(null);
    setShowPromoInput(true);
  };

  const onFile = (file: File | null) => {
    setErrors((current) => {
      const next = { ...current };
      delete next.receipt;
      return next;
    });
    if (!file) {
      setReceipt(null);
      return;
    }
    if (!ACCEPTED.includes(file.type)) {
      setErrors((current) => ({ ...current, receipt: "validation.fileType" }));
      return;
    }
    if (file.size > MAX_BYTES) {
      setErrors((current) => ({ ...current, receipt: "validation.fileSize" }));
      return;
    }
    setReceipt(file);
  };

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (form.customerName.trim().length < 2) next.customerName = "validation.required";
    const phone = form.phone.replace(/[\s\-().]/g, "");
    if (!PHONE_RE.test(phone)) next.phone = "validation.phone";
    if (!isPickup && form.address.trim().length < 10) next.address = "validation.required";
    if (!isPickup && zones.length > 0 && !form.shippingZoneId)
      next.shippingZoneId = "validation.required";
    if (form.paymentMethod === "instapay") {
      if (!instapayEnabled) next.paymentMethod = "checkout.instapayDisabled";
      else if (!receipt) next.receipt = "validation.receiptRequired";
    }
    if (form.paymentMethod === "cod" && !codEnabled) {
      next.paymentMethod = "checkout.codDisabled";
    }
    if (hasUnavailable) next.items = "errors.productUnavailable";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setBanner(null);
    if (!items.length) {
      setBanner("errors.invalidRequest");
      return;
    }
    if (!validate()) {
      setBanner("errors.invalidRequest");
      return;
    }

    setBusy(true);
    setProgress(0);
    try {
      const data = new FormData();
      data.set(
        "items",
        JSON.stringify(resolved.map((item) => ({ productId: item.productId, quantity: item.quantity }))),
      );
      data.set("customerName", form.customerName);
      data.set("phone", form.phone);
      data.set("address", isPickup ? "" : form.address);
      data.set("notes", form.notes);
      data.set("paymentMethod", form.paymentMethod);
      data.set("fulfillmentMethod", form.fulfillmentMethod);
      data.set("shippingZoneId", isPickup ? "" : form.shippingZoneId);
      data.set("transactionRef", form.transactionRef);
      data.set("language", language);
      if (appliedPromoCode) {
        data.set("promoCode", appliedPromoCode.code);
      }
      if (form.paymentMethod === "instapay" && receipt) {
        data.set("receipt", receipt, receipt.name || "receipt.jpg");
      }

      const result = await uploadWithProgress<OrderResponse>("/api/orders", data, setProgress);
      clear();
      toast(t("orders.confirmationTitle"), "success");
      router.push(`/orders/${result.order.id}?placed=1`);
      router.refresh();
    } catch (caught) {
      const fields = errorFields(caught);
      setErrors(fields);
      if (caught instanceof ApiClientError && caught.status === 401) {
        router.push("/login?next=/checkout");
        return;
      }
      if (caught instanceof ApiClientError) {
        const onlyFieldErrors =
          Object.keys(fields).length > 0 &&
          !["errors.invalidRequest", "errors.generic", "errors.stock", "errors.productUnavailable"].includes(caught.code);
        if (!onlyFieldErrors) setBanner(errorCode(caught));
      } else {
        setBanner("errors.generic");
      }
    } finally {
      setBusy(false);
      setProgress(0);
    }
  };

  if (!hydrated) {
    return (
      <div className="container-page py-12">
        <div className="mx-auto h-72 max-w-3xl animate-pulse rounded-3xl bg-sand/70" />
      </div>
    );
  }

  if (!items.length) {
    return (
      <div className="container-page py-12">
        <div className="mx-auto max-w-2xl">
          <EmptyState
            icon={<Lock size={22} aria-hidden />}
            title={t("cart.empty")}
            body={t("checkout.emptyCart")}
            action={
              <Link href="/shop" className="btn-primary">
                {t("cart.continue")}
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  // Maintenance mode blocks checkout
  if (maintenanceMode) {
    return (
      <div className="container-page py-12">
        <div className="mx-auto max-w-2xl text-center">
          <div className="rounded-3xl border-2 border-amber-300 bg-amber-50 p-8">
            <div className="mx-auto h-16 w-16 rounded-full bg-amber-100 flex items-center justify-center mb-4">
              <Wrench size={32} className="text-amber-600" aria-hidden />
            </div>
            <h1 className="font-display text-2xl font-semibold text-ink mb-2">
              {t("checkout.maintenanceTitle")}
            </h1>
            <p className="text-[14px] leading-relaxed text-ink/75 mb-4">
              {language === "ar" ? maintenanceMessageAr : maintenanceMessageEn}
            </p>
            <p className="text-[12px] text-muted">
              {t("checkout.maintenanceNote")}
            </p>
          </div>
          <Link href="/shop" className="btn-secondary mt-6 inline-flex">
            {t("checkout.backToShop")}
          </Link>
        </div>
      </div>
    );
  }

  const progressLabel = progress > 0 && progress < 100;

  return (
    <div className="container-page py-8 sm:py-10">
      <div className="max-w-2xl">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          {t("checkout.title")}
        </h1>
        <p className="mt-1.5 text-[13px] text-muted">{t("checkout.subtitle")}</p>
        <div className="mt-4 flex items-center gap-2 text-[11.5px] text-muted">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-olive text-[10px] font-bold text-cream">1</span>
          {t("checkout.deliveryDetails")}
          <span className="h-px w-6 bg-olive/20" aria-hidden />
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-olive/10 text-[10px] font-bold text-olive">2</span>
          {t("checkout.paymentMethod")}
        </div>
      </div>

      <form onSubmit={submit} noValidate className="mt-6 grid gap-6 lg:grid-cols-[1.42fr_1fr] lg:items-start">
        <div className="space-y-4">
          {banner ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-[12.5px] font-medium leading-relaxed text-red-800"
            >
              <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden />
              {te(banner)}
            </div>
          ) : null}

          <section className="card p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <Truck size={17} className="text-camel" aria-hidden />
              <h2 className="font-display text-lg font-semibold text-ink">{t("checkout.deliveryDetails")}</h2>
            </div>

            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {[
                {
                  value: "delivery" as const,
                  icon: Truck,
                  title: t("checkout.deliveryOption"),
                  desc: t("checkout.deliveryOptionDesc"),
                },
                ...(settings.pickupEnabled
                  ? [
                      {
                        value: "pickup" as const,
                        icon: Store,
                        title: t("checkout.pickupOption"),
                        desc: t("checkout.pickupOptionDesc"),
                      },
                    ]
                  : []),
              ].map((option) => {
                const Icon = option.icon;
                const active = form.fulfillmentMethod === option.value;
                return (
                  <label
                    key={option.value}
                    className={`relative flex cursor-pointer gap-3 rounded-2xl border p-3.5 transition ${
                      active
                        ? "border-olive bg-olive/[0.055] ring-1 ring-olive/20"
                        : "border-olive/15 bg-white/60 hover:border-olive/30"
                    }`}
                  >
                    <input
                      type="radio"
                      name="fulfillmentMethod"
                      value={option.value}
                      checked={active}
                      onChange={() => chooseFulfillment(option.value)}
                      className="sr-only"
                    />
                    <span
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        active ? "bg-olive text-cream" : "bg-sand text-camel"
                      }`}
                    >
                      <Icon size={17} aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="text-[13px] font-semibold text-ink">{option.title}</span>
                      <span className="mt-0.5 block text-[11.5px] leading-relaxed text-muted">
                        {option.desc}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>

            {isPickup ? (
              <div className="mt-3 rounded-2xl border border-camel/25 bg-camel/[0.055] p-3.5">
                <p className="flex items-center gap-1.5 text-[12px] font-semibold text-ink">
                  <MapPin size={14} className="text-camel" aria-hidden />
                  {t("checkout.pickupLocation")}
                </p>
                <p className="mt-1 text-[12px] leading-relaxed text-ink/75">
                  {language === "ar" ? settings.pickupLocationAr : settings.pickupLocationEn}
                </p>
                <p className="mt-1 text-[11px] text-muted">
                  {t("checkout.pickupHours")}:{" "}
                  {language === "ar" ? settings.pickupHoursAr : settings.pickupHoursEn}
                </p>
                <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                  <Check size={10} aria-hidden />
                  {t("checkout.pickupFree")}
                </p>
              </div>
            ) : null}

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="customerName" className="field-label">{t("checkout.fullName")}</label>
                <input
                  id="customerName"
                  name="name"
                  autoComplete="name"
                  required
                  maxLength={80}
                  value={form.customerName}
                  onChange={set("customerName")}
                  placeholder={t("checkout.namePlaceholder")}
                  className="field-input"
                  aria-invalid={Boolean(errors.customerName)}
                />
                {errors.customerName ? <p className="field-error">{te(errors.customerName)}</p> : null}
              </div>
              <div>
                <label htmlFor="phone" className="field-label">{t("checkout.phone")}</label>
                <input
                  id="phone"
                  name="tel"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  required
                  maxLength={30}
                  value={form.phone}
                  onChange={set("phone")}
                  placeholder={t("checkout.phonePlaceholder")}
                  className="field-input"
                  dir="ltr"
                  aria-invalid={Boolean(errors.phone)}
                />
                {errors.phone ? <p className="field-error">{te(errors.phone)}</p> : null}
              </div>
              {!isPickup && zones.length > 0 ? (
                <div className="sm:col-span-2">
                  <label htmlFor="shippingZoneId" className="field-label">
                    {t("checkout.zone")}
                  </label>
                  <select
                    id="shippingZoneId"
                    name="shippingZoneId"
                    value={form.shippingZoneId}
                    onChange={chooseZone}
                    className="field-input"
                    aria-invalid={Boolean(errors.shippingZoneId)}
                  >
                    <option value="">{t("checkout.zonePlaceholder")}</option>
                    {zones.map((zone) => (
                      <option key={zone.id} value={zone.id}>
                        {language === "ar" ? zone.nameAr : zone.nameEn} ·{" "}
                        {formatEGP(zone.feeCents, language)}
                      </option>
                    ))}
                  </select>
                  {errors.shippingZoneId ? (
                    <p className="field-error">{te(errors.shippingZoneId)}</p>
                  ) : (
                    <p className="field-hint">{t("checkout.zoneHint")}</p>
                  )}
                </div>
              ) : null}
              {!isPickup ? (
                <div className="sm:col-span-2">
                  <label htmlFor="address" className="field-label">{t("checkout.address")}</label>
                  <textarea
                    id="address"
                    name="address"
                    autoComplete="street-address"
                    required
                    rows={3}
                    maxLength={500}
                    value={form.address}
                    onChange={set("address")}
                    placeholder={t("checkout.addressPlaceholder")}
                    className="field-textarea"
                    aria-invalid={Boolean(errors.address)}
                  />
                  {errors.address ? <p className="field-error">{te(errors.address)}</p> : null}
                </div>
              ) : null}
              <div className="sm:col-span-2">
                <label htmlFor="notes" className="field-label">
                  {t("checkout.notes")}{" "}
                  <span className="font-normal text-muted">({t("common.optional")})</span>
                </label>
                <textarea
                  id="notes"
                  name="notes"
                  rows={2}
                  maxLength={600}
                  value={form.notes}
                  onChange={set("notes")}
                  placeholder={t("checkout.notesPlaceholder")}
                  className="field-textarea min-h-[4.5rem]"
                />
              </div>
            </div>
            <p className="mt-3 text-[11.5px] text-muted">
              {defaults.email} · {t("checkout.reviewNote")}
            </p>
          </section>

          <section className="card p-5 sm:p-6">
            <h2 className="font-display text-lg font-semibold text-ink">{t("checkout.paymentMethod")}</h2>

            <div className="mt-4 grid gap-2.5">
              {([
                { value: "cod" as const, icon: Banknote, title: t("checkout.cod"), desc: t("checkout.codDesc"), note: t("checkout.codNote"), enabled: codEnabled },
                { value: "instapay" as const, icon: Smartphone, title: t("checkout.instapay"), desc: t("checkout.instapayDesc"), note: t("checkout.instapayNote"), enabled: instapayEnabled },
              ]).map((option) => {
                const Icon = option.icon;
                const active = form.paymentMethod === option.value;
                const disabled = !option.enabled;
                return (
                  <label
                    key={option.value}
                    className={`relative flex cursor-pointer gap-3 rounded-2xl border p-3.5 transition ${disabled ? "opacity-50 cursor-not-allowed" : active ? "border-olive bg-olive/[0.055] ring-1 ring-olive/20" : "border-olive/15 bg-white/60 hover:border-olive/30"}`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={option.value}
                      checked={active}
                      onChange={() => !disabled && choosePayment(option.value)}
                      disabled={disabled}
                      className="sr-only"
                    />
                    <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${active ? "bg-olive text-cream" : disabled ? "bg-stone-100 text-stone-400" : "bg-sand text-camel"}`}>
                      <Icon size={17} aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className={`text-[13.5px] font-semibold ${disabled ? "text-muted" : "text-ink"}`}>{option.title}</span>
                        <span
                          className={`flex h-4.5 w-4.5 items-center justify-center rounded-full border ${active ? "border-olive bg-olive" : disabled ? "border-stone-200" : "border-olive/25"}`}
                          style={{ height: 18, width: 18 }}
                          aria-hidden
                        >
                          {active ? <Check size={11} className="text-cream" /> : null}
                        </span>
                        {disabled && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2 py-0.5 text-[9px] font-bold text-stone-600">
                            <Lock size={9} aria-hidden /> {t("admin.disabled")}
                          </span>
                        )}
                      </span>
                      <span className={`mt-0.5 block text-[12px] leading-relaxed ${disabled ? "text-muted/60" : "text-muted"}`}>{option.desc}</span>
                      <span className={`mt-1.5 block text-[10.5px] font-medium ${active ? "text-camel" : disabled ? "text-muted/60" : "text-muted/60"}`}>
                        {option.note}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>

            {form.paymentMethod === "instapay" ? (
              <div className="mt-4 rounded-2xl border border-camel/25 bg-camel/[0.055] p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[12.5px] font-semibold text-ink">{t("checkout.instapayDetails")}</h3>
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wide text-amber-800">
                    {t("checkout.uploadRequired")}
                  </span>
                </div>

                <dl className="mt-3 space-y-2 text-[12.5px]">
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-white/80 px-3 py-2">
                    <div className="min-w-0">
                      <dt className="text-[9.5px] font-semibold uppercase tracking-wide text-muted">{t("checkout.ipa")}</dt>
                      <dd className="truncate font-semibold text-ink" dir="ltr">{settings.instapayIpa}</dd>
                    </div>
                    <CopyButton value={settings.instapayIpa} compact />
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-white/80 px-3 py-2">
                    <div className="min-w-0">
                      <dt className="text-[9.5px] font-semibold uppercase tracking-wide text-muted">{t("checkout.mobileNumber")}</dt>
                      <dd className="font-semibold text-ink" dir="ltr">{settings.instapayPhone}</dd>
                    </div>
                    <CopyButton value={settings.instapayPhone} compact />
                  </div>
                </dl>

                <div className="mt-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[12px] font-semibold text-ink">{t("checkout.uploadTitle")}</p>
                    {receipt ? (
                      <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-emerald-700">
                        <Check size={12} aria-hidden />
                        {t("checkout.fileSelected")}
                      </span>
                    ) : null}
                  </div>

                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(event) => {
                      onFile(event.target.files?.[0] ?? null);
                      event.target.value = "";
                    }}
                  />

                  {previewUrl ? (
                    <div className="mt-2 flex items-center gap-3 rounded-2xl border border-olive/10 bg-white p-2.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={previewUrl}
                        alt={t("checkout.preview")}
                        className="h-20 w-20 rounded-xl border border-olive/10 object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12px] font-semibold text-ink">{receipt?.name}</p>
                        <p className="text-[10.5px] text-muted">
                          {receipt ? `${(receipt.size / 1024 / 1024).toFixed(2)} MB` : ""}
                        </p>
                        <div className="mt-1.5 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => fileRef.current?.click()}
                            className="text-[11px] font-semibold text-camel hover:text-olive"
                          >
                            {t("checkout.replace")}
                          </button>
                          <button
                            type="button"
                            onClick={() => setReceipt(null)}
                            className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-red-700 hover:text-red-800"
                          >
                            <Trash2 size={11} aria-hidden />
                            {t("checkout.removeProof")}
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className={`mt-2 flex w-full flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed px-4 py-6 text-center transition ${
                        errors.receipt
                          ? "border-red-300 bg-red-50/50"
                          : "border-olive/25 bg-white/50 hover:border-camel/60 hover:bg-white/80"
                      }`}
                    >
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-sand text-camel">
                        <ImagePlus size={19} aria-hidden />
                      </span>
                      <span className="text-[12px] font-semibold text-ink">{t("checkout.uploadCta")}</span>
                      <span className="text-[10.5px] leading-relaxed text-muted">{t("checkout.uploadHint")}</span>
                    </button>
                  )}
                  {errors.receipt ? <p className="field-error">{te(errors.receipt)}</p> : null}
                  <p className="mt-2 text-[10.5px] leading-relaxed text-amber-800">
                    {t("checkout.paymentUnderReview")}
                  </p>
                </div>

                <div className="mt-4">
                  <label htmlFor="transactionRef" className="field-label">
                    {t("checkout.transactionRef")}{" "}
                    <span className="font-normal text-muted">({t("common.optional")})</span>
                  </label>
                  <input
                    id="transactionRef"
                    name="transactionRef"
                    maxLength={80}
                    value={form.transactionRef}
                    onChange={set("transactionRef")}
                    placeholder={t("checkout.refPlaceholder")}
                    className="field-input"
                    dir="ltr"
                  />
                  <p className="field-hint">{t("checkout.refHint")}</p>
                </div>
              </div>
            ) : null}
          </section>

          {progressLabel ? (
            <div className="card sticky bottom-20 z-20 px-4 py-3 lg:bottom-4">
              <div className="flex items-center gap-2 text-[11.5px] font-medium text-olive">
                <UploadCloud size={15} aria-hidden />
                {t("checkout.uploadProgress", { percent: progress })}
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-sand">
                <div className="h-full rounded-full bg-camel transition-all" style={{ width: `${progress}%` }} />
              </div>
            </div>
          ) : null}
        </div>

        <aside className="lg:sticky lg:top-24">
          <div className="card p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-ink">{t("checkout.summary")}</h2>
              <span className="text-[11px] font-medium text-muted">
                {itemCount === 1
                  ? t("cart.itemsCountOne")
                  : t("cart.itemsCount", { count: itemCount })}
              </span>
            </div>

            <ul className="mt-4 max-h-72 space-y-3 overflow-y-auto pe-1">
              {resolved.map((item) => (
                <li key={item.productId} className="flex items-center gap-2.5">
                  <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-olive/10 bg-sand/60">
                    <Image src={item.imageUrl} alt="" fill sizes="48px" className="object-contain p-1" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-1 block text-[11.5px] font-semibold text-ink">
                      {resolvedTitle(item, language)}
                    </span>
                    <span className="text-[10.5px] text-muted">
                      {item.quantity} × {formatEGP(item.priceCents, language)}
                    </span>
                  </span>
                  <span className="text-[11.5px] font-semibold text-ink">
                    {formatEGP(item.priceCents * item.quantity, language)}
                  </span>
                </li>
              ))}
            </ul>

            <dl className="mt-4 space-y-2 border-t border-olive/10 pt-4 text-[12.5px]">
              {settings.promoCodeEnabled && (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-muted">{t("checkout.promoCode")}</dt>
                    <dd className="font-semibold text-camel">
                      <button
                        type="button"
                        onClick={() => setShowPromoInput(true)}
                        className="flex items-center gap-1 text-[11px] font-semibold text-camel hover:text-olive"
                      >
                        <Tag size={12} aria-hidden /> {t("checkout.enterPromoCode")}
                      </button>
                    </dd>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={promoCode}
                      onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                      placeholder={t("checkout.promoCodePlaceholder")}
                      className="field-input flex-1"
                      maxLength={30}
                      disabled={!!appliedPromoCode}
                    />
                    {!appliedPromoCode ? (
                      <button
                        type="button"
                        onClick={handleApplyPromoCode}
                        disabled={!promoCode.trim() || applyingPromoCode}
                        className="btn-secondary min-h-9 px-3 text-[11px]"
                      >
                        {applyingPromoCode ? t("checkout.applying") : t("checkout.apply")}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleRemovePromoCode}
                        className="btn-ghost min-h-9 px-3 text-[11px] text-red-600 hover:bg-red-50"
                      >
                        {t("checkout.removePromoCode")}
                      </button>
                    )}
                  </div>
                  {promoError && (
                    <p className="field-error text-[11px]">{te(promoError)}</p>
                  )}
                  {appliedPromoCode && (
                    <div className="flex items-center justify-between gap-2 text-[11px] text-emerald-700">
                      <dt>{t("checkout.promoCodeApplied", { code: appliedPromoCode.code })}</dt>
                      <dd className="font-semibold">-{formatEGP(appliedPromoCode.discountCents, language)}</dd>
                    </div>
                  )}
                </>
              )}
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted">{t("common.subtotal")}</dt>
                <dd className="font-semibold">{formatEGP(subtotal, language)}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-1.5 text-muted">
                  {isPickup ? (
                    <Store size={13} className="text-camel" aria-hidden />
                  ) : (
                    <Truck size={13} className="text-camel" aria-hidden />
                  )}
                  {isPickup ? t("checkout.pickupOption") : t("cart.delivery")}
                  {!isPickup && selectedZone
                    ? ` · ${language === "ar" ? selectedZone.nameAr : selectedZone.nameEn}`
                    : ""}
                </dt>
                <dd className={shipping === 0 ? "font-semibold text-emerald-700" : "font-semibold"}>
                  {isPickup
                    ? t("checkout.pickupFree")
                    : shipping === 0
                      ? t("cart.freeDelivery")
                      : formatEGP(shipping, language)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-olive/10 pt-2.5">
                <dt className="font-semibold text-ink">{t("common.total")}</dt>
                <dd className="text-xl font-bold text-olive">{formatEGP(total, language)}</dd>
              </div>
            </dl>

            {hasUnavailable ? (
              <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-[11.5px] text-red-700">
                {t("errors.productUnavailable")}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={busy || hasUnavailable}
              className="btn-primary mt-4 w-full min-h-12"
            >
              {busy ? (
                <>
                  <Loader2 size={17} className="animate-spin" aria-hidden />
                  {t("checkout.placing")}
                </>
              ) : (
                <>
                  <Lock size={15} aria-hidden />
                  {t("checkout.placeOrder")} · {formatEGP(total, language)}
                </>
              )}
            </button>

            <p className="mt-3 flex items-start gap-1.5 text-[10.5px] leading-relaxed text-muted">
              <Lock size={12} className="mt-0.5 shrink-0 text-camel" aria-hidden />
              {t("checkout.secure")}
            </p>
          </div>
        </aside>
      </form>
    </div>
  );
}
