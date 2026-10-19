/**
 * Layanan(operation) tingkat aplikasi untuk pengelolaan pengguna.
 *
 * Dipisahkan dari Route Handler agar logika bisnis (validasi peran,
 * proteksi Super Admin terakhir, hashing kata sandi) hanya memiliki satu
 * sumber kebenaran dan dapat dipakai oleh `/api/users` maupun
 * `/api/users/[id]`.
 */

import { getDb } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import type { SessionUser } from "@/types";

/**
 * Alokasi akun sesuai spesifikasi DPUPKP Kota Yogyakarta:
 * 1 akun Super Admin + 9 akun User Biasa (5 Bidang, 3 UPT, 1 Sekretariat).
 */
export const ALLOCATED_USER_LIMIT = 10;

export interface UserPublic {
  id: number;
  name: string;
  username: string;
  role_id: number;
  role_name: string;
  division_id: number | null;
  division_name: string | null;
  division_code: string | null;
}

/**
 * Query Selecting user WITHOUT the password column.
 *
 * Kolom `password` sengaja tidak pernah dipilih agar hash kata sandi tidak
 * pernah terkirim ke browser. Verifikasi kata sandi hanya dilakukan di
 * endpoint login.
 */
export const USER_PUBLIC_SELECT = `
  SELECT
    u.id,
    u.name,
    u.username,
    u.role_id,
    r.role_name,
    u.division_id,
    d.division_name,
    d.code as division_code
  FROM users u
  JOIN roles r ON u.role_id = r.id
  LEFT JOIN divisions d ON u.division_id = d.id
`;

export interface UserUpdateInput {
  name?: unknown;
  username?: unknown;
  password?: unknown;
  role_id?: unknown;
  division_id?: unknown;
}

export type ServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; status: number };

export function getUserPublicById(id: number): UserPublic | undefined {
  const db = getDb();
  return db
    .prepare(`${USER_PUBLIC_SELECT} WHERE u.id = ?`)
    .get(id) as UserPublic | undefined;
}

export function listUsersPublic(): UserPublic[] {
  const db = getDb();
  return db
    .prepare(`${USER_PUBLIC_SELECT} ORDER BY u.id ASC`)
    .all() as UserPublic[];
}

export function countUsers(): number {
  const db = getDb();
  return (db.prepare("SELECT COUNT(*) as count FROM users").get() as { count: number })
    .count;
}

export function countSuperAdmins(): number {
  const db = getDb();
  return (
    db.prepare("SELECT COUNT(*) as count FROM users WHERE role_id = 1").get() as {
      count: number;
    }
  ).count;
}

/**
 * Memperbarui data pengguna.
 *
 * Aturan yang ditegakkan:
 * - Nama dan username tidak boleh kosong.
 * - `role_id` harus benar-benar ada pada tabel `roles`.
 * - `username` harus tetap unik.
 * - Pengguna tidak boleh menurunkan peran akunnya sendiri.
 * - Minimal satu akun Super Admin harus selalu tersisa.
 * - User Biasa wajib terikat pada satu divisi.
 * - Password hanya di-*update* bila benar-benar dikirim, dan disimpan
 *   sebagai hash bcrypt.
 */
