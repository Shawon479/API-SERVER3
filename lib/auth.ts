import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";

import {
  all,
  getSubscriptionByUser,
  mapApiSetting,
  readPlatformSettings,
} from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import type {
  ApiSetting,
  PlatformSettings,
  Profile,
  Subscription,
} from "@/lib/types";
import { API_CATALOG, PLANS } from "@/lib/catalog";

/**
 * Resolve the signed-in user from the app's own session cookie.
 * Authentication is fully self-hosted: passwords and sessions live in SQLite.
 */
export const getCurrentProfile = cache(async (): Promise<Profile | null> => {
  try {
    return await getSessionUser();
  } catch {
    return null;
  }
});

export async function requireUser() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/auth");
  return profile;
}

export async function requireAdmin() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/auth?next=/admin");
  if (profile.role !== "admin") redirect("/dashboard");
  return profile;
}

export const getPlatformSettings = cache(async (): Promise<PlatformSettings> => {
  return readPlatformSettings();
});

export const getApiSettings = cache(async (): Promise<ApiSetting[]> => {
  try {
    const rows = all("select * from api_settings order by display_order");
    if (rows.length) return rows.map(mapApiSetting);
  } catch {
    // fall through to static catalog
  }

  return API_CATALOG.map((endpoint, index) => ({
    slug: endpoint.slug,
    name: endpoint.name,
    category: endpoint.category,
    description: endpoint.description,
    enabled: true,
    per_minute_limit: 60,
    display_order: index + 1,
    updated_at: new Date(0).toISOString(),
  }));
});

export const getSubscription = cache(
  async (userId: string): Promise<Subscription | null> => {
    return getSubscriptionByUser(userId);
  },
);

export function planDetails(planId: string) {
  return (
    PLANS.find((plan) => plan.id === planId) ??
    PLANS.find((plan) => plan.id === "free")!
  );
}
