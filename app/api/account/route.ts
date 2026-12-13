import { NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { nowIso, run } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const profile = await getCurrentProfile();
  if (!profile) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let payload: {
    full_name?: unknown;
    company?: unknown;
    billing_email?: unknown;
  };

  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const fullName = String(payload.full_name ?? "").trim();
  const company = String(payload.company ?? "").trim();
  const billingEmail = String(payload.billing_email ?? "").trim();

  if (fullName.length < 2 || fullName.length > 80) {
    return NextResponse.json({ error: "Name must be 2–80 characters." }, { status: 400 });
  }
  if (company.length > 100) {
    return NextResponse.json({ error: "Company name is too long." }, { status: 400 });
  }
  if (billingEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(billingEmail)) {
    return NextResponse.json({ error: "Enter a valid billing email." }, { status: 400 });
  }

  run(
    "update profiles set full_name = ?, company = ?, billing_email = ?, updated_at = ? where id = ?",
    fullName,
    company || null,
    billingEmail || null,
    nowIso(),
    profile.id,
  );

  return NextResponse.json({ success: true });
}
