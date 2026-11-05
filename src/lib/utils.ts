/**
 * Format number as Indonesian Rupiah
 * e.g. 2850000000 -> "Rp 2.850.000.000"
 */
export function formatRupiah(amount: number): string {
  return (
    "Rp " +
    amount.toLocaleString("id-ID", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    })
  );
}

/**
 * Parse Rupiah string back to number
 * e.g. "Rp 2.850.000.000" -> 2850000000
 */
export function parseRupiah(str: string): number {
  const cleaned = str.replace(/[^0-9]/g, "");
  return parseInt(cleaned, 10) || 0;
}

/**
 * Format date string to Indonesian locale
 * e.g. "2026-02-15 09:30:00" -> "15 Feb 2026, 09:30"
 */
export function formatTanggal(dateStr: string): string {
  try {
    const date = new Date(dateStr);
    return date.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return dateStr;
  }
}

/**
 * Format date string to short format
 * e.g. "2026-02-15 09:30:00" -> "15 Feb 2026"
 */
export function formatTanggalShort(dateStr: string): string {
  try {
    const date = new Date(dateStr);
    return date.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return dateStr;
  }
}

/**
 * Check if a project has all documents complete
 */
export function isDocumentComplete(project: {
  file_spk: string | null;
  file_spmk: string | null;
  file_ba: string | null;
  file_spektek: string | null;
  file_rab: string | null;
  file_asb_drawing: string | null;
}): boolean {
  return !!(
    project.file_spk &&
    project.file_spmk &&
    project.file_ba &&
    project.file_spektek &&
    project.file_rab &&
    project.file_asb_drawing
  );
}

/**
 * Get document status label
 */
export function getDocumentStatus(project: {
  file_spk: string | null;
  file_spmk: string | null;
  file_ba: string | null;
  file_spektek: string | null;
  file_rab: string | null;
  file_asb_drawing: string | null;
}): "Lengkap" | "Belum Lengkap" {
  return isDocumentComplete(project) ? "Lengkap" : "Belum Lengkap";
}

/**
 * Count how many file fields are filled
 */
export function countDocuments(project: {
  file_spk: string | null;
  file_spmk: string | null;
  file_ba: string | null;
  file_spektek: string | null;
  file_rab: string | null;
  file_asb_drawing: string | null;
}): { filled: number; total: number } {
  const fields = [
    project.file_spk,
    project.file_spmk,
    project.file_ba,
    project.file_spektek,
    project.file_rab,
    project.file_asb_drawing,
  ];
  return {
    filled: fields.filter(Boolean).length,
    total: 6,
  };
}

/**
 * Truncate text with ellipsis
 */
export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength) + "...";
}

/**
 * Pilihan tahun anggaran resmi yang diarsipkan DPUPKP (2023 - 2026)
 */
export const TAHUN_ANGGARAN_OPTIONS = ["2026", "2025", "2024", "2023"] as const;

/**
 * Validasi format standar kode pengarsipan proyek:
 * Format: ARS-[TAHUN]-[KODE_BIDANG]-[NO_URUT]
 * Contoh: ARS-2026-BM-013 atau ARS-2024-SDA-002
 */
export const KODE_ARSIP_REGEX = /^ARS-(202[3-6])-([A-Za-z0-9_-]+)-(\d{3,})$/;

export function validateKodeArsip(kode: string): { valid: boolean; message: string } {
  const trimmed = kode.trim().toUpperCase();
  if (!trimmed) {
    return { valid: false, message: "Kode arsip wajib diisi." };
  }
  if (!trimmed.startsWith("ARS-")) {
    return { valid: false, message: "Kode arsip harus diawali dengan 'ARS-' (contoh: ARS-2026-BM-013)." };
  }
  const parts = trimmed.split("-");
  if (parts.length < 4) {
    return {
      valid: false,
      message: "Format belum lengkap. Gunakan: ARS-[TAHUN]-[BIDANG]-[NOMOR], contoh: ARS-2026-BM-013.",
    };
  }
  const tahun = parseInt(parts[1], 10);
  if (isNaN(tahun) || tahun < 2023 || tahun > 2026) {
    return {
      valid: false,
      message: "Tahun pada kode arsip harus antara 2023 hingga 2026 (contoh: ARS-2026-...).",
    };
  }
  const lastPart = parts[parts.length - 1];
  if (!/^\d{3,}$/.test(lastPart)) {
    return {
      valid: false,
      message: "Nomor urut harus berupa angka minimal 3 digit (contoh: 001, 013).",
    };
  }
  if (!KODE_ARSIP_REGEX.test(trimmed)) {
    return {
      valid: false,
      message: "Format tidak sesuai standar ARS-[TAHUN]-[BIDANG]-[NOMOR] (contoh: ARS-2026-BM-013).",
    };
  }
  return { valid: true, message: "Format kode arsip sesuai standar resmi." };
}

/**
 * Escape string/number untuk kolom CSV standar RFC 4180
 */
export function escapeCsvField(val: unknown): string {
  if (val === null || val === undefined) return '""';
  const str = String(val);
  if (str.includes('"') || str.includes(",") || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return `"${str}"`;
}

