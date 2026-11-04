import { NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { escapeCsvField } from "@/lib/utils";

export interface PublicProjectItem {
  id: number;
  kode_arsip: string;
  tahun: number;
  division_id: number;
  division_name: string;
  division_code: string;
  program: string;
  kegiatan: string;
  sub_kegiatan: string;
  lokasi: string;
  nilai_proyek: number;
  nama_proyek: string;
  deskripsi_singkat: string;
  has_spk: boolean;
  has_spmk: boolean;
  has_ba: boolean;
  has_spektek: boolean;
  has_rab: boolean;
  has_asb_drawing: boolean;
  uploaded_at: string;
}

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

    // 16 Kolom Metadata Publik (URL file fisik TIDAK diekspos demi kepatuhan UU KIP / regulasi dinas)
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
        (p.file_spk IS NOT NULL AND p.file_spk != '') as has_spk,
        (p.file_spmk IS NOT NULL AND p.file_spmk != '') as has_spmk,
        (p.file_ba IS NOT NULL AND p.file_ba != '') as has_ba,
        (p.file_spektek IS NOT NULL AND p.file_spektek != '') as has_spektek,
        (p.file_rab IS NOT NULL AND p.file_rab != '') as has_rab,
        (p.file_asb_drawing IS NOT NULL AND p.file_asb_drawing != '') as has_asb_drawing,
        p.uploaded_at
      ${baseQuery}
      ORDER BY p.tahun DESC, p.id DESC
    `;

    // Ekspor CSV Publik (RFC 4180 dengan UTF-8 BOM untuk Excel)
    const isExport = searchParams.get("export") === "csv" || searchParams.get("format") === "csv";
    if (isExport) {
      const allProjects = await query<PublicProjectItem>(
        `${selectQuery} LIMIT 10000`,
        params
      );

      const headers = [
        "No",
        "Kode Arsip",
        "Tahun Anggaran",
        "Bidang / Unit Kerja",
        "Program",
        "Kegiatan",
        "Sub Kegiatan",
        "Lokasi",
        "Nilai Proyek (Rp)",
        "Nama Proyek (Judul)",
        "Deskripsi Singkat",
        "Berkas SPK",
        "Berkas SPMK",
        "Berkas BA",
        "Berkas Spektek",
        "Berkas RAB",
        "Berkas As-Built Drawing",
        "Tanggal Registrasi",
      ];

      const rows = allProjects.map((p, idx) =>
        [
          escapeCsvField(idx + 1),
          escapeCsvField(p.kode_arsip),
          escapeCsvField(p.tahun),
          escapeCsvField(`${p.division_name} (${p.division_code})`),
          escapeCsvField(p.program || "-"),
          escapeCsvField(p.kegiatan || "-"),
          escapeCsvField(p.sub_kegiatan || "-"),
          escapeCsvField(p.lokasi || "-"),
          escapeCsvField(p.nilai_proyek ?? 0),
          escapeCsvField(p.nama_proyek),
          escapeCsvField(p.deskripsi_singkat || "-"),
          escapeCsvField(p.has_spk ? "Tersedia" : "Tidak Tersedia"),
          escapeCsvField(p.has_spmk ? "Tersedia" : "Tidak Tersedia"),
          escapeCsvField(p.has_ba ? "Tersedia" : "Tidak Tersedia"),
          escapeCsvField(p.has_spektek ? "Tersedia" : "Tidak Tersedia"),
          escapeCsvField(p.has_rab ? "Tersedia" : "Tidak Tersedia"),
          escapeCsvField(p.has_asb_drawing ? "Tersedia" : "Tidak Tersedia"),
          escapeCsvField(p.uploaded_at ? String(p.uploaded_at).slice(0, 10) : "-"),
        ].join(",")
      );

      const csvContent = "\uFEFF" + [headers.map(escapeCsvField).join(","), ...rows].join("\r\n");
      const filename = `katalog_arsip_publik_dpupkp_${new Date().toISOString().slice(0, 10)}.csv`;

      return new NextResponse(csvContent, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${filename}"`,
        },
      });
    }

    // Total count
    const totalRow = await queryOne<{ count: string | number }>(
      `SELECT COUNT(*) as count ${baseQuery}`,
      params
    );
    const total = Number(totalRow?.count ?? 0);
    const totalPages = Math.max(1, Math.ceil(total / limit));

    const safePage = Math.min(page, totalPages);
    const safeOffset = (safePage - 1) * limit;

    const projects = await query<PublicProjectItem>(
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
