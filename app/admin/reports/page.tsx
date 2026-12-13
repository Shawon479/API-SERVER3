import Link from "next/link";
import {
  ArrowDownRight,
  ArrowUpRight,
  Download,
  Gauge,
  ScrollText,
  TrendingUp,
  UserPlus,
  Wallet,
} from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getAdminReports } from "@/lib/data";
import { API_MAP, planName } from "@/lib/catalog";
import { formatMoney, formatNumber, percent } from "@/lib/utils";
import { UsageChart } from "@/components/usage-chart";

export const dynamic = "force-dynamic";

export default async function AdminReportsPage() {
  await requireAdmin();
  const report = await getAdminReports();
  const week = report.current;
  const peakWeek = Math.max(1, ...report.weeks.map((item) => item.requests));

  return (
    <div className="page">
      <div className="page-header admin-title">
        <div>
          <div className="page-eyebrow">Reporting</div>
          <h1 className="page-title">Weekly reports</h1>
          <p className="page-subtitle">
            Growth, reliability, endpoint mix and account concentration for the last four
            weeks. Export a snapshot for the weekly review.
          </p>
        </div>
        <div className="page-actions">
          <a href="/api/admin/reports/export" className="btn btn-primary btn-sm">
            <Download /> Export weekly CSV
          </a>
          <Link href="/admin/logs" className="btn btn-ghost btn-sm">
            <ScrollText /> Inspect logs
          </Link>
        </div>
      </div>

      <div className="admin-kpi-row">
        <div className="card admin-kpi">
          <div className="stat-label">Requests this week</div>
          <div className="stat-value">{formatNumber(week.requests)}</div>
          <div className="stat-bottom">
            <span className={`trend ${week.delta >= 0 ? "up" : "down"}`}>
              {week.delta >= 0 ? <ArrowUpRight size={11} /> : <ArrowDownRight size={11} />}
              {week.delta >= 0 ? "+" : ""}
              {week.delta}%
            </span>
            <span className="faint" style={{ fontSize: 9.5 }}>
              vs prior week
            </span>
          </div>
        </div>
        <div className="card admin-kpi">
          <div className="stat-label">Success rate</div>
          <div className="stat-value">{week.requests ? `${week.successRate}%` : "—"}</div>
          <div className="stat-bottom">
            <span className={`badge ${week.errors ? "warn" : "accent"}`}>
              {formatNumber(week.errors)} errors
            </span>
          </div>
        </div>
        <div className="card admin-kpi">
          <div className="stat-label">Average latency</div>
          <div className="stat-value">{week.requests ? `${week.avgLatency}ms` : "—"}</div>
          <div className="stat-bottom">
            <span className="badge">
              <Gauge /> all endpoints
            </span>
          </div>
        </div>
        <div className="card admin-kpi">
          <div className="stat-label">New users</div>
          <div className="stat-value">{formatNumber(week.newUsers)}</div>
          <div className="stat-bottom">
            <span className="badge">
              <UserPlus /> this week
            </span>
          </div>
        </div>
        <div className="card admin-kpi">
          <div className="stat-label">Revenue</div>
          <div className="stat-value">{formatMoney(week.revenue)}</div>
          <div className="stat-bottom">
            <span className="badge accent">
              <Wallet /> collected
            </span>
          </div>
        </div>
        <div className="card admin-kpi">
          <div className="stat-label">Top endpoint</div>
          <div className="stat-value" style={{ fontSize: 14, lineHeight: 1.5 }}>
            {week.topEndpoints[0]
              ? API_MAP[week.topEndpoints[0].endpoint]?.name ??
                week.topEndpoints[0].endpoint
              : "—"}
          </div>
          <div className="stat-bottom">
            <span className="badge">
              {week.topEndpoints[0]
                ? `${percent(week.topEndpoints[0].requests, week.requests || 1)}% of traffic`
                : "No traffic"}
            </span>
          </div>
        </div>
      </div>

      <div className="report-grid" style={{ marginTop: 14 }}>
        <UsageChart
          series={report.series}
          title="Daily platform traffic"
          subtitle="Every gateway request across the last 28 days"
          ranges={[7, 14, 28]}
        />

        <div className="card report-hero">
          <div className="report-hero-label">Weekly review</div>
          <div className="report-hero-value">{formatNumber(week.requests)}</div>
          <div className="inline">
            <span className={`trend ${week.delta >= 0 ? "up" : "down"}`}>
              {week.delta >= 0 ? "+" : ""}
              {week.delta}%
            </span>
            <span className="faint" style={{ fontSize: 10 }}>
              week over week
            </span>
          </div>
          <div className="report-metrics">
            <div className="report-metric">
              <strong>{week.successRate}%</strong>
              <span>success rate</span>
            </div>
            <div className="report-metric">
              <strong>{week.avgLatency}ms</strong>
              <span>avg latency</span>
            </div>
            <div className="report-metric">
              <strong>{formatNumber(week.priorRequests)}</strong>
              <span>prior week</span>
            </div>
          </div>
          <div className="divider" />
          <div className="kv-list">
            <div className="kv-row">
              <span className="kv-key">New accounts</span>
              <span className="kv-value">{formatNumber(week.newUsers)}</span>
            </div>
            <div className="kv-row">
              <span className="kv-key">Revenue collected</span>
              <span className="kv-value">{formatMoney(week.revenue)}</span>
            </div>
            <div className="kv-row">
              <span className="kv-key">Endpoints active</span>
              <span className="kv-value">{week.topEndpoints.length}</span>
            </div>
          </div>
          <a
            href="/api/admin/reports/export"
            className="btn btn-outline btn-sm"
            style={{ width: "100%", marginTop: 14 }}
          >
            <Download /> Download this report
          </a>
        </div>
      </div>

      <div className="two-col" style={{ marginTop: 14 }}>
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Endpoint mix</div>
              <div className="card-subtitle">Share of requests this week</div>
            </div>
            <span className="badge">{formatNumber(week.requests)} calls</span>
          </div>
          <div className="card-body">
            {week.topEndpoints.length === 0 ? (
              <div className="empty-state" style={{ padding: "26px 10px" }}>
                <div className="empty-copy">No endpoint traffic this week.</div>
              </div>
            ) : (
              week.topEndpoints.map((endpoint) => {
                const share = percent(endpoint.requests, week.requests || 1);
                return (
                  <div key={endpoint.endpoint} style={{ marginBottom: 14 }}>
                    <div className="field-row" style={{ marginBottom: 5 }}>
                      <span style={{ fontSize: 11.5, fontWeight: 600 }}>
                        {API_MAP[endpoint.endpoint]?.name ?? endpoint.endpoint}
                      </span>
                      <span className="faint" style={{ fontSize: 10 }}>
                        {formatNumber(endpoint.requests)} · {share}% · {endpoint.latency}ms
                      </span>
                    </div>
                    <div className="progress" style={{ height: 4 }}>
                      <span style={{ width: `${Math.max(share, endpoint.requests ? 2 : 0)}%` }} />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Top accounts</div>
              <div className="card-subtitle">By requests this week</div>
            </div>
            <Link href="/admin/users" className="btn btn-ghost btn-sm">
              All users <ArrowUpRight />
            </Link>
          </div>
          {week.topUsers.length === 0 ? (
            <div className="empty-state" style={{ padding: "26px 10px" }}>
              <div className="empty-copy">No account activity this week.</div>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Account</th>
                    <th>Plan</th>
                    <th>Requests</th>
                    <th>Errors</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {week.topUsers.map((user) => (
                    <tr key={user.userId}>
                      <td>
                        <div className="strong">{user.email}</div>
                      </td>
                      <td>
                        <span className="badge">{planName(user.plan)}</span>
                      </td>
                      <td>{formatNumber(user.requests)}</td>
                      <td>{formatNumber(user.errors)}</td>
                      <td style={{ textAlign: "right" }}>
                        <Link
                          href={`/admin/users/${user.userId}`}
                          className="btn btn-ghost btn-sm"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <div className="card-header">
          <div>
            <div className="card-title">Eight-week trend</div>
            <div className="card-subtitle">
              Weekly aggregates from the daily usage ledger
            </div>
          </div>
          <span className="badge accent">
            <TrendingUp /> {report.weeks.length} weeks
          </span>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Week</th>
                <th>Requests</th>
                <th>Errors</th>
                <th>Success</th>
                <th>Avg latency</th>
                <th>Volume</th>
              </tr>
            </thead>
            <tbody>
              {report.weeks.map((item) => {
                const success = item.requests
                  ? Math.round(((item.requests - item.errors) / item.requests) * 1000) / 10
                  : 100;
                return (
                  <tr key={item.week}>
                    <td className="strong">{item.week}</td>
                    <td>{formatNumber(item.requests)}</td>
                    <td>{formatNumber(item.errors)}</td>
                    <td>
                      <span className={`badge ${success >= 99 ? "accent" : success >= 95 ? "warn" : "danger"}`}>
                        {success}%
                      </span>
                    </td>
                    <td>{item.requests ? `${item.latency}ms` : "—"}</td>
                    <td style={{ minWidth: 140 }}>
                      <div className="progress" style={{ height: 4 }}>
                        <span
                          style={{
                            width: `${Math.max(percent(item.requests, peakWeek), item.requests ? 2 : 0)}%`,
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-2" style={{ marginTop: 14 }}>
        <div className="card card-pad">
          <div className="card-title">How this report is built</div>
          <div className="hint" style={{ marginTop: 6, lineHeight: 1.7 }}>
            The weekly report aggregates the daily usage ledger, which is written by the
            gateway on every request. Revenue counts paid invoices only. The CSV export
            includes the summary, eight-week trend, endpoint mix and top accounts.
          </div>
        </div>
        <div className="card card-pad">
          <div className="card-title">Operational notes</div>
          <div className="hint" style={{ marginTop: 6, lineHeight: 1.7 }}>
            For a deeper investigation, filter request logs by account, endpoint, status code
            or date. Every log row includes latency, an error code and a hashed IP, and stays
            available to admins for export.
          </div>
          <Link href="/admin/logs" className="btn btn-outline btn-sm" style={{ marginTop: 12 }}>
            Open request logs <ArrowUpRight />
          </Link>
        </div>
      </div>
    </div>
  );
}
