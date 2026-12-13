"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Lock, Send } from "lucide-react";

/** Lets a user ask for the standalone 18+ access permission. */
export function AdultAccessRequest({ disabled }: { disabled: boolean }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/billing/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: "adult", message }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "Could not submit your request.");
        return;
      }
      setSent(true);
      setMessage("");
      router.refresh();
    } catch {
      setError("Network error. Try again.");
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <div className="form-message success" style={{ marginTop: 12 }}>
        Request received. The platform team will review it and enable 18+ access on your
        account if approved.
      </div>
    );
  }

  return (
    <form onSubmit={submit} style={{ marginTop: 12 }}>
      <div className="field">
        <label className="label" htmlFor="adult-access-message">
          Message (optional)
        </label>
        <textarea
          id="adult-access-message"
          className="textarea"
          style={{ minHeight: 70 }}
          placeholder="Tell us what you need the 18+ catalog for…"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          maxLength={500}
        />
      </div>
      {error && (
        <div className="form-message error" style={{ marginTop: 10 }}>
          {error}
        </div>
      )}
      <button
        className="btn btn-outline btn-sm"
        type="submit"
        disabled={loading || disabled}
        style={{ marginTop: 11 }}
      >
        {loading ? <Loader2 className="spin" /> : <Lock />}
        {disabled ? "Request pending" : "Request 18+ access"}
      </button>
    </form>
  );
}
