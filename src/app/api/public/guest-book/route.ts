import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { withTransaction } from "@/lib/db";
import { writeActivity } from "@/lib/audit";
import { checkMutationOrigin } from "@/lib/csrf";
import { readJsonBody } from "@/lib/json-body";
import { validatePersonName } from "@/lib/utils";
import { GUEST_REGIONS, GUEST_PURPOSES } from "@/lib/guest-options";
import { GUEST_COOKIE, guestToken, guestCookieOptions, validGuestToken } from "@/lib/guest-privacy";
import { reserveGuestSubmission } from "@/lib/guest-visits";

export async function POST(request: Request) {
  const denied = checkMutationOrigin(request);
  if (denied) return denied;
  try {
    const json = await readJsonBody(request);
    if (!json.ok) return json.response;
    const { body } = json;
    const nama = typeof body.nama === "string" ? body.nama.trim() : "";
    const domisili = body.domisili || body.alamat;
    const keperluan = body.keperluan || "Melihat katalog";
    if (nama && (nama.length > 80 || !validatePersonName("Nama / alias", nama, 3, false).valid)) {
      return NextResponse.json({ error: "Nama / alias tidak valid (maksimal 80 karakter)." }, { status: 400 });
    }
    if (!GUEST_REGIONS.includes(domisili) || !GUEST_PURPOSES.includes(keperluan)) {
      return NextResponse.json({ error: "Pilih wilayah dan keperluan dari daftar. Jangan masukkan alamat lengkap atau data pribadi lain." }, { status: 400 });
    }
    const headers = { "Cache-Control": "no-store" };
    const guest = (await cookies()).get(GUEST_COOKIE)?.value;
    if (validGuestToken(guest)) {
      return NextResponse.json({ ok: true, message: "Akses katalog masih aktif." }, { headers });
    }

    const result = await withTransaction(async (client) => {
      const reservation = await reserveGuestSubmission(client, request.headers);
      if (!reservation.allowed) return reservation;

      await client.query(
        `INSERT INTO guest_books (nama, alamat, no_telp, keperluan, counted_visit)
         VALUES ($1, $2, '', $3, $4)`, [nama || "Pengunjung", domisili, keperluan, reservation.countedVisit],
      );
      await writeActivity(client, { userName: "Pengunjung", userRole: "Tamu", action: "GUEST_ACCESS",
        entityType: "GUEST_BOOK", description: "Buku tamu katalog publik diisi." });
      return reservation;
    });
    if (!result.allowed) {
      return NextResponse.json({ error: "Batas pengisian buku tamu tercapai. Silakan coba lagi beberapa menit." }, {
        status: 429, headers: { ...headers, "Retry-After": String(result.retryAfter) },
      });
    }

    const response = NextResponse.json({ ok: true, message: "Buku tamu berhasil diisi." }, { headers });
    response.cookies.set(GUEST_COOKIE, guestToken(), guestCookieOptions());
    return response;
  } catch (error) {
    console.error("Guest book API error:", error);
    return NextResponse.json({ error: "Buku tamu tidak dapat disimpan." }, { status: 500 });
  }
}
