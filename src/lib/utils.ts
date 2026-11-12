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
export const ALLOWED_FILE_EXTENSIONS = [".pdf", ".xlsx", ".docx", ".dwg"] as const;

/**
 * Batasan format berkas per jenis dokumen arsip.
 * - SPK, SPMK, Berita Acara: PDF saja (dokumen resmi final & ditandatangani)
 * - Spektek & RAB: PDF, XLSX, atau DOCX
 * - As-Built Drawing: PDF atau DWG
 */
export const DOC_TYPE_ALLOWED_EXTENSIONS: Record<string, readonly string[]> = {
  spk: [".pdf"],
  spmk: [".pdf"],
  ba: [".pdf"],
  spektek: [".pdf", ".xlsx", ".docx"],
  rab: [".pdf", ".xlsx", ".docx"],
  asb_drawing: [".pdf", ".dwg"],
};

export function getAllowedExtensionsForDocType(
  docType?: string | null
): readonly string[] {
  if (docType && DOC_TYPE_ALLOWED_EXTENSIONS[docType]) {
    return DOC_TYPE_ALLOWED_EXTENSIONS[docType];
  }
  return ALLOWED_FILE_EXTENSIONS;
}

export const ACCEPTED_FILE_TYPES_ATTR = ALLOWED_FILE_EXTENSIONS.join(",");

/**
 * Validasi berkas unggahan di sisi klien (ekstensi dan ukuran maksimal 100 MB)
 */
