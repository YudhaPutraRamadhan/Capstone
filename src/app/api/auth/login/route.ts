import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { createSessionCookie } from "@/lib/auth";
import type { SessionUser } from "@/types";

interface UserRow {
  id: number;
  name: string;
  username: string;
  password: string;
  role_id: number;
  role_name: string;
  division_id: number | null;
  division_name: string | null;
  division_code: string | null;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { username, password } = body;

    if (!username || !password) {
      return NextResponse.json(
        { error: "Username dan password wajib diisi" },
        { status: 400 }
      );
    }

    const db = getDb();
    const stmt = db.prepare(`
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
      WHERE u.username = ?
    `);

    const user = stmt.get(username) as UserRow | undefined;

    if (!user || user.password !== password) {
      return NextResponse.json(
        { error: "Username atau password salah" },
        { status: 401 }
      );
    }

    const sessionUser: SessionUser = {
      id: user.id,
      name: user.name,
      username: user.username,
      role_id: user.role_id,
      role_name: user.role_name,
      division_id: user.division_id,
      division_name: user.division_name,
      division_code: user.division_code,
    };

    const response = NextResponse.json({
      message: "Login berhasil",
      user: sessionUser,
    });

    response.headers.set("Set-Cookie", createSessionCookie(sessionUser));

    return response;
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat login" },
      { status: 500 }
    );
  }
}
