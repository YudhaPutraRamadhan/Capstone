/**
 * Layanan tingkat aplikasi untuk pengelolaan pengguna (PostgreSQL / Supabase).
 */

import type { PoolClient } from "pg";
import { getPgPool, query, queryOne, withTransaction } from "@/lib/db";
import { writeActorActivity } from "@/lib/audit";
import { hashPassword, newPasswordError } from "@/lib/password";
import type { SessionUser } from "@/types";

export const ALLOCATED_USER_LIMIT = 10;

export interface UserPublic {
  id: number;
  name: string;
  username: string;
  identity_type: string;
  role_id: number;
  role_name: string;
  division_id: number | null;
  division_name: string | null;
  division_code: string | null;
}

export const USER_PUBLIC_SELECT = `
  SELECT
    u.id,
    u.name,
    u.username,
    u.identity_type,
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
  identity_type?: unknown;
  password?: unknown;
  role_id?: unknown;
  division_id?: unknown;
}

export type ServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; status: number };

export async function getUserPublicById(id: number, db: Pick<PoolClient, "query"> = getPgPool()): Promise<UserPublic | null> {
  const result = await db.query<UserPublic>(`${USER_PUBLIC_SELECT} WHERE u.id = $1`, [id]);
  return result.rows[0] ?? null;
}

export async function listUsersPublic(): Promise<UserPublic[]> {
  return query<UserPublic>(`${USER_PUBLIC_SELECT} ORDER BY u.id ASC`);
}

export async function countUsers(): Promise<number> {
  const row = await queryOne<{ count: string | number }>(
    "SELECT COUNT(*) as count FROM users"
  );
  return Number(row?.count || 0);
}

export async function countSuperAdmins(): Promise<number> {
  const row = await queryOne<{ count: string | number }>(
    "SELECT COUNT(*) as count FROM users WHERE role_id = 1"
  );
  return Number(row?.count || 0);
}

/**
 * Memperbarui data pengguna.
 */
export async function updateUser(
  currentUser: SessionUser,
  targetId: number,
  input: UserUpdateInput
): Promise<ServiceResult<UserPublic>> {
  const existing = await queryOne<{
    id: number;
    name: string;
    username: string;
    identity_type: string;
    role_id: number;
    division_id: number | null;
  }>("SELECT id, name, username, identity_type, role_id, division_id FROM users WHERE id = $1", [
    targetId,
  ]);

  if (!existing) {
    return { ok: false, error: "Pengguna tidak ditemukan", status: 404 };
  }

  const newName = input.name !== undefined ? String(input.name).trim() : existing.name;
  const newUsername =
    input.username !== undefined ? String(input.username).trim() : existing.username;
  const newIdentityType =
    input.identity_type !== undefined
      ? String(input.identity_type).trim().toUpperCase()
      : (existing as { identity_type?: string }).identity_type || "NIP";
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

  const roleCheck = await queryOne("SELECT id FROM roles WHERE id = $1", [newRoleId]);
  if (!roleCheck) {
    return { ok: false, error: "Role tidak valid", status: 400 };
  }

  if (newUsername !== existing.username) {
    const duplicateUser = await queryOne(
      "SELECT id FROM users WHERE username = $1 AND id != $2",
      [newUsername, targetId]
    );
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
  if (existing.role_id === 1 && newRoleId !== 1) {
    const totalAdmins = await countSuperAdmins();
    if (totalAdmins <= 1) {
      return {
        ok: false,
        error: "Minimal harus ada satu akun Super Admin yang aktif",
        status: 400,
      };
    }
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
      const divCheck = await queryOne("SELECT id FROM divisions WHERE id = $1", [
        parsedDiv,
      ]);
      if (!divCheck) {
        return { ok: false, error: "Divisi tidak valid", status: 400 };
      }
      finalDivisionId = parsedDiv;
    }
  }

  // User Biasa wajib terikat pada divisi.
  if (newRoleId === 2 && !finalDivisionId) {
    return {
      ok: false,
      error: "User Biasa wajib diasosiasikan dengan salah satu Divisi / Unit Kerja",
      status: 400,
    };
  }

  const rawPassword = input.password !== undefined ? String(input.password).trim() : "";
  const wantsPasswordChange = rawPassword.length > 0;

  const passwordError = wantsPasswordChange ? newPasswordError(rawPassword) : null;
  if (passwordError) return { ok: false, error: passwordError, status: 400 };
  const hashedPassword = wantsPasswordChange ? await hashPassword(rawPassword) : null;

  return withTransaction(async (client) => {
    const result = await client.query(
      `UPDATE users
          SET name = $1, username = $2, identity_type = $3, role_id = $4, division_id = $5,
              password = COALESCE($7, password),
              must_change_password = must_change_password OR $7 IS NOT NULL,
              password_version = password_version + CASE WHEN $7 IS NULL THEN 0 ELSE 1 END
        WHERE id = $6`,
      [newName, newUsername, newIdentityType, newRoleId, finalDivisionId, targetId, hashedPassword],
    );
    if (!result.rowCount) return { ok: false, error: "Pengguna tidak ditemukan", status: 404 };

    await writeActorActivity(client, currentUser, {
      action: "UPDATE_USER", entityType: "USER", entityId: targetId,
      description: `Memperbarui akun pengguna. Peran ${newRoleId}, bidang ${finalDivisionId ?? "-"}.`,
    });
    if (wantsPasswordChange) {
      await writeActorActivity(client, currentUser, {
        action: "RESET_USER_PASSWORD", entityType: "USER", entityId: targetId,
        description: "Mereset kata sandi akun pengguna.",
      });
    }
    const updated = await getUserPublicById(targetId, client);
    if (!updated) throw new Error("Data pengguna yang diperbarui tidak ditemukan.");
    return { ok: true, data: updated };
  });
}

/**
 * Menghapus akun pengguna.
 */
export async function deleteUser(
  currentUser: SessionUser,
  targetId: number
): Promise<ServiceResult<{ id: number }>> {
  const existing = await queryOne<{ id: number; role_id: number }>(
    "SELECT id, role_id FROM users WHERE id = $1",
    [targetId]
  );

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

  if (existing.role_id === 1) {
    const totalAdmins = await countSuperAdmins();
    if (totalAdmins <= 1) {
      return {
        ok: false,
        error: "Minimal harus ada satu akun Super Admin yang aktif",
        status: 400,
      };
    }
  }

  const projectRow = await queryOne<{ count: string | number }>(
    "SELECT COUNT(*) as count FROM project_data WHERE uploaded_by = $1",
    [targetId]
  );
  const projectCount = Number(projectRow?.count || 0);

  if (projectCount > 0) {
    return {
      ok: false,
      error: `Pengguna masih memiliki ${projectCount} arsip proyek. Arsip perlu dialihkan terlebih dahulu sebelum akun dihapus.`,
      status: 400,
    };
  }

  return withTransaction(async (client) => {
    const result = await client.query("DELETE FROM users WHERE id = $1", [targetId]);
    if (!result.rowCount) return { ok: false, error: "Pengguna tidak ditemukan", status: 404 };
    await writeActorActivity(client, currentUser, {
      action: "DELETE_USER", entityType: "USER", entityId: targetId,
      description: "Menghapus akun pengguna.",
    });
    return { ok: true, data: { id: targetId } };
  });
}
