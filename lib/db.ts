import "server-only";

import { createHash, randomBytes, randomInt } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { hashPassword } from "@/lib/password";
import type {
  AdminAuditLog,
  ApiKeyRow,
  ApiSetting,
  BillingRequest,
  Invoice,
  PlatformSettings,
  PlanRow,
  Profile,
  Subscription,
  UsageLog,
} from "@/lib/types";

/* ------------------------------------------------------------------ */
/* Connection â€” Node's built-in SQLite (no native dependencies)        */
/* ------------------------------------------------------------------ */

// The database always lives inside the project folder â€” no external or
// persistent-disk path configuration.
export const DB_PATH = path.join(process.cwd(), "data", "shawon.db");

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

export const db = new DatabaseSync(DB_PATH);
db.exec("pragma busy_timeout = 30000");
db.exec("pragma journal_mode = WAL");
db.exec("pragma synchronous = NORMAL");
db.exec("pragma foreign_keys = ON");

export function getSqlitePath() {
  return DB_PATH;
}

/** Run a set of writes atomically. */
export function tx<T>(fn: () => T): T {
  db.exec("begin");
  try {
    const result = fn();
    db.exec("commit");
    return result;
  } catch (error) {
    try {
      db.exec("rollback");
    } catch {
      // already rolled back
    }
    throw error;
  }
}

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

export function nowIso() {
  return new Date().toISOString();
}

export function todayUtc() {
  return new Date().toISOString().slice(0, 10);
}

export function newId() {
  return randomBytes(16).toString("hex");
}

export function randomToken(bytes = 24) {
  return randomBytes(bytes).toString("base64url");
}

export function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export function isoDaysFromNow(days: number) {
  return new Date(Date.now() + days * 86_400_000).toISOString();
}

export function isoMinutesFromNow(minutes: number) {
  return new Date(Date.now() + minutes * 60_000).toISOString();
}

export function placeholders(count: number) {
  return Array.from({ length: count }, () => "?").join(", ");
}

type SqlRow = Record<string, any>;

export type SqlParam = string | number | bigint | null;

export function get<T = SqlRow>(sql: string, ...params: SqlParam[]): T | null {
  return (db.prepare(sql).get(...params) as T | undefined) ?? null;
}

export function all<T = SqlRow>(sql: string, ...params: SqlParam[]): T[] {
  return db.prepare(sql).all(...params) as T[];
}

export function run(sql: string, ...params: SqlParam[]) {
  return db.prepare(sql).run(...params);
}

function bool(value: unknown) {
  return value === 1 || value === true;
}

/* ------------------------------------------------------------------ */
/* Schema                                                              */
/* ------------------------------------------------------------------ */

db.exec(`
  create table if not exists profiles (
    id text primary key,
    email text not null unique,
    full_name text,
    company text,
    billing_email text,
    role text not null default 'user' check (role in ('user', 'admin')),
    plan text not null default 'free',
    status text not null default 'active' check (status in ('active', 'suspended', 'past_due')),
    daily_limit integer not null default 200 check (daily_limit >= 0),
    rate_limit_per_min integer not null default 30 check (rate_limit_per_min >= 0),
    adult_access integer not null default 0,
    password_hash text,
    email_verified integer not null default 0,
    verification_code text,
    verification_expires text,
    verification_purpose text,
    verification_sent_at text,
    failed_login_attempts integer not null default 0,
    locked_until text,
    last_login_at text,
    created_at text not null,
    updated_at text not null,
    last_seen_at text
  );

  create table if not exists subscriptions (
    id text primary key,
    user_id text not null unique references profiles (id) on delete cascade,
    plan text not null default 'free',
    status text not null default 'active',
    price_cents integer not null default 0,
    billing_cycle text not null default 'monthly' check (billing_cycle in ('monthly', 'yearly')),
    current_period_start text,
    current_period_end text,
    cancel_at_period_end integer not null default 0,
    created_at text not null,
    updated_at text not null
  );

  create table if not exists sessions (
    id text primary key,
    user_id text not null references profiles (id) on delete cascade,
    token_hash text not null unique,
    created_at text not null,
    expires_at text not null,
    ip_hash text,
    user_agent text,
    revoked_at text
  );

  create table if not exists api_keys (
    id text primary key,
    user_id text not null references profiles (id) on delete cascade,
    name text not null,
    key_prefix text not null,
    last_four text not null,
    created_at text not null,
    last_used_at text,
    revoked_at text
  );

  create table if not exists api_key_secrets (
    key_id text primary key references api_keys (id) on delete cascade,
    key_hash text not null unique,
    created_at text not null
  );

  create table if not exists api_settings (
    slug text primary key,
    name text not null,
    category text not null,
    description text not null default '',
    enabled integer not null default 1,
    per_minute_limit integer not null default 60 check (per_minute_limit >= 0),
    display_order integer not null default 0,
    updated_at text not null
  );

  create table if not exists platform_settings (
    id integer primary key check (id = 1),
    default_daily_limit integer not null default 200 check (default_daily_limit >= 0),
    default_rate_limit_per_min integer not null default 30 check (default_rate_limit_per_min >= 0),
    global_api_rpm integer not null default 600 check (global_api_rpm >= 0),
    global_ip_rpm integer not null default 120 check (global_ip_rpm >= 0),
    maintenance_mode integer not null default 0,
    signup_enabled integer not null default 1,
    adult_enabled integer not null default 1,
    announcement text not null default '',
    support_email text not null default 'support@shawonapi.com',
    smtp_host text not null default '',
    smtp_port integer not null default 587,
    smtp_secure integer not null default 0,
    smtp_user text not null default '',
    smtp_pass text not null default '',
    smtp_from_name text not null default 'Shawon API',
    smtp_from_email text not null default '',
    mail_verification_enabled integer not null default 1,
    verification_method text not null default 'otp' check (verification_method in ('otp', 'link')),
    updated_at text not null
  );

  create table if not exists plans (
    id text primary key,
    name text not null,
    price_cents integer not null default 0,
    daily_requests integer not null default 200,
    rate_limit_per_min integer not null default 30,
    description text not null default '',
    features text not null default '[]',
    active integer not null default 1,
    display_order integer not null default 0,
    created_at text not null
  );

  create table if not exists usage_logs (
    id integer primary key autoincrement,
    request_id text not null,
    user_id text not null references profiles (id) on delete cascade,
    key_id text references api_keys (id) on delete set null,
    endpoint text not null,
    method text not null default 'GET',
    status_code integer not null,
    latency_ms integer not null default 0,
    ip_hash text,
    user_agent text,
    error_code text,
    created_at text not null
  );

  create table if not exists usage_daily (
    user_id text not null references profiles (id) on delete cascade,
    day text not null,
    endpoint text not null,
    request_count integer not null default 0,
    error_count integer not null default 0,
    total_latency_ms integer not null default 0,
    primary key (user_id, day, endpoint)
  );

  create table if not exists quota_counters (
    user_id text not null references profiles (id) on delete cascade,
    day text not null,
    request_count integer not null default 0,
    primary key (user_id, day)
  );

  create table if not exists rate_limit_buckets (
    bucket_key text primary key,
    window_start integer not null,
    count integer not null default 0
  );

  create table if not exists invoices (
    id text primary key,
    number text not null unique,
    user_id text not null references profiles (id) on delete cascade,
    amount_cents integer not null default 0,
    currency text not null default 'usd',
    status text not null default 'paid' check (status in ('paid', 'open', 'void', 'refunded')),
    plan text,
    description text not null default '',
    period_start text,
    period_end text,
    created_at text not null,
    paid_at text
  );

  create table if not exists billing_requests (
    id text primary key,
    user_id text not null references profiles (id) on delete cascade,
    requested_plan text not null,
    message text not null default '',
    status text not null default 'pending' check (status in ('pending', 'contacted', 'approved', 'declined')),
    created_at text not null,
    resolved_at text
  );

  create table if not exists admin_audit_logs (
    id integer primary key autoincrement,
    admin_id text references profiles (id) on delete set null,
    admin_email text not null,
    action text not null,
    target_type text,
    target_id text,
    metadata text not null default '{}',
    created_at text not null
  );

  create index if not exists idx_api_keys_user on api_keys (user_id);
  create index if not exists idx_usage_logs_user_created on usage_logs (user_id, created_at desc);
  create index if not exists idx_usage_logs_created on usage_logs (created_at desc);
  create index if not exists idx_usage_logs_endpoint on usage_logs (endpoint, created_at desc);
  create index if not exists idx_usage_logs_status on usage_logs (status_code, created_at desc);
  create index if not exists idx_usage_daily_day on usage_daily (day);
  create index if not exists idx_invoices_user on invoices (user_id, created_at desc);
  create index if not exists idx_billing_requests_status on billing_requests (status, created_at desc);
  create index if not exists idx_audit_created on admin_audit_logs (created_at desc);
  create index if not exists idx_sessions_user on sessions (user_id);
  create index if not exists idx_sessions_expiry on sessions (expires_at);
`);

/* Migrations for databases created by earlier versions. */
function addColumnIfMissing(table: string, definition: string) {
  const name = definition.trim().split(/\s+/)[0];
  try {
    const cols = all(`pragma table_info(${table})`) as Array<{ name: string }>;
    if (cols.some((column) => column.name === name)) return;
    db.exec(`alter table ${table} add column ${definition}`);
  } catch {
    // "duplicate column name" can happen when parallel build workers migrate
    // the same database file at once â€” the column existing is the goal.
  }
}

addColumnIfMissing("profiles", "password_hash text");
addColumnIfMissing("profiles", "email_verified integer not null default 0");
addColumnIfMissing("profiles", "verification_code text");
addColumnIfMissing("profiles", "verification_expires text");
addColumnIfMissing("profiles", "verification_purpose text");
addColumnIfMissing("profiles", "verification_sent_at text");
addColumnIfMissing("profiles", "failed_login_attempts integer not null default 0");
addColumnIfMissing("profiles", "locked_until text");
addColumnIfMissing("profiles", "last_login_at text");
addColumnIfMissing("profiles", "adult_access integer not null default 0");
addColumnIfMissing("platform_settings", "smtp_host text not null default ''");
addColumnIfMissing("platform_settings", "smtp_port integer not null default 587");
addColumnIfMissing("platform_settings", "smtp_secure integer not null default 0");
addColumnIfMissing("platform_settings", "smtp_user text not null default ''");
addColumnIfMissing("platform_settings", "smtp_pass text not null default ''");
addColumnIfMissing("platform_settings", "smtp_from_name text not null default 'Shawon API'");
addColumnIfMissing("platform_settings", "smtp_from_email text not null default ''");
addColumnIfMissing("platform_settings", "mail_verification_enabled integer not null default 0");
addColumnIfMissing(
  "platform_settings",
  "verification_method text not null default 'otp' check (verification_method in ('otp', 'link'))",
);
addColumnIfMissing("platform_settings", "adult_enabled integer not null default 1");

/* ------------------------------------------------------------------ */
/* Seeds                                                               */
/* ------------------------------------------------------------------ */

run(
  `insert or ignore into platform_settings
    (id, default_daily_limit, default_rate_limit_per_min, global_api_rpm, global_ip_rpm,
     maintenance_mode, signup_enabled, adult_enabled, announcement, support_email, updated_at)
   values (1, 200, 30, 600, 120, 0, 1, 1, '', 'support@shawonapi.com', ?)`,
  nowIso(),
);

/* Email delivery is intentionally disabled until a provider (Resend) is added.
   Clear any credentials left over from earlier SMTP builds â€” but only when
   something actually needs clearing, so parallel build workers do not all
   write to the database at once. */
const mailState = get<{
  mail_verification_enabled: number;
  smtp_host: string;
  smtp_user: string;
  smtp_pass: string;
}>(
  "select mail_verification_enabled, smtp_host, smtp_user, smtp_pass from platform_settings where id = 1",
);

if (
  mailState &&
  (mailState.mail_verification_enabled !== 0 ||
    mailState.smtp_host ||
    mailState.smtp_user ||
    mailState.smtp_pass)
) {
  run(
    `update platform_settings set
       mail_verification_enabled = 0,
       smtp_host = '', smtp_user = '', smtp_pass = '',
       updated_at = ?
     where id = 1`,
    nowIso(),
  );
}

