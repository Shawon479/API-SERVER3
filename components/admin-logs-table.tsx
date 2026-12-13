"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, Copy } from "lucide-react";
import type { UsageLog } from "@/lib/types";
import { API_MAP } from "@/lib/catalog";
import { formatDateTime, timeAgo } from "@/lib/utils";

type EnrichedLog = UsageLog & {
  user_email: string;
  user_name: string;
  key_name: string;
};

export function AdminLogsTable({ logs }: { logs: EnrichedLog[] }) {
  const [expanded, setExpanded] = useState<number | null>(null);

  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>Time</th>
            <th>User</th>
            <th>Endpoint</th>
            <th>Status</th>
            <th>Latency</th>
            <th>Key</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {logs.map((log) => (
            <Fragment key={log.id}>
              <tr>
                <td>
                  <div>{formatDateTime(log.created_at)}</div>
                  <div className="faint" style={{ fontSize: 9 }}>
                    {timeAgo(log.created_at)}
                  </div>
                </td>
                <td>
                  <Link href={`/admin/users/${log.user_id}`} className="table-user-email" style={{ display: "block" }}>
                    {log.user_email}
                  </Link>
                  <div className="faint" style={{ fontSize: 9 }}>
                    {log.user_name}
                  </div>
                </td>
                <td>
                  <div className="strong">{API_MAP[log.endpoint]?.name ?? log.endpoint}</div>
                  <div className="mono-cell">{log.endpoint}</div>
                </td>
                <td>
                  <span className={`badge ${log.status_code < 400 ? "accent" : log.status_code < 500 ? "warn" : "danger"}`}>
                    {log.status_code}
                  </span>
                </td>
                <td>{log.latency_ms} ms</td>
                <td className="mono-cell">{log.key_name || "—"}</td>
                <td style={{ textAlign: "right" }}>
                  <button
                    className="copy-btn"
                    type="button"
                    onClick={() => setExpanded(expanded === log.id ? null : log.id)}
                    aria-label="Toggle request details"
                  >
                    {expanded === log.id ? <ChevronUp /> : <ChevronDown />}
                  </button>
                </td>
              </tr>
              {expanded === log.id && (
                <tr key={`${log.id}-detail`}>
                  <td colSpan={7} style={{ background: "rgba(255,255,255,.015)" }}>
                    <div className="log-detail">
                      <div className="log-meta-card">
                        <div className="log-meta-label">Request ID</div>
                        <div className="log-meta-value mono" style={{ fontSize: 9.5 }}>
                          {log.request_id}
                        </div>
                        <button
                          className="link-btn"
                          type="button"
                          style={{ marginTop: 7 }}
                          onClick={() => navigator.clipboard.writeText(log.request_id)}
                        >
                          <Copy size={10} style={{ display: "inline", marginRight: 3 }} /> Copy
                        </button>
                      </div>
                      <div className="log-meta-card">
                        <div className="log-meta-label">IP hash</div>
                        <div className="log-meta-value mono" style={{ fontSize: 9.5 }}>
                          {log.ip_hash ?? "—"}
                        </div>
                      </div>
                      <div className="log-meta-card">
                        <div className="log-meta-label">Error code</div>
                        <div className="log-meta-value mono" style={{ fontSize: 9.5 }}>
                          {log.error_code ?? "none"}
                        </div>
                      </div>
                      <div className="log-meta-card" style={{ gridColumn: "span 2" }}>
                        <div className="log-meta-label">User agent</div>
                        <div className="log-meta-value" style={{ fontSize: 9.5, color: "var(--muted)" }}>
                          {log.user_agent || "—"}
                        </div>
                      </div>
                      <div className="log-meta-card">
                        <div className="log-meta-label">Method · latency</div>
                        <div className="log-meta-value">
                          {log.method} · {log.latency_ms} ms
                        </div>
                      </div>
                    </div>
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}
