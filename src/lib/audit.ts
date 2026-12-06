import type { PoolClient } from "pg";
import { getPgPool } from "@/lib/db";
import { logEvent } from "@/lib/structured-log.cjs";
import type { SessionUser } from "@/types";

export interface LogActivityParams {
  userId?: number | null;
  userName: string;
  userRole: string;
  divisionName?: string | null;
  action:
    | "LOGIN"
    | "LOGOUT"
    | "CREATE_PROJECT"
    | "UPDATE_PROJECT"
    | "DELETE_PROJECT"
    | "PERMANENT_DELETE_PROJECT"
    | "RESTORE_PROJECT"
    | "EXPORT_CSV"
    | "EXPORT_XLSX"
    | "CREATE_USER"
    | "UPDATE_USER"
    | "RESET_USER_PASSWORD"
    | "DELETE_USER"
    | "UPDATE_FEEDBACK"
    | "DELETE_FEEDBACK"
    | "CREATE_PROJECT_NEWS"
    | "UPDATE_PROJECT_NEWS"
    | "DELETE_PROJECT_NEWS"
    | "GUEST_ACCESS";
  entityType: "PROJECT" | "USER" | "AUTH" | "FEEDBACK" | "GUEST_BOOK" | "REPORT" | "PROJECT_NEWS";
  entityId?: string | number | null;
  description: string;
  ipAddress?: string | null;
}

/** Writes with the caller's connection so the event can commit with the mutation. */
export async function writeActivity(db: Pick<PoolClient, "query">, params: LogActivityParams): Promise<void> {
  await db.query(`
      INSERT INTO activity_logs (
        user_id,
        user_name,
        user_role,
        division_name,
        action,
        entity_type,
        entity_id,
        description,
        ip_address
      ) VALUES ($1, LEFT($2, 150), LEFT($3, 100), LEFT($4, 150), $5, $6, $7, $8, LEFT($9, 50))
    `, [params.userId ?? null, params.userName, params.userRole, params.divisionName ?? null,
    params.action, params.entityType, params.entityId == null ? null : String(params.entityId),
    params.description, params.ipAddress ?? null]);
}

export function writeActorActivity(client: PoolClient, actor: SessionUser,
  event: Pick<LogActivityParams, "action" | "entityType" | "entityId" | "description">): Promise<void> {
  return writeActivity(client, { ...event, userId: actor.id, userName: actor.name, userRole: actor.role_name,
    divisionName: actor.division_name });
}

/** Records activity that does not need to commit with another operation. */
export async function logActivity(params: LogActivityParams): Promise<void> {
  try {
    await writeActivity(getPgPool(), params);
  } catch (err) {
    // Non-blocking error logging
    logEvent("error", "audit_write_failed", { errorCode: (err as { code?: string }).code || "UNKNOWN" });
  }
}
