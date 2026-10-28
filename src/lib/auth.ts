import { cookies } from "next/headers";
import type { SessionUser } from "@/types";
import {
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  signSession,
  verifySessionToken,
} from "@/lib/session";

/**
 * Membaca sesi aktif dari cookie yang sudah diverifikasi tanda tangannya.
 *
 * Mengembalikan `null` apabila cookie tidak ada, tanda tangannya tidak
 * cocok, atau sudah kedaluwarsa.
 */
export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME);
  if (!sessionCookie) return null;
  return verifySessionToken(sessionCookie.value);
}

/**
 * Membuat header `Set-Cookie` untuk sesi baru.
 *
 * Token ditandatangani HMAC-SHA256 sehingga tidak dapat dipalsukan oleh
 * pihak klien (sebelumnya payload JSON dapat dimodifikasi bebas, termasuk
 * men escalate `role_id` menjadi Super Admin).
 */
export function createSessionCookie(user: SessionUser): string {
  const value = signSession(user);
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return [
    `${SESSION_COOKIE_NAME}=${value}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    secure,
    `Max-Age=${SESSION_TTL_SECONDS}`,
  ]
    .filter(Boolean)
    .join("; ");
}

/**
 * Membuat header `Set-Cookie` yang mengosongkan sesi.
 */
export function clearSessionCookie(): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    secure,
    "Max-Age=0",
  ]
    .filter(Boolean)
    .join("; ");
}

/** Super Admin ditentukan berdasarkan `roles.id = 1`. */
export function isSuperAdmin(user: SessionUser | null | undefined): boolean {
  return user?.role_id === 1;
}

/**
 * Super Admin boleh mengubah semua data; User Biasa hanya data milik
 * divisinya sendiri.
 */
export function canEditProject(
  user: SessionUser | null | undefined,
  projectDivisionId: number
): boolean {
  if (!user || isExternalUser(user)) return false;
  if (isSuperAdmin(user)) return true;
  return user.division_id === projectDivisionId;
}

/** Penghapusan data bersifat eksklusif milik Super Admin. */
export function canDeleteProject(user: SessionUser | null | undefined): boolean {
  return isSuperAdmin(user);
}

/** Pengguna Eksternal (Masyarakat / Publik) ditentukan berdasarkan `roles.id = 3`. */
export function isExternalUser(user: SessionUser | null | undefined): boolean {
  return user?.role_id === 3;
}

/** Staf Internal Kedinasan DPUPKP (Super Admin atau Staf Bidang/UPT). */
export function isInternalStaff(user: SessionUser | null | undefined): boolean {
  return user?.role_id === 1 || user?.role_id === 2;
}
