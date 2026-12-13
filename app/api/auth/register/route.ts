import { NextResponse } from "next/server";
import {
  createUserProfile,
  findProfileByEmail,
  readPlatformSettings,
  touchLastLogin,
} from "@/lib/db";
import { createSession } from "@/lib/session";
import { getRequestIp, hashIp } from "@/lib/api-key";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  let payload: { name?: unknown; email?: unknown; password?: unknown; remember?: unknown };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const name = String(payload.name ?? "").trim();
  const email = String(payload.email ?? "").trim().toLowerCase();
  const password = String(payload.password ?? "");
  const remember = payload.remember !== false;

  if (name.length < 2 || name.length > 80) {
    return NextResponse.json({ error: "Enter your full name (2–80 characters)." }, { status: 400 });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json({ error: "Password must be at least 8 characters." }, { status: 400 });
  }

  const settings = readPlatformSettings();
  if (!settings.signup_enabled) {
    return NextResponse.json({ error: "New signups are temporarily paused." }, { status: 403 });
  }

  if (findProfileByEmail(email)) {
    return NextResponse.json(
      { error: "An account with this email already exists. Sign in instead." },
      { status: 409 },
    );
  }

  // Email verification is off until a mail provider is connected, so new
  // accounts are immediately usable.
  const profile = createUserProfile({ email, fullName: name, password, verified: true });

  const ipHash = hashIp(getRequestIp(request));
  await createSession(profile.id, ipHash, request.headers.get("user-agent") ?? "", remember);
  touchLastLogin(profile.id);

  return NextResponse.json({ ok: true, redirect: "/dashboard" });
}
