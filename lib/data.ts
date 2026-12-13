import "server-only";

import { all, get, countActiveSessions, countVerifiedUsers, mapApiKeyRow, mapApiSetting, mapAuditLog, mapBillingRequest, mapInvoice, mapPlanRow, mapProfile, mapSubscription, mapUsageLog, placeholders, todayUtc, type SqlParam } from "@/lib/db";
import { lastNDays } from "@/lib/utils";
import type {
  AdminAuditLog,
  ApiKeyRow,
  ApiSetting,
  BillingRequest,
  Invoice,
  PlanRow,
  Profile,
  Subscription,
  UsageLog,
} from "@/lib/types";
import { API_CATALOG } from "@/lib/catalog";

export type UsageSeriesPoint = {
  day: string;
  requests: number;
  errors: number;
  latency: number;
};

export type EndpointUsage = {
  endpoint: string;
  requests: number;
  errors: number;
  latency: number;
};

export type DashboardData = {
  profile: Profile;
  subscription: Subscription | null;
  keys: ApiKeyRow[];
  quotaUsed: number;
  usageSeries: UsageSeriesPoint[];
  endpointUsage: EndpointUsage[];
  total30: number;
  errors30: number;
  avgLatency30: number;
  requestsToday: number;
  recentLogs: UsageLog[];
  apiCount: number;
  successRate: number;
};

function buildDailySeries(
  rows: Array<Record<string, any>>,
  days: number,
): UsageSeriesPoint[] {
  const keys = lastNDays(days);
  const map = new Map<string, UsageSeriesPoint>();
  keys.forEach((day) => map.set(day, { day, requests: 0, errors: 0, latency: 0 }));

  rows.forEach((row) => {
    const entry = map.get(row.day);
    if (!entry) return;
    entry.requests += row.request_count ?? 0;
    entry.errors += row.error_count ?? 0;
    entry.latency += row.total_latency_ms ?? 0;
  });

  return Array.from(map.values()).map((entry) => ({
    ...entry,
    latency: entry.requests ? Math.round(entry.latency / entry.requests) : 0,
  }));
}

function buildEndpointUsage(
  rows: Array<Record<string, any>>,
): EndpointUsage[] {
  const map = new Map<string, EndpointUsage>();
  rows.forEach((row) => {
    const entry = map.get(row.endpoint) ?? {
      endpoint: row.endpoint,
      requests: 0,
      errors: 0,
      latency: 0,
    };
    entry.requests += row.request_count ?? 0;
    entry.errors += row.error_count ?? 0;
    entry.latency += row.total_latency_ms ?? 0;
    map.set(row.endpoint, entry);
  });

  return Array.from(map.values())
    .map((entry) => ({
      ...entry,
      latency: entry.requests ? Math.round(entry.latency / entry.requests) : 0,
    }))
    .sort((a, b) => b.requests - a.requests);
}

export async function getDashboardData(profile: Profile): Promise<DashboardData> {
  const since = lastNDays(30)[0];
  const today = todayUtc();

  const keys = all("select * from api_keys where user_id = ? order by created_at desc", profile.id).map(mapApiKeyRow);
  const rows = all(
    "select day, endpoint, request_count, error_count, total_latency_ms from usage_daily where user_id = ? and day >= ? order by day",
    profile.id,
    since,
  );
  const quota = get<{ request_count: number }>(
    "select request_count from quota_counters where user_id = ? and day = ?",
    profile.id,
    today,
  );
  const logs = all("select * from usage_logs where user_id = ? order by created_at desc limit 8", profile.id).map(mapUsageLog);
  const subRow = get("select * from subscriptions where user_id = ?", profile.id);
  const apiCount = get<{ c: number }>("select count(*) as c from api_settings where enabled = 1")?.c ?? API_CATALOG.length;

  const total30 = rows.reduce((sum, row) => sum + (row.request_count ?? 0), 0);
  const errors30 = rows.reduce((sum, row) => sum + (row.error_count ?? 0), 0);
  const latency30 = rows.reduce((sum, row) => sum + (row.total_latency_ms ?? 0), 0);
  const requestsToday = quota?.request_count ?? 0;

  return {
    profile,
    subscription: subRow ? mapSubscription(subRow) : null,
    keys,
    quotaUsed: requestsToday,
    usageSeries: buildDailySeries(rows, 14),
    endpointUsage: buildEndpointUsage(rows),
    total30,
    errors30,
    avgLatency30: total30 ? Math.round(latency30 / total30) : 0,
    requestsToday,
    recentLogs: logs,
    apiCount,
    successRate: total30 ? Math.round(((total30 - errors30) / total30) * 1000) / 10 : 100,
  };
}

