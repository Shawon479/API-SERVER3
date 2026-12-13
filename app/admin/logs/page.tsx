import Link from "next/link";
import { ChevronLeft, ChevronRight, Download, ScrollText, Search } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getAdminLogs } from "@/lib/data";
import { API_CATALOG } from "@/lib/catalog";
import { formatNumber } from "@/lib/utils";
import { AdminLogsTable } from "@/components/admin-logs-table";

export const dynamic = "force-dynamic";

export default async function AdminLogsPage({
  searchParams,
}: {
  searchParams: Promise<{
    search?: string;
    endpoint?: string;
    status?: string;
    from?: string;
    to?: string;
    page?: string;
  }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const data = await getAdminLogs({
    search: params.search,
    endpoint: params.endpoint,
    status: params.status,
    from: params.from,
    to: params.to,
    page,
    perPage: 40,
  });
  const totalPages = Math.max(1, Math.ceil(data.total / data.perPage));
  const logs = data.logs.map((log) => ({
    ...log,
    user_email: data.profileMap.get(log.user_id)?.email ?? log.user_id,
    user_name: data.profileMap.get(log.user_id)?.full_name ?? "Unknown",
    key_name: data.keyMap.get(log.key_id ?? "")?.name ?? "",
  }));

  const exportParams = new URLSearchParams();
  if (params.search) exportParams.set("search", params.search);
  if (params.endpoint) exportParams.set("endpoint", params.endpoint);
  if (params.status) exportParams.set("status", params.status);
  if (params.from) exportParams.set("from", params.from);
  if (params.to) exportParams.set("to", params.to);

  function pageHref(next: number) {
    const query = new URLSearchParams(exportParams);
    query.set("page", String(next));
    return `/admin/logs?${query.toString()}`;
  }

  return (
    <div className="page">
      <div className="page-header admin-title">
        <div>
          <div className="page-eyebrow">Observability</div>
          <h1 className="page-title">Request logs</h1>
          <p className="page-subtitle">
            Every gateway request, with account, key, latency, status and a privacy-safe IP
            hash. Filter, expand and export.
          </p>
        </div>
        <div className="page-actions">
          <a href={`/api/admin/logs/export?${exportParams.toString()}`} className="btn btn-outline btn-sm">
            <Download /> Export current view
          </a>
          <span className="badge">{formatNumber(data.total)} results</span>
        </div>
      </div>

      <div className="card">
        <form className="filter-bar" method="GET" action="/admin/logs">
          <div className="input-wrap filter-search">
            <Search />
            <input
              className="input"
              name="search"
              placeholder="Search user email or name…"
              defaultValue={params.search ?? ""}
            />
          </div>
          <select className="select" name="endpoint" defaultValue={params.endpoint ?? "all"} aria-label="Filter endpoint">
            <option value="all">All endpoints</option>
            {API_CATALOG.map((endpoint) => (
              <option key={endpoint.slug} value={endpoint.slug}>
                {endpoint.name}
              </option>
            ))}
          </select>
          <select className="select" name="status" defaultValue={params.status ?? "all"} aria-label="Filter status">
            <option value="all">All statuses</option>
            <option value="success">2xx success</option>
            <option value="4xx">4xx client</option>
            <option value="5xx">5xx upstream</option>
            <option value="error">All errors</option>
          </select>
          <input className="input" type="date" name="from" defaultValue={params.from ?? ""} aria-label="From date" style={{ width: 135 }} />
          <input className="input" type="date" name="to" defaultValue={params.to ?? ""} aria-label="To date" style={{ width: 135 }} />
          <button className="btn btn-outline btn-sm" type="submit">
            Filter
          </button>
          <Link href="/admin/logs" className="btn btn-ghost btn-sm">
            Reset
          </Link>
        </form>

        {logs.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">
              <ScrollText />
            </div>
            <div className="empty-title">No matching requests</div>
            <div className="empty-copy">Adjust the filters or wait for new gateway traffic.</div>
          </div>
        ) : (
          <AdminLogsTable logs={logs} />
        )}

        <div className="pagination">
          <span>
            Page {data.page} of {totalPages} · {formatNumber(data.total)} requests
          </span>
          <div className="pagination-actions">
            <Link
              href={pageHref(Math.max(1, page - 1))}
              className="btn btn-ghost btn-sm"
              style={page <= 1 ? { pointerEvents: "none", opacity: 0.4 } : undefined}
            >
              <ChevronLeft /> Previous
            </Link>
            <Link
              href={pageHref(Math.min(totalPages, page + 1))}
              className="btn btn-ghost btn-sm"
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
