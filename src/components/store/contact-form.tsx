"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Instagram, Mail, MessageCircle, Send, Clock } from "lucide-react";
import { useI18n } from "@/components/providers/language-provider";
import { useToast } from "@/components/providers/toast-provider";
import {
  ApiClientError,
  apiFetch,
  errorFields,
} from "@/lib/client-api";
import type { StoreSettings } from "@/lib/types";

export function ContactForm({
  settings,
  defaults,
}: {
  settings: StoreSettings;
  defaults: { name: string; email: string };
}) {
  const { t, te, language } = useI18n();
  const { toast } = useToast();
  const [form, setForm] = useState({
    name: defaults.name,
    email: defaults.email,
    message: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const update = (key: keyof typeof form) => (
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

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const next: Record<string, string> = {};
    if (form.name.trim().length < 2) next.name = "validation.required";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = "validation.email";
    if (form.message.trim().length < 10) next.message = "validation.message";
    setErrors(next);
    setBanner(null);
    if (Object.keys(next).length) return;

    setBusy(true);
    try {
      await apiFetch<{ ok: true }>("/api/contact", {
        method: "POST",
        body: JSON.stringify({ ...form, language }),
      });
      toast(t("toast.contactSent"), "success");
      setSent(true);
      setForm((current) => ({ ...current, message: "" }));
    } catch (caught) {
      if (caught instanceof ApiClientError) {
        setErrors(errorFields(caught));
        setBanner(caught.code);
      } else {
        setBanner("errors.generic");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container-page py-8 sm:py-10">
      <div className="max-w-2xl">
        <p className="eyebrow">Hiking Camel</p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          {t("contact.title")}
        </h1>
        <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{t("contact.subtitle")}</p>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.4fr_1fr] lg:items-start">
        <section className="card p-5 sm:p-6">
          {sent ? (
            <div className="flex flex-col items-center py-8 text-center animate-rise">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <CheckCircle2 size={26} aria-hidden />
              </span>
              <h2 className="mt-4 font-display text-xl font-semibold text-ink">{t("contact.sentTitle")}</h2>
              <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-muted">{t("contact.sentBody")}</p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <button type="button" onClick={() => setSent(false)} className="btn-secondary">
                  {t("contact.send")}
                </button>
                <Link href="/shop" className="btn-primary">
                  {t("contact.back")}
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="space-y-4">
              {banner ? (
                <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-3.5 py-3 text-[12.5px] font-medium leading-relaxed text-red-800">
                  {te(banner)}
                </div>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="name" className="field-label">{t("contact.name")}</label>
                  <input
                    id="name"
                    autoComplete="name"
                    required
                    maxLength={80}
                    value={form.name}
                    onChange={update("name")}
                    className="field-input"
                    aria-invalid={Boolean(errors.name)}
                  />
                  {errors.name ? <p className="field-error">{te(errors.name)}</p> : null}
                </div>
                <div>
                  <label htmlFor="email" className="field-label">{t("contact.email")}</label>
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    required
                    maxLength={254}
                    value={form.email}
                    onChange={update("email")}
                    className="field-input"
                    dir="ltr"
                    aria-invalid={Boolean(errors.email)}
                  />
                  {errors.email ? <p className="field-error">{te(errors.email)}</p> : null}
                </div>
              </div>

              <div>
                <label htmlFor="message" className="field-label">{t("contact.message")}</label>
                <textarea
                  id="message"
                  required
                  rows={7}
                  maxLength={2000}
                  value={form.message}
                  onChange={update("message")}
                  placeholder={t("contact.messagePlaceholder")}
                  className="field-textarea"
                  aria-invalid={Boolean(errors.message)}
                />
                <div className="flex items-center justify-between gap-2">
                  {errors.message ? <p className="field-error">{te(errors.message)}</p> : <span />}
                  <span className="mt-1.5 text-[10.5px] text-muted/70">{form.message.length}/2000</span>
                </div>
              </div>

              <button type="submit" disabled={busy} className="btn-primary min-h-12 w-full sm:w-auto">
                {busy ? t("contact.sending") : t("contact.send")}
                <Send size={16} className="rtl:-scale-x-100" aria-hidden />
              </button>
              <p className="text-[11px] text-muted">{t("contact.responseTime")}</p>
            </form>
          )}
        </section>

        <aside className="space-y-4">
          <section className="rounded-2xl border border-olive/10 bg-olive p-5 text-cream">
            <h2 className="font-display text-lg font-semibold">{t("contact.sideTitle")}</h2>
            <p className="mt-2 text-[12.5px] leading-relaxed text-cream/65">{t("contact.sideBody")}</p>
            <div className="mt-4 space-y-2.5 text-[12px]">
              <a href={`mailto:${settings.supportEmail}`} className="flex items-center gap-2.5 text-cream/85 transition hover:text-cream">
                <Mail size={15} className="text-camel-light" aria-hidden />
                {settings.supportEmail}
              </a>
              <a
                href={settings.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2.5 text-cream/85 transition hover:text-cream"
              >
                <Instagram size={15} className="text-camel-light" aria-hidden />
                @hikingcameleg
              </a>
              <a
                href={`https://wa.me/${settings.whatsappNumber || "201273648772"}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2.5 text-cream/85 transition hover:text-cream"
              >
                <MessageCircle size={15} className="text-camel-light" aria-hidden />
                {t("contact.whatsapp")}
              </a>
              <p className="flex items-center gap-2.5 text-cream/65">
                <Clock size={15} className="text-camel-light" aria-hidden />
                {t("contact.hours")}
              </p>
            </div>
          </section>

          <div className="card p-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-camel">{t("shop.promoCta")}</p>
            <p className="mt-2 text-[12px] leading-relaxed text-muted">{t("shop.promoBody")}</p>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("hc:open-chat"))}
              className="btn-secondary mt-3 w-full min-h-10 text-[12px]"
            >
              <MessageCircle size={15} aria-hidden />
              {t("nav.assistant")}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
