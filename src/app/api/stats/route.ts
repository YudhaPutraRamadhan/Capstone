import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getSession } from "@/lib/auth";
import type { DashboardStats } from "@/types";

export async function GET() {
  try {
    const user = await getSession();
    if (!user) {
      return NextResponse.json(
        { error: "Sesi tidak ditemukan atau belum login" },
        { status: 401 }
      );
    }

    const db = getDb();

    // 1. Total arsip
    const totalRow = db
      .prepare("SELECT COUNT(*) as count FROM project_data")
      .get() as { count: number };
    const total_arsip = totalRow?.count || 0;

    // 2. Arsip bidang saya
    let arsip_bidang_saya = 0;
    if (user.division_id) {
      const bidangRow = db
        .prepare("SELECT COUNT(*) as count FROM project_data WHERE division_id = ?")
        .get(user.division_id) as { count: number };
      arsip_bidang_saya = bidangRow?.count || 0;
    } else {
      // For Super Admin without a specific division, count all
      arsip_bidang_saya = total_arsip;
    }

    // 3. File terbaru (uploaded in last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const thirtyDaysAgoStr = thirtyDaysAgo.toISOString().replace("T", " ").substring(0, 19);

    const terbaruRow = db
      .prepare(`
        SELECT COUNT(*) as count 
        FROM project_data 
        WHERE uploaded_at IS NOT NULL 
          AND (
            uploaded_at >= ? 
            OR datetime(replace(uploaded_at, 'T', ' ')) >= datetime('now', '-30 days')
          )
      `)
      .get(thirtyDaysAgoStr) as { count: number };
    const file_terbaru = terbaruRow?.count || 0;

    // 4. Status dokumen counts & Dokumen belum lengkap
    const statusRow = db
      .prepare(`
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
      `)
      .get() as { lengkap_count: number | null; belum_lengkap_count: number | null };

    const lengkapCount = statusRow?.lengkap_count || 0;
    const belumLengkapCount = statusRow?.belum_lengkap_count || 0;
    const dokumen_belum_lengkap = belumLengkapCount;

    // 5. Arsip per bidang
    const arsipPerBidangRows = db
      .prepare(`
        SELECT 
          d.division_name, 
          COUNT(p.id) as count
        FROM divisions d
        LEFT JOIN project_data p ON d.id = p.division_id
        GROUP BY d.id, d.division_name
        ORDER BY count DESC, d.id ASC
      `)
      .all() as { division_name: string; count: number }[];

    // 6. Arsip per tahun
    const arsipPerTahunRows = db
      .prepare(`
        SELECT 
          tahun, 
          COUNT(*) as count
        FROM project_data
        WHERE tahun IS NOT NULL
        GROUP BY tahun
        ORDER BY tahun ASC
      `)
      .all() as { tahun: number; count: number }[];

    const stats: DashboardStats = {
      total_arsip,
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
        { status: "Lengkap", count: Number(lengkapCount) },
        { status: "Belum Lengkap", count: Number(belumLengkapCount) },
      ],
    };

    return NextResponse.json(stats);
  } catch (error) {
    console.error("Get stats error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat mengambil data statistik" },
      { status: 500 }
    );
  }
}