export async function updateUser(
  currentUser: SessionUser,
  targetId: number,
  input: UserUpdateInput
): Promise<ServiceResult<UserPublic>> {
  const db = getDb();

  const existing = db
    .prepare("SELECT id, name, username, role_id, division_id FROM users WHERE id = ?")
    .get(targetId) as
    | {
        id: number;
        name: string;
        username: string;
        role_id: number;
        division_id: number | null;
      }
    | undefined;

  if (!existing) {
    return { ok: false, error: "Pengguna tidak ditemukan", status: 404 };
  }

  const newName = input.name !== undefined ? String(input.name).trim() : existing.name;
  const newUsername =
    input.username !== undefined ? String(input.username).trim() : existing.username;
  const newRoleId =
    input.role_id !== undefined ? parseInt(String(input.role_id), 10) : existing.role_id;

  if (!newName) {
    return { ok: false, error: "Nama tidak boleh kosong", status: 400 };
  }

  if (!newUsername) {
    return { ok: false, error: "Username tidak boleh kosong", status: 400 };
  }

  if (isNaN(newRoleId)) {
    return { ok: false, error: "Role pengguna tidak valid", status: 400 };
  }

  const roleCheck = db.prepare("SELECT id FROM roles WHERE id = ?").get(newRoleId);
  if (!roleCheck) {
    return { ok: false, error: "Role tidak valid", status: 400 };
  }

  if (newUsername !== existing.username) {
    const duplicateUser = db
      .prepare("SELECT id FROM users WHERE username = ? AND id != ?")
      .get(newUsername, targetId);
    if (duplicateUser) {
      return {
        ok: false,
        error: "Username sudah digunakan oleh akun lain",
        status: 400,
      };
    }
  }

  // Pengguna tidak boleh menurunkan haknya sendiri.
  if (targetId === currentUser.id && newRoleId !== currentUser.role_id) {
    return {
      ok: false,
      error: "Anda tidak dapat mengubah peran akun Anda sendiri",
      status: 400,
    };
  }

  // Sistem harus selalu menyisakan minimal satu Super Admin.
  if (existing.role_id === 1 && newRoleId !== 1 && countSuperAdmins() <= 1) {
    return {
      ok: false,
      error: "Minimal harus ada satu akun Super Admin yang aktif",
      status: 400,
    };
  }

  let finalDivisionId = existing.division_id;
  if (input.division_id !== undefined) {
    if (input.division_id === null || input.division_id === "") {
      finalDivisionId = null;
    } else {
      const parsedDiv = parseInt(String(input.division_id), 10);
      if (isNaN(parsedDiv)) {
        return { ok: false, error: "Divisi tidak valid", status: 400 };
      }
      const divCheck = db
        .prepare("SELECT id FROM divisions WHERE id = ?")
        .get(parsedDiv);
      if (!divCheck) {
        return { ok: false, error: "Divisi tidak valid", status: 400 };
      }
      finalDivisionId = parsedDiv;
    }
  }

  // Paritas dengan pembuatan akun: User Biasa wajib terikat pada divisi.
  if (newRoleId === 2 && !finalDivisionId) {
    return {
      ok: false,
      error: "User Biasa wajib diasosiasikan dengan salah satu Divisi / Unit Kerja",
      status: 400,
    };
  }

  const rawPassword = input.password !== undefined ? String(input.password).trim() : "";
  const wantsPasswordChange = rawPassword.length > 0;

  if (wantsPasswordChange && rawPassword.length < 6) {
    return { ok: false, error: "Password minimal 6 karakter", status: 400 };
  }

  if (wantsPasswordChange) {
    const hashedPassword = await hashPassword(rawPassword);
    db.prepare(
      `
        UPDATE users SET
          name = ?,
          username = ?,
          password = ?,
          role_id = ?,
          division_id = ?
        WHERE id = ?
      `
    ).run(newName, newUsername, hashedPassword, newRoleId, finalDivisionId, targetId);
  } else {
    db.prepare(
      `
        UPDATE users SET
          name = ?,
          username = ?,
          role_id = ?,
          division_id = ?
        WHERE id = ?
      `
    ).run(newName, newUsername, newRoleId, finalDivisionId, targetId);
  }

  const updated = getUserPublicById(targetId);
  if (!updated) {
    return { ok: false, error: "Pengguna tidak ditemukan", status: 404 };
  }

  return { ok: true, data: updated };
}

/**
 * Menghapus akun pengguna.
 *
 * Protected: akun sendiri tidak dapat dihapus, Super Admin terakhir tidak
 * dapat dihapus, dan pengguna yang memiliki arsip proyek tidak dapat
 * dihapus sebelum arsipnya dialihkan.
 */
export function deleteUser(
  currentUser: SessionUser,
  targetId: number
): ServiceResult<{ id: number }> {
  const db = getDb();

  const existing = db
    .prepare("SELECT id, role_id FROM users WHERE id = ?")
    .get(targetId) as { id: number; role_id: number } | undefined;

  if (!existing) {
    return { ok: false, error: "Pengguna tidak ditemukan", status: 404 };
  }

  if (targetId === currentUser.id) {
    return {
      ok: false,
      error: "Anda tidak dapat menghapus akun Anda sendiri",
      status: 400,
    };
  }

  if (existing.role_id === 1 && countSuperAdmins() <= 1) {
    return {
      ok: false,
      error: "Minimal harus ada satu akun Super Admin yang aktif",
      status: 400,
    };
  }

  const projectCount = (
    db
      .prepare("SELECT COUNT(*) as count FROM project_data WHERE uploaded_by = ?")
      .get(targetId) as { count: number }
  ).count;

  if (projectCount > 0) {
    return {
      ok: false,
      error: `Pengguna masih memiliki ${projectCount} arsip proyek. Arsip perlu dialihkan terlebih dahulu sebelum akun dihapus.`,
      status: 400,
    };
  }

  db.prepare("DELETE FROM users WHERE id = ?").run(targetId);

  return { ok: true, data: { id: targetId } };
}