export async function getUserAnalytics(profile: Profile, days = 90) {
  const since = lastNDays(days)[0];
  const today = todayUtc();

  const rows = all(
    "select day, endpoint, request_count, error_count, total_latency_ms from usage_daily where user_id = ? and day >= ? order by day",
    profile.id,
    since,
  );
  const logs = all(
    "select * from usage_logs where user_id = ? order by created_at desc limit 500",
    profile.id,
  ).map(mapUsageLog);
  const keys = all(
    "select id, name, key_prefix, last_four, last_used_at, revoked_at from api_keys where user_id = ?",
    profile.id,
  ).map(mapApiKeyRow);
  const quota = get<{ request_count: number }>(
    "select request_count from quota_counters where user_id = ? and day = ?",
    profile.id,
    today,
  );

  const total = rows.reduce((sum, row) => sum + (row.request_count ?? 0), 0);
  const errors = rows.reduce((sum, row) => sum + (row.error_count ?? 0), 0);
  const latency = rows.reduce((sum, row) => sum + (row.total_latency_ms ?? 0), 0);

  return {
    series: buildDailySeries(rows, days),
    endpointUsage: buildEndpointUsage(rows),
    recentLogs: logs.slice(0, 100),
    keys,
    total,
    errors,
    avgLatency: total ? Math.round(latency / total) : 0,
    successRate: total ? Math.round(((total - errors) / total) * 1000) / 10 : 100,
    requestsToday: quota?.request_count ?? 0,
  };
}

export async function getApiKeys(profileId: string) {
  return all("select * from api_keys where user_id = ? order by created_at desc", profileId).map(
    mapApiKeyRow,
  );
}

export async function getActiveApiSettings(): Promise<ApiSetting[]> {
  try {
    const rows = all("select * from api_settings order by display_order");
    if (rows.length) return rows.map(mapApiSetting);
  } catch {
    // fall through
  }

  return API_CATALOG.map((endpoint, index) => ({
    slug: endpoint.slug,
    name: endpoint.name,
    category: endpoint.category,
    description: endpoint.description,
    enabled: true,
    per_minute_limit: 60,
    display_order: index + 1,
    updated_at: new Date(0).toISOString(),
  }));
}

/* --------------------------- Admin --------------------------- */

