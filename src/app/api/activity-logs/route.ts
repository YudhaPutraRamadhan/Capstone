import { NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { getSession, isSuperAdmin } from "@/lib/auth";

export interface ActivityLogRow {
  id: number;
  user_id: number | null;
  user_name: string;
  user_role: string;
  division_name: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  description: string;
  ip_address: string | null;
  created_at: string;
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

    // Hanya Super Admin yang berhak mengakses audit trail
    if (!isSuperAdmin(user)) {
      return NextResponse.json(
        { error: "Hanya Super Admin yang berhak melihat log audit aktivitas" },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim();
    const action = searchParams.get("action");
    const requestedLimit = Number(searchParams.get("limit") || 50);
    const limit = Number.isSafeInteger(requestedLimit) && requestedLimit > 0 ? Math.min(requestedLimit, 100) : 50;

    const conditions: string[] = [];
    const params: unknown[] = [];
    let paramIdx = 1;

    if (search) {
      conditions.push(`(
        user_name ILIKE $${paramIdx} OR 
        description ILIKE $${paramIdx + 1} OR 
        ip_address ILIKE $${paramIdx + 2}
      )`);
      const term = `%${search}%`;
      params.push(term, term, term);
      paramIdx += 3;
    }

    if (action && action !== "all") {
      conditions.push(`action = $${paramIdx}`);
      params.push(action);
      paramIdx += 1;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const rows = await query<ActivityLogRow>(
      `
      SELECT *
      FROM activity_logs
      ${whereClause}
      ORDER BY created_at DESC, id DESC
      LIMIT $${paramIdx}
      `,
      [...params, limit]
    );

    const countRow = await queryOne<{ total: string | number }>(
      `SELECT COUNT(*) as total FROM activity_logs ${whereClause}`,
      params
    );

    return NextResponse.json({
      logs: rows,
      total: Number(countRow?.total || 0),
    });
  } catch (error) {
    console.error("Get activity logs error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat memuat log aktivitas" },
      { status: 500 }
    );
  }
}
