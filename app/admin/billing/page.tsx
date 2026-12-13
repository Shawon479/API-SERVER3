import Link from "next/link";
import {
  ArrowUpRight,
  CircleDollarSign,
  CreditCard,
  Inbox,
  ReceiptText,
  Save,
  Sparkles,
  Wallet,
} from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getAdminBilling } from "@/lib/data";
import { PLANS, planName } from "@/lib/catalog";
import { formatDate, formatMoney, formatNumber, percent, timeAgo } from "@/lib/utils";
import {
  updateBillingRequestAction,
  updateInvoiceStatusAction,
  updatePlanAction,
} from "@/lib/admin-actions";
import { BillingRequestCard, type BillingRequestRow } from "@/components/billing-request-card";

export const dynamic = "force-dynamic";

const planRowFallback = PLANS.map((plan) => ({
  id: plan.id,
  name: plan.name,
  price_cents: plan.price * 100,
  daily_requests: plan.daily,
  rate_limit_per_min: plan.rpm,
  description: plan.description,
  active: true,
  current: 0,
}));

const UPDATE_BANNERS: Record<string, { type: "success" | "warn" | "error"; text: string }> = {
  approved: {
    type: "success",
    text: "Request approved. The plan, limits and subscription are now active on the account.",
  },
  declined: { type: "error", text: "Request declined." },
  contacted: { type: "warn", text: "Request marked as contacted." },
  pending: { type: "warn", text: "Request moved back to pending." },
};

