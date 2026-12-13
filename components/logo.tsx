import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({
  href = "/",
  compact = false,
  className,
}: {
  href?: string;
  compact?: boolean;
  className?: string;
}) {
  return (
    <Link href={href} className={cn("brand", className)} aria-label="Shawon API home">
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6.5 7.5 11 12l-4.5 4.5" />
          <path d="M12.5 16.5H18" />
        </svg>
      </span>
      {!compact && (
        <span>
          Shawon<span style={{ color: "var(--faint)", fontWeight: 500 }}> API</span>
        </span>
      )}
    </Link>
  );
}
