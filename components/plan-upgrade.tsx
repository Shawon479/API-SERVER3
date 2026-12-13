"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Send, Sparkles, X } from "lucide-react";
import type { BillingRequest } from "@/lib/types";
import { PLANS, planName } from "@/lib/catalog";

export function PlanUpgrade({
  currentPlan,
  pending,
}: {
  currentPlan: string;
  pending: BillingRequest | null;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const selectedPlan = PLANS.find((plan) => plan.id === selected);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!selected) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/billing/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: selected, message }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "Could not submit your request.");
        return;
      }
      setSuccess(true);
      setSelected(null);
      router.refresh();
    } catch {
      setError("Network error. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className="plan-grid">
        {PLANS.map((plan) => {
          const isCurrent = plan.id === currentPlan;
          return (
            <div
              className={`card plan-card${plan.featured ? " featured" : ""}`}
              key={plan.id}
            >
              <div className="field-row">
                <span className="plan-name">{plan.name}</span>
                {isCurrent && <span className="badge accent">Current</span>}
                {plan.featured && !isCurrent && <span className="badge violet">Popular</span>}
              </div>
              <div className="plan-price">
                ${plan.price}
                {plan.price > 0 ? <span> / mo</span> : <span> forever</span>}
              </div>
              <div className="plan-desc">{plan.description}</div>
              <ul className="plan-features">
                {plan.features.map((feature) => (
                  <li key={feature}>
                    <Check /> {feature}
                  </li>
                ))}
              </ul>
              {isCurrent ? (
                <button className="btn" type="button" disabled>
                  Current plan
                </button>
              ) : (
                <button
                  className={`btn${plan.featured ? " btn-primary" : ""}`}
                  type="button"
                  disabled={Boolean(pending)}
                  onClick={() => {
                    setSelected(plan.id);
                    setError("");
                    setSuccess(false);
                  }}
                >
                  {pending ? "Request pending" : plan.price > 0 ? "Request change" : "Request downgrade"}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {pending && (
        <div className="notice-strip" style={{ marginTop: 14 }}>
          <Sparkles />
          <span>
            Your request to move to <strong>{planName(pending.requested_plan)}</strong> is{" "}
            <strong>{pending.status}</strong>. Our team reviews it and your new limits are
            applied as soon as it is approved.
          </span>
        </div>
      )}

      {success && (
        <div className="form-message success" style={{ marginTop: 14 }}>
          Request received. Your plan, request limits and rate limit are updated as soon as
          the request is approved.
        </div>
      )}

      {selectedPlan && (
        <div className="card" style={{ marginTop: 14 }}>
          <div className="card-header">
            <div>
              <div className="card-title">Request {selectedPlan.name}</div>
              <div className="card-subtitle">
                ${selectedPlan.price}/month · {selectedPlan.daily.toLocaleString()} requests
                per day
              </div>
            </div>
            <button
              className="btn btn-ghost btn-sm"
              type="button"
              onClick={() => setSelected(null)}
            >
              <X /> Close
            </button>
          </div>
          <form className="card-body" onSubmit={submit}>
            <div className="form-message" style={{ marginBottom: 13 }}>
              Plan changes are handled by our team until a payment provider is connected.
              Submit a request and we will email you with the next step.
            </div>
            <div className="field">
              <label className="label" htmlFor="billing-message">
                Message (optional)
              </label>
              <textarea
                id="billing-message"
                className="textarea"
                style={{ minHeight: 74 }}
                placeholder="Tell us about your expected volume or billing details…"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                maxLength={500}
              />
            </div>
            {error && (
              <div className="form-message error" style={{ marginTop: 11 }}>
                {error}
              </div>
            )}
            <div className="inline form-actions" style={{ marginTop: 13, justifyContent: "flex-end" }}>
              <button className="btn btn-ghost" type="button" onClick={() => setSelected(null)}>
                Cancel
              </button>
              <button className="btn btn-primary" type="submit" disabled={loading}>
                {loading ? <Loader2 className="spin" /> : <Send />}
                Submit request
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
