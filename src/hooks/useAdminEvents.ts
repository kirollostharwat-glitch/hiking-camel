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

export function useAdminEvents(enabled = true) {
  const [stats, setStats] = useState<AdminStats>({
    totalOrders: 0,
    pendingOrders: 0,
    lowStockCount: 0,
    totalRevenue: 0,
    newCustomers: 0,
  });
  const [connected, setConnected] = useState(false);
  const eventSourceRef = useRef<EventSource | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const connect = useCallback(() => {
    if (!enabled) return;
    
    // Close existing connection
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }

    const es = new EventSource("/api/admin/events", { withCredentials: true });
    eventSourceRef.current = es;

    es.onopen = () => {
      setConnected(true);
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }
    };

    es.onmessage = (event) => {
      try {
        const data: AdminEvent = JSON.parse(event.data);
        if (data.type === "stats" && data.payload) {
          setStats(data.payload as AdminStats);
        }
      } catch {
        // Ignore parse errors
      }
    };

    es.onerror = () => {
      setConnected(false);
      es.close();
      // Reconnect after 5 seconds
      reconnectTimeoutRef.current = setTimeout(() => {
        connect();
      }, 5000);
    };
  }, [enabled]);

  useEffect(() => {
    connect();
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
    };
  }, [connect, enabled]);

  return { stats, connected };
}