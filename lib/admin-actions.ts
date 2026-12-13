"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import {
  applyPlanToUser,
  insertAuditLog,
  markEmailVerified,
  newId,
  nowIso,
  revokeAllUserSessions,
  run,
  get,
  setAdultAccess,
  todayUtc,
} from "@/lib/db";
import { PLANS } from "@/lib/catalog";

/** Every selectable plan id, derived from the catalogue so it never drifts. */
const PLAN_IDS = PLANS.map((plan) => plan.id) as unknown as readonly string[];

function field(formData: FormData, name: string) {
  return String(formData.get(name) ?? "").trim();
}

function integer(value: string, fallback = 0) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function oneOf<T extends string>(value: string, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

function audit(input: {
  adminId: string;
  adminEmail: string;
  action: string;
  targetType?: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
}) {
  try {
    insertAuditLog(input);
  } catch {
    // Audit failures should not block an admin action.
  }
}

export async function updateUserAction(formData: FormData) {
  const adminProfile = await requireAdmin();
  const userId = field(formData, "user_id");
  if (!userId) redirect("/admin/users");

  const planIds = PLAN_IDS;
  const plan = oneOf(field(formData, "plan"), planIds, "free");
  const status = oneOf(field(formData, "status"), ["active", "suspended", "past_due"], "active");
  const role = oneOf(field(formData, "role"), ["user", "admin"], "user");
  const subscriptionStatus = oneOf(
    field(formData, "subscription_status"),
    ["active", "trialing", "past_due", "canceled", "paused"],
    "active",
  );
  const billingCycle = oneOf(field(formData, "billing_cycle"), ["monthly", "yearly"], "monthly");
  const planConfig = PLANS.find((item) => item.id === plan) ?? PLANS[0];
  let planDaily: number = planConfig.daily;
  let planRpm: number = planConfig.rpm;
  let planPrice: number = planConfig.price * 100;

  const planRow = get<{
    daily_requests: number;
    rate_limit_per_min: number;
    price_cents: number;
  }>("select daily_requests, rate_limit_per_min, price_cents from plans where id = ?", plan);

  if (planRow) {
    planDaily = planRow.daily_requests ?? planDaily;
    planRpm = planRow.rate_limit_per_min ?? planRpm;
    planPrice = planRow.price_cents ?? planPrice;
  }

  // The plan editor always submits explicit limits, so whatever it sends is
  // applied. A missing field falls back to the plan's own limits.
  const dailyLimit = Math.max(
    0,
    Math.min(1_000_000, integer(field(formData, "daily_limit"), planDaily)),
  );
  const rpm = Math.max(
    0,
    Math.min(10_000, integer(field(formData, "rate_limit_per_min"), planRpm)),
  );
  const priceCents = Math.max(
    0,
    Math.min(10_000_000, integer(field(formData, "price_cents"), planPrice)),
  );
  const fullName = field(formData, "full_name").slice(0, 80);
  const company = field(formData, "company").slice(0, 100);
  const billingEmail = field(formData, "billing_email").slice(0, 200);

  const result = run(
    `update profiles set
       status = ?, role = ?, full_name = ?, company = ?, billing_email = ?, updated_at = ?
     where id = ?`,
    status,
    role,
    fullName || null,
    company || null,
    billingEmail || null,
    nowIso(),
    userId,
  );

  if (result.changes === 0) throw new Error("Could not update the user.");

  // Plan, limits and subscription move together — otherwise an approved plan
  // change leaves the user on the old limits.
  applyPlanToUser({
    userId,
    plan,
    dailyLimit,
    rateLimitPerMin: rpm,
    priceCents,
    billingCycle,
    status: subscriptionStatus,
  });

  // 18+ access is a standalone permission, independent of the plan.
  const adultRaw = field(formData, "adult_access");
  if (adultRaw === "1" || adultRaw === "0") {
    setAdultAccess(userId, adultRaw === "1");
  }

  audit({
    adminId: adminProfile.id,
    adminEmail: adminProfile.email,
    action: "user.updated",
    targetType: "user",
    targetId: userId,
    metadata: { plan, status, role, dailyLimit, rpm, priceCents, adultAccess: adultRaw },
  });

  revalidatePath(`/admin/users/${userId}`);
  revalidatePath("/admin/users");
  revalidatePath("/admin/billing");
  revalidatePath("/admin");
  redirect(`/admin/users/${userId}?saved=1`);
}

export async function resetUserUsageAction(formData: FormData) {
  const adminProfile = await requireAdmin();
  const userId = field(formData, "user_id");
  if (!userId) return;

  const today = todayUtc();
  run("delete from quota_counters where user_id = ? and day = ?", userId, today);
  audit({
    adminId: adminProfile.id,
    adminEmail: adminProfile.email,
    action: "user.quota_reset",
    targetType: "user",
    targetId: userId,
    metadata: { day: today },
  });

  revalidatePath(`/admin/users/${userId}`);
  revalidatePath("/admin/users");
}

export async function revokeUserKeyAction(formData: FormData) {
  const adminProfile = await requireAdmin();
  const keyId = field(formData, "key_id");
  const userId = field(formData, "user_id");
  if (!keyId) return;

  run("update api_keys set revoked_at = ? where id = ?", nowIso(), keyId);
  audit({
    adminId: adminProfile.id,
    adminEmail: adminProfile.email,
    action: "api_key.revoked",
    targetType: "api_key",
    targetId: keyId,
    metadata: { userId },
  });

  revalidatePath(`/admin/users/${userId}`);
}

export async function revokeAllUserKeysAction(formData: FormData) {
  const adminProfile = await requireAdmin();
  const userId = field(formData, "user_id");
  if (!userId) return;

  run(
    "update api_keys set revoked_at = ? where user_id = ? and revoked_at is null",
    nowIso(),
    userId,
  );

  audit({
    adminId: adminProfile.id,
    adminEmail: adminProfile.email,
    action: "api_key.revoked_all",
    targetType: "user",
    targetId: userId,
  });

  revalidatePath(`/admin/users/${userId}`);
}

export async function quickUserAction(formData: FormData) {
  const adminProfile = await requireAdmin();
  const userId = field(formData, "user_id");
  const action = field(formData, "action");

  if (!userId) return;

  if (action === "suspend" || action === "activate") {
    run(
      "update profiles set status = ?, updated_at = ? where id = ?",
      action === "suspend" ? "suspended" : "active",
      nowIso(),
      userId,
    );
  }

  if (action === "reset") {
    run("delete from quota_counters where user_id = ? and day = ?", userId, todayUtc());
  }

  if (action === "revoke_keys") {
    run(
      "update api_keys set revoked_at = ? where user_id = ? and revoked_at is null",
      nowIso(),
      userId,
    );
  }

  if (action === "grant_adult" || action === "revoke_adult") {
    setAdultAccess(userId, action === "grant_adult");
  }

  audit({
    adminId: adminProfile.id,
    adminEmail: adminProfile.email,
    action: `user.quick_${action}`,
    targetType: "user",
    targetId: userId,
  });

  revalidatePath("/admin/users");
  revalidatePath(`/admin/users/${userId}`);
}

export async function addInvoiceAction(formData: FormData) {
  const adminProfile = await requireAdmin();
  const userId = field(formData, "user_id");
  if (!userId) return;

  const amount = Number(field(formData, "amount"));
  const amountCents = Math.max(0, Math.round((Number.isFinite(amount) ? amount : 0) * 100));
  const status = oneOf(field(formData, "status"), ["paid", "open", "void", "refunded"], "paid");
  const plan = field(formData, "plan") || null;
  const description = field(formData, "description").slice(0, 250) || "Subscription payment";
  const periodStart = field(formData, "period_start") || null;
  const periodEnd = field(formData, "period_end") || null;
  const suffix = Math.random().toString(36).slice(2, 7).toUpperCase();
  const now = nowIso();

  run(
    `insert into invoices
      (id, number, user_id, amount_cents, currency, status, plan, description, period_start, period_end, created_at, paid_at)
     values (?, ?, ?, ?, 'usd', ?, ?, ?, ?, ?, ?, ?)`,
    newId(),
    `INV-${new Date().getFullYear()}-${suffix}`,
    userId,
    amountCents,
    status,
    plan,
    description,
    periodStart,
    periodEnd,
    now,
    status === "paid" ? now : null,
  );

  audit({
    adminId: adminProfile.id,
    adminEmail: adminProfile.email,
    action: "invoice.created",
    targetType: "user",
    targetId: userId,
    metadata: { amountCents, status, plan },
  });

  revalidatePath(`/admin/users/${userId}`);
  revalidatePath("/admin/billing");
}

export async function updateInvoiceStatusAction(formData: FormData) {
  const adminProfile = await requireAdmin();
  const invoiceId = field(formData, "invoice_id");
  const status = oneOf(field(formData, "status"), ["paid", "open", "void", "refunded"], "open");
  if (!invoiceId) return;

  run(
    "update invoices set status = ?, paid_at = ? where id = ?",
    status,
    status === "paid" ? nowIso() : null,
    invoiceId,
  );

  audit({
    adminId: adminProfile.id,
    adminEmail: adminProfile.email,
    action: "invoice.status_updated",
    targetType: "invoice",
    targetId: invoiceId,
    metadata: { status },
  });

  revalidatePath("/admin/billing");
}

export async function updateBillingRequestAction(formData: FormData) {
  const adminProfile = await requireAdmin();
  const requestId = field(formData, "request_id");
  const status = oneOf(
    field(formData, "status"),
    ["pending", "contacted", "approved", "declined"],
    "pending",
  );
  if (!requestId) return;

  const request = get<{
    id: string;
    user_id: string;
    requested_plan: string;
    message: string;
    status: string;
  }>("select id, user_id, requested_plan, message, status from billing_requests where id = ?", requestId);

  if (!request) return;

  run(
    "update billing_requests set status = ?, resolved_at = ? where id = ?",
    status,
    status === "pending" ? null : nowIso(),
    requestId,
  );

  // Approving a request must actually change the account — otherwise the
  // user keeps the old plan or permission forever.
  if (status === "approved" && request.status !== "approved") {
    // "adult" is an 18+ access request, not a plan change.
    if (request.requested_plan === "adult") {
      setAdultAccess(request.user_id, true);

      audit({
        adminId: adminProfile.id,
        adminEmail: adminProfile.email,
        action: "billing_request.adult_access_granted",
        targetType: "user",
        targetId: request.user_id,
      });
    } else {
      const plan = PLANS.find((item) => item.id === request.requested_plan);
      if (plan) {
        const planRow = get<{
          daily_requests: number;
          rate_limit_per_min: number;
          price_cents: number;
        }>("select daily_requests, rate_limit_per_min, price_cents from plans where id = ?", plan.id);

        const dailyLimit = planRow?.daily_requests ?? plan.daily;
        const rpm = planRow?.rate_limit_per_min ?? plan.rpm;
        const priceCents = planRow?.price_cents ?? plan.price * 100;

        applyPlanToUser({
          userId: request.user_id,
          plan: plan.id,
          dailyLimit,
          rateLimitPerMin: rpm,
          priceCents,
          billingCycle: "monthly",
          status: "active",
        });

        audit({
          adminId: adminProfile.id,
          adminEmail: adminProfile.email,
          action: "billing_request.plan_applied",
          targetType: "user",
          targetId: request.user_id,
          metadata: { plan: plan.id, dailyLimit, rpm, priceCents },
        });
      }
    }
  }

  audit({
    adminId: adminProfile.id,
    adminEmail: adminProfile.email,
    action: "billing_request.updated",
    targetType: "billing_request",
    targetId: requestId,
    metadata: { status, plan: request.requested_plan },
  });

  revalidatePath("/admin/billing");
  revalidatePath("/admin");
  revalidatePath("/admin/users");
  const returnTo = field(formData, "return_to");
  redirect(
    returnTo.startsWith("/admin/users/") || returnTo === "/admin/billing"
      ? `${returnTo}${returnTo.includes("?") ? "&" : "?"}updated=${status}`
      : `/admin/billing?updated=${status}`,
  );
}

export async function updateApiAction(formData: FormData) {
  const adminProfile = await requireAdmin();
  const slug = field(formData, "slug");
  if (!slug) return;

  const enabled = field(formData, "enabled") === "on";
  const limit = Math.max(0, Math.min(100_000, integer(field(formData, "per_minute_limit"), 60)));
  const name = field(formData, "name").slice(0, 80);
  const description = field(formData, "description").slice(0, 240);

  run(
    `update api_settings set
       enabled = ?, per_minute_limit = ?,
       name = case when ? != '' then ? else name end,
       description = case when ? != '' then ? else description end,
       updated_at = ?
     where slug = ?`,
    enabled ? 1 : 0,
    limit,
    name,
    name,
    description,
    description,
    nowIso(),
    slug,
  );

  audit({
    adminId: adminProfile.id,
    adminEmail: adminProfile.email,
    action: "api.updated",
    targetType: "api",
    targetId: slug,
    metadata: { enabled, limit },
  });

  revalidatePath("/admin/apis");
  revalidatePath("/docs");
}

export async function updatePlatformSettingsAction(formData: FormData) {
  const adminProfile = await requireAdmin();

  const update = {
    default_daily_limit: Math.max(0, Math.min(1_000_000, integer(field(formData, "default_daily_limit"), 200))),
    default_rate_limit_per_min: Math.max(0, Math.min(10_000, integer(field(formData, "default_rate_limit_per_min"), 30))),
    global_api_rpm: Math.max(0, Math.min(1_000_000, integer(field(formData, "global_api_rpm"), 600))),
    global_ip_rpm: Math.max(0, Math.min(1_000_000, integer(field(formData, "global_ip_rpm"), 120))),
    maintenance_mode: field(formData, "maintenance_mode") === "on",
    signup_enabled: field(formData, "signup_enabled") === "on",
    adult_enabled: field(formData, "adult_enabled") === "on",
    announcement: field(formData, "announcement").slice(0, 500),
    support_email: field(formData, "support_email").slice(0, 200),
  };

  run(
    `update platform_settings set
       default_daily_limit = ?, default_rate_limit_per_min = ?, global_api_rpm = ?, global_ip_rpm = ?,
       maintenance_mode = ?, signup_enabled = ?, adult_enabled = ?, announcement = ?, support_email = ?, updated_at = ?
     where id = 1`,
    update.default_daily_limit,
    update.default_rate_limit_per_min,
    update.global_api_rpm,
    update.global_ip_rpm,
    update.maintenance_mode ? 1 : 0,
    update.signup_enabled ? 1 : 0,
    update.adult_enabled ? 1 : 0,
    update.announcement,
    update.support_email,
    nowIso(),
  );

  audit({
    adminId: adminProfile.id,
    adminEmail: adminProfile.email,
    action: "platform.settings_updated",
    targetType: "platform",
    targetId: "settings",
    metadata: {
      maintenance_mode: update.maintenance_mode,
      signup_enabled: update.signup_enabled,
      global_api_rpm: update.global_api_rpm,
    },
  });

  revalidatePath("/admin/settings");
  revalidatePath("/");
}

export async function updatePlanAction(formData: FormData) {
  const adminProfile = await requireAdmin();
  const planId = field(formData, "plan_id");
  if (!planId) return;

  const update = {
    price_cents: Math.max(0, Math.min(10_000_000, integer(field(formData, "price_cents"), 0))),
    daily_requests: Math.max(0, Math.min(1_000_000, integer(field(formData, "daily_requests"), 200))),
    rate_limit_per_min: Math.max(0, Math.min(10_000, integer(field(formData, "rate_limit_per_min"), 30))),
    active: field(formData, "active") === "on",
  };

  run(
    `update plans set price_cents = ?, daily_requests = ?, rate_limit_per_min = ?, active = ?
     where id = ?`,
    update.price_cents,
    update.daily_requests,
    update.rate_limit_per_min,
    update.active ? 1 : 0,
    planId,
  );

  audit({
    adminId: adminProfile.id,
    adminEmail: adminProfile.email,
    action: "plan.updated",
    targetType: "plan",
    targetId: planId,
    metadata: update,
  });

  revalidatePath("/admin/billing");
}

export async function clearRateLimitsAction() {
  const adminProfile = await requireAdmin();
  run("delete from rate_limit_buckets");
  audit({
    adminId: adminProfile.id,
    adminEmail: adminProfile.email,
    action: "platform.rate_limits_cleared",
    targetType: "platform",
    targetId: "rate_limits",
  });
  revalidatePath("/admin/settings");
}

export async function setBillingRequestStatusAction(formData: FormData) {
  return updateBillingRequestAction(formData);
}

/* ------------------ Accounts & email (own auth) ------------------ */

export async function adminVerifyEmailAction(formData: FormData) {
  const adminProfile = await requireAdmin();
  const userId = field(formData, "user_id");
  if (!userId) return;

  markEmailVerified(userId);

  audit({
    adminId: adminProfile.id,
    adminEmail: adminProfile.email,
    action: "user.email_verified",
    targetType: "user",
    targetId: userId,
  });

  revalidatePath(`/admin/users/${userId}`);
  revalidatePath("/admin/users");
}

export async function adminRevokeSessionsAction(formData: FormData) {
  const adminProfile = await requireAdmin();
  const userId = field(formData, "user_id");
  if (!userId) return;

  revokeAllUserSessions(userId);

  audit({
    adminId: adminProfile.id,
    adminEmail: adminProfile.email,
    action: "user.sessions_revoked",
    targetType: "user",
    targetId: userId,
  });

  revalidatePath(`/admin/users/${userId}`);
}
