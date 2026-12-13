import Link from "next/link";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  CheckCircle2,
  CreditCard,
  FileBarChart,
  KeyRound,
  ReceiptText,
  ScrollText,
  ShieldCheck,
  UserPlus,
  Users,
  Wallet,
  Zap,
} from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getAdminOverview } from "@/lib/data";
import { API_MAP, planName } from "@/lib/catalog";
import { formatMoney, formatNumber, timeAgo } from "@/lib/utils";
import { UsageChart } from "@/components/usage-chart";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  await requireAdmin();
  const data = await getAdminOverview();
  const weekly = data.series.slice(-7).reduce((sum, point) => sum + point.requests, 0);
  const topEndpoint = data.topEndpoints[0];

  return (
    <div className="page">
      <div className="page-header admin-title">
        <div>
          <div className="page-eyebrow">Control plane</div>
          <h1 className="page-title">Platform overview</h1>
          <p className="page-subtitle">
            Users, traffic, revenue and API health — all in one place. Every action below is
            auditable.
          </p>
        </div>
        <div className="page-actions">
          <Link href="/admin/logs" className="btn btn-outline btn-sm">
            <ScrollText /> Request logs
          </Link>
          <Link href="/admin/reports" className="btn btn-primary btn-sm">
            <FileBarChart /> Weekly report
          </Link>
        </div>
      </div>

      <div className="admin-kpi-row">
        <div className="card admin-kpi">
          <div className="stat-label">Total users</div>
          <div className="stat-value">{formatNumber(data.totalUsers)}</div>
          <div className="stat-bottom">
            <span className="badge accent">+{data.newThisWeek} this week</span>
          </div>
        </div>
        <div className="card admin-kpi">
          <div className="stat-label">Requests today</div>
          <div className="stat-value">{formatNumber(data.requestsToday)}</div>
          <div className="stat-bottom">
            <span className="badge">{formatNumber(data.requests7)} this week</span>
          </div>
        </div>
        <div className="card admin-kpi">
          <div className="stat-label">Success rate</div>
          <div className="stat-value">{data.requests7 ? `${data.successRate}%` : "—"}</div>
          <div className="stat-bottom">
            <span className={`badge ${data.errors7 ? "warn" : "accent"}`}>{formatNumber(data.errors7)} errors</span>
          </div>
        </div>
        <div className="card admin-kpi">
          <div className="stat-label">MRR</div>
          <div className="stat-value">{formatMoney(data.mrr)}</div>
          <div className="stat-bottom">
            <span className="badge">{data.activeSubscriptions} active</span>
          </div>
        </div>
        <div className="card admin-kpi">
          <div className="stat-label">Active keys</div>
          <div className="stat-value">{formatNumber(data.activeKeys)}</div>
          <div className="stat-bottom">
            <span className="badge">{data.activeUsers} active users</span>
          </div>
        </div>
        <div className="card admin-kpi">
          <div className="stat-label">Live sessions</div>
          <div className="stat-value">{formatNumber(data.activeSessions)}</div>
          <div className="stat-bottom">
            <span className="badge accent">{formatNumber(data.verifiedUsers)} verified</span>
          </div>
        </div>
        <div className="card admin-kpi">
          <div className="stat-label">Collected</div>
          <div className="stat-value">{formatMoney(data.revenueCollected)}</div>
          <div className="stat-bottom">
            <span className="badge">{data.totalInvoices} invoices</span>
          </div>
        </div>
      </div>

      <div className="admin-section-head" style={{ marginTop: 20 }}>
        <div>
          <div className="admin-section-title">Quick actions</div>
          <div className="admin-section-sub">Jump straight to the tasks you do most</div>
        </div>
      </div>
      <div className="admin-quick-grid">
        {[
          {
            href: "/admin/users",
            icon: UserPlus,
            title: "Create an account",
            meta: "Provision a user with limits",
          },
          {
            href: "/admin/billing",
            icon: ReceiptText,
            title: "Approve plan requests",
            meta: `${data.pendingBilling.length} waiting for review`,
          },
          {
            href: "/admin/apis",
            icon: Boxes,
            title: "Manage endpoints",
            meta: "Availability and rate caps",
          },
          {
            href: "/admin/settings",
            icon: ShieldCheck,
            title: "Platform controls",
            meta: "Throttles, maintenance, 18+ switch",
          },
        ].map((action) => (
          <Link href={action.href} className="admin-quick-card" key={action.href}>
            <span className="admin-quick-icon">
              <action.icon size={15} />
            </span>
            <span>
              <span className="admin-quick-title">{action.title}</span>
              <span className="admin-quick-meta">{action.meta}</span>
            </span>
            <ArrowUpRight size={13} className="admin-quick-arrow" />
          </Link>
        ))}
      </div>

      <div className="split-main" style={{ marginTop: 14 }}>
        <UsageChart
          series={data.series}
          title="Platform traffic"
          subtitle="Requests and errors across every account"
          ranges={[7, 14]}
        />

        <div className="card report-hero" style={{ padding: 22 }}>
          <div className="report-hero-label">Last 7 days</div>
          <div className="report-hero-value">{formatNumber(weekly)}</div>
          <div className="inline">
            <span className={`trend ${data.requestsDelta >= 0 ? "up" : "down"}`}>
              {data.requestsDelta >= 0 ? "+" : ""}
              {data.requestsDelta}%
            </span>
            <span className="faint" style={{ fontSize: 10 }}>
              vs previous week
            </span>
          </div>
          <div className="report-metrics">
            <div className="report-metric">
              <strong>{data.successRate}%</strong>
              <span>success rate</span>
            </div>
            <div className="report-metric">
              <strong>{data.avgLatency}ms</strong>
              <span>avg latency</span>
            </div>
            <div className="report-metric">
              <strong>{data.newThisWeek}</strong>
              <span>new users</span>
            </div>
          </div>
          <div className="divider" />
          <div className="kv-list">
            <div className="kv-row">
              <span className="kv-key">Top endpoint</span>
              <span className="kv-value">
                {topEndpoint ? (API_MAP[topEndpoint.endpoint]?.name ?? topEndpoint.endpoint) : "—"}
              </span>
            </div>
            <div className="kv-row">
              <span className="kv-key">Pending billing</span>
              <span className="kv-value">{data.pendingBilling.length}</span>
            </div>
          </div>
          <Link href="/admin/reports" className="btn btn-outline btn-sm" style={{ width: "100%", marginTop: 14 }}>
            Open full report <ArrowRight />
          </Link>
        </div>
      </div>

      <div className="two-col" style={{ marginTop: 14 }}>
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Top users</div>
              <div className="card-subtitle">By request count this week</div>
            </div>
            <Link href="/admin/users" className="btn btn-ghost btn-sm">
              All users <ArrowUpRight />
            </Link>
          </div>
          {data.topUsers.length === 0 ? (
            <div className="empty-state">
              <div className="empty-title">No usage this week</div>
              <div className="empty-copy">Usage rankings will appear when requests arrive.</div>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Requests</th>
                    <th>Errors</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {data.topUsers.map((user) => (
                    <tr key={user.userId}>
                      <td>
                        <div className="strong">{user.email}</div>
                      </td>
                      <td>{formatNumber(user.requests)}</td>
                      <td>{formatNumber(user.errors)}</td>
                      <td style={{ textAlign: "right" }}>
                        <Link href={`/admin/users/${user.userId}`} className="btn btn-ghost btn-sm">
                          Manage
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Endpoint mix</div>
              <div className="card-subtitle">This week</div>
            </div>
            <Link href="/admin/apis" className="btn btn-ghost btn-sm">
              Manage APIs
            </Link>
          </div>
          <div className="card-body">
            {data.topEndpoints.length === 0 ? (
              <div className="empty-state" style={{ padding: "30px 10px" }}>
                <div className="empty-copy">No endpoint traffic this week.</div>
              </div>
            ) : (
              data.topEndpoints.map((endpoint) => {
                const width = Math.round((endpoint.requests / (data.requests7 || 1)) * 100);
                return (
                  <div key={endpoint.endpoint} style={{ marginBottom: 13 }}>
                    <div className="field-row" style={{ marginBottom: 5 }}>
                      <span style={{ fontSize: 11.5, fontWeight: 600 }}>
                        {API_MAP[endpoint.endpoint]?.name ?? endpoint.endpoint}
                      </span>
                      <span className="faint" style={{ fontSize: 10 }}>
                        {formatNumber(endpoint.requests)} · {width}%
                      </span>
                    </div>
                    <div className="progress" style={{ height: 4 }}>
                      <span style={{ width: `${Math.max(width, 2)}%` }} />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      <div className="two-col" style={{ marginTop: 14 }}>
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Pending billing requests</div>
              <div className="card-subtitle">Plan changes waiting for a response</div>
            </div>
            <Link href="/admin/billing" className="btn btn-ghost btn-sm">
              Billing <ArrowUpRight />
            </Link>
          </div>
          {data.pendingBilling.length === 0 ? (
            <div className="empty-state" style={{ padding: "30px 10px" }}>
              <div className="empty-copy">No pending plan requests.</div>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Requested</th>
                    <th>When</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {data.pendingBilling.map((request) => (
                    <tr key={request.id}>
                      <td className="strong">
                        {data.profileMap.get(request.user_id)?.email ?? request.user_id.slice(0, 8)}
                      </td>
                      <td>{planName(request.requested_plan)}</td>
                      <td>{timeAgo(request.created_at)}</td>
                      <td style={{ textAlign: "right" }}>
                        <Link href="/admin/billing" className="btn btn-ghost btn-sm">
                          Review
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Recent activity</div>
              <div className="card-subtitle">Latest requests across the platform</div>
            </div>
            <Link href="/admin/logs" className="btn btn-ghost btn-sm">
              Logs <ArrowUpRight />
            </Link>
          </div>
          <div className="card-body" style={{ paddingTop: 10 }}>
            {data.recentLogs.length === 0 ? (
              <div className="hint">No requests yet.</div>
            ) : (
              data.recentLogs.slice(0, 7).map((log) => (
                <div className="api-mini" key={log.id}>
                  <span className="api-mini-icon">
                    <Activity size={13} />
                  </span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <div className="api-mini-name">{API_MAP[log.endpoint]?.name ?? log.endpoint}</div>
                    <div className="api-mini-path">
                      {data.profileMap.get(log.user_id)?.email ?? log.user_id.slice(0, 8)}
                    </div>
                  </span>
                  <span className={`badge ${log.status_code < 400 ? "accent" : "danger"}`}>
                    {log.status_code}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
