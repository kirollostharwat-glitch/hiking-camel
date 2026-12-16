import { NextResponse } from "next/server";
import { getSettings } from "@/lib/repo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const settings = await getSettings();
    return NextResponse.json({ settings }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[hiking-camel] Settings fetch failed:", error);
    return NextResponse.json({ error: "Failed to load settings" }, { status: 500 });
  }
}