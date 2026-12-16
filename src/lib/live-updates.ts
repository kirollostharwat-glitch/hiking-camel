import { DurableObject } from "cloudflare:workers";
import type { CloudflareEnv } from "./db-cloudflare";

/**
 * Durable Object for real-time admin updates.
 * Manages WebSocket connections for live stats updates.
 */

export interface LiveUpdateMessage {
  type: "stats" | "order_created" | "order_updated" | "product_updated" | "low_stock_alert";
  payload: unknown;
  timestamp: number;
}

export class LiveUpdates extends DurableObject<CloudflareEnv> {
  private sessions: Map<string, WebSocket> = new Map();
  private statsInterval?: ReturnType<typeof setInterval>;

  constructor(ctx: DurableObjectState, env: CloudflareEnv) {
    super(ctx, env);

    // Periodically broadcast stats to all connected clients
    this.statsInterval = setInterval(() => this.broadcastStats(), 10000);

    ctx.blockConcurrencyWhile(async () => {
      // Initialize any state if needed
    });
  }

  override async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/ws") {
      // Upgrade to WebSocket
      const upgradeHeader = request.headers.get("Upgrade");
      if (upgradeHeader !== "websocket") {
        return new Response("Expected WebSocket upgrade", { status: 400 });
      }

      const pair = new WebSocketPair();
      const client = pair[0];
      const server = pair[1];
      await this.handleWebSocket(server);
      return new Response(null, { status: 101, webSocket: client });
    }

    if (url.pathname === "/broadcast") {
      // HTTP endpoint for server-side broadcasts
      if (request.method !== "POST") {
        return new Response("Method not allowed", { status: 405 });
      }

      const message: LiveUpdateMessage = await request.json();
      this.broadcastToAll(message);
      return new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json" } });
    }

    return new Response("Not found", { status: 404 });
  }

  private async handleWebSocket(ws: WebSocket): Promise<void> {
    ws.accept();
    const clientId = crypto.randomUUID();
    this.sessions.set(clientId, ws);

    console.log(`LiveUpdates: Client ${clientId} connected. Total: ${this.sessions.size}`);

    // Send initial connection message
    ws.send(JSON.stringify({ type: "connected", timestamp: Date.now() }));

    ws.addEventListener("message", (event) => {
      try {
        const msg = JSON.parse(event.data as string);
        if (msg.type === "ping") {
          ws.send(JSON.stringify({ type: "pong", timestamp: Date.now() }));
        }
      } catch {
        // Ignore invalid messages
      }
    });

    ws.addEventListener("close", () => {
      this.sessions.delete(clientId);
      console.log(`LiveUpdates: Client ${clientId} disconnected. Total: ${this.sessions.size}`);
    });

    ws.addEventListener("error", () => {
      this.sessions.delete(clientId);
    });
  }

  private broadcastToAll(message: LiveUpdateMessage): void {
    const data = JSON.stringify(message);
    for (const [id, ws] of this.sessions) {
      try {
        ws.send(data);
      } catch {
        // Remove dead connections
        this.sessions.delete(id);
      }
    }
  }

  private async broadcastStats(): Promise<void> {
    try {
      // Fetch stats from D1
      const db = this.ctx.env.DB;
      const stats = await Promise.all([
        db.prepare("SELECT COUNT(*) as count FROM orders").bind().get() as Promise<{ count: number }>,
        db.prepare("SELECT COUNT(*) as count FROM orders WHERE payment_status = 'pending_verification'").bind().get() as Promise<{ count: number }>,
        db.prepare("SELECT COUNT(*) as count FROM products WHERE stock > 0 AND stock <= 5 AND active = 1").bind().get() as Promise<{ count: number }>,
        db.prepare("SELECT COALESCE(SUM(total_cents), 0) as total FROM orders WHERE payment_status = 'verified'").bind().get() as Promise<{ total: number }>,
        db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'customer' AND created_at > datetime('now', '-1 hour')").bind().get() as Promise<{ count: number }>,
      ]);

      this.broadcastToAll({
        type: "stats",
        payload: {
          totalOrders: stats[0].count,
          pendingOrders: stats[1].count,
          lowStockCount: stats[2].count,
          totalRevenue: stats[3].total,
          newCustomers: stats[4].count,
        },
        timestamp: Date.now(),
      });
    } catch (error) {
      console.error("LiveUpdates: Failed to broadcast stats", error);
    }
  }
}

/**
 * Helper to get the LiveUpdates Durable Object stub.
 * NOTE: Disabled since we're using polling instead of SSE.
 * Re-enable when LIVE_UPDATES binding is added back to wrangler.jsonc.
 */
/*
export function getLiveUpdates(env: CloudflareEnv) {
  const id = env.LIVE_UPDATES.idFromName("global");
  return env.LIVE_UPDATES.get(id);
}

/**
 * Broadcast a message to all connected admin clients.
 */
/*
export async function broadcastLiveUpdate(env: CloudflareEnv, message: LiveUpdateMessage): Promise<void> {
  const stub = getLiveUpdates(env);
  await stub.fetch(new Request("https://internal/broadcast", {
    method: "POST",
    body: JSON.stringify(message),
    headers: { "Content-Type": "application/json" },
  }));
}

/**
 * Broadcast order events.
 */
/*
export async function broadcastOrderCreated(env: CloudflareEnv, orderId: string): Promise<void> {
  await broadcastLiveUpdate(env, {
    type: "order_created",
    payload: { orderId },
    timestamp: Date.now(),
  });
}

export async function broadcastOrderUpdated(env: CloudflareEnv, orderId: string, status: string, paymentStatus: string): Promise<void> {
  await broadcastLiveUpdate(env, {
    type: "order_updated",
    payload: { orderId, status, paymentStatus },
    timestamp: Date.now(),
  });
}

export async function broadcastProductUpdated(env: CloudflareEnv, productId: string): Promise<void> {
  await broadcastLiveUpdate(env, {
    type: "product_updated",
    payload: { productId },
    timestamp: Date.now(),
  });
}
*/

/*
export async function broadcastLowStockAlert(env: CloudflareEnv, productId: string, stock: number): Promise<void> {
  await broadcastLiveUpdate(env, {
    type: "low_stock_alert",
    payload: { productId, stock },
    timestamp: Date.now(),
  });
}
*/