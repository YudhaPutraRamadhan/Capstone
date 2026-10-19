import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getSession } from "@/lib/auth";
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

    const db = getDb();
    const divisions = db
      .prepare("SELECT id, division_name, type, code FROM divisions ORDER BY id ASC")
      .all() as Division[];

    return NextResponse.json(divisions);
  } catch (error) {
    console.error("Get divisions error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat mengambil data divisi" },
      { status: 500 }
    );
  }
}
