import { NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { escapeCsvField } from "@/lib/utils";
import { getSession } from "@/lib/auth";
import { canArchive } from "@/lib/archive-authorization";

export interface PublicProjectItem {
  id: number;
  kode_arsip: string;
  kode_klasifikasi_arsip: string | null;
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
    const user = await getSession();
    if (!canArchive(user, "view", undefined, "public")) return NextResponse.json({ error: "Akses katalog ditolak." }, { status: 403 });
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

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const baseQuery = `
      FROM project_data p
      JOIN divisions d ON p.division_id = d.id
      ${whereClause}
    `;

    // Proyeksi metadata publik dan status kelengkapan berkas.
    const selectQuery = `
      SELECT
        p.id,
        p.kode_arsip,
        p.kode_klasifikasi_arsip,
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

    // Ekspor laporan (CSV atau Excel) untuk tamu publik
    const exportFormat = (
      searchParams.get("format") ||
      searchParams.get("export") ||
      ""
    ).toLowerCase();
    const isCsvExport = exportFormat === "csv";
    const isXlsxExport =
      exportFormat === "xlsx" || exportFormat === "excel" || exportFormat === "xls";

    if (isCsvExport || isXlsxExport) {
      if (!canArchive(user, "export", undefined, "public")) return NextResponse.json({ error: "Ekspor katalog ditolak." }, { status: 403 });
      const allProjects = await query<PublicProjectItem>(
        `${selectQuery} LIMIT 10000`,
        params
      );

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
        "Berkas SPK",
        "Berkas SPMK",
        "Berkas BA",
        "Berkas Spektek",
        "Berkas RAB",
        "Berkas As-Built Drawing",
        "Tanggal Registrasi",
        "Kode Klasifikasi Arsip",
      ];

      // Baris data mentah (belum di-escape) — dipakai baik untuk CSV maupun Excel.
      const rawRows = allProjects.map((p, idx) => [
        idx + 1,
        p.kode_arsip,
        p.tahun,
        `${p.division_name} (${p.division_code})`,
        p.program || "-",
        p.kegiatan || "-",
        p.sub_kegiatan || "-",
        p.lokasi || "-",
        p.nilai_proyek ?? 0,
        p.nama_proyek,
        p.deskripsi_singkat || "-",
        p.has_spk ? "Tercatat" : "Belum tercatat",
        p.has_spmk ? "Tercatat" : "Belum tercatat",
        p.has_ba ? "Tercatat" : "Belum tercatat",
        p.has_spektek ? "Tercatat" : "Belum tercatat",
        p.has_rab ? "Tercatat" : "Belum tercatat",
        p.has_asb_drawing ? "Tercatat" : "Belum tercatat",
        p.uploaded_at ? String(p.uploaded_at).slice(0, 10) : "-",
        p.kode_klasifikasi_arsip ?? "",
      ]);

      // --- Format Excel (.xlsx) ---
      if (isXlsxExport) {
        const ExcelJS = (await import("exceljs")).default;
        const workbook = new ExcelJS.Workbook();
        workbook.creator = "Katalog Arsip Publik DPUPKP Kota Yogyakarta";
        workbook.created = new Date();

        const sheet = workbook.addWorksheet("Katalog Arsip Publik", {
          views: [{ state: "frozen", ySplit: 1 }],
        });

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

        // Kolom "Nilai Proyek" (indeks 9) diformat sebagai angka
        const nilaiColumn = sheet.getColumn(9);
        nilaiColumn.numFmt = '#,##0';
        nilaiColumn.alignment = { horizontal: "right" };

        const buffer = await workbook.xlsx.writeBuffer();
        const filename = `katalog_arsip_publik_dpupkp_${new Date().toISOString().slice(0, 10)}.xlsx`;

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
