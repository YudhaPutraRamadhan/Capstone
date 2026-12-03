import { checkMutationOrigin } from "@/lib/csrf";
import { readJsonBody } from "@/lib/json-body";
import { NextResponse } from "next/server";
import { queryOne, execute } from "@/lib/db";
import { getSession, isSuperAdmin } from "@/lib/auth";
import {
  validateDivisionName,
  validateDivisionCode,
  validateDivisionType,
} from "@/lib/utils";
import type { Division } from "@/types";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PUT(request: Request, context: RouteContext) {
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

    const { id } = await context.params;
    const divId = parseInt(id, 10);
    if (isNaN(divId)) {
      return NextResponse.json({ error: "ID bidang tidak valid" }, { status: 400 });
    }

    const existing = await queryOne<Division>(
      "SELECT id, division_name, type, code FROM divisions WHERE id = $1",
      [divId]
    );
    if (!existing) {
      return NextResponse.json({ error: "Bidang/UPT tidak ditemukan" }, { status: 404 });
    }

    const json = await readJsonBody(request);
    if (!json.ok) return json.response;
    const { body } = json;
    const division_name =
      body.division_name !== undefined
        ? String(body.division_name).trim()
        : existing.division_name;
    const type = body.type !== undefined ? String(body.type).trim() : existing.type;
    const codeInput = body.code === undefined
      ? existing.code
      : typeof body.code === "string" ? body.code.trim() : "";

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
    if (code !== existing.code) {
      const duplicate = await queryOne(
        "SELECT id FROM divisions WHERE code = $1 AND id != $2",
        [code, divId]
      );
      if (duplicate) {
        return NextResponse.json(
          { error: "Kode bidang/UPT sudah digunakan" },
          { status: 400 }
        );
      }
    }

    await execute(
      "UPDATE divisions SET division_name = $1, type = $2, code = $3 WHERE id = $4",
      [division_name, type, code, divId]
    );

    const updated = await queryOne<Division>(
      "SELECT id, division_name, type, code FROM divisions WHERE id = $1",
      [divId]
    );

    return NextResponse.json({
      message: "Bidang/UPT berhasil diperbarui",
      division: updated,
    });
  } catch (error) {
    console.error("Update division error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat memperbarui bidang/UPT" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request, context: RouteContext) {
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

    const { id } = await context.params;
    const divId = parseInt(id, 10);
    if (isNaN(divId)) {
      return NextResponse.json({ error: "ID bidang tidak valid" }, { status: 400 });
    }

    const existing = await queryOne(
      "SELECT id FROM divisions WHERE id = $1",
      [divId]
    );
    if (!existing) {
      return NextResponse.json({ error: "Bidang/UPT tidak ditemukan" }, { status: 404 });
    }

    // Cegah penghapusan bila masih ada pengguna atau proyek yang terikat.
    const userCount = await queryOne<{ count: string | number }>(
      "SELECT COUNT(*) as count FROM users WHERE division_id = $1",
      [divId]
    );
    if (Number(userCount?.count || 0) > 0) {
      return NextResponse.json(
        { error: "Bidang/UPT masih digunakan oleh pengguna. Alihkan pengguna terlebih dahulu." },
        { status: 400 }
      );
    }
    const projectCount = await queryOne<{ count: string | number }>(
      "SELECT COUNT(*) as count FROM project_data WHERE division_id = $1",
      [divId]
    );
    if (Number(projectCount?.count || 0) > 0) {
      return NextResponse.json(
        { error: "Bidang/UPT masih memiliki arsip proyek. Tidak dapat dihapus." },
        { status: 400 }
      );
    }

    await execute("DELETE FROM divisions WHERE id = $1", [divId]);

    return NextResponse.json({ message: "Bidang/UPT berhasil dihapus" });
  } catch (error) {
    console.error("Delete division error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat menghapus bidang/UPT" },
      { status: 500 }
    );
  }
}
