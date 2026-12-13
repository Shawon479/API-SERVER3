"use client";

import { useState } from "react";
import { RotateCcw, Sparkles } from "lucide-react";

export type PlanOption = {
  id: string;
  name: string;
  daily: number;
  rpm: number;
  priceCents: number;
};

/**
 * Plan + limit editor.
 *
 * Picking a plan immediately fills in that plan's request allowance, so the
 * saved values always match the plan that was chosen. The "use custom limits"
 * switch hands control back to the admin when an account needs a bespoke
 * allowance.
 */
export function UserPlanEditor({
  plans,
  currentPlan,
  currentDailyLimit,
  currentRpm,
  currentPriceCents,
}: {
  plans: PlanOption[];
  currentPlan: string;
  currentDailyLimit: number;
  currentRpm: number;
  currentPriceCents: number;
}) {
  const [plan, setPlan] = useState(currentPlan);
  const [custom, setCustom] = useState(false);
  const [dailyLimit, setDailyLimit] = useState(currentDailyLimit);
  const [rpm, setRpm] = useState(currentRpm);
  const [priceCents, setPriceCents] = useState(currentPriceCents);

  const selected = plans.find((item) => item.id === plan);

  function choosePlan(nextPlan: string) {
    setPlan(nextPlan);
    const option = plans.find((item) => item.id === nextPlan);
    if (!option) return;
    if (custom) return;
    setDailyLimit(option.daily);
    setRpm(option.rpm);
    setPriceCents(option.priceCents);
  }

  function toggleCustom(next: boolean) {
    setCustom(next);
    if (!next) {
      const option = plans.find((item) => item.id === plan);
      if (option) {
        setDailyLimit(option.daily);
        setRpm(option.rpm);
        setPriceCents(option.priceCents);
      }
    }
  }

  return (
    <>
      <div className="field">
        <label className="label" htmlFor="admin-plan">
          Plan
        </label>
        <select
          id="admin-plan"
          name="plan"
          className="select"
          value={plan}
          onChange={(event) => choosePlan(event.target.value)}
        >
          {plans.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name} — {item.daily.toLocaleString()} req/day
            </option>
          ))}
        </select>
        {selected && (
          <span className="hint">
            <Sparkles size={10} style={{ display: "inline", verticalAlign: "-1px" }} />{" "}
            {selected.name} allows {selected.daily.toLocaleString()} requests/day and{" "}
            {selected.rpm} requests/min.
          </span>
        )}
      </div>

      <div className="field">
        <label className="label" htmlFor="admin-daily-limit">
          Daily request limit
        </label>
        <input
          id="admin-daily-limit"
          name="daily_limit"
          type="number"
          min={0}
          className="input"
          value={dailyLimit}
          onChange={(event) => {
            setCustom(true);
            setDailyLimit(Number(event.target.value));
          }}
        />
      </div>

      <div className="field">
        <label className="label" htmlFor="admin-rpm">
          Rate limit per minute
        </label>
        <input
          id="admin-rpm"
          name="rate_limit_per_min"
          type="number"
          min={0}
          className="input"
          value={rpm}
          onChange={(event) => {
            setCustom(true);
            setRpm(Number(event.target.value));
          }}
        />
      </div>

      <div className="field">
        <label className="label" htmlFor="admin-price">
          Price (cents / month)
        </label>
        <input
          id="admin-price"
          name="price_cents"
          type="number"
          min={0}
          className="input"
          value={priceCents}
          onChange={(event) => {
            setCustom(true);
            setPriceCents(Number(event.target.value));
          }}
        />
      </div>

      <div className="field" style={{ justifyContent: "flex-end" }}>
        <label className="check">
          <input
            type="checkbox"
            checked={custom}
            onChange={(event) => toggleCustom(event.target.checked)}
          />
          Use custom limits
        </label>
        <span className="hint">
          {custom ? (
            <>
              Custom limits are kept. <RotateCcw size={9} style={{ display: "inline" }} />{" "}
              Uncheck to follow the plan again.
            </>
          ) : (
            "Limits follow the selected plan automatically."
          )}
        </span>
      </div>
    </>
  );
}
