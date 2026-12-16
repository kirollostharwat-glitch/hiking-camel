import { NextResponse } from "next/server";
import { requireApiOwner } from "@/lib/auth";
import { RATE_LIMITS } from "@/lib/constants";
import { logActivityWithContext } from "@/lib/repo";
import {
  createAdminUser,
  listAdminUsers,
} from "@/lib/repo";
import {
  ApiError,
  assertBodySizeLimit,
  assertSameOrigin,
  enforceRateLimit,
  errorResponse,
  getClientIp,
  parseJson,
} from "@/lib/security";
import { adminTeamCreateSchema, validate } from "@/lib/validation";
import { hashPassword } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET() {
  try {
    const admin = await requireApiOwner();
    const users = await listAdminUsers();
    return NextResponse.json({ users }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    assertBodySizeLimit(request, "json");
    const admin = await requireApiOwner();
    enforceRateLimit("admin-team", request, RATE_LIMITS.adminMutation, admin.id);

    const body = await parseJson<unknown>(request);
    const data = validate(adminTeamCreateSchema, body);

    // Check if email already exists
    const existing = (await listAdminUsers()).find((u) => u.email === data.email.toLowerCase());
    if (existing) throw new ApiError(400, "errors.emailInUse");

    const passwordHash = await hashPassword(data.password);
    const newUser = await createAdminUser({
      id: crypto.randomUUID(),
      email: data.email,
      name: data.name,
      passwordHash,
      role: data.role,
      createdBy: admin.id,
    });

    await logActivityWithContext(
      "team_member_created",
      `Created ${data.role} account: ${data.email}`,
      admin.email,
      getClientIp(request),
    );

    return NextResponse.json(
      { ok: true, user: newUser },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}