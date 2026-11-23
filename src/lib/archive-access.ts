import { getPgPool } from "@/lib/db";
import type { PoolClient } from "pg";
import { canArchive, isArchiveAdministrator, isArchiveStaff, type ArchiveAction, type ArchiveActor, type ArchiveTarget } from "./archive-authorization";

export class ArchiveAccessError extends Error {
  constructor(public readonly status: number, message: string) { super(message); }
}

export function requireArchiveAccess(actor: ArchiveActor, action: ArchiveAction, target?: ArchiveTarget): asserts actor is NonNullable<ArchiveActor> {
  if (canArchive(actor, action, target)) return;
  if (!actor) throw new ArchiveAccessError(401, "Silakan masuk terlebih dahulu.");
  if (!isArchiveStaff(actor)) throw new ArchiveAccessError(403, "Akses arsip internal hanya untuk staf kedinasan.");
  if (target?.is_deleted && !isArchiveAdministrator(actor)) throw new ArchiveAccessError(404, "Arsip tidak ditemukan atau telah dihapus.");
  if (target?.is_deleted && action === "edit") throw new ArchiveAccessError(409, "Pulihkan arsip dari kotak sampah sebelum mengeditnya.");
  throw new ArchiveAccessError(403, "Anda tidak memiliki izin untuk operasi arsip ini.");
}

/** Shares the existing attachment/backup lock; authorization and writes see one stable archive state. */
export async function withArchiveWrite<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPgPool().connect();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL lock_timeout = '5min'");
    await client.query("SELECT pg_advisory_xact_lock(478240, 2)");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) { await client.query("ROLLBACK").catch(() => {}); throw error; }
  finally { client.release(); }
}
