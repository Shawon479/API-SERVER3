import { getCurrentProfile } from "@/lib/auth";
import { getAdminReports } from "@/lib/data";
import { API_MAP } from "@/lib/catalog";
import { csvResponse, toCsv } from "@/lib/csv";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "admin") {
    return new Response("Unauthorized", { status: 401 });
  }

  const report = await getAdminReports();
  const summary = [
    {
      metric: "Requests this week",
      value: report.current.requests,
    },
    { metric: "Prior week requests", value: report.current.priorRequests },
    { metric: "Change percent", value: report.current.delta },
    { metric: "Success rate", value: `${report.current.successRate}%` },
    { metric: "Average latency (ms)", value: report.current.avgLatency },
    { metric: "New users", value: report.current.newUsers },
    { metric: "Revenue collected (cents)", value: report.current.revenue },
  ];
  const endpointRows = report.current.topEndpoints.map((endpoint) => ({
    endpoint: endpoint.endpoint,
    api_name: API_MAP[endpoint.endpoint]?.name ?? endpoint.endpoint,
    requests: endpoint.requests,
    errors: endpoint.errors,
    latency_ms: endpoint.latency,
  }));
  const userRows = report.current.topUsers.map((user) => ({
    email: user.email,
    plan: user.plan,
    requests: user.requests,
    errors: user.errors,
  }));
  const weekRows = report.weeks.map((week) => ({
    week: week.week,
    requests: week.requests,
    errors: week.errors,
    latency_ms: week.latency,
  }));

  const csv = [
    "WEEKLY SUMMARY",
    toCsv(summary, ["metric", "value"]),
    "",
    "WEEKLY TREND",
    toCsv(weekRows, ["week", "requests", "errors", "latency_ms"]),
    "",
    "ENDPOINT MIX",
    toCsv(endpointRows, ["endpoint", "api_name", "requests", "errors", "latency_ms"]),
    "",
    "TOP USERS",
    toCsv(userRows, ["email", "plan", "requests", "errors"]),
  ].join("\r\n");

  return csvResponse(`shawon-api-weekly-report-${new Date().toISOString().slice(0, 10)}.csv`, csv);
}
