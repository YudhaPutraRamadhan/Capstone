import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/session";

/**
 * Proxy (pengganti `middleware` pada Next.js 16).
 *
 * Tugasnya hanya menjadi gerbang awal: memastikan halaman yang dilindungi
 * hanya dapat diakses oleh pengguna yang memiliki sesi valid. Otorisasi
 * tingkat peran tetap ditegakkan di masing-masing Route Handler, sehingga
 * Proxy ini bukan satu-satunya lapisan keamanan (defense in depth).
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Halaman publik yang memang tidak memerlukan sesi.
  const publicPaths = ["/login", "/api/auth/login"];
  const isPublicPath = publicPaths.some((p) => pathname.startsWith(p));

  // Route API memeriksa sesi sendiri di dalam handler masing-masing.
  const isApiPath = pathname.startsWith("/api/");

  // Aset statis bawaan Next.js.
  const isStaticPath =
    pathname.startsWith("/_next") || pathname === "/favicon.ico";

  if (isStaticPath) {
    return NextResponse.next();
  }

  // Verifikasi tanda tangan token, bukan hanya keberadaan cookie.
  const sessionCookie = request.cookies.get(SESSION_COOKIE_NAME);
  const session = verifySessionToken(sessionCookie?.value);

  if (!session && !isPublicPath && !isApiPath) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (session && pathname === "/login") {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
