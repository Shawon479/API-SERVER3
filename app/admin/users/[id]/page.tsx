import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  ArrowUpRight,
  Ban,
  CheckCircle2,
  KeyRound,
  LogOut,
  ReceiptText,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  UserCog,
} from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getAdminUserDetail } from "@/lib/data";
import { PLANS, planName } from "@/lib/catalog";
import { formatDate, formatMoney, formatNumber, initials, timeAgo } from "@/lib/utils";
import { UsageChart } from "@/components/usage-chart";
import {
  addInvoiceAction,
  adminRevokeSessionsAction,
  quickUserAction,
  resetUserUsageAction,
  revokeAllUserKeysAction,
  revokeUserKeyAction,
  updateBillingRequestAction,
  updateUserAction,
} from "@/lib/admin-actions";
import { AdminSetPasswordForm } from "@/components/admin-password-form";
import { UserPlanEditor } from "@/components/user-plan-editor";
import { ConfirmButton } from "@/components/confirm-button";
import { API_MAP } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export default async function AdminUserDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const query = await searchParams;
  const data = await getAdminUserDetail(id);
  if (!data) notFound();

  const { profile, subscription } = data;
  const activeKeys = data.keys.filter((key) => !key.revoked_at);
  const pending = data.billingRequests.filter((request) => request.status === "pending");

  const planOptions = PLANS.map((plan) => ({
    id: plan.id,
    name: plan.name,
    daily: plan.daily,
    rpm: plan.rpm,
    priceCents: plan.price * 100,
  }));

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <Link href="/admin/users" className="btn btn-ghost btn-sm" style={{ marginBottom: 12, paddingLeft: 0 }}>
            <ArrowLeft /> All users
          </Link>
          <div className="inline" style={{ marginBottom: 10 }}>
            <span className="avatar lg">{initials(profile.full_name, profile.email)}</span>
            <div>
              <div className="inline">
                <h1 className="page-title" style={{ fontSize: 23 }}>
                  {profile.full_name || "Unnamed user"}
                </h1>
                {profile.role === "admin" && (
                  <span className="admin-badge">
                    <ShieldCheck /> Admin
                  </span>
                )}
              </div>
              <div className="muted" style={{ fontSize: 12 }}>
                {profile.email} · joined {formatDate(profile.created_at)}
              </div>
            </div>
          </div>
          <p className="page-subtitle">
            Account ID <span className="mono">{profile.id}</span> · last seen{" "}
            {timeAgo(profile.last_seen_at)}
          </p>
        </div>
        <div className="page-actions">
          <form action={quickUserAction}>
            <input type="hidden" name="user_id" value={profile.id} />
            <input type="hidden" name="action" value={profile.status === "active" ? "suspend" : "activate"} />
            <ConfirmButton
              className={`btn btn-sm ${profile.status === "active" ? "btn-danger" : "btn-outline"}`}
              message={
                profile.status === "active"
                  ? "Suspend this account? All API requests will be blocked immediately."
                  : "Reactivate this account? Its keys will work again."
              }
            >
              {profile.status === "active" ? <Ban /> : <CheckCircle2 />}
              {profile.status === "active" ? "Suspend" : "Activate"}
            </ConfirmButton>
          </form>
          <form action={resetUserUsageAction}>
            <input type="hidden" name="user_id" value={profile.id} />
            <ConfirmButton
              className="btn btn-outline btn-sm"
              message="Reset today's quota count for this user?"
            >
              <RotateCcw /> Reset quota
            </ConfirmButton>
          </form>
          <form action={revokeAllUserKeysAction}>
            <input type="hidden" name="user_id" value={profile.id} />
            <ConfirmButton
              className="btn btn-outline btn-sm"
              message="Revoke every active key on this account? This takes effect immediately."
            >
              <Trash2 /> Revoke keys
            </ConfirmButton>
          </form>
        </div>
      </div>

      {query.saved === "1" && (
        <div className="form-message success" style={{ marginBottom: 14 }}>
          Changes saved. The user&apos;s limits and subscription are now live.
        </div>
      )}

      <div className="grid grid-4">
        <div className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">Requests · 30 days</span>
            <span className="stat-icon accent">
              <Activity />
            </span>
          </div>
          <div className="stat-value">{formatNumber(data.total)}</div>
          <div className="stat-bottom">
            <span className="badge">{formatNumber(data.errors)} errors</span>
            {data.avgLatency} ms avg
          </div>
        </div>
        <div className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">Daily limit</span>
            <span className="stat-icon">
              <UserCog />
            </span>
          </div>
          <div className="stat-value">
            {formatNumber(profile.daily_limit)}
            <small> / day</small>
          </div>
          <div className="stat-bottom">
            <span className="badge">{profile.rate_limit_per_min} / min</span>
            {planName(profile.plan)} plan
          </div>
        </div>
        <div className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">Active keys</span>
            <span className="stat-icon">
              <KeyRound />
            </span>
          </div>
          <div className="stat-value">{activeKeys.length}</div>
          <div className="stat-bottom">
            <span className="badge">{data.keys.length - activeKeys.length} revoked</span>
            same account quota
          </div>
        </div>
        <div className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">Account value</span>
            <span className="stat-icon">
              <ReceiptText />
            </span>
          </div>
          <div className="stat-value">
            {formatMoney(subscription?.price_cents ?? 0)}
            <small> / mo</small>
          </div>
          <div className="stat-bottom">
            <span className={`badge ${profile.status === "active" ? "accent" : "danger"}`}>
              {profile.status}
            </span>
            {subscription?.status ?? "no subscription"}
          </div>
        </div>
      </div>

      <div className="split-main" style={{ marginTop: 14 }}>
        <UsageChart
          series={data.series}
          ranges={[7, 30]}
          title="Account traffic"
          subtitle="Requests and errors over the last 30 days"
        />

        <div className="card card-pad">
          <div className="field-row" style={{ marginBottom: 10 }}>
            <div className="card-title">Subscription</div>
            <span className="badge accent">{planName(profile.plan)}</span>
          </div>
          <div className="kv-list">
            <div className="kv-row">
              <span className="kv-key">Status</span>
              <span className="kv-value">{subscription?.status ?? "none"}</span>
            </div>
            <div className="kv-row">
              <span className="kv-key">Price</span>
              <span className="kv-value">{formatMoney(subscription?.price_cents ?? 0)} / mo</span>
            </div>
            <div className="kv-row">
              <span className="kv-key">Cycle</span>
              <span className="kv-value">{subscription?.billing_cycle ?? "monthly"}</span>
            </div>
            <div className="kv-row">
              <span className="kv-key">Renews</span>
              <span className="kv-value">
                {subscription ? formatDate(subscription.current_period_end) : "—"}
              </span>
            </div>
            <div className="kv-row">
              <span className="kv-key">Billing email</span>
              <span className="kv-value">{profile.billing_email || profile.email}</span>
            </div>
          </div>
          <div className="divider" />
          <div className="section-title">Billing requests</div>
          {data.billingRequests.length === 0 ? (
            <div className="hint">No plan requests.</div>
          ) : (
            data.billingRequests.slice(0, 4).map((request) => (
              <div className="audit-row" key={request.id}>
                <span className="audit-dot" />
                <div style={{ flex: 1 }}>
                  <div className="audit-action">
                    Requested {planName(request.requested_plan)}{" "}
                    <span className={`badge ${request.status === "pending" ? "warn" : "accent"}`}>
                      {request.status}
                    </span>
                  </div>
                  <div className="audit-meta">{timeAgo(request.created_at)} · {request.message || "No message"}</div>
                </div>
                {request.status === "pending" && (
                  <form action={updateBillingRequestAction} className="inline-form">
                    <input type="hidden" name="request_id" value={request.id} />
                    <input type="hidden" name="status" value="contacted" />
                    <button className="btn btn-ghost btn-sm" type="submit">
                      Mark contacted
                    </button>
                  </form>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      <div className="settings-grid" style={{ marginTop: 14 }}>
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Edit access &amp; limits</div>
              <div className="card-subtitle">Changes apply immediately</div>
            </div>
            <span className="badge warn">Admin action</span>
          </div>
          <form className="card-body" action={updateUserAction}>
            <input type="hidden" name="user_id" value={profile.id} />
            <div className="form-grid">
              <div className="field">
                <label className="label" htmlFor="admin-full-name">Full name</label>
                <input
                  id="admin-full-name"
                  name="full_name"
                  className="input"
                  defaultValue={profile.full_name ?? ""}
                />
              </div>
              <div className="field">
                <label className="label" htmlFor="admin-billing-email">Billing email</label>
                <input
                  id="admin-billing-email"
                  name="billing_email"
                  type="email"
                  className="input"
                  defaultValue={profile.billing_email ?? ""}
                  placeholder={profile.email}
                />
              </div>
              <div className="field">
                <label className="label" htmlFor="admin-company">Company</label>
                <input
                  id="admin-company"
                  name="company"
                  className="input"
                  defaultValue={profile.company ?? ""}
                />
              </div>
              <div className="field">
                <label className="label" htmlFor="admin-role">Role</label>
                <select id="admin-role" name="role" className="select" defaultValue={profile.role}>
                  <option value="user">User</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div className="field">
                <label className="label" htmlFor="admin-status">Account status</label>
                <select id="admin-status" name="status" className="select" defaultValue={profile.status}>
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                  <option value="past_due">Past due</option>
                </select>
              </div>
              <UserPlanEditor
                plans={planOptions}
                currentPlan={profile.plan}
                currentDailyLimit={profile.daily_limit}
                currentRpm={profile.rate_limit_per_min}
                currentPriceCents={subscription?.price_cents ?? 0}
              />
              <div className="field">
                <label className="label" htmlFor="admin-sub-status">Subscription status</label>
                <select
                  id="admin-sub-status"
                  name="subscription_status"
                  className="select"
                  defaultValue={subscription?.status ?? "active"}
                >
                  <option value="active">Active</option>
                  <option value="trialing">Trialing</option>
                  <option value="past_due">Past due</option>
                  <option value="canceled">Canceled</option>
                  <option value="paused">Paused</option>
                </select>
              </div>
              <div className="field">
                <label className="label" htmlFor="admin-billing-cycle">Billing cycle</label>
                <select
                  id="admin-billing-cycle"
                  name="billing_cycle"
                  className="select"
                  defaultValue={subscription?.billing_cycle ?? "monthly"}
                >
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                </select>
              </div>
              <div className="field">
                <label className="label" htmlFor="admin-adult-access">18+ API access</label>
                <select
                  id="admin-adult-access"
                  name="adult_access"
                  className="select"
                  defaultValue={profile.adult_access ? "1" : "0"}
                >
                  <option value="0">Not granted</option>
                  <option value="1">Granted</option>
                </select>
                <span className="hint">
                  A separate permission for the private 18+ catalog — independent of the plan.
                </span>
              </div>
            </div>
            <div className="inline form-actions" style={{ marginTop: 15, justifyContent: "flex-end" }}>
              <button className="btn btn-primary" type="submit">
                <Save /> Save changes
              </button>
            </div>
          </form>
        </div>

        <div className="stack" style={{ gap: 14 }}>
          <div className="card card-pad">
            <div className="card-title" style={{ marginBottom: 10 }}>Account</div>
            <div className="kv-list">
              <div className="kv-row"><span className="kv-key">Email</span><span className="kv-value">{profile.email}</span></div>
              <div className="kv-row"><span className="kv-key">Status</span><span className="kv-value">{profile.status}</span></div>
              <div className="kv-row"><span className="kv-key">Role</span><span className="kv-value">{profile.role}</span></div>
              <div className="kv-row">
                <span className="kv-key">18+ access</span>
                <span className="kv-value">
                  <span
                    className={`badge ${
                      profile.role === "admin" || profile.adult_access ? "accent" : ""
                    }`}
                  >
                    {profile.role === "admin" || profile.adult_access ? "Granted" : "Not granted"}
                  </span>
                </span>
              </div>
              <div className="kv-row"><span className="kv-key">Last sign-in</span><span className="kv-value">{timeAgo(profile.last_login_at)}</span></div>
              <div className="kv-row"><span className="kv-key">Created</span><span className="kv-value">{formatDate(profile.created_at)}</span></div>
              <div className="kv-row"><span className="kv-key">Last seen</span><span className="kv-value">{timeAgo(profile.last_seen_at)}</span></div>
            </div>
            <Link
              href={`/admin/logs?search=${encodeURIComponent(profile.email)}`}
              className="btn btn-outline btn-sm"
              style={{ width: "100%", marginTop: 12 }}
            >
              View request logs <ArrowUpRight />
            </Link>
          </div>

          <div className="card card-pad">
            <div className="card-title" style={{ marginBottom: 9 }}>Account access</div>

            <AdminSetPasswordForm userId={profile.id} />

            <div className="stack" style={{ gap: 7 }}>
              {profile.role !== "admin" &&
                (profile.adult_access ? (
                  <form action={quickUserAction}>
                    <input type="hidden" name="user_id" value={profile.id} />
                    <input type="hidden" name="action" value="revoke_adult" />
                    <button className="btn btn-outline btn-sm" type="submit" style={{ width: "100%" }}>
                      <ShieldCheck /> Remove 18+ access
                    </button>
                  </form>
                ) : (
                  <form action={quickUserAction}>
                    <input type="hidden" name="user_id" value={profile.id} />
                    <input type="hidden" name="action" value="grant_adult" />
                    <button className="btn btn-outline btn-sm" type="submit" style={{ width: "100%" }}>
                      <ShieldCheck /> Grant 18+ access
                    </button>
                  </form>
                ))}
              <form action={adminRevokeSessionsAction}>
                <input type="hidden" name="user_id" value={profile.id} />
                <ConfirmButton
                  className="btn btn-danger btn-sm"
                  message="Sign this user out of every device?"
                  title="Revoke all sessions"
                >
                  <LogOut /> Revoke all sessions
                </ConfirmButton>
              </form>
            </div>
          </div>

          <div className="card card-pad">
            <div className="card-title" style={{ marginBottom: 9 }}>Danger zone</div>
            <div className="hint" style={{ marginBottom: 11 }}>
              Suspension blocks every request immediately. Revoking keys is irreversible.
            </div>
            <div className="stack" style={{ gap: 7 }}>
              <form action={resetUserUsageAction}>
                <input type="hidden" name="user_id" value={profile.id} />
                <button className="btn btn-outline btn-sm" style={{ width: "100%" }} type="submit">
                  <RotateCcw /> Reset daily usage
                </button>
              </form>
              <form action={revokeAllUserKeysAction}>
                <input type="hidden" name="user_id" value={profile.id} />
                <ConfirmButton
                  className="btn btn-danger btn-sm"
                  message="Revoke every active key on this account?"
                >
                  <Trash2 /> Revoke all keys
                </ConfirmButton>
              </form>
            </div>
          </div>

          <div className="card card-pad">
            <div className="card-title" style={{ marginBottom: 9 }}>Pending requests</div>
            {pending.length === 0 ? (
              <div className="hint">No pending billing requests.</div>
            ) : (
              <div className="stack" style={{ gap: 8 }}>
                {pending.map((request) => (
                  <div key={request.id} className="request-mini">
                    <div className="request-mini-body">
                      <div className="audit-action">
                        {planName(profile.plan)} → {planName(request.requested_plan)}
                      </div>
                      <div className="audit-meta">
                        {timeAgo(request.created_at)}
                        {request.message ? ` · ${request.message}` : ""}
                      </div>
                    </div>
                    <div className="request-mini-actions">
                      <form action={updateBillingRequestAction}>
                        <input type="hidden" name="request_id" value={request.id} />
                        <input type="hidden" name="status" value="approved" />
                        <input type="hidden" name="return_to" value={`/admin/users/${profile.id}`} />
                        <button className="btn btn-primary btn-sm" type="submit">
                          <CheckCircle2 /> Approve
                        </button>
                      </form>
                      <form action={updateBillingRequestAction}>
                        <input type="hidden" name="request_id" value={request.id} />
                        <input type="hidden" name="status" value="declined" />
                        <input type="hidden" name="return_to" value={`/admin/users/${profile.id}`} />
                        <button className="btn btn-ghost btn-sm" type="submit">
                          Decline
                        </button>
                      </form>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <div className="card-header">
          <div>
            <div className="card-title">API keys</div>
            <div className="card-subtitle">{activeKeys.length} active · {data.keys.length} total</div>
          </div>
        </div>
        {data.keys.length === 0 ? (
          <div className="empty-state" style={{ padding: 30 }}>
            <div className="empty-copy">This user has never created a key.</div>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Key</th>
                  <th>Created</th>
                  <th>Last used</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.keys.map((key) => (
                  <tr key={key.id}>
                    <td className="strong">{key.name}</td>
                    <td className="key-prefix">{key.key_prefix}••••{key.last_four}</td>
                    <td>{formatDate(key.created_at)}</td>
                    <td>{timeAgo(key.last_used_at)}</td>
                    <td>
                      <span className={`badge ${key.revoked_at ? "danger" : "accent"}`}>
                        {key.revoked_at ? "Revoked" : "Active"}
                      </span>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      {!key.revoked_at && (
                        <form action={revokeUserKeyAction}>
                          <input type="hidden" name="key_id" value={key.id} />
                          <input type="hidden" name="user_id" value={profile.id} />
                          <ConfirmButton
                            className="btn btn-ghost btn-sm"
                            message={`Revoke key "${key.name}"?`}
                          >
                            <Trash2 /> Revoke
                          </ConfirmButton>
                        </form>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="two-col" style={{ marginTop: 14 }}>
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Invoices</div>
              <div className="card-subtitle">{data.invoices.length} recorded</div>
            </div>
          </div>
          {data.invoices.length === 0 ? (
            <div className="empty-state" style={{ padding: 30 }}>
              <div className="empty-copy">No invoices yet.</div>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Invoice</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {data.invoices.map((invoice) => (
                    <tr key={invoice.id}>
                      <td className="mono-cell">{invoice.number}</td>
                      <td>{formatMoney(invoice.amount_cents, invoice.currency)}</td>
                      <td>
                        <span className={`badge ${invoice.status === "paid" ? "accent" : invoice.status === "open" ? "warn" : "danger"}`}>
                          {invoice.status}
                        </span>
                      </td>
                      <td>{formatDate(invoice.created_at)}</td>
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
              <div className="card-title">Record an invoice</div>
              <div className="card-subtitle">Manual billing entry</div>
            </div>
          </div>
          <form className="card-body" action={addInvoiceAction}>
            <input type="hidden" name="user_id" value={profile.id} />
            <div className="form-grid">
              <div className="field">
                <label className="label" htmlFor="invoice-amount">Amount (USD)</label>
                <input id="invoice-amount" name="amount" type="number" min={0} step="0.01" className="input" placeholder="29.00" required />
              </div>
              <div className="field">
                <label className="label" htmlFor="invoice-status">Status</label>
                <select id="invoice-status" name="status" className="select" defaultValue="paid">
                  <option value="paid">Paid</option>
                  <option value="open">Open</option>
                  <option value="void">Void</option>
                  <option value="refunded">Refunded</option>
                </select>
              </div>
              <div className="field">
                <label className="label" htmlFor="invoice-plan">Plan</label>
                <select id="invoice-plan" name="plan" className="select" defaultValue={profile.plan}>
                  {PLANS.map((plan) => (
                    <option key={plan.id} value={plan.id}>{plan.name}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="label" htmlFor="invoice-desc">Description</label>
                <input id="invoice-desc" name="description" className="input" placeholder="Subscription payment" />
              </div>
            </div>
            <button className="btn btn-primary" type="submit" style={{ marginTop: 13 }}>
              <ReceiptText /> Create invoice
            </button>
          </form>
        </div>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <div className="card-header">
          <div>
            <div className="card-title">Recent requests</div>
            <div className="card-subtitle">Latest 50 calls from this account</div>
          </div>
          <Link href={`/admin/logs?search=${encodeURIComponent(profile.email)}`} className="btn btn-ghost btn-sm">
            Full logs <ArrowUpRight />
          </Link>
        </div>
        {data.recentLogs.length === 0 ? (
          <div className="empty-state" style={{ padding: 30 }}>
            <div className="empty-copy">No request history.</div>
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
                  <th>Key</th>
                </tr>
              </thead>
              <tbody>
                {data.recentLogs.map((log) => (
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
                    <td className="mono-cell">
                      {data.keys.find((key) => key.id === log.key_id)?.key_prefix ?? "—"}
                    </td>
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
