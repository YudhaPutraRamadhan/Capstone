import { NextResponse } from "next/server";
import { execute } from "@/lib/db";
import { createHash } from "node:crypto";
import { getSession } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const user = await getSession();
    const body = await request.json().catch(() => ({}));
    const rawPath = typeof body.path === "string" ? body.path.slice(0, 255) : "/";

    // Ignore asset & API paths
    if (rawPath.startsWith("/_next") || rawPath.startsWith("/api") || rawPath === "/favicon.ico") {
      return NextResponse.json({ ok: true });
    }

    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      request.headers.get("x-real-ip") ??
      "127.0.0.1";

    const userAgent = request.headers.get("user-agent")?.slice(0, 500) || "Unknown";

    // Privacy-preserving hash (salted SHA-256) so real IP is never stored
    const ipHash = createHash("sha256")
      .update(`${ip}:${new Date().toISOString().slice(0, 7)}:dpupkp-salt`)
      .digest("hex")
      .slice(0, 32);

    await execute(
      `
      INSERT INTO site_access_logs (path, ip_hash, user_agent, visited_at, user_id)
      VALUES ($1, $2, $3, NOW(), $4)
      `,
      [rawPath, ipHash, userAgent, user?.id || null]
    );

    return NextResponse.json({ ok: true });
  } catch (error) {
    // Non-critical endpoint — fail silently to never break user experience
    console.warn("Track access error:", error);
    return NextResponse.json({ ok: false });
  }
}
