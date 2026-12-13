import Link from "next/link";
import { ArrowUpRight, BookOpen } from "lucide-react";
import { getApiKeys } from "@/lib/data";
import { requireUser } from "@/lib/auth";
import { KeyManager } from "@/components/key-manager";

export const dynamic = "force-dynamic";

export default async function KeysPage({
  searchParams,
}: {
  searchParams: Promise<{ create?: string }>;
}) {
  const profile = await requireUser();
  const [keys, params] = await Promise.all([getApiKeys(profile.id), searchParams]);

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Credentials</div>
          <h1 className="page-title">API keys</h1>
          <p className="page-subtitle">
            Generate keys for your apps, servers and experiments. Every key shares this
            account&apos;s daily limit.
          </p>
        </div>
        <div className="page-actions">
          <Link href="/docs" className="btn btn-outline btn-sm">
            <BookOpen /> Authentication guide
          </Link>
          <Link href="/playground" className="btn btn-ghost btn-sm">
            Playground <ArrowUpRight />
          </Link>
        </div>
      </div>

      <KeyManager
        initialKeys={keys}
        openCreate={params.create === "1"}
        dailyLimit={profile.daily_limit}
      />
    </div>
  );
}
