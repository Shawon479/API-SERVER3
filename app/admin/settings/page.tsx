import { existsSync, statSync } from "node:fs";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Download,
  Gauge,
  Globe,
  Lock,
  Megaphone,
  Save,
  ShieldCheck,
  Trash2,
  Users,
  XCircle,
} from "lucide-react";
import { requireAdmin, getPlatformSettings } from "@/lib/auth";
import { getAdminAuditLogs } from "@/lib/data";
import { getSqlitePath, get } from "@/lib/db";
import { isUpstreamConfigured } from "@/lib/upstreams";
import { API_CATALOG, CATEGORY_META, CATEGORY_ORDER } from "@/lib/catalog";
import { formatBytes, formatDateTime, formatNumber, timeAgo } from "@/lib/utils";
import {
  clearRateLimitsAction,
  updatePlatformSettingsAction,
} from "@/lib/admin-actions";
import { ConfirmButton } from "@/components/confirm-button";

export const dynamic = "force-dynamic";

function envReady(name: string) {
  const value = process.env[name];
  if (!value) return false;
  return !/^(your[-_]|replace[-_]|example[-_]|changeme|todo)/i.test(value.trim());
}

export default async function AdminSettingsPage() {
  await requireAdmin();
  const [settings, auditLogs] = await Promise.all([
    getPlatformSettings(),
    getAdminAuditLogs(18),
  ]);

  const configuredUpstreams = API_CATALOG.filter((api) =>
    isUpstreamConfigured(api.slug),
  ).length;
  const adultCount = API_CATALOG.filter((api) => api.adult).length;
  const adultGrants =
    get<{ c: number }>("select count(*) as c from profiles where adult_access = 1")?.c ?? 0;
  const categoryCounts = CATEGORY_ORDER.map((category) => ({
    category,
    count: API_CATALOG.filter((api) => api.category === category).length,
  })).filter((item) => item.count > 0);

  const dbPath = getSqlitePath();
  let dbSize = 0;
  let dbModified: string | null = null;
  try {
    const stats = statSync(dbPath);
    dbSize = stats.size;
    dbModified = stats.mtime.toISOString();
  } catch {
    // Database file not created yet.
  }
  const checks = [
    { label: `Local SQLite database (${getSqlitePath()})`, ok: existsSync(getSqlitePath()) },
    {
      label: `Adult (18+) catalog (${adultCount} endpoints)`,
      ok: settings.adult_enabled,
      warn: false,
    },
    { label: "Site URL", ok: envReady("NEXT_PUBLIC_SITE_URL") },
    {
      label: `Upstream endpoints (${configuredUpstreams}/${API_CATALOG.length})`,
      ok: configuredUpstreams === API_CATALOG.length,
      warn: configuredUpstreams > 0 && configuredUpstreams < API_CATALOG.length,
    },
  ];

  return (
    <div className="page">
      <div className="page-header admin-title">
        <div>
          <div className="page-eyebrow">Platform</div>
          <h1 className="page-title">Controls</h1>
          <p className="page-subtitle">
            Global throttles, signup policy, maintenance mode and a live audit trail. Every
            change is recorded with the admin who made it.
          </p>
        </div>
        <div className="page-actions">
          <Link href="/admin/apis" className="btn btn-outline btn-sm">
            <Gauge /> Endpoint limits
          </Link>
          <Link href="/admin/logs" className="btn btn-ghost btn-sm">
            <Activity /> Live traffic
          </Link>
        </div>
      </div>

      {settings.maintenance_mode && (
        <div className="form-message error" style={{ marginBottom: 14 }}>
          <AlertTriangle size={14} /> Maintenance mode is on. Every gateway request is
          currently rejected with a 503 response.
        </div>
      )}

      <div className="grid grid-4">
        <div className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">Gateway throttle</span>
            <span className="stat-icon">
              <Gauge />
            </span>
          </div>
          <div className="stat-value">
            {formatNumber(settings.global_api_rpm)}
            <small> / min</small>
          </div>
          <div className="stat-bottom">
            <span className="badge">All accounts</span>
            global ceiling
          </div>
        </div>
        <div className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">IP abuse guard</span>
            <span className="stat-icon">
              <ShieldCheck />
            </span>
          </div>
          <div className="stat-value">
            {formatNumber(settings.global_ip_rpm)}
            <small> / min</small>
          </div>
          <div className="stat-bottom">
            <span className="badge">Hashed</span>
            IP buckets
          </div>
        </div>
        <div className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">New account quota</span>
            <span className="stat-icon accent">
              <Users />
            </span>
          </div>
          <div className="stat-value">
            {formatNumber(settings.default_daily_limit)}
            <small> / day</small>
          </div>
          <div className="stat-bottom">
            <span className="badge">{settings.default_rate_limit_per_min} / min</span>
            default limits
          </div>
        </div>
        <div className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">Mode</span>
            <span className="stat-icon">
              <Globe />
            </span>
          </div>
          <div className="stat-value" style={{ fontSize: 20 }}>
            {settings.maintenance_mode ? "Maintenance" : settings.signup_enabled ? "Live" : "Invite only"}
          </div>
          <div className="stat-bottom">
            <span className={`badge ${settings.maintenance_mode ? "danger" : "accent"}`}>
              {settings.maintenance_mode ? "API paused" : "Gateway accepting traffic"}
            </span>
            {settings.signup_enabled ? "signup open" : "signup closed"}
          </div>
        </div>
      </div>

      <div className="settings-grid" style={{ marginTop: 14 }}>
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Global settings</div>
              <div className="card-subtitle">Changes are enforced on the next request</div>
            </div>
            <span className="badge warn">Admin only</span>
          </div>
          <form className="card-body" action={updatePlatformSettingsAction}>
            <div className="form-grid">
              <div className="field">
                <label className="label" htmlFor="default-daily-limit">
                  Default daily quota
                </label>
                <input
                  id="default-daily-limit"
                  className="input"
                  name="default_daily_limit"
                  type="number"
                  min={0}
                  defaultValue={settings.default_daily_limit}
                />
                <span className="hint">Applies to new accounts created with the auth trigger.</span>
              </div>
              <div className="field">
                <label className="label" htmlFor="default-rpm">
                  Default requests / minute
                </label>
                <input
                  id="default-rpm"
                  className="input"
                  name="default_rate_limit_per_min"
                  type="number"
                  min={0}
                  defaultValue={settings.default_rate_limit_per_min}
                />
                <span className="hint">Per-account minute limit for new accounts.</span>
              </div>
              <div className="field">
                <label className="label" htmlFor="global-api-rpm">
                  Gateway requests / minute
                </label>
                <input
                  id="global-api-rpm"
                  className="input"
                  name="global_api_rpm"
                  type="number"
                  min={0}
                  defaultValue={settings.global_api_rpm}
                />
                <span className="hint">Hard ceiling across every account and endpoint.</span>
              </div>
              <div className="field">
                <label className="label" htmlFor="global-ip-rpm">
                  Per-IP requests / minute
                </label>
                <input
                  id="global-ip-rpm"
                  className="input"
                  name="global_ip_rpm"
                  type="number"
                  min={0}
                  defaultValue={settings.global_ip_rpm}
                />
                <span className="hint">Abuse guard. IPs are hashed before storage.</span>
              </div>
              <div className="field span-2">
                <label className="label" htmlFor="announcement">
                  Announcement banner
                </label>
                <textarea
                  id="announcement"
                  className="textarea"
                  name="announcement"
                  maxLength={500}
                  defaultValue={settings.announcement}
                  placeholder="Optional message shown on user dashboards."
                />
                <span className="hint">Leave empty to hide the banner. Max 500 characters.</span>
              </div>
              <div className="field">
                <label className="label" htmlFor="support-email">
                  Support email
                </label>
                <input
                  id="support-email"
                  className="input"
                  name="support_email"
                  type="email"
                  defaultValue={settings.support_email}
                />
              </div>
              <div className="field" style={{ justifyContent: "flex-end" }}>
                <label className="check">
                  <input
                    type="checkbox"
                    name="maintenance_mode"
                    defaultChecked={settings.maintenance_mode}
                  />
                  Maintenance mode — block all API traffic
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    name="signup_enabled"
                    defaultChecked={settings.signup_enabled}
                  />
                  Allow new account signups
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    name="adult_enabled"
                    defaultChecked={settings.adult_enabled}
                  />
                  Enable 18+ adult endpoints
                </label>
              </div>
            </div>
            <div className="inline form-actions" style={{ marginTop: 15, justifyContent: "flex-end" }}>
              <button className="btn btn-primary" type="submit">
                <Save /> Save platform settings
              </button>
            </div>
          </form>
        </div>

        <div className="stack" style={{ gap: 14 }}>
          <div className="card card-pad">
            <div className="card-title" style={{ marginBottom: 10 }}>
              Environment checks
            </div>
            <div className="stack" style={{ gap: 8 }}>
              {checks.map((check) => (
                <div className="field-row" key={check.label}>
                  <span className="hint" style={{ fontSize: 10.5 }}>
                    {check.label}
                  </span>
                  <span
                    className={`badge ${
                      check.ok ? "accent" : check.warn ? "warn" : "danger"
                    }`}
                  >
                    {check.ok ? (
                      <CheckCircle2 />
                    ) : check.warn ? (
                      <AlertTriangle />
                    ) : (
                      <XCircle />
                    )}
                    {check.ok ? "Ready" : check.warn ? "Partial" : "Missing"}
                  </span>
                </div>
              ))}
            </div>
            <div className="divider" />
            <div className="hint" style={{ lineHeight: 1.7 }}>
              Values are checked server-side only. Upstream URLs are never rendered, logged or
              sent to the browser.
            </div>
          </div>

          <div className="card card-pad">
            <div className="card-title" style={{ marginBottom: 6 }}>
              Security posture
            </div>
            <div className="kv-list">
              <div className="kv-row">
                <span className="kv-key">Authentication</span>
                <span className="kv-value">
                  <Lock size={12} /> self-hosted sessions
                </span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Application data</span>
                <span className="kv-value">local SQLite</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">API key storage</span>
                <span className="kv-value">SHA-256 hash</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Rate limiter</span>
                <span className="kv-value">atomic SQLite</span>
              </div>
            </div>
          </div>

          <div className="card card-pad">
            <div className="card-title" style={{ marginBottom: 6 }}>
              Catalog breakdown
            </div>
            <div className="hint" style={{ marginBottom: 10, lineHeight: 1.6 }}>
              {API_CATALOG.length} endpoints across {categoryCounts.length} categories. The 18+
              catalog is gated by a per-account permission and this global switch.
            </div>
            <div className="kv-list">
              {categoryCounts.map((item) => (
                <div className="kv-row" key={item.category}>
                  <span className="kv-key">{CATEGORY_META[item.category].label}</span>
                  <span className="kv-value">{item.count}</span>
                </div>
              ))}
              <div className="kv-row">
                <span className="kv-key">Adult switch</span>
                <span className={`badge ${settings.adult_enabled ? "accent" : "danger"}`}>
                  {settings.adult_enabled ? "Enabled" : "Disabled"}
                </span>
              </div>
              <div className="kv-row">
                <span className="kv-key">18+ grants</span>
                <span className="kv-value">{adultGrants} accounts</span>
              </div>
            </div>
            <Link href="/admin/apis" className="btn btn-outline btn-sm" style={{ width: "100%", marginTop: 12, justifyContent: "center" }}>
              Manage endpoints
            </Link>
          </div>

          <div className="card card-pad">
            <div className="card-title" style={{ marginBottom: 6 }}>
              Local database
            </div>
            <div className="hint" style={{ marginBottom: 10, lineHeight: 1.6 }}>
              Every profile, key, request log, invoice and setting lives in one SQLite file
              inside the project folder.
            </div>
            <div className="kv-list">
              <div className="kv-row">
                <span className="kv-key">File</span>
                <span
                  className="kv-value"
                  style={{ fontSize: 9, wordBreak: "break-all", textAlign: "right" }}
                >
                  {dbPath}
                </span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Size</span>
                <span className="kv-value">{formatBytes(dbSize)}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Modified</span>
                <span className="kv-value">{formatDateTime(dbModified)}</span>
              </div>
            </div>
            <a
              href="/api/admin/database/download"
              className="btn btn-primary btn-sm"
              style={{ width: "100%", justifyContent: "center", marginTop: 12 }}
              download
            >
              <Download /> Download database (.db)
            </a>
            <div className="hint" style={{ marginTop: 8, fontSize: 9.5 }}>
              The file is checkpointed before download, so it always includes the latest
              writes.
            </div>
          </div>

          <div className="card card-pad">
            <div className="card-title" style={{ marginBottom: 7 }}>
              Danger zone
            </div>
            <div className="hint" style={{ marginBottom: 11 }}>
              Clearing rate-limit buckets immediately resets every per-minute window. Daily
              quotas are not affected.
            </div>
            <form action={clearRateLimitsAction}>
              <ConfirmButton
                className="btn btn-danger btn-sm"
                message="Clear every rate-limit bucket? Current minute windows will reset for all users."
              >
                <Trash2 /> Clear rate-limit buckets
              </ConfirmButton>
            </form>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <div className="card-header">
          <div>
            <div className="card-title">Announcement preview</div>
            <div className="card-subtitle">How the current banner reads to users</div>
          </div>
          <span className="badge">
            <Megaphone /> {settings.announcement ? "Visible" : "Hidden"}
          </span>
        </div>
        <div className="card-body">
          {settings.announcement ? (
            <div className="form-message success">{settings.announcement}</div>
          ) : (
            <div className="hint">No announcement is published right now.</div>
          )}
        </div>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <div className="card-header">
          <div>
            <div className="card-title">Admin audit trail</div>
            <div className="card-subtitle">
              Latest {auditLogs.length} privileged actions across the platform
            </div>
          </div>
          <span className="badge accent">
            <ShieldCheck /> Audited
          </span>
        </div>
        {auditLogs.length === 0 ? (
          <div className="empty-state" style={{ padding: 30 }}>
            <div className="empty-copy">No admin actions recorded yet.</div>
          </div>
        ) : (
          <div className="card-body" style={{ paddingTop: 12 }}>
            {auditLogs.map((log) => {
              const meta = Object.entries(log.metadata ?? {})
                .map(([key, value]) => `${key}: ${String(value)}`)
                .join(" · ");
              return (
                <div className="audit-row" key={log.id}>
                  <span className="audit-dot" />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="audit-action">
                      {log.action.replace(/[._]/g, " ")}
                      {log.target_type && (
                        <span className="badge" style={{ marginLeft: 6 }}>
                          {log.target_type}
                        </span>
                      )}
                    </div>
                    <div className="audit-meta">
                      {log.admin_email} · {formatDateTime(log.created_at)} ·{" "}
                      {timeAgo(log.created_at)}
                      {meta ? ` · ${meta}` : ""}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="grid grid-2" style={{ marginTop: 14 }}>
        <div className="card card-pad">
          <div className="card-title">How global throttling is enforced</div>
          <div className="hint" style={{ marginTop: 6, lineHeight: 1.7 }}>
            Every gateway call consumes four atomic counters: account per-minute, endpoint
            per-minute, gateway-wide per-minute and per-IP per-minute. The database function
            either increments all of them or rejects the request with a retry window, so
            serverless instances cannot race past the limits.
          </div>
        </div>
        <div className="card card-pad">
          <div className="card-title">Upstream privacy</div>
          <div className="hint" style={{ marginTop: 6, lineHeight: 1.7 }}>
            Official provider URLs are read from server environment variables only, prefixed
            without <code>NEXT_PUBLIC_</code>. Responses are recursively sanitized so provider
            names and credits are replaced with Shawon before anything reaches a client.
          </div>
        </div>
      </div>
    </div>
  );
}
