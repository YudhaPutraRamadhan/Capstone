import { checkMutationOrigin } from "@/lib/csrf";
import { readJsonBody } from "@/lib/json-body";
import { NextResponse } from "next/server";
import { queryOne, withTransaction } from "@/lib/db";
import { hashPassword, isRetiredDemoPassword } from "@/lib/password";
import { createSessionCookie } from "@/lib/auth";
import { writeActivity } from "@/lib/audit";
import type { SessionUser } from "@/types";

export async function POST(request: Request) {
  const csrfError = checkMutationOrigin(request);
  if (csrfError) return csrfError;
  try {
    const json = await readJsonBody(request);
    if (!json.ok) return json.response;
    const { body } = json;
    const { name, username, password, instansi } = body;

    // 1. Validasi input
    if (!name || typeof name !== "string" || name.trim().length < 3) {
      return NextResponse.json(
        { error: "Nama lengkap wajib diisi minimal 3 karakter" },
        { status: 400 }
      );
    }

    if (!username || typeof username !== "string" || username.trim().length < 4) {
      return NextResponse.json(
        { error: "Nama pengguna (username) wajib diisi minimal 4 karakter" },
        { status: 400 }
      );
    }

    // Hanya karakter alfanumerik dan garis bawah
    const cleanUsername = username.trim().toLowerCase();
    if (!/^[a-z0-9_.-]+$/.test(cleanUsername)) {
      return NextResponse.json(
        { error: "Username hanya boleh mengandung huruf kecil, angka, titik, atau garis bawah" },
        { status: 400 }
      );
    }

    if (!password || typeof password !== "string" || password.length < 6) {
      return NextResponse.json(
        { error: "Kata sandi wajib diisi minimal 6 karakter" },
        { status: 400 }
      );
    }
    if (isRetiredDemoPassword(password) || Buffer.byteLength(password) > 72) {
      return NextResponse.json({ error: "Kata sandi tidak valid atau melebihi 72 byte." }, { status: 400 });
    }

    // 2. Cek apakah username sudah dipakai
    const existing = await queryOne<{ id: number }>(
      "SELECT id FROM users WHERE LOWER(username) = $1",
      [cleanUsername]
    );

    if (existing) {
      return NextResponse.json(
        { error: "Nama pengguna (username) sudah terdaftar. Silakan pilih username lain." },
        { status: 409 }
      );
    }

    // 3. Hash password
    const hashedPassword = await hashPassword(password);
    const cleanInstansi = typeof instansi === "string" && instansi.trim() ? instansi.trim() : "Masyarakat Umum";

    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      request.headers.get("x-real-ip") ??
      null;

    const newUser = await withTransaction(async (client) => {
      const { rows: [created] } = await client.query<{
        id: number;
        name: string;
        username: string;
        password_version: number;
        must_change_password: boolean;
      }>(
        `INSERT INTO users (name, username, password, role_id, division_id)
         VALUES ($1, $2, $3, 3, NULL)
         RETURNING id, name, username, password_version, must_change_password`,
        [name.trim(), cleanUsername, hashedPassword],
      );
      await writeActivity(client, {
        userId: created.id,
        userName: created.name,
        userRole: "Pengguna Eksternal",
        divisionName: cleanInstansi,
        action: "CREATE_USER",
        entityType: "USER",
        entityId: created.id,
        description: "Mendaftarkan akun pengguna eksternal.",
        ipAddress: ip,
      });
      return created;
    });

    // 6. Buat sesi aktif agar pengguna langsung login
    const sessionUser: SessionUser = {
      id: newUser.id,
      name: newUser.name,
      username: newUser.username,
      role_id: 3,
      role_name: "Pengguna Eksternal",
      division_id: null,
      division_name: null,
      division_code: null,
    };

    const response = NextResponse.json(
      {
        message: "Pendaftaran akun berhasil! Anda telah masuk ke portal publik.",
        user: sessionUser,
      },
      { status: 201 }
    );

    response.headers.set("Set-Cookie", createSessionCookie(newUser));

    return response;
  } catch (error) {
    console.error("Register error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat memproses pendaftaran akun" },
      { status: 500 }
    );
  }
}
