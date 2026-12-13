import Link from "next/link";
import { ArrowUpRight, CheckCircle2, Clock3, MessageSquare, XCircle } from "lucide-react";
import { PLANS, planName } from "@/lib/catalog";
import { formatMoney, timeAgo } from "@/lib/utils";
import { updateBillingRequestAction } from "@/lib/admin-actions";

export type BillingRequestRow = {
  id: string;
  user_id: string;
  email: string;
  fullName: string | null;
  currentPlan: string;
  requested_plan: string;
  message: string;
  status: string;
  created_at: string;
};

/**
 * A single plan-change request.
 *
 * Approving applies the new plan, limits and subscription to the account
 * immediately, so the buttons state exactly what will happen.
 */
export function BillingRequestCard({ request }: { request: BillingRequestRow }) {
  const isAdult = request.requested_plan === "adult";
  const target = PLANS.find((plan) => plan.id === request.requested_plan);
  const isPending = request.status === "pending";
  const isUpgrade = target
    ? (PLANS.findIndex((plan) => plan.id === target.id) >
        PLANS.findIndex((plan) => plan.id === request.currentPlan))
    : false;

  return (
    <article className={`request-card${isPending ? " pending" : ""}`}>
      <div className="request-card-main">
        <div className="request-card-top">
          <div className="table-user">
            <span className="avatar sm">{request.email.slice(0, 2).toUpperCase()}</span>
            <div className="table-user-meta">
              <div className="table-user-name">{request.fullName || request.email}</div>
              <div className="table-user-email">{request.email}</div>
            </div>
          </div>
          <span
            className={`badge ${
              request.status === "pending"
                ? "warn"
                : request.status === "declined"
                  ? "danger"
                  : "accent"
            }`}
          >
            {request.status === "contacted" ? "Contacted" : request.status}
          </span>
        </div>

        <div className="request-plan-flow">
          {isAdult ? (
            <>
              <span className="request-plan from">{planName(request.currentPlan)}</span>
              <span className="request-arrow" aria-hidden="true">
                →
              </span>
              <span className="request-plan to adult">18+ access</span>
              <span className="request-plan-meta">permission · no plan change</span>
            </>
          ) : (
            <>
              <span className="request-plan from">{planName(request.currentPlan)}</span>
              <span className="request-arrow" aria-hidden="true">
                →
              </span>
              <span className={`request-plan to${isUpgrade ? " upgrade" : ""}`}>
                {planName(request.requested_plan)}
              </span>
              {target && (
                <span className="request-plan-meta">
                  {formatMoney(target.price * 100)}/mo · {target.daily.toLocaleString()} req/day
                </span>
              )}
            </>
          )}
        </div>

        {request.message && (
          <p className="request-message">
            <MessageSquare size={12} />
            {request.message}
          </p>
        )}

        <div className="request-card-foot">
          <span className="faint">
            <Clock3 size={11} />
            Requested {timeAgo(request.created_at)}
          </span>
          <Link
            href={`/admin/users/${request.user_id}`}
            className="btn btn-ghost btn-sm"
          >
            Open account <ArrowUpRight />
          </Link>
        </div>
      </div>

      <div className="request-card-actions">
        {isPending ? (
          <>
            <form action={updateBillingRequestAction}>
              <input type="hidden" name="request_id" value={request.id} />
              <input type="hidden" name="status" value="approved" />
              <button className="btn btn-primary btn-sm" type="submit" style={{ width: "100%" }}>
                <CheckCircle2 /> {isAdult ? "Grant 18+ access" : "Approve & activate"}
              </button>
            </form>
            <form action={updateBillingRequestAction}>
              <input type="hidden" name="request_id" value={request.id} />
              <input type="hidden" name="status" value="contacted" />
              <button className="btn btn-outline btn-sm" type="submit" style={{ width: "100%" }}>
                <Clock3 /> Mark contacted
              </button>
            </form>
            <form action={updateBillingRequestAction}>
              <input type="hidden" name="request_id" value={request.id} />
              <input type="hidden" name="status" value="declined" />
              <button className="btn btn-ghost btn-sm" type="submit" style={{ width: "100%" }}>
                <XCircle /> Decline
              </button>
            </form>
          </>
        ) : (
          <div className="request-resolved">
            <CheckCircle2 size={13} />
            {request.status === "approved"
              ? isAdult
                ? "18+ access granted"
                : "Plan activated"
              : request.status === "declined"
                ? "Declined"
                : "In progress"}
          </div>
        )}
      </div>
    </article>
  );
}
