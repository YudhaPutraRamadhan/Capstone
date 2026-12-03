import type { PoolClient } from "pg";
import path from "node:path";
import { getPgPool } from "./db";
import { ArchiveAccessError } from "./archive-access";
import { ARCHIVE_FILE_FIELDS, canArchive, isArchiveAdministrator, type ArchiveActor, type ArchiveFileField } from "./archive-authorization";
import { readUploadReceipt } from "./upload-receipt";
import { getUploadDirectory, hasStoredUpload } from "./upload-storage";
import { getAllowedExtensionsForDocType } from "./utils";

type Database = Pick<PoolClient, "query">;
interface Reference { id: number; division_id: number; is_deleted: boolean; filename: string }

const REQUIRED_STAFF_ATTACHMENTS = [
  { field: "file_spk", label: "SPK" },
  { field: "file_spmk", label: "SPMK" },
  { field: "file_ba", label: "Berita Acara" },
] as const;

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

const READY_UPLOAD = "filename = $1 AND uploader_id = $2 AND ready AND expires_at > clock_timestamp()";

function authorizedReference(actor: ArchiveActor, bound: Reference[]): string | null {
  if (!bound.length) return null;
  const accessible = bound.find((project) => canArchive(actor, "download", project));
  if (!accessible) throw new ArchiveAccessError(bound.every((project) => project.is_deleted) ? 404 : 403, "Dokumen tidak tersedia untuk akun ini.");
  return accessible.filename;
}

export async function authorizeDocument(actor: ArchiveActor, filename: string, receipt?: unknown): Promise<string> {
  if (!actor) throw new ArchiveAccessError(401, "Silakan masuk terlebih dahulu.");
  if (!canArchive(actor, "view")) throw new ArchiveAccessError(403, "Akses dokumen hanya untuk staf kedinasan.");
  const db = getPgPool();
  if (await retired(filename, db)) throw new ArchiveAccessError(404, "Berkas tidak ditemukan.");
  const bound = authorizedReference(actor, await references(filename, db));
  if (bound) return bound;
  const pending = readUploadReceipt(receipt, actor, filename);
  if (!pending) throw new ArchiveAccessError(404, "Berkas tidak ditemukan atau belum terhubung ke arsip.");
  if (pending.tracked && !(await db.query(
    `SELECT 1 FROM archive_pending_uploads WHERE ${READY_UPLOAD}`, [pending.filename, pending.uploaderId],
  )).rowCount) {
    // Linking deletes the reservation and creates the reference in one transaction.
    const linked = authorizedReference(actor, await references(filename, db));
    if (linked) return linked;
    throw new ArchiveAccessError(404, "Unggahan sementara sudah tidak tersedia.");
  }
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
        if (!(await hasStoredUpload(getUploadDirectory(), pending.filename)) ||
          (pending.tracked && !(await db.query(
            `DELETE FROM archive_pending_uploads WHERE ${READY_UPLOAD}`, [pending.filename, pending.uploaderId],
          )).rowCount)) {
          throw new ArchiveAccessError(409, "Unggahan sementara sudah tidak tersedia. Unggah kembali lampiran.");
        }
        canonical = pending.filename;
      }
      authorized.set(filename.toLowerCase(), canonical);
    }
    result[field] = `/docs/${canonical}`;
  }

  if (!isArchiveAdministrator(actor)) {
    const directory = getUploadDirectory();
    const availability = await Promise.all(REQUIRED_STAFF_ATTACHMENTS.map(async ({ field, label }) => {
      const filename = attachmentFilename(result[field]);
      return { label, available: filename !== null && await hasStoredUpload(directory, filename) };
    }));
    const missing = availability.filter(({ available }) => !available).map(({ label }) => label);
    if (missing.length) {
      throw new ArchiveAccessError(400, `Berkas wajib belum tersedia: ${missing.join(", ")}. Lengkapi SPK, SPMK, dan Berita Acara sebelum menyimpan arsip.`);
    }
  }
  return result;
}
