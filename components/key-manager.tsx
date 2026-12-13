"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  Copy,
  KeyRound,
  Loader2,
  Plus,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import type { ApiKeyRow } from "@/lib/types";
import { formatDate, timeAgo } from "@/lib/utils";

export function KeyManager({
  initialKeys,
  openCreate = false,
  dailyLimit,
}: {
  initialKeys: ApiKeyRow[];
  openCreate?: boolean;
  dailyLimit: number;
}) {
  const router = useRouter();
  const [keys, setKeys] = useState(initialKeys);
  const [showCreate, setShowCreate] = useState(openCreate);
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [revoking, setRevoking] = useState<string | null>(null);

  const activeKeys = keys.filter((key) => !key.revoked_at);

  async function createKey(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setCreating(true);
    try {
      const response = await fetch("/api/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "Could not create the key.");
        return;
      }
      setCreatedKey(payload.key);
      setKeys((current) => [payload.record, ...current]);
      setName("");
      setShowCreate(false);
      router.refresh();
    } catch {
      setError("Network error. Try again.");
    } finally {
      setCreating(false);
    }
  }

  async function copyKey() {
    if (!createdKey) return;
    await navigator.clipboard.writeText(createdKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  async function revokeKey(id: string, keyName: string) {
    if (!window.confirm(`Revoke "${keyName}"? Applications using it will stop working immediately.`)) {
      return;
    }
    setRevoking(id);
    setError("");
    try {
      const response = await fetch(`/api/keys/${id}`, { method: "DELETE" });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "Could not revoke the key.");
        return;
      }
      setKeys((current) =>
        current.map((key) =>
          key.id === id ? { ...key, revoked_at: new Date().toISOString() } : key,
        ),
      );
      router.refresh();
    } catch {
      setError("Network error. Try again.");
    } finally {
      setRevoking(null);
    }
  }

  return (
    <>
      {createdKey && (
        <div className="key-reveal">
          <div className="field-row">
            <span className="badge accent">
              <ShieldCheck /> Key created
            </span>
            <button
              className="link-btn"
              type="button"
              onClick={() => setCreatedKey(null)}
            >
              Dismiss
            </button>
          </div>
          <div className="key-value">
            <code>{createdKey}</code>
            <button className="copy-btn" onClick={copyKey} type="button" aria-label="Copy API key">
              {copied ? <Check /> : <Copy />}
            </button>
          </div>
          <div className="hint">
            Copy this key now. For security, it is hashed and will never be shown again.
          </div>
        </div>
      )}

      <div className="card" style={{ marginBottom: 14 }}>
        <div className="card-header">
          <div>
            <div className="card-title">Your keys</div>
            <div className="card-subtitle">
              Up to 10 active keys · all keys share your {dailyLimit.toLocaleString()} daily
              request limit
            </div>
          </div>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => {
              setShowCreate((value) => !value);
              setError("");
            }}
            type="button"
          >
            <Plus /> New key
          </button>
        </div>

        {showCreate && (
          <form onSubmit={createKey} className="card-body" style={{ borderBottom: "1px solid var(--line)" }}>
            <div className="key-create-form">
              <div className="field">
                <label className="label" htmlFor="key-name">
                  Key name
                </label>
                <input
                  id="key-name"
                  className="input"
                  placeholder="Production server, local dev, cURL…"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength={48}
                  autoFocus
                  required
                />
                <div className="hint">Use a name that tells you where this key lives.</div>
              </div>
              <button className="btn btn-primary" type="submit" disabled={creating}>
                {creating ? <Loader2 className="spin" /> : <KeyRound />}
                Generate key
              </button>
            </div>
            {error && (
              <div className="form-message error" style={{ marginTop: 11 }}>
                {error}
              </div>
            )}
          </form>
        )}

        {keys.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">
              <KeyRound />
            </div>
            <div className="empty-title">No API keys yet</div>
            <div className="empty-copy">
              Generate a key to authenticate requests. You can create another whenever you
              rotate credentials.
            </div>
            <button
              className="btn btn-primary btn-sm"
              style={{ marginTop: 15 }}
              onClick={() => setShowCreate(true)}
              type="button"
            >
              <Plus /> Create your first key
            </button>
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
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {keys.map((key) => {
                  const revoked = Boolean(key.revoked_at);
                  return (
                    <tr key={key.id}>
                      <td>
                        <div className="strong">{key.name}</div>
                        <div className="faint" style={{ fontSize: 9.5 }}>
                          {key.id.slice(0, 8)}
                        </div>
                      </td>
                      <td className="key-prefix">
                        {key.key_prefix}••••{key.last_four}
                      </td>
                      <td>{formatDate(key.created_at)}</td>
                      <td>{timeAgo(key.last_used_at)}</td>
                      <td>
                        <span className={`badge ${revoked ? "danger" : "accent"}`}>
                          <span className="badge-dot" /> {revoked ? "Revoked" : "Active"}
                        </span>
                      </td>
                      <td style={{ textAlign: "right" }}>
                        {!revoked && (
                          <button
                            className="btn btn-ghost btn-sm"
                            type="button"
                            disabled={revoking === key.id}
                            onClick={() => revokeKey(key.id, key.name)}
                          >
                            {revoking === key.id ? <Loader2 className="spin" /> : <Trash2 />}
                            Revoke
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="notice-strip warn">
        <AlertTriangle />
        <span>
          Never expose an API key in client-side code or a public repository. Keys are
          hashed at rest, and revocation is immediate.
        </span>
      </div>

      <div className="grid grid-3">
        <div className="card card-pad">
          <div className="stat-icon accent" style={{ marginBottom: 12 }}>
            <KeyRound />
          </div>
          <div className="card-title">Rotate safely</div>
          <div className="hint" style={{ marginTop: 5 }}>
            Create a new key, deploy it, then revoke the old one. Both share the same
            quota, so there is no downtime.
          </div>
        </div>
        <div className="card card-pad">
          <div className="stat-icon accent" style={{ marginBottom: 12 }}>
            <ShieldCheck />
          </div>
          <div className="card-title">Hashed at rest</div>
          <div className="hint" style={{ marginTop: 5 }}>
            Only a SHA-256 hash and a short fingerprint are stored. Nobody can recover a
            key after creation, including us.
          </div>
        </div>
        <div className="card card-pad">
          <div className="stat-icon accent" style={{ marginBottom: 12 }}>
            <KeyRound />
          </div>
          <div className="card-title">{activeKeys.length} active</div>
          <div className="hint" style={{ marginTop: 5 }}>
            You have room for {Math.max(0, 10 - activeKeys.length)} more active keys on this
            workspace.
          </div>
        </div>
      </div>
    </>
  );
}
