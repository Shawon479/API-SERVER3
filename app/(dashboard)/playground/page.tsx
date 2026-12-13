import Link from "next/link";
import { BookOpen, ShieldCheck } from "lucide-react";
import { requireUser, getApiSettings, getPlatformSettings } from "@/lib/auth";
import { getApiKeys } from "@/lib/data";
import { API_CATALOG, canUseAdultApis } from "@/lib/catalog";
import { Playground } from "@/components/playground";

export const dynamic = "force-dynamic";

export default async function PlaygroundPage({
  searchParams,
}: {
  searchParams: Promise<{ endpoint?: string }>;
}) {
  const profile = await requireUser();
  const [settings, keys, params, platform] = await Promise.all([
    getApiSettings(),
    getApiKeys(profile.id),
    searchParams,
    getPlatformSettings(),
  ]);

  const enabledMap = new Map(settings.map((item) => [item.slug, item.enabled]));
  const endpoints = API_CATALOG.map((endpoint) => ({
    ...endpoint,
    enabled: enabledMap.get(endpoint.slug) ?? true,
  }));

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <div className="page-eyebrow">API playground</div>
          <h1 className="page-title">Test before you ship.</h1>
          <p className="page-subtitle">
            Send a real request through the gateway, inspect the response and copy the
            exact cURL for your stack.
          </p>
        </div>
        <div className="page-actions">
          <span className="badge accent">
            <ShieldCheck /> Key never exposed to upstream
          </span>
          <Link href="/docs" className="btn btn-outline btn-sm">
            <BookOpen /> Full reference
          </Link>
        </div>
      </div>

      <Playground
        endpoints={endpoints}
        initialSlug={params.endpoint}
        keyCount={keys.filter((key) => !key.revoked_at).length}
        adultAllowed={canUseAdultApis(profile)}
        adultEnabled={platform.adult_enabled}
      />
    </div>
  );
}
