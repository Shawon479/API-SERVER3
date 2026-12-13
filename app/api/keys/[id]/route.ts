import { NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { findApiKeyById, run } from "@/lib/db";
import { nowIso } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const profile = await getCurrentProfile();
  if (!profile) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;

  const key = findApiKeyById(id);
  if (!key || key.user_id !== profile.id) {
    return NextResponse.json({ error: "Key not found." }, { status: 404 });
  }

  if (key.revoked_at) {
    return NextResponse.json({ success: true });
  }

  run("update api_keys set revoked_at = ? where id = ?", nowIso(), id);
  return NextResponse.json({ success: true });
}
