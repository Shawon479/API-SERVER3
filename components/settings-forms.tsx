"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, LockKeyhole, LogOut, Save } from "lucide-react";

export function ProfileSettingsForm({
  profile,
}: {
  profile: {
    email: string;
    full_name: string | null;
    company: string | null;
    billing_email: string | null;
  };
}) {
  const router = useRouter();
  const [fullName, setFullName] = useState(profile.full_name ?? "");
  const [company, setCompany] = useState(profile.company ?? "");
  const [billingEmail, setBillingEmail] = useState(profile.billing_email ?? "");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          company,
          billing_email: billingEmail,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "Could not update your profile.");
        return;
      }
      setMessage("Profile updated.");
      router.refresh();
    } catch {
      setError("Network error. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="card-body" onSubmit={save}>
      <div className="form-grid">
        <div className="field">
          <label className="label" htmlFor="full-name">
            Full name
          </label>
          <input
            id="full-name"
            className="input"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            maxLength={80}
            required
          />
        </div>
        <div className="field">
          <label className="label" htmlFor="account-email">
            Email address
          </label>
          <input
            id="account-email"
            className="input"
            value={profile.email}
            disabled
            style={{ opacity: 0.65 }}
          />
          <span className="hint">Contact support to change your login email.</span>
        </div>
        <div className="field">
          <label className="label" htmlFor="company">
            Company (optional)
          </label>
          <input
            id="company"
            className="input"
            value={company}
            onChange={(event) => setCompany(event.target.value)}
            placeholder="Acme Inc."
            maxLength={100}
          />
        </div>
        <div className="field">
          <label className="label" htmlFor="billing-email">
            Billing email (optional)
          </label>
          <input
            id="billing-email"
            type="email"
            className="input"
            value={billingEmail}
            onChange={(event) => setBillingEmail(event.target.value)}
            placeholder={profile.email}
            maxLength={200}
          />
        </div>
      </div>
      {error && <div className="form-message error" style={{ marginTop: 13 }}>{error}</div>}
      {message && <div className="form-message success" style={{ marginTop: 13 }}>{message}</div>}
      <div className="inline form-actions" style={{ marginTop: 15, justifyContent: "flex-end" }}>
        <button className="btn btn-primary" type="submit" disabled={loading}>
          {loading ? <Loader2 className="spin" /> : <Save />}
          Save profile
        </button>
      </div>
    </form>
  );
}

export function PasswordForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (password.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("The passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/account/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword: password }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(payload.error ?? "Could not update your password.");
        return;
      }
      setCurrentPassword("");
      setPassword("");
      setConfirm("");
      setMessage(payload.message ?? "Password changed.");
    } catch {
      setError("Could not update your password.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="card-body" onSubmit={save}>
      <div className="form-grid">
        <div className="field">
          <label className="label" htmlFor="current-password-settings">
            Current password
          </label>
          <input
            id="current-password-settings"
            type="password"
            className="input"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            required
          />
        </div>
        <div className="field">
          <label className="label" htmlFor="new-password-settings">
            New password
          </label>
          <input
            id="new-password-settings"
            type="password"
            className="input"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            minLength={8}
            required
          />
        </div>
        <div className="field">
          <label className="label" htmlFor="confirm-password-settings">
            Confirm new password
          </label>
          <input
            id="confirm-password-settings"
            type="password"
            className="input"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            autoComplete="new-password"
            minLength={8}
            required
          />
        </div>
      </div>
      {error && <div className="form-message error" style={{ marginTop: 13 }}>{error}</div>}
      {message && (
        <div className="form-message success" style={{ marginTop: 13 }}>
          <Check size={12} style={{ display: "inline", marginRight: 5 }} />
          {message}
        </div>
      )}
      <div className="inline form-actions" style={{ marginTop: 15, justifyContent: "flex-end" }}>
        <button className="btn btn-outline" type="submit" disabled={loading}>
          {loading ? <Loader2 className="spin" /> : <LockKeyhole />}
          Update password
        </button>
      </div>
    </form>
  );
}

export function SignOutOthersButton() {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function signOut() {
    setLoading(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/account/sessions", { method: "POST" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(payload.error ?? "Could not sign out other devices.");
        return;
      }
      setMessage(payload.message ?? "All other devices were signed out.");
    } catch {
      setError("Network error. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <button className="btn btn-outline btn-sm" type="button" onClick={signOut} disabled={loading}>
        {loading ? <Loader2 className="spin" /> : <LogOut />}
        Sign out other devices
      </button>
      {error && <div className="form-message error" style={{ marginTop: 10 }}>{error}</div>}
      {message && <div className="form-message success" style={{ marginTop: 10 }}>{message}</div>}
    </div>
  );
}
