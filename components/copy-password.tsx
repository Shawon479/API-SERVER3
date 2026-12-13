"use client";

import { useState } from "react";
import { Check, Copy, KeyRound } from "lucide-react";

/**
 * Shown once after an admin creates a user or sets a password.
 * The password exists only in this component's state — it is never
 * stored or displayed again.
 */
export function CopyPassword({ password, label }: { password: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const [visible, setVisible] = useState(true);

  async function copy() {
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard unavailable — the password stays visible
    }
  }

  return (
    <div
      className="form-message success"
      style={{ marginTop: 12, alignItems: "flex-start", flexDirection: "column", gap: 8 }}
    >
      <div className="inline" style={{ width: "100%", justifyContent: "space-between" }}>
        <span style={{ fontSize: 10.5 }}>
          <KeyRound size={11} style={{ display: "inline", marginRight: 4 }} />
          {label}
        </span>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={() => setVisible((v) => !v)}
          style={{ height: 24, padding: "0 8px", fontSize: 9.5 }}
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>
      <div
        className="inline"
        style={{ width: "100%", gap: 8, justifyContent: "space-between" }}
      >
        <code
          style={{
            fontSize: visible ? 13 : 15,
            letterSpacing: visible ? 1 : 2,
            fontWeight: 700,
            color: "var(--accent)",
            fontFamily: "var(--mono)",
          }}
        >
          {visible ? password : "••••••••••••"}
        </code>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={copy}
          style={{ height: 26, padding: "0 10px", fontSize: 9.5, flex: "none" }}
        >
          {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <span className="hint" style={{ fontSize: 9 }}>
        Shown only once. The user should change it after signing in.
      </span>
    </div>
  );
}
