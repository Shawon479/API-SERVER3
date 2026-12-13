"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, ShieldCheck } from "lucide-react";

export function VerifyForm({ email, initialCode = "" }: { email: string; initialCode?: string }) {
  const router = useRouter();
  const [code, setCode] = useState(initialCode);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, []);

  function startCooldown() {
    setCooldown(45);
    if (timer.current) clearInterval(timer.current);
    timer.current = setInterval(() => {
      setCooldown((value) => {
        if (value <= 1 && timer.current) {
          clearInterval(timer.current);
          return 0;
        }
        return value - 1;
      });
    }, 1000);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (code.trim().length < 4) {
      setError("Enter the code from your email.");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code: code.trim() }),
        signal: AbortSignal.timeout(45_000),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(payload.error ?? "That code is invalid or expired.");
        return;
      }
      router.replace(typeof payload.redirect === "string" ? payload.redirect : "/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Try again.");
    } finally {
      setLoading(false);
    }
  }

  async function resend() {    setResending(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/auth/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
        signal: AbortSignal.timeout(45_000),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(payload.error ?? "Could not resend the code.");
        return;
      }
      setMessage("A new code is on its way.");
      startCooldown();
    } catch {
      setError("Network error. Try again.");
    } finally {
      setResending(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <div className="field">
        <label className="label" htmlFor="code">
          Verification code
        </label>
        <div className="input-wrap">
          <ShieldCheck />
          <input
            id="code"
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
        <span className="hint">
          Sent to <strong>{email}</strong>. The code expires in 15 minutes.
        </span>
      </div>

      {error && <div className="form-message error">{error}</div>}
      {message && <div className="form-message success">{message}</div>}

      <button
        type="submit"
        className="btn btn-primary auth-submit"
        disabled={loading || code.trim().length < 4}
      >
        {loading ? <Loader2 className="spin" /> : null}
        Verify and continue
      </button>

      <div className="auth-alt" style={{ marginTop: 14 }}>
        <span>Didn&apos;t get the code?</span>
        <button type="button" onClick={resend} disabled={resending || cooldown > 0}>
          {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
        </button>
      </div>
    </form>
  );
}
