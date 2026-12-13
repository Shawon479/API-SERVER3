import { NextResponse } from "next/server";
import {
  createVerification,
  findProfileByEmail,
  get,
  readPlatformSettings,
} from "@/lib/db";
import { isMailerConfigured, sendPasswordResetEmail, sendVerificationEmail } from "@/lib/mailer";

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
  const profile = findProfileByEmail(email);
  if (!profile || profile.email_verified) {
    // Nothing to do — do not reveal account state.
    return NextResponse.json({ ok: true });
  }

  const settings = readPlatformSettings();
  if (!isMailerConfigured()) {
    return NextResponse.json(
      { error: "Email delivery is not configured yet. Contact the administrator." },
      { status: 503 },
    );
  }

  const row = get<{ verification_sent_at: string | null; verification_purpose: string | null; email_verified: number }>(
    "select verification_sent_at, verification_purpose, email_verified from profiles where id = ?",
    profile.id,
  );
  if (row?.email_verified) {
    return NextResponse.json({ ok: true });
  }

  const sentAt = row?.verification_sent_at;
  if (sentAt && Date.now() - new Date(sentAt).getTime() < COOLDOWN_MS) {
    return NextResponse.json(
      { error: "Please wait a moment before requesting another code." },
      { status: 429 },
    );
  }

  const purpose = row?.verification_purpose === "reset" ? "reset" : "signup";
  const { code, method } = createVerification(profile.id, purpose);
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;

  try {
    if (purpose === "reset") {
      await sendPasswordResetEmail(profile.email, code, method, baseUrl);
    } else {
      await sendVerificationEmail(profile.email, profile.full_name ?? "there", code, method, baseUrl);
    }
  } catch {
    return NextResponse.json(
      { error: "Could not send the email. Please try again in a moment." },
      { status: 502 },
    );
  }

  return NextResponse.json({ ok: true, method });
}
