import { NextResponse } from "next/server";
import {
  findProfileByEmail,
  get,
  getLockoutMinutes,
  registerFailedLogin,
  resetLoginFailures,
  touchLastLogin,
} from "@/lib/db";
import { createSession } from "@/lib/session";
import { getRequestIp, hashIp } from "@/lib/api-key";
import { verifyPassword } from "@/lib/password";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  let payload: { email?: unknown; password?: unknown; remember?: unknown };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const email = String(payload.email ?? "").trim().toLowerCase();
  const password = String(payload.password ?? "");
  const remember = payload.remember !== false;

  if (!email || !password) {
    return NextResponse.json({ error: "Enter your email and password." }, { status: 400 });
  }

  const profile = findProfileByEmail(email);
  if (!profile) {
    return NextResponse.json({ error: "The email or password is incorrect." }, { status: 401 });
  }

  const lockMinutes = getLockoutMinutes(profile.id);
  if (lockMinutes > 0) {
    return NextResponse.json(
      { error: `Too many attempts. Try again in ${lockMinutes} minute${lockMinutes === 1 ? "" : "s"}.` },
      { status: 423 },
    );
  }

  const storedHash = get<{ password_hash: string | null }>(
    "select password_hash from profiles where id = ?",
    profile.id,
  )?.password_hash;
  if (!verifyPassword(password, storedHash)) {
    registerFailedLogin(profile.id);
    return NextResponse.json({ error: "The email or password is incorrect." }, { status: 401 });
  }

  resetLoginFailures(profile.id);

  if (profile.status !== "active") {
    return NextResponse.json(
      {
        error:
          profile.status === "suspended"
            ? "This account is suspended. Contact support."
            : "This account has a billing issue. Contact support.",
      },
      { status: 403 },
    );
  }

  const ipHash = hashIp(getRequestIp(request));
  await createSession(profile.id, ipHash, request.headers.get("user-agent") ?? "", remember);
  touchLastLogin(profile.id);

  return NextResponse.json({
    ok: true,
    redirect: profile.role === "admin" ? "/admin" : "/dashboard",
  });
}
