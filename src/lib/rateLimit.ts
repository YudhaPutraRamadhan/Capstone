import { createHash, randomUUID } from "node:crypto";
import { execute, queryOne } from "@/lib/db";

function hashKey(key: string): string {
  return createHash("sha256").update(`dpupkp-auth-v1:${key}`).digest("hex");
}

/** Five attempts; the fifth reserves a ten-minute block. DB time is authoritative. */
export async function beginLoginAttempt(key: string) {
  const keyHash = hashKey(key);
  const token = randomUUID();
  // Bounded cleanup survives restarts; concurrent workers skip locked rows.
  await execute(`WITH expired AS (
    SELECT key_hash FROM auth_rate_limits WHERE expires_at <= statement_timestamp()
    ORDER BY expires_at LIMIT 100 FOR UPDATE SKIP LOCKED
  ) DELETE FROM auth_rate_limits USING expired WHERE auth_rate_limits.key_hash = expired.key_hash`);

  const reservation = await queryOne<{ attempts: number; retry_ms: number }>(`
    INSERT INTO auth_rate_limits (key_hash, attempts, blocked_until, expires_at, attempt_token)
    VALUES ($1, 1, '-infinity', statement_timestamp() + interval '20 minutes', $2)
    ON CONFLICT (key_hash) DO UPDATE SET
      attempts = CASE
        WHEN auth_rate_limits.expires_at <= statement_timestamp()
          OR auth_rate_limits.blocked_until > '-infinity'::timestamptz THEN 1
        ELSE auth_rate_limits.attempts + 1 END,
      blocked_until = CASE
        WHEN auth_rate_limits.expires_at <= statement_timestamp()
          OR auth_rate_limits.blocked_until > '-infinity'::timestamptz THEN '-infinity'::timestamptz
        WHEN auth_rate_limits.attempts >= 4 THEN statement_timestamp() + interval '10 minutes'
        ELSE '-infinity'::timestamptz END,
      expires_at = statement_timestamp() + interval '20 minutes',
      attempt_token = EXCLUDED.attempt_token
    WHERE auth_rate_limits.blocked_until <= statement_timestamp()
    RETURNING attempts,
      CASE WHEN blocked_until > statement_timestamp()
        THEN ceil(extract(epoch FROM (blocked_until - statement_timestamp())) * 1000)::integer
        ELSE 0 END AS retry_ms
  `, [keyHash, token]);

  if (reservation) return { allowed: true, token, retryAfterMs: reservation.retry_ms };
  const blocked = await queryOne<{ retry_ms: number }>(`
    SELECT greatest(0, ceil(extract(epoch FROM (blocked_until - statement_timestamp())) * 1000))::integer AS retry_ms
    FROM auth_rate_limits WHERE key_hash = $1
  `, [keyHash]);
  // A concurrent success may have cleared the row. This request was denied
  // atomically and must retry instead of bypassing the reservation.
  return { allowed: false, token: "", retryAfterMs: Math.max(1000, blocked?.retry_ms ?? 1000) };
}

/** A success cannot erase a newer concurrent attempt's counter. */
export async function resetLoginAttempts(key: string, token: string): Promise<void> {
  await execute("DELETE FROM auth_rate_limits WHERE key_hash = $1 AND attempt_token = $2", [hashKey(key), token]);
}
