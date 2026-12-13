import { NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import {
  createUserProfile,
  findProfileByEmail,
  get,
  insertAuditLog,
  run,
} from "@/lib/db";
import { PLANS } from "@/lib/catalog";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Admin-only: create a verified account and return the password once. */
export async function POST(request: Request) {
  const adminProfile = await getCurrentProfile();
  if (!adminProfile || adminProfile.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let payload: {
    full_name?: unknown;
    email?: unknown;
    password?: unknown;
    plan?: unknown;
    role?: unknown;
  };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const fullName = String(payload.full_name ?? "").trim().slice(0, 80);
  const email = String(payload.email ?? "").trim().toLowerCase();
  const password = String(payload.password ?? "");
  const plan = PLANS.some((p) => p.id === payload.plan) ? String(payload.plan) : "free";
  const role = payload.role === "admin" ? "admin" : "user";

  if (fullName.length < 2) {
    return NextResponse.json({ error: "Enter a full name." }, { status: 400 });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json({ error: "Password must be at least 8 characters." }, { status: 400 });
  }
  if (findProfileByEmail(email)) {
    return NextResponse.json({ error: "An account with that email already exists." }, { status: 409 });
  }

  const profile = createUserProfile({ email, fullName, password, role, verified: true });

  const planRow = get<{ daily_requests: number; rate_limit_per_min: number }>(
    "select daily_requests, rate_limit_per_min from plans where id = ?",
    plan,
  );
  if (planRow) {
    run(
      "update profiles set daily_limit = ?, rate_limit_per_min = ?, updated_at = ? where id = ?",
      planRow.daily_requests,
      planRow.rate_limit_per_min,
      new Date().toISOString(),
      profile.id,
    );
  }
  run("update subscriptions set plan = ? where user_id = ?", plan, profile.id);

  insertAuditLog({
    adminId: adminProfile.id,
    adminEmail: adminProfile.email,
    action: "user.created",
    targetType: "user",
    targetId: profile.id,
    metadata: { email, plan, role },
  });

  return NextResponse.json({
    ok: true,
    password,
    user: { id: profile.id, email: profile.email },
  });
}