export default async function AdminBillingPage({
  searchParams,
}: {
  searchParams: Promise<{ updated?: string }>;
}) {
  await requireAdmin();
  const query = await searchParams;
  const data = await getAdminBilling();

  const plans = data.plans.length ? data.plans : null;
  const planIds = [
    ...new Set([
      ...Object.keys(data.planDistribution),
      ...PLANS.map((plan) => plan.id),
    ]),
  ];
  const totalSubscriptions = data.subscriptions.length || 1;

  const requestRows: BillingRequestRow[] = data.requests.map((request) => {
    const profile = data.profileMap.get(request.user_id);
    return {
      id: request.id,
      user_id: request.user_id,
      email: profile?.email ?? request.user_id.slice(0, 8),
      fullName: profile?.full_name ?? null,
      currentPlan: profile?.plan ?? "free",
      requested_plan: request.requested_plan,
      message: request.message,
      status: request.status,
      created_at: request.created_at,
    };
  });

  const pendingRows = requestRows.filter((request) => request.status === "pending");
  const resolvedRows = requestRows.filter((request) => request.status !== "pending");
  const banner = query.updated ? UPDATE_BANNERS[query.updated] : undefined;

  return (
    <div className="page">
      <div className="page-header admin-title">
        <div>
          <div className="page-eyebrow">Revenue</div>
          <h1 className="page-title">Billing &amp; subscriptions</h1>
          <p className="page-subtitle">
            Monitor recurring revenue, review plan requests, record invoice status and tune
            plan limits. Billing is managed manually by the team.
          </p>
        </div>
        <div className="page-actions">
          <a href="/api/admin/users/export" className="btn btn-outline btn-sm">
            <ArrowUpRight /> Export accounts
          </a>
          <span className="badge warn">{data.pendingRequests} pending</span>
        </div>
      </div>

      {banner && (
        <div className={`form-message ${banner.type}`} style={{ marginBottom: 14 }}>
          {banner.text}
        </div>
      )}

      <div className="grid grid-4">
        <div className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">Monthly recurring</span>
            <span className="stat-icon accent">
              <CircleDollarSign />
            </span>
          </div>
          <div className="stat-value">{formatMoney(data.mrr)}</div>
          <div className="stat-bottom">
            <span className="badge">{data.activeSubscriptions} active</span>
            subscriptions
          </div>
        </div>
        <div className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">Collected</span>
            <span className="stat-icon">
              <Wallet />
            </span>
          </div>
          <div className="stat-value">{formatMoney(data.collected)}</div>
          <div className="stat-bottom">
            <span className="badge">{data.invoices.length} invoices</span>
            recorded
          </div>
        </div>
        <div className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">Subscriptions</span>
            <span className="stat-icon">
              <CreditCard />
            </span>
          </div>
          <div className="stat-value">{formatNumber(data.subscriptions.length)}</div>
          <div className="stat-bottom">
            <span className="badge">{formatNumber(Object.keys(data.planDistribution).length)} plans</span>
            in use
          </div>
        </div>
        <div className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">Plan requests</span>
            <span className="stat-icon">
              <ReceiptText />
            </span>
          </div>
          <div className="stat-value">{formatNumber(data.requests.length)}</div>
          <div className="stat-bottom">
            <span className={`badge ${data.pendingRequests ? "warn" : "accent"}`}>
              {data.pendingRequests ? `${data.pendingRequests} waiting` : "All clear"}
            </span>
            recent queue
          </div>
        </div>
      </div>

      <div className="two-col" style={{ marginTop: 14 }}>
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Plan distribution</div>
              <div className="card-subtitle">Subscriptions by plan</div>
            </div>
            <span className="badge">{data.subscriptions.length} total</span>
          </div>
          <div className="card-body">
            {planIds.map((planId) => {
              const count = data.planDistribution[planId] ?? 0;
              const width = percent(count, totalSubscriptions);
              return (
                <div key={planId} style={{ marginBottom: 14 }}>
                  <div className="field-row" style={{ marginBottom: 5 }}>
                    <span style={{ fontSize: 11.5, fontWeight: 600 }}>{planName(planId)}</span>
                    <span className="faint" style={{ fontSize: 10 }}>
                      {count} · {width}%
                    </span>
                  </div>
                  <div className="progress" style={{ height: 4 }}>
                    <span style={{ width: `${Math.max(width, count ? 2 : 0)}%` }} />
                  </div>
                </div>
              );
            })}
            <div className="divider" />
            <div className="kv-list">
              <div className="kv-row">
                <span className="kv-key">18+ access grants</span>
                <span className="kv-value">
                  <span className="badge danger">{data.adultGrants}</span>
                </span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Active subscriptions</span>
                <span className="kv-value">{data.activeSubscriptions}</span>
              </div>
            </div>
            <div className="divider" />
            <div className="hint">
              Plan changes are applied from the user detail page or when an approved request is
              recorded. Prices below feed the public pricing page. 18+ access is granted
              separately on each account.
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Plan requests</div>
              <div className="card-subtitle">
                Approving a request activates the plan, limits and subscription right away
              </div>
            </div>
            <span className={`badge ${pendingRows.length ? "warn" : "accent"}`}>
              {pendingRows.length ? `${pendingRows.length} waiting` : "All clear"}
            </span>
          </div>
          <div className="card-body">
            {requestRows.length === 0 ? (
              <div className="empty-state" style={{ padding: "30px 10px" }}>
                <div className="empty-icon">
                  <Inbox />
                </div>
                <div className="empty-title">No plan requests</div>
                <div className="empty-copy">
                  When a user asks for a different plan it lands here for approval.
                </div>
              </div>
            ) : (
              <div className="request-list">
                {pendingRows.map((request) => (
                  <BillingRequestCard key={request.id} request={request} />
                ))}
                {resolvedRows.length > 0 && (
                  <details className="request-history">
                    <summary>
                      Show {resolvedRows.length} resolved request
                      {resolvedRows.length === 1 ? "" : "s"}
                    </summary>
                    <div className="request-list" style={{ marginTop: 10 }}>
                      {resolvedRows.map((request) => (
                        <BillingRequestCard key={request.id} request={request} />
                      ))}
                    </div>
                  </details>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <div className="card-header">
          <div>
            <div className="card-title">Subscriptions</div>
            <div className="card-subtitle">
              Latest {Math.min(data.subscriptions.length, 25)} of {data.subscriptions.length} accounts
            </div>
          </div>
          <span className="badge accent">{formatMoney(data.mrr)} MRR</span>
        </div>
        {data.subscriptions.length === 0 ? (
          <div className="empty-state" style={{ padding: 30 }}>
            <div className="empty-copy">No subscriptions yet.</div>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Account</th>
                  <th>Plan</th>
                  <th>Status</th>
                  <th>Price</th>
                  <th>Cycle</th>
                  <th>Renews</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.subscriptions.slice(0, 25).map((subscription) => {
                  const profile = data.profileMap.get(subscription.user_id);
                  return (
                    <tr key={subscription.id}>
                      <td>
                        <div className="strong">{profile?.email ?? subscription.user_id.slice(0, 8)}</div>
                        <div className="faint" style={{ fontSize: 9.5 }}>
                          {profile?.full_name ?? "Unknown user"}
                        </div>
                      </td>
                      <td>
                        <span className="badge">{planName(subscription.plan)}</span>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            subscription.status === "active"
                              ? "accent"
                              : subscription.status === "past_due"
                                ? "warn"
                                : "danger"
                          }`}
                        >
                          {subscription.status}
                        </span>
                      </td>
                      <td>{formatMoney(subscription.price_cents)}</td>
                      <td style={{ textTransform: "capitalize" }}>{subscription.billing_cycle}</td>
                      <td>{formatDate(subscription.current_period_end)}</td>
                      <td style={{ textAlign: "right" }}>
                        <Link
                          href={`/admin/users/${subscription.user_id}`}
                          className="btn btn-ghost btn-sm"
                        >
                          Manage
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <div className="card-header">
          <div>
            <div className="card-title">Plan catalogue</div>
            <div className="card-subtitle">
              Prices and request limits shown to users. Values save immediately.
            </div>
          </div>
          <span className="badge warn">Admin control</span>
        </div>
        <div className="card-body">
          <div className="stack" style={{ gap: 0 }}>
            {(plans ?? planRowFallback).map((plan) => (
              <form
                action={updatePlanAction}
                key={plan.id}
                className="plan-admin-row"
              >
                <input type="hidden" name="plan_id" value={plan.id} />
                <div>
                  <div style={{ fontSize: 11.5, fontWeight: 600 }}>{plan.name}</div>
                  <div className="faint" style={{ fontSize: 9.5 }}>
                    {plan.description}
                  </div>
                </div>
                <label className="field">
                  <span className="label">Price (cents)</span>
                  <input
                    className="input"
                    name="price_cents"
                    type="number"
                    min={0}
                    defaultValue={plan.price_cents}
                    style={{ height: 31, fontSize: 10.5 }}
                  />
                </label>
                <label className="field">
                  <span className="label">Daily requests</span>
                  <input
                    className="input"
                    name="daily_requests"
                    type="number"
                    min={0}
                    defaultValue={plan.daily_requests}
                    style={{ height: 31, fontSize: 10.5 }}
                  />
                </label>
                <label className="field">
                  <span className="label">Req / minute</span>
                  <input
                    className="input"
                    name="rate_limit_per_min"
                    type="number"
                    min={0}
                    defaultValue={plan.rate_limit_per_min}
                    style={{ height: 31, fontSize: 10.5 }}
                  />
                </label>
                <label className="check" style={{ paddingBottom: 7 }}>
                  <input type="checkbox" name="active" defaultChecked={plan.active} />
                  Active
                </label>
                <button className="btn btn-outline btn-sm" type="submit">
                  <Save /> Save
                </button>
              </form>
            ))}
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <div className="card-header">
          <div>
            <div className="card-title">Invoices</div>
            <div className="card-subtitle">Latest 50 payments and manual entries</div>
          </div>
          <span className="badge">{data.invoices.length} records</span>
        </div>
        {data.invoices.length === 0 ? (
          <div className="empty-state" style={{ padding: 30 }}>
            <div className="empty-icon">
              <ReceiptText />
            </div>
            <div className="empty-copy">No invoices recorded yet.</div>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Account</th>
                  <th>Plan</th>
                  <th>Amount</th>
                  <th>Issued</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.invoices.map((invoice) => (
                  <tr key={invoice.id}>
                    <td className="mono-cell">{invoice.number}</td>
                    <td>{data.profileMap.get(invoice.user_id)?.email ?? invoice.user_id.slice(0, 8)}</td>
                    <td>{invoice.plan ? planName(invoice.plan) : "—"}</td>
                    <td className="strong">{formatMoney(invoice.amount_cents, invoice.currency)}</td>
                    <td>{formatDate(invoice.created_at)}</td>
                    <td>
                      <span
                        className={`badge ${
                          invoice.status === "paid"
                            ? "accent"
                            : invoice.status === "open"
                              ? "warn"
                              : "danger"
                        }`}
                      >
                        {invoice.status}
                      </span>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <form action={updateInvoiceStatusAction} className="inline-form">
                        <input type="hidden" name="invoice_id" value={invoice.id} />
                        <select
                          className="select"
                          name="status"
                          defaultValue={invoice.status}
                          aria-label={`Status for ${invoice.number}`}
                        >
                          <option value="paid">Paid</option>
                          <option value="open">Open</option>
                          <option value="void">Void</option>
                          <option value="refunded">Refunded</option>
                        </select>
                        <button className="btn btn-outline btn-sm" type="submit">
                          Save
                        </button>
                      </form>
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
