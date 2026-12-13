import { NextResponse } from "next/server";
import {
  consumeVerification,
  findProfileByEmail,
  get,
  markEmailVerified,
  nowIso,
  revokeAllUserSessions,
  setPasswordHash,
  sha256,
  touchLastLogin,
} from "@/lib/db";
import { createSession } from "@/lib/session";
import { hashPassword } from "@/lib/password";
import { getRequestIp, hashIp } from "@/lib/api-key";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  let payload: { token?: unknown; email?: unknown; code?: unknown; password?: unknown };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const token = String(payload.token ?? "").trim();
  const email = String(payload.email ?? "").trim().toLowerCase();
  const code = String(payload.code ?? "").trim();
  const password = String(payload.password ?? "");

  if (password.length < 8) {
    return NextResponse.json({ error: "Password must be at least 8 characters." }, { status: 400 });
  }

  // Resolve the account either by the emailed link token or the OTP code.
  let profile: { id: string; role: string } | null = null;

  if (token) {
    profile = get<{ id: string; role: string }>(
      `select id, role from profiles
       where verification_purpose = 'reset' and verification_code = ?
         and verification_expires > ?`,
      sha256(token),
      nowIso(),
    );
  } else if (email && code) {
    const found = findProfileByEmail(email);
    if (found) {
      profile = consumeVerification(found.id, "reset", code);
    }
  }

  if (!profile) {
    return NextResponse.json({ error: "That code is invalid or expired." }, { status: 400 });
  }

  setPasswordHash(profile.id, hashPassword(password));
  markEmailVerified(profile.id);
  revokeAllUserSessions(profile.id);

  const ipHash = hashIp(getRequestIp(request));
  await createSession(profile.id, ipHash, request.headers.get("user-agent") ?? "");
  touchLastLogin(profile.id);

  return NextResponse.json({
    ok: true,
    redirect: profile.role === "admin" ? "/admin" : "/dashboard",
  });
}
