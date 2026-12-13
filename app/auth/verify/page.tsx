import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { VerifyForm } from "@/components/verify-form";

export const metadata: Metadata = {
  title: "Verify your email",
  description: "Enter the verification code we emailed you.",
};

export const dynamic = "force-dynamic";

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; code?: string }>;
}) {
  const params = await searchParams;
  const email = (params.email ?? "").trim();
  if (!email) redirect("/auth");
  const code = (params.code ?? "").replace(/\D/g, "").slice(0, 6);

  return (
    <main className="auth-shell">
      <section className="auth-left">
        <div className="auth-brand">
          <Logo />
        </div>
        <div className="auth-left-inner">
          <div className="auth-form-head">
            <h1>Check your inbox.</h1>
            <p>We sent a verification code to {email}.</p>
          </div>
          <VerifyForm email={email} initialCode={code} />
        </div>
      </section>

      <aside className="auth-right">
        <div className="auth-watermark" aria-hidden="true">
          VERIFY
        </div>
        <div className="auth-pitch">
          <div className="auth-pitch-eyebrow">One last step</div>
          <h2>
            Confirm your email to
            <br />
            unlock <span>your keys.</span>
          </h2>
        </div>
      </aside>
    </main>
  );
}
