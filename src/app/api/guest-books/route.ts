import { NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { getSession } from "@/lib/auth";
import type { GuestBookEntry } from "@/types";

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
        no_telp ILIKE $${paramIdx + 2} OR 
        keperluan ILIKE $${paramIdx + 3}
      )`);
      const term = `%${search}%`;
      params.push(term, term, term, term);
      paramIdx += 4;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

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
      `SELECT id, nama, alamat, no_telp, keperluan, ip_address, created_at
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
