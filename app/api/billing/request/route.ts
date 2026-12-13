import { NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { get, newId, nowIso, run } from "@/lib/db";
import { PLANS } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const profile = await getCurrentProfile();
  if (!profile) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let payload: { plan?: unknown; message?: unknown };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const plan = String(payload.plan ?? "");
  const message = String(payload.message ?? "").trim();

  // "adult" is not a plan — it is a permission request for the 18+ catalog.
  const isAdultRequest = plan === "adult";

  if (!isAdultRequest && (!PLANS.some((item) => item.id === plan) || plan === "free")) {
    return NextResponse.json({ error: "Choose a valid plan." }, { status: 400 });
  }
  if (isAdultRequest && profile.adult_access) {
    return NextResponse.json(
      { error: "18+ access is already enabled on your account." },
      { status: 400 },
    );
  }
  if (!isAdultRequest && plan === profile.plan) {
    return NextResponse.json({ error: "You are already on this plan." }, { status: 400 });
  }
  if (message.length > 500) {
    return NextResponse.json({ error: "Message must be 500 characters or fewer." }, { status: 400 });
  }

  const existing = get<{ id: string }>(
    "select id from billing_requests where user_id = ? and status = 'pending' limit 1",
    profile.id,
  );

  if (existing) {
    return NextResponse.json(
      { error: "You already have a pending plan request. Our team will be in touch." },
      { status: 409 },
    );
  }

  run(
    "insert into billing_requests (id, user_id, requested_plan, message, status, created_at) values (?, ?, ?, ?, 'pending', ?)",
    newId(),
    profile.id,
    plan,
    message,
    nowIso(),
  );

  return NextResponse.json({ success: true });
}