export function validateUploadedFile(
  file: File | null,
  docType?: string | null
): { valid: boolean; message: string } {
  if (!file) return { valid: false, message: "Berkas belum dipilih." };
  if (file.size === 0) return { valid: false, message: "Berkas kosong (0 byte) tidak dapat diunggah." };

  const ext = ("." + (file.name.split(".").pop() || "")).toLowerCase();
  const allowed = getAllowedExtensionsForDocType(docType);
  const isAllowed = allowed.some((a) => a === ext);

  if (!isAllowed) {
    return {
      valid: false,
      message: `Format berkas "${ext}" tidak didukung untuk jenis dokumen ini. Format yang diizinkan: ${allowed
        .map((a) => a.replace(".", "").toUpperCase())
        .join(", ")}.`,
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
  isRequired = true,
  minWords = 1
): { valid: boolean; message: string } {
  const trimmed = value.trim();

  if (!trimmed) {
    if (isRequired) {
      return { valid: false, message: `${fieldLabel} wajib diisi.` };
    }
    return { valid: true, message: "" };
  }

  // 1. Validasi batas panjang minimal
  if (trimmed.length < minLength) {
    return {
      valid: false,
      message: `${fieldLabel} terlalu pendek (minimal ${minLength} karakter).`,
    };
  }

  const words = trimmed.split(/\s+/).filter(Boolean);

  // 2. Validasi jumlah kata minimal
  if (words.length < minWords) {
    return {
      valid: false,
      message: `${fieldLabel} harus memuat minimal ${minWords} kata yang jelas (contoh: Peningkatan Jalan Malioboro).`,
    };
  }

  // 3. Cek apakah murni angka (contoh: 11111122344)
  if (/^\d+$/.test(trimmed)) {
    return {
      valid: false,
      message: `${fieldLabel} tidak boleh hanya berupa angka. Masukkan nama/keterangan yang jelas.`,
    };
  }

  // 4. Cek jumlah huruf alfabet minimal
  const letterCount = (trimmed.match(/[a-zA-Z]/g) || []).length;
  if (letterCount < 3) {
    return {
      valid: false,
      message: `${fieldLabel} harus memuat kata bermakna yang mengandung huruf alfabet.`,
    };
  }

  // 5. Cek simbol tidak lazim yang terlarang
  const forbiddenSymbols = /[!@#$%^*_=+{}\[\]<>?\\|~`]/;
  if (forbiddenSymbols.test(trimmed)) {
    return {
      valid: false,
      message: `${fieldLabel} tidak boleh mengandung simbol khusus (!, @, #, $, %, dll). Gunakan tanda baca wajar (, . - / : &).`,
    };
  }

  // 6. Cek pengulangan karakter identik berturut-turut (misal: aaaaa, 1111)
  if (/(.)\1{3,}/i.test(trimmed)) {
    return {
      valid: false,
      message: `${fieldLabel} memuat pengulangan karakter yang tidak wajar.`,
    };
  }

  // 7. Cek variasi karakter yang terlalu sedikit (misal: ababab, asdasdasd)
  if (trimmed.length >= 8) {
    const uniqueLetters = new Set(trimmed.toLowerCase().replace(/[^a-z]/g, "")).size;
    if (uniqueLetters < 3 && letterCount >= 6) {
      return {
        valid: false,
        message: `${fieldLabel} memuat variasi huruf yang terlalu sedikit (terindikasi teks acak).`,
      };
    }
  }

  // Pola deretan tombol keyboard (keyboard smash)
  const KEYBOARD_SMASH_PATTERNS = [
    "qwerty", "asdfgh", "zxcvbn", "qwert", "asdfg", "zxcvb",
    "poiuy", "lkjhg", "mnbvc", "12345", "abcdef"
  ];

  // Token resmi atau singkatan teknis/lokasi yang sah
  const IS_VALID_SPECIAL_TOKEN = /^(ARS|SPK|SPMK|BA|SPEKTEK|RAB|ASB|SLF)-|^[A-Za-z]{1,3}\d{1,4}$|^(KM|NO|RT|RW|BLOK|KAV)\.?\d+$/i;
  const IS_ROMAN_NUMERAL = /^(M{0,3})(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/i;

  // 8. Validasi constraint ketat per kata
  for (const rawWord of words) {
    // Bersihkan tanda baca sekeliling
    const word = rawWord.replace(/^[\(\[\{"']+|[\)\]\}"',.:;]+$/g, "");
    if (!word) continue;

    if (word.length > 30 && !word.startsWith("http")) {
      return {
        valid: false,
        message: `${fieldLabel} memuat kata yang terlalu panjang tanpa spasi ("${word.slice(0, 15)}...").`,
      };
    }

    const lowerWord = word.toLowerCase();

    // 8a. Cek keyboard smash pattern
    for (const pattern of KEYBOARD_SMASH_PATTERNS) {
      if (lowerWord.includes(pattern)) {
        return {
          valid: false,
          message: `${fieldLabel} memuat urutan tombol keyboard acak ("${word}").`,
        };
      }
    }

    // 8b. Cek kombinasi acak huruf dan angka dalam 1 kata (contoh: iqu9k, 1W9YH, 37987R8Y9HOI)
    if (/[a-zA-Z]/.test(word) && /\d/.test(word)) {
      if (!IS_VALID_SPECIAL_TOKEN.test(word)) {
        return {
          valid: false,
          message: `${fieldLabel} memuat kombinasi huruf dan angka acak ("${word}"). Gunakan ejaan baku dan pisahkan angka dengan spasi.`,
        };
      }
    }

    // 8c. Cek kata tanpa huruf vokal (contoh: bcdf, qwrty, zxcv, hjkln)
    const isRoman = IS_ROMAN_NUMERAL.test(word) && word.length >= 1;
    const isAllCapAcronym = /^[A-Z]{2,8}$/.test(word);

    if (word.length >= 3 && /^[a-zA-Z]+$/.test(word) && !isRoman && !isAllCapAcronym) {
      const hasVowel = /[aeiouAEIOU]/.test(word);
      if (!hasVowel) {
        return {
          valid: false,
          message: `${fieldLabel} memuat kata yang tidak bermakna tanpa huruf vokal ("${word}"). Masukkan kata yang baku.`,
        };
      }
    }

    // 8d. Cek 5 konsonan berturut-turut
    if (/[bcdfghjklmnpqrstvwxyz]{5,}/i.test(word)) {
      return {
        valid: false,
        message: `${fieldLabel} memuat susunan huruf konsonan acak ("${word}").`,
      };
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


/**
 * Validasi Nama Orang / Pengirim / Tamu / Pengguna
 */
export function validatePersonName(
  fieldLabel: string,
  value: string | null | undefined,
  minLength = 3,
  isRequired = true
): { valid: boolean; message: string } {
  const trimmed = (value ?? "").trim();

  if (!trimmed) {
    if (isRequired) {
      return { valid: false, message: `${fieldLabel} wajib diisi.` };
    }
    return { valid: true, message: "" };
  }

  if (trimmed.length < minLength) {
    return {
      valid: false,
      message: `${fieldLabel} minimal ${minLength} karakter.`,
    };
  }

  if (trimmed.length > 100) {
    return {
      valid: false,
      message: `${fieldLabel} maksimal 100 karakter.`,
    };
  }

  // Nama tidak boleh mengandung angka
  if (/\d/.test(trimmed)) {
    return {
      valid: false,
      message: `${fieldLabel} tidak boleh mengandung angka. Masukkan nama asli yang valid.`,
    };
  }

  // Hanya boleh huruf alfabet, spasi, titik, koma, kutip tunggal, dan strip
  if (!/^[a-zA-Z\s\.,'\-]+$/.test(trimmed)) {
    return {
      valid: false,
      message: `${fieldLabel} hanya boleh memuat huruf alfabet, spasi, dan tanda baca gelar (, . ' -).`,
    };
  }

  // Cek pengulangan karakter identik berulang (contoh: aaaaa)
  if (/(.)\1{3,}/i.test(trimmed)) {
    return {
      valid: false,
      message: `${fieldLabel} memuat pengulangan huruf yang tidak wajar.`,
    };
  }

  const words = trimmed.split(/\s+/).filter(Boolean);
  const KEYBOARD_SMASH_PATTERNS = [
    "qwerty", "asdfgh", "zxcvbn", "qwert", "asdfg", "zxcvb",
    "poiuy", "lkjhg", "mnbvc"
  ];

  for (const rawWord of words) {
    const word = rawWord.replace(/[\.,'\-]+/g, "").toLowerCase();
    if (!word) continue;

    for (const pattern of KEYBOARD_SMASH_PATTERNS) {
      if (word.includes(pattern)) {
        return {
          valid: false,
          message: `${fieldLabel} memuat kombinasi huruf acak pada kata "${rawWord}".`,
        };
      }
    }

    // Kata dengan 3 huruf atau lebih wajib punya vokal (kecuali singkatan gelar huruf besar)
    if (word.length >= 3 && !/[aeiou]/i.test(word)) {
      return {
        valid: false,
        message: `${fieldLabel} memuat kata tanpa huruf vokal ("${rawWord}"). Masukkan nama asli yang benar.`,
      };
    }

    if (/[bcdfghjklmnpqrstvwxyz]{5,}/i.test(word)) {
      return {
        valid: false,
        message: `${fieldLabel} memuat susunan konsonan tidak wajar pada kata "${rawWord}".`,
      };
    }
  }

  return { valid: true, message: `${fieldLabel} valid.` };
}

/**
 * Validasi Nomor Telepon / WhatsApp
 */
export function validatePhoneNumber(
  value: string | null | undefined,
  isRequired = true
): { valid: boolean; message: string } {
  const trimmed = (value ?? "").trim();

  if (!trimmed) {
    if (isRequired) {
      return { valid: false, message: "Nomor telepon / WhatsApp wajib diisi." };
    }
    return { valid: true, message: "" };
  }

  // Bersihkan spasi, tanda kurung, dan strip
  const cleanDigits = trimmed.replace(/[\s\-\(\)]/g, "");

  // Hanya boleh diawali + atau angka murni
  if (!/^\+?[0-9]+$/.test(cleanDigits)) {
    return {
      valid: false,
      message: "Nomor telepon hanya boleh memuat angka (boleh diawali +62 atau 08).",
    };
  }

  // Panjang nomor telepon Indonesia normalnya 9 sampai 15 digit
  const digitsOnly = cleanDigits.replace(/^\+/, "");
  if (digitsOnly.length < 9 || digitsOnly.length > 15) {
    return {
      valid: false,
      message: "Panjang nomor telepon tidak valid (antara 9 sampai 15 digit).",
    };
  }

  // Format awalan lazim di Indonesia: 08, +62, 62, atau nomor PSTN wilayah (0274 dll)
  const isIndoPrefix = /^(08|628|\+628|02[1-9])/.test(trimmed.replace(/[\s\-]/g, ""));
  if (!isIndoPrefix && !digitsOnly.startsWith("0")) {
    return {
      valid: false,
      message: "Gunakan awalan nomor telepon yang valid (contoh: 0812..., +628..., atau 0274...).",
    };
  }

  // Cek nomor monoton/palsu seperti 080000000000, 081111111111
  if (/(.)\1{6,}/.test(digitsOnly)) {
    return {
      valid: false,
      message: "Nomor telepon tidak boleh berisi deretan angka kembar berulang.",
    };
  }

  return { valid: true, message: "Nomor telepon valid." };
}

/**
 * Validasi Kontak (Bisa Email atau Nomor Telepon)
 */
export function validateContact(
  value: string | null | undefined,
  isRequired = false
): { valid: boolean; message: string } {
  const trimmed = (value ?? "").trim();

  if (!trimmed) {
    if (isRequired) {
      return { valid: false, message: "Kontak pengirim wajib diisi." };
    }
    return { valid: true, message: "" };
  }

  // Jika format email
  if (trimmed.includes("@")) {
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(trimmed)) {
      return {
        valid: false,
        message: "Format alamat email tidak valid (contoh: nama@gmail.com).",
      };
    }
    return { valid: true, message: "Email kontak valid." };
  }

  // Jika format nomor telepon
  const phoneCheck = validatePhoneNumber(trimmed, true);
  if (!phoneCheck.valid) {
    return {
      valid: false,
      message: "Masukkan kontak yang valid: alamat email (warga@gmail.com) atau nomor WhatsApp/HP (08xxx).",
    };
  }

  return { valid: true, message: "Nomor kontak valid." };
}

/**
 * Validasi Username Sistem
 */
export function validateUsername(value: string | null | undefined): { valid: boolean; message: string } {
  const trimmed = (value ?? "").trim();
  if (!trimmed) {
    return { valid: false, message: "Username wajib diisi." };
  }
  if (trimmed.length < 3 || trimmed.length > 30) {
    return { valid: false, message: "Username harus antara 3 sampai 30 karakter." };
  }
  if (!/^[a-z0-9_]+$/.test(trimmed)) {
    return {
      valid: false,
      message: "Username hanya boleh memuat huruf kecil (a-z), angka (0-9), dan garis bawah (_).",
    };
  }
  return { valid: true, message: "Username valid." };
}
