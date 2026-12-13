import { NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { insertAuditLog, revokeAllUserSessions, setPasswordHash } from "@/lib/db";
import { hashPassword } from "@/lib/password";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Admin-only: set a user's password, return it once, sign out their devices. */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const adminProfile = await getCurrentProfile();
  if (!adminProfile || adminProfile.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;

  let payload: { password?: unknown };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const password = String(payload.password ?? "");
  if (password.length < 8) {
    return NextResponse.json({ error: "Password must be at least 8 characters." }, { status: 400 });
  }

  setPasswordHash(id, hashPassword(password));
  revokeAllUserSessions(id);

  insertAuditLog({
    adminId: adminProfile.id,
    adminEmail: adminProfile.email,
    action: "user.password_set",
    targetType: "user",
    targetId: id,
  });

  return NextResponse.json({ ok: true, password });
}
