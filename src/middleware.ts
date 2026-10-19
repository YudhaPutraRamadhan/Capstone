import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const session = request.cookies.get("dpupkp_session");

  // Public paths that don't need auth
  const publicPaths = ["/login", "/api/auth/login"];
  const isPublicPath = publicPaths.some((p) => pathname.startsWith(p));

  // API paths (handled by their own auth checks)
  const isApiPath = pathname.startsWith("/api/");

  // Static files
  const isStaticPath =
    pathname.startsWith("/_next") ||
    pathname.startsWith("/docs/") ||
    pathname.includes(".");

  if (isStaticPath) {
    return NextResponse.next();
  }

  // If not authenticated and trying to access protected page
  if (!session && !isPublicPath && !isApiPath) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // If authenticated and trying to access login page
  if (session && pathname === "/login") {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
