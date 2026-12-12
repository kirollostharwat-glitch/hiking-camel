"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BrainCircuit,
  CalendarClock,
  Check,
  ClipboardList,
  Database,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Loader2,
  Mail,
  MapPin,
  Megaphone,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Tag,
  ToggleLeft,
  ToggleRight,
  Wrench,
  CreditCard,
  Landmark,
} from "lucide-react";
import { useI18n } from "@/components/providers/language-provider";
import { useToast } from "@/components/providers/toast-provider";
import { ApiClientError, apiFetch } from "@/lib/client-api";
import { priceInputValue } from "@/lib/format";
import type { StoreSettings, StoreControl } from "@/lib/types";

export type IntegrationState = {
  email: boolean;
  sheets: boolean;
  ai: boolean;
  google: boolean;
  cron: boolean;
  sheetUrl: string | null;
};

const PHONE_RE = /^(?:(?:\+|00)?20|0)?1[0125]\d{8}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function SettingsForm({
  settings,
  integrations,
  controls,
}: {
  settings: StoreSettings;
  integrations: IntegrationState;
  controls: StoreControl[];
}) {
  const { t, te } = useI18n();
  const { toast } = useToast();
  const router = useRouter();
  const [form, setForm] = useState({
    instapayIpa: settings.instapayIpa,
    instapayPhone: settings.instapayPhone,
    supportEmail: settings.supportEmail,
    instagramUrl: settings.instagramUrl,
    shippingFee: priceInputValue(settings.shippingFeeCents),
    lowStockThreshold: String(settings.lowStockThreshold),
    pickupEnabled: settings.pickupEnabled,
    pickupLocationEn: settings.pickupLocationEn,
    pickupLocationAr: settings.pickupLocationAr,
    pickupHoursEn: settings.pickupHoursEn,
    pickupHoursAr: settings.pickupHoursAr,
    whatsappNumber: settings.whatsappNumber,
    announcementEnabled: settings.announcementEnabled,
    announcementTextEn: settings.announcementTextEn,
    announcementTextAr: settings.announcementTextAr,
    announcementLink: settings.announcementLink,
    announcementStyle: settings.announcementStyle ?? "bar",
    announcementBgColor: settings.announcementBgColor ?? "#4A6B3A",
    announcementTextColor: settings.announcementTextColor ?? "#F5F0E1",
    promoCodeEnabled: settings.promoCodeEnabled,
  });
  const [controlForm, setControlForm] = useState<{
    maintenance_mode: boolean;
    maintenance_message_en: string;
    maintenance_message_ar: string;
    instapay_enabled: boolean;
    cod_enabled: boolean;
  }>({
    maintenance_mode: false,
    maintenance_message_en: "",
    maintenance_message_ar: "",
    instapay_enabled: true,
    cod_enabled: true,
  });
  const [controlsLoading, setControlsLoading] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [controlErrors, setControlErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [controlBanner, setControlBanner] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [controlSaving, setControlSaving] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Load store controls on mount
  useEffect(() => {
    const loadControls = async () => {
      try {
        const res = await fetch("/api/admin/controls", { credentials: "same-origin" });
        if (res.ok) {
          const data = await res.json() as { controls: Array<{ key: string; value: string }> };
          const controlsMap = new Map<string, string>(data.controls.map((c) => [c.key, c.value]));
          const getStr = (key: string) => controlsMap.get(key) ?? "";
          setControlForm({
            maintenance_mode: getStr("maintenance_mode") === "1",
            maintenance_message_en: getStr("maintenance_message_en"),
            maintenance_message_ar: getStr("maintenance_message_ar"),
            instapay_enabled: getStr("instapay_enabled") !== "0",
            cod_enabled: getStr("cod_enabled") !== "0",
          });
        }
      } catch {}
      finally {
        setControlsLoading(false);
      }
    };
    loadControls();
  }, []);

  const setField = (key: keyof typeof form) =>
    (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      setForm((current) => ({ ...current, [key]: event.target.value }));
      setErrors((current) => {
        if (!current[key]) return current;
        const next = { ...current };
        delete next[key];
        return next;
      });
    };

  const setControlField = (key: keyof typeof controlForm) =>
    (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const target = event.target as HTMLInputElement;
      const value = target.type === "checkbox" ? target.checked : target.value;
      setControlForm((current) => ({ ...current, [key]: value }));
      setControlErrors((current) => {
        if (!current[key]) return current;
        const next = { ...current };
        delete next[key];
        return next;
      });
    };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;

    const next: Record<string, string> = {};
    const ipa = form.instapayIpa.trim();
    if (ipa.length < 3 || /\s/.test(ipa)) next.instapayIpa = "validation.invalid";
    const phone = form.instapayPhone.replace(/[\s\-().]/g, "");
    if (!PHONE_RE.test(phone)) next.instapayPhone = "validation.phone";
    if (!EMAIL_RE.test(form.supportEmail.trim())) next.supportEmail = "validation.email";
    if (!/^https:\/\/instagram\.com\/[A-Za-z0-9._]{1,60}\/?$/.test(form.instagramUrl.trim()))
      next.instagramUrl = "validation.invalid";
    const shipping = Number(form.shippingFee.replace(",", "."));
    if (!Number.isFinite(shipping) || shipping < 0) next.shippingFee = "validation.price";
    const threshold = Number(form.lowStockThreshold);
    if (!Number.isInteger(threshold) || threshold < 0) next.lowStockThreshold = "validation.stock";
    if (form.pickupLocationEn.trim().length < 3) next.pickupLocationEn = "validation.required";
    if (form.pickupLocationAr.trim().length < 3) next.pickupLocationAr = "validation.required";
    if (form.pickupHoursEn.trim().length < 3) next.pickupHoursEn = "validation.required";
    if (form.pickupHoursAr.trim().length < 3) next.pickupHoursAr = "validation.required";
    const wa = form.whatsappNumber.replace(/[\s\-().+]/g, "");
    if (wa && !/^(?:(?:\+|00)?20|0)?1[0125]\d{8}$/.test(wa)) next.whatsappNumber = "validation.phone";
    if (form.announcementEnabled) {
      if (!form.announcementTextEn.trim() && !form.announcementTextAr.trim()) next.announcementTextEn = "validation.required";
      if (form.announcementLink.trim() && !/^https?:\/\//i.test(form.announcementLink.trim())) next.announcementLink = "validation.invalid";
    }

    setErrors(next);
    setBanner(null);
    if (Object.keys(next).length) {
      setBanner("errors.invalidRequest");
      return;
    }

    setSaving(true);
    try {
      await apiFetch<{ ok: true; settings: StoreSettings }>(
        "/api/admin/settings",
        {
          method: "PATCH",
          body: JSON.stringify({
            instapayIpa: ipa,
            instapayPhone: phone,
            supportEmail: form.supportEmail.trim(),
            instagramUrl: form.instagramUrl.trim(),
            shippingFee: shipping,
            lowStockThreshold: threshold,
            pickupEnabled: form.pickupEnabled,
            pickupLocationEn: form.pickupLocationEn.trim(),
            pickupLocationAr: form.pickupLocationAr.trim(),
            pickupHoursEn: form.pickupHoursEn.trim(),
            pickupHoursAr: form.pickupHoursAr.trim(),
            whatsappNumber: form.whatsappNumber,
            announcementEnabled: form.announcementEnabled,
            announcementTextEn: form.announcementTextEn.trim(),
            announcementTextAr: form.announcementTextAr.trim(),
            announcementLink: form.announcementLink.trim(),
            announcementStyle: form.announcementStyle,
            announcementBgColor: form.announcementBgColor,
            announcementTextColor: form.announcementTextColor,
            promoCodeEnabled: form.promoCodeEnabled,
          }),
        },
      );
      toast(t("admin.settingsSaved"), "success");
      router.refresh();
    } catch (caught) {
      if (caught instanceof ApiClientError) {
        setBanner(caught.code);
        if (caught.code === "errors.invalidRequest" && caught.fields) {
          setErrors(caught.fields);
        }
      } else {
        setBanner("errors.generic");
      }
    } finally {
      setSaving(false);
    }
  };

  const submitControls = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (controlSaving) return;

    const next: Record<string, string> = {};
    if (controlForm.maintenance_mode) {
      if (controlForm.maintenance_message_en.trim().length < 3) next.maintenance_message_en = "validation.required";
      if (controlForm.maintenance_message_ar.trim().length < 3) next.maintenance_message_ar = "validation.required";
    }

    setControlErrors(next);
    setControlBanner(null);
    if (Object.keys(next).length) {
      setControlBanner("errors.invalidRequest");
      return;
    }

    setControlSaving(true);
    try {
      await apiFetch<{ ok: true; controls: StoreControl[] }>(
        "/api/admin/controls",
        {
          method: "PATCH",
          body: JSON.stringify({
            maintenance_mode: controlForm.maintenance_mode,
            maintenance_message_en: controlForm.maintenance_message_en.trim(),
            maintenance_message_ar: controlForm.maintenance_message_ar.trim(),
            instapay_enabled: controlForm.instapay_enabled,
            cod_enabled: controlForm.cod_enabled,
          }),
        },
      );
      toast(t("admin.controlsSaved"), "success");
      router.refresh();
    } catch (caught) {
      if (caught instanceof ApiClientError) {
        setControlBanner(caught.code);
      } else {
        setControlBanner("errors.generic");
      }
    } finally {
      setControlSaving(false);
    }
  };

  const exportWorkbook = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const response = await fetch("/api/admin/export", { credentials: "same-origin" });
      if (!response.ok) {
        let code = "errors.generic";
        try {
          const payload = (await response.json()) as { error?: string };
          if (payload.error) code = payload.error;
        } catch {}
        throw new ApiClientError(response.status, code);
      }
      const blob = await response.blob();
      const disposition = response.headers.get("content-disposition") ?? "";
      const match = /filename="([^"]+)"/.exec(disposition);
      const filename = match?.[1] ?? "hiking-camel-backup.xlsx";
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      toast(t("admin.exportExcel"), "success");
    } catch (caught) {
      toast(caught instanceof ApiClientError ? te(caught.code) : t("errors.generic"), "error");
    } finally {
      setExporting(false);
    }
  };

  const integrationRows = [
    { label: t("admin.emailStatus"), icon: Mail, on: integrations.email, env: "GMAIL_USER · GMAIL_APP_PASSWORD" },
    { label: t("admin.sheetsStatus"), icon: Database, on: integrations.sheets, env: "GOOGLE_SERVICE_ACCOUNT_* · GOOGLE_SHEET_ID" },
    { label: t("admin.aiStatus"), icon: BrainCircuit, on: integrations.ai, env: "AI_API_KEY · AI_BASE_URL · AI_MODEL" },
    { label: "Google Sign-In", icon: Sparkles, on: integrations.google, env: "GOOGLE_CLIENT_ID · GOOGLE_CLIENT_SECRET" },
    { label: t("admin.scheduledBackup"), icon: CalendarClock, on: integrations.cron, env: "CRON_SECRET · vercel.json" },
  ];

  return (
    <div className="space-y-5">
      <header>
        <p className="eyebrow">Hiking Camel · {t("admin.navSettings")}</p>
        <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          {t("admin.settingsTitle")}
        </h1>
        <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-muted">
          {t("admin.settingsSub")}
        </p>
      </header>

      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr] xl:items-start">
        <form onSubmit={submit} noValidate className="space-y-4">
          <section className="card p-4 sm:p-5">
            <div className="flex items-start gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-olive/10 text-olive">
                <ShieldCheck size={17} aria-hidden />
              </span>
              <div>
                <h2 className="font-display text-[15px] font-semibold text-ink">
                  {t("admin.paymentSettings")}
                </h2>
                <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                  {t("admin.paymentSettingsDesc")}
                </p>
              </div>
            </div>

            {banner && (
              <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12px] font-medium text-red-800">
                {te(banner)}
              </div>
            )}

            <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
              <div>
                <label htmlFor="instapayIpa" className="field-label">{t("admin.ipaLabel")}</label>
                <input id="instapayIpa" value={form.instapayIpa} onChange={setField("instapayIpa")} maxLength={120} className="field-input" dir="ltr" aria-invalid={Boolean(errors.instapayIpa)} />
                {errors.instapayIpa && <p className="field-error">{te(errors.instapayIpa)}</p>}
              </div>
              <div>
                <label htmlFor="instapayPhone" className="field-label">{t("admin.iphoneLabel")}</label>
                <input id="instapayPhone" type="tel" inputMode="tel" value={form.instapayPhone} onChange={setField("instapayPhone")} maxLength={30} className="field-input" dir="ltr" aria-invalid={Boolean(errors.instapayPhone)} />
                {errors.instapayPhone && <p className="field-error">{te(errors.instapayPhone)}</p>}
              </div>
              <div>
                <label htmlFor="supportEmail" className="field-label">{t("admin.supportEmailLabel")}</label>
                <input id="supportEmail" type="email" value={form.supportEmail} onChange={setField("supportEmail")} maxLength={254} className="field-input" dir="ltr" aria-invalid={Boolean(errors.supportEmail)} />
                {errors.supportEmail && <p className="field-error">{te(errors.supportEmail)}</p>}
              </div>
              <div>
                <label htmlFor="instagramUrl" className="field-label">{t("admin.instagramLabel")}</label>
                <input id="instagramUrl" type="url" value={form.instagramUrl} onChange={setField("instagramUrl")} maxLength={200} className="field-input" dir="ltr" aria-invalid={Boolean(errors.instagramUrl)} />
                {errors.instagramUrl && <p className="field-error">{te(errors.instagramUrl)}</p>}
              </div>
              <div>
                <label htmlFor="whatsappNumber" className="field-label">{t("admin.whatsappNumber")}</label>
                <input id="whatsappNumber" type="tel" inputMode="tel" value={form.whatsappNumber} onChange={setField("whatsappNumber")} maxLength={30} className="field-input" dir="ltr" aria-invalid={Boolean(errors.whatsappNumber)} placeholder="201273648772" />
                {errors.whatsappNumber ? <p className="field-error">{te(errors.whatsappNumber)}</p> : <p className="field-hint">{t("admin.whatsappNumberHint")}</p>}
              </div>
              <div>
                <label htmlFor="shippingFee" className="field-label">{t("admin.shippingFee")}</label>
                <input id="shippingFee" type="number" inputMode="decimal" min={0} step="0.01" value={form.shippingFee} onChange={setField("shippingFee")} className="field-input" dir="ltr" aria-invalid={Boolean(errors.shippingFee)} />
                {errors.shippingFee ? <p className="field-error">{te(errors.shippingFee)}</p> : <p className="field-hint">{t("admin.shippingFeeHint")}</p>}
              </div>
              <div>
                <label htmlFor="lowStockThreshold" className="field-label">{t("admin.lowStockThreshold")}</label>
                <input id="lowStockThreshold" type="number" inputMode="numeric" min={0} step="1" value={form.lowStockThreshold} onChange={setField("lowStockThreshold")} className="field-input" dir="ltr" aria-invalid={Boolean(errors.lowStockThreshold)} />
                {errors.lowStockThreshold && <p className="field-error">{te(errors.lowStockThreshold)}</p>}
              </div>
            </div>

            <p className="mt-4 flex items-start gap-1.5 text-[10.5px] leading-relaxed text-muted/80">
              <ClipboardList size={12} className="mt-0.5 shrink-0 text-camel" aria-hidden />
              {t("admin.paymentDetailsNote")} · {t("admin.docsHint")}
            </p>
          </section>

          {/* Announcement Bar Section */}
          <section className="card p-4 sm:p-5">
            <div className="flex items-start gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
                <Megaphone size={17} aria-hidden />
              </span>
              <div>
                <h2 className="font-display text-[15px] font-semibold text-ink">{t("admin.announcementTitle")}</h2>
                <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{t("admin.announcementDesc")}</p>
              </div>
            </div>

            <label className="mt-4 flex cursor-pointer items-center gap-2.5 rounded-xl border border-olive/12 bg-white/60 px-3 py-2.5">
              <input type="checkbox" checked={form.announcementEnabled} onChange={(e) => setForm((c) => ({ ...c, announcementEnabled: e.target.checked }))} className="h-4 w-4 rounded border-olive/30 accent-olive" />
              <span className="text-[12.5px] font-semibold text-ink">{t("admin.announcementEnabled")}</span>
            </label>

            <div className="mt-3.5 grid gap-3.5 sm:grid-cols-2">
              <div><label htmlFor="announcementTextEn" className="field-label">{t("admin.announcementTextEn")}</label><textarea id="announcementTextEn" value={form.announcementTextEn} onChange={setField("announcementTextEn")} maxLength={300} rows={2} className="field-input" aria-invalid={Boolean(errors.announcementTextEn)} />{errors.announcementTextEn && <p className="field-error">{te(errors.announcementTextEn)}</p>}</div>
              <div><label htmlFor="announcementTextAr" className="field-label">{t("admin.announcementTextAr")}</label><textarea id="announcementTextAr" value={form.announcementTextAr} onChange={setField("announcementTextAr")} maxLength={300} rows={2} className="field-input" dir="rtl" aria-invalid={Boolean(errors.announcementTextAr)} />{errors.announcementTextAr && <p className="field-error">{te(errors.announcementTextAr)}</p>}</div>
              <div><label htmlFor="announcementLink" className="field-label">{t("admin.announcementLink")}</label><input id="announcementLink" type="url" value={form.announcementLink} onChange={setField("announcementLink")} maxLength={300} className="field-input" aria-invalid={Boolean(errors.announcementLink)} />{errors.announcementLink && <p className="field-error">{te(errors.announcementLink)}</p>}</div>
              <div>
                <label htmlFor="announcementStyle" className="field-label">{t("admin.announcementStyle")}</label>
                <select id="announcementStyle" value={form.announcementStyle} onChange={setField("announcementStyle")} className="field-input">
                  <option value="bar">{t("admin.announcementStyleBar")}</option>
                  <option value="banner">{t("admin.announcementStyleBanner")}</option>
                  <option value="minimal">{t("admin.announcementStyleMinimal")}</option>
                </select>
              </div>
              <div>
                <label htmlFor="announcementBgColor" className="field-label">{t("admin.announcementBgColor")}</label>
                <div className="flex items-center gap-2">
                  <input id="announcementBgColor" type="color" value={form.announcementBgColor} onChange={setField("announcementBgColor")} className="h-10 w-12 rounded border border-olive/20 bg-white cursor-pointer" aria-label={t("admin.announcementBgColor")} />
                  <input type="text" value={form.announcementBgColor} onChange={setField("announcementBgColor")} className="field-input flex-1 font-mono text-[11px]" placeholder="#4A6B3A" />
                </div>
              </div>
              <div>
                <label htmlFor="announcementTextColor" className="field-label">{t("admin.announcementTextColor")}</label>
                <div className="flex items-center gap-2">
                  <input id="announcementTextColor" type="color" value={form.announcementTextColor} onChange={setField("announcementTextColor")} className="h-10 w-12 rounded border border-olive/20 bg-white cursor-pointer" aria-label={t("admin.announcementTextColor")} />
                  <input type="text" value={form.announcementTextColor} onChange={setField("announcementTextColor")} className="field-input flex-1 font-mono text-[11px]" placeholder="#F5F0E1" />
                </div>
              </div>
            </div>
          </section>

          {/* Promo Codes Section */}
          <section className="card p-4 sm:p-5">
            <div className="flex items-start gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <Tag size={17} aria-hidden />
              </span>
              <div>
                <h2 className="font-display text-[15px] font-semibold text-ink">{t("admin.promoTitle")}</h2>
                <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{t("admin.promoDesc")}</p>
              </div>
            </div>

            <label className="mt-4 flex cursor-pointer items-center gap-2.5 rounded-xl border border-olive/12 bg-white/60 px-3 py-2.5">
              <input type="checkbox" checked={form.promoCodeEnabled} onChange={(e) => setForm((c) => ({ ...c, promoCodeEnabled: e.target.checked }))} className="h-4 w-4 rounded border-olive/30 accent-olive" />
              <span className="text-[12.5px] font-semibold text-ink">{t("admin.promoCodeEnabled")}</span>
            </label>

            <p className="mt-2 text-[11px] text-muted">{t("admin.promoCodeHint")}</p>
          </section>

          {/* Pickup Section */}
          <section className="card p-4 sm:p-5">

            <label className="mt-4 flex cursor-pointer items-center gap-2.5 rounded-xl border border-olive/12 bg-white/60 px-3 py-2.5">
              <input type="checkbox" checked={form.pickupEnabled} onChange={(e) => setForm((c) => ({ ...c, pickupEnabled: e.target.checked }))} className="h-4 w-4 rounded border-olive/30 accent-olive" />
              <span className="text-[12.5px] font-semibold text-ink">{t("admin.pickupEnabled")}</span>
            </label>

            <div className="mt-3.5 grid gap-3.5 sm:grid-cols-2">
              <div><label htmlFor="pickupLocationEn" className="field-label">{t("admin.pickupLocationEn")}</label><input id="pickupLocationEn" value={form.pickupLocationEn} onChange={setField("pickupLocationEn")} maxLength={300} className="field-input" aria-invalid={Boolean(errors.pickupLocationEn)} />{errors.pickupLocationEn && <p className="field-error">{te(errors.pickupLocationEn)}</p>}</div>
              <div><label htmlFor="pickupLocationAr" className="field-label">{t("admin.pickupLocationAr")}</label><input id="pickupLocationAr" value={form.pickupLocationAr} onChange={setField("pickupLocationAr")} maxLength={300} className="field-input" dir="rtl" aria-invalid={Boolean(errors.pickupLocationAr)} />{errors.pickupLocationAr && <p className="field-error">{te(errors.pickupLocationAr)}</p>}</div>
              <div><label htmlFor="pickupHoursEn" className="field-label">{t("admin.pickupHoursEn")}</label><input id="pickupHoursEn" value={form.pickupHoursEn} onChange={setField("pickupHoursEn")} maxLength={200} className="field-input" aria-invalid={Boolean(errors.pickupHoursEn)} />{errors.pickupHoursEn && <p className="field-error">{te(errors.pickupHoursEn)}</p>}</div>
              <div><label htmlFor="pickupHoursAr" className="field-label">{t("admin.pickupHoursAr")}</label><input id="pickupHoursAr" value={form.pickupHoursAr} onChange={setField("pickupHoursAr")} maxLength={200} className="field-input" dir="rtl" aria-invalid={Boolean(errors.pickupHoursAr)} />{errors.pickupHoursAr && <p className="field-error">{te(errors.pickupHoursAr)}</p>}</div>
            </div>
          </section>

          <div className="sticky bottom-3 z-20">
            <div className="card flex flex-wrap items-center justify-between gap-2 p-3">
              <p className="text-[10.5px] text-muted">{t("admin.settingsSub")}</p>
              <button type="submit" disabled={saving} className="btn-primary min-h-10 px-4 text-[12px]">
                {saving ? (<><Loader2 size={15} className="animate-spin" aria-hidden />{t("common.saving")}</>) : (<><Save size={15} aria-hidden />{t("admin.saveSettings")}</>)}
              </button>
            </div>
          </div>
        </form>

        <div className="space-y-4">
          {/* Store Controls Section */}
          <section className="card p-4 sm:p-5">
            <div className="flex items-start gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <Wrench size={17} aria-hidden />
              </span>
              <div>
                <h2 className="font-display text-[15px] font-semibold text-ink">{t("admin.storeControls")}</h2>
                <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{t("admin.storeControlsDesc")}</p>
              </div>
            </div>

            {controlBanner && (
              <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12px] font-medium text-red-800">
                {te(controlBanner)}
              </div>
            )}

            <form onSubmit={submitControls} noValidate className="space-y-4">
              {/* Maintenance Mode */}
              <div className="rounded-xl border border-olive/12 bg-white/60 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                      <Landmark size={18} aria-hidden />
                    </span>
                    <div>
                      <h3 className="font-semibold text-ink">{t("admin.maintenanceMode")}</h3>
                      <p className="text-[11px] text-muted">{t("admin.maintenanceModeDesc")}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={controlForm.maintenance_mode}
                    onClick={() => setControlForm((c) => ({ ...c, maintenance_mode: !c.maintenance_mode }))}
                    className={`flex min-h-11 items-center gap-2 rounded-xl border px-3 text-[11.5px] font-semibold transition ${
                      controlForm.maintenance_mode
                        ? "border-amber-300 bg-amber-50 text-amber-800"
                        : "border-olive/15 bg-white/60 text-muted"
                    }`}
                  >
                    <span className={`relative h-5 w-9 shrink-0 rounded-full transition ${controlForm.maintenance_mode ? "bg-amber-500" : "bg-stone-300"}`} aria-hidden>
                      <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${controlForm.maintenance_mode ? "start-[1.125rem]" : "start-0.5"}`} />
                    </span>
                    {controlForm.maintenance_mode ? t("common.on") : t("common.off")}
                  </button>
                </div>

                {controlForm.maintenance_mode && (
                  <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="maintenance_message_en" className="field-label">{t("admin.maintenanceMessageEn")}</label>
                      <textarea id="maintenance_message_en" value={controlForm.maintenance_message_en} onChange={setControlField("maintenance_message_en")} maxLength={500} rows={3} className="field-textarea" aria-invalid={Boolean(controlErrors.maintenance_message_en)} />
                      {controlErrors.maintenance_message_en && <p className="field-error">{te(controlErrors.maintenance_message_en)}</p>}
                    </div>
                    <div>
                      <label htmlFor="maintenance_message_ar" className="field-label">{t("admin.maintenanceMessageAr")}</label>
                      <textarea id="maintenance_message_ar" value={controlForm.maintenance_message_ar} onChange={setControlField("maintenance_message_ar")} maxLength={500} rows={3} className="field-textarea" dir="rtl" aria-invalid={Boolean(controlErrors.maintenance_message_ar)} />
                      {controlErrors.maintenance_message_ar && <p className="field-error">{te(controlErrors.maintenance_message_ar)}</p>}
                    </div>
                  </div>
                )}
              </div>

              {/* Payment Method Toggles */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-olive/12 bg-white/60 p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
                        <CreditCard size={18} aria-hidden />
                      </span>
                      <div className="min-w-0">
                        <h3 className="font-semibold text-ink truncate">{t("admin.instapayEnabled")}</h3>
                        <p className="text-[11px] text-muted truncate">{t("admin.instapayEnabledDesc")}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={controlForm.instapay_enabled}
                      onClick={() => setControlForm((c) => ({ ...c, instapay_enabled: !c.instapay_enabled }))}
                      className={`flex min-h-11 shrink-0 items-center gap-2 rounded-xl border px-3 text-[11.5px] font-semibold transition ${
                        controlForm.instapay_enabled
                          ? "border-sky-300 bg-sky-50 text-sky-800"
                          : "border-olive/15 bg-white/60 text-muted"
                      }`}
                    >
                      <span className={`relative h-5 w-9 shrink-0 rounded-full transition ${controlForm.instapay_enabled ? "bg-sky-500" : "bg-stone-300"}`} aria-hidden>
                        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${controlForm.instapay_enabled ? "start-[1.125rem]" : "start-0.5"}`} />
                      </span>
                      <span className="hidden sm:inline">{controlForm.instapay_enabled ? t("common.on") : t("common.off")}</span>
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-olive/12 bg-white/60 p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                        <Landmark size={18} aria-hidden />
                      </span>
                      <div className="min-w-0">
                        <h3 className="font-semibold text-ink truncate">{t("admin.codEnabled")}</h3>
                        <p className="text-[11px] text-muted truncate">{t("admin.codEnabledDesc")}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={controlForm.cod_enabled}
                      onClick={() => setControlForm((c) => ({ ...c, cod_enabled: !c.cod_enabled }))}
                      className={`flex min-h-11 shrink-0 items-center gap-2 rounded-xl border px-3 text-[11.5px] font-semibold transition ${
                        controlForm.cod_enabled
                          ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                          : "border-olive/15 bg-white/60 text-muted"
                      }`}
                    >
                      <span className={`relative h-5 w-9 shrink-0 rounded-full transition ${controlForm.cod_enabled ? "bg-emerald-500" : "bg-stone-300"}`} aria-hidden>
                        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${controlForm.cod_enabled ? "start-[1.125rem]" : "start-0.5"}`} />
                      </span>
                      <span className="hidden sm:inline">{controlForm.cod_enabled ? t("common.on") : t("common.off")}</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="sticky bottom-3 z-20">
                <div className="card flex flex-wrap items-center justify-between gap-2 p-3">
                  <p className="text-[10.5px] text-muted">{t("admin.controlsSub")}</p>
                  <button type="submit" disabled={controlSaving || controlsLoading} className="btn-primary min-h-10 px-4 text-[12px]">
                    {controlSaving ? (<><Loader2 size={15} className="animate-spin" aria-hidden />{t("common.saving")}</>) : (controlsLoading ? t("common.loading") : (<><Save size={15} aria-hidden />{t("admin.saveControls")}</>))}
                  </button>
                </div>
              </div>
            </form>
          </section>

          {/* Backups Section */}
          <section className="card p-4 sm:p-5">
            <div className="flex items-start gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                <FileSpreadsheet size={17} aria-hidden />
              </span>
              <div>
                <h2 className="font-display text-[15px] font-semibold text-ink">{t("admin.backupTitle")}</h2>
                <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{t("admin.backupDesc")}</p>
              </div>
            </div>

            <button type="button" onClick={() => void exportWorkbook()} disabled={exporting} className="btn-secondary mt-4 w-full min-h-11 justify-center text-[12px]">
              {exporting ? (<><Loader2 size={15} className="animate-spin" aria-hidden />{t("admin.exporting")}</>) : (<><Download size={15} className="text-camel" aria-hidden />{t("admin.exportExcel")}</>)}
            </button>
            <p className="mt-2 text-[9.5px] leading-relaxed text-muted/70">{t("admin.exportNote")}</p>

            {integrations.sheetUrl && (
              <a href={integrations.sheetUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-camel transition hover:text-olive">
                <ExternalLink size={12} aria-hidden />{t("admin.sheetLink")}
              </a>
            )}

            <div className="mt-4 rounded-xl bg-sand/50 px-3 py-2.5">
              <p className="flex items-center gap-1.5 text-[10.5px] font-semibold text-ink/80">
                <CalendarClock size={12} className="text-camel" aria-hidden />{t("admin.scheduledBackup")}
              </p>
              <p className="mt-1 text-[9.5px] leading-relaxed text-muted">{t("admin.scheduledHint")}</p>
            </div>
          </section>

          {/* Integration Status */}
          <section className="card p-4 sm:p-5">
            <h2 className="flex items-center gap-2 font-display text-[15px] font-semibold text-ink">
              <RefreshCw size={14} className="text-camel" aria-hidden />{t("admin.integrationStatus")}
            </h2>
            <div className="mt-3 space-y-2">
              {integrationRows.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.label} className="rounded-xl bg-sand/40 px-2.5 py-2">
                    <div className="flex items-center gap-2">
                      <Icon size={13} className={item.on ? "text-camel" : "text-muted/50"} aria-hidden />
                      <span className="flex-1 text-[11px] font-semibold text-ink/75">{item.label}</span>
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold ${item.on ? "bg-emerald-100 text-emerald-800" : "bg-stone-200/70 text-stone-600"}`}>
                        {item.on ? <Check size={9} aria-hidden /> : null}
                        {item.on ? t("admin.configured") : t("admin.notConfigured")}
                      </span>
                    </div>
                    <code className="mt-1 block truncate text-[8.5px] text-muted/60" dir="ltr">{item.env}</code>
                  </div>
                );
              })}
            </div>
            <p className="mt-3 text-[9.5px] leading-relaxed text-muted/70">{t("admin.integrationHint")} {t("admin.docsHint")}</p>
          </section>
        </div>
      </div>
    </div>
  );
}