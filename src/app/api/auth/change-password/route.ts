import { checkMutationOrigin } from "@/lib/csrf";
import { readJsonBody } from "@/lib/json-body";
import { NextResponse } from "next/server";
import { createSessionCookie, getPasswordChangeAccount } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { hashPassword, newPasswordError, verifyPassword } from "@/lib/password";
import { beginLoginAttempt, resetLoginAttempts } from "@/lib/rateLimit";
import type { SessionState } from "@/lib/session";

export async function POST(request: Request) {
  const csrfError = checkMutationOrigin(request);
  if (csrfError) return csrfError;
  try {
    const account = await getPasswordChangeAccount();
    if (!account) {
      return NextResponse.json({ error: "Sesi perubahan kata sandi berakhir. Silakan masuk kembali." }, { status: 401 });
    }

    const json = await readJsonBody(request, { allowEmpty: true });
    if (!json.ok) return json.response;
    const { body } = json;
    if (typeof body?.currentPassword !== "string" || typeof body?.newPassword !== "string") {
      return NextResponse.json({ error: "Isi kata sandi sementara dan kata sandi baru." }, { status: 400 });
    }

    const passwordError = newPasswordError(body.newPassword);
    if (passwordError) {
      return NextResponse.json({ error: passwordError }, { status: 400 });
    }

    const rateLimitKey = `change-password:${account.id}`;
    const attempt = await beginLoginAttempt(rateLimitKey);
    if (!attempt.allowed) {
      return NextResponse.json({ error: "Terlalu banyak percobaan. Silakan coba lagi nanti." }, {
        status: 429, headers: { "Retry-After": String(Math.ceil(attempt.retryAfterMs / 1000)) },
      });
    }

    if (!(await verifyPassword(body.currentPassword, account.password))) {
      return NextResponse.json({ error: "Kata sandi sementara salah." }, { status: 400 });
    }
    if (await verifyPassword(body.newPassword, account.password)) {
      return NextResponse.json({ error: "Kata sandi baru harus berbeda dari kata sandi sementara." }, { status: 400 });
    }

    const updated = await queryOne<SessionState>(
      `UPDATE users
          SET password = $1, must_change_password = FALSE, password_version = password_version + 1
        WHERE id = $2 AND password_version = $3 AND must_change_password
          AND NOT EXISTS (SELECT 1 FROM auth_session_revocations WHERE token_hash = $4)
        RETURNING id, password_version, must_change_password`,
      [await hashPassword(body.newPassword), account.id, account.password_version, account.tokenHash],
    );
    if (!updated) {
      return NextResponse.json({ error: "Kata sandi sudah berubah. Silakan masuk kembali." }, { status: 409 });
    }

    await resetLoginAttempts(rateLimitKey, attempt.token);
    const response = NextResponse.json({ message: "Kata sandi berhasil diganti." });
    response.headers.set("Set-Cookie", createSessionCookie(updated));
    return response;
  } catch (error) {
    console.error("Change password error:", error);
    return NextResponse.json({ error: "Terjadi kesalahan saat mengganti kata sandi." }, { status: 500 });
  }
}
