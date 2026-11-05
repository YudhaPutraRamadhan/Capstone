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
 * Ekstensi berkas yang diizinkan untuk dokumen kearsipan proyek teknis DPUPKP
 */
export const ALLOWED_FILE_EXTENSIONS = [
  ".pdf",
  ".xlsx",
  ".xls",
  ".doc",
  ".docx",
  ".dwg",
  ".dxf",
  ".zip",
  ".rar",
  ".7z",
  ".png",
  ".jpg",
  ".jpeg",
] as const;

export const ACCEPTED_FILE_TYPES_ATTR = ALLOWED_FILE_EXTENSIONS.join(",");

/**
 * Validasi berkas unggahan di sisi klien (ekstensi dan ukuran maksimal 100 MB)
 */
export function validateUploadedFile(file: File | null): { valid: boolean; message: string } {
  if (!file) return { valid: false, message: "Berkas belum dipilih." };
  if (file.size === 0) return { valid: false, message: "Berkas kosong (0 byte) tidak dapat diunggah." };

  const ext = ("." + (file.name.split(".").pop() || "")).toLowerCase();
  const isAllowed = ALLOWED_FILE_EXTENSIONS.some((allowed) => allowed === ext);

  if (!isAllowed) {
    return {
      valid: false,
      message: `Format berkas "${ext}" tidak didukung. Harap unggah format dokumen: PDF, DOCX, XLSX, DWG, atau ZIP/RAR.`,
    };
  }

  // Maksimum 100 MB per dokumen proyek
  const maxBytes = 100 * 1024 * 1024;
  if (file.size > maxBytes) {
    return {
      valid: false,
      message: `Ukuran berkas "${file.name}" (${(file.size / (1024 * 1024)).toFixed(1)} MB) melebihi batas 100 MB.`,
    };
  }

  return { valid: true, message: "Format dan ukuran berkas valid." };
}

/**
 * Validasi format standar kode pengarsipan proyek:
 * Format: ARS-[TAHUN]-[KODE_BIDANG]-[NO_URUT]
 * Contoh: ARS-2026-BM-013 atau ARS-2024-SDA-002
 * Memeriksa kesesuaian Tahun Anggaran dan Kode Bidang penanggung jawab.
 */
export const KODE_ARSIP_REGEX = /^ARS-(202[3-6])-([A-Za-z0-9_-]+)-(\d{3,})$/;

