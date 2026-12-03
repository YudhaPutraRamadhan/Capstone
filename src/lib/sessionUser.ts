import { queryOne } from "@/lib/db";
import type { VerifiedSession } from "@/lib/session";
import type { SessionUser } from "@/types";

export async function getSessionUser(session: VerifiedSession | null): Promise<SessionUser | null> {
  if (!session || session.must_change_password) return null;

  return queryOne<SessionUser>(
    `SELECT u.id, u.name, u.username, u.role_id, r.role_name, u.division_id,
            d.division_name, d.code AS division_code
       FROM users u
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN divisions d ON d.id = u.division_id
      WHERE u.id = $1 AND u.password_version = $2 AND NOT u.must_change_password
        AND NOT EXISTS (SELECT 1 FROM auth_session_revocations WHERE token_hash = $3)`,
    [session.id, session.password_version, session.tokenHash],
  );
}
