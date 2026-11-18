import { Pool } from "pg";
import { pgConnectionOptions } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let pool: Pool | undefined;
let pending: Promise<boolean> | undefined;

async function databaseReady(): Promise<boolean> {
  try {
    // Monitoring cannot occupy the application's ten business connections.
    pool ??= new Pool({
      ...pgConnectionOptions(),
      max: 1,
      connectionTimeoutMillis: 1500,
      idleTimeoutMillis: 10000,
      query_timeout: 1500,
      statement_timeout: 1500,
      application_name: "dpupkp-health",
    }).on("error", () => {
      // An idle connection may be lost while PostgreSQL restarts. The next
      // probe reconnects; do not expose connection strings or driver errors.
    });
    await pool.query("SELECT 1");
    return true;
  } catch {
    return false;
  }
}

export async function GET() {
  // Concurrent probes share only the running query, never a cached result.
  pending ??= databaseReady().finally(() => { pending = undefined; });
  const ready = await pending;
  return Response.json({
    status: ready ? "ok" : "error",
    checks: { app: "ok", database: ready ? "ok" : "error" },
  }, {
    status: ready ? 200 : 503,
    headers: { "Cache-Control": "no-store, max-age=0", "X-Content-Type-Options": "nosniff" },
  });
}
