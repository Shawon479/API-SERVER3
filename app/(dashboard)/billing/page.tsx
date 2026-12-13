import Link from "next/link";
import { ArrowUpRight, ReceiptText, Sparkles } from "lucide-react";
import { requireUser, getPlatformSettings } from "@/lib/auth";
import { getUserBilling } from "@/lib/data";
import { get, todayUtc } from "@/lib/db";
import { planName } from "@/lib/catalog";
import { formatDate, formatMoney, formatNumber, percent } from "@/lib/utils";
import { PlanUpgrade } from "@/components/plan-upgrade";
import { AdultAccessRequest } from "@/components/adult-access-request";

export const dynamic = "force-dynamic";

export default async function BillingPage() {
  const profile = await requireUser();
  const [billing, settings] = await Promise.all([
    getUserBilling(profile.id),
    getPlatformSettings(),
  ]);
  const quota = get<{ request_count: number }>(
    "select request_count from quota_counters where user_id = ? and day = ?",
    profile.id,
    todayUtc(),
  );
  const used = quota?.request_count ?? 0;
  const usage = percent(used, profile.daily_limit || 1);
  const pending = billing.requests.find((request) => request.status === "pending") ?? null;
  const subscription = billing.subscription;

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Billing</div>
          <h1 className="page-title">Plan &amp; invoices</h1>
          <p className="page-subtitle">
            Manage your subscription, request a plan change and download your billing
            history.
          </p>
        </div>
        <div className="page-actions">
          <a href={`mailto:${settings.support_email}`} className="btn btn-outline btn-sm">
            Contact billing <ArrowUpRight />
          </a>
          <Link href="/usage" className="btn btn-ghost btn-sm">
            View usage
          </Link>
        </div>
      </div>

      <div className="card current-plan" style={{ marginBottom: 18 }}>
        <div>
          <div className="inline" style={{ marginBottom: 5 }}>
            <span className="badge accent">{planName(profile.plan)} plan</span>
            <span className={`badge ${profile.status === "active" ? "accent" : "warn"}`}>
              {profile.status.replace("_", " ")}
            </span>
            {profile.adult_access && (
              <span className="badge danger">18+ access enabled</span>
            )}
          </div>
          <h3>{formatNumber(profile.daily_limit)} requests every day</h3>
          <p>
            {profile.rate_limit_per_min} requests / minute ·{" "}
            {subscription
              ? `renews ${formatDate(subscription.current_period_end)}`
              : "No renewal date"}
          </p>
        </div>
        <div style={{ minWidth: 210 }}>
          <div className="field-row" style={{ fontSize: 10.5, color: "var(--faint)", marginBottom: 6 }}>
            <span>Today&apos;s usage</span>
            <span>{usage}%</span>
          </div>
          <div className={`progress${usage >= 90 ? " warn" : ""}`}>
            <span style={{ width: `${Math.min(usage, 100)}%` }} />
          </div>
          <div className="faint" style={{ fontSize: 9.5, marginTop: 5 }}>
            {formatNumber(used)} / {formatNumber(profile.daily_limit)} used · resets 00:00 UTC
          </div>
        </div>
      </div>

      <div className="section-title">Choose a plan</div>
      <PlanUpgrade currentPlan={profile.plan} pending={pending} />

      {!profile.adult_access && (
        <div className="card card-pad" style={{ marginTop: 18 }}>
          <div className="field-row" style={{ marginBottom: 9 }}>
            <div>
              <div className="card-title">Need 18+ access?</div>
              <div className="card-subtitle">
                The private 18+ catalog is granted per account, not as a plan.
              </div>
            </div>
            <span className="badge danger">18+</span>
          </div>
          <div className="hint">
            Request access and the platform team will enable it on your account. It stays
            independent of the plan you are on.
          </div>
          <AdultAccessRequest disabled={Boolean(pending)} />
        </div>
      )}

      <div className="two-col" style={{ marginTop: 24 }}>
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Invoices</div>
              <div className="card-subtitle">Payments recorded on your account</div>
            </div>
            <span className="badge">{billing.invoices.length} total</span>
          </div>
          {billing.invoices.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">
                <ReceiptText />
              </div>
              <div className="empty-title">No invoices yet</div>
              <div className="empty-copy">
                Invoices appear here after your first paid subscription is recorded.
              </div>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Invoice</th>
                    <th>Date</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Plan</th>
                  </tr>
                </thead>
                <tbody>
                  {billing.invoices.map((invoice) => (
                    <tr key={invoice.id}>
                      <td className="mono-cell">{invoice.number}</td>
                      <td>{formatDate(invoice.created_at)}</td>
                      <td className="strong">{formatMoney(invoice.amount_cents, invoice.currency)}</td>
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
                      <td>{invoice.plan ? planName(invoice.plan) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="stack" style={{ gap: 14 }}>
          <div className="card card-pad">
            <div className="stat-icon accent" style={{ marginBottom: 11 }}>
              <Sparkles />
            </div>
            <div className="card-title">How upgrades work</div>
            <div className="hint" style={{ marginTop: 5 }}>
              Submit a request, and the team confirms the plan and payment method. Your new
              limits are applied as soon as the subscription is activated.
            </div>
            <div className="divider" />
            <div className="kv-list">
              <div className="kv-row">
                <span className="kv-key">Billing email</span>
                <span className="kv-value">{profile.billing_email || profile.email}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Subscription status</span>
                <span className="kv-value">{subscription?.status ?? "active"}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Billing cycle</span>
                <span className="kv-value">{subscription?.billing_cycle ?? "monthly"}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">18+ API access</span>
                <span className="kv-value">
                  <span className={`badge ${profile.adult_access ? "danger" : ""}`}>
                    {profile.adult_access ? "Granted" : "Not granted"}
                  </span>
                </span>
              </div>
            </div>
            <Link href="/settings" className="btn btn-outline btn-sm" style={{ width: "100%", marginTop: 13 }}>
              Update billing details
            </Link>
          </div>

          <div className="card card-pad">
            <div className="card-title">Requests &amp; support</div>
            <div className="hint" style={{ marginTop: 5 }}>
              Have a pending plan request? Track its status below or email us directly.
            </div>
            <div className="stack" style={{ gap: 8, marginTop: 12 }}>
              {billing.requests.length === 0 ? (
                <div className="hint">No plan requests yet.</div>
              ) : (
                billing.requests.slice(0, 4).map((request) => (
                  <div className="kv-row" key={request.id}>
                    <span className="kv-key">{planName(request.requested_plan)}</span>
                    <span className={`badge ${request.status === "pending" ? "warn" : "accent"}`}>
                      {request.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
