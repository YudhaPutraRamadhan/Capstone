import { execute } from "@/lib/db";
import { logEvent } from "@/lib/structured-log.cjs";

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
    | "DELETE_USER"
    | "UPDATE_FEEDBACK"
    | "GUEST_ACCESS";
  entityType: "PROJECT" | "USER" | "AUTH" | "FEEDBACK" | "GUEST_BOOK" | "REPORT";
  entityId?: string | number | null;
  description: string;
  ipAddress?: string | null;
}

/**
 * Mencatat aktivitas pengguna ke tabel `activity_logs` (Audit Trail).
 * Berjalan secara aman tanpa melempar exception agar alur kerja utama tidak terputus.
 */
export async function logActivity(params: LogActivityParams): Promise<void> {
  try {
    const text = `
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
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    `;

    const values = [
      params.userId ?? null,
      params.userName,
      params.userRole,
      params.divisionName ?? null,
      params.action,
      params.entityType,
      params.entityId ? String(params.entityId) : null,
      params.description,
      params.ipAddress ?? null,
    ];

    await execute(text, values);
  } catch (err) {
    // Non-blocking error logging
    logEvent("error", "audit_write_failed", { errorCode: (err as { code?: string }).code || "UNKNOWN" });
  }
}
