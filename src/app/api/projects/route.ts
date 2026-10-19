import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getSession, isSuperAdmin } from "@/lib/auth";
import type { ProjectDataWithDivision } from "@/types";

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
    const search = searchParams.get("search")?.trim();
    const tahun = searchParams.get("tahun");
    const divisionId = searchParams.get("division_id");
    const status = searchParams.get("status")?.toLowerCase();

    // Parameter paginasi (opsional). Bila tidak dikirim, seluruh data
    // dikembalikan agar perilaku lama tetap kompatibel.
    const pageParam = parseInt(searchParams.get("page") ?? "", 10);
    const limitParam = parseInt(searchParams.get("limit") ?? "", 10);
    const hasPagination = Number.isFinite(pageParam) || Number.isFinite(limitParam);
    const page = Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1;
    const limit =
      Number.isFinite(limitParam) && limitParam > 0
        ? Math.min(limitParam, 100)
        : 10;

    const db = getDb();
    const conditions: string[] = [];
    const params: (string | number)[] = [];

    if (search) {
      conditions.push(`(
        p.nama_proyek LIKE ? OR 
        p.kode_arsip LIKE ? OR 
        p.program LIKE ? OR 
        p.kegiatan LIKE ? OR 
        p.sub_kegiatan LIKE ? OR 
        p.lokasi LIKE ? OR 
        p.deskripsi_singkat LIKE ?
      )`);
      const term = `%${search}%`;
      params.push(term, term, term, term, term, term, term);
    }

    if (tahun && tahun !== "all") {
      const yearNum = parseInt(tahun, 10);
      if (!isNaN(yearNum)) {
        conditions.push("p.tahun = ?");
        params.push(yearNum);
      }
    }

    if (divisionId && divisionId !== "all") {
      const divNum = parseInt(divisionId, 10);
      if (!isNaN(divNum)) {
        conditions.push("p.division_id = ?");
        params.push(divNum);
      }
    }

    if (status === "lengkap") {
      conditions.push(`(
        p.file_spk IS NOT NULL AND p.file_spk != '' AND
        p.file_spmk IS NOT NULL AND p.file_spmk != '' AND
        p.file_ba IS NOT NULL AND p.file_ba != '' AND
        p.file_spektek IS NOT NULL AND p.file_spektek != '' AND
        p.file_rab IS NOT NULL AND p.file_rab != '' AND
        p.file_asb_drawing IS NOT NULL AND p.file_asb_drawing != ''
      )`);
    } else if (status === "belum_lengkap" || status === "belum lengkap" || status === "belum") {
      conditions.push(`(
        p.file_spk IS NULL OR p.file_spk = '' OR
        p.file_spmk IS NULL OR p.file_spmk = '' OR
        p.file_ba IS NULL OR p.file_ba = '' OR
        p.file_spektek IS NULL OR p.file_spektek = '' OR
        p.file_rab IS NULL OR p.file_rab = '' OR
        p.file_asb_drawing IS NULL OR p.file_asb_drawing = ''
      )`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const baseQuery = `
      FROM project_data p
      JOIN divisions d ON p.division_id = d.id
      LEFT JOIN users u ON p.uploaded_by = u.id
      ${whereClause}
    `;

    const selectQuery = `
      SELECT
        p.*,
        d.division_name,
        d.code AS division_code,
        COALESCE(u.name, 'Sistem') AS uploader_name
      ${baseQuery}
      ORDER BY p.id DESC
    `;

    if (!hasPagination) {
      // Tanpa parameter paginasi: kembalikan seluruh data (perilaku lama).
      const projects = db.prepare(selectQuery).all(...params) as ProjectDataWithDivision[];
      return NextResponse.json(projects);
    }

    // Hitung total data yang cocok dengan filter.
    const totalRow = db
      .prepare(`SELECT COUNT(*) as count ${baseQuery}`)
      .get(...params) as { count: number };
    const total = totalRow?.count ?? 0;
    const totalPages = Math.max(1, Math.ceil(total / limit));

    // Halaman di luar jangkauan — dikembalikan sebagai array kosong.
    const safePage = Math.min(page, totalPages);
    const safeOffset = (safePage - 1) * limit;

    const projects = db
      .prepare(`${selectQuery} LIMIT ? OFFSET ?`)
      .all(...params, limit, safeOffset) as ProjectDataWithDivision[];

    return NextResponse.json({
      data: projects,
      pagination: {
        page: safePage,
        limit,
        total,
        total_pages: totalPages,
      },
    });
  } catch (error) {
    console.error("Get projects error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat mengambil data proyek" },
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

    const body = await request.json();
    const {
      kode_arsip,
      tahun,
      division_id,
      program,
      kegiatan,
      sub_kegiatan,
      lokasi,
      nilai_proyek,
      nama_proyek,
      deskripsi_singkat,
      file_spk,
      file_spmk,
      file_ba,
      file_spektek,
      file_rab,
      file_asb_drawing,
    } = body;

    // Validation
    if (!nama_proyek || typeof nama_proyek !== "string" || !nama_proyek.trim()) {
      return NextResponse.json(
        { error: "Nama proyek wajib diisi" },
        { status: 400 }
      );
    }

    if (!kode_arsip || typeof kode_arsip !== "string" || !kode_arsip.trim()) {
      return NextResponse.json(
        { error: "Kode arsip wajib diisi" },
        { status: 400 }
      );
    }

    const tahunNum = parseInt(tahun, 10);
    if (isNaN(tahunNum) || tahunNum < 1900 || tahunNum > 2100) {
      return NextResponse.json(
        { error: "Tahun proyek tidak valid" },
        { status: 400 }
      );
    }

    // RBAC: Check division permissions
    let finalDivisionId: number;
    if (isSuperAdmin(user)) {
      if (!division_id) {
        return NextResponse.json(
          { error: "Divisi / Bidang wajib dipilih" },
          { status: 400 }
        );
      }
      finalDivisionId = parseInt(division_id, 10);
    } else {
      if (!user.division_id) {
        return NextResponse.json(
          { error: "Pengguna tidak terdaftar dalam divisi manapun" },
          { status: 403 }
        );
      }
      if (division_id && parseInt(division_id, 10) !== user.division_id) {
        return NextResponse.json(
          { error: "Anda hanya memiliki hak untuk menambah data proyek pada divisi Anda sendiri" },
          { status: 403 }
        );
      }
      finalDivisionId = user.division_id;
    }

    const db = getDb();

    // Verify division exists
    const divCheck = db.prepare("SELECT id FROM divisions WHERE id = ?").get(finalDivisionId);
    if (!divCheck) {
      return NextResponse.json(
        { error: "Divisi yang dipilih tidak ditemukan" },
        { status: 400 }
      );
    }

    const numericNilaiProyek = typeof nilai_proyek === "number" ? nilai_proyek : parseInt(nilai_proyek || "0", 10) || 0;
    const now = new Date().toISOString().replace("T", " ").substring(0, 19);

    const insertStmt = db.prepare(`
      INSERT INTO project_data (
        kode_arsip,
        tahun,
        division_id,
        program,
        kegiatan,
        sub_kegiatan,
        lokasi,
        nilai_proyek,
        nama_proyek,
        deskripsi_singkat,
        file_spk,
        file_spmk,
        file_ba,
        file_spektek,
        file_rab,
        file_asb_drawing,
        uploaded_at,
        uploaded_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const result = insertStmt.run(
      kode_arsip.trim(),
      tahunNum,
      finalDivisionId,
      program?.trim() || "",
      kegiatan?.trim() || "",
      sub_kegiatan?.trim() || "",
      lokasi?.trim() || "",
      numericNilaiProyek,
      nama_proyek.trim(),
      deskripsi_singkat?.trim() || "",
      file_spk || null,
      file_spmk || null,
      file_ba || null,
      file_spektek || null,
      file_rab || null,
      file_asb_drawing || null,
      now,
      user.id
    );

    const newProject = db.prepare(`
      SELECT 
        p.*,
        d.division_name,
        d.code AS division_code,
        COALESCE(u.name, 'Sistem') AS uploader_name
      FROM project_data p
      JOIN divisions d ON p.division_id = d.id
      LEFT JOIN users u ON p.uploaded_by = u.id
      WHERE p.id = ?
    `).get(result.lastInsertRowid) as ProjectDataWithDivision;

    return NextResponse.json(
      {
        message: "Data proyek berhasil ditambahkan",
        project: newProject,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create project error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat menambahkan data proyek" },
      { status: 500 }
    );
  }
}
