import Link from "next/link";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  KeyRound,
  Sparkles,
  Terminal,
  Zap,
} from "lucide-react";
import { getDashboardData } from "@/lib/data";
import { getApiSettings, getPlatformSettings, requireUser } from "@/lib/auth";
import { API_MAP, planName } from "@/lib/catalog";
import { formatNumber, percent, timeAgo } from "@/lib/utils";
import { UsageChart } from "@/components/usage-chart";
import { CodeBlock } from "@/components/code-block";
import { ApiIcon } from "@/components/api-icon";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const profile = await requireUser();
  const [data, apiSettings, settings] = await Promise.all([
    getDashboardData(profile),
    getApiSettings(),
    getPlatformSettings(),
  ]);

  const firstName = (profile.full_name || profile.email).split(" ")[0].split("@")[0];
  const usagePercent = percent(data.requestsToday, profile.daily_limit || 1);
  const remaining = Math.max(0, profile.daily_limit - data.requestsToday);
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://your-domain.com").replace(/\/$/, "");
  const activeApis = apiSettings.filter((api) => api.enabled).slice(0, 5);
  const hasTraffic = data.total30 > 0;

  const quickstart = `curl "${baseUrl}/api/v1/chatgpt-4o?text=How+are+you%3F" \\
  -H "x-api-key: $SHAWON_API_KEY"`;

  return (
    <div className="page">
      <div className="welcome-row">
        <div>
          <div className="page-eyebrow">
            <span className="badge-dot" /> Workspace overview
          </div>
          <h1 className="welcome-title">
            Welcome back, {firstName}. <span>Here is the pulse.</span>
          </h1>
          <p className="welcome-sub">
            {planName(profile.plan)} plan · {profile.daily_limit.toLocaleString()} requests
            per day · {data.keys.filter((key) => !key.revoked_at).length} active keys
          </p>
        </div>
        <div className="page-actions">
          <Link href="/docs" className="btn btn-outline btn-sm">
            Read docs
          </Link>
          <Link href="/playground" className="btn btn-primary btn-sm">
            <Terminal /> Open playground
          </Link>
        </div>
      </div>

      {settings.announcement && (
        <div className="notice-strip">
          <Sparkles />
          <span>{settings.announcement}</span>
        </div>
      )}

      {data.keys.length === 0 && (
        <div className="notice-strip">
          <KeyRound />
          <span>
            Your workspace is ready. Create your first API key to start sending requests.
          </span>
          <Link
            href="/keys?create=1"
            className="btn btn-primary btn-sm"
            style={{ marginLeft: "auto" }}
          >
            Create key <ArrowRight />
          </Link>
        </div>
      )}

      <div className="grid grid-4">
        <div className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">Requests today</span>
            <span className="stat-icon accent">
              <Zap />
            </span>
          </div>
          <div className="stat-value">
            {formatNumber(data.requestsToday)}
            <small> / {formatNumber(profile.daily_limit)}</small>
          </div>
          <div className="stat-bottom">
            <span className={`badge ${usagePercent >= 90 ? "warn" : "accent"}`}>
              {remaining.toLocaleString()} left
            </span>
            resets at 00:00 UTC
          </div>
        </div>

        <div className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">Requests · 30 days</span>
            <span className="stat-icon">
              <Activity />
            </span>
          </div>
          <div className="stat-value">{formatNumber(data.total30)}</div>
          <div className="stat-bottom">
            <span className="badge">{data.apiCount} APIs available</span>
            across all your keys
          </div>
        </div>

        <div className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">Success rate</span>
            <span className="stat-icon">
              <CheckCircle2 />
            </span>
          </div>
          <div className="stat-value">{hasTraffic ? `${data.successRate}%` : "—"}</div>
          <div className="stat-bottom">
            <span className={`badge ${hasTraffic && data.successRate < 95 ? "warn" : "accent"}`}>
              {formatNumber(data.errors30)} errors
            </span>
            last 30 days
          </div>
        </div>

        <div className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">Avg. latency</span>
            <span className="stat-icon">
              <Clock3 />
            </span>
          </div>
          <div className="stat-value">
            {hasTraffic ? data.avgLatency30 : "—"}
            {hasTraffic && <small> ms</small>}
          </div>
          <div className="stat-bottom">
            <span className="badge">Gateway</span>
            end-to-end response
          </div>
        </div>
      </div>

      <div className="split-main" style={{ marginTop: 14 }}>
        <UsageChart series={data.usageSeries} ranges={[7, 14]} />

        <div className="stack" style={{ gap: 14 }}>
          <div className="card quota-card">
            <div className="quota-head">
              <div>
                <div className="stat-label">Daily quota</div>
                <div className="quota-number" style={{ marginTop: 8 }}>
                  {formatNumber(remaining)} <span>left</span>
                </div>
              </div>
              <span className={`badge ${usagePercent >= 90 ? "warn" : "accent"}`}>
                {usagePercent}% used
              </span>
            </div>
            <div className={`progress${usagePercent >= 90 ? " warn" : ""}`}>
              <span style={{ width: `${Math.min(usagePercent, 100)}%` }} />
            </div>
            <div className="quota-meta">
              <span>
                {formatNumber(data.requestsToday)} / {formatNumber(profile.daily_limit)}
              </span>
              <span>Resets 00:00 UTC</span>
            </div>
            <div className="divider" />
            <div className="kv-list">
              <div className="kv-row">
                <span className="kv-key">Plan</span>
                <span className="kv-value">{planName(profile.plan)}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Rate limit</span>
                <span className="kv-value">{profile.rate_limit_per_min} req / min</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Active keys</span>
                <span className="kv-value">
                  {data.keys.filter((key) => !key.revoked_at).length}
                </span>
              </div>
            </div>
            <Link
              href="/billing"
              className="btn btn-outline btn-sm"
              style={{ width: "100%", marginTop: 14 }}
            >
              Increase your limits <ArrowUpRight />
            </Link>
          </div>
        </div>
      </div>

      <div className="two-col" style={{ marginTop: 14 }}>
        <div className="card quickstart">
          <div className="card-header" style={{ padding: 0, border: 0, marginBottom: 12 }}>
            <div>
              <div className="card-title">Quickstart</div>
              <div className="card-subtitle">Your first request, ready to paste.</div>
            </div>
            <span className="badge">
              <Terminal /> cURL
            </span>
          </div>
          <CodeBlock code={quickstart} label="shell · chatgpt-4o" />
          <div className="hint" style={{ marginTop: 11 }}>
            Replace <code className="inline-code">$SHAWON_API_KEY</code> with a key from{" "}
            <Link href="/keys" style={{ color: "var(--accent)" }}>
              API Keys
            </Link>
            . All keys share this account&apos;s daily quota.
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Live endpoints</div>
              <div className="card-subtitle">{activeApis.length} of {data.apiCount} shown</div>
            </div>
            <Link href="/docs" className="btn btn-ghost btn-sm">
              All APIs <ArrowUpRight />
            </Link>
          </div>
          <div className="card-body" style={{ paddingTop: 4, paddingBottom: 8 }}>
            <div className="api-mini-list">
              {activeApis.map((api) => (
                <Link href={`/docs#${api.slug}`} className="api-mini" key={api.slug}>
                  <span className="api-mini-icon">
                    <ApiIcon slug={api.slug} />
                  </span>
                  <span>
                    <div className="api-mini-name">{api.name}</div>
                    <div className="api-mini-path">/api/v1/{api.slug}</div>
                  </span>
                  <span className="api-mini-status badge accent">
                    <span className="dot" /> Live
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <div className="card-header">
          <div>
            <div className="card-title">Recent requests</div>
            <div className="card-subtitle">The last few calls across your workspace</div>
          </div>
          <Link href="/usage" className="btn btn-ghost btn-sm">
            Full analytics <ArrowUpRight />
          </Link>
        </div>
        {data.recentLogs.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">
              <Terminal />
            </div>
            <div className="empty-title">No requests yet</div>
            <div className="empty-copy">
              Open the playground or send your first cURL request. Activity appears here
              instantly.
            </div>
            <Link href="/playground" className="btn btn-primary btn-sm" style={{ marginTop: 15 }}>
              Test an endpoint <ArrowRight />
            </Link>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Endpoint</th>
                  <th>Status</th>
                  <th>Latency</th>
                  <th>Key</th>
                  <th>Time</th>
                  <th>Request</th>
                </tr>
              </thead>
              <tbody>
                {data.recentLogs.map((log) => {
                  const api = API_MAP[log.endpoint];
                  const success = log.status_code < 400;
                  return (
                    <tr key={log.id}>
                      <td className="strong">{api?.name ?? log.endpoint}</td>
                      <td>
                        <span className={`badge ${success ? "accent" : "danger"}`}>
                          <span className="badge-dot" /> {log.status_code}
                        </span>
                      </td>
                      <td>{log.latency_ms} ms</td>
                      <td className="mono-cell">
                        {data.keys.find((key) => key.id === log.key_id)?.key_prefix ?? "—"}
                      </td>
                      <td>{timeAgo(log.created_at)}</td>
                      <td className="mono-cell">{log.request_id.slice(0, 8)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
