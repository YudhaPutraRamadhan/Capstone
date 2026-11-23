import type { PoolClient } from "pg";
import path from "node:path";
import { getPgPool } from "./db";
import { ArchiveAccessError } from "./archive-access";
import { ARCHIVE_FILE_FIELDS, canArchive, type ArchiveActor, type ArchiveFileField } from "./archive-authorization";
import { readUploadReceipt } from "./upload-receipt";
import { getAllowedExtensionsForDocType } from "./utils";

type Database = Pick<PoolClient, "query">;
interface Reference { id: number; division_id: number; is_deleted: boolean; filename: string }

export function attachmentFilename(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 500) return null;
  const filename = value.replace(/^\/docs\//, "");
  return /^[A-Za-z0-9][A-Za-z0-9._-]*\.[A-Za-z0-9]+$/.test(filename) && !filename.startsWith(".upload-") ? filename : null;
}

async function references(filename: string, db: Database) {
  return (await db.query<Reference>(`SELECT p.id, p.division_id, p.is_deleted, f.name AS filename
    FROM project_data p CROSS JOIN LATERAL archive_attachment_names(p) AS f(name)
    WHERE lower(f.name) = lower($1) ORDER BY p.id`, [filename])).rows;
}

async function retired(filename: string, db: Database): Promise<boolean> {
  return (await db.query("SELECT 1 FROM archive_file_cleanup WHERE lower(filename) = lower($1) AND retired_at IS NOT NULL LIMIT 1", [filename])).rowCount !== 0;
}

export async function authorizeDocument(actor: ArchiveActor, filename: string, receipt?: unknown): Promise<string> {
  if (!actor) throw new ArchiveAccessError(401, "Silakan masuk terlebih dahulu.");
  if (!canArchive(actor, "view")) throw new ArchiveAccessError(403, "Akses dokumen hanya untuk staf kedinasan.");
  const db = getPgPool();
  if (await retired(filename, db)) throw new ArchiveAccessError(404, "Berkas tidak ditemukan.");
  const bound = await references(filename, db);
  if (bound.length) {
    const accessible = bound.find((project) => canArchive(actor, "download", project));
    if (!accessible) throw new ArchiveAccessError(bound.every((project) => project.is_deleted) ? 404 : 403, "Dokumen tidak tersedia untuk akun ini.");
    return accessible.filename;
  }
  const pending = readUploadReceipt(receipt, actor, filename);
  if (!pending) throw new ArchiveAccessError(404, "Berkas tidak ditemukan atau belum terhubung ke arsip.");
  return pending.filename;
}

/** Validate on the same locked transaction as the archive mutation; callers cannot attach another division's file by posting its URL. */
export async function authorizeAttachments(
  actor: ArchiveActor, files: Record<ArchiveFileField, unknown>, receiptValues: unknown, db: Database,
): Promise<Record<ArchiveFileField, string | null>> {
  const receipts = receiptValues && typeof receiptValues === "object" && !Array.isArray(receiptValues)
    ? receiptValues as Record<string, unknown> : {};
  const result = {} as Record<ArchiveFileField, string | null>;
  const authorized = new Map<string, string>();
  for (const field of ARCHIVE_FILE_FIELDS) {
    const value = files[field];
    if (value === null || value === undefined || value === "") { result[field] = null; continue; }
    const filename = attachmentFilename(value);
    if (!filename || !getAllowedExtensionsForDocType(field.slice(5)).includes(path.extname(filename).toLowerCase())) {
      throw new ArchiveAccessError(400, "Referensi atau format lampiran tidak valid.");
    }
    let canonical = authorized.get(filename.toLowerCase());
    if (!canonical) {
      if (await retired(filename, db)) throw new ArchiveAccessError(409, "Lampiran telah dihapus. Unggah kembali berkas tersebut.");
      const bound = await references(filename, db);
      if (bound.length) {
        const accessible = bound.find((project) => canArchive(actor, "download", project));
        if (!accessible) throw new ArchiveAccessError(403, "Anda tidak memiliki izin untuk memakai lampiran ini.");
        canonical = accessible.filename;
      } else {
        const pending = readUploadReceipt(receipts[field], actor, filename);
        if (!pending) throw new ArchiveAccessError(403, "Unggah lampiran melalui akun Anda sebelum menautkannya ke arsip.");
        canonical = pending.filename;
      }
      authorized.set(filename.toLowerCase(), canonical);
    }
    result[field] = `/docs/${canonical}`;
  }
  return result;
}
