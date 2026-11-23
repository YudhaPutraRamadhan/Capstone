import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { ArchiveAccessError, requireArchiveAccess } from "@/lib/archive-access";

export async function GET() {
  try { requireArchiveAccess(await getSession(), "create"); }
  catch (error) {
    if (error instanceof ArchiveAccessError) return NextResponse.json({ error: error.message }, { status: error.status });
    throw error;
  }
  return NextResponse.json({
    error: "Kode arsip diisi manual. Nomor otomatis sudah dinonaktifkan; keunikan kode diperiksa saat menyimpan arsip.",
  }, { status: 410, headers: { "Cache-Control": "no-store" } });
}