export async function getAdminOverview() {
  const days = lastNDays(14);
  const since = days[0];
  const priorSince = lastNDays(28)[0];

  const profiles = all(
    "select id, email, full_name, plan, status, role, created_at, last_seen_at from profiles",
  );
  const subscriptions = all(
    "select user_id, plan, status, price_cents, current_period_end from subscriptions",
  );
  const usage = all(
    "select user_id, day, endpoint, request_count, error_count, total_latency_ms from usage_daily where day >= ?",
    priorSince,
  );
  const recentLogs = all(
    "select id, request_id, user_id, endpoint, status_code, latency_ms, created_at, error_code from usage_logs order by created_at desc limit 12",
  ).map(mapUsageLog);
  const keyRows = all("select id, user_id, revoked_at from api_keys");
  const invoices = all("select amount_cents, status, created_at, paid_at from invoices");
  const pendingBilling = all(
    "select * from billing_requests where status = 'pending' order by created_at desc limit 5",
  ).map(mapBillingRequest);

  const today = todayUtc();

  const totalUsers = profiles.length;
  const suspended = profiles.filter((profile) => profile.status === "suspended").length;
  const activeUsers = profiles.filter(
    (profile) =>
      profile.last_seen_at &&
      Date.now() - new Date(profile.last_seen_at).getTime() < 7 * 86400000,
  ).length;
  const newThisWeek = profiles.filter(
    (profile) => Date.now() - new Date(profile.created_at).getTime() < 7 * 86400000,
  ).length;

  const activeSubs = subscriptions.filter((sub) => sub.status === "active");
  const mrr = activeSubs.reduce((sum, sub) => sum + (sub.price_cents ?? 0), 0);

  const series = buildDailySeries(usage.filter((row) => row.day >= since), 14);
  const requestsToday = usage
    .filter((row) => row.day === today)
    .reduce((sum, row) => sum + row.request_count, 0);
  const requests7 = usage
    .filter((row) => row.day >= days[7])
    .reduce((sum, row) => sum + row.request_count, 0);
  const requestsPrior7 = usage
    .filter((row) => row.day >= days[0] && row.day < days[7])
    .reduce((sum, row) => sum + row.request_count, 0);
  const errors7 = usage
    .filter((row) => row.day >= days[7])
    .reduce((sum, row) => sum + row.error_count, 0);
  const totalLatency = usage
    .filter((row) => row.day >= days[7])
    .reduce((sum, row) => sum + row.total_latency_ms, 0);
  const topEndpoints = buildEndpointUsage(usage.filter((row) => row.day >= days[7])).slice(0, 5);
  const topUsers = Object.values(
    usage
      .filter((row) => row.day >= days[7])
      .reduce<Record<string, { userId: string; requests: number; errors: number }>>(
        (acc, row) => {
          acc[row.user_id] ??= { userId: row.user_id, requests: 0, errors: 0 };
          acc[row.user_id].requests += row.request_count;
          acc[row.user_id].errors += row.error_count;
          return acc;
        },
        {},
      ),
  )
    .sort((a, b) => b.requests - a.requests)
    .slice(0, 5);

  const profileMap = new Map(profiles.map((profile) => [profile.id, profile]));

  return {
    totalUsers,
    activeUsers,
    suspended,
    newThisWeek,
    mrr,
    activeSubscriptions: activeSubs.length,
    requestsToday,
    requests7,
    requestsPrior7,
    requestsDelta: requestsPrior7
      ? Math.round(((requests7 - requestsPrior7) / requestsPrior7) * 1000) / 10
      : 100,
    errors7,
    successRate: requests7 ? Math.round(((requests7 - errors7) / requests7) * 1000) / 10 : 100,
    avgLatency: requests7 ? Math.round(totalLatency / requests7) : 0,
    series,
    topEndpoints,
    topUsers: topUsers.map((row) => ({
      ...row,
      email: profileMap.get(row.userId)?.email ?? "Unknown",
    })),
    recentLogs,
    profileMap,
    activeKeys: keyRows.filter((key) => !key.revoked_at).length,
    activeSessions: countActiveSessions(),
    verifiedUsers: countVerifiedUsers(),
    totalInvoices: invoices.length,
    revenueCollected: invoices
      .filter((invoice) => invoice.status === "paid")
      .reduce((sum, invoice) => sum + invoice.amount_cents, 0),
    pendingBilling,
  };
}

export async function getAdminUsers(params: {
  search?: string;
  plan?: string;
  status?: string;
  access?: string;
  page?: number;
  perPage?: number;
}) {
  const page = Math.max(1, params.page ?? 1);
  const perPage = params.perPage ?? 15;
  const offset = (page - 1) * perPage;

  const clauses: string[] = [];
  const params_: SqlParam[] = [];

  if (params.search) {
    const value = params.search.replace(/[%_]/g, "");
    clauses.push("(email like ? or full_name like ?)");
    params_.push(`%${value}%`, `%${value}%`);
  }
  if (params.plan && params.plan !== "all") {
    clauses.push("plan = ?");
    params_.push(params.plan);
  }
  if (params.status && params.status !== "all") {
    clauses.push("status = ?");
    params_.push(params.status);
  }
  if (params.access === "18plus") {
    clauses.push("adult_access = 1");
  } else if (params.access === "standard") {
    clauses.push("adult_access = 0");
  }

  const whereSql = clauses.length ? ` where ${clauses.join(" and ")}` : "";

  const total = get<{ c: number }>(`select count(*) as c from profiles${whereSql}`, ...params_)?.c ?? 0;
  const users = all<Record<string, any>>(
    `select * from profiles${whereSql} order by created_at desc limit ? offset ?`,
    ...params_,
    perPage,
    offset,
  ).map(mapProfile);

  const ids = users.map((user) => user.id);
  const quotaMap = new Map<string, number>();
  const keyCount = new Map<string, number>();

  if (ids.length) {
    const today = todayUtc();
    all(
      `select user_id, request_count from quota_counters where day = ? and user_id in (${placeholders(ids.length)})`,
      today,
      ...ids,
    ).forEach((row) => quotaMap.set(row.user_id, row.request_count));

    all(
      `select user_id, count(*) as c from api_keys where revoked_at is null and user_id in (${placeholders(ids.length)}) group by user_id`,
      ...ids,
    ).forEach((row) => keyCount.set(row.user_id, row.c));
  }

  return {
    users,
    total,
    page,
    perPage,
    quotaMap,
    keyCount,
  };
}

