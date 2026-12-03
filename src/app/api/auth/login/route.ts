import { checkMutationOrigin } from "@/lib/csrf";
import { readJsonBody } from "@/lib/json-body";
import { NextResponse } from "next/server";
import { queryOne } from "@/lib/db";
import { createSessionCookie } from "@/lib/auth";
import { isRetiredDemoPassword, verifyPassword } from "@/lib/password";
import {
  beginLoginAttempt,
  resetLoginAttempts,
} from "@/lib/rateLimit";
import type { SessionUser } from "@/types";
import type { SessionState } from "@/lib/session";
import { logActivity } from "@/lib/audit";

interface UserRow extends SessionUser, SessionState {
  password: string;
}

/** Mengembalikan kunci rate limit untuk sebuah percobaan login. */
function buildRateLimitKey(username: string, ip: string | null): string {
  return `${ip ?? "unknown"}:${username.toLowerCase()}`;
}

export async function POST(request: Request) {
  const csrfError = checkMutationOrigin(request);
  if (csrfError) return csrfError;
  try {
    const json = await readJsonBody(request);
    if (!json.ok) return json.response;
    const { body } = json;
    const { username, password } = body;

    if (typeof username !== "string" || !username.trim() || typeof password !== "string" || !password) {
      return NextResponse.json(
        { error: "Username dan password wajib diisi" },
        { status: 400 }
      );
    }

    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      request.headers.get("x-real-ip") ??
      null;
    let lookupUsername = username.trim();
    if (lookupUsername.toLowerCase() === "admin") {
      lookupUsername = "superadmin";
    } else if (lookupUsername.toLowerCase() === "bina_marga") {
      lookupUsername = "bidang_binamarga";
    }
    const rateLimitKey = buildRateLimitKey(lookupUsername, ip);

    // Reserve atomically before bcrypt so concurrent attempts share the limit.
    const attempt = await beginLoginAttempt(rateLimitKey);
    if (!attempt.allowed) {
      const seconds = Math.ceil(attempt.retryAfterMs / 1000);
      return NextResponse.json(
        {
          error: `Terlalu banyak percobaan login. Silakan coba lagi dalam ${seconds} detik.`,
        },
        { status: 429, headers: { "Retry-After": String(seconds) } }
      );
    }

    const user = await queryOne<UserRow>(
      `
      SELECT
        u.id,
        u.name,
        u.username,
        u.password,
        u.password_version,
        u.must_change_password,
        u.role_id,
        r.role_name,
        u.division_id,
        d.division_name,
        d.code as division_code
      FROM users u
      JOIN roles r ON u.role_id = r.id
      LEFT JOIN divisions d ON u.division_id = d.id
      WHERE u.username = $1
      `,
      [lookupUsername]
    );

    // 2. Verifikasi kata sandi sebagai hash bcrypt.
    if (!user || isRetiredDemoPassword(password) || !(await verifyPassword(password, user.password))) {
      return NextResponse.json(
        {
          error: "Username atau password salah",
          ...(attempt.retryAfterMs > 0 ? { retryAfterMs: attempt.retryAfterMs } : {}),
        },
        { status: 401 }
      );
    }

    // 3. Login berhasil — bersihkan riwayat kegagalan.
    await resetLoginAttempts(rateLimitKey, attempt.token);

    const sessionUser: SessionUser = {
      id: user.id,
      name: user.name,
      username: user.username,
      role_id: user.role_id,
      role_name: user.role_name,
      division_id: user.division_id,
      division_name: user.division_name,
      division_code: user.division_code,
    };

    const response = NextResponse.json({
      message: "Login berhasil",
      mustChangePassword: user.must_change_password,
      ...(!user.must_change_password && { user: sessionUser }),
    });

    await logActivity({
      userId: user.id,
      userName: user.name,
      userRole: user.role_name,
      divisionName: user.division_name,
      action: "LOGIN",
      entityType: "AUTH",
      entityId: user.id,
      description: user.must_change_password
        ? "Pengguna masuk dengan kata sandi sementara"
        : "Pengguna berhasil masuk ke sistem",
      ipAddress: ip,
    });

    response.headers.set("Set-Cookie", createSessionCookie(user));

    return response;
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat login" },
      { status: 500 }
    );
  }
}
