"use client";

import Link from "next/link";
import { ArrowLeft, RefreshCw } from "lucide-react";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div
      style={{
        minHeight: "70vh",
        display: "grid",
        placeItems: "center",
        padding: "40px 20px",
        textAlign: "center",
      }}
    >
      <div style={{ maxWidth: 440 }}>
        <div className="page-eyebrow" style={{ justifyContent: "center" }}>
          Something went wrong
        </div>
        <h1 style={{ fontSize: 32, marginBottom: 10 }}>This view could not load.</h1>
        <p className="muted" style={{ marginBottom: 22, fontSize: 13 }}>
          A request failed while rendering this page. Try again, or head back to a
          stable route.
          {error.digest ? (
            <span className="faint" style={{ display: "block", marginTop: 8, fontSize: 10 }}>
              Reference: {error.digest}
            </span>
          ) : null}
        </p>
        <div
          className="inline"
          style={{ justifyContent: "center", flexWrap: "wrap" }}
        >
          <button type="button" className="btn btn-primary" onClick={reset}>
            <RefreshCw /> Try again
          </button>
          <Link href="/dashboard" className="btn btn-outline">
            <ArrowLeft /> Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