export async function getAdminUserDetail(userId: string) {
  const profileRow = get("select * from profiles where id = ?", userId);
  if (!profileRow) return null;

  const since = lastNDays(30)[0];

  const subscription = get("select * from subscriptions where user_id = ?", userId);
  const keys = all("select * from api_keys where user_id = ? order by created_at desc", userId).map(mapApiKeyRow);
  const usage = all(
    "select day, endpoint, request_count, error_count, total_latency_ms from usage_daily where user_id = ? and day >= ?",
    userId,
    since,
  );
  const recentLogs = all(
    "select * from usage_logs where user_id = ? order by created_at desc limit 50",
    userId,
  ).map(mapUsageLog);
  const invoices = all(
    "select * from invoices where user_id = ? order by created_at desc limit 20",
    userId,
  ).map(mapInvoice);
  const billingRequests = all(
    "select * from billing_requests where user_id = ? order by created_at desc limit 10",
    userId,
  ).map(mapBillingRequest);

  const total = usage.reduce((sum, row) => sum + row.request_count, 0);
  const errors = usage.reduce((sum, row) => sum + row.error_count, 0);
  const latency = usage.reduce((sum, row) => sum + row.total_latency_ms, 0);

  return {
    profile: mapProfile(profileRow),
    subscription: subscription ? mapSubscription(subscription) : null,
    keys,
    series: buildDailySeries(usage, 30),
    endpointUsage: buildEndpointUsage(usage),
    recentLogs,
    invoices,
    billingRequests,
    total,
    errors,
    avgLatency: total ? Math.round(latency / total) : 0,
  };
}

