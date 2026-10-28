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
/**
 * Halaman yang dapat diakses tanpa sesi.
 *
 * Perhatikan: pencocokan TIDAK boleh memakai `startsWith("/")` karena
 * akan mencocokkan seluruh path dan mematikan seluruh proteksi.
 */
const PUBLIC_EXACT = new Set(["/", "/login", "/register", "/arsip"]);

/** Prefix path yang juga bebas diakses (endpoint login). */
const PUBLIC_PREFIX = ["/api/auth/login", "/api/auth/register", "/api/public/"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isPublicPath =
    PUBLIC_EXACT.has(pathname) ||
    PUBLIC_PREFIX.some((prefix) => pathname.startsWith(prefix));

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
    const redirectUrl = new URL("/login", request.url);
    if (sessionCookie?.value) {
      redirectUrl.searchParams.set("expired", "1");
    }
    return NextResponse.redirect(redirectUrl);
  }

  if (session && pathname === "/login") {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  /**
   * Proxy hanya guarding halaman (route) — bukan berkas statis.
   *
   * Aset statis Next.js (`_next/static`, `_next/image`, `favicon.ico`) dan
   * berkas ber-ekstensi di dalam `public/` (gambar, SVG, dsb.) dikecualikan
   * agar tidak dialihkan ke halaman login.
   *
   * Catatan keamanan: berkas dokumen arsip `/docs/*` tetap terlindungi
   * karena Route Handler-nya memverifikasi sesi secara mandiri, bukan
   * bergantung pada Proxy.
   */
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.[a-zA-Z0-9]+$).*)",
  ],
};
