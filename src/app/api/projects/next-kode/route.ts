import { NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET(request: Request) {
  try {
    const user = await getSession();
    if (!user) {
      return NextResponse.json(
        { error: "Sesi tidak ditemukan atau belum login" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const tahunParam = searchParams.get("tahun");
    const divisionIdParam =
      searchParams.get("division_id") ||
      (user.division_id ? String(user.division_id) : "");

    const currentYear = new Date().getFullYear();
    const tahunNum = parseInt(tahunParam || String(currentYear), 10) || currentYear;
    const divisionIdNum = parseInt(divisionIdParam, 10);

    if (!divisionIdNum || isNaN(divisionIdNum)) {
      return NextResponse.json({
        nextKode: "",
        message: "Pilih divisi/unit kerja terlebih dahulu.",
      });
    }

    const division = await queryOne<{ id: number; code: string }>(
      "SELECT id, code FROM divisions WHERE id = $1",
      [divisionIdNum]
    );

    if (!division) {
      return NextResponse.json(
        { error: "Divisi tidak ditemukan" },
        { status: 404 }
      );
    }

    const divCode = division.code.toUpperCase();
    const prefix = `ARS-${tahunNum}-${divCode}-%`;

    // Cari seluruh kode arsip yang ada untuk tahun dan bidang tersebut
    const existingRows = await query<{ kode_arsip: string }>(
      "SELECT kode_arsip FROM project_data WHERE tahun = $1 AND division_id = $2 AND kode_arsip LIKE $3",
      [tahunNum, divisionIdNum, prefix]
    );

    let maxSeq = 0;
    for (const row of existingRows) {
      const parts = row.kode_arsip.trim().split("-");
      if (parts.length >= 4) {
        const lastPart = parts[parts.length - 1];
        const seq = parseInt(lastPart, 10);
        if (!isNaN(seq) && seq > maxSeq) {
          maxSeq = seq;
        }
      }
    }

    const nextSeq = maxSeq + 1;
    const padded = String(nextSeq).padStart(3, "0");
    const nextKode = `ARS-${tahunNum}-${divCode}-${padded}`;

    return NextResponse.json({
      nextKode,
      tahun: tahunNum,
      division_id: divisionIdNum,
      division_code: divCode,
      next_sequence: nextSeq,
    });
  } catch (error) {
    console.error("Error generating next kode arsip:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat menghitung kode arsip otomatis" },
      { status: 500 }
    );
  }
}
