import { NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { get, revokeOtherUserSessions, setPasswordHash } from "@/lib/db";
import { getCurrentSession } from "@/lib/session";
import { hashPassword, verifyPassword } from "@/lib/password";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  const profile = await getCurrentProfile();
  if (!profile) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let payload: { currentPassword?: unknown; newPassword?: unknown };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const current = String(payload.currentPassword ?? "");
  const next = String(payload.newPassword ?? "");

  if (next.length < 8) {
    return NextResponse.json({ error: "New password must be at least 8 characters." }, { status: 400 });
  }

  const row = get<{ password_hash: string | null }>(
    "select password_hash from profiles where id = ?",
    profile.id,
  );
  if (!verifyPassword(current, row?.password_hash)) {
    return NextResponse.json({ error: "Your current password is incorrect." }, { status: 400 });
  }

  setPasswordHash(profile.id, hashPassword(next));

  // Keep this device signed in, sign out everywhere else.
  const session = await getCurrentSession();
  if (session) revokeOtherUserSessions(profile.id, session.id);

  return NextResponse.json({ ok: true, message: "Password changed. Other devices were signed out." });
}
