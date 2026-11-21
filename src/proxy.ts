import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/session";
import { randomBytes } from "node:crypto";
import { pageCsp } from "@/lib/security-headers";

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

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Aset statis bawaan Next.js.
  const isStaticPath =
    pathname.startsWith("/_next") || pathname === "/favicon.ico";

  if (isStaticPath) {
    return NextResponse.next();
  }

  const nonce = randomBytes(18).toString("base64");
  const csp = pageCsp(nonce, process.env.NODE_ENV === "development");
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  const withCsp = (response: NextResponse) => {
    response.headers.set("Content-Security-Policy", csp);
    response.headers.set("Cache-Control", "private, no-store, max-age=0");
    return response;
  };

  // Verifikasi tanda tangan token, bukan hanya keberadaan cookie.
  const sessionCookie = request.cookies.get(SESSION_COOKIE_NAME);
  const session = verifySessionToken(sessionCookie?.value);

  if (!session && !PUBLIC_EXACT.has(pathname)) {
    const redirectUrl = new URL("/login", request.url);
    if (sessionCookie?.value) {
      redirectUrl.searchParams.set("expired", "1");
    }
    return withCsp(NextResponse.redirect(redirectUrl));
  }

  if (session?.must_change_password && pathname !== "/ganti-password" && !PUBLIC_EXACT.has(pathname)) {
    return withCsp(NextResponse.redirect(new URL("/ganti-password", request.url)));
  }

  return withCsp(NextResponse.next({ request: { headers: requestHeaders } }));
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
    "/dashboard/:path*",
    // API handlers check their own sessions. Skipping Proxy keeps upload bodies unbuffered.
    "/((?!api(?:/|$)|_next/static|_next/image|favicon.ico|.*\\.[a-zA-Z0-9]+$).*)",
  ],
};
