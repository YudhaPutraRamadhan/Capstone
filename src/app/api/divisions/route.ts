import { NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { getSession, isSuperAdmin } from "@/lib/auth";
import type { Division } from "@/types";

export async function GET() {
  try {
    const user = await getSession();
    if (!user) {
      return NextResponse.json(
        { error: "Sesi tidak ditemukan atau belum login" },
        { status: 401 }
      );
    }

    const divisions = await query<Division>(
      "SELECT id, division_name, type, code FROM divisions ORDER BY id ASC"
    );

    return NextResponse.json(divisions);
  } catch (error) {
    console.error("Get divisions error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat mengambil data divisi" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSession();
    if (!user) {
      return NextResponse.json(
        { error: "Sesi tidak ditemukan atau belum login" },
        { status: 401 }
      );
    }
    if (!isSuperAdmin(user)) {
      return NextResponse.json(
        { error: "Akses ditolak. Fitur ini hanya untuk Super Admin" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const division_name = String(body.division_name || "").trim();
    const type = String(body.type || "").trim();
    const code = String(body.code || "").trim();

    if (!division_name) {
      return NextResponse.json(
        { error: "Nama bidang/UPT wajib diisi" },
        { status: 400 }
      );
    }
    if (!type) {
      return NextResponse.json(
        { error: "Tipe bidang/UPT wajib diisi" },
        { status: 400 }
      );
    }
    if (!code) {
      return NextResponse.json(
        { error: "Kode bidang/UPT wajib diisi" },
        { status: 400 }
      );
    }

    const duplicate = await queryOne(
      "SELECT id FROM divisions WHERE code = $1",
      [code]
    );
    if (duplicate) {
      return NextResponse.json(
        { error: "Kode bidang/UPT sudah digunakan" },
        { status: 400 }
      );
    }

    const inserted = await queryOne<Division>(
      `INSERT INTO divisions (division_name, type, code) VALUES ($1, $2, $3) RETURNING id, division_name, type, code`,
      [division_name, type, code]
    );

    return NextResponse.json(
      { message: "Bidang/UPT berhasil ditambahkan", division: inserted },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create division error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat menambahkan bidang/UPT" },
      { status: 500 }
    );
  }
}
