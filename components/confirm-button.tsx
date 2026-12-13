"use client";

import type { ReactNode } from "react";

export function ConfirmButton({
  children,
  className,
  message,
  title,
}: {
  children: ReactNode;
  className?: string;
  message: string;
  title?: string;
}) {
  return (
    <button
      type="submit"
      className={className}
      title={title}
      onClick={(event) => {
        if (!window.confirm(message)) event.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
