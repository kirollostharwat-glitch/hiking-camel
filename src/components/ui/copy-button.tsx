"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { useI18n } from "@/components/providers/language-provider";
import { useToast } from "@/components/providers/toast-provider";

async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    try {
      const textarea = document.createElement("textarea");
      textarea.value = value;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  }
}

export function CopyButton({
  value,
  label,
  compact = false,
  className = "",
}: {
  value: string;
  label?: string;
  compact?: boolean;
  className?: string;
}) {
  const { t } = useI18n();
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyText(value);
    if (ok) {
      setCopied(true);
      toast(t("toast.copied"), "success");
      window.setTimeout(() => setCopied(false), 2000);
    } else {
      toast(t("common.copyFailed"), "error");
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={
        compact
          ? `btn-icon h-8 w-8 ${className}`
          : `btn-secondary min-h-9 px-3 py-1.5 text-[12px] ${className}`
      }
      aria-label={label ?? t("common.copy")}
    >
      {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
      {compact ? null : <span>{copied ? t("common.copied") : t("common.copy")}</span>}
    </button>
  );
}
