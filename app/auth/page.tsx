import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { KeyRound, ShieldCheck, Zap } from "lucide-react";
import { Logo } from "@/components/logo";
import { AuthForm } from "@/components/auth-form";
import { getCurrentProfile, getPlatformSettings } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Access your Shawon API workspace.",
};

export const dynamic = "force-dynamic";

export default async function AuthPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const [settings, profile] = await Promise.all([getPlatformSettings(), getCurrentProfile()]);
  if (profile) redirect("/auth/continue");
  const initialMode = params.mode === "signup" ? "signup" : "signin";
  const next =
    params.next && params.next.startsWith("/") && !params.next.startsWith("//")
      ? params.next
      : "/auth/continue";
  const initialError =
    params.error === "invalid_link"
      ? "That verification link is invalid or has expired. Sign in to get a new code."
      : "";

  return (
    <main className="auth-shell">
      <section className="auth-left">
        <div className="auth-brand">
          <Logo />
        </div>
        <div className="auth-left-inner">
          <AuthForm
            initialMode={initialMode}
            next={next}
            signupEnabled={settings.signup_enabled}
            mailEnabled={settings.mail_verification_enabled}
            initialError={initialError}
          />
          <div className="auth-legal">
            By continuing you agree to our terms of service and acceptable use
            policy. API usage is subject to your plan limits and platform rate
            controls.
          </div>
        </div>
      </section>

      <aside className="auth-right">
        <div className="auth-watermark" aria-hidden="true">
          ACCESS
        </div>
        <div className="auth-pitch">
          <div className="auth-pitch-eyebrow">Your workspace</div>
          <h2>
            The shortest path
            <br />
            from idea to <span>shipped.</span>
          </h2>
        </div>

        <div className="auth-console" aria-hidden="true">
          <div className="auth-console-head">
            <div className="console-dots">
              <span />
              <span />
              <span />
            </div>
            <span>live request · gateway</span>
            <span style={{ color: "var(--accent)" }}>200</span>
          </div>
          <div className="auth-console-body">
            <pre>
              <span className="code-muted">GET</span> /api/v1/chatgpt-4o{"\n"}
              <span className="code-key">x-api-key:</span> sk_live_••••••••••••{"\n"}
              <span className="code-key">text:</span> <span className="code-str">&quot;What can you build?&quot;</span>
            </pre>
            <div className="auth-console-resp">
              <div className="resp-line">200 OK · 388ms · quota 24/200</div>
              <p>
                &quot;Anything you can describe. APIs, agents, tools — start small
                and scale when it works.&quot;
              </p>
              <p style={{ color: "var(--accent)", marginTop: 5, fontFamily: "var(--mono)", fontSize: 9 }}>
                &quot;credit&quot;: &quot;Shawon&quot;
              </p>
            </div>
          </div>
        </div>

        <div className="auth-features">
          <span className="auth-feature">
            <Zap /> 200 requests every day
          </span>
          <span className="auth-feature">
            <KeyRound /> Multiple API keys
          </span>
          <span className="auth-feature">
            <ShieldCheck /> Hashed at rest
          </span>
        </div>
      </aside>
    </main>
  );
}
