import { getCurrentProfile } from "@/lib/auth";
import { getAdminLogs } from "@/lib/data";
import { csvResponse, toCsv } from "@/lib/csv";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "admin") {
    return new Response("Unauthorized", { status: 401 });
  }

  const params = new URL(request.url).searchParams;
  const data = await getAdminLogs({
    page: 1,
    perPage: 5000,
    search: params.get("search") ?? undefined,
    endpoint: params.get("endpoint") ?? undefined,
    status: params.get("status") ?? undefined,
    from: params.get("from") ?? undefined,
    to: params.get("to") ?? undefined,
  });

  const csv = toCsv(
    data.logs.map((log) => ({
      request_id: log.request_id,
      user: data.profileMap.get(log.user_id)?.email ?? log.user_id,
      key: data.keyMap.get(log.key_id ?? "")?.name ?? "",
      endpoint: log.endpoint,
      method: log.method,
      status: log.status_code,
      latency_ms: log.latency_ms,
      error_code: log.error_code ?? "",
      ip_hash: log.ip_hash ?? "",
      user_agent: log.user_agent ?? "",
      created_at: log.created_at,
    })),
    [
      "request_id",
      "user",
      "key",
      "endpoint",
      "method",
      "status",
      "latency_ms",
      "error_code",
      "ip_hash",
      "user_agent",
      "created_at",
    ],
  );

  return csvResponse(`shawon-api-logs-${new Date().toISOString().slice(0, 10)}.csv`, csv);
}
