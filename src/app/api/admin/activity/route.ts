import { NextResponse } from "next/server";
import { requireApiManagerOrOwner } from "@/lib/auth";
import { RATE_LIMITS } from "@/lib/constants";
import { getActivityLogs } from "@/lib/repo";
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

    const { logs, total } = await getActivityLogs({
      limit,
      page,
      search,
      action,
      dateFrom,
      dateTo,
    });

    return NextResponse.json(
      { logs, total },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}