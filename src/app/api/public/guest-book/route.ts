import { NextResponse } from "next/server";
import { execute } from "@/lib/db";
import { logActivity } from "@/lib/audit";
import { checkMutationOrigin } from "@/lib/csrf";
import { validatePersonName } from "@/lib/utils";
import { GUEST_REGIONS, GUEST_PURPOSES } from "@/lib/guest-options";
import { GUEST_COOKIE, guestToken, guestCookieOptions } from "@/lib/guest-privacy";

export async function POST(request: Request) {
  const denied = checkMutationOrigin(request);
  if (denied) return denied;
  try {
    const body = await request.json();
    const nama = typeof body.nama === "string" ? body.nama.trim() : "";
    const domisili = body.domisili || body.alamat;
    const keperluan = body.keperluan || "Melihat katalog";
    if (nama && (nama.length > 80 || !validatePersonName("Nama / alias", nama, 3, false).valid)) {
      return NextResponse.json({ error: "Nama / alias tidak valid (maksimal 80 karakter)." }, { status: 400 });
    }
    if (!GUEST_REGIONS.includes(domisili) || !GUEST_PURPOSES.includes(keperluan)) {
      return NextResponse.json({ error: "Pilih wilayah dan keperluan dari daftar. Jangan masukkan alamat lengkap atau data pribadi lain." }, { status: 400 });
    }
    // No telephone, exact address, raw IP, browser fingerprint or identity cookie.
    await execute(`INSERT INTO guest_books (nama, alamat, no_telp, keperluan)
      VALUES ($1, $2, '', $3)`, [nama || "Pengunjung", domisili, keperluan]);
    await logActivity({ userName: "Pengunjung", userRole: "Tamu", action: "GUEST_ACCESS",
      entityType: "GUEST_BOOK", description: "Buku tamu katalog publik diisi." });
    const response = NextResponse.json({ ok: true, message: "Buku tamu berhasil diisi." }, { headers: { "Cache-Control": "no-store" } });
    response.cookies.set(GUEST_COOKIE, guestToken(), guestCookieOptions());
    return response;
  } catch (error) {
    console.error("Guest book API error:", error);
    return NextResponse.json({ error: "Buku tamu tidak dapat disimpan." }, { status: 500 });
  }
}