const planSeed = db.prepare(
  `insert or ignore into plans
    (id, name, price_cents, daily_requests, rate_limit_per_min, description, features, active, display_order, created_at)
   values (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
);
planSeed.run("free", "Free", 0, 200, 30, "Everything you need to start building.", JSON.stringify(["200 requests / day", "All standard APIs", "Multiple API keys", "Community support"]), 1, nowIso());
planSeed.run("starter", "Starter", 900, 5000, 60, "For side projects that are picking up.", JSON.stringify(["5,000 requests / day", "All standard APIs", "Higher rate limits", "Email support"]), 2, nowIso());
planSeed.run("pro", "Pro", 2900, 25000, 150, "For production applications at scale.", JSON.stringify(["25,000 requests / day", "Priority routing", "150 req / min", "Priority support"]), 3, nowIso());
planSeed.run("scale", "Scale", 9900, 100000, 400, "Maximum throughput for high-volume teams.", JSON.stringify(["100,000 requests / day", "Dedicated capacity", "400 req / min", "Dedicated support"]), 4, nowIso());

/* The 18+ catalog is no longer a subscription plan â€” it is a standalone
   permission. Migrate anyone who was on the old "adult" plan: they keep
   their limits and gain the 18+ permission, and their billing plan becomes
   the regular paid tier. */
run(
  `update profiles set adult_access = 1
   where plan = 'adult' and adult_access = 0`,
);
run("update profiles set plan = 'pro' where plan = 'adult'");
run("update subscriptions set plan = 'pro' where plan = 'adult'");
run("delete from plans where id = 'adult'");

const apiSeed = db.prepare(
  `insert or ignore into api_settings
    (slug, name, category, description, enabled, per_minute_limit, display_order, updated_at)
   values (?, ?, ?, ?, 1, ?, ?, ?)`,
);
apiSeed.run("chatgpt-4o", "ChatGPT 4o", "ai", "OpenAI's fast, capable GPT-4o model.", 60, 1, nowIso());

/* Only ChatGPT 4o remains in the AI category. Retired models from earlier
   builds are removed from the catalog so they cannot be re-enabled or shown. */
run(
  `delete from api_settings
   where slug in (
     'deepseek-v4-1-flash', 'glm-5-3', 'glm-5-3-flash', 'qwen-3-8-flash',
     'laguna-xs-2-1', 'nemotron-3-5-super-vl-120b-a12b', 'nemotron-3-ultra-550b-a55b'
   )`,
);

apiSeed.run("instagram-profile", "Instagram Profile Info", "social", "Public profile metadata, followers and bio.", 30, 6, nowIso());

apiSeed.run("youtube-search", "YouTube Search", "search", "Search YouTube videos by keyword.", 40, 10, nowIso());
apiSeed.run("pinterest-search", "Pinterest Search", "search", "Search Pinterest pins by keyword.", 40, 11, nowIso());

apiSeed.run("media-downloader", "Universal Media Downloader", "media", "Extract downloadable media from popular platforms.", 30, 20, nowIso());
apiSeed.run("youtube-download", "YouTube Downloader", "media", "Resolve YouTube links into video and audio streams.", 30, 25, nowIso());
apiSeed.run("tiktok-download", "TikTok Downloader", "media", "Download TikTok videos without a watermark.", 30, 21, nowIso());
apiSeed.run("spotify-download", "Spotify Downloader", "media", "Resolve Spotify tracks into media links.", 30, 22, nowIso());
apiSeed.run("instagram-download", "Instagram Downloader", "media", "Download public Instagram reels and posts.", 30, 23, nowIso());
apiSeed.run("facebook-download", "Facebook Downloader", "media", "Download public Facebook videos and reels.", 30, 24, nowIso());

apiSeed.run("url-shortener", "URL Shortener", "tools", "Create short links with custom names.", 60, 30, nowIso());
apiSeed.run("website-screenshot", "Website Screenshot", "tools", "Capture screenshots of any public website.", 30, 31, nowIso());
apiSeed.run("uptime-robot", "Uptime Monitor", "tools", "Create uptime monitors for any URL.", 20, 32, nowIso());
apiSeed.run("temp-mail", "Temp Mail", "tools", "Disposable inboxes via Mail.tm with Guerrilla Mail fallback.", 30, 33, nowIso());

apiSeed.run("xnxx-search", "XNXX Search", "adult", "Search XNXX results (requires 18+ access).", 20, 40, nowIso());
apiSeed.run("xnxx-download", "XNXX Download", "adult", "Resolve XNXX video links (requires 18+ access).", 20, 41, nowIso());
apiSeed.run("xvideos-search", "XVideos Search", "adult", "Search XVideos results (requires 18+ access).", 20, 42, nowIso());
apiSeed.run("xvideos-download", "XVideos Download", "adult", "Resolve XVideos links (requires 18+ access).", 20, 43, nowIso());
apiSeed.run("random-nsfw-video", "Random NSFW Video", "adult", "Random adult video (requires 18+ access).", 10, 44, nowIso());
apiSeed.run("random-nsfw-image", "Random NSFW Image", "adult", "Random adult image (requires 18+ access).", 10, 45, nowIso());

/* Seed the platform administrator â€” credentials live in SQLite. */
const ADMIN_EMAIL = "shawonxdev@gmail.com";
db.exec("begin immediate");
try {
  if (!get("select id from profiles where lower(email) = ?", ADMIN_EMAIL)) {
    const now = nowIso();
    const adminId = newId();
    run(
      `insert into profiles
        (id, email, full_name, role, plan, status, daily_limit, rate_limit_per_min,
         password_hash, email_verified, created_at, updated_at)
       values (?, ?, 'Shawon Admin', 'admin', 'free', 'active', 200, 30, ?, 1, ?, ?)`,
      adminId,
      ADMIN_EMAIL,
      hashPassword("Shawon2810"),
      now,
      now,
    );
    run(
      `insert into subscriptions
        (id, user_id, plan, status, price_cents, billing_cycle, current_period_start, current_period_end, cancel_at_period_end, created_at, updated_at)
       values (?, ?, 'free', 'active', 0, 'monthly', ?, ?, 0, ?, ?)`,
      newId(),
      adminId,
      now,
      isoDaysFromNow(30),
      now,
      now,
    );
  }
  db.exec("commit");
} catch {
  // A parallel worker seeded the admin first â€” that is the goal.
  try {
    db.exec("rollback");
  } catch {
    // transaction already closed
  }
}

/* ------------------------------------------------------------------ */
/* Row mappers                                                         */
/* ------------------------------------------------------------------ */

export function mapProfile(row: SqlRow): Profile {
  return {
    id: row.id,
    email: row.email,
    full_name: row.full_name ?? null,
    company: row.company ?? null,
    billing_email: row.billing_email ?? null,
    role: row.role as Profile["role"],
    plan: row.plan,
    status: row.status as Profile["status"],
    daily_limit: row.daily_limit,
    rate_limit_per_min: row.rate_limit_per_min,
    email_verified: bool(row.email_verified),
    adult_access: bool(row.adult_access),
    last_login_at: row.last_login_at ?? null,
    created_at: row.created_at,
    updated_at: row.updated_at,
    last_seen_at: row.last_seen_at ?? null,
  };
}

export function mapSubscription(row: SqlRow): Subscription {
  return {
    id: row.id,
    user_id: row.user_id,
    plan: row.plan,
    status: row.status as Subscription["status"],
    price_cents: row.price_cents,
    billing_cycle: row.billing_cycle as Subscription["billing_cycle"],
    current_period_start: row.current_period_start ?? null,
    current_period_end: row.current_period_end ?? null,
    cancel_at_period_end: bool(row.cancel_at_period_end),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function mapApiKeyRow(row: SqlRow): ApiKeyRow {
  return {
    id: row.id,
    user_id: row.user_id,
    name: row.name,
    key_prefix: row.key_prefix,
    last_four: row.last_four,
    created_at: row.created_at,
    last_used_at: row.last_used_at ?? null,
    revoked_at: row.revoked_at ?? null,
  };
}

export function mapApiSetting(row: SqlRow): ApiSetting {
  return {
    slug: row.slug,
    name: row.name,
    category: row.category as ApiSetting["category"],
    description: row.description ?? "",
    enabled: bool(row.enabled),
    per_minute_limit: row.per_minute_limit,
    display_order: row.display_order,
    updated_at: row.updated_at,
  };
}

export function mapPlanRow(row: SqlRow): PlanRow {
  let features: unknown = [];
  try {
    features = JSON.parse(row.features ?? "[]");
  } catch {
    features = [];
  }
  return {
    id: row.id,
    name: row.name,
    price_cents: row.price_cents,
    daily_requests: row.daily_requests,
    rate_limit_per_min: row.rate_limit_per_min,
    description: row.description ?? "",
    features,
    active: bool(row.active),
    display_order: row.display_order,
    created_at: row.created_at,
  };
}

export function mapInvoice(row: SqlRow): Invoice {
  return {
    id: row.id,
    number: row.number,
    user_id: row.user_id,
    amount_cents: row.amount_cents,
    currency: row.currency ?? "usd",
    status: row.status as Invoice["status"],
    plan: row.plan ?? null,
    description: row.description ?? "",
    period_start: row.period_start ?? null,
    period_end: row.period_end ?? null,
    created_at: row.created_at,
    paid_at: row.paid_at ?? null,
  };
}

export function mapBillingRequest(row: SqlRow): BillingRequest {
  return {
    id: row.id,
    user_id: row.user_id,
    requested_plan: row.requested_plan,
    message: row.message ?? "",
    status: row.status as BillingRequest["status"],
    created_at: row.created_at,
    resolved_at: row.resolved_at ?? null,
  };
}

export function mapUsageLog(row: SqlRow): UsageLog {
  return {
    id: row.id,
    request_id: row.request_id,
    user_id: row.user_id,
    key_id: row.key_id ?? null,
    endpoint: row.endpoint,
    method: row.method ?? "GET",
    status_code: row.status_code,
    latency_ms: row.latency_ms,
    ip_hash: row.ip_hash ?? null,
    user_agent: row.user_agent ?? null,
    error_code: row.error_code ?? null,
    created_at: row.created_at,
  };
}

export function mapAuditLog(row: SqlRow): AdminAuditLog {
  let metadata: Record<string, unknown> = {};
  try {
    metadata = typeof row.metadata === "string" ? JSON.parse(row.metadata) : (row.metadata ?? {});
  } catch {
    metadata = {};
  }
  return {
    id: row.id,
    admin_id: row.admin_id ?? null,
    admin_email: row.admin_email,
    action: row.action,
    target_type: row.target_type ?? null,
    target_id: row.target_id ?? null,
    metadata,
    created_at: row.created_at,
  };
}

/* ------------------------------------------------------------------ */
/* Platform settings                                                   */
/* ------------------------------------------------------------------ */

export const PLATFORM_SETTINGS_FALLBACK: PlatformSettings = {
  id: true,
  default_daily_limit: 200,
  default_rate_limit_per_min: 30,
  global_api_rpm: 600,
  global_ip_rpm: 120,
  maintenance_mode: false,
  signup_enabled: true,
  adult_enabled: true,
  announcement: "",
  support_email: "support@shawonapi.com",
  smtp_host: "",
  smtp_port: 587,
  smtp_secure: false,
  smtp_user: "",
  smtp_from_name: "Shawon API",
  smtp_from_email: "",
  mail_verification_enabled: false,
  verification_method: "otp",
  updated_at: new Date(0).toISOString(),
};

export function readPlatformSettings(): PlatformSettings {
  const row = get("select * from platform_settings where id = 1");
  if (!row) return PLATFORM_SETTINGS_FALLBACK;
  return {
    id: true,
    default_daily_limit: row.default_daily_limit,
    default_rate_limit_per_min: row.default_rate_limit_per_min,
    global_api_rpm: row.global_api_rpm,
    global_ip_rpm: row.global_ip_rpm,
    maintenance_mode: bool(row.maintenance_mode),
    signup_enabled: bool(row.signup_enabled),
    adult_enabled: bool(row.adult_enabled ?? 1),
    announcement: row.announcement ?? "",
    support_email: row.support_email ?? "support@shawonapi.com",
    smtp_host: row.smtp_host ?? "",
    smtp_port: row.smtp_port ?? 587,
    smtp_secure: bool(row.smtp_secure),
    smtp_user: row.smtp_user ?? "",
    smtp_from_name: row.smtp_from_name || "Shawon API",
    smtp_from_email: row.smtp_from_email ?? "",
    mail_verification_enabled: bool(row.mail_verification_enabled),
    verification_method: (row.verification_method === "link" ? "link" : "otp") as
      | "otp"
      | "link",
    updated_at: row.updated_at,
  };
}

/* ------------------------------------------------------------------ */
/* Profiles & auth                                                     */
/* ------------------------------------------------------------------ */

export function getProfileById(id: string): Profile | null {
  const row = get("select * from profiles where id = ?", id);
  return row ? mapProfile(row) : null;
}

export function findProfileByEmail(email: string): Profile | null {
  const row = get("select * from profiles where lower(email) = ?", email.trim().toLowerCase());
  return row ? mapProfile(row) : null;
}

export function createUserProfile(input: {
  email: string;
  fullName: string;
  password: string;
  role?: "user" | "admin";
  verified?: boolean;
}): Profile {
  const now = nowIso();
  const settings = readPlatformSettings();
  const id = newId();

  run(
    `insert into profiles
      (id, email, full_name, role, plan, status, daily_limit, rate_limit_per_min,
       password_hash, email_verified, created_at, updated_at)
     values (?, ?, ?, ?, 'free', 'active', ?, ?, ?, ?, ?, ?)`,
    id,
    input.email.trim().toLowerCase(),
    input.fullName,
    input.role ?? "user",
    settings.default_daily_limit,
    settings.default_rate_limit_per_min,
    hashPassword(input.password),
    input.verified ? 1 : 0,
    now,
    now,
  );

  ensureSubscription(id);
  return getProfileById(id)!;
}

export function setPasswordHash(userId: string, passwordHash: string) {
  run("update profiles set password_hash = ?, updated_at = ? where id = ?", passwordHash, nowIso(), userId);
}

export function markEmailVerified(userId: string) {
  run(
    `update profiles set email_verified = 1, verification_code = null, verification_expires = null,
       verification_purpose = null, updated_at = ? where id = ?`,
    nowIso(),
    userId,
  );
}

export function touchLastLogin(userId: string) {
  run("update profiles set last_login_at = ?, last_seen_at = ? where id = ?", nowIso(), nowIso(), userId);
}

export function resetLoginFailures(userId: string) {
  run("update profiles set failed_login_attempts = 0, locked_until = null where id = ?", userId);
}

export function registerFailedLogin(userId: string): number {
  const row = get<{ failed_login_attempts: number }>(
    "update profiles set failed_login_attempts = failed_login_attempts + 1 where id = ? returning failed_login_attempts",
    userId,
  );
  const count = row?.failed_login_attempts ?? 0;
  if (count >= 5) {
    run(
      "update profiles set locked_until = ?, failed_login_attempts = 0 where id = ?",
      isoMinutesFromNow(10),
      userId,
    );
  }
  return count;
}

export function getLockoutMinutes(userId: string): number {
  const row = get<{ locked_until: string | null }>(
    "select locked_until from profiles where id = ?",
    userId,
  );
  if (!row?.locked_until) return 0;
  const remaining = new Date(row.locked_until).getTime() - Date.now();
  if (remaining <= 0) return 0;
  return Math.ceil(remaining / 60_000);
}

/**
 * Generate a verification code/link for the account. Returns the plaintext
 * code; only its SHA-256 hash is stored.
 */
export function createVerification(
  userId: string,
  purpose: "signup" | "reset",
): { code: string; method: "otp" | "link" } {
  const settings = readPlatformSettings();
  const method = settings.verification_method;
  const code =
    method === "otp" ? String(randomInt(0, 1_000_000)).padStart(6, "0") : randomToken(24);
  const minutes = method === "otp" ? 15 : 60;

  run(
    `update profiles set verification_code = ?, verification_expires = ?, verification_purpose = ?,
       verification_sent_at = ?, updated_at = ? where id = ?`,
    sha256(code),
    isoMinutesFromNow(minutes),
    purpose,
    nowIso(),
    nowIso(),
    userId,
  );

  return { code, method };
}

export function consumeVerification(
  userId: string,
  purpose: "signup" | "reset",
  code: string,
): Profile | null {
  const row = get(
    `select * from profiles where id = ? and verification_purpose = ?
       and verification_code = ? and verification_expires > ?`,
    userId,
    purpose,
    sha256(code.trim()),
    nowIso(),
  );
  return row ? mapProfile(row) : null;
}

export function clearVerification(userId: string) {
  run(
    `update profiles set verification_code = null, verification_expires = null,
       verification_purpose = null where id = ?`,
    userId,
  );
}

/* ------------------------------------------------------------------ */
/* Sessions                                                            */
/* ------------------------------------------------------------------ */

export function insertSession(input: {
  userId: string;
  tokenHash: string;
  ipHash: string;
  userAgent: string;
  days?: number;
}) {
  const now = nowIso();
  run(
    `insert into sessions (id, user_id, token_hash, created_at, expires_at, ip_hash, user_agent)
     values (?, ?, ?, ?, ?, ?, ?)`,
    newId(),
    input.userId,
    input.tokenHash,
    now,
    isoDaysFromNow(input.days ?? 30),
    input.ipHash,
    input.userAgent.slice(0, 300),
  );
}

export function findValidSession(tokenHash: string): Profile | null {
  const row = get(
    `select p.* from sessions s join profiles p on p.id = s.user_id
     where s.token_hash = ? and s.revoked_at is null and s.expires_at > ?`,
    tokenHash,
    nowIso(),
  );
  return row ? mapProfile(row) : null;
}

export function findSessionByToken(tokenHash: string) {
  return get<{ id: string; user_id: string; expires_at: string }>(
    "select id, user_id, expires_at from sessions where token_hash = ? and revoked_at is null and expires_at > ?",
    tokenHash,
    nowIso(),
  );
}

export function revokeSessionById(id: string) {
  run("update sessions set revoked_at = ? where id = ?", nowIso(), id);
}

export function revokeAllUserSessions(userId: string) {
  run("update sessions set revoked_at = ? where user_id = ? and revoked_at is null", nowIso(), userId);
}

export function revokeOtherUserSessions(userId: string, keepSessionId: string) {
  run(
    "update sessions set revoked_at = ? where user_id = ? and id != ? and revoked_at is null",
    nowIso(),
    userId,
    keepSessionId,
  );
}

export function countActiveSessions() {
  return (
    get<{ c: number }>(
      "select count(*) as c from sessions where revoked_at is null and expires_at > ?",
      nowIso(),
    )?.c ?? 0
  );
}

export function countVerifiedUsers() {
  return get<{ c: number }>("select count(*) as c from profiles where email_verified = 1")?.c ?? 0;
}

/* ------------------------------------------------------------------ */
/* Subscriptions                                                       */
/* ------------------------------------------------------------------ */

export function ensureSubscription(userId: string): Subscription {
  const existing = get("select * from subscriptions where user_id = ?", userId);
  if (existing) return mapSubscription(existing);

  const now = nowIso();
  run(
    `insert into subscriptions
      (id, user_id, plan, status, price_cents, billing_cycle, current_period_start, current_period_end, cancel_at_period_end, created_at, updated_at)
     values (?, ?, 'free', 'active', 0, 'monthly', ?, ?, 0, ?, ?)`,
    newId(),
    userId,
    now,
    isoDaysFromNow(30),
    now,
    now,
  );
  return mapSubscription(get("select * from subscriptions where user_id = ?", userId)!);
}

export function getSubscriptionByUser(userId: string): Subscription | null {
  const row = get("select * from subscriptions where user_id = ?", userId);
  return row ? mapSubscription(row) : null;
}

/**
 * Apply a plan to a user in one atomic step.
 *
 * This is the single source of truth for plan changes: it updates the
 * profile, the limits and the subscription row together, so an approval can
 * never leave a user half-migrated. Daily usage counters are reset so a new
 * limit takes effect immediately instead of being blocked by an old counter.
 */
export function applyPlanToUser(input: {
  userId: string;
  plan: string;
  dailyLimit: number;
  rateLimitPerMin: number;
  priceCents: number;
  billingCycle?: "monthly" | "yearly";
  status?: string;
  renewDays?: number;
}) {
  const now = nowIso();
  const cycle = input.billingCycle ?? "monthly";
  const subscriptionStatus = input.status ?? "active";

  return tx(() => {
    run(
      `update profiles set
         plan = ?, daily_limit = ?, rate_limit_per_min = ?, updated_at = ?
       where id = ?`,
      input.plan,
      Math.max(0, input.dailyLimit),
      Math.max(0, input.rateLimitPerMin),
      now,
      input.userId,
    );

    const existing = get("select id from subscriptions where user_id = ?", input.userId);

    if (existing) {
      run(
        `update subscriptions set
           plan = ?, status = ?, price_cents = ?, billing_cycle = ?,
           current_period_start = ?, current_period_end = ?, updated_at = ?
         where user_id = ?`,
        input.plan,
        subscriptionStatus,
        Math.max(0, input.priceCents),
        cycle,
        now,
        isoDaysFromNow(input.renewDays ?? (cycle === "yearly" ? 365 : 30)),
        now,
        input.userId,
      );
    } else {
      run(
        `insert into subscriptions
          (id, user_id, plan, status, price_cents, billing_cycle, current_period_start,
           current_period_end, cancel_at_period_end, created_at, updated_at)
         values (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
        newId(),
        input.userId,
        input.plan,
        subscriptionStatus,
        Math.max(0, input.priceCents),
        cycle,
        now,
        isoDaysFromNow(input.renewDays ?? (cycle === "yearly" ? 365 : 30)),
        now,
        now,
      );
    }

    // A new plan should start with a clean daily counter.
    run("delete from quota_counters where user_id = ?", input.userId);

    return getSubscriptionByUser(input.userId);
  });
}

