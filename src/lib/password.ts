/**
 * Modul hashing kata sandi.
 *
 * Seluruh kata sandi disimpan sebagai hash bcrypt (bukan teks biasa),
 * dan perbandingan saat login memakai `bcrypt.compare` yang tahan timing attack.
 */

import bcrypt from "bcryptjs";
import { MIN_PASSWORD_LENGTH, MAX_PASSWORD_BYTES, isRetiredDemoPassword } from "./password-policy.mjs";

/** Jumlah cost factor bcrypt. */
const SALT_ROUNDS = 10;

/** Pola hash bcrypt ($2a$/$2b$/$2y$). */
const BCRYPT_HASH_PATTERN = /^\$2[aby]\$\d{2}\$/;

export { isRetiredDemoPassword };

export function newPasswordError(password: string): string | null {
  if (isRetiredDemoPassword(password)) {
    return "Kata sandi demo lama sudah tidak berlaku. Gunakan kata sandi baru.";
  }
  if (password.trim().length < MIN_PASSWORD_LENGTH || bcrypt.truncates(password)) {
    return `Kata sandi harus berisi minimal ${MIN_PASSWORD_LENGTH} karakter dan maksimal ${MAX_PASSWORD_BYTES} byte.`;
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
