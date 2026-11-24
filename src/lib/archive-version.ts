import type { ProjectData } from "@/types";

export const ARCHIVE_VERSION_CONFLICT = "ARCHIVE_VERSION_CONFLICT";
export const ARCHIVE_CONFLICT_MESSAGE = "Arsip telah berubah sejak Anda membukanya. Perubahan Anda belum disimpan. Muat data terbaru dan tinjau kembali sebelum mencoba lagi.";

export class ArchiveVersionError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly current?: Pick<ProjectData, "version" | "updated_at">,
  ) { super(message); }

  toJSON() {
    return { error: this.message, code: this.code,
      ...(this.current ? { currentVersion: this.current.version, updatedAt: this.current.updated_at } : {}) };
  }
}

/** No fallback to the latest version: that would silently authorize stale forms. */
export function requireArchiveVersion(body: unknown): number {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new ArchiveVersionError(400, "ARCHIVE_VERSION_INVALID", "Permintaan perubahan arsip tidak valid.");
  }
  const version = (body as { version?: unknown }).version;
  if (version === undefined) {
    throw new ArchiveVersionError(428, "ARCHIVE_VERSION_REQUIRED", "Versi arsip wajib dikirim. Muat data terbaru sebelum melakukan perubahan.");
  }
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1 || version > 2147483647) {
    throw new ArchiveVersionError(400, "ARCHIVE_VERSION_INVALID", "Versi arsip tidak valid. Muat data terbaru sebelum melakukan perubahan.");
  }
  return version;
}

export function assertArchiveVersion(expected: number, current: Pick<ProjectData, "version" | "updated_at">): void {
  if (expected !== current.version) throw new ArchiveVersionError(409, ARCHIVE_VERSION_CONFLICT, ARCHIVE_CONFLICT_MESSAGE, current);
}
