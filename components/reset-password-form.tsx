"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Loader2 } from "lucide-react";

export function ResetPasswordForm({
  email: initialEmail,
  token,
  initialCode = "",
}: {
  email: string;
  token: string;
  initialCode?: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState(initialCode);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!token && !email.trim()) {
      setError("Enter your email address.");
      return;
    }
    if (!token && code.trim().length < 4) {
      setError("Enter the code from your email.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("The passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          token ? { token, password } : { email: email.trim(), code: code.trim(), password },
        ),
        signal: AbortSignal.timeout(45_000),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(payload.error ?? "That code is invalid or expired.");
        return;
      }
      setMessage("Password updated. Signing you in…");
      router.replace(typeof payload.redirect === "string" ? payload.redirect : "/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      {!token && (
        <>
          <div className="field">
            <label className="label" htmlFor="reset-email">
              Email address
            </label>
            <input
              id="reset-email"
              type="email"
              className="input"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>
          <div className="field">
            <label className="label" htmlFor="reset-code">
              Reset code
            </label>
            <div className="input-wrap">
              <KeyRound />
              <input
                id="reset-code"
                className="input"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="6-digit code"
                maxLength={8}
                value={code}
                onChange={(event) => setCode(event.target.value)}
                style={{ letterSpacing: 6, fontWeight: 700, fontSize: 16 }}
                required
              />
            </div>
          </div>
        </>
      )}

      <div className="field">
        <label className="label" htmlFor="reset-password">
          New password
        </label>
        <input
          id="reset-password"
          type="password"
          className="input"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          minLength={8}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
      </div>
      <div className="field">
        <label className="label" htmlFor="reset-confirm">
          Confirm new password
        </label>
        <input
          id="reset-confirm"
          type="password"
          className="input"
          autoComplete="new-password"
          minLength={8}
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          required
        />
      </div>

      {error && <div className="form-message error">{error}</div>}
      {message && <div className="form-message success">{message}</div>}

      <button type="submit" className="btn btn-primary auth-submit" disabled={loading}>
        {loading ? <Loader2 className="spin" /> : null}
        Set new password
      </button>

      <div className="auth-alt" style={{ marginTop: 14 }}>
        <button type="button" onClick={() => router.push("/auth")}>
          ← Back to sign in
        </button>
      </div>
    </form>
  );
}
