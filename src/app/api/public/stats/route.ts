import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

/**
 * Endpoint statistik publik untuk halaman landing page.
 *
 * Hanya mengembalikan angka agregat (tidak ada data pengguna, kredensial,
 * maupun metadata proyek individual). Endpoint ini sengaja TIDAK memerlukan
 * sesi karena seluruh isinya merupakan informasi yang sudah terbuka publik
 * (jumlah arsip, jumlah unit kerja, dan tingkat kelengkapan dokumen).
 */

export interface PublicStats {
  total_arsip: number;
  total_nilai_proyek: number;
  total_divisi: number;
  total_bidang: number;
  total_upt: number;
  total_sekretariat: number;
  dokumen_lengkap: number;
  dokumen_belum_lengkap: number;
  arsip_per_bidang: { division_name: string; code: string; count: number }[];
  arsip_per_tahun: { tahun: number; count: number }[];
}

export async function GET() {
  try {
    const db = getDb();

    const totalRow = db
      .prepare(
        `SELECT COUNT(*) as count, COALESCE(SUM(nilai_proyek), 0) as total_nilai
         FROM project_data`
      )
      .get() as { count: number; total_nilai: number };

    const divisiRow = db
      .prepare(
        `SELECT
           COUNT(*) as total,
           SUM(CASE WHEN type = 'Bidang' THEN 1 ELSE 0 END) as bidang,
           SUM(CASE WHEN type = 'UPT' THEN 1 ELSE 0 END) as upt,
           SUM(CASE WHEN type = 'Sekretariat' THEN 1 ELSE 0 END) as sekretariat
         FROM divisions`
      )
      .get() as {
      total: number;
      bidang: number;
      upt: number;
      sekretariat: number;
    };

    const kelengkapanRow = db
      .prepare(
        `SELECT
           SUM(CASE WHEN
             file_spk IS NOT NULL AND file_spk != '' AND
             file_spmk IS NOT NULL AND file_spmk != '' AND
             file_ba IS NOT NULL AND file_ba != '' AND
             file_spektek IS NOT NULL AND file_spektek != '' AND
             file_rab IS NOT NULL AND file_rab != '' AND
             file_asb_drawing IS NOT NULL AND file_asb_drawing != ''
           THEN 1 ELSE 0 END) as lengkap,
           SUM(CASE WHEN
             file_spk IS NULL OR file_spk = '' OR
             file_spmk IS NULL OR file_spmk = '' OR
             file_ba IS NULL OR file_ba = '' OR
             file_spektek IS NULL OR file_spektek = '' OR
             file_rab IS NULL OR file_rab = '' OR
             file_asb_drawing IS NULL OR file_asb_drawing = ''
           THEN 1 ELSE 0 END) as belum_lengkap
         FROM project_data`
      )
      .get() as { lengkap: number | null; belum_lengkap: number | null };

    const perBidang = db
      .prepare(
        `SELECT d.division_name, d.code, COUNT(p.id) as count
         FROM divisions d
         LEFT JOIN project_data p ON d.id = p.division_id
         GROUP BY d.id, d.division_name, d.code
         ORDER BY count DESC, d.id ASC`
      )
      .all() as { division_name: string; code: string; count: number }[];

    const perTahun = db
      .prepare(
        `SELECT tahun, COUNT(*) as count
         FROM project_data
         WHERE tahun IS NOT NULL
         GROUP BY tahun
         ORDER BY tahun DESC
         LIMIT 5`
      )
      .all() as { tahun: number; count: number }[];

    const stats: PublicStats = {
      total_arsip: totalRow.count || 0,
      total_nilai_proyek: totalRow.total_nilai || 0,
      total_divisi: divisiRow.total || 0,
      total_bidang: divisiRow.bidang || 0,
      total_upt: divisiRow.upt || 0,
      total_sekretariat: divisiRow.sekretariat || 0,
      dokumen_lengkap: kelengkapanRow.lengkap || 0,
      dokumen_belum_lengkap: kelengkapanRow.belum_lengkap || 0,
      arsip_per_bidang: perBidang.map((r) => ({
        division_name: r.division_name,
        code: r.code,
        count: r.count,
      })),
      arsip_per_tahun: perTahun.map((r) => ({
        tahun: r.tahun,
        count: r.count,
      })),
    };

    return NextResponse.json(stats, {
      headers: {
        // Data agregat rarely berubah — izinkan cache singkat.
        "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
      },
    });
  } catch (error) {
    console.error("Get public stats error:", error);
    return NextResponse.json(
      { error: "Statistik publik tidak dapat dimuat" },
      { status: 500 }
    );
  }
}
