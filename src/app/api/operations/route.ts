import { NextResponse } from "next/server";
import { getSession, isSuperAdmin } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { resourceSnapshot } from "@/lib/operations";

export async function GET() {
  try {
    const user = await getSession();
    if (!user) return NextResponse.json({ error: "Silakan masuk." }, { status: 401 });
    if (!isSuperAdmin(user)) return NextResponse.json({ error: "Hanya administrator." }, { status: 403 });
    const resources = await resourceSnapshot();
    const retention = await queryOne<{ hot_audit: string; held_audit: string; expired_guest: string; held_guest: string; archives: string }>(`SELECT
      (SELECT count(*)::text FROM activity_logs) AS hot_audit,
      (SELECT count(*)::text FROM activity_logs WHERE retention_hold) AS held_audit,
      (SELECT count(*)::text FROM guest_books WHERE anonymized_at IS NULL AND created_at < now() - interval '90 days' AND NOT retention_hold) AS expired_guest,
      (SELECT count(*)::text FROM guest_books WHERE retention_hold) AS held_guest,
      (SELECT count(*)::text FROM audit_archive_receipts WHERE purged_at IS NULL) AS archives`);
    return NextResponse.json({ at: new Date().toISOString(), app: "ok", database: "ok", resources, retention,
      policy: "draft", environment: ["production", "staging", "test"].includes(process.env.APP_ENV || "") ? process.env.APP_ENV : "development" },
    { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Status operasional belum tersedia. Periksa database dan migrasi." }, { status: 503 });
  }
}
