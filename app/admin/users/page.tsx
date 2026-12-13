import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Search,
  ShieldCheck,
  UserCog,
  UserPlus,
} from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getAdminUsers } from "@/lib/data";
import { PLANS, planName } from "@/lib/catalog";
import { formatNumber, initials, percent, timeAgo } from "@/lib/utils";
import { UserCreateForm } from "@/components/user-create-form";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{
    search?: string;
    plan?: string;
    status?: string;
    access?: string;
    page?: string;
  }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const data = await getAdminUsers({
    search: params.search,
    plan: params.plan,
    status: params.status,
    access: params.access,
    page,
    perPage: 15,
  });
  const totalPages = Math.max(1, Math.ceil(data.total / data.perPage));
  const hasFilters = Boolean(
    params.search ||
      (params.plan && params.plan !== "all") ||
      (params.status && params.status !== "all") ||
      (params.access && params.access !== "all"),
  );

  function pageHref(nextPage: number) {
    const query = new URLSearchParams();
    if (params.search) query.set("search", params.search);
    if (params.plan) query.set("plan", params.plan);
    if (params.status) query.set("status", params.status);
    if (params.access) query.set("access", params.access);
    query.set("page", String(nextPage));
    return `/admin/users?${query.toString()}`;
  }

  return (
    <div className="page">
      <div className="page-header admin-title">
        <div>
          <div className="page-eyebrow">Access control</div>
          <h1 className="page-title">Users</h1>
          <p className="page-subtitle">
            Search every account, inspect usage and take granular action on plans, limits,
            keys and status.
          </p>
        </div>
        <div className="page-actions">
          <a href="/api/admin/users/export" className="btn btn-outline btn-sm">
            <Download /> Export CSV
          </a>
          <span className="badge">{formatNumber(data.total)} accounts</span>
        </div>
      </div>

      <details className="card" style={{ marginBottom: 14 }}>
        <summary
          className="card-header"
          style={{ cursor: "pointer", listStyle: "none", userSelect: "none" }}
        >
          <div>
            <div className="card-title">Create an account</div>
            <div className="card-subtitle">
              The user is created verified and can sign in immediately
            </div>
          </div>
          <span className="badge">
            <UserPlus /> New
          </span>
        </summary>
        <UserCreateForm
          plans={PLANS.map((plan) => ({ id: plan.id, name: plan.name, daily: plan.daily }))}
        />
      </details>

      <div className="card">
        <form className="filter-bar" method="GET" action="/admin/users">
          <div className="input-wrap filter-search">
            <Search />
            <input
              className="input"
              name="search"
              placeholder="Search email or name…"
              defaultValue={params.search ?? ""}
            />
          </div>
          <select className="select" name="plan" defaultValue={params.plan ?? "all"} aria-label="Filter plan">
            <option value="all">All plans</option>
            {PLANS.map((plan) => (
              <option value={plan.id} key={plan.id}>
                {plan.name}
              </option>
            ))}
          </select>
          <select className="select" name="status" defaultValue={params.status ?? "all"} aria-label="Filter status">
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="past_due">Past due</option>
          </select>
          <select
            className="select"
            name="access"
            defaultValue={params.access ?? "all"}
            aria-label="Filter 18+ access"
          >
            <option value="all">All access</option>
            <option value="18plus">18+ access</option>
            <option value="standard">Standard only</option>
          </select>
          <button className="btn btn-outline btn-sm" type="submit">
            Apply
          </button>
          {hasFilters && (
            <Link href="/admin/users" className="btn btn-ghost btn-sm">
              Clear
            </Link>
          )}
        </form>

        {data.users.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">
              <UserCog />
            </div>
            <div className="empty-title">No users found</div>
            <div className="empty-copy">Try a different search or clear the filters.</div>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Account</th>
                  <th>Plan</th>
                  <th>Status</th>
                  <th>Today&apos;s usage</th>
                  <th>Keys</th>
                  <th>Role</th>
                  <th>Last seen</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.users.map((user) => {
                  const used = data.quotaMap.get(user.id) ?? 0;
                  const usage = percent(used, user.daily_limit || 1);
                  return (
                    <tr key={user.id}>
                      <td>
                        <div className="table-user">
                          <span className="avatar sm">{initials(user.full_name, user.email)}</span>
                          <div className="table-user-meta">
                            <div className="table-user-name">{user.full_name || "Unnamed"}</div>
                            <div className="table-user-email">{user.email}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="inline" style={{ gap: 5 }}>
                          <span className="badge">{planName(user.plan)}</span>
                          {user.adult_access && (
                            <span className="badge danger" title="18+ API access granted">
                              18+
                            </span>
                          )}
                        </div>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            user.status === "active"
                              ? "accent"
                              : user.status === "suspended"
                                ? "danger"
                                : "warn"
                          }`}
                        >
                          <span className="badge-dot" /> {user.status.replace("_", " ")}
                        </span>
                      </td>
                      <td style={{ minWidth: 125 }}>
                        <div className="field-row" style={{ marginBottom: 4 }}>
                          <span style={{ fontSize: 10.5 }}>
                            {formatNumber(used)} / {formatNumber(user.daily_limit)}
                          </span>
                          <span className="faint" style={{ fontSize: 9 }}>
                            {usage}%
                          </span>
                        </div>
                        <div className={`progress${usage >= 90 ? " warn" : ""}`} style={{ height: 3 }}>
                          <span style={{ width: `${Math.min(usage, 100)}%` }} />
                        </div>
                      </td>
                      <td>{data.keyCount.get(user.id) ?? 0}</td>
                      <td>
                        {user.role === "admin" ? (
                          <span className="admin-badge">
                            <ShieldCheck /> Admin
                          </span>
                        ) : (
                          <span className="faint">User</span>
                        )}
                      </td>
                      <td>{timeAgo(user.last_seen_at)}</td>
                      <td style={{ textAlign: "right" }}>
                        <Link href={`/admin/users/${user.id}`} className="btn btn-outline btn-sm">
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

        <div className="pagination">
          <span>
            Page {data.page} of {totalPages} · {formatNumber(data.total)} accounts
          </span>
          <div className="pagination-actions">
            <Link
              href={pageHref(Math.max(1, page - 1))}
              className="btn btn-ghost btn-sm"
              aria-disabled={page <= 1}
              style={page <= 1 ? { pointerEvents: "none", opacity: 0.4 } : undefined}
            >
              <ChevronLeft /> Previous
            </Link>
            <Link
              href={pageHref(Math.min(totalPages, page + 1))}
              className="btn btn-ghost btn-sm"
              aria-disabled={page >= totalPages}
              style={page >= totalPages ? { pointerEvents: "none", opacity: 0.4 } : undefined}
            >
              Next <ChevronRight />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
