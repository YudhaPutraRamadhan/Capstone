import { checkMutationOrigin } from "@/lib/csrf";
import { readJsonBody } from "@/lib/json-body";
import { NextResponse } from "next/server";
import { execute } from "@/lib/db";

export async function POST(request: Request) {
  const csrfError = checkMutationOrigin(request);
  if (csrfError) return csrfError;
  try {
    const json = await readJsonBody(request, { allowEmpty: true });
    if (!json.ok) return json.response;
    const { body } = json;
    const rawPath = ["/", "/arsip"].includes(body.path) ? body.path : "/other";

    // Ignore asset & API paths
    if (rawPath.startsWith("/_next") || rawPath.startsWith("/api") || rawPath === "/favicon.ico") {
      return NextResponse.json({ ok: true });
    }

    await execute(
      `
      INSERT INTO site_access_logs (path, ip_hash, user_agent, visited_at, user_id)
      VALUES ($1, $2, $3, NOW(), $4)
      `,
      [rawPath, null, null, null]
    );

    return NextResponse.json({ ok: true });
  } catch (error) {
    // Non-critical endpoint — fail silently to never break user experience
    console.warn("Track access error:", error);
    return NextResponse.json({ ok: false });
  }
}
