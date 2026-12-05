"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Instagram,
  Loader2,
  ShieldCheck,
  Sparkles,
  Truck,
} from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { LanguageToggle } from "@/components/ui/language-toggle";
import { useI18n } from "@/components/providers/language-provider";
import { useToast } from "@/components/providers/toast-provider";
import {
  ApiClientError,
  apiFetch,
  errorFields,
} from "@/lib/client-api";

type Mode = "signin" | "signup";

const GOOGLE_ERROR_KEYS: Record<string, string> = {
  google_disabled: "errors.googleDisabled",
  google_cancelled: "errors.googleCancelled",
  google_failed: "errors.googleFailed",
};

type AuthResponse = {
  ok: true;
  user: { id: string; name: string; email: string; role: "client" | "admin" };
  redirect: string;
};

export function LoginView({
  nextPath,
  initialError,
  googleEnabled,
}: {
  nextPath: string;
  initialError: string;
  googleEnabled: boolean;
}) {
  const { t, te } = useI18n();
  const router = useRouter();
  const { toast } = useToast();
  const [mode, setMode] = useState<Mode>("signin");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [banner, setBanner] = useState<string | null>(
    initialError ? GOOGLE_ERROR_KEYS[initialError] ?? "errors.googleFailed" : null,
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
  });

  const update = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) => {
    setForm((current) => ({ ...current, [key]: event.target.value }));
    setFieldErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const switchMode = (next: Mode) => {
    if (busy || next === mode) return;
    setMode(next);
    setBanner(null);
    setFieldErrors({});
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setBanner(null);
    setFieldErrors({});

    try {
      const endpoint = mode === "signin" ? "/api/auth/login" : "/api/auth/signup";
      const payload =
        mode === "signin"
          ? { email: form.email, password: form.password, next: nextPath || undefined }
          : {
              name: form.name,
              email: form.email,
              password: form.password,
              phone: form.phone || undefined,
            };

      const data = await apiFetch<AuthResponse>(endpoint, {
        method: "POST",
        body: JSON.stringify(payload),
      });

      const destination =
        data.user.role === "admin" ? "/admin" : nextPath || data.redirect || "/shop";
      toast(mode === "signin" ? t("auth.signingIn") : t("auth.creating"), "success");
      router.push(destination);
      router.refresh();
    } catch (caught) {
      const fields = errorFields(caught);
      setFieldErrors(fields);
      if (caught instanceof ApiClientError) {
        const fieldKeys = Object.values(fields).filter((value) => value !== "errors.invalidRequest");
        if (!fieldKeys.length || caught.code === "errors.invalidCredentials" || caught.code === "errors.rateLimited" || caught.code === "errors.generic" || caught.code === "errors.network") {
          setBanner(te(caught.code));
        }
      } else {
        setBanner(t("errors.generic"));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <main id="main-content" className="min-h-dvh bg-cream lg:grid lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <section className="relative isolate overflow-hidden bg-olive px-6 pb-14 pt-7 text-cream sm:px-10 lg:flex lg:min-h-dvh lg:flex-col lg:justify-between lg:px-14 lg:py-12">
        <div className="absolute inset-0 -z-10 grain opacity-30" aria-hidden />
        <div
          className="absolute -end-32 -top-32 -z-10 h-[28rem] w-[28rem] rounded-full bg-camel/30 blur-3xl"
          aria-hidden
        />
        <div
          className="absolute -bottom-40 -start-24 -z-10 h-[30rem] w-[30rem] rounded-full bg-camel-light/10 blur-3xl"
          aria-hidden
        />

        <div className="flex items-center justify-between gap-4">
          <Logo size="md" light href="/" withTagline={false} />
          <div className="rounded-full bg-cream/10 px-3 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-cream/70 ring-1 ring-cream/10">
            @hikingcameleg
          </div>
        </div>

        <div className="mt-12 max-w-xl lg:my-10">
          <p className="eyebrow text-camel-light">{t("auth.welcomeBack")}</p>
          <h1 className="mt-4 max-w-lg font-display text-[2.35rem] font-semibold leading-[1.08] tracking-tight text-balance sm:text-5xl lg:text-[3.4rem]">
            {t("auth.heroHeadline")}
          </h1>
          <p className="mt-5 max-w-md text-[14.5px] leading-relaxed text-cream/70">
            {t("auth.heroSub")}
          </p>

          <div className="mt-8 hidden overflow-hidden rounded-[1.75rem] border border-cream/10 bg-cream/[0.06] backdrop-blur-sm sm:block">
            <div className="relative flex h-28 items-center justify-center overflow-hidden">
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(194,155,107,0.25),transparent_70%)]" aria-hidden />
              <div className="relative h-24 w-24 opacity-90">
                {/* Decorative brand mark */}
                <Logo size="xl" light withWordmark={false} />
              </div>
              <div className="absolute inset-x-8 bottom-3 h-px bg-gradient-to-r from-transparent via-camel-light/35 to-transparent" aria-hidden />
            </div>
            <blockquote className="border-t border-cream/10 px-6 py-5">
              <p className="font-display text-lg leading-snug text-cream/90">{t("auth.quote")}</p>
              <footer className="mt-2.5 text-[11px] uppercase tracking-[0.16em] text-camel-light/80">
                {t("auth.quoteAttribution")}
              </footer>
            </blockquote>
          </div>

          <div className="mt-8 grid gap-2.5 text-[12.5px] sm:grid-cols-3">
            {[
              { icon: ShieldCheck, label: t("auth.trust1") },
              { icon: Truck, label: t("auth.trust2") },
              { icon: Sparkles, label: t("auth.trust3") },
            ].map(({ icon: Icon, label }) => (
              <div
                key={label}
                className="flex items-center gap-2 rounded-xl border border-cream/10 bg-cream/[0.04] px-3 py-2.5"
              >
                <Icon size={15} className="shrink-0 text-camel-light" aria-hidden />
                <span className="leading-tight text-cream/75">{label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-10 flex items-center justify-between gap-4 border-t border-cream/10 pt-5 text-[11.5px] text-cream/45">
          <a
            href="https://instagram.com/hikingcameleg"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 transition hover:text-cream/75"
          >
            <Instagram size={14} aria-hidden />
            {t("auth.instagramCta")}
          </a>
          <span className="hidden items-center gap-1 sm:inline-flex">
            <Check size={13} className="text-camel-light" aria-hidden />
            {t("auth.trust1")}
          </span>
        </div>
      </section>

      {/* Form panel */}
      <section className="relative flex flex-col px-4 py-8 sm:px-8 lg:justify-center lg:px-14 lg:py-12">
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col lg:flex-none">
          <div className="mb-6 flex items-center justify-between">
            <Link href="/" className="lg:hidden">
              <Logo size="sm" withTagline={false} />
            </Link>
            <div className="ms-auto">
              <LanguageToggle />
            </div>
          </div>

          <div className="auth-card">
            <div className="flex rounded-full bg-sand/80 p-1" role="tablist" aria-label={t("nav.signIn")}>
              {(["signin", "signup"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={mode === value}
                  onClick={() => switchMode(value)}
                  className={`flex-1 rounded-full px-4 py-2.5 text-[13px] font-semibold transition ${
                    mode === value
                      ? "bg-white text-olive shadow-sm"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  {value === "signin" ? t("auth.signIn") : t("auth.signUp")}
                </button>
              ))}
            </div>

            <div className="mt-6">
              <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">
                {mode === "signin" ? t("auth.welcomeBack") : t("auth.createTitle")}
              </h2>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">
                {mode === "signin" ? t("auth.welcomeBackSub") : t("auth.createSub")}
              </p>
            </div>

            {banner ? (
              <div
                role="alert"
                className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-3.5 py-3 text-[12.5px] font-medium leading-relaxed text-red-800"
              >
                {te(banner)}
              </div>
            ) : null}

            <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
              {mode === "signup" ? (
                <div>
                  <label htmlFor="name" className="field-label">
                    {t("auth.name")}
                  </label>
                  <input
                    id="name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    required
                    maxLength={80}
                    value={form.name}
                    onChange={update("name")}
                    placeholder={t("auth.namePlaceholder")}
                    className="field-input"
                    aria-invalid={Boolean(fieldErrors.name)}
                  />
                  {fieldErrors.name ? <p className="field-error">{te(fieldErrors.name)}</p> : null}
                </div>
              ) : null}

              <div>
                <label htmlFor="email" className="field-label">
                  {t("auth.email")}
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                  value={form.email}
                  onChange={update("email")}
                  placeholder={t("auth.emailPlaceholder")}
                  className="field-input"
                  aria-invalid={Boolean(fieldErrors.email)}
                  dir="ltr"
                />
                {fieldErrors.email ? <p className="field-error">{te(fieldErrors.email)}</p> : null}
              </div>

              {mode === "signup" ? (
                <div>
                  <label htmlFor="phone" className="field-label">
                    {t("auth.phoneOptional")}{" "}
                    <span className="font-normal text-muted">({t("common.optional")})</span>
                  </label>
                  <input
                    id="phone"
                    name="phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    maxLength={30}
                    value={form.phone}
                    onChange={update("phone")}
                    placeholder={t("auth.phonePlaceholder")}
                    className="field-input"
                    aria-invalid={Boolean(fieldErrors.phone)}
                    dir="ltr"
                  />
                  {fieldErrors.phone ? (
                    <p className="field-error">{te(fieldErrors.phone)}</p>
                  ) : (
                    <p className="field-hint">{t("auth.phoneHint")}</p>
                  )}
                </div>
              ) : null}

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="password" className="field-label">
                    {t("auth.password")}
                  </label>
                  <span className="mb-1.5 text-[11px] text-muted/80">
                    {mode === "signup" ? "8+" : ""}
                  </span>
                </div>
                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={mode === "signin" ? "current-password" : "new-password"}
                    required
                    minLength={mode === "signup" ? 8 : 1}
                    maxLength={72}
                    value={form.password}
                    onChange={update("password")}
                    placeholder={t("auth.passwordPlaceholder")}
                    className="field-input pe-12"
                    aria-invalid={Boolean(fieldErrors.password)}
                    dir="ltr"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute end-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-muted transition hover:bg-sand hover:text-ink"
                    aria-label={showPassword ? t("auth.passwordHide") : t("auth.passwordShow")}
                  >
                    {showPassword ? <EyeOff size={17} aria-hidden /> : <Eye size={17} aria-hidden />}
                  </button>
                </div>
                {fieldErrors.password ? (
                  <p className="field-error">{te(fieldErrors.password)}</p>
                ) : null}
              </div>

              <button type="submit" disabled={busy} className="btn-primary w-full min-h-12">
                {busy ? (
                  <>
                    <Loader2 size={18} className="animate-spin" aria-hidden />
                    {mode === "signin" ? t("auth.signingIn") : t("auth.creating")}
                  </>
                ) : (
                  <>
                    {mode === "signin" ? t("auth.signIn") : t("auth.signUp")}
                    <ArrowRight size={17} className="rtl:-scale-x-100" aria-hidden />
                  </>
                )}
              </button>
            </form>

            {googleEnabled ? (
              <>
                <div className="my-5 flex items-center gap-3">
                  <span className="h-px flex-1 bg-olive/10" />
                  <span className="text-[11px] font-medium uppercase tracking-wider text-muted">{t("auth.or")}</span>
                  <span className="h-px flex-1 bg-olive/10" />
                </div>
                <a
                  href={`/api/auth/google${nextPath ? `?next=${encodeURIComponent(nextPath)}` : ""}`}
                  className="btn-secondary w-full min-h-11"
                >
                  <GoogleMark />
                  {t("auth.google")}
                </a>
              </>
            ) : null}

            <p className="mt-5 text-center text-[11.5px] leading-relaxed text-muted">
              {t("auth.secureNote")}
            </p>
            <p className="mt-3 text-center text-[10.5px] leading-relaxed text-muted/70">
              {t("auth.terms")}
            </p>
          </div>

          <div className="mt-6 flex items-center justify-between gap-3 text-[11px] text-muted/70">
            <span>{t("auth.quoteAttribution")}</span>
            <Link href="/" className="font-semibold text-camel transition hover:text-olive">
              {t("brand.name")} · {t("footer.english")}
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}

function GoogleMark() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden>
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82Z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09A11.99 11.99 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.27 14.29A7.2 7.2 0 0 1 4.89 12c0-.8.14-1.57.38-2.29V6.62H1.29A11.99 11.99 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.98-3.09Z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0A11.99 11.99 0 0 0 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75Z" />
    </svg>
  );
}
