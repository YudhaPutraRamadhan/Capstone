/**
 * Modul token sesi bertanda tangan (signed session token).
 *
 * Token berbentuk:  <base64url(payload)>.<base64url(HMAC-SHA256(payload))>
 *
 * Modul ini murni (tanpa import Next.js) sehingga dapat dipakai dari
 * `proxy.ts` maupun Route Handler. Tidak ada state global yang di-share,
 * seluruh nilai diturunkan dari environment variable sehingga konsisten
 * antar-bundle.
 */

import { createHmac, timingSafeEqual } from "node:crypto";
import type { SessionUser } from "@/types";

export const SESSION_COOKIE_NAME = "dpupkp_session";

/** Masa berlaku sesi: 7 hari. */
/** Masa berlaku sesi: 8 jam (standar jam operasional kantor dinas). */
export const SESSION_TTL_SECONDS = 60 * 60 * 8;

/**
 * Kunci cadangan untuk mode pengembangan/demo.
 *
 * PENTING: pada mode produksi, `SESSION_SECRET` WAJIB diisi melalui
 * environment variable (lihat `.env.example`). Nilai cadangan ini bersifat
 * tetap dan Known, sehingga tidak boleh dipakai di lingkungan produksi.
 */
const DEV_FALLBACK_SECRET =
  "dpupkp-dev-only-insecure-secret-ganti-via-env-SESSION_SECRET";

function resolveSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && configured.length >= 32) {
    return configured;
  }

  if (process.env.NODE_ENV === "production") {
    console.warn(
      "[auth] PERINGATAN: SESSION_SECRET belum disetel atau terlalu pendek " +
        "(minimal 32 karakter). Sistem memakai kunci cadangan pengembangan. " +
        "Tetapkan SESSION_SECRET pada environment variable sebelum deployment."
    );
  }

  return DEV_FALLBACK_SECRET;
}

function base64urlEncode(input: string): string {
  return Buffer.from(input, "utf8").toString("base64url");
}

function base64urlDecode(input: string): string {
  return Buffer.from(input, "base64url").toString("utf8");
}

function sign(data: string): string {
  return createHmac("sha256", resolveSecret()).update(data).digest("base64url");
}

export interface SessionPayload extends SessionUser {
  /** Waktu kedaluwarsa dalam format epoch milidetik. */
  exp: number;
}

/**
 * Validasi bentuk payload secara runtime.
 *
 * Cast `as SessionUser` pada kode lama hanya bersifat compile-time dan
 * tidak melakukan validasi apa pun, sehingga payload buatan attackers
 * tetap diterima. Fungsi ini memastikan setiap field memiliki tipe yang
 * benar sebelum dipakai.
 */
function isValidPayload(value: unknown): value is SessionPayload {
  if (typeof value !== "object" || value === null) return false;

  const p = value as Record<string, unknown>;

  if (typeof p.id !== "number" || !Number.isInteger(p.id)) return false;
  if (typeof p.name !== "string") return false;
  if (typeof p.username !== "string") return false;
  if (typeof p.role_id !== "number" || !Number.isInteger(p.role_id)) return false;
  if (typeof p.role_name !== "string") return false;
  if (typeof p.exp !== "number") return false;

  if (p.division_id !== null && typeof p.division_id !== "number") {
    return false;
  }
  if (p.division_name !== null && typeof p.division_name !== "string") {
    return false;
  }
  if (p.division_code !== null && typeof p.division_code !== "string") {
    return false;
  }

  return true;
}

/**
 * Membentuk payload sesi yang akan ditandatangani.
 * `exp` dihitung ulang setiap kali token dibuat.
 */
export function buildSessionPayload(user: SessionUser): SessionPayload {
  return {
    ...user,
    exp: Date.now() + SESSION_TTL_SECONDS * 1000,
  };
}

/**
 * Menandatangani payload menjadi token yang aman untuk disimpan di cookie.
 */
export function signSession(user: SessionUser): string {
  const payload = buildSessionPayload(user);
  const encoded = base64urlEncode(JSON.stringify(payload));
  return `${encoded}.${sign(encoded)}`;
}

/**
 * Memverifikasi tanda tangan dan kelayakan payload.
 *
 * Mengembalikan `null` apabila token tidak sah, sudah kedaluwarsa, atau
 * bentuknya tidak valid.
 */
export function verifySessionToken(token: string | undefined): SessionUser | null {
  if (!token) return null;

  const separator = token.lastIndexOf(".");
  if (separator <= 0) return null;

  const encoded = token.slice(0, separator);
  const providedSignature = token.slice(separator + 1);
  if (!encoded || !providedSignature) return null;

  const expectedSignature = sign(encoded);

  // Perbandingan waktu-tetap agar tidak bocor melalui timing attack.
  const provided = Buffer.from(providedSignature, "utf8");
  const expected = Buffer.from(expectedSignature, "utf8");
  if (provided.length !== expected.length) return null;
  if (!timingSafeEqual(provided, expected)) return null;

  let payload: unknown;
  try {
    payload = JSON.parse(base64urlDecode(encoded));
  } catch {
    return null;
  }

  if (!isValidPayload(payload)) return null;
  if (payload.exp <= Date.now()) return null;

  return {
    id: payload.id,
    name: payload.name,
    username: payload.username,
    role_id: payload.role_id,
    role_name: payload.role_name,
    division_id: payload.division_id,
    division_name: payload.division_name,
    division_code: payload.division_code,
  };
}
