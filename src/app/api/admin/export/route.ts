import { requireApiAdmin } from "@/lib/auth";
import { RATE_LIMITS } from "@/lib/constants";
import { backupFilename, buildWorkbookBuffer } from "@/lib/excel";
import { enforceRateLimit, errorResponse } from "@/lib/security";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(request: Request) {
  try {
    const admin = await requireApiAdmin();
    enforceRateLimit("export", request, RATE_LIMITS.adminMutation, admin.id);

    const buffer = await buildWorkbookBuffer();
    const filename = backupFilename();

    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Length": String(buffer.length),
        "Content-Disposition": `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
