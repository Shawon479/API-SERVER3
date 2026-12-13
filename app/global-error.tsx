"use client";

import { useEffect } from "react";
import { RefreshCw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body>
        <div
          style={{
            minHeight: "100vh",
            display: "grid",
            placeItems: "center",
            padding: 24,
            textAlign: "center",
            background: "#060909",
            color: "#edf5f1",
            fontFamily: "sans-serif",
          }}
        >
          <div>
            <h1 style={{ fontSize: 30, marginBottom: 8 }}>Something went wrong.</h1>
            <p style={{ color: "#91a09b", marginBottom: 20, fontSize: 13 }}>
              The page could not load. Try again.
            </p>
            <button
              onClick={reset}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 7,
                padding: "10px 16px",
                border: 0,
                borderRadius: 8,
                background: "#8df5bd",
                color: "#04140c",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <RefreshCw size={14} /> Retry
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
