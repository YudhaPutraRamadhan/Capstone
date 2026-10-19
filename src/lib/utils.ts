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
