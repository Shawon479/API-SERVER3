import { getCurrentProfile } from "@/lib/auth";
import { all } from "@/lib/db";
import { csvResponse, toCsv } from "@/lib/csv";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "admin") {
    return new Response("Unauthorized", { status: 401 });
  }

  const rows = all(
    "select id, email, full_name, company, billing_email, role, plan, status, daily_limit, rate_limit_per_min, created_at, last_seen_at from profiles order by created_at desc",
  );

  const csv = toCsv(
    rows.map((row) => ({
      id: row.id,
      email: row.email,
      full_name: row.full_name ?? "",
      company: row.company ?? "",
      billing_email: row.billing_email ?? "",
      role: row.role,
      plan: row.plan,
      status: row.status,
      daily_limit: row.daily_limit,
      rate_limit_per_min: row.rate_limit_per_min,
      created_at: row.created_at,
      last_seen_at: row.last_seen_at ?? "",
    })),
    [
      "id",
      "email",
      "full_name",
      "company",
      "billing_email",
      "role",
      "plan",
      "status",
      "daily_limit",
      "rate_limit_per_min",
      "created_at",
      "last_seen_at",
    ],
  );

  return csvResponse(`shawon-api-users-${new Date().toISOString().slice(0, 10)}.csv`, csv);
}
