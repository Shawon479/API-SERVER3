"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Loader2 } from "lucide-react";
import { CopyPassword } from "@/components/copy-password";

export function AdminSetPasswordForm({ userId }: { userId: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [newPassword, setNewPassword] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setNewPassword(null);
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch(`/api/admin/users/${userId}/password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
        signal: AbortSignal.timeout(45_000),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(payload.error ?? "Could not set the password.");
        return;
      }
      setNewPassword(password);
      setPassword("");
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error && caught.name !== "TimeoutError" && caught.name !== "AbortError"
          ? caught.message
          : "Network error. Try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="stack" style={{ gap: 8, marginBottom: newPassword ? 12 : 14 }} onSubmit={submit}>
      <input
        className="input"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        placeholder="Set a new password (min 8 chars)"
        minLength={8}
        required
        autoComplete="off"
      />
      <button className="btn btn-outline btn-sm" type="submit" style={{ width: "100%" }} disabled={loading}>
        {loading ? <Loader2 className="spin" /> : <KeyRound />}
        Set password &amp; sign out devices
      </button>
      {error && <div className="form-message error">{error}</div>}
      {newPassword && (
        <CopyPassword
          password={newPassword}
          label="New password — share it with the user"
        />
      )}
    </form>
  );
}
