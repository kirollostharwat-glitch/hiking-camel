import { NextResponse } from "next/server";
import { requireApiOwner } from "@/lib/auth";
import { RATE_LIMITS } from "@/lib/constants";
import { logActivityWithContext } from "@/lib/repo";
import {
  deleteAdminUser,
  getAdminUserById,
  revokeAdminUserSessions,
  updateAdminUser,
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
import { adminTeamUpdateSchema, validate } from "@/lib/validation";
import { hashPassword } from "@/lib/auth";

export const runtime = "nodejs";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    assertBodySizeLimit(request, "json");
    const admin = await requireApiOwner();
    const { id } = await context.params;
    enforceRateLimit("admin-team", request, RATE_LIMITS.adminMutation, admin.id);

    const target = getAdminUserById(id);
    if (!target) throw new ApiError(404, "errors.notFound");
    if (target.role === "owner") throw new ApiError(403, "errors.forbidden");

    const body = await parseJson<unknown>(request);
    const data = validate(adminTeamUpdateSchema, body);

    const updateData: {
      name?: string;
      role?: "manager" | "orders_only";
      active?: boolean;
      passwordHash?: string;
    } = {};

    if (data.name) updateData.name = data.name;
    if (data.role) updateData.role = data.role;
    if (data.active !== undefined) updateData.active = data.active;
    if (data.password) updateData.passwordHash = await hashPassword(data.password);

    const updated = updateAdminUser(id, updateData);
    if (!updated) throw new ApiError(404, "errors.notFound");

    logActivityWithContext(
      "team_member_updated",
      `Updated ${target.role} account: ${target.email}`,
      { id: admin.id, email: admin.email, role: "owner" },
      getClientIp(request),
    );

    return NextResponse.json(
      { ok: true, user: updated },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    assertBodySizeLimit(request, "json");
    const admin = await requireApiOwner();
    const { id } = await context.params;
    enforceRateLimit("admin-team", request, RATE_LIMITS.adminMutation, admin.id);

    const target = getAdminUserById(id);
    if (!target) throw new ApiError(404, "errors.notFound");
    if (target.role === "owner") throw new ApiError(403, "errors.forbidden");

    const deleted = deleteAdminUser(id);
    if (!deleted) throw new ApiError(404, "errors.notFound");

    logActivityWithContext(
      "team_member_deleted",
      `Deleted ${target.role} account: ${target.email}`,
      { id: admin.id, email: admin.email, role: "owner" },
      getClientIp(request),
    );

    return NextResponse.json(
      { ok: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    assertBodySizeLimit(request, "json");
    const admin = await requireApiOwner();
    const { id } = await context.params;
    enforceRateLimit("admin-team-revoke", request, RATE_LIMITS.adminMutation, admin.id);

    const target = getAdminUserById(id);
    if (!target) throw new ApiError(404, "errors.notFound");
    if (target.role === "owner") throw new ApiError(403, "errors.forbidden");

    const revoked = revokeAdminUserSessions(id);
    if (!revoked) throw new ApiError(404, "errors.notFound");

    logActivityWithContext(
      "team_sessions_revoked",
      `Revoked all sessions for ${target.role}: ${target.email}`,
      { id: admin.id, email: admin.email, role: "owner" },
      getClientIp(request),
    );

    return NextResponse.json(
      { ok: true, user: revoked },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}