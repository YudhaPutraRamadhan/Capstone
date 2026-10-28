import { NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import type { ProjectDataWithDivision } from "@/types";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim();
    const tahun = searchParams.get("tahun");
    const divisionId = searchParams.get("division_id");

    const pageParam = parseInt(searchParams.get("page") ?? "", 10);
    const limitParam = parseInt(searchParams.get("limit") ?? "", 10);
    const page = Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1;
    const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(limitParam, 100) : 15;

    const conditions: string[] = ["p.is_deleted = FALSE"];
    const params: (string | number)[] = [];
    let paramIdx = 1;

    if (search) {
      conditions.push(`(
        p.nama_proyek ILIKE $${paramIdx} OR 
        p.kode_arsip ILIKE $${paramIdx + 1} OR 
        p.program ILIKE $${paramIdx + 2} OR 
        p.kegiatan ILIKE $${paramIdx + 3} OR 
        p.sub_kegiatan ILIKE $${paramIdx + 4} OR 
        p.lokasi ILIKE $${paramIdx + 5} OR 
        p.deskripsi_singkat ILIKE $${paramIdx + 6}
      )`);
      const term = `%${search}%`;
      params.push(term, term, term, term, term, term, term);
      paramIdx += 7;
    }

    if (tahun && tahun !== "all") {
      const yearNum = parseInt(tahun, 10);
      if (!isNaN(yearNum)) {
        conditions.push(`p.tahun = $${paramIdx}`);
        params.push(yearNum);
        paramIdx += 1;
      }
    }

    if (divisionId && divisionId !== "all") {
      const divNum = parseInt(divisionId, 10);
      if (!isNaN(divNum)) {
        conditions.push(`p.division_id = $${paramIdx}`);
        params.push(divNum);
        paramIdx += 1;
      }
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const baseQuery = `
      FROM project_data p
      JOIN divisions d ON p.division_id = d.id
      ${whereClause}
    `;

    // 16 Kolom Lengkap
    const selectQuery = `
      SELECT
        p.id,
        p.kode_arsip,
        p.tahun,
        p.division_id,
        d.division_name,
        d.code AS division_code,
        p.program,
        p.kegiatan,
        p.sub_kegiatan,
        p.lokasi,
        p.nilai_proyek,
        p.nama_proyek,
        p.deskripsi_singkat,
        p.file_spk,
        p.file_spmk,
        p.file_ba,
        p.file_spektek,
        p.file_rab,
        p.file_asb_drawing,
        p.uploaded_at
      ${baseQuery}
      ORDER BY p.tahun DESC, p.id DESC
    `;

    // Total count
    const totalRow = await queryOne<{ count: string | number }>(
      `SELECT COUNT(*) as count ${baseQuery}`,
      params
    );
    const total = Number(totalRow?.count ?? 0);
    const totalPages = Math.max(1, Math.ceil(total / limit));

    const safePage = Math.min(page, totalPages);
    const safeOffset = (safePage - 1) * limit;

    const projects = await query<ProjectDataWithDivision>(
      `${selectQuery} LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
      [...params, limit, safeOffset]
    );

    return NextResponse.json({
      projects,
      pagination: {
        page: safePage,
        limit,
        total,
        total_pages: totalPages,
      },
    });
  } catch (error) {
    console.error("Public projects API error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat memuat arsip publik" },
      { status: 500 }
    );
  }
}
