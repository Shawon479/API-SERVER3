"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, UserPlus } from "lucide-react";
import { CopyPassword } from "@/components/copy-password";

export function UserCreateForm({ plans }: { plans: Array<{ id: string; name: string; daily: number }> }) {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [plan, setPlan] = useState("free");
  const [role, setRole] = useState("user");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [createdPassword, setCreatedPassword] = useState<string | null>(null);

  function generate() {
    // Suggest a strong, readable password the admin can share.
    const words = ["nova", "orbit", "ember", "quartz", "delta", "raven", "pixel", "comet"];
    const w = words[Math.floor(Math.random() * words.length)];
    const n = Math.floor(1000 + Math.random() * 9000);
    const sym = ["!", "#", "$", "?"][Math.floor(Math.random() * 4)];
    setPassword(`${w.charAt(0).toUpperCase() + w.slice(1)}-${n}${sym}`);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setCreatedPassword(null);
    if (fullName.trim().length < 2) {
      setError("Enter a full name.");
      return;
    }
    if (!email.trim()) {
      setError("Enter an email address.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName.trim(),
          email: email.trim(),
          password,
          plan,
          role,
        }),
        signal: AbortSignal.timeout(45_000),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(payload.error ?? "Could not create the account.");
        return;
      }
      setCreatedPassword(password);
      setFullName("");
      setEmail("");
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
    <form className="card-body" onSubmit={submit}>
      <div className="form-grid">
        <div className="field">
          <label className="label" htmlFor="cu-name">Full name</label>
          <input
            id="cu-name"
            className="input"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            required
            maxLength={80}
          />
        </div>
        <div className="field">
          <label className="label" htmlFor="cu-email">Email</label>
          <input
            id="cu-email"
            className="input"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </div>
        <div className="field">
          <label className="label" htmlFor="cu-password">Password</label>
          <div className="field-row" style={{ gap: 6 }}>
            <input
              id="cu-password"
              className="input"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={8}
              required
              autoComplete="off"
              placeholder="Min 8 characters"
              style={{ flex: 1 }}
            />
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={generate}
              style={{ flex: "none" }}
              title="Generate a strong password"
            >
              Generate
            </button>
          </div>
        </div>
        <div className="field">
          <label className="label" htmlFor="cu-plan">Plan</label>
          <select
            id="cu-plan"
            className="select"
            value={plan}
            onChange={(event) => setPlan(event.target.value)}
          >
            {plans.map((item) => (
              <option value={item.id} key={item.id}>
                {item.name} — {item.daily.toLocaleString()} / day
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="label" htmlFor="cu-role">Role</label>
          <select
            id="cu-role"
            className="select"
            value={role}
            onChange={(event) => setRole(event.target.value)}
          >
            <option value="user">User</option>
            <option value="admin">Admin</option>
          </select>
        </div>
      </div>

      {error && <div className="form-message error" style={{ marginTop: 12 }}>{error}</div>}
      {createdPassword && (
        <CopyPassword
          password={createdPassword}
          label="Account password — share it with the user"
        />
      )}

      <div className="inline form-actions" style={{ marginTop: 14, justifyContent: "flex-end" }}>
        <button className="btn btn-primary" type="submit" disabled={loading}>
          {loading ? <Loader2 className="spin" /> : <UserPlus />}
          Create account
        </button>
      </div>
    </form>
  );
}