/** Grant or revoke the standalone 18+ access permission. */
export function setAdultAccess(userId: string, enabled: boolean) {
  run(
    "update profiles set adult_access = ?, updated_at = ? where id = ?",
    enabled ? 1 : 0,
    nowIso(),
    userId,
  );
}

/* ------------------------------------------------------------------ */
/* API keys                                                            */
/* ------------------------------------------------------------------ */

export function countActiveKeys(userId: string) {
  return (
    get<{ c: number }>(
      "select count(*) as c from api_keys where user_id = ? and revoked_at is null",
      userId,
    )?.c ?? 0
  );
}

export function createKeyWithSecret(input: {
  userId: string;
  name: string;
  keyPrefix: string;
  lastFour: string;
  keyHash: string;
}): ApiKeyRow {
  const now = nowIso();
  const id = newId();
  const wrapped = tx(() => {
    run(
      `insert into api_keys (id, user_id, name, key_prefix, last_four, created_at)
       values (?, ?, ?, ?, ?, ?)`,
      id,
      input.userId,
      input.name,
      input.keyPrefix,
      input.lastFour,
      now,
    );
    run(
      "insert into api_key_secrets (key_id, key_hash, created_at) values (?, ?, ?)",
      id,
      input.keyHash,
      now,
    );
  });
  void wrapped;
  return mapApiKeyRow(get("select * from api_keys where id = ?", id)!);
}

