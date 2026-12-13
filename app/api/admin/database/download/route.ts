import { readFile } from "node:fs/promises";
import { getCurrentProfile } from "@/lib/auth";
import { db, getSqlitePath } from "@/lib/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Download the local SQLite database.
 *
 * Admin only. The WAL is checkpointed first so the single .db file always
 * contains every committed write, even data still sitting in the write-ahead
 * log.
 */
export async function GET() {
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "admin") {
    return new Response("Unauthorized", { status: 401 });
  }

  try {
    // Fold the write-ahead log into the main database file before reading.
    db.exec("pragma wal_checkpoint(TRUNCATE)");

    const file = await readFile(getSqlitePath());
    const date = new Date().toISOString().slice(0, 10);

    return new Response(new Uint8Array(file), {
      headers: {
        "Content-Type": "application/x-sqlite3",
        "Content-Disposition": `attachment; filename="shawon-db-${date}.db"`,
        "Content-Length": String(file.byteLength),
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return new Response("Could not read the database file.", { status: 500 });
  }
}