export function validateKodeArsip(
  kode: string,
  expectedYear?: number | string,
  expectedDivisionCode?: string
): { valid: boolean; message: string } {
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
  if (expectedYear && String(tahun) !== String(expectedYear)) {
    return {
      valid: false,
      message: `Tahun pada kode arsip (${tahun}) harus sama dengan Tahun Anggaran yang dipilih (${expectedYear}).`,
    };
  }

  // Cek bagian kode bidang dan nomor urut
  const lastPart = parts[parts.length - 1];
  const divisionPart = parts.slice(2, parts.length - 1).join("-");

  if (!/^\d{3,}$/.test(lastPart)) {
    return {
      valid: false,
      message: "Nomor urut di akhir harus berupa angka minimal 3 digit (contoh: 001, 013).",
    };
  }

  if (expectedDivisionCode) {
    const normExpected = expectedDivisionCode.toUpperCase().replace(/^UPT-/, "");
    const normPart = divisionPart.toUpperCase().replace(/^UPT-/, "");
    if (
      divisionPart.toUpperCase() !== expectedDivisionCode.toUpperCase() &&
      normPart !== normExpected
    ) {
      return {
        valid: false,
        message: `Kode bidang pada arsip (${divisionPart}) tidak sesuai unit kerja Anda (${expectedDivisionCode}). Gunakan format: ARS-${tahun}-${expectedDivisionCode}-${lastPart}`,
      };
    }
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
 * Validasi teks input proyek (Nama Proyek, Lokasi, Program, Kegiatan, Sub Kegiatan, Deskripsi)
 * Mencegah:
 * - Hanya angka (misal: 11111122344)
 * - Simbol-simbol acak berlebihan (misal: !!!, ???, @#$%)
 * - Random character mash / gibberish tanpa spasi yang tidak wajar (misal: 1W9YH2NKO1WI029)
 * - Teks terlalu pendek
 */
export function validateProjectText(
  fieldLabel: string,
  value: string,
  minLength = 3,
  isRequired = true
): { valid: boolean; message: string } {
  const trimmed = value.trim();

  if (!trimmed) {
    if (isRequired) {
      return { valid: false, message: `${fieldLabel} wajib diisi.` };
    }
    return { valid: true, message: "" };
  }

  if (trimmed.length < minLength) {
    return {
      valid: false,
      message: `${fieldLabel} terlalu pendek (minimal ${minLength} karakter).`,
    };
  }

  // Cek apakah murni angka (contoh: 11111122344)
  if (/^\d+$/.test(trimmed)) {
    return {
      valid: false,
      message: `${fieldLabel} tidak boleh hanya berupa angka. Masukkan nama/keterangan yang jelas.`,
    };
  }

  // Cek jumlah huruf alfabet (minimal ada 3 huruf alfabet)
  const letterCount = (trimmed.match(/[a-zA-Z]/g) || []).length;
  if (letterCount < 3) {
    return {
      valid: false,
      message: `${fieldLabel} harus memuat kata bermakna yang mengandung huruf alfabet.`,
    };
  }

  // Cek simbol tidak lazim yang berlebihan (hanya izinkan huruf, angka, spasi, serta tanda baca wajar: , . - / ( ) : ; & ' " )
  const forbiddenSymbols = /[!@#$%^*_=+{}\[\]<>?\\|~`]/;
  if (forbiddenSymbols.test(trimmed)) {
    return {
      valid: false,
      message: `${fieldLabel} tidak boleh mengandung simbol khusus (!, @, #, $, %, dll). Gunakan tanda baca wajar (, . - / : &).`,
    };
  }

  // Cek pengulangan karakter tidak wajar (misal: aaaaa, 11111)
  if (/(.)\1{4,}/i.test(trimmed)) {
    return {
      valid: false,
      message: `${fieldLabel} memuat pengulangan karakter yang tidak wajar.`,
    };
  }

  // Cek jika ada kata tunggal yang terlalu panjang dan acak tanpa spasi (> 20 karakter alfanumerik)
  const words = trimmed.split(/\s+/);
  for (const word of words) {
    if (word.length > 25 && !word.startsWith("http")) {
      return {
        valid: false,
        message: `${fieldLabel} memuat kata yang terlalu panjang tanpa spasi ("${word.slice(0, 15)}...").`,
      };
    }
    // Jika kata memuat campuran angka dan huruf yang mencurigakan tanpa pemisah (contoh: 1W9YH2NKO1WI029)
    if (
      word.length >= 10 &&
      /\d/.test(word) &&
      /[a-zA-Z]/.test(word) &&
      !/^ARS-/i.test(word) &&
      !/^SPK-/i.test(word)
    ) {
      const letters = (word.match(/[a-zA-Z]/g) || []).length;
      const digits = (word.match(/\d/g) || []).length;
      if (digits >= 3 && letters >= 3) {
        return {
          valid: false,
          message: `${fieldLabel} memuat kombinasi karakter acak yang tidak lazim ("${word}").`,
        };
      }
    }
  }

  return { valid: true, message: `${fieldLabel} valid.` };
}

/**
 * Validasi Nilai Proyek (Nominal Rupiah)
 */
export function validateNilaiProyek(val: number | string): { valid: boolean; message: string } {
  const numeric =
    typeof val === "number"
      ? val
      : parseInt(String(val).replace(/[^0-9]/g, ""), 10);
  if (isNaN(numeric) || numeric <= 0) {
    return {
      valid: false,
      message: "Nilai proyek harus lebih dari Rp 0. Masukkan nominal pagu / kontrak yang valid.",
    };
  }
  if (numeric < 100000) {
    return {
      valid: false,
      message: "Nilai anggaran proyek pembangunan minimal Rp 100.000.",
    };
  }
  return { valid: true, message: "Nilai proyek valid." };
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