export async function getAdminLogs(params: {
  page?: number;
  perPage?: number;
  endpoint?: string;
  status?: string;
  userId?: string;
  search?: string;
  from?: string;
  to?: string;
}) {
  const page = Math.max(1, params.page ?? 1);
  const perPage = params.perPage ?? 40;
  const offset = (page - 1) * perPage;

  let searchUserIds: string[] | null = null;
  if (params.search) {
    const value = params.search.replace(/[%_]/g, "");
    searchUserIds = all(
      "select id from profiles where email like ? or full_name like ? limit 50",
      `%${value}%`,
      `%${value}%`,
    ).map((row) => row.id);
    if (!searchUserIds.length) {
      return { logs: [], total: 0, page, perPage, profileMap: new Map(), keyMap: new Map() };
    }
  }

  const clauses: string[] = [];
  const params_: SqlParam[] = [];

  if (params.userId) {
    clauses.push("user_id = ?");
    params_.push(params.userId);
  }
  if (searchUserIds) {
    clauses.push(`user_id in (${placeholders(searchUserIds.length)})`);
    params_.push(...searchUserIds);
  }
  if (params.endpoint && params.endpoint !== "all") {
    clauses.push("endpoint = ?");
    params_.push(params.endpoint);
  }
  if (params.status && params.status !== "all") {
    if (params.status === "success") {
      clauses.push("status_code >= 200 and status_code < 300");
    } else if (params.status === "4xx") {
      clauses.push("status_code >= 400 and status_code < 500");
    } else if (params.status === "5xx") {
      clauses.push("status_code >= 500");
    } else if (params.status === "error") {
      clauses.push("status_code >= 400");
    }
  }
  if (params.from) {
    clauses.push("created_at >= ?");
    params_.push(`${params.from}T00:00:00.000Z`);
  }
  if (params.to) {
    clauses.push("created_at <= ?");
    params_.push(`${params.to}T23:59:59.999Z`);
  }

  const whereSql = clauses.length ? ` where ${clauses.join(" and ")}` : "";

  const total = get<{ c: number }>(
    `select count(*) as c from usage_logs${whereSql}`,
    ...params_,
  )?.c ?? 0;
  const logs = all<Record<string, any>>(
    `select * from usage_logs${whereSql} order by created_at desc limit ? offset ?`,
    ...params_,
    perPage,
    offset,
  ).map(mapUsageLog);

  const profileIds = [...new Set(logs.map((log) => log.user_id))];
  const keyIds = [...new Set(logs.map((log) => log.key_id).filter(Boolean))] as string[];

  const profileRows = profileIds.length
    ? all(
        `select id, email, full_name from profiles where id in (${placeholders(profileIds.length)})`,
        ...profileIds,
      )
    : [];
  const keyRows = keyIds.length
    ? all(
        `select id, name, key_prefix, last_four from api_keys where id in (${placeholders(keyIds.length)})`,
        ...keyIds,
      )
    : [];

  return {
    logs,
    total,
    page,
    perPage,
    profileMap: new Map(profileRows.map((profile) => [profile.id, profile])),
    keyMap: new Map(keyRows.map((key) => [key.id, key])),
  };
}

export async function getAdminBilling() {
  const subscriptions = all("select * from subscriptions order by created_at desc").map(mapSubscription);
  const invoices = all("select * from invoices order by created_at desc limit 50").map(mapInvoice);
  const requests = all("select * from billing_requests order by created_at desc limit 50").map(mapBillingRequest);
  const plans = all("select * from plans order by display_order").map(mapPlanRow);

  const userIds = [
    ...new Set([
      ...subscriptions.map((sub) => sub.user_id),
      ...invoices.map((invoice) => invoice.user_id),
      ...requests.map((request) => request.user_id),
    ]),
  ];

  const profileRows = userIds.length
    ? all(
        `select id, email, full_name, plan, daily_limit, status from profiles where id in (${placeholders(userIds.length)})`,
        ...userIds,
      )
    : [];

  const profileMap = new Map(profileRows.map((profile) => [profile.id, profile]));
  const active = subscriptions.filter((sub) => sub.status === "active");
  const mrr = active.reduce((sum, sub) => sum + sub.price_cents, 0);

  const planDistribution = subscriptions.reduce<Record<string, number>>((acc, sub) => {
    acc[sub.plan] = (acc[sub.plan] ?? 0) + 1;
    return acc;
  }, {});

  const adultGrants =
    get<{ c: number }>("select count(*) as c from profiles where adult_access = 1")?.c ?? 0;

  return {
    subscriptions,
    profileMap,
    mrr,
    activeSubscriptions: active.length,
    invoices,
    requests,
    planDistribution,
    plans,
    adultGrants,
    collected: invoices
      .filter((invoice) => invoice.status === "paid")
      .reduce((sum, invoice) => sum + invoice.amount_cents, 0),
    pendingRequests: requests.filter((request) => request.status === "pending").length,
  };
}

export async function getAdminApis() {
  return all("select * from api_settings order by display_order").map(mapApiSetting);
}

