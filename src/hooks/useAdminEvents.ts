"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import type { OrderStatus, PaymentStatus } from "@/lib/types";

export interface AdminStats {
  totalOrders: number;
  pendingOrders: number;
  lowStockCount: number;
  totalRevenue: number;
  newCustomers: number;
}

export interface AdminEvent {
  type: "connected" | "stats" | "order_created" | "order_updated" | "product_updated";
  payload?: AdminStats | { orderId: string; status: OrderStatus; paymentStatus: PaymentStatus };
  timestamp: number;
}

export function useAdminEvents(enabled = true, intervalMs = 10000) {
  const [stats, setStats] = useState<AdminStats>({
    totalOrders: 0,
    pendingOrders: 0,
    lowStockCount: 0,
    totalRevenue: 0,
    newCustomers: 0,
  });
  const [connected, setConnected] = useState(false);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const fetchStats = useCallback(async () => {
    if (!enabled) return;
    
    abortRef.current = new AbortController();
    try {
      const response = await fetch("/api/admin/events", {
        credentials: "include",
        signal: abortRef.current.signal,
      });
      
      if (!response.ok) {
        if (response.status === 401) {
          setConnected(false);
          return;
        }
        throw new Error(`HTTP ${response.status}`);
      }
      
      const data: { type: string; payload?: AdminStats } = await response.json();
      if (data.type === "stats" && data.payload) {
        setStats(data.payload);
        setConnected(true);
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      console.error("Admin events fetch failed:", error);
      setConnected(false);
    }
  }, [enabled]);

  const startPolling = useCallback(() => {
    if (!enabled) return;
    
    // Initial fetch
    fetchStats();
    
    // Set up interval
    intervalRef.current = setInterval(() => {
      fetchStats();
    }, intervalMs);
  }, [enabled, intervalMs, fetchStats]);

  const stopPolling = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (enabled) {
      startPolling();
    } else {
      stopPolling();
    }
    return () => stopPolling();
  }, [enabled, startPolling, stopPolling]);

  return { stats, connected };
}