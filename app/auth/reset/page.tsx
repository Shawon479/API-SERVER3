import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { ResetPasswordForm } from "@/components/reset-password-form";

export const metadata: Metadata = {
  title: "Reset password",
  description: "Choose a new password for your account.",
};

export const dynamic = "force-dynamic";

export default async function ResetPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; token?: string; code?: string }>;
}) {
  const params = await searchParams;
  const email = (params.email ?? "").trim();
  const token = (params.token ?? "").trim();
  const code = (params.code ?? "").replace(/\D/g, "").slice(0, 6);

  return (
    <main className="auth-shell">
      <section className="auth-left">
        <div className="auth-brand">
          <Logo />
        </div>
        <div className="auth-left-inner">
          <div className="auth-form-head">
            <h1>Set a new password.</h1>
            <p>
              {token
                ? "Your secure link is valid — choose a new password below."
                : "Enter the reset code we emailed you, then choose a new password."}
            </p>
          </div>
          <ResetPasswordForm email={email} token={token} initialCode={code} />
        </div>
      </section>

      <aside className="auth-right">
        <div className="auth-watermark" aria-hidden="true">
          SECURE
        </div>
        <div className="auth-pitch">
          <div className="auth-pitch-eyebrow">Account security</div>
          <h2>
            New password,
            <br />
            <span>everywhere signed out.</span>
          </h2>
        </div>
      </aside>
    </main>
  );
}
