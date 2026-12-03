import { describe, expect, test } from "@jest/globals";
import { validateContact, validatePersonName, validatePhoneNumber, validateUsername } from "@/lib/utils";

describe("nama pengguna dan pengirim", () => {
  test("menerima nama dengan spasi dan tanda baca gelar", () => {
    expect(validatePersonName("Nama", "  Ayu Wulandari, S.T. ").valid).toBe(true);
  });

  test.each([
    { value: null, message: /wajib diisi/ },
    { value: "An", message: /minimal 3 karakter/ },
    { value: "Ayu 2", message: /mengandung angka/ },
    { value: "Ayu @", message: /hanya boleh memuat huruf/ },
    { value: "Ayu aaaaa", message: /pengulangan huruf/ },
  ])("menjelaskan alasan penolakan nama $value", ({ value, message }) => {
    expect(validatePersonName("Nama", value)).toEqual({ valid: false, message: expect.stringMatching(message) });
  });
});

describe("username", () => {
  test.each(["staf_bm", "198512312010121001"])("menerima username terdaftar dengan format %s", (value) => {
    expect(validateUsername(value).valid).toBe(true);
  });

  test.each(["", "ab", "a".repeat(31), "Staf BM"])("menolak format username %j", (value) => {
    expect(validateUsername(value).valid).toBe(false);
  });
});

describe("telepon dan kontak", () => {
  test.each(["0812-3456-7890", "+62 812 3456 7890", "0274 123 456"])("menerima format telepon %s", (value) => {
    expect(validatePhoneNumber(value).valid).toBe(true);
  });

  test.each(["", "08abc", "0812345", "+44123456789", "081111111111"])("menolak format telepon %j", (value) => {
    expect(validatePhoneNumber(value).valid).toBe(false);
  });

  test("membedakan email, nomor telepon, dan kontak kosong yang opsional", () => {
    expect(validateContact("warga@example.test").valid).toBe(true);
    expect(validateContact("0812-3456-7890").valid).toBe(true);
    expect(validateContact("").valid).toBe(true);
    expect(validateContact("", true).valid).toBe(false);
    expect(validateContact("warga@example").valid).toBe(false);
    expect(validateContact("08abc").valid).toBe(false);
  });
});
