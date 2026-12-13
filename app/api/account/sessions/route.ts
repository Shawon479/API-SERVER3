import { NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { revokeOtherUserSessions } from "@/lib/db";
import { getCurrentSession } from "@/lib/session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Sign out every other device for the current user. */
export async function POST() {
  const profile = await getCurrentProfile();
  if (!profile) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const session = await getCurrentSession();
  if (session) revokeOtherUserSessions(profile.id, session.id);

  return NextResponse.json({ ok: true, message: "All other devices were signed out." });
}
