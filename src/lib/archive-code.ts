export function isArchiveCodeConflict(error: unknown): boolean {
  const dbError = error as { code?: string; constraint?: string } | null;
  return dbError?.code === "23505" && [
    "project_data_kode_arsip_key",
    "project_data_kode_arsip_normalized_key",
  ].includes(dbError.constraint ?? "");
}

export const ARCHIVE_CODE_CONFLICT = "Kode arsip sudah digunakan. Periksa kembali kode arsip dan gunakan kode lain.";
