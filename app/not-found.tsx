import Link from "next/link";
import { ArrowRight } from "lucide-react";

export default function NotFound() {
  return (
    <div
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: 24,
        textAlign: "center",
      }}
    >
      <div>
        <div className="page-eyebrow" style={{ justifyContent: "center" }}>
          404
        </div>
        <h1 style={{ fontSize: 40, marginBottom: 9 }}>This route does not exist.</h1>
        <p className="muted" style={{ marginBottom: 22 }}>
          The page you are looking for moved, or it never shipped.
        </p>
        <Link href="/" className="btn btn-primary">
          Back to home <ArrowRight />
        </Link>
      </div>
    </div>
  );
}
