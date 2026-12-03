import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import type { PoolClient } from "pg";
import { execute, query } from "./db";
import { requireSessionSecret } from "./sessionSecret.cjs";

const SUBMISSION_LIMIT = 10;
const WINDOW_SECONDS = 10 * 60;

function sourceKey(headers: Headers): string {
  // IIS and Nginx replace this header with the connection address. The Node listener is local only.
  const address = headers.get("x-real-ip")?.trim().toLowerCase() ?? "";
  return createHmac("sha256", requireSessionSecret())
    .update("guest-submission-v1:")
    .update(isIP(address) ? address : "direct")
    .digest("hex");
}

export async function reserveGuestSubmission(client: PoolClient, headers: Headers) {
  const key = sourceKey(headers);
  const { rows: [reservation] } = await client.query<{ submissions: number }>(
    `INSERT INTO guest_visit_windows (source_key, submissions, expires_at)
     VALUES ($1, 1, statement_timestamp() + make_interval(secs => $2))
     ON CONFLICT (source_key) DO UPDATE SET
       submissions = CASE WHEN guest_visit_windows.expires_at <= statement_timestamp()
                          THEN 1 ELSE guest_visit_windows.submissions + 1 END,
       expires_at = CASE WHEN guest_visit_windows.expires_at <= statement_timestamp()
                         THEN EXCLUDED.expires_at ELSE guest_visit_windows.expires_at END
     WHERE guest_visit_windows.expires_at <= statement_timestamp()
        OR guest_visit_windows.submissions < $3
     RETURNING submissions`,
    [key, WINDOW_SECONDS, SUBMISSION_LIMIT],
  );
  if (reservation) return { allowed: true, countedVisit: reservation.submissions === 1 } as const;

  const { rows: [window] } = await client.query<{ retry_after: number }>(
    `SELECT greatest(1, ceil(extract(epoch FROM expires_at - statement_timestamp())))::int AS retry_after
       FROM guest_visit_windows WHERE source_key = $1`,
    [key],
  );
  return { allowed: false, retryAfter: window?.retry_after ?? 1 } as const;
}

export async function pruneExpiredGuestVisitWindows(): Promise<void> {
  await execute(`
    WITH expired AS (
      SELECT source_key FROM guest_visit_windows WHERE expires_at <= statement_timestamp()
      ORDER BY expires_at LIMIT 500 FOR UPDATE SKIP LOCKED
    )
    DELETE FROM guest_visit_windows USING expired WHERE guest_visit_windows.source_key = expired.source_key
  `);
}

export async function getGuestVisitStats() {
  const months = await query<{ month_label: string; total_akses: string }>(`
    SELECT to_char(month.started_at, 'Mon YYYY') AS month_label, count(*) AS total_akses
      FROM guest_books
     CROSS JOIN LATERAL (SELECT date_trunc('month', created_at AT TIME ZONE 'Asia/Jakarta') AS started_at) month
     WHERE counted_visit AND created_at >= now() - INTERVAL '1 year'
     GROUP BY month.started_at
     ORDER BY month.started_at
  `);
  const trend = months.map(({ month_label, total_akses }) => ({
    month_label, total_akses: Number(total_akses), unique_visitors: null,
  }));
  return {
    total_kunjungan_tahunan: trend.reduce((total, month) => total + month.total_akses, 0),
    pengunjung_unik_tahunan: null,
    tren_kunjungan_tahunan: trend,
  };
}
