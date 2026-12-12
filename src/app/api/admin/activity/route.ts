import { NextResponse } from "next/server";
import { requireApiManagerOrOwner } from "@/lib/auth";
import { RATE_LIMITS } from "@/lib/constants";
import { getDb } from "@/lib/db";
import { getClientIp } from "@/lib/security";
import {
  ApiError,
  enforceRateLimit,
  errorResponse,
} from "@/lib/security";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const admin = await requireApiManagerOrOwner();
    enforceRateLimit("admin-activity", request, RATE_LIMITS.adminMutation, admin.id);

    const { searchParams } = new URL(request.url);
    const limit = Math.min(Math.max(parseInt(searchParams.get("limit") || "50", 10), 1), 500);
    const page = Math.max(parseInt(searchParams.get("page") || "1", 10), 1);
    const search = searchParams.get("search")?.trim() || "";
    const action = searchParams.get("action")?.trim() || "";
    const dateFrom = searchParams.get("dateFrom")?.trim() || "";
    const dateTo = searchParams.get("dateTo")?.trim() || "";

    const db = await getDb();

    let whereClause = "WHERE 1=1";
    const params: (string | number)[] = [];

    if (search) {
      whereClause += " AND (action LIKE ? OR detail LIKE ? OR actor_email LIKE ? OR ip_address LIKE ?)";
      const term = `%${search}%`;
      params.push(term, term, term, term);
    }
    if (action) {
      whereClause += " AND action = ?";
      params.push(action);
    }
    if (dateFrom) {
      whereClause += " AND date(created_at) >= date(?)";
      params.push(dateFrom);
    }
    if (dateTo) {
      whereClause += " AND date(created_at) <= date(?)";
      params.push(dateTo);
    }

    // Get total count
    const totalResult = db.prepare(`SELECT COUNT(*) AS c FROM activity_log ${whereClause}`).get(...params) as { c: number };
    const total = totalResult.c;

    // Get paginated results
    const offset = (page - 1) * limit;
    params.push(limit, offset);
    const logs = db.prepare(
      `SELECT * FROM activity_log ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
    ).all(...params) as {
      id: string;
      actor_id: string | null;
      actor_email: string | null;
      actor_role: string | null;
      action: string;
      detail: string;
      ip_address: string | null;
      created_at: string;
    }[];

    return NextResponse.json(
      {
        logs: logs.map((row) => ({
          id: row.id,
          actorId: row.actor_id,
          actorEmail: row.actor_email,
          actorRole: row.actor_role,
          action: row.action,
          detail: row.detail,
          ipAddress: row.ip_address,
          createdAt: row.created_at,
        })),
        total,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}