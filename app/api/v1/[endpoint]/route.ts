import { NextResponse, type NextRequest } from "next/server";
import { getPlatformSettings } from "@/lib/auth";
import { API_MAP, canUseAdultApis } from "@/lib/catalog";
import {
  consumeDailyQuota,
  consumeRateLimits,
  findApiKeyById,
  findApiKeySecret,
  get,
  recordApiUsage,
} from "@/lib/db";
import {
  extractApiKey,
  getRequestIp,
  hashApiKey,
  hashIp,
  newRequestId,
} from "@/lib/api-key";
import { buildUpstreamRequest, getUpstreamConfig } from "@/lib/upstreams";
import { normalizeApiPayload } from "@/lib/sanitize";
import {
  createTempMailbox,
  decodeTempMailSession,
  encodeTempMailSession,
  fetchTempMailInbox,
  readTempMailMessage,
} from "@/lib/temp-mail";
import type { Profile } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, x-api-key, Authorization",
  "Access-Control-Expose-Headers":
    "x-request-id, x-ratelimit-limit, x-ratelimit-remaining, x-ratelimit-reset, x-quota-limit, x-quota-remaining, x-quota-used, x-latency-ms, x-credit",
};

type RateInfo = {
  limit?: number;
  remaining?: number;
  quotaLimit?: number;
  quotaRemaining?: number;
  quotaUsed?: number;
  retryAfter?: number;
};

function apiResponse(
  body: Record<string, unknown>,
  status: number,
  rate: RateInfo = {},
  requestId: string,
) {
  const headers: Record<string, string> = {
    ...CORS_HEADERS,
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store, max-age=0",
    "x-request-id": requestId,
  };

  if (rate.limit !== undefined) headers["x-ratelimit-limit"] = String(rate.limit);
  if (rate.remaining !== undefined) headers["x-ratelimit-remaining"] = String(rate.remaining);
  if (rate.quotaLimit !== undefined) headers["x-quota-limit"] = String(rate.quotaLimit);
  if (rate.quotaRemaining !== undefined) headers["x-quota-remaining"] = String(rate.quotaRemaining);
  if (rate.quotaUsed !== undefined) headers["x-quota-used"] = String(rate.quotaUsed);
  if (rate.retryAfter !== undefined) {
    headers["retry-after"] = String(rate.retryAfter);
    headers["x-ratelimit-reset"] = String(rate.retryAfter);
  }

  return NextResponse.json(body, { status, headers });
}

function apiError(
  requestId: string,
  code: string,
  message: string,
  status: number,
  rate: RateInfo = {},
) {
  return apiResponse(
    {
      success: false,
      credit: "Shawon",
      error: { code, message },
      request_id: requestId,
    },
    status,
    rate,
    requestId,
  );
}

function logUsage(input: {
  requestId: string;
  userId: string;
  keyId: string;
  endpoint: string;
  method: string;
  status: number;
  latency: number;
  ip: string;
  userAgent: string;
  errorCode: string | null;
}) {
  try {
    recordApiUsage({ ...input, ipHash: input.ip });
  } catch {
    // Logging must never break the API response.
  }
}

/** Bodies that are JSON, text or XML can be parsed and wrapped as JSON. */
function isTextualContentType(contentType: string) {
  const type = contentType.split(";")[0].trim().toLowerCase();
  if (!type) return true;
  return (
    type.startsWith("text/") ||
    type.includes("json") ||
    type.includes("xml") ||
    type.includes("javascript") ||
    type === "application/x-www-form-urlencoded"
  );
}

