import { cookies } from "next/headers";
import type { SessionUser } from "@/types";
import { queryOne } from "@/lib/db";
import {
  SESSION_COOKIE_NAME,
  sessionTtlSeconds,
  signSession,
  verifySessionToken,
  type SessionState,
} from "@/lib/session";

export async function readSessionCookie(): Promise<SessionState | null> {
  return verifySessionToken((await cookies()).get(SESSION_COOKIE_NAME)?.value);
}

export async function getPasswordChangeAccount() {
  const session = await readSessionCookie();
  if (!session?.must_change_password) return null;

  return queryOne<SessionState & { username: string; password: string }>(
    `SELECT id, username, password, password_version, must_change_password
       FROM users
      WHERE id = $1 AND password_version = $2 AND must_change_password`,
    [session.id, session.password_version],
  );
}

export async function getSession(): Promise<SessionUser | null> {
  const session = await readSessionCookie();
  if (!session || session.must_change_password) return null;

  return queryOne<SessionUser>(
    `SELECT u.id, u.name, u.username, u.role_id, r.role_name, u.division_id,
            d.division_name, d.code AS division_code
       FROM users u
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN divisions d ON d.id = u.division_id
      WHERE u.id = $1 AND u.password_version = $2 AND NOT u.must_change_password`,
    [session.id, session.password_version],
  );
}

/**
 * Membuat header `Set-Cookie` untuk sesi baru.
 *
 * Token ditandatangani HMAC-SHA256 sehingga tidak dapat dipalsukan oleh
 * pihak klien (sebelumnya payload JSON dapat dimodifikasi bebas, termasuk
 * men escalate `role_id` menjadi Super Admin).
 */
export function createSessionCookie(session: SessionState): string {
  return serializeSessionCookie(signSession(session), sessionTtlSeconds(session));
}

/**
 * Membuat header `Set-Cookie` yang mengosongkan sesi.
 */
export function clearSessionCookie(): string {
  return serializeSessionCookie("", 0);
}

function serializeSessionCookie(value: string, maxAge: number): string {
  return [
    `${SESSION_COOKIE_NAME}=${value}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    process.env.NODE_ENV === "production" ? "Secure" : "",
    `Max-Age=${maxAge}`,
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
