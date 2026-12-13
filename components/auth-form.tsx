"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Loader2, Mail, User } from "lucide-react";

type Mode = "signin" | "signup" | "forgot";

export function AuthForm({
  initialMode,
  next,
  signupEnabled,
  mailEnabled,
  initialError,
}: {
  initialMode: "signin" | "signup";
  next: string;
  signupEnabled: boolean;
  mailEnabled: boolean;
  initialError?: string;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(initialError ?? "");
  const [message, setMessage] = useState("");

  function switchMode(value: Mode) {
    setMode(value);
    setError("");
    setMessage("");
  }

  async function post(url: string, body: Record<string, unknown>) {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(45_000),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const err = new Error(payload.error ?? "Something went wrong. Try again.");
      (err as Error & { payload?: Record<string, unknown> }).payload = payload;
      throw err;
    }
    return payload as Record<string, unknown>;
  }

  function networkError(caught: unknown) {
    if (caught instanceof Error && (caught.name === "TimeoutError" || caught.name === "AbortError")) {
      return "The server took too long to respond. Try again in a moment.";
    }
    return caught instanceof Error ? caught.message : "Network error. Try again.";
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!email.trim()) {
      setError("Enter your email address.");
      return;
    }
    if (mode !== "forgot" && password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (mode === "signup" && name.trim().length < 2) {
      setError("Enter your full name.");
      return;
    }

    setLoading(true);
    try {
      if (mode === "signin") {
        const data = await post("/api/auth/login", { email: email.trim(), password, remember });
        const redirect = typeof data.redirect === "string" ? data.redirect : "/dashboard";
        const target = next && next !== "/auth/continue" ? next : redirect;
        router.replace(target);
        router.refresh();
        return;
      }

      if (mode === "signup") {
        const data = await post("/api/auth/register", {
          name: name.trim(),
          email: email.trim(),
          password,
          remember,
        });
        const redirect = typeof data.redirect === "string" ? data.redirect : "/dashboard";
        const target = next && next !== "/auth/continue" ? next : redirect;
        router.replace(target);
        router.refresh();
        return;
      }

      // forgot
      const data = await post("/api/auth/forgot", { email: email.trim() });
      if (data.method === "otp") {
        setMessage("Reset code sent. Taking you to the reset page…");
        setTimeout(() => {
          router.push(`/auth/reset?email=${encodeURIComponent(email.trim())}`);
        }, 900);
      } else {
        setMessage(
          "If that email exists, a reset link is on its way. Check your inbox (and spam).",
        );
      }
    } catch (caught) {
      setError(networkError(caught));
    } finally {
      setLoading(false);
    }
  }

  const heading =
    mode === "signin"
      ? "Welcome back."
      : mode === "signup"
        ? "Create your account."
        : "Reset your password.";

  const subheading =
    mode === "signin"
      ? "Sign in to manage keys, usage and billing."
      : mode === "signup"
        ? "Start with 200 free requests every day."
        : "We will email you a code or secure link.";

  return (
    <>
      <div className="auth-form-head">
        <h1>{heading}</h1>
        <p>{subheading}</p>
      </div>

      {mode !== "forgot" && (
        <div className="auth-switch">
          <button
            type="button"
            className={mode === "signin" ? "active" : ""}
            onClick={() => switchMode("signin")}
          >
            Sign in
          </button>
          <button
            type="button"
            className={mode === "signup" ? "active" : ""}
            onClick={() => {
              if (!signupEnabled) {
                setError("New signups are temporarily paused. Try again soon.");
                return;
              }
              switchMode("signup");
            }}
            disabled={!signupEnabled}
          >
            Create account
          </button>
        </div>
      )}

      {mode === "signup" && !signupEnabled && (
        <div className="form-message error" style={{ marginBottom: 13 }}>
          New signups are temporarily paused. Existing users can still sign in.
        </div>
      )}

      <form className="auth-form" onSubmit={submit}>
        {mode === "signup" && (
          <div className="field">
            <label className="label" htmlFor="name">
              Full name
            </label>
            <div className="input-wrap">
              <User />
              <input
                id="name"
                className="input"
                placeholder="Your name"
                autoComplete="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </div>
          </div>
        )}

        <div className="field">
          <label className="label" htmlFor="email">
            Email address
          </label>
          <div className="input-wrap">
            <Mail />
            <input
              id="email"
              type="email"
              className="input"
              placeholder="you@company.com"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>
        </div>

        {mode !== "forgot" && (
          <div className="field">
            <div className="field-row">
              <label className="label" htmlFor="password">
                Password
              </label>
              {mode === "signin" && mailEnabled && (
                <button type="button" className="link-btn" onClick={() => switchMode("forgot")}>
                  Forgot password?
                </button>
              )}
            </div>
            <div className="input-wrap">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                className="input"
                style={{ paddingLeft: 11, paddingRight: 38 }}
                placeholder={mode === "signup" ? "At least 8 characters" : "Your password"}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </div>
        )}

        {mode !== "forgot" && (
          <label className="check auth-remember">
            <input
              type="checkbox"
              checked={remember}
              onChange={(event) => setRemember(event.target.checked)}
            />
            Keep me signed in on this device for 90 days
          </label>
        )}

        {error && <div className="form-message error">{error}</div>}
        {message && <div className="form-message success">{message}</div>}

        <button
          type="submit"
          className="btn btn-primary auth-submit"
          disabled={loading || (mode === "signup" && !signupEnabled)}
        >
          {loading ? (
            <Loader2 className="spin" />
          ) : (
            <>
              {mode === "signin"
                ? "Sign in to workspace"
                : mode === "signup"
                  ? "Create account"
                  : "Send reset email"}
              <ArrowRight />
            </>
          )}
        </button>
      </form>

      <div className="auth-alt" style={{ marginTop: 16 }}>
        {mode === "forgot" ? (
          <button type="button" onClick={() => switchMode("signin")}>
            ← Back to sign in
          </button>
        ) : (
          <span>
            {mode === "signin" ? "New to Shawon API?" : "Already have an account?"}
          </span>
        )}
        {mode !== "forgot" && (
          <button
            type="button"
            onClick={() => {
              setError("");
              switchMode(mode === "signin" ? "signup" : "signin");
            }}
          >
            {mode === "signin" ? "Create an account" : "Sign in instead"}
          </button>
        )}
      </div>
    </>
  );
}
