"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

declare global {
  interface Window {
    gtag: (...args: unknown[]) => void;
    fbq: (...args: unknown[]) => void;
    dataLayer: unknown[];
  }
}

const GA_ID = process.env.NEXT_PUBLIC_GA_ID;
const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID;

export function Analytics() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Track page views for GA4
  useEffect(() => {
    if (!GA_ID || typeof window === "undefined") return;
    const url = pathname + (searchParams?.toString() ? `?${searchParams.toString()}` : "");
    window.gtag("event", "page_view", { page_path: url });
  }, [pathname, searchParams]);

  // Track page views for Meta Pixel
  useEffect(() => {
    if (!META_PIXEL_ID || typeof window === "undefined") return;
    window.fbq("track", "PageView");
  }, [pathname, searchParams]);

  return null;
}

export function trackEvent(eventName: string, parameters?: Record<string, unknown>) {
  if (typeof window === "undefined") return;

  if (GA_ID && window.gtag) {
    window.gtag("event", eventName, parameters);
  }

  if (META_PIXEL_ID && window.fbq) {
    // Map GA4 event names to Meta Pixel standard events
    const metaEventMap: Record<string, string> = {
      view_content: "ViewContent",
      add_to_cart: "AddToCart",
      begin_checkout: "InitiateCheckout",
      purchase: "Purchase",
    };
    const metaEvent = metaEventMap[eventName] || eventName;
    window.fbq("track", metaEvent, parameters);
  }
}

// E-commerce event helpers
export function trackViewContent(productId: string, productName: string, price: number, currency = "EGP") {
  trackEvent("view_content", {
    currency,
    value: price,
    items: [{ item_id: productId, item_name: productName, price, currency }],
  });
}

export function trackAddToCart(productId: string, productName: string, price: number, quantity: number, currency = "EGP") {
  trackEvent("add_to_cart", {
    currency,
    value: price * quantity,
    items: [{ item_id: productId, item_name: productName, price, quantity, currency }],
  });
}

export function trackInitiateCheckout(items: Array<{ productId: string; name: string; price: number; quantity: number }>, total: number, currency = "EGP") {
  trackEvent("begin_checkout", {
    currency,
    value: total,
    items: items.map((item) => ({
      item_id: item.productId,
      item_name: item.name,
      price: item.price,
      quantity: item.quantity,
      currency,
    })),
  });
}

export function trackPurchase(orderId: string, items: Array<{ productId: string; name: string; price: number; quantity: number }>, total: number, currency = "EGP") {
  trackEvent("purchase", {
    transaction_id: orderId,
    currency,
    value: total,
    items: items.map((item) => ({
      item_id: item.productId,
      item_name: item.name,
      price: item.price,
      quantity: item.quantity,
      currency,
    })),
  });
}