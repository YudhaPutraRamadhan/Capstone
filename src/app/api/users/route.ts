import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getSession, isSuperAdmin } from "@/lib/auth";

interface UserDetailRow {
  id: number;
  name: string;
  username: string;
  password?: string;
  role_id: number;
  role_name: string;
  division_id: number | null;
  division_name: string | null;
  division_code: string | null;
}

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

    const db = getDb();
    const users = db
      .prepare(`
        SELECT 
          u.id,
          u.name,
          u.username,
          u.password,
          u.role_id,
          r.role_name,
          u.division_id,
          d.division_name,
          d.code as division_code
        FROM users u
        JOIN roles r ON u.role_id = r.id
        LEFT JOIN divisions d ON u.division_id = d.id
        ORDER BY u.id ASC
      `)
      .all() as UserDetailRow[];

    return NextResponse.json(users);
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

    const roleIdNum = parseInt(role_id, 10);
    if (isNaN(roleIdNum)) {
      return NextResponse.json(
        { error: "Role pengguna wajib dipilih" },
        { status: 400 }
      );
    }

    const db = getDb();

    // Check if role exists
    const roleCheck = db.prepare("SELECT id FROM roles WHERE id = ?").get(roleIdNum);
    if (!roleCheck) {
      return NextResponse.json(
        { error: "Role tidak valid" },
        { status: 400 }
      );
    }

    // Check username uniqueness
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

    // User Biasa (role_id = 2) should preferably have a division
    if (roleIdNum === 2 && !finalDivisionId) {
      return NextResponse.json(
        { error: "User Biasa wajib diasosiasikan dengan salah satu Divisi / Unit Kerja" },
        { status: 400 }
      );
    }

    const insertStmt = db.prepare(`
      INSERT INTO users (name, username, password, role_id, division_id)
      VALUES (?, ?, ?, ?, ?)
    `);

    const result = insertStmt.run(
      name.trim(),
      username.trim(),
      password.trim(),
      roleIdNum,
      finalDivisionId
    );

    const newUser = db.prepare(`
      SELECT 
        u.id,
        u.name,
        u.username,
        u.password,
        u.role_id,
        r.role_name,
        u.division_id,
        d.division_name,
        d.code as division_code
      FROM users u
      JOIN roles r ON u.role_id = r.id
      LEFT JOIN divisions d ON u.division_id = d.id
      WHERE u.id = ?
    `).get(result.lastInsertRowid) as UserDetailRow;

    return NextResponse.json(
      {
        message: "Pengguna berhasil ditambahkan",
        user: newUser,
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
    const { id, name, username, password, role_id, division_id } = body;

    const userId = parseInt(id, 10);
    if (isNaN(userId)) {
      return NextResponse.json(
        { error: "ID pengguna tidak valid" },
        { status: 400 }
      );
    }

    const db = getDb();
    const existing = db
      .prepare("SELECT * FROM users WHERE id = ?")
      .get(userId) as { id: number; name: string; username: string; password: string; role_id: number; division_id: number | null } | undefined;

    if (!existing) {
      return NextResponse.json(
        { error: "Pengguna tidak ditemukan" },
        { status: 404 }
      );
    }

    const newName = name !== undefined ? String(name).trim() : existing.name;
    const newUsername = username !== undefined ? String(username).trim() : existing.username;
    const newPassword = password !== undefined && String(password).trim() !== "" ? String(password).trim() : existing.password;
    const newRoleId = role_id !== undefined ? parseInt(role_id, 10) : existing.role_id;

    if (!newName) {
      return NextResponse.json(
        { error: "Nama tidak boleh kosong" },
        { status: 400 }
      );
    }

    if (!newUsername) {
      return NextResponse.json(
        { error: "Username tidak boleh kosong" },
        { status: 400 }
      );
    }

    // Check username uniqueness if changed
    if (newUsername !== existing.username) {
      const duplicateUser = db
        .prepare("SELECT id FROM users WHERE username = ? AND id != ?")
        .get(newUsername, userId);
      if (duplicateUser) {
        return NextResponse.json(
          { error: "Username sudah digunakan oleh akun lain" },
          { status: 400 }
        );
      }
    }

    let finalDivisionId = existing.division_id;
    if (division_id !== undefined) {
      if (division_id === null || division_id === "") {
        finalDivisionId = null;
      } else {
        const parsedDiv = parseInt(division_id, 10);
        if (!isNaN(parsedDiv)) {
          const divCheck = db.prepare("SELECT id FROM divisions WHERE id = ?").get(parsedDiv);
          if (!divCheck) {
            return NextResponse.json(
              { error: "Divisi tidak valid" },
              { status: 400 }
            );
          }
          finalDivisionId = parsedDiv;
        }
      }
    }

    const updateStmt = db.prepare(`
      UPDATE users SET
        name = ?,
        username = ?,
        password = ?,
        role_id = ?,
        division_id = ?
      WHERE id = ?
    `);

    updateStmt.run(newName, newUsername, newPassword, newRoleId, finalDivisionId, userId);

    const updatedUser = db.prepare(`
      SELECT 
        u.id,
        u.name,
        u.username,
        u.password,
        u.role_id,
        r.role_name,
        u.division_id,
        d.division_name,
        d.code as division_code
      FROM users u
      JOIN roles r ON u.role_id = r.id
      LEFT JOIN divisions d ON u.division_id = d.id
      WHERE u.id = ?
    `).get(userId) as UserDetailRow;

    return NextResponse.json({
      message: "Data pengguna berhasil diperbarui",
      user: updatedUser,
    });
  } catch (error) {
    console.error("Update user error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat memperbarui data pengguna" },
      { status: 500 }
    );
  }
}
