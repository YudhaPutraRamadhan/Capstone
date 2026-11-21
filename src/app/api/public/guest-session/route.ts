import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { checkMutationOrigin } from "@/lib/csrf";
import { GUEST_COOKIE, guestCookieOptions, validGuestToken } from "@/lib/guest-privacy";

export async function GET() {
  return NextResponse.json({ active: validGuestToken((await cookies()).get(GUEST_COOKIE)?.value) },
    { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(request: Request) {
  const denied = checkMutationOrigin(request);
  if (denied) return denied;
  const response = NextResponse.json({ active: false });
  response.cookies.set(GUEST_COOKIE, "", { ...guestCookieOptions(), maxAge: 0 });
  return response;
}
