import { NextResponse } from "next/server";
import {
  createVerification,
  findProfileByEmail,
  get,
  readPlatformSettings,
} from "@/lib/db";
import { isMailerConfigured, sendPasswordResetEmail } from "@/lib/mailer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const COOLDOWN_MS = 45_000;

export async function POST(request: Request) {
  let payload: { email?: unknown };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const email = String(payload.email ?? "").trim().toLowerCase();
  if (!email) {
    return NextResponse.json({ error: "Enter your email address." }, { status: 400 });
  }

  const settings = readPlatformSettings();
  if (!isMailerConfigured()) {
    return NextResponse.json(
      { error: "Email delivery is not configured yet. Contact the administrator." },
      { status: 503 },
    );
  }

  const profile = findProfileByEmail(email);
  // Never reveal whether an account exists.
  if (!profile) {
    return NextResponse.json({ ok: true, method: settings.verification_method });
  }

  const hashRow = get<{ password_hash: string | null }>(
    "select password_hash from profiles where id = ?",
    profile.id,
  );
  if (!hashRow?.password_hash) {
    return NextResponse.json({ ok: true, method: settings.verification_method });
  }

  const sentAt = get<{ verification_sent_at: string | null }>(
    "select verification_sent_at from profiles where id = ?",
    profile.id,
  )?.verification_sent_at;
  if (sentAt && Date.now() - new Date(sentAt).getTime() < COOLDOWN_MS) {
    return NextResponse.json(
      { error: "Please wait a moment before requesting another email." },
      { status: 429 },
    );
  }

  const { code, method } = createVerification(profile.id, "reset");
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
  try {
    await sendPasswordResetEmail(profile.email, code, method, baseUrl);
  } catch {
    return NextResponse.json(
      { error: "Could not send the reset email. Please try again in a moment." },
      { status: 502 },
    );
  }

  return NextResponse.json({ ok: true, method });
}
