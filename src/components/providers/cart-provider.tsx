"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { trackAddToCart } from "@/components/analytics";
import type { CartSnapshotItem } from "@/lib/types";

const STORAGE_KEY = "hc_cart_v1";

type CartContextValue = {
  items: CartSnapshotItem[];
  count: number;
  hydrated: boolean;
  addItem: (item: Omit<CartSnapshotItem, "quantity">, quantity?: number) => void;
  removeItem: (productId: string) => void;
  setQuantity: (productId: string, quantity: number) => void;
  clear: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

function isCartItem(value: unknown): value is CartSnapshotItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.productId === "string" &&
    typeof item.titleEn === "string" &&
    typeof item.titleAr === "string" &&
    typeof item.priceCents === "number" &&
    typeof item.imageUrl === "string" &&
    typeof item.stock === "number" &&
    typeof item.quantity === "number" &&
    item.quantity >= 1 &&
    item.quantity <= 10
  );
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartSnapshotItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const initialized = useRef(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setItems(parsed.filter(isCartItem).slice(0, 30));
        }
      }
    } catch {
      // Ignore corrupted carts.
    } finally {
      setHydrated(true);
      initialized.current = true;
    }
  }, []);

  useEffect(() => {
    if (!initialized.current) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Storage may be full or blocked; the cart remains in memory.
    }
  }, [items]);

  const addItem = useCallback(
    (item: Omit<CartSnapshotItem, "quantity">, quantity = 1) => {
      const cap = Math.max(1, Math.min(item.stock, 10));
      const amount = Math.max(1, Math.min(quantity, cap));
      setItems((current) => {
        const existing = current.find((entry) => entry.productId === item.productId);
        if (existing) {
          return current.map((entry) =>
            entry.productId === item.productId
              ? {
                  ...item,
                  quantity: Math.min(entry.quantity + amount, cap),
                }
              : entry,
          );
        }
        return [...current, { ...item, quantity: amount }].slice(0, 30);
      });
      // Track add to cart for analytics
      trackAddToCart(item.productId, item.titleEn, item.priceCents / 100, amount);
    },
    [],
  );

  const removeItem = useCallback((productId: string) => {
    setItems((current) => current.filter((entry) => entry.productId !== productId));
  }, []);

  const setQuantity = useCallback((productId: string, quantity: number) => {
    setItems((current) =>
      current.map((entry) =>
        entry.productId === productId
          ? {
              ...entry,
              quantity: Math.max(1, Math.min(quantity, entry.stock, 10)),
            }
          : entry,
      ),
    );
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const count = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items],
  );

  const value = useMemo(
    () => ({ items, count, hydrated, addItem, removeItem, setQuantity, clear }),
    [items, count, hydrated, addItem, removeItem, setQuantity, clear],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used within CartProvider");
  return context;
}