export function findApiKeySecret(keyHash: string) {
  return get<{ key_id: string }>(
    "select key_id from api_key_secrets where key_hash = ?",
    keyHash,
  );
}

export function findApiKeyById(id: string) {
  return get("select id, user_id, revoked_at, key_prefix from api_keys where id = ?", id);
}

/* ------------------------------------------------------------------ */
/* Gateway primitives (atomic, transactional)                          */
/* ------------------------------------------------------------------ */

const bumpBucket = db.prepare(
  `insert into rate_limit_buckets (bucket_key, window_start, count)
   values (?, ?, 1)
   on conflict (bucket_key) do update set
     count = case when window_start = excluded.window_start then count + 1 else 1 end,
     window_start = excluded.window_start
   returning count`,
);

export function consumeRateLimits(input: {
  userId: string;
  endpoint: string;
  ipHash: string;
  userLimit: number;
  endpointLimit: number;
  globalLimit: number;
  ipLimit: number;
}) {
  const windowStart = Math.floor(Date.now() / 60_000) * 60_000;

  const { user, endpoint, reason } = tx(() => {
    const bump = (key: string) => (bumpBucket.get(key, windowStart) as { count: number }).count;
    const user = bump(`user:${input.userId}`);
    const endpoint = bump(`endpoint:${input.endpoint}`);
    const global = bump("global:api");
    const ip = bump(`ip:${input.ipHash || "unknown"}`);

    let reason: string | null = null;
    if (input.globalLimit >= 0 && global > input.globalLimit) reason = "global";
    else if (input.ipLimit >= 0 && ip > input.ipLimit) reason = "ip";
    else if (input.endpointLimit >= 0 && endpoint > input.endpointLimit) reason = "endpoint";
    else if (input.userLimit >= 0 && user > input.userLimit) reason = "user";

    return { user, endpoint, reason };
  });

  return {
    allowed: reason === null,
    reason,
    retryAfter: Math.max(1, 60 - Math.floor((Date.now() % 60_000) / 1000)),
    userRemaining: Math.max(input.userLimit - user, 0),
    endpointRemaining: Math.max(input.endpointLimit - endpoint, 0),
  };
}

