import "server-only";

import { createHash, randomUUID } from "crypto";

const KEY_ALPHABET =
  "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

function secureString(length: number) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let output = "";
  for (let i = 0; i < length; i++) {
    output += KEY_ALPHABET[bytes[i] % KEY_ALPHABET.length];
  }
  return output;
}

export function generateApiKey() {
  const secret = secureString(36);
  const key = `sk_live_${secret}`;
  return {
    key,
    prefix: key.slice(0, 14),
    lastFour: key.slice(-4),
    hash: hashApiKey(key),
  };
}

export function hashApiKey(key: string) {
  return createHash("sha256").update(key.trim()).digest("hex");
}

export function hashIp(ip: string) {
  const salt = process.env.IP_HASH_SALT ?? "shawon-api-ip";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 24);
}

export function getRequestIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return (
    request.headers.get("x-real-ip") ??
    request.headers.get("cf-connecting-ip") ??
    "unknown"
  );
}

export function extractApiKey(request: Request) {
  const direct = request.headers.get("x-api-key");
  if (direct?.trim()) return direct.trim();

  const authorization = request.headers.get("authorization");
  if (authorization?.toLowerCase().startsWith("bearer ")) {
    return authorization.slice(7).trim();
  }

  return "";
}

export function newRequestId() {
  return randomUUID();
}

export function maskedKey(prefix: string, lastFour: string) {
  return `${prefix}••••••••${lastFour}`;
}
