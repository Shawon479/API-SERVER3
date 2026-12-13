import Link from "next/link";
import { ArrowUpRight, Boxes, Clock3, Gauge, Save, ShieldAlert } from "lucide-react";
import { requireAdmin, getPlatformSettings } from "@/lib/auth";
import { getAdminApis } from "@/lib/data";
import { CATEGORY_META } from "@/lib/catalog";
import { updateApiAction } from "@/lib/admin-actions";
import { ApiIcon } from "@/components/api-icon";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminApisPage() {
  await requireAdmin();
  const [apis, settings] = await Promise.all([getAdminApis(), getPlatformSettings()]);
  const enabled = apis.filter((api) => api.enabled).length;

  return (
    <div className="page">
      <div className="page-header admin-title">
        <div>
          <div className="page-eyebrow">Availability</div>
          <h1 className="page-title">API controls</h1>
          <p className="page-subtitle">
            Enable or disable endpoints and set per-endpoint minute limits. Provider URLs
            remain server-side and are never exposed to clients.
          </p>
        </div>
        <div className="page-actions">
          <Link href="/admin/settings" className="btn btn-outline btn-sm">
            <Gauge /> Global throttles
          </Link>
          <Link href="/admin/logs" className="btn btn-ghost btn-sm">
            Observe traffic <ArrowUpRight />
          </Link>
        </div>
      </div>

      <div className="grid grid-4">
        <div className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">Live endpoints</span>
            <span className="stat-icon accent">
              <Boxes />
            </span>
          </div>
          <div className="stat-value">{enabled}</div>
          <div className="stat-bottom">
            <span className="badge">{apis.length - enabled} disabled</span>
            of {apis.length} configured
          </div>
        </div>
        <div className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">Global API throttle</span>
            <span className="stat-icon">
              <Gauge />
            </span>
          </div>
          <div className="stat-value">
            {settings.global_api_rpm}
            <small> / min</small>
          </div>
          <div className="stat-bottom">
            <span className="badge">All accounts</span>
            gateway ceiling
          </div>
        </div>
        <div className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">Per-IP throttle</span>
            <span className="stat-icon">
              <ShieldAlert />
            </span>
          </div>
          <div className="stat-value">
            {settings.global_ip_rpm}
            <small> / min</small>
          </div>
          <div className="stat-bottom">
            <span className="badge">Abuse guard</span>
            hashed IP buckets
          </div>
        </div>
        <div className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">Maintenance mode</span>
            <span className="stat-icon">
              <Clock3 />
            </span>
          </div>
          <div className="stat-value" style={{ fontSize: 20 }}>
            {settings.maintenance_mode ? "Paused" : "Off"}
          </div>
          <div className="stat-bottom">
            <span className={`badge ${settings.maintenance_mode ? "danger" : "accent"}`}>
              {settings.maintenance_mode ? "All API requests blocked" : "Gateway accepting traffic"}
            </span>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <div className="card-header">
          <div>
            <div className="card-title">Catalog availability</div>
            <div className="card-subtitle">
              Limits are per minute across all users. Set 0 to block the endpoint.
            </div>
          </div>
          <span className="badge warn">Server-side config</span>
        </div>

        <div className="api-admin-row" style={{ background: "rgba(255,255,255,.012)", fontSize: 9.5, color: "var(--faint)", textTransform: "uppercase", letterSpacing: ".07em" }}>
          <span>Endpoint</span>
          <span>Status</span>
          <span>Per-minute cap</span>
          <span />
        </div>

        {apis.map((api) => (
          <form className="api-admin-row" action={updateApiAction} key={api.slug}>
            <input type="hidden" name="slug" value={api.slug} />
            <div style={{ display: "flex", gap: 11, alignItems: "center", minWidth: 0 }}>
              <span className="api-mini-icon">
                <ApiIcon slug={api.slug} />
              </span>
              <div style={{ minWidth: 0 }}>
                <div className="api-admin-name">
                  {api.name}{" "}
                  <span className="badge" style={{ marginLeft: 4 }}>
                    {CATEGORY_META[api.category]?.label ?? api.category}
                  </span>
                </div>
                <div className="api-admin-desc">{api.description}</div>
                <div className="faint" style={{ fontSize: 9, marginTop: 3 }}>
                  /api/v1/{api.slug} · updated {formatDate(api.updated_at)}
                </div>
              </div>
            </div>
            <div className="api-admin-toggle">
              <label className="toggle">
                <input type="checkbox" name="enabled" defaultChecked={api.enabled} />
                {api.enabled ? "Live" : "Disabled"}
              </label>
            </div>
            <div>
              <input
                className="input"
                name="per_minute_limit"
                type="number"
                min={0}
                max={100000}
                defaultValue={api.per_minute_limit}
                aria-label={`${api.name} per-minute limit`}
                style={{ height: 31, fontSize: 10.5 }}
              />
            </div>
            <div style={{ textAlign: "right" }}>
              <button className="btn btn-outline btn-sm" type="submit">
                <Save /> Save
              </button>
            </div>
          </form>
        ))}
      </div>

      <div className="grid grid-2" style={{ marginTop: 14 }}>
        <div className="card card-pad">
          <div className="card-title">How throttling is applied</div>
          <div className="hint" style={{ marginTop: 6, lineHeight: 1.7 }}>
            Each request checks the account per-minute limit, the endpoint cap, the global
            gateway ceiling and the per-IP abuse guard. All four are enforced atomically in
            the database, so bursts cannot bypass them across serverless instances.
          </div>
        </div>
        <div className="card card-pad">
          <div className="card-title">Upstream privacy</div>
          <div className="hint" style={{ marginTop: 6, lineHeight: 1.7 }}>
            The official provider URLs live only in server environment variables. Requests
            are proxied server-side and responses are sanitized, so clients only ever see
            your gateway domain and the Shawon credit.
          </div>
        </div>
      </div>
    </div>
  );
}
