"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button type="button" className="copy-btn" onClick={copy} aria-label={label} title={label}>
      {copied ? <Check /> : <Copy />}
    </button>
  );
}

export function CodeBlock({
  code,
  label = "shell",
  extra,
}: {
  code: string;
  label?: string;
  extra?: React.ReactNode;
}) {
  return (
    <div className="code-block">
      <div className="code-head">
        <span>{label}</span>
        <div className="inline">
          {extra}
          <CopyButton value={code} label="Copy code" />
        </div>
      </div>
      <pre>{code}</pre>
    </div>
  );
}
