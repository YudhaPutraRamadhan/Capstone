import { describe, expect, test } from "@jest/globals";
import {
  countDocuments, generateDivisionCode, getDocumentStatus, validateDivisionCode,
  validateDivisionName, validateDivisionType, validateKodeArsip, validateNilaiProyek,
  validateProjectText, validateUploadedFile,
} from "@/lib/utils";

describe("kode bidang dan kode arsip", () => {
  test.each(["BM", "  sda  ", "ABCDEFGHIJ"])("menerima kode bidang berisi 2–10 huruf (%s)", (code) => {
    expect(validateDivisionCode(code).valid).toBe(true);
  });

  test.each(["", "X", "B2", "B-M", "ABCDEFGHIJK"])("menolak kode bidang di luar aturan huruf (%s)", (code) => {
    expect(validateDivisionCode(code).valid).toBe(false);
  });

  test("menyusun singkatan bidang tanpa menyertakan angka", () => {
    expect(generateDivisionCode("UPT 2 Jalan dan Jembatan")).toBe("UJJ");
  });

  test("menerima angka di nama unit meskipun kode bidang hanya boleh berisi huruf", () => {
    expect(validateDivisionName("UPT Pemeliharaan 2").valid).toBe(true);
    expect(validateDivisionName("123").valid).toBe(false);
  });

  test.each([["Sekretariat", true], ["upt", true], ["", false], ["Unit Lain", false]])(
    "memvalidasi tipe unit organisasi %j", (type, valid) => {
      expect(validateDivisionType(type).valid).toBe(valid);
    },
  );

  test.each([" bm-1 ", "2026-00001"])("menerima kode arsip manual yang valid (%s)", (code) => {
    expect(validateKodeArsip(code).valid).toBe(true);
  });

  test.each(["", "---", "BM/01", "DUABELAS1234"])("menolak kode arsip manual yang melanggar format (%s)", (code) => {
    expect(validateKodeArsip(code).valid).toBe(false);
  });
});

describe("teks proyek", () => {
  test("menerima nama proyek dengan singkatan teknis dan penanda lokasi", () => {
    expect(validateProjectText("Nama proyek", "Pemeliharaan Jalan KM12 Tahap IV").valid).toBe(true);
  });

  test.each([
    { value: " ", message: /wajib diisi/ },
    { value: "AB", message: /terlalu pendek/ },
    { value: "123456", message: /hanya berupa angka/ },
    { value: "Proyek @Baru", message: /simbol khusus/ },
    { value: "Proyek aaaaa", message: /pengulangan karakter/ },
    { value: "Proyek qwerty", message: /tombol keyboard/ },
    { value: "Proyek e3a5x", message: /huruf dan angka acak/ },
  ])("menjelaskan alasan penolakan teks proyek $value", ({ value, message }) => {
    expect(validateProjectText("Nama proyek", value)).toEqual({ valid: false, message: expect.stringMatching(message) });
  });

  test("membedakan isian opsional dan isian yang mensyaratkan lebih dari satu kata", () => {
    expect(validateProjectText("Keterangan", "", 3, false)).toEqual({ valid: true, message: "" });
    expect(validateProjectText("Nama proyek", "Perbaikan", 3, true, 2).message).toMatch(/minimal 2 kata/);
  });
});

describe("nilai proyek", () => {
  test.each([100_000, "Rp 100.000"])("menerima nilai pada ambang Rp 100.000 (%s)", (value) => {
    expect(validateNilaiProyek(value).valid).toBe(true);
  });

  test.each([0, 99_999, "Rp"])("menolak nilai yang kosong atau di bawah ambang (%s)", (value) => {
    expect(validateNilaiProyek(value).valid).toBe(false);
  });
});

describe("validasi unggah pada formulir", () => {
  test.each([
    { name: "surat.PDF", type: "spk", valid: true },
    { name: "surat.docx", type: "spk", valid: false },
    { name: "anggaran.xlsx", type: "rab", valid: true },
    { name: "gambar.dwg", type: "asb_drawing", valid: true },
    { name: "gambar.dwg", type: "rab", valid: false },
  ])("memvalidasi $name untuk $type", ({ name, type, valid }) => {
    expect(validateUploadedFile(new File(["fixture"], name), type).valid).toBe(valid);
  });

  test("menolak berkas kosong atau belum dipilih", () => {
    expect(validateUploadedFile(new File([], "kosong.pdf"), "spk").valid).toBe(false);
    expect(validateUploadedFile(null, "spk").valid).toBe(false);
  });

  test.each([
    { size: 1_073_741_824, valid: true },
    { size: 1_073_741_825, valid: false },
  ])("memeriksa batas ukuran pada $size byte", ({ size, valid }) => {
    const file = new File(["fixture"], "arsip.pdf");
    // Simulate large file metadata without allocating a 1 GiB buffer.
    Object.defineProperty(file, "size", { value: size });

    expect(validateUploadedFile(file, "spk").valid).toBe(valid);
  });
});

test("status dan jumlah lampiran tetap akurat saat tautan berkas disembunyikan", () => {
  const archive = {
    file_spk: null, file_spmk: null, file_ba: null, file_spektek: null,
    file_rab: null, file_asb_drawing: null, has_spk: true, has_spmk: true,
    has_ba: true, has_spektek: true, has_rab: true, has_asb_drawing: false,
  };

  expect(countDocuments(archive)).toEqual({ filled: 5, total: 6 });
  expect(getDocumentStatus(archive)).toBe("Belum Lengkap");
  expect(getDocumentStatus({ ...archive, has_asb_drawing: true })).toBe("Lengkap");
});
