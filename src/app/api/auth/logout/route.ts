import { checkMutationOrigin } from "@/lib/csrf";
import { NextResponse } from "next/server";
import { clearSessionCookie, readSessionCookie, revokeSession } from "@/lib/auth";

export async function POST(request: Request) {
  const csrfError = checkMutationOrigin(request);
  if (csrfError) return csrfError;
  try {
    const session = await readSessionCookie();
    if (session) await revokeSession(session);

    const response = NextResponse.json({
      message: "Logout berhasil",
    });

    response.headers.set("Set-Cookie", clearSessionCookie());

    return response;
  } catch (error) {
    console.error("Logout error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat logout" },
      { status: 500 }
    );
  }
}
