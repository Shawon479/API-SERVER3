import Link from "next/link";
import { ArrowUpRight, Play } from "lucide-react";
import { getApiSettings, getPlatformSettings, requireUser } from "@/lib/auth";
import { API_CATALOG, canUseAdultApis } from "@/lib/catalog";
import { DocsView } from "@/components/docs-view";

export const dynamic = "force-dynamic";

export default async function DocsPage() {
  const profile = await requireUser();
  const [settings, platform] = await Promise.all([getApiSettings(), getPlatformSettings()]);
  const adultAllowed = canUseAdultApis(profile) && platform.adult_enabled;
  const enabledMap = new Map(settings.map((item) => [item.slug, item.enabled]));
  // 18+ endpoints stay listed for everyone, but render as locked when the
  // account has no permission — the docs describe the full catalog.
  const endpoints = API_CATALOG.map((endpoint) => ({
    ...endpoint,
    enabled: enabledMap.get(endpoint.slug) ?? true,
  }));
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://your-domain.com").replace(/\/$/, "");

  return (
    <div className="page" style={{ maxWidth: 1380 }}>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Developer documentation</div>
          <h1 className="page-title">Build with the gateway.</h1>
          <p className="page-subtitle">
            Everything you need to authenticate, call every endpoint and handle limits
            gracefully. No SDK required.
          </p>
        </div>
        <div className="page-actions">
          <span className="badge accent">v1 · stable</span>
          <Link href="/playground" className="btn btn-primary btn-sm">
            <Play /> Try in playground
          </Link>
          <Link href="/keys?create=1" className="btn btn-ghost btn-sm">
            Get a key <ArrowUpRight />
          </Link>
        </div>
      </div>

      <DocsView endpoints={endpoints} baseUrl={baseUrl} adultAllowed={adultAllowed} />
    </div>
  );
}
