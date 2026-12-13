"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Boxes,
  CreditCard,
  FileBarChart,
  Gauge,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Play,
  ScrollText,
  Settings,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { percent } from "@/lib/utils";
import { planName } from "@/lib/catalog";

type ShellProfile = {
  full_name: string | null;
  email: string;
  role: string;
  plan: string;
  status: string;
  daily_limit: number;
};

const userNav = [
  {
    label: "Workspace",
    items: [
      { href: "/dashboard", label: "Overview", icon: LayoutDashboard, exact: true },
      { href: "/playground", label: "Playground", icon: Play },
      { href: "/keys", label: "API Keys", icon: KeyRound },
      { href: "/usage", label: "Usage", icon: Activity },
      { href: "/docs", label: "Docs", icon: BookOpen },
    ],
  },
  {
    label: "Account",
    items: [
      { href: "/billing", label: "Billing", icon: CreditCard },
      { href: "/settings", label: "Settings", icon: Settings },
    ],
  },
];

const adminNav = [
  {
    label: "Control",
    items: [
      { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
      { href: "/admin/users", label: "Users", icon: Users },
      { href: "/admin/apis", label: "APIs", icon: Boxes },
      { href: "/admin/logs", label: "Request logs", icon: ScrollText },
      { href: "/admin/reports", label: "Reports", icon: FileBarChart },
    ],
  },
  {
    label: "Revenue",
    items: [{ href: "/admin/billing", label: "Billing", icon: BarChart3 }],
  },
  {
    label: "Platform",
    items: [
      { href: "/admin/settings", label: "Controls", icon: Settings },
      { href: "/dashboard", label: "User dashboard", icon: ArrowUpRight },
    ],
  },
];

export function AppShell({
  profile,
  quotaUsed = 0,
  keyCount = 0,
  activeApis = 0,
  variant = "user",
  children,
}: {
  profile: ShellProfile;
  quotaUsed?: number;
  keyCount?: number;
  activeApis?: number;
  variant?: "user" | "admin";
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const isAdmin = variant === "admin";
  const groups = isAdmin ? adminNav : userNav;
  const usage = percent(quotaUsed, profile.daily_limit || 1);
  const displayName = profile.full_name || profile.email.split("@")[0];
  const initialsText = displayName.slice(0, 2).toUpperCase();

  function isActive(href: string, exact?: boolean) {
    if (exact) return pathname === href;
    if (href === "/admin") return pathname === "/admin";
    if (href === "/dashboard") return pathname === "/dashboard";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <div className="shell">
      {open && <button className="sidebar-backdrop" onClick={() => setOpen(false)} aria-label="Close navigation" />}

      <aside className={`sidebar${open ? " open" : ""}`}>
        <div className="sidebar-inner">
          <div className="sidebar-top">
            <Logo href={isAdmin ? "/admin" : "/dashboard"} />
            {isAdmin ? (
              <span className="admin-badge">
                <ShieldCheck /> Admin
              </span>
            ) : (
              <span className="badge">{planName(profile.plan)}</span>
            )}
          </div>

          {groups.map((group) => (
            <div className="nav-group" key={group.label}>
              <div className="nav-label">{group.label}</div>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`nav-link${isActive(item.href, item.exact) ? " active" : ""}`}
                    onClick={() => setOpen(false)}
                  >
                    <Icon />
                    {item.label}
                    {!isAdmin && item.href === "/keys" && keyCount > 0 && (
                      <span className="nav-count">{keyCount}</span>
                    )}
                    {!isAdmin && item.href === "/docs" && activeApis > 0 && (
                      <span className="nav-count">{activeApis}</span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}

          <div className="sidebar-spacer" />

          {isAdmin ? (
            <div className="sidebar-plan">
              <div className="sidebar-plan-top">
                <div>
                  <div className="sidebar-plan-title">Platform online</div>
                  <div className="sidebar-plan-meta">All systems operational</div>
                </div>
                <span className="badge accent">
                  <span className="badge-dot" /> Live
                </span>
              </div>
              <div className="mini-bar">
                <span style={{ width: "100%" }} />
              </div>
              <div className="sidebar-plan-meta" style={{ marginTop: 7 }}>
                Global controls active
              </div>
            </div>
          ) : (
            <div className="sidebar-plan">
              <div className="sidebar-plan-top">
                <div>
                  <div className="sidebar-plan-title">{planName(profile.plan)} plan</div>
                  <div className="sidebar-plan-meta">
                    {quotaUsed.toLocaleString()} / {profile.daily_limit.toLocaleString()} today
                  </div>
                </div>
                <Gauge size={14} className="muted" />
              </div>
              <div className={`mini-bar${usage >= 100 ? " warn" : ""}`}>
                <span style={{ width: `${Math.min(usage, 100)}%` }} />
              </div>
              <div className="sidebar-plan-meta" style={{ marginTop: 7 }}>
                Resets at 00:00 UTC
              </div>
            </div>
          )}

          <div className="sidebar-user">
            <span className="avatar">{initialsText}</span>
            <div className="sidebar-user-meta">
              <div className="sidebar-user-name">{displayName}</div>
              <div className="sidebar-user-email">{profile.email}</div>
            </div>
            <SignOutButton />
          </div>
        </div>
      </aside>

      <div className="main">
        <div className="mobile-topbar">
          <Logo href={isAdmin ? "/admin" : "/dashboard"} />
          <div className="inline">
            {isAdmin && (
              <span className="admin-badge">
                <ShieldCheck /> Admin
              </span>
            )}
            <button className="mobile-menu-btn" onClick={() => setOpen(true)} aria-label="Open navigation">
              <Menu />
            </button>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}

function SignOutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function signOut() {
    setLoading(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.replace("/");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      onClick={signOut}
      disabled={loading}
      className="copy-btn"
      title="Sign out"
      aria-label="Sign out"
    >
      <LogOut />
    </button>
  );
}