export async function getAdminReports() {
  const since = lastNDays(56)[0];
  const weekStart = lastNDays(7)[0];
  const priorStart = lastNDays(14)[0];

  const usage = all(
    "select user_id, day, endpoint, request_count, error_count, total_latency_ms from usage_daily where day >= ? order by day",
    since,
  );
  const profiles = all("select id, email, full_name, plan, created_at from profiles");
  const invoices = all(
    "select amount_cents, status, paid_at, created_at from invoices where created_at >= ?",
    `${since}T00:00:00.000Z`,
  );

  const current = usage.filter((row) => row.day >= weekStart);
  const prior = usage.filter((row) => row.day >= priorStart && row.day < weekStart);

  const weeks: Array<{ week: string; requests: number; errors: number; latency: number }> = [];
  for (let i = 7; i >= 0; i--) {
    const end = new Date();
    end.setUTCDate(end.getUTCDate() - i * 7);
    const start = new Date(end);
    start.setUTCDate(start.getUTCDate() - 6);
    const startKey = start.toISOString().slice(0, 10);
    const endKey = end.toISOString().slice(0, 10);
    const rows = usage.filter((row) => row.day >= startKey && row.day <= endKey);
    const requests = rows.reduce((sum, row) => sum + row.request_count, 0);
    const errors = rows.reduce((sum, row) => sum + row.error_count, 0);
    const latency = rows.reduce((sum, row) => sum + row.total_latency_ms, 0);
    weeks.push({
      week: `${start.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })} – ${end.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}`,
      requests,
      errors,
      latency: requests ? Math.round(latency / requests) : 0,
    });
  }

  const topUsers = Object.values(
    current.reduce<Record<string, { userId: string; requests: number; errors: number }>>(
      (acc, row) => {
        acc[row.user_id] ??= { userId: row.user_id, requests: 0, errors: 0 };
        acc[row.user_id].requests += row.request_count;
        acc[row.user_id].errors += row.error_count;
        return acc;
      },
      {},
    ),
  )
    .sort((a, b) => b.requests - a.requests)
    .slice(0, 10);

  const profileMap = new Map(profiles.map((profile) => [profile.id, profile]));
  const requests = current.reduce((sum, row) => sum + row.request_count, 0);
  const errors = current.reduce((sum, row) => sum + row.error_count, 0);
  const priorRequests = prior.reduce((sum, row) => sum + row.request_count, 0);
  const latency = current.reduce((sum, row) => sum + row.total_latency_ms, 0);
  const paidInvoices = invoices.filter(
    (invoice) => invoice.status === "paid" && (invoice.paid_at ?? invoice.created_at) >= `${weekStart}T00:00:00.000Z`,
  );

  return {
    weeks,
    series: buildDailySeries(usage, 28),
    current: {
      requests,
      errors,
      priorRequests,
      delta: priorRequests
        ? Math.round(((requests - priorRequests) / priorRequests) * 1000) / 10
        : 100,
      successRate: requests ? Math.round(((requests - errors) / requests) * 1000) / 10 : 100,
      avgLatency: requests ? Math.round(latency / requests) : 0,
      newUsers: profiles.filter((profile) => profile.created_at >= `${weekStart}T00:00:00.000Z`).length,
      revenue: paidInvoices.reduce((sum, invoice) => sum + invoice.amount_cents, 0),
      topEndpoints: buildEndpointUsage(current).slice(0, 7),
      topUsers: topUsers.map((row) => ({
        ...row,
        email: profileMap.get(row.userId)?.email ?? "Unknown",
        plan: profileMap.get(row.userId)?.plan ?? "free",
      })),
    },
  };
}

export async function getAdminAuditLogs(limit = 20): Promise<AdminAuditLog[]> {
  return all("select * from admin_audit_logs order by created_at desc limit ?", limit).map(
    mapAuditLog,
  );
}

export async function getUserBilling(profileId: string) {
  const subRow = get("select * from subscriptions where user_id = ?", profileId);
  const invoices = all("select * from invoices where user_id = ? order by created_at desc", profileId).map(mapInvoice);
  const requests = all("select * from billing_requests where user_id = ? order by created_at desc", profileId).map(mapBillingRequest);

  return {
    subscription: subRow ? mapSubscription(subRow) : null,
    invoices,
    requests,
  };
}

export async function getUserUsageSeries(profileId: string, days = 14) {
  try {
    const since = lastNDays(days)[0];
    const rows = all(
      "select day, request_count, error_count, total_latency_ms from usage_daily where user_id = ? and day >= ?",
      profileId,
      since,
    );
    return buildDailySeries(rows, days);
  } catch {
    return buildDailySeries([], days);
  }
}
