import { rename, unlink } from "node:fs/promises";
import { join } from "node:path";
import { ArchiveAccessError, withArchiveWrite } from "./archive-access";
import { execute, withTransaction } from "./db";

const GIB = 1024 ** 3;
const MAX_ACCOUNT_BYTES = 8 * GIB;
const MAX_TOTAL_BYTES = 32 * GIB;
const MAX_ACCOUNT_FILES = 64;
const MAX_TOTAL_FILES = 1024;
export const UPLOAD_TIMEOUT_MS = 60 * 60 * 1000;
export const PENDING_UPLOAD_TTL_MS = 24 * 60 * 60 * 1000;

export async function reserveUpload(id: string, uploaderId: number, size: number): Promise<void> {
  await withTransaction(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(478240, 5)");
    const { rows: [usage] } = await client.query<{
      total_bytes: string; account_bytes: string; total_files: number; account_files: number;
    }>(`SELECT COALESCE(sum(size_bytes), 0) AS total_bytes,
                COALESCE(sum(size_bytes) FILTER (WHERE uploader_id = $1), 0) AS account_bytes,
                count(*)::int AS total_files,
                (count(*) FILTER (WHERE uploader_id = $1))::int AS account_files
           FROM archive_pending_uploads`, [uploaderId]);

    if (Number(usage.account_bytes) + size > MAX_ACCOUNT_BYTES || usage.account_files >= MAX_ACCOUNT_FILES) {
      throw new ArchiveAccessError(429, "Kuota unggahan sementara akun penuh. Simpan unggahan ke arsip atau coba lagi setelah unggahan kedaluwarsa.");
    }
    if (Number(usage.total_bytes) + size > MAX_TOTAL_BYTES || usage.total_files >= MAX_TOTAL_FILES) {
      throw new ArchiveAccessError(503, "Penyimpanan unggahan sementara sedang penuh. Coba lagi nanti.");
    }
    // The lease outlasts the stream timeout, including the lock wait at finalization.
    await client.query(
      `INSERT INTO archive_pending_uploads (id, uploader_id, size_bytes, expires_at)
       VALUES ($1, $2, $3, clock_timestamp() + INTERVAL '2 hours')`,
      [id, uploaderId, size],
    );
  });
}

export async function finishUpload(id: string, filename: string, temporaryPath: string, directory: string, size: number): Promise<number> {
  // Persist the destination first so cleanup can recover from an interrupted rename.
  const prepared = await execute(
    `UPDATE archive_pending_uploads SET filename = $2
      WHERE id = $1 AND filename IS NULL AND expires_at > clock_timestamp()`, [id, filename],
  );
  if (!prepared.rowCount) throw new ArchiveAccessError(409, "Waktu unggah berakhir. Silakan unggah kembali.");

  return withArchiveWrite(async (client) => {
    const { rows: [upload] } = await client.query(
      `SELECT id FROM archive_pending_uploads WHERE id = $1 AND expires_at > clock_timestamp() FOR UPDATE`, [id],
    );
    if (!upload) throw new ArchiveAccessError(409, "Waktu unggah berakhir. Silakan unggah kembali.");

    await rename(/* turbopackIgnore: true */ temporaryPath, /* turbopackIgnore: true */ join(directory, filename));
    const expiresAt = Date.now() + PENDING_UPLOAD_TTL_MS;
    await client.query(
      "UPDATE archive_pending_uploads SET ready = TRUE, size_bytes = $2, expires_at = $3 WHERE id = $1",
      [id, size, new Date(expiresAt)],
    );
    return expiresAt;
  });
}

export async function discardPartialUpload(id: string, temporaryPath: string): Promise<void> {
  await unlink(/* turbopackIgnore: true */ temporaryPath).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") throw error;
  });
  await execute("DELETE FROM archive_pending_uploads WHERE id = $1 AND filename IS NULL", [id]);
}
