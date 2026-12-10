import { checkMutationOrigin } from "@/lib/csrf";
import { readJsonBody } from "@/lib/json-body";
import { NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { getSession, isSuperAdmin } from "@/lib/auth";
import type { ProjectDataWithDivision } from "@/types";
import { logActivity } from "@/lib/audit";
import { ARCHIVE_CODE_CONFLICT, isArchiveCodeConflict } from "@/lib/archive-code";
import { requireArchiveClassification } from "@/lib/archive-classification";
import { ArchiveAccessError, requireArchiveAccess, withArchiveWrite } from "@/lib/archive-access";
import { archiveDto, canArchive, hasArchiveFile, type ArchiveFileField } from "@/lib/archive-authorization";
import { authorizeAttachments } from "@/lib/attachment-access";
import {
  escapeCsvField,
  isDocumentComplete,
  countDocuments,
  validateKodeArsip,
  validateProjectText,
  validateNilaiProyek,
} from "@/lib/utils";

function exportFilename(project: ProjectDataWithDivision, field: ArchiveFileField) {
  return project[field] ? project[field]!.split("/").pop() || "Ada" : hasArchiveFile(project, field) ? "Ada (akses dibatasi)" : "Kosong";
}

export async function GET(request: Request) {
  try {
    const user = await getSession();
    requireArchiveAccess(user, "view");

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim();
    const tahun = searchParams.get("tahun");
    const divisionId = searchParams.get("division_id");
    const status = searchParams.get("status")?.toLowerCase();
    const isTrash = searchParams.get("trash") === "true";
    if (isTrash && !canArchive(user, "view", { division_id: null, is_deleted: true })) {
      throw new ArchiveAccessError(403, "Kotak sampah hanya dapat diakses Super Admin.");
    }

    // Parameter pengurutan (sorting)
    const sortParam = (searchParams.get("sort") || "recent").toLowerCase();
    const orderParam = (searchParams.get("order") || "desc").toLowerCase();
    const orderDir = orderParam === "asc" ? "ASC" : "DESC";

    const DOC_COUNT_EXPR = `(
      CASE WHEN p.file_spk IS NOT NULL AND p.file_spk != '' THEN 1 ELSE 0 END +
      CASE WHEN p.file_spmk IS NOT NULL AND p.file_spmk != '' THEN 1 ELSE 0 END +
      CASE WHEN p.file_ba IS NOT NULL AND p.file_ba != '' THEN 1 ELSE 0 END +
      CASE WHEN p.file_spektek IS NOT NULL AND p.file_spektek != '' THEN 1 ELSE 0 END +
      CASE WHEN p.file_rab IS NOT NULL AND p.file_rab != '' THEN 1 ELSE 0 END +
      CASE WHEN p.file_asb_drawing IS NOT NULL AND p.file_asb_drawing != '' THEN 1 ELSE 0 END
    )`;

    let orderByClause = "ORDER BY p.id DESC";
    if (sortParam === "tahun") {
      orderByClause = `ORDER BY p.tahun ${orderDir}, p.id DESC`;
    } else if (sortParam === "nilai" || sortParam === "nilai_proyek") {
      orderByClause = `ORDER BY p.nilai_proyek ${orderDir}, p.id DESC`;
    } else if (sortParam === "status" || sortParam === "berkas") {
      orderByClause = `ORDER BY ${DOC_COUNT_EXPR} ${orderDir}, p.id DESC`;
    } else if (sortParam === "recent" || sortParam === "terbaru") {
      orderByClause = `ORDER BY p.id ${orderDir}`;
    }

    // Parameter paginasi (opsional)
    const pageParam = parseInt(searchParams.get("page") ?? "", 10);
    const limitParam = parseInt(searchParams.get("limit") ?? "", 10);
    const hasPagination = Number.isFinite(pageParam) || Number.isFinite(limitParam);
    const page = Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1;
    const limit =
      Number.isFinite(limitParam) && limitParam > 0
        ? Math.min(limitParam, 100)
        : 10;

    const conditions: string[] = [isTrash ? "p.is_deleted = TRUE" : "p.is_deleted = FALSE"];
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
        p.deskripsi_singkat ILIKE $${paramIdx + 6} OR
        p.kode_klasifikasi_arsip ILIKE $${paramIdx + 7}
      )`);
      const term = `%${search}%`;
      params.push(term, term, term, term, term, term, term, term);
      paramIdx += 8;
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
      LEFT JOIN users del_u ON p.deleted_by = del_u.id
      ${whereClause}
    `;

    const selectQuery = `
      SELECT
        p.*,
        d.division_name,
        d.code AS division_code,
        COALESCE(u.name, 'Sistem') AS uploader_name,
        del_u.name AS deleted_by_name
      ${baseQuery}
      ${orderByClause}
    `;

    // Ekspor laporan (CSV atau Excel) — Internal Pegawai / Reporting Pimpinan
    const exportFormat = (
      searchParams.get("format") ||
      searchParams.get("export") ||
      ""
    ).toLowerCase();
    const isCsvExport = exportFormat === "csv";
    const isXlsxExport =
      exportFormat === "xlsx" || exportFormat === "excel" || exportFormat === "xls";

    if (isCsvExport || isXlsxExport) {
      requireArchiveAccess(user, "export", isTrash ? { division_id: null, is_deleted: true } : undefined);
      const allProjects = (await query<ProjectDataWithDivision>(selectQuery, params)).map((project) => archiveDto(user, project));

      const headers = [
        "No",
        "Nomor Registrasi Arsip",
        "Tahun Anggaran",
        "Bidang / Unit Kerja",
        "Program",
        "Kegiatan",
        "Sub Kegiatan",
        "Lokasi",
        "Nilai Proyek (Rp)",
        "Nama Proyek (Judul)",
        "Deskripsi Singkat",
        "Status Kelengkapan",
        "Jumlah Berkas",
        "File SPK",
        "File SPMK",
        "File BA",
        "File Spektek",
        "File RAB",
        "File As-Built Drawing",
        "Tanggal Registrasi",
        "Petugas Pengunggah",
        "Status Arsip",
        "Kode Klasifikasi Arsip",
      ];

      // Baris data mentah (belum di-escape) — dipakai baik untuk CSV maupun Excel.
      const rawRows = allProjects.map((p, idx) => {
        const docCount = countDocuments(p);
        const isComplete = isDocumentComplete(p);
        return [
          idx + 1,
          p.kode_arsip,
          p.tahun,
          `${p.division_name || "-"} (${p.division_code || "-"})`,
          p.program || "-",
          p.kegiatan || "-",
          p.sub_kegiatan || "-",
          p.lokasi || "-",
          p.nilai_proyek ?? 0,
          p.nama_proyek,
          p.deskripsi_singkat || "-",
          isComplete ? "Lengkap" : "Belum Lengkap",
          `${docCount.filled} dari ${docCount.total} berkas`,
          ...(["file_spk", "file_spmk", "file_ba", "file_spektek", "file_rab", "file_asb_drawing"] as const).map((field) => exportFilename(p, field)),
          p.uploaded_at ? String(p.uploaded_at).slice(0, 10) : "-",
          p.uploader_name || "-",
          p.is_deleted ? "Kotak Sampah" : "Aktif",
          p.kode_klasifikasi_arsip ?? "",
        ];
      });

      await logActivity({
        userId: user.id,
        userName: user.name,
        userRole: user.role_name,
        divisionName: user.division_name,
        action: isXlsxExport ? "EXPORT_XLSX" : "EXPORT_CSV",
        entityType: "REPORT",
        entityId: isTrash ? "TRASH" : "ACTIVE",
        description: `Mengekspor laporan data arsip ${isTrash ? "kotak sampah" : "aktif"} ke format ${isXlsxExport ? "Excel (.xlsx)" : "CSV"} (${allProjects.length} data)`,
      });

      // --- Format Excel (.xlsx) ---
      if (isXlsxExport) {
        const ExcelJS = (await import("exceljs")).default;
        const workbook = new ExcelJS.Workbook();
        workbook.creator = "Sistem Arsip Pekerjaan — DPUPKP Kota Yogyakarta";
        workbook.created = new Date();

        const sheet = workbook.addWorksheet(
          isTrash ? "Kotak Sampah" : "Daftar Arsip",
          {
            views: [{ state: "frozen", ySplit: 1 }],
          }
        );

        sheet.columns = headers.map((header, index) => ({
          header,
          key: `col${index}`,
          width: index === 0 ? 6 : index === 9 ? 34 : 18,
        }));

        rawRows.forEach((row) => {
          sheet.addRow(row);
        });

        // Styling header
        const headerRow = sheet.getRow(1);
        headerRow.height = 30;
        headerRow.eachCell((cell) => {
          cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FF31386F" },
          };
          cell.alignment = {
            vertical: "middle",
            horizontal: "center",
            wrapText: true,
          };
          cell.border = {
            top: { style: "thin", color: { argb: "FF31386F" } },
            left: { style: "thin", color: { argb: "FF31386F" } },
            bottom: { style: "thin", color: { argb: "FF31386F" } },
            right: { style: "thin", color: { argb: "FF31386F" } },
          };
        });

        // Zebra striping + border pada baris data
        rawRows.forEach((_row, rowIndex) => {
          const dataRow = sheet.getRow(rowIndex + 2);
          dataRow.eachCell((cell) => {
            cell.border = {
              top: { style: "thin", color: { argb: "FFDEE3E9" } },
              left: { style: "thin", color: { argb: "FFDEE3E9" } },
              bottom: { style: "thin", color: { argb: "FFDEE3E9" } },
              right: { style: "thin", color: { argb: "FFDEE3E9" } },
            };
            if (rowIndex % 2 === 1) {
              cell.fill = {
                type: "pattern",
                pattern: "solid",
                fgColor: { argb: "FFF8FAFC" },
              };
            }
          });
        });

        // Kolom "Nilai Proyek" (indeks 9) diformat sebagai angka Rupiah
        const nilaiColumn = sheet.getColumn(9);
        nilaiColumn.numFmt = '#,##0';
        nilaiColumn.alignment = { horizontal: "right" };

        const buffer = await workbook.xlsx.writeBuffer();
        const filename = `laporan_arsip_dpupkp_${isTrash ? "kotak_sampah" : "aktif"}_${new Date().toISOString().slice(0, 10)}.xlsx`;

        return new NextResponse(buffer, {
          status: 200,
          headers: {
            "Content-Type":
              "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "Content-Disposition": `attachment; filename="${filename}"`,
            "Cache-Control": "no-store",
          },
        });
      }

      // --- Format CSV (RFC 4180 dengan UTF-8 BOM) ---
      const csvRows = rawRows.map((row) => row.map(escapeCsvField).join(","));
      const csvContent =
        "\uFEFF" + [headers.map(escapeCsvField).join(","), ...csvRows].join("\r\n");
      const filename = `laporan_arsip_dpupkp_${isTrash ? "kotak_sampah" : "aktif"}_${new Date().toISOString().slice(0, 10)}.csv`;

      return new NextResponse(csvContent, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${filename}"`,
        },
      });
    }

    if (!hasPagination) {
      const projects = await query<ProjectDataWithDivision>(selectQuery, params);
      return NextResponse.json(projects.map((project) => archiveDto(user, project)), { headers: { "Cache-Control": "private, no-store" } });
    }

    // Hitung total baris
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
      data: projects.map((project) => archiveDto(user, project)),
      pagination: {
        page: safePage,
        limit,
        total,
        total_pages: totalPages,
      },
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof ArchiveAccessError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Get projects error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat mengambil data proyek" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const csrfError = checkMutationOrigin(request);
  if (csrfError) return csrfError;
  try {
    const user = await getSession();
    requireArchiveAccess(user, "create");

    const json = await readJsonBody(request);
    if (!json.ok) return json.response;
    const { body } = json;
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

    // Validasi
    if (!nama_proyek || typeof nama_proyek !== "string" || !nama_proyek.trim()) {
      return NextResponse.json(
        { error: "Nama proyek wajib diisi" },
        { status: 400 }
      );
    }

    if (!kode_arsip || typeof kode_arsip !== "string" || !kode_arsip.trim()) {
      return NextResponse.json(
        { error: "Nomor registrasi arsip wajib diisi" },
        { status: 400 }
      );
    }

    const tahunNum = parseInt(tahun, 10);
    if (isNaN(tahunNum) || tahunNum < 2000 || tahunNum > 2030) {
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

    // Pastikan divisi ada
    const divCheck = await queryOne<{ id: number; code: string }>(
      "SELECT id, code FROM divisions WHERE id = $1",
      [finalDivisionId]
    );
    if (!divCheck) {
      return NextResponse.json(
        { error: "Divisi yang dipilih tidak ditemukan" },
        { status: 400 }
      );
    }

    // Nomor registrasi arsip diisi manual dan unik.
    const finalKodeArsip = String(kode_arsip || "").trim().toUpperCase();
    const kodeCheck = validateKodeArsip(finalKodeArsip);
    if (!kodeCheck.valid) {
      return NextResponse.json(
        { error: kodeCheck.message },
        { status: 400 }
      );
    }

    // Validasi Teks Proyek (mencegah teks acak, pure angka, dan simbol terlarang)
    const namaCheck = validateProjectText("Nama Proyek", nama_proyek, 8, true, 2);
    if (!namaCheck.valid) {
      return NextResponse.json(
        { error: namaCheck.message },
        { status: 400 }
      );
    }

    const lokasiCheck = validateProjectText("Lokasi", lokasi || "", 4, true, 1);
    if (!lokasiCheck.valid) {
      return NextResponse.json(
        { error: lokasiCheck.message },
        { status: 400 }
      );
    }

    const programCheck = validateProjectText("Program", program || "", 6, true, 2);
    if (!programCheck.valid) {
      return NextResponse.json(
        { error: programCheck.message },
        { status: 400 }
      );
    }

    const kegiatanCheck = validateProjectText("Kegiatan", kegiatan || "", 6, true, 2);
    if (!kegiatanCheck.valid) {
      return NextResponse.json(
        { error: kegiatanCheck.message },
        { status: 400 }
      );
    }

    if (sub_kegiatan && typeof sub_kegiatan === "string" && sub_kegiatan.trim()) {
      const subKegCheck = validateProjectText("Sub Kegiatan", sub_kegiatan, 3, false, 1);
      if (!subKegCheck.valid) {
        return NextResponse.json(
          { error: subKegCheck.message },
          { status: 400 }
        );
      }
    }

    if (deskripsi_singkat && typeof deskripsi_singkat === "string" && deskripsi_singkat.trim()) {
      const deskCheck = validateProjectText("Deskripsi Singkat", deskripsi_singkat, 5, false, 2);
      if (!deskCheck.valid) {
        return NextResponse.json(
          { error: deskCheck.message },
          { status: 400 }
        );
      }
    }

    // Validasi Nilai Proyek (harus > 0)
    const nilaiCheck = validateNilaiProyek(nilai_proyek);
    if (!nilaiCheck.valid) {
      return NextResponse.json(
        { error: nilaiCheck.message },
        { status: 400 }
      );
    }

    const numericNilaiProyek = typeof nilai_proyek === "number" ? nilai_proyek : parseInt(nilai_proyek || "0", 10) || 0;

    requireArchiveAccess(user, "create", { division_id: finalDivisionId });
    const classificationCode = await requireArchiveClassification(body.kode_klasifikasi_arsip);
    const newProject = await withArchiveWrite(async (client) => {
      const attachments = await authorizeAttachments(user, { file_spk, file_spmk, file_ba, file_spektek, file_rab, file_asb_drawing }, body.uploadReceipts, client);
      const insertResult = (await client.query<{ id: number }>(
      `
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
        uploaded_by,
        kode_klasifikasi_arsip
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, NOW(), $17, $18)
      RETURNING id
      `,
      [
        finalKodeArsip,
        tahunNum,
        finalDivisionId,
        program?.trim() || "",
        kegiatan?.trim() || "",
        sub_kegiatan?.trim() || "",
        lokasi?.trim() || "",
        numericNilaiProyek,
        nama_proyek.trim(),
        deskripsi_singkat?.trim() || "",
        attachments.file_spk,
        attachments.file_spmk,
        attachments.file_ba,
        attachments.file_spektek,
        attachments.file_rab,
        attachments.file_asb_drawing,
        user.id,
        classificationCode,
      ]
      )).rows[0];

      return (await client.query<ProjectDataWithDivision>(
      `
      SELECT 
        p.*,
        d.division_name,
        d.code AS division_code,
        COALESCE(u.name, 'Sistem') AS uploader_name,
        del_u.name AS deleted_by_name
      FROM project_data p
      JOIN divisions d ON p.division_id = d.id
      LEFT JOIN users u ON p.uploaded_by = u.id
      LEFT JOIN users del_u ON p.deleted_by = del_u.id
      WHERE p.id = $1
      `,
        [insertResult.id]
      )).rows[0];
    });

    if (newProject) {
      await logActivity({
        userId: user.id,
        userName: user.name,
        userRole: user.role_name,
        divisionName: user.division_name,
        action: "CREATE_PROJECT",
        entityType: "PROJECT",
        entityId: newProject.id,
        description: `Menambahkan proyek baru '${newProject.nama_proyek}' (${newProject.kode_arsip})`,
      });
    }

    return NextResponse.json(
      {
        message: "Data proyek berhasil ditambahkan",
        project: archiveDto(user, newProject),
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof ArchiveAccessError) return NextResponse.json({ error: error.message }, { status: error.status });
    if ((error as { code?: string }).code === "P0002") {
      return NextResponse.json({ error: "Lampiran telah dihapus. Unggah kembali berkas tersebut." }, { status: 409 });
    }
    if (isArchiveCodeConflict(error)) {
      return NextResponse.json({ error: ARCHIVE_CODE_CONFLICT }, { status: 409 });
    }
    console.error("Create project error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat menambahkan data proyek" },
      { status: 500 }
    );
  }
}
