import Link from "next/link";
import { ArrowUpRight, ShieldCheck } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { planName } from "@/lib/catalog";
import { formatDate } from "@/lib/utils";
import {
  PasswordForm,
  ProfileSettingsForm,
  SignOutOthersButton,
} from "@/components/settings-forms";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const profile = await requireUser();

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Account</div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">
            Keep your profile, billing details and login credentials up to date.
          </p>
        </div>
        <div className="page-actions">
          <span className="badge accent">
            <ShieldCheck /> {profile.status}
          </span>
          <Link href="/billing" className="btn btn-ghost btn-sm">
            Billing <ArrowUpRight />
          </Link>
        </div>
      </div>

      <div className="settings-grid">
        <div className="stack" style={{ gap: 14 }}>
          <div className="card">
            <div className="card-header">
              <div>
                <div className="card-title">Profile</div>
                <div className="card-subtitle">How we identify you on invoices and support</div>
              </div>
            </div>
            <ProfileSettingsForm profile={profile} />
          </div>

          <div className="card">
            <div className="card-header">
              <div>
                <div className="card-title">Password</div>
                <div className="card-subtitle">Use at least 8 characters</div>
              </div>
            </div>
            <PasswordForm />
          </div>

          <div className="card card-pad">
            <div className="card-title" style={{ marginBottom: 6 }}>
              Devices
            </div>
            <div className="hint" style={{ marginBottom: 12 }}>
              Sessions last 30 days. Signing out other devices keeps this browser signed in.
            </div>
            <SignOutOthersButton />
          </div>
        </div>

        <div className="stack" style={{ gap: 14 }}>
          <div className="card card-pad">
            <div className="card-title" style={{ marginBottom: 11 }}>
              Account details
            </div>
            <div className="kv-list">
              <div className="kv-row">
                <span className="kv-key">Email</span>
                <span className="kv-value">{profile.email}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Plan</span>
                <span className="kv-value">{planName(profile.plan)}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Role</span>
                <span className="kv-value">{profile.role}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Status</span>
                <span className="kv-value">{profile.status}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Member since</span>
                <span className="kv-value">{formatDate(profile.created_at)}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Account ID</span>
                <span className="kv-value mono" style={{ fontSize: 9.5 }}>
                  {profile.id.slice(0, 13)}…
                </span>
              </div>
            </div>
          </div>

          <div className="card card-pad">
            <div className="stat-icon accent" style={{ marginBottom: 11 }}>
              <ShieldCheck />
            </div>
            <div className="card-title">Your data, controlled</div>
            <div className="hint" style={{ marginTop: 5 }}>
              API keys are hashed and never displayed again. Request logs retain an IP hash,
              not your raw address. You can revoke access instantly from the API Keys page.
            </div>
            <Link href="/keys" className="btn btn-outline btn-sm" style={{ marginTop: 13 }}>
              Manage keys <ArrowUpRight />
            </Link>
          </div>

          <div className="card card-pad">
            <div className="card-title">Need help?</div>
            <div className="hint" style={{ marginTop: 5 }}>
              For account changes, billing questions or custom volume, contact the team.
            </div>
            <a
              href="mailto:support@shawonapi.com"
              className="btn btn-ghost btn-sm"
              style={{ marginTop: 13, paddingLeft: 0 }}
            >
              support@shawonapi.com <ArrowUpRight />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
