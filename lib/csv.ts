import "server-only";

function escapeCell(value: unknown) {
  if (value === null || value === undefined) return "";
  const string = String(value);
  if (/[",\n\r]/.test(string)) {
    return `"${string.replace(/"/g, '""')}"`;
  }
  return string;
}

export function toCsv(rows: Array<Record<string, unknown>>, headers?: string[]) {
  if (rows.length === 0) return (headers ?? []).join(",");
  const keys = headers ?? Object.keys(rows[0]);
  const lines = [keys.join(",")];
  for (const row of rows) {
    lines.push(keys.map((key) => escapeCell(row[key])).join(","));
  }
  return lines.join("\r\n");
}

export function csvResponse(filename: string, csv: string) {
  return new Response(`\ufeff${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
