import "server-only";

import { cookies } from "next/headers";
import { createHash, randomBytes } from "node:crypto";

import {
  findSessionByToken,
  findValidSession,
  insertSession,
  revokeAllUserSessions,
  revokeSessionById,
} from "@/lib/db";
import type { Profile } from "@/lib/types";

export const SESSION_COOKIE = "shawon_session";
const REMEMBER_DAYS = 90;
const SHORT_DAYS = 1;

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function cookieOptions(maxAgeSeconds?: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    ...(maxAgeSeconds !== undefined ? { maxAge: maxAgeSeconds } : {}),
  };
}

/**
 * Create a session row + set the session cookie.
 * `remember` keeps the user signed in for 90 days; otherwise the cookie
 * lives for the browser session only (and the DB row expires after a day).
 */
export async function createSession(
  userId: string,
  ipHash: string,
  userAgent: string,
  remember = true,
): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const days = remember ? REMEMBER_DAYS : SHORT_DAYS;
  insertSession({ userId, tokenHash: hashToken(token), ipHash, userAgent, days });

  const store = await cookies();
  store.set(
    SESSION_COOKIE,
    token,
    remember ? cookieOptions(REMEMBER_DAYS * 86_400) : cookieOptions(),
  );
}

/** Resolve the signed-in profile from the session cookie, or null. */
export async function getSessionUser(): Promise<Profile | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return findValidSession(hashToken(token));
}

/** Current session row (id + user) for "keep this one" revocation logic. */
export async function getCurrentSession(): Promise<{
  id: string;
  user_id: string;
} | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return findSessionByToken(hashToken(token));
}

/** Destroy the current session and clear the cookie. */
export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    const session = findSessionByToken(hashToken(token));
    if (session) revokeSessionById(session.id);
  }
  store.set(SESSION_COOKIE, "", cookieOptions(0));
}

/** Revoke every session for a user (used after password resets). */
export async function revokeAllSessionsFor(userId: string): Promise<void> {
  revokeAllUserSessions(userId);
}

export { hashToken as hashSessionToken };