export function consumeDailyQuota(userId: string, limit: number) {
  const day = todayUtc();
  const row = db
    .prepare(
      `insert into quota_counters (user_id, day, request_count)
       values (?, ?, 1)
       on conflict (user_id, day) do update set request_count = request_count + 1
       returning request_count`,
    )
    .get(userId, day) as { request_count: number };

  const used = row.request_count;
  const reset = new Date(`${day}T00:00:00.000Z`);
  reset.setUTCDate(reset.getUTCDate() + 1);

  return {
    allowed: used <= limit,
    used,
    remaining: Math.max(limit - used, 0),
    resetAt: reset.toISOString(),
  };
}

export function recordApiUsage(input: {
  requestId: string;
  userId: string;
  keyId: string;
  endpoint: string;
  method: string;
  status: number;
  latency: number;
  ipHash: string;
  userAgent: string;
  errorCode: string | null;
}) {
  const now = nowIso();
  const day = todayUtc();
  tx(() => {
    run(
      `insert into usage_logs
        (request_id, user_id, key_id, endpoint, method, status_code, latency_ms, ip_hash, user_agent, error_code, created_at)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      input.requestId,
      input.userId,
      input.keyId,
      input.endpoint,
      input.method,
      input.status,
      input.latency,
      input.ipHash,
      input.userAgent.slice(0, 300),
      input.errorCode,
      now,
    );
    run(
      `insert into usage_daily (user_id, day, endpoint, request_count, error_count, total_latency_ms)
       values (?, ?, ?, 1, ?, ?)
       on conflict (user_id, day, endpoint) do update set
         request_count = request_count + 1,
         error_count = error_count + excluded.error_count,
         total_latency_ms = total_latency_ms + excluded.total_latency_ms`,
      input.userId,
      day,
      input.endpoint,
      input.status >= 400 ? 1 : 0,
      input.latency,
    );
    run("update api_keys set last_used_at = ? where id = ?", now, input.keyId);
    run("update profiles set last_seen_at = ? where id = ?", now, input.userId);
  });
}

/* ------------------------------------------------------------------ */
/* Audit log                                                           */
/* ------------------------------------------------------------------ */

export function insertAuditLog(input: {
  adminId: string;
  adminEmail: string;
  action: string;
  targetType?: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
}) {
  run(
    `insert into admin_audit_logs
      (admin_id, admin_email, action, target_type, target_id, metadata, created_at)
     values (?, ?, ?, ?, ?, ?, ?)`,
    input.adminId,
    input.adminEmail,
    input.action,
    input.targetType ?? null,
    input.targetId ?? null,
    JSON.stringify(input.metadata ?? {}),
    nowIso(),
  );
}

export function listAuditLogs(limit = 20): AdminAuditLog[] {
  return all("select * from admin_audit_logs order by created_at desc limit ?", limit).map(
    mapAuditLog,
  );
}
