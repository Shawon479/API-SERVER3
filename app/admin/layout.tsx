import { requireAdmin } from "@/lib/auth";
import { get } from "@/lib/db";
import { AppShell } from "@/components/app-shell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requireAdmin();
  const activeApis =
    get<{ c: number }>("select count(*) as c from api_settings where enabled = 1")?.c ?? 7;

  return (
    <AppShell profile={profile} activeApis={activeApis} variant="admin">
      {children}
    </AppShell>
  );
}
