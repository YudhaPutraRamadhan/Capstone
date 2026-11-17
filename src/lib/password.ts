/**
 * Modul hashing kata sandi.
 *
 * Seluruh kata sandi disimpan sebagai hash bcrypt (bukan teks biasa),
 * dan perbandingan saat login memakai `bcrypt.compare` yang tahan timing attack.
 */

import bcrypt from "bcryptjs";

/** Jumlah cost factor bcrypt. */
const SALT_ROUNDS = 10;

/** Pola hash bcrypt ($2a$/$2b$/$2y$). */
const BCRYPT_HASH_PATTERN = /^\$2[aby]\$\d{2}\$/;

export function isRetiredDemoPassword(password: string): boolean {
  return ["admin123", "user123"].includes(password.trim());
}

export function newPasswordError(password: string): string | null {
  if (password.trim().length < 12 || bcrypt.truncates(password) || isRetiredDemoPassword(password)) {
    return "Kata sandi harus berisi minimal 12 karakter dan maksimal 72 byte.";
  }
  return null;
}

/**
 * Menghasilkan hash bcrypt dari kata sandi teks biasa.
 */
export async function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, SALT_ROUNDS);
}

/**
 * Membandingkan kata sandi teks biasa dengan hash yang tersimpan.
 *
 * Mengembalikan `false` (bukan melempar error) bila input tidak valid,
 * sehingga pemanggil tidak perlu melakukan try/catch.
 */
export async function verifyPassword(
  plainPassword: string,
  hashedPassword: string
): Promise<boolean> {
  if (!plainPassword || !hashedPassword) return false;
  try {
    return await bcrypt.compare(plainPassword, hashedPassword);
  } catch {
    return false;
  }
}

/**
 * Mengecek apakah sebuah string sudah berupa hash bcrypt.
 *
 * Dipakai saat migrasi basis data: baris yang sudah di-hash tidak boleh
 * di-hash dua kali (yang akan membuat kata sandi lama tidak bisa login).
 */
export function isHashedPassword(value: string | null | undefined): boolean {
  return typeof value === "string" && BCRYPT_HASH_PATTERN.test(value);
}
