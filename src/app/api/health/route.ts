import { NextResponse } from "next/server";
import { getDb, queryOne } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  try {
    const db = await getDb();
    // Simple query to verify DB connectivity
    await queryOne(db, "SELECT 1");

    return NextResponse.json(
      {
        ok: true,
        db: "ok",
        timestamp: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[health] DB error:", error);
    return NextResponse.json(
      {
        ok: false,
        db: "error",
        error: error instanceof Error ? error.message : String(error),
        timestamp: new Date().toISOString(),
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}