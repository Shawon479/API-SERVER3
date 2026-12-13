import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  Gauge,
  ShieldAlert,
  Zap,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getUserAnalytics } from "@/lib/data";
import { API_MAP } from "@/lib/catalog";
import { formatNumber, percent, timeAgo } from "@/lib/utils";
import { UsageChart } from "@/components/usage-chart";

export const dynamic = "force-dynamic";

export default async function UsagePage() {
  const profile = await requireUser();
  const data = await getUserAnalytics(profile, 90);
  const traffic = data.total > 0;
  const remainingToday = Math.max(0, profile.daily_limit - data.requestsToday);
  const maxEndpoint = Math.max(1, ...data.endpointUsage.map((endpoint) => endpoint.requests));

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Analytics</div>
          <h1 className="page-title">Usage &amp; limits</h1>
          <p className="page-subtitle">
            A clear view of request volume, endpoint performance and the controls that keep
            your account healthy.
          </p>
        </div>
        <div className="page-actions">
          <Link href="/docs#rate-limits" className="btn btn-outline btn-sm">
            <ShieldAlert /> Limit rules
          </Link>
          <Link href="/playground" className="btn btn-primary btn-sm">
            <Zap /> Send a request
          </Link>
        </div>
      </div>

      <div className="grid grid-4">
        <div className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">Used today</span>
            <span className="stat-icon accent">
              <Gauge />
            </span>
          </div>
          <div className="stat-value">
            {formatNumber(data.requestsToday)}
            <small> / {formatNumber(profile.daily_limit)}</small>
          </div>
          <div className="stat-bottom">
            <span className="badge accent">{formatNumber(remainingToday)} left</span>
            {profile.rate_limit_per_min} req / min throttle
          </div>
        </div>
        <div className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">Requests · 90 days</span>
            <span className="stat-icon">
              <Activity />
            </span>
          </div>
          <div className="stat-value">{formatNumber(data.total)}</div>
          <div className="stat-bottom">
            <span className="badge">{data.keys.filter((key) => !key.revoked_at).length} keys</span>
            across your workspace
          </div>
        </div>
        <div className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">Success rate</span>
            <span className="stat-icon">
              <CheckCircle2 />
            </span>
          </div>
          <div className="stat-value">{traffic ? `${data.successRate}%` : "—"}</div>
          <div className="stat-bottom">
            <span className={`badge ${data.errors ? "warn" : "accent"}`}>
              {formatNumber(data.errors)} errors
            </span>
            90-day window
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
            {traffic ? data.avgLatency : "—"}
            {traffic && <small> ms</small>}
          </div>
          <div className="stat-bottom">
            <span className="badge">End-to-end</span>
            gateway response
          </div>
        </div>
      </div>

      <div style={{ marginTop: 14 }}>
        <UsageChart
          series={data.series}
          ranges={[7, 30, 90]}
          title="Request analytics"
          subtitle="Daily volume across all API keys"
        />
      </div>

      <div className="two-col" style={{ marginTop: 14 }}>
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Endpoint breakdown</div>
              <div className="card-subtitle">Last 90 days</div>
            </div>
            <span className="badge">{data.endpointUsage.length} used</span>
          </div>
          {data.endpointUsage.length === 0 ? (
            <div className="empty-state">
              <div className="empty-title">No endpoint data yet</div>
              <div className="empty-copy">Send a request to see which APIs you rely on.</div>
            </div>
          ) : (
            <div className="card-body">
              {data.endpointUsage.map((endpoint) => {
                const api = API_MAP[endpoint.endpoint];
                const width = percent(endpoint.requests, maxEndpoint);
                return (
                  <div key={endpoint.endpoint} style={{ marginBottom: 15 }}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 12,
                        fontSize: 11.5,
                        marginBottom: 6,
                      }}
                    >
                      <span style={{ fontWeight: 600 }}>
                        {api?.name ?? endpoint.endpoint}
                      </span>
                      <span className="faint">
                        {formatNumber(endpoint.requests)} req · {endpoint.latency} ms
                      </span>
                    </div>
                    <div className="progress" style={{ height: 4 }}>
                      <span style={{ width: `${Math.max(2, width)}%` }} />
                    </div>
                    {endpoint.errors > 0 && (
                      <div className="faint" style={{ fontSize: 9.5, marginTop: 3 }}>
                        {formatNumber(endpoint.errors)} errors
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="stack" style={{ gap: 14 }}>
          <div className="card card-pad">
            <div className="card-title" style={{ marginBottom: 11 }}>
              Your guardrails
            </div>
            <div className="kv-list">
              <div className="kv-row">
                <span className="kv-key">Daily quota</span>
                <span className="kv-value">{formatNumber(profile.daily_limit)} req</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Per-minute limit</span>
                <span className="kv-value">{profile.rate_limit_per_min} req</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Active keys</span>
                <span className="kv-value">
                  {data.keys.filter((key) => !key.revoked_at).length}
                </span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Quota reset</span>
                <span className="kv-value">00:00 UTC daily</span>
              </div>
            </div>
            <div className="form-message" style={{ marginTop: 13 }}>
              Every key on this account shares the same quota and per-minute limit.
            </div>
          </div>

          <div className="card card-pad">
            <div className="card-title" style={{ marginBottom: 5 }}>
              Need more headroom?
            </div>
            <div className="hint">
              Upgrade your plan to raise both the daily quota and the per-minute throttle.
            </div>
            <Link href="/billing" className="btn btn-outline btn-sm" style={{ marginTop: 13 }}>
              View plans <ArrowUpRight />
            </Link>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <div className="card-header">
          <div>
            <div className="card-title">Recent requests</div>
            <div className="card-subtitle">Last 100 logged requests</div>
          </div>
        </div>
        {data.recentLogs.length === 0 ? (
          <div className="empty-state">
            <div className="empty-title">Nothing logged yet</div>
            <div className="empty-copy">Your request history will appear here.</div>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Endpoint</th>
                  <th>Status</th>
                  <th>Latency</th>
                  <th>Error</th>
                  <th>Time</th>
                  <th>Request ID</th>
                </tr>
              </thead>
              <tbody>
                {data.recentLogs.slice(0, 30).map((log) => (
                  <tr key={log.id}>
                    <td className="strong">{API_MAP[log.endpoint]?.name ?? log.endpoint}</td>
                    <td>
                      <span className={`badge ${log.status_code < 400 ? "accent" : "danger"}`}>
                        {log.status_code}
                      </span>
                    </td>
                    <td>{log.latency_ms} ms</td>
                    <td className="mono-cell">{log.error_code ?? "—"}</td>
                    <td>{timeAgo(log.created_at)}</td>
                    <td className="mono-cell">{log.request_id.slice(0, 8)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
