import { NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { getSession, isSuperAdmin } from "@/lib/auth";
import { escapeCsvField } from "@/lib/utils";
import type { GuestBookEntry } from "@/types";

/** Format timestamp ISO ke format WIB (Asia/Jakarta). */
function formatWIB(iso: string): string {
  try {
    const d = new Date(iso);
    return new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(d) + " WIB";
  } catch {
    return iso;
  }
}

export async function GET(request: Request) {
  try {
    const user = await getSession();
    if (!user) {
      return NextResponse.json(
        { error: "Sesi tidak ditemukan atau belum login" },
        { status: 401 }
      );
    }

    if (!isSuperAdmin(user)) return NextResponse.json({ error: "Hanya administrator yang dapat mengakses buku tamu." }, { status: 403 });

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim();
    const pageParam = parseInt(searchParams.get("page") ?? "", 10);
    const limitParam = parseInt(searchParams.get("limit") ?? "", 10);
    const page = Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1;
    const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(limitParam, 100) : 25;

    const conditions: string[] = [];
    const params: unknown[] = [];
    let paramIdx = 1;

    if (search) {
      conditions.push(`(
        nama ILIKE $${paramIdx} OR 
        alamat ILIKE $${paramIdx + 1} OR 
        keperluan ILIKE $${paramIdx + 2}
      )`);
      const term = `%${search}%`;
      params.push(term, term, term);
      paramIdx += 3;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    // --- Ekspor (CSV atau Excel) ---
    const exportFormat = (
      searchParams.get("format") ||
      searchParams.get("export") ||
      ""
    ).toLowerCase();
    const isCsvExport = exportFormat === "csv";
    const isXlsxExport =
      exportFormat === "xlsx" || exportFormat === "excel" || exportFormat === "xls";

    if (isCsvExport || isXlsxExport) {
      const allEntries = await query<GuestBookEntry>(
        `SELECT id, nama, CASE WHEN alamat IN ('Kota Yogyakarta','Sleman','Bantul','Kulon Progo','Gunungkidul','Luar DIY','Tidak dicatat') THEN alamat ELSE 'Data lama - dibatasi' END AS alamat, '' AS no_telp, CASE WHEN keperluan IN ('Melihat katalog','Informasi proyek','Penelitian','Lainnya') THEN keperluan ELSE NULL END AS keperluan, created_at
         FROM guest_books
         ${whereClause}
         ORDER BY created_at DESC, id DESC
         LIMIT 10000`,
        params
      );

      const headers = [
        "No",
        "Waktu Akses (WIB)",
        "Nama Pengunjung",
        "Wilayah Domisili",
        "Keperluan",
      ];

      const rawRows = allEntries.map((e, idx) => [
        idx + 1,
        formatWIB(e.created_at),
        e.nama,
        e.alamat,
        e.keperluan || "-",
      ]);

      // --- Format Excel (.xlsx) ---
      if (isXlsxExport) {
        const ExcelJS = (await import("exceljs")).default;
        const workbook = new ExcelJS.Workbook();
        workbook.creator = "Buku Tamu Digital — DPUPKP Kota Yogyakarta";
        workbook.created = new Date();

        const sheet = workbook.addWorksheet("Buku Tamu", {
          views: [{ state: "frozen", ySplit: 1 }],
        });

        sheet.columns = headers.map((header, index) => ({
          header,
          key: `col${index}`,
          width: index === 0 ? 6 : index === 1 ? 22 : 28,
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

        const buffer = await workbook.xlsx.writeBuffer();
        const filename = `buku_tamu_dpupkp_${new Date().toISOString().slice(0, 10)}.xlsx`;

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
      const csvRows = rawRows.map((row) =>
        row.map((v) => escapeCsvField(v)).join(",")
      );
      const csvContent =
        "\uFEFF" + [headers.map(escapeCsvField).join(","), ...csvRows].join("\r\n");
      const filename = `buku_tamu_dpupkp_${new Date().toISOString().slice(0, 10)}.csv`;

      return new NextResponse(csvContent, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${filename}"`,
        },
      });
    }

    // 1. Total data filtered
    const countRow = await queryOne<{ count: string | number }>(
      `SELECT COUNT(*) as count FROM guest_books ${whereClause}`,
      params
    );
    const total = Number(countRow?.count || 0);
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const safeOffset = (safePage - 1) * limit;

    // 2. Fetch rows
    const entries = await query<GuestBookEntry>(
      `SELECT id, nama, CASE WHEN alamat IN ('Kota Yogyakarta','Sleman','Bantul','Kulon Progo','Gunungkidul','Luar DIY','Tidak dicatat') THEN alamat ELSE 'Data lama - dibatasi' END AS alamat, '' AS no_telp, CASE WHEN keperluan IN ('Melihat katalog','Informasi proyek','Penelitian','Lainnya') THEN keperluan ELSE NULL END AS keperluan, created_at
       FROM guest_books
       ${whereClause}
       ORDER BY created_at DESC, id DESC
       LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
      [...params, limit, safeOffset]
    );

    // 3. Stats ringkas
    const statsRow = await queryOne<{
      total_semua: string | number;
      bulan_ini: string | number;
      hari_ini: string | number;
    }>(`
      SELECT
        COUNT(*) as total_semua,
        COUNT(CASE WHEN created_at >= DATE_TRUNC('month', NOW()) THEN 1 END) as bulan_ini,
        COUNT(CASE WHEN created_at >= DATE_TRUNC('day', NOW()) THEN 1 END) as hari_ini
      FROM guest_books
    `);

    // 4. Rekap jumlah pengunjung per bulan (untuk filter bulanan di dashboard)
    const monthlyRows = await query<{ month_key: string; total: string | number }>(`
      SELECT
        TO_CHAR(created_at, 'YYYY-MM') as month_key,
        COUNT(*) as total
      FROM guest_books
      GROUP BY month_key
      ORDER BY month_key DESC
    `);

    return NextResponse.json({
      entries,
      pagination: {
        page: safePage,
        limit,
        total,
        total_pages: totalPages,
      },
      stats: {
        total_semua: Number(statsRow?.total_semua || 0),
        bulan_ini: Number(statsRow?.bulan_ini || 0),
        hari_ini: Number(statsRow?.hari_ini || 0),
        bulanan: monthlyRows.map((row) => ({
          month: row.month_key,
          total: Number(row.total || 0),
        })),
      },
    });
  } catch (error) {
    console.error("GET guest-books error:", error);
    return NextResponse.json(
      { error: "Gagal memuat data buku tamu publik" },
      { status: 500 }
    );
  }
}
