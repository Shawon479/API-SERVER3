import { requireUser } from "@/lib/auth";
import { countActiveKeys, get, todayUtc } from "@/lib/db";
import { AppShell } from "@/components/app-shell";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requireUser();
  const today = todayUtc();

  const quotaRes = get<{ request_count: number }>(
    "select request_count from quota_counters where user_id = ? and day = ?",
    profile.id,
    today,
  );
  const activeKeys = countActiveKeys(profile.id);
  const activeApis =
    get<{ c: number }>("select count(*) as c from api_settings where enabled = 1")?.c ?? 7;

  return (
    <AppShell
      profile={profile}
      quotaUsed={quotaRes?.request_count ?? 0}
      keyCount={activeKeys}
      activeApis={activeApis}
    >
      {children}
    </AppShell>
  );
}
