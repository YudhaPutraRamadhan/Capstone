import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getSession, isSuperAdmin } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import {
  ALLOCATED_USER_LIMIT,
  countUsers,
  listUsersPublic,
  updateUser,
  USER_PUBLIC_SELECT,
  type UserPublic,
} from "@/lib/userService";

export async function GET() {
  try {
    const currentUser = await getSession();
    if (!currentUser) {
      return NextResponse.json(
        { error: "Sesi tidak ditemukan atau belum login" },
        { status: 401 }
      );
    }

    if (!isSuperAdmin(currentUser)) {
      return NextResponse.json(
        { error: "Akses ditolak. Fitur ini hanya untuk Super Admin" },
        { status: 403 }
      );
    }

    return NextResponse.json(listUsersPublic());
  } catch (error) {
    console.error("Get users error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat mengambil data pengguna" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const currentUser = await getSession();
    if (!currentUser) {
      return NextResponse.json(
        { error: "Sesi tidak ditemukan atau belum login" },
        { status: 401 }
      );
    }

    if (!isSuperAdmin(currentUser)) {
      return NextResponse.json(
        { error: "Akses ditolak. Fitur ini hanya untuk Super Admin" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { name, username, password, role_id, division_id } = body;

    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json(
        { error: "Nama lengkap wajib diisi" },
        { status: 400 }
      );
    }

    if (!username || typeof username !== "string" || !username.trim()) {
      return NextResponse.json(
        { error: "Username wajib diisi" },
        { status: 400 }
      );
    }

    if (!password || typeof password !== "string" || !password.trim()) {
      return NextResponse.json(
        { error: "Password wajib diisi" },
        { status: 400 }
      );
    }

    if (password.trim().length < 6) {
      return NextResponse.json(
        { error: "Password minimal 6 karakter" },
        { status: 400 }
      );
    }

    const roleIdNum = parseInt(role_id, 10);
    if (isNaN(roleIdNum)) {
      return NextResponse.json(
        { error: "Role pengguna wajib dipilih" },
        { status: 400 }
      );
    }

    const db = getDb();

    const roleCheck = db.prepare("SELECT id FROM roles WHERE id = ?").get(roleIdNum);
    if (!roleCheck) {
      return NextResponse.json(
        { error: "Role tidak valid" },
        { status: 400 }
      );
    }

    const existingUser = db
      .prepare("SELECT id FROM users WHERE username = ?")
      .get(username.trim());

    if (existingUser) {
      return NextResponse.json(
        { error: "Username sudah digunakan, silakan gunakan username lain" },
        { status: 400 }
      );
    }

    let finalDivisionId: number | null = null;
    if (division_id !== undefined && division_id !== null && division_id !== "") {
      const divNum = parseInt(division_id, 10);
      if (!isNaN(divNum)) {
        const divCheck = db.prepare("SELECT id FROM divisions WHERE id = ?").get(divNum);
        if (!divCheck) {
          return NextResponse.json(
            { error: "Divisi yang dipilih tidak valid" },
            { status: 400 }
          );
        }
        finalDivisionId = divNum;
      }
    }

    // User Biasa (role_id = 2) harus selalu terikat pada satu divisi.
    if (roleIdNum === 2 && !finalDivisionId) {
      return NextResponse.json(
        { error: "User Biasa wajib diasosiasikan dengan salah satu Divisi / Unit Kerja" },
        { status: 400 }
      );
    }

    const totalUsers = countUsers();

    // Kata sandi disimpan sebagai hash bcrypt, bukan teks biasa.
    const hashedPassword = await hashPassword(password.trim());

    const insertStmt = db.prepare(`
      INSERT INTO users (name, username, password, role_id, division_id)
      VALUES (?, ?, ?, ?, ?)
    `);

    const result = insertStmt.run(
      name.trim(),
      username.trim(),
      hashedPassword,
      roleIdNum,
      finalDivisionId
    );

    const newUser = db
      .prepare(`${USER_PUBLIC_SELECT} WHERE u.id = ?`)
      .get(result.lastInsertRowid) as UserPublic;

    return NextResponse.json(
      {
        message: "Pengguna berhasil ditambahkan",
        user: newUser,
        ...(totalUsers + 1 > ALLOCATED_USER_LIMIT
          ? {
              warning: `Jumlah pengguna aktif (${totalUsers + 1}) melampaui alokasi ${ALLOCATED_USER_LIMIT} akun yang ditetapkan DPUPKP.`,
            }
          : {}),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create user error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat menambahkan pengguna" },
      { status: 500 }
    );
  }
}

/**
 * Memperbarui data pengguna melalui `id` yang dikirim di dalam body.
 *
 * Jalur utama untuk pembaruan adalah `PUT /api/users/[id]`.
 */
export async function PUT(request: Request) {
  try {
    const currentUser = await getSession();
    if (!currentUser) {
      return NextResponse.json(
        { error: "Sesi tidak ditemukan atau belum login" },
        { status: 401 }
      );
    }

    if (!isSuperAdmin(currentUser)) {
      return NextResponse.json(
        { error: "Akses ditolak. Fitur ini hanya untuk Super Admin" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const targetId = parseInt(body.id, 10);
    if (isNaN(targetId)) {
      return NextResponse.json(
        { error: "ID pengguna tidak valid" },
        { status: 400 }
      );
    }

    const result = await updateUser(currentUser, targetId, body);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({
      message: "Data pengguna berhasil diperbarui",
      user: result.data,
    });
  } catch (error) {
    console.error("Update user error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat memperbarui data pengguna" },
      { status: 500 }
    );
  }
}
