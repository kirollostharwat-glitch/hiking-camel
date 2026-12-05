"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ArrowUp, RotateCcw, X } from "lucide-react";
import { useI18n } from "@/components/providers/language-provider";
import {
  ApiClientError,
  apiFetch,
  errorCode,
} from "@/lib/client-api";
import type { Language } from "@/lib/types";

type ChatRole = "user" | "assistant";
type Message = { id: string; role: ChatRole; content: string; source?: "ai" | "fallback" };

type ChatResponse = { reply: string; source: "ai" | "fallback" };

function makeId() {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

export function ChatWidget() {
  const { t, language, isArabic } = useI18n();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 180);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener("hc:open-chat", onOpen);
    return () => window.removeEventListener("hc:open-chat", onOpen);
  }, []);

  useEffect(() => {
    if (!open) return;
    const node = bodyRef.current;
    if (node) node.scrollTo({ top: node.scrollHeight, behavior: "smooth" });
  }, [messages, busy, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    setError(null);
  }, [language]);

  const send = async (raw: string) => {
    const text = raw.trim().slice(0, 1000);
    if (!text || busy) return;
    setError(null);
    const userMessage: Message = { id: makeId(), role: "user", content: text };
    const next = [...messages, userMessage];
    setMessages(next);
    setInput("");
    setBusy(true);

    try {
      const data = await apiFetch<ChatResponse>("/api/chat", {
        method: "POST",
        body: JSON.stringify({
          messages: next.map((message) => ({ role: message.role, content: message.content })),
          language,
        }),
      });
      setMessages((current) => [
        ...current,
        { id: makeId(), role: "assistant", content: data.reply, source: data.source },
      ]);
    } catch (caught) {
      if (caught instanceof ApiClientError && caught.status === 401) {
        setError(t("errors.unauthorized"));
      } else {
        setError(t(errorCode(caught)));
      }
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setMessages([]);
    setError(null);
    setInput("");
    inputRef.current?.focus();
  };

  const suggestions = [t("ai.suggestion1"), t("ai.suggestion2"), t("ai.suggestion3")];

  return (
    <>
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t("ai.open")}
          className="fixed bottom-[5.25rem] end-4 z-[60] flex items-center gap-2 rounded-full border border-cream/20 bg-olive py-2.5 pe-4 ps-2.5 text-cream shadow-soft transition hover:bg-olive-deep active:scale-[0.98] sm:bottom-6 sm:end-6"
        >
          <span className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full ring-1 ring-cream/25">
            <Image
              src="/brand/camel-guide-avatar.jpg"
              alt=""
              fill
              sizes="32px"
              className="object-cover"
            />
          </span>
          <span className="text-[12.5px] font-semibold">{t("nav.assistant")}</span>
          <span className="hidden rounded-full bg-camel-light/25 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider sm:inline">
            AI
          </span>
        </button>
      ) : null}

      {open ? (
        <section
          role="dialog"
          aria-modal="false"
          aria-label={t("ai.title")}
          className="fixed inset-x-3 bottom-[5rem] z-[70] flex max-h-[min(76dvh,620px)] flex-col overflow-hidden rounded-[1.75rem] border border-olive/15 bg-cream shadow-soft animate-rise sm:inset-x-auto sm:bottom-6 sm:end-6 sm:w-[398px]"
        >
          <header className="flex items-center justify-between gap-3 border-b border-olive/10 bg-olive px-4 py-3 text-cream">
            <div className="flex min-w-0 items-center gap-3">
              <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full ring-1 ring-cream/25">
                <Image
                  src="/brand/camel-guide-avatar.jpg"
                  alt=""
                  fill
                  sizes="40px"
                  className="object-cover"
                />
              </span>
              <div className="min-w-0">
                <p className="truncate font-display text-[15px] font-semibold">{t("ai.title")}</p>
                <p className="truncate text-[10.5px] text-cream/60">{t("ai.subtitle")}</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={reset}
                className="rounded-full p-2 text-cream/70 transition hover:bg-cream/10 hover:text-cream"
                aria-label={t("ai.clear")}
                title={t("ai.clear")}
              >
                <RotateCcw size={16} aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full p-2 text-cream/70 transition hover:bg-cream/10 hover:text-cream"
                aria-label={t("ai.close")}
              >
                <X size={18} aria-hidden />
              </button>
            </div>
          </header>

          <div
            ref={bodyRef}
            className="relative isolate min-h-0 flex-1 space-y-3 overflow-y-auto bg-cream px-4 py-4"
            dir={isArabic ? "rtl" : "ltr"}
          >
            <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden>
              <Image
                src="/brand/camel-guide-bg.jpg"
                alt=""
                fill
                sizes="400px"
                className="object-cover opacity-25"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-cream/70 via-cream/55 to-cream/80" />
            </div>
            <div className="flex justify-start">
              <div className="max-w-[86%] rounded-2xl rounded-ss-md border border-olive/10 bg-white px-3.5 py-2.5 text-[13px] leading-relaxed text-ink/85 shadow-sm">
                {t("ai.greeting")}
              </div>
            </div>

            {messages.length === 0 ? (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => send(suggestion)}
                    className="rounded-full border border-olive/15 bg-white/80 px-3 py-1.5 text-[11.5px] font-medium text-olive transition hover:border-olive/35 hover:bg-white"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            ) : null}

            <div aria-live="polite" className="space-y-3">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    dir="auto"
                    className={`max-w-[86%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed shadow-sm ${
                      message.role === "user"
                        ? "rounded-se-md bg-olive text-cream"
                        : "rounded-ss-md border border-olive/10 bg-white text-ink/85"
                    }`}
                  >
                    {message.content}
                    {message.role === "assistant" && message.source === "fallback" ? (
                      <span className="mt-2 block text-[9.5px] font-semibold uppercase tracking-wide text-camel/80">
                        {t("ai.fallbackBadge")}
                      </span>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>

            {busy ? (
              <div className="flex justify-start">
                <div className="flex items-center gap-2 rounded-2xl rounded-ss-md border border-olive/10 bg-white px-3.5 py-2.5 text-[12px] text-muted">
                  <span className="flex gap-1" aria-hidden>
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-camel [animation-delay:-0.2s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-camel [animation-delay:-0.1s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-camel" />
                  </span>
                  {t("ai.thinking")}
                </div>
              </div>
            ) : null}

            {error ? (
              <div className="flex justify-start">
                <div className="max-w-[90%] rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12px] text-red-800">
                  {error}
                </div>
              </div>
            ) : null}
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              void send(input);
            }}
            className="border-t border-olive/10 bg-white/80 p-3"
          >
            <div className="flex items-end gap-2 rounded-2xl border border-olive/15 bg-white px-2.5 py-1.5 focus-within:border-camel focus-within:ring-2 focus-within:ring-camel/15">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(event) => setInput(event.target.value.slice(0, 1000))}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void send(input);
                  }
                }}
                rows={1}
                maxLength={1000}
                dir="auto"
                placeholder={t("ai.placeholder")}
                aria-label={t("ai.placeholder")}
                className="max-h-24 min-h-[2.25rem] flex-1 resize-none bg-transparent py-1.5 text-[13px] outline-none placeholder:text-muted/55"
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                className="mb-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-olive text-cream transition hover:bg-olive-deep disabled:opacity-40"
                aria-label={t("ai.send")}
              >
                <ArrowUp size={16} className={isArabic ? "-rotate-90" : ""} aria-hidden />
              </button>
            </div>
            <p className="mt-1.5 px-1 text-[9.5px] leading-relaxed text-muted/70">
              {t("ai.disclaimer")}
            </p>
          </form>
        </section>
      ) : null}
    </>
  );
}
