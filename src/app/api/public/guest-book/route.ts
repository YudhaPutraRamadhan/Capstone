import { NextResponse } from "next/server";
import { queryOne, execute } from "@/lib/db";
import { logActivity } from "@/lib/audit";
import { createHash } from "node:crypto";
import type { GuestBookEntry } from "@/types";
import { validatePersonName, validatePhoneNumber, validateProjectText } from "@/lib/utils";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const nama = typeof body.nama === "string" ? body.nama.trim() : "";
    const alamat = typeof body.alamat === "string" ? body.alamat.trim() : "";
    const no_telp = typeof body.no_telp === "string" ? body.no_telp.trim() : "";
    const keperluan = typeof body.keperluan === "string" ? body.keperluan.trim() : "";

    const namaCheck = validatePersonName("Nama lengkap", nama, 3, true);
    if (!namaCheck.valid) {
      return NextResponse.json({ error: namaCheck.message }, { status: 400 });
    }

    const alamatCheck = validateProjectText("Alamat / domisili", alamat, 5, true, 1);
    if (!alamatCheck.valid) {
      return NextResponse.json({ error: alamatCheck.message }, { status: 400 });
    }

    const phoneCheck = validatePhoneNumber(no_telp, true);
    if (!phoneCheck.valid) {
      return NextResponse.json({ error: phoneCheck.message }, { status: 400 });
    }

    if (keperluan) {
      const kepCheck = validateProjectText("Keperluan akses", keperluan, 3, false, 1);
      if (!kepCheck.valid) {
        return NextResponse.json({ error: kepCheck.message }, { status: 400 });
      }
    }

    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      request.headers.get("x-real-ip") ??
      "127.0.0.1";
    const userAgent = request.headers.get("user-agent")?.slice(0, 500) || "Unknown";

    // Simpan ke tabel guest_books
    const insertQuery = `
      INSERT INTO guest_books (nama, alamat, no_telp, keperluan, ip_address, user_agent, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, NOW())
      RETURNING id, nama, alamat, no_telp, keperluan, created_at
    `;
    const newEntry = await queryOne<GuestBookEntry>(insertQuery, [
      nama,
      alamat,
      no_telp,
      keperluan || null,
      ip,
      userAgent,
    ]);

    if (!newEntry) {
      throw new Error("Gagal menyimpan data buku tamu");
    }

    // Catat ke site_access_logs khusus sebagai kunjungan publik resmi dari buku tamu
    const ipHash = createHash("sha256")
      .update(`${no_telp}:${new Date().toISOString().slice(0, 7)}:dpupkp-guest`)
      .digest("hex")
      .slice(0, 32);

    await execute(
      `INSERT INTO site_access_logs (path, ip_hash, user_agent, visited_at, user_id)
       VALUES ($1, $2, $3, NOW(), NULL)`,
      ["/arsip", ipHash, userAgent]
    );

    // Audit trail
    await logActivity({
      userName: nama,
      userRole: "Masyarakat / Tamu",
      action: "GUEST_ACCESS",
      entityType: "GUEST_BOOK",
      entityId: newEntry.id,
      description: `Buku tamu diisi oleh ${nama} (${no_telp}) asal ${alamat}${keperluan ? ` - Keperluan: ${keperluan}` : ""}`,
      ipAddress: ip,
    });

    const response = NextResponse.json({
      ok: true,
      message: "Buku tamu berhasil diisi",
      guest: {
        id: newEntry.id,
        nama: newEntry.nama,
        alamat: newEntry.alamat,
        no_telp: newEntry.no_telp,
      },
    });

    // Simpan identitas tamu dalam cookie selama 24 jam (86400 detik)
    const guestCookieValue = Buffer.from(
      JSON.stringify({
        id: newEntry.id,
        nama: newEntry.nama,
        timestamp: Date.now(),
      })
    ).toString("base64");

    response.cookies.set("dpupkp_guest_session", guestCookieValue, {
      path: "/",
      maxAge: 60 * 60 * 24,
      httpOnly: false,
      sameSite: "lax",
    });

    return response;
  } catch (error) {
    console.error("Guest book API error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan server saat menyimpan data buku tamu" },
      { status: 500 }
    );
  }
}
