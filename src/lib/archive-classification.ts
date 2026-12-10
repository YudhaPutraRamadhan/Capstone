import { ArchiveAccessError } from "@/lib/archive-access";
import { queryOne } from "@/lib/db";

export async function requireArchiveClassification(input: unknown): Promise<string> {
  const code = typeof input === "string" ? input.trim() : "";
  if (!code) {
    throw new ArchiveAccessError(400, "Kode klasifikasi arsip wajib dipilih.");
  }
  if (!/^\d{3}(?:\.\d+)*$/.test(code) || !await queryOne(
    "SELECT code FROM archive_classifications WHERE code = $1",
    [code],
  )) {
    throw new ArchiveAccessError(400, "Kode klasifikasi arsip tidak tercantum dalam Lampiran Perwal Yogyakarta Nomor 23 Tahun 2024.");
  }
  return code;
}
