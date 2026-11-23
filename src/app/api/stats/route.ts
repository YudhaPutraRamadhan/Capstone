import { NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { getSession } from "@/lib/auth";
import type { DashboardStats } from "@/types";
import { ArchiveAccessError, requireArchiveAccess } from "@/lib/archive-access";

export async function GET() {
  try {
    const user = await getSession();
    requireArchiveAccess(user, "view");

    // 1. Total arsip
    const totalRow = await queryOne<{ count: string | number }>(
      "SELECT COUNT(*) as count FROM project_data WHERE is_deleted = FALSE"
    );
    const total_arsip = Number(totalRow?.count || 0);

    // 1b. Total nilai proyek aktif
    const nilaiRow = await queryOne<{ total_nilai: string | number }>(
      "SELECT COALESCE(SUM(nilai_proyek), 0) as total_nilai FROM project_data WHERE is_deleted = FALSE"
    );
    const total_nilai_proyek = Number(nilaiRow?.total_nilai || 0);

    // 2. Arsip bidang saya
    let arsip_bidang_saya = 0;
    if (user.division_id) {
      const bidangRow = await queryOne<{ count: string | number }>(
        "SELECT COUNT(*) as count FROM project_data WHERE division_id = $1 AND is_deleted = FALSE",
        [user.division_id]
      );
      arsip_bidang_saya = Number(bidangRow?.count || 0);
    } else {
      // Super Admin without a specific division
      arsip_bidang_saya = total_arsip;
    }

    // 3. File terbaru (uploaded in last 30 days)
    const terbaruRow = await queryOne<{ count: string | number }>(`
      SELECT COUNT(*) as count 
      FROM project_data 
      WHERE is_deleted = FALSE AND uploaded_at IS NOT NULL 
        AND uploaded_at >= NOW() - INTERVAL '30 days'
    `);
    const file_terbaru = Number(terbaruRow?.count || 0);

    // 4. Status dokumen counts & Dokumen belum lengkap
    const statusRow = await queryOne<{
      lengkap_count: string | number | null;
      belum_lengkap_count: string | number | null;
    }>(`
      SELECT 
        SUM(CASE WHEN 
          file_spk IS NOT NULL AND file_spk != '' AND
          file_spmk IS NOT NULL AND file_spmk != '' AND
          file_ba IS NOT NULL AND file_ba != '' AND
          file_spektek IS NOT NULL AND file_spektek != '' AND
          file_rab IS NOT NULL AND file_rab != '' AND
          file_asb_drawing IS NOT NULL AND file_asb_drawing != ''
        THEN 1 ELSE 0 END) as lengkap_count,
        SUM(CASE WHEN 
          file_spk IS NULL OR file_spk = '' OR
          file_spmk IS NULL OR file_spmk = '' OR
          file_ba IS NULL OR file_ba = '' OR
          file_spektek IS NULL OR file_spektek = '' OR
          file_rab IS NULL OR file_rab = '' OR
          file_asb_drawing IS NULL OR file_asb_drawing = ''
        THEN 1 ELSE 0 END) as belum_lengkap_count
      FROM project_data
    `);

    const lengkapCount = Number(statusRow?.lengkap_count || 0);
    const belumLengkapCount = Number(statusRow?.belum_lengkap_count || 0);
    const dokumen_belum_lengkap = belumLengkapCount;

    // 5. Arsip per bidang
    const arsipPerBidangRows = await query<{ division_name: string; count: string | number }>(`
      SELECT 
        d.division_name, 
        COUNT(p.id) as count
      FROM divisions d
      LEFT JOIN project_data p ON d.id = p.division_id
      GROUP BY d.id, d.division_name
      ORDER BY count DESC, d.id ASC
    `);

    // 6. Arsip per tahun
    const arsipPerTahunRows = await query<{ tahun: number; count: string | number }>(`
      SELECT 
        tahun, 
        COUNT(*) as count
      FROM project_data
      WHERE tahun IS NOT NULL
      GROUP BY tahun
      ORDER BY tahun ASC
    `);

    // 7. Statistik Akses Portal 1 Tahun
    const trafficRow = await queryOne<{ total: string | number; unique_ip: string | number }>(
      `SELECT COUNT(*) as total, NULL::bigint as unique_ip
       FROM guest_books
       WHERE created_at >= NOW() - INTERVAL '1 year'`
    );

    const monthlyTraffic = await query<{
      month_key: string;
      month_label: string;
      total_akses: string | number;
      unique_visitors: string | number;
    }>(
      `SELECT 
         TO_CHAR(created_at, 'YYYY-MM') as month_key,
         TO_CHAR(created_at, 'Mon YYYY') as month_label,
         COUNT(*) as total_akses,
         NULL::bigint as unique_visitors
       FROM guest_books
       WHERE created_at >= NOW() - INTERVAL '1 year'
       GROUP BY month_key, month_label
       ORDER BY month_key ASC`
    );

    const stats: DashboardStats = {
      total_arsip,
      total_nilai_proyek,
      arsip_bidang_saya,
      file_terbaru,
      dokumen_belum_lengkap,
      arsip_per_bidang: arsipPerBidangRows.map((r) => ({
        division_name: r.division_name,
        count: Number(r.count),
      })),
      arsip_per_tahun: arsipPerTahunRows.map((r) => ({
        tahun: Number(r.tahun),
        count: Number(r.count),
      })),
      status_dokumen: [
        { status: "Lengkap", count: lengkapCount },
        { status: "Belum Lengkap", count: belumLengkapCount },
      ],
      total_kunjungan_tahunan: Number(trafficRow?.total || 0),
      pengunjung_unik_tahunan: null,
      tren_kunjungan_tahunan: monthlyTraffic.map((m) => ({
        month_label: m.month_label,
        total_akses: Number(m.total_akses),
        unique_visitors: null,
      })),
    };

    return NextResponse.json(stats);
  } catch (error) {
    if (error instanceof ArchiveAccessError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Get stats error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat mengambil data statistik" },
      { status: 500 }
    );
  }
}
