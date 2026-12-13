import { NextResponse } from "next/server";
import {
  consumeVerification,
  findProfileByEmail,
  markEmailVerified,
  touchLastLogin,
} from "@/lib/db";
import { createSession } from "@/lib/session";
import { getRequestIp, hashIp } from "@/lib/api-key";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  let payload: { email?: unknown; code?: unknown };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const email = String(payload.email ?? "").trim().toLowerCase();
  const code = String(payload.code ?? "").trim();

  const profile = findProfileByEmail(email);
  if (!profile || !code) {
    return NextResponse.json({ error: "That code is invalid or expired." }, { status: 400 });
  }

  if (profile.email_verified) {
    return NextResponse.json({ ok: true, redirect: "/dashboard" });
  }

  const verified = consumeVerification(profile.id, "signup", code);
  if (!verified) {
    return NextResponse.json({ error: "That code is invalid or expired." }, { status: 400 });
  }

  markEmailVerified(profile.id);

  const ipHash = hashIp(getRequestIp(request));
  await createSession(profile.id, ipHash, request.headers.get("user-agent") ?? "");
  touchLastLogin(profile.id);

  return NextResponse.json({ ok: true, redirect: "/dashboard" });
}
