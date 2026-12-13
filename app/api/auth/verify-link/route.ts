import { NextResponse, type NextRequest } from "next/server";
import { get, markEmailVerified, nowIso, sha256, touchLastLogin } from "@/lib/db";
import { createSession } from "@/lib/session";
import { getRequestIp, hashIp } from "@/lib/api-key";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Email-link verification endpoint (verification_method = "link"). */
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token") ?? "";
  const base = process.env.NEXT_PUBLIC_SITE_URL || request.nextUrl.origin;

  if (!token) {
    return NextResponse.redirect(new URL("/auth?error=invalid_link", base));
  }

  const row = get<{ id: string; role: string }>(
    `select id, role from profiles
     where verification_purpose = 'signup' and verification_code = ?
       and verification_expires > ?`,
    sha256(token),
    nowIso(),
  );

  if (!row) {
    return NextResponse.redirect(new URL("/auth?error=invalid_link", base));
  }

  markEmailVerified(row.id);

  const ipHash = hashIp(getRequestIp(request));
  await createSession(row.id, ipHash, request.headers.get("user-agent") ?? "");
  touchLastLogin(row.id);

  return NextResponse.redirect(new URL(row.role === "admin" ? "/admin" : "/dashboard", base));
}