/** Some providers label PNG screenshots as image/jpeg; sniff the magic bytes. */
function detectImageType(bytes: Uint8Array): string | null {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return "image/png";
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (bytes.length >= 6 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) {
    return "image/gif";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

type TempMailContext = {
  requestId: string;
  endpoint: string;
  method: string;
  started: number;
  ipHash: string;
  userAgent: string;
  profile: Profile;
  keyId: string;
  rate: ReturnType<typeof consumeRateLimits>;
  quota: ReturnType<typeof consumeDailyQuota>;
  values: Record<string, string>;
};

/**
 * The temp-mail endpoint is stateful (create → inbox → read), so it cannot be
 * modelled as a single upstream URL. It still uses the same auth, quota and
 * rate-limit pipeline as every other endpoint.
 */
async function handleTempMail(context: TempMailContext) {
  const action = (context.values.action || "create").trim().toLowerCase();
  const rate: RateInfo = {
    limit: context.profile.rate_limit_per_min,
    remaining: context.rate.userRemaining,
    quotaLimit: context.profile.daily_limit,
    quotaRemaining: context.quota.remaining,
    quotaUsed: context.quota.used,
  };

  const finish = (payload: Record<string, unknown>) => {
    logUsage({
      requestId: context.requestId,
      userId: context.profile.id,
      keyId: context.keyId,
      endpoint: context.endpoint,
      method: context.method,
      status: 200,
      latency: Date.now() - context.started,
      ip: context.ipHash,
      userAgent: context.userAgent,
      errorCode: null,
    });
    return apiResponse(
      normalizeApiPayload(payload) as Record<string, unknown>,
      200,
      rate,
      context.requestId,
    );
  };

  try {
    if (action === "create") {
      const session = await createTempMailbox();
      return finish({
        success: true,
        provider: session.provider,
        email: session.email,
        session: encodeTempMailSession(session),
      });
    }

    if (action !== "inbox" && action !== "read") {
      return apiError(
        context.requestId,
        "invalid_action",
        'The "action" parameter must be create, inbox or read.',
        400,
        rate,
      );
    }

    const session = context.values.session
      ? decodeTempMailSession(context.values.session)
      : null;

    if (!session) {
      return apiError(
        context.requestId,
        "invalid_session",
        "Pass the session token returned by action=create.",
        400,
        rate,
      );
    }

    if (action === "inbox") {
      const messages = await fetchTempMailInbox(session);
      return finish({
        success: true,
        provider: session.provider,
        email: session.email,
        count: messages.length,
        messages,
      });
    }

    const messageId = (context.values.message_id || "").trim();
    if (!messageId) {
      return apiError(
        context.requestId,
        "missing_parameter",
        'The "message_id" parameter is required for action=read.',
        400,
        rate,
      );
    }

    const message = await readTempMailMessage(session, messageId);
    return finish({
      success: true,
      provider: session.provider,
      email: session.email,
      message,
    });
  } catch {
    logUsage({
      requestId: context.requestId,
      userId: context.profile.id,
      keyId: context.keyId,
      endpoint: context.endpoint,
      method: context.method,
      status: 502,
      latency: Date.now() - context.started,
      ip: context.ipHash,
      userAgent: context.userAgent,
      errorCode: "temp_mail_error",
    });
    return apiError(
      context.requestId,
      "temp_mail_error",
      "The temporary mail provider could not complete this request. Try again.",
      502,
      rate,
    );
  }
}

function validateValues(
  endpoint: string,
  params: Array<{ name: string; type: string; required: boolean }>,
  values: Record<string, string>,
):
  | { ok: true; values: Record<string, string> }
  | { ok: false; code: string; message: string } {
  const clean: Record<string, string> = {};

  for (const param of params) {
    const value = String(values[param.name] ?? "").trim();

    if (!value) {
      if (param.required) {
        return {
          ok: false,
          code: "missing_parameter",
          message: `The "${param.name}" parameter is required.`,
        };
      }
      continue;
    }

    if (param.type === "url") {
      if (value.length > 2048) {
        return { ok: false, code: "invalid_url", message: "The URL is too long." };
      }
      try {
        const parsed = new URL(value);
        if (!["http:", "https:"].includes(parsed.protocol)) {
          return {
            ok: false,
            code: "invalid_url",
            message: "Only http and https URLs are supported.",
          };
        }
      } catch {
        return { ok: false, code: "invalid_url", message: "Provide a valid URL." };
      }
    }

    if (param.type === "number") {
      const number = Number(value);
      if (!Number.isFinite(number) || number < 1 || number > 1440) {
        return {
          ok: false,
          code: "invalid_parameter",
          message: `"${param.name}" must be a number between 1 and 1440.`,
        };
      }
      clean[param.name] = String(Math.round(number));
      continue;
    }

    if (value.length > 4000) {
      return {
        ok: false,
        code: "input_too_long",
        message: "Text inputs are limited to 4,000 characters.",
      };
    }

    if (param.name === "custom_name" && !/^[A-Za-z0-9_-]{1,64}$/.test(value)) {
      return {
        ok: false,
        code: "invalid_parameter",
        message: "Custom names can use letters, numbers, dashes and underscores only.",
      };
    }

    clean[param.name] = value;
  }

  if (endpoint === "instagram-profile") {
    const username = (clean.username ?? "").replace(/^@/, "");
    if (!/^[A-Za-z0-9._]{1,64}$/.test(username)) {
      return {
        ok: false,
        code: "invalid_username",
        message: "Provide a valid Instagram username.",
      };
    }
    clean.username = username;
  }

  return { ok: true, values: clean };
}

function readValues(
  params: Array<{ name: string }>,
  request: NextRequest,
  body: Record<string, unknown> | null,
) {
  const values: Record<string, string> = {};
  for (const param of params) {
    const fromBody = body?.[param.name];
    const value =
      typeof fromBody === "string" || typeof fromBody === "number"
        ? String(fromBody)
        : (request.nextUrl.searchParams.get(param.name) ?? "");
    values[param.name] = value;
  }
  return values;
}

async function handleRequest(
  request: NextRequest,
  endpoint: string,
  body: Record<string, unknown> | null,
) {
  const requestId = newRequestId();
  const method = request.method.toUpperCase();
  const started = Date.now();
  const ipHash = hashIp(getRequestIp(request));
  const userAgent = request.headers.get("user-agent") ?? "";

  const catalog = API_MAP[endpoint];
  if (!catalog) {
    return apiError(requestId, "unknown_endpoint", "This API endpoint does not exist.", 404);
  }

  const providedKey = extractApiKey(request);
  if (!providedKey) {
    return apiError(
      requestId,
      "missing_api_key",
      "Include your API key in the x-api-key header.",
      401,
    );
  }

  const keyHash = hashApiKey(providedKey);
  const secret = findApiKeySecret(keyHash);

  if (!secret) {
    return apiError(requestId, "invalid_api_key", "The API key is invalid.", 401);
  }

  const key = findApiKeyById(secret.key_id);

  if (!key || key.revoked_at) {
    return apiError(requestId, "invalid_api_key", "The API key is invalid or revoked.", 401);
  }

  const profile = get<Profile>(
    "select id, status, plan, role, daily_limit, rate_limit_per_min, email_verified, adult_access from profiles where id = ?",
    key.user_id,
  );

  if (!profile) {
    return apiError(requestId, "invalid_api_key", "The API key is invalid.", 401);
  }

  if (profile.status !== "active") {
    const message =
      profile.status === "suspended"
        ? "This account is suspended. Contact support."
        : "This account has a billing issue. Contact support.";
    return apiError(requestId, "account_inactive", message, 403);
  }

  const settings = await getPlatformSettings();
  if (settings.maintenance_mode) {
    return apiError(
      requestId,
      "maintenance",
      "The API is temporarily in maintenance mode. Try again shortly.",
      503,
    );
  }

  if (catalog.adult) {
    if (!settings.adult_enabled) {
      return apiError(
        requestId,
        "adult_apis_disabled",
        "18+ endpoints are disabled on this platform.",
        503,
      );
    }
    if (!canUseAdultApis(profile)) {
      return apiError(
        requestId,
        "adult_access_required",
        "This endpoint requires 18+ access. Contact the platform to enable it.",
        403,
      );
    }
  }

  const apiSetting = get<{ enabled: number; per_minute_limit: number }>(
    "select enabled, per_minute_limit from api_settings where slug = ?",
    endpoint,
  );

  if (apiSetting && !apiSetting.enabled) {
    return apiError(requestId, "endpoint_disabled", "This API endpoint is temporarily disabled.", 503);
  }

  const validation = validateValues(
    endpoint,
    catalog.params,
    readValues(catalog.params, request, body),
  );
  if (!validation.ok) {
    logUsage({
      requestId,
      userId: profile.id,
      keyId: key.id,
      endpoint,
      method,
      status: 400,
      latency: Date.now() - started,
      ip: ipHash,
      userAgent,
      errorCode: validation.code,
    });
    return apiError(requestId, validation.code, validation.message, 400, {
      limit: profile.rate_limit_per_min,
    });
  }

  const endpointLimit = apiSetting?.per_minute_limit ?? settings.global_api_rpm;

  const rate = consumeRateLimits({
    userId: profile.id,
    endpoint,
    ipHash,
    userLimit: profile.rate_limit_per_min,
    endpointLimit,
    globalLimit: settings.global_api_rpm,
    ipLimit: settings.global_ip_rpm,
  });

  if (!rate.allowed) {
    logUsage({
      requestId,
      userId: profile.id,
      keyId: key.id,
      endpoint,
      method,
      status: 429,
      latency: Date.now() - started,
      ip: ipHash,
      userAgent,
      errorCode: `rate_limit_${rate.reason ?? "user"}`,
    });
    return apiError(
      requestId,
      "rate_limit_exceeded",
      rate.reason === "global"
        ? "The gateway is receiving too many requests. Try again in a moment."
        : "Too many requests. Slow down and try again shortly.",
      429,
      {
        limit: profile.rate_limit_per_min,
        remaining: rate.userRemaining,
        retryAfter: rate.retryAfter,
      },
    );
  }

  const quota = consumeDailyQuota(profile.id, profile.daily_limit);

  if (!quota.allowed) {
    const resetAt = new Date(quota.resetAt).getTime();
    logUsage({
      requestId,
      userId: profile.id,
      keyId: key.id,
      endpoint,
      method,
      status: 429,
      latency: Date.now() - started,
      ip: ipHash,
      userAgent,
      errorCode: "daily_quota_exceeded",
    });
    return apiError(
      requestId,
      "daily_quota_exceeded",
      `Daily quota reached. It resets at ${new Date(quota.resetAt).toISOString()}.`,
      429,
      {
        limit: profile.rate_limit_per_min,
        remaining: rate.userRemaining,
        quotaLimit: profile.daily_limit,
        quotaRemaining: 0,
        quotaUsed: quota.used,
        retryAfter: Math.max(1, Math.ceil((resetAt - Date.now()) / 1000)),
      },
    );
  }

  if (endpoint === "temp-mail") {
    return handleTempMail({
      requestId,
      endpoint,
      method,
      started,
      ipHash,
      userAgent,
      profile,
      keyId: key.id,
      rate,
      quota,
      values: validation.values,
    });
  }

  const upstream = getUpstreamConfig(endpoint);
  if (!upstream?.url) {
    logUsage({
      requestId,
      userId: profile.id,
      keyId: key.id,
      endpoint,
      method,
      status: 503,
      latency: Date.now() - started,
      ip: ipHash,
      userAgent,
      errorCode: "upstream_not_configured",
    });
    return apiError(requestId, "endpoint_unavailable", "This endpoint is not available right now.", 503, {
      limit: profile.rate_limit_per_min,
      remaining: rate.userRemaining,
      quotaLimit: profile.daily_limit,
      quotaRemaining: quota.remaining,
      quotaUsed: quota.used,
    });
  }

  let target;
  try {
    target = buildUpstreamRequest(upstream, validation.values);
  } catch {
    logUsage({
      requestId,
      userId: profile.id,
      keyId: key.id,
      endpoint,
      method,
      status: 503,
      latency: Date.now() - started,
      ip: ipHash,
      userAgent,
      errorCode: "upstream_not_configured",
    });
    return apiError(requestId, "endpoint_unavailable", "This endpoint is not available right now.", 503);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), upstream.timeoutMs);
  const upstreamStarted = Date.now();

  // Forward range requests so clients can seek/partially load media.
  const range = request.headers.get("range");
  if (range) target.headers.Range = range;

  try {
    const response = await fetch(target.url, {
      method: target.method,
      headers: target.headers,
      body: target.body,
      signal: controller.signal,
      cache: "no-store",
    });

    const contentType = response.headers.get("content-type") ?? "";

    if (!response.ok) {
      const latency = Date.now() - upstreamStarted;
      logUsage({
        requestId,
        userId: profile.id,
        keyId: key.id,
        endpoint,
        method,
        status: 502,
        latency,
        ip: ipHash,
        userAgent,
        errorCode: `upstream_${response.status}`,
      });
      return apiError(
        requestId,
        "upstream_error",
        "The provider could not complete this request. Try again.",
        502,
        {
          limit: profile.rate_limit_per_min,
          remaining: rate.userRemaining,
          quotaLimit: profile.daily_limit,
          quotaRemaining: quota.remaining,
          quotaUsed: quota.used,
        },
      );
    }

    /*
     * Screenshot, random-image and random-video providers stream raw bytes
     * (image/jpeg, video/mp4) instead of JSON. Reading those as text corrupts
     * the payload, so non-textual responses are proxied through untouched.
     */
    if (!isTextualContentType(contentType)) {
      let body: BodyInit | null = response.body;
      let resolvedType = contentType || "application/octet-stream";

      // Small image bodies are buffered so we can correct mislabeled types.
      if (contentType.startsWith("image/")) {
        const buffer = await response.arrayBuffer();
        const detected = detectImageType(new Uint8Array(buffer));
        if (detected) resolvedType = detected;
        body = buffer;
      }

      const latency = Date.now() - upstreamStarted;

      const mediaHeaders: Record<string, string> = {
        ...CORS_HEADERS,
        "Content-Type": resolvedType,
        "Cache-Control": "no-store, max-age=0",
        "x-request-id": requestId,
        "x-latency-ms": String(latency),
        "x-credit": "Shawon",
        "x-ratelimit-limit": String(profile.rate_limit_per_min),
        "x-ratelimit-remaining": String(rate.userRemaining),
        "x-quota-limit": String(profile.daily_limit),
        "x-quota-remaining": String(quota.remaining),
        "x-quota-used": String(quota.used),
      };

      for (const name of [
        "content-range",
        "accept-ranges",
        "content-disposition",
        "etag",
        "last-modified",
      ]) {
        const value = response.headers.get(name);
        if (value) mediaHeaders[name] = value;
      }

      logUsage({
        requestId,
        userId: profile.id,
        keyId: key.id,
        endpoint,
        method,
        status: 200,
        latency,
        ip: ipHash,
        userAgent,
        errorCode: null,
      });

      return new NextResponse(body, {
        status: response.status,
        headers: mediaHeaders,
      });
    }

    const raw = await response.text();
    const latency = Date.now() - upstreamStarted;

    let payload: unknown = raw;
    try {
      payload = JSON.parse(raw);
    } catch {
      payload = raw;
    }

    const normalized = normalizeApiPayload(payload);

    logUsage({
      requestId,
      userId: profile.id,
      keyId: key.id,
      endpoint,
      method,
      status: 200,
      latency,
      ip: ipHash,
      userAgent,
      errorCode: null,
    });

    const responseHeaders: Record<string, string> = {
      ...CORS_HEADERS,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, max-age=0",
      "x-request-id": requestId,
      "x-latency-ms": String(latency),
      "x-ratelimit-limit": String(profile.rate_limit_per_min),
      "x-ratelimit-remaining": String(rate.userRemaining),
      "x-quota-limit": String(profile.daily_limit),
      "x-quota-remaining": String(quota.remaining),
      "x-quota-used": String(quota.used),
    };

    return NextResponse.json(normalized, { status: 200, headers: responseHeaders });
  } catch (error) {
    const isAbort = error instanceof Error && error.name === "AbortError";
    logUsage({
      requestId,
      userId: profile.id,
      keyId: key.id,
      endpoint,
      method,
      status: isAbort ? 504 : 502,
      latency: Date.now() - upstreamStarted,
      ip: ipHash,
      userAgent,
      errorCode: isAbort ? "upstream_timeout" : "upstream_network_error",
    });
    return apiError(
      requestId,
      isAbort ? "upstream_timeout" : "upstream_unavailable",
      "The provider took too long or is unavailable. Try again.",
      isAbort ? 504 : 502,
      {
        limit: profile.rate_limit_per_min,
        remaining: rate.userRemaining,
        quotaLimit: profile.daily_limit,
        quotaRemaining: quota.remaining,
        quotaUsed: quota.used,
      },
    );
  } finally {
    clearTimeout(timeout);
  }
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ endpoint: string }> },
) {
  const { endpoint } = await context.params;
  return handleRequest(request, endpoint, null);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ endpoint: string }> },
) {
  const { endpoint } = await context.params;
  let body: Record<string, unknown> | null = null;

  try {
    const contentType = request.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      const parsed = await request.json();
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        body = parsed as Record<string, unknown>;
      }
    }
  } catch {
    body = null;
  }

  return handleRequest(request, endpoint, body);
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      ...CORS_HEADERS,
      "Access-Control-Max-Age": "86400",
    },
  });
}
