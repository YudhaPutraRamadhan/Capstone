import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";

export async function GET() {
  if (!(await getSession())) {
    return NextResponse.json({ error: "Sesi tidak ditemukan atau belum login" }, { status: 401 });
  }
  return NextResponse.json({
    error: "Kode arsip diisi manual. Nomor otomatis sudah dinonaktifkan; keunikan kode diperiksa saat menyimpan arsip.",
  }, { status: 410, headers: { "Cache-Control": "no-store" } });
}
