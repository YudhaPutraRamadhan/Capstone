import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { getSession, isSuperAdmin } from "@/lib/auth";

export async function GET(request: Request) {
  try {
    const user = await getSession();
    if (!user || !isSuperAdmin(user)) {
      return NextResponse.json(
        { error: "Akses ditolak. Fitur ini hanya untuk Super Admin" },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");

    let sql = `
      SELECT 
        f.*,
        u.name as reviewer_name
      FROM feedbacks f
      LEFT JOIN users u ON f.reviewed_by = u.id
    `;
    const params: string[] = [];

    if (status && status !== "all") {
      sql += " WHERE f.status = $1";
      params.push(status);
    }

    sql += " ORDER BY f.created_at DESC LIMIT 100";

    const feedbacks = await query(sql, params);
    return NextResponse.json(feedbacks);
  } catch (error) {
    console.error("Get feedbacks error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memuat daftar aspirasi warga." },
      { status: 500 }
    );
  }
}
