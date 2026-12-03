import { beforeAll, describe, expect, test } from "@jest/globals";
import { hashPassword, isHashedPassword, newPasswordError, verifyPassword } from "@/lib/password";

const password = "kata-sandi-uji";

describe("hash kata sandi", () => {
  let hash: string;

  beforeAll(async () => {
    hash = await hashPassword(password);
  });

  test("UT-01 menghasilkan hash bcrypt 60 karakter dengan cost 10", () => {
    expect(hash).toMatch(/^\$2b\$10\$[./A-Za-z0-9]{53}$/);
  });

  test("UT-02 menerima kata sandi yang cocok", async () => {
    await expect(verifyPassword(password, hash)).resolves.toBe(true);
  });

  test("UT-03 menolak kata sandi yang salah", async () => {
    await expect(verifyPassword("salah123", hash)).resolves.toBe(false);
  });

  test("UT-04 menolak input kosong", async () => {
    await expect(verifyPassword("", "")).resolves.toBe(false);
  });

  test.each([null, undefined])("UT-05 menolak hash %s saat runtime", async (missingHash) => {
    await expect(verifyPassword(password, missingHash as unknown as string)).resolves.toBe(false);
  });

  test("UT-06 mengenali hash bcrypt", () => expect(isHashedPassword(hash)).toBe(true));
  test("UT-07 tidak menganggap plaintext sebagai hash", () => expect(isHashedPassword(password)).toBe(false));
});

describe("kebijakan kata sandi baru", () => {
  test.each(["abc123", "a".repeat(72), "é".repeat(36)])("menerima kata sandi yang memenuhi batas karakter dan byte", (candidate) => {
    expect(newPasswordError(candidate)).toBeNull();
  });

  test.each(["abc12", " abc12 ", "a".repeat(73), "é".repeat(37)])("menolak kata sandi di luar batas karakter atau byte", (candidate) => {
    expect(newPasswordError(candidate)).toMatch(/minimal 6 karakter dan maksimal 72 byte/);
  });

  test.each(["admin123", " user123 "])("menolak kata sandi demo lama", (candidate) => {
    expect(newPasswordError(candidate)).toMatch(/demo lama/);
  });
});
