import { checkMutationOrigin } from "@/lib/csrf";
import { readJsonBody } from "@/lib/json-body";
import { NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { getSession, isSuperAdmin } from "@/lib/auth";
import {
  validateDivisionName,
  validateDivisionCode,
  validateDivisionType,
} from "@/lib/utils";
import type { Division } from "@/types";
import { ArchiveAccessError, requireArchiveAccess } from "@/lib/archive-access";

export async function GET() {
  try {
    const user = await getSession();
    requireArchiveAccess(user, "view");

    const divisions = await query<Division>(
      "SELECT id, division_name, type, code FROM divisions ORDER BY id ASC"
    );

    return NextResponse.json(divisions);
  } catch (error) {
    if (error instanceof ArchiveAccessError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Get divisions error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat mengambil data divisi" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const csrfError = checkMutationOrigin(request);
  if (csrfError) return csrfError;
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

    const json = await readJsonBody(request);
    if (!json.ok) return json.response;
    const { body } = json;
    const division_name = String(body.division_name || "").trim();
    const type = String(body.type || "").trim();
    const codeInput = typeof body.code === "string" ? body.code.trim() : "";

    const nameCheck = validateDivisionName(division_name);
    if (!nameCheck.valid) {
      return NextResponse.json({ error: nameCheck.message }, { status: 400 });
    }

    const typeCheck = validateDivisionType(type);
    if (!typeCheck.valid) {
      return NextResponse.json({ error: typeCheck.message }, { status: 400 });
    }

    const codeCheck = validateDivisionCode(codeInput);
    if (!codeCheck.valid) {
      return NextResponse.json({ error: codeCheck.message }, { status: 400 });
    }

    const code = codeInput.toUpperCase();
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
