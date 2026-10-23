import { NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";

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
  total_kunjungan_tahunan: number;
  pengunjung_unik_tahunan: number;
  tren_kunjungan_tahunan: {
    month_label: string;
    total_akses: number;
    unique_visitors: number;
  }[];
}

export async function GET() {
  try {
    const totalRow = await queryOne<{ count: string | number; total_nilai: string | number }>(
      `SELECT COUNT(*) as count, COALESCE(SUM(nilai_proyek), 0) as total_nilai
       FROM project_data`
    );

    const divisiRow = await queryOne<{
      total: string | number;
      bidang: string | number;
      upt: string | number;
      sekretariat: string | number;
    }>(
      `SELECT
         COUNT(*) as total,
         SUM(CASE WHEN type = 'Bidang' THEN 1 ELSE 0 END) as bidang,
         SUM(CASE WHEN type = 'UPT' THEN 1 ELSE 0 END) as upt,
         SUM(CASE WHEN type = 'Sekretariat' THEN 1 ELSE 0 END) as sekretariat
       FROM divisions`
    );

    const kelengkapanRow = await queryOne<{
      lengkap: string | number | null;
      belum_lengkap: string | number | null;
    }>(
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
    );

    const perBidang = await query<{ division_name: string; code: string; count: string | number }>(
      `SELECT d.division_name, d.code, COUNT(p.id) as count
       FROM divisions d
       LEFT JOIN project_data p ON d.id = p.division_id
       GROUP BY d.id, d.division_name, d.code
       ORDER BY count DESC, d.id ASC`
    );

    const perTahun = await query<{ tahun: number; count: string | number }>(
      `SELECT tahun, COUNT(*) as count
       FROM project_data
       WHERE tahun IS NOT NULL
       GROUP BY tahun
       ORDER BY tahun DESC
       LIMIT 5`
    );

    // Statistik Kunjungan / Akses 1 Tahun Terakhir
    const trafficRow = await queryOne<{ total: string | number; unique_ip: string | number }>(
      `SELECT COUNT(*) as total, COUNT(DISTINCT ip_hash) as unique_ip
       FROM site_access_logs
       WHERE visited_at >= NOW() - INTERVAL '1 year'`
    );

    const monthlyTraffic = await query<{
      month_key: string;
      month_label: string;
      total_akses: string | number;
      unique_visitors: string | number;
    }>(
      `SELECT 
         TO_CHAR(visited_at, 'YYYY-MM') as month_key,
         TO_CHAR(visited_at, 'Mon YYYY') as month_label,
         COUNT(*) as total_akses,
         COUNT(DISTINCT ip_hash) as unique_visitors
       FROM site_access_logs
       WHERE visited_at >= NOW() - INTERVAL '1 year'
       GROUP BY month_key, month_label
       ORDER BY month_key ASC`
    );

    const stats: PublicStats = {
      total_arsip: Number(totalRow?.count || 0),
      total_nilai_proyek: Number(totalRow?.total_nilai || 0),
      total_divisi: Number(divisiRow?.total || 0),
      total_bidang: Number(divisiRow?.bidang || 0),
      total_upt: Number(divisiRow?.upt || 0),
      total_sekretariat: Number(divisiRow?.sekretariat || 0),
      dokumen_lengkap: Number(kelengkapanRow?.lengkap || 0),
      dokumen_belum_lengkap: Number(kelengkapanRow?.belum_lengkap || 0),
      arsip_per_bidang: perBidang.map((r) => ({
        division_name: r.division_name,
        code: r.code,
        count: Number(r.count),
      })),
      arsip_per_tahun: perTahun.map((r) => ({
        tahun: Number(r.tahun),
        count: Number(r.count),
      })),
      total_kunjungan_tahunan: Number(trafficRow?.total || 0),
      pengunjung_unik_tahunan: Number(trafficRow?.unique_ip || 0),
      tren_kunjungan_tahunan: monthlyTraffic.map((m) => ({
        month_label: m.month_label,
        total_akses: Number(m.total_akses),
        unique_visitors: Number(m.unique_visitors),
      })),
    };

    return NextResponse.json(stats, {
      headers: {
        "Cache-Control": "public, max-age=30, stale-while-revalidate=120",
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
