"use client";

import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import { useI18n } from "@/components/providers/language-provider";

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
  tone = "default",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg";
  tone?: "default" | "danger";
}) {
  const { t } = useI18n();
  const titleId = useId();
  const describedBy = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    const timer = window.setTimeout(() => {
      const focusable = panelRef.current?.querySelector<HTMLElement>(
        "input, textarea, select, button:not([data-close])",
      );
      focusable?.focus();
    }, 30);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      window.clearTimeout(timer);
    };
  }, [open, onClose]);

  if (!open) return null;

  const maxWidth =
    size === "sm" ? "max-w-md" : size === "lg" ? "max-w-3xl" : "max-w-xl";

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center">
      <button
        type="button"
        aria-label={t("common.close")}
        onClick={onClose}
        className="absolute inset-0 bg-ink/45 backdrop-blur-[2px]"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? describedBy : undefined}
        className={`relative z-10 max-h-[92dvh] w-full overflow-y-auto rounded-t-[2rem] border border-olive/10 bg-cream shadow-soft animate-rise sm:rounded-[2rem] ${maxWidth}`}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-olive/10 bg-cream/95 px-5 py-4 backdrop-blur sm:px-6">
          <div className="min-w-0">
            <h2
              id={titleId}
              className={`font-display text-xl font-semibold ${
                tone === "danger" ? "text-red-800" : "text-ink"
              }`}
            >
              {title}
            </h2>
            {description ? (
              <p id={describedBy} className="mt-1 text-sm leading-relaxed text-muted">
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            data-close
            onClick={onClose}
            className="btn-icon -me-1 -mt-1"
            aria-label={t("common.close")}
          >
            <X size={18} aria-hidden />
          </button>
        </div>
        {children ? <div className="px-5 py-5 sm:px-6">{children}</div> : null}
        {footer ? (
          <div className="sticky bottom-0 flex flex-col-reverse gap-2 border-t border-olive/10 bg-cream/95 px-5 py-4 backdrop-blur sm:flex-row sm:justify-end sm:px-6">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  cancelLabel,
  busy = false,
  tone = "default",
  children,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description?: string;
  confirmLabel: string;
  cancelLabel: string;
  busy?: boolean;
  tone?: "default" | "danger";
  children?: React.ReactNode;
}) {
  return (
    <Modal
      open={open}
      onClose={busy ? () => undefined : onClose}
      title={title}
      description={description}
      size="sm"
      tone={tone}
      footer={
        <>
          <button
            type="button"
            className="btn-secondary"
            onClick={onClose}
            disabled={busy}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={tone === "danger" ? "btn-danger" : "btn-primary"}
            onClick={onConfirm}
            disabled={busy}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      {children}
    </Modal>
  );
}
