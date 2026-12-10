import { NextResponse } from "next/server";
import { ArchiveAccessError, requireArchiveAccess } from "@/lib/archive-access";
import { getSession } from "@/lib/auth";
import { query } from "@/lib/db";
import type { ArchiveClassification } from "@/types";

export async function GET(request: Request) {
  try {
    requireArchiveAccess(await getSession(), "view");
    const term = (new URL(request.url).searchParams.get("q")?.trim() || "600").slice(0, 100);
    const matches = await query<ArchiveClassification>(
      `SELECT code, title, source_page
       FROM archive_classifications
       WHERE starts_with(code, $1) OR strpos(lower(title), lower($1)) > 0
       ORDER BY (code = $1) DESC, starts_with(code, $1) DESC, string_to_array(code, '.')::int[]
       LIMIT 25`,
      [term],
    );
    return NextResponse.json(matches, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof ArchiveAccessError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Gagal mencari kode klasifikasi arsip:", error);
    return NextResponse.json({ error: "Daftar klasifikasi arsip tidak dapat dimuat." }, { status: 500 });
  }
}
