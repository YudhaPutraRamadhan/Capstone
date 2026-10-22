import { NextResponse } from "next/server";
import { queryOne } from "@/lib/db";

// Simple in-memory rate limiting for public feedback submissions
const ipAttempts = new Map<string, { count: number; resetAt: number }>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = ipAttempts.get(ip);

  if (!entry || now > entry.resetAt) {
    ipAttempts.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 }); // 10 minutes
    return false;
  }

  if (entry.count >= 5) {
    return true;
  }

  entry.count += 1;
  return false;
}

export async function POST(request: Request) {
  try {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      request.headers.get("x-real-ip") ??
      "anonymous";

    if (isRateLimited(ip)) {
      return NextResponse.json(
        {
          error:
            "Terlalu banyak pengiriman aspirasi dalam waktu singkat. Silakan tunggu beberapa menit sebelum mengirim kembali.",
        },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { nama_pengirim, kontak_pengirim, kategori, pesan } = body;

    if (!pesan || typeof pesan !== "string" || pesan.trim().length < 10) {
      return NextResponse.json(
        { error: "Pesan aspirasi / kritik saran wajib diisi minimal 10 karakter." },
        { status: 400 }
      );
    }

    const cleanNama =
      nama_pengirim && typeof nama_pengirim === "string" && nama_pengirim.trim()
        ? nama_pengirim.trim().slice(0, 150)
        : "Warga / Anonim";

    const cleanKontak =
      kontak_pengirim && typeof kontak_pengirim === "string" && kontak_pengirim.trim()
        ? kontak_pengirim.trim().slice(0, 150)
        : null;

    const cleanKategori =
      kategori && typeof kategori === "string" && kategori.trim()
        ? kategori.trim().slice(0, 100)
        : "Infrastruktur & Layanan Umum";

    const cleanPesan = pesan.trim().slice(0, 3000);

    const inserted = await queryOne<{ id: number }>(
      `
      INSERT INTO feedbacks (
        nama_pengirim,
        kontak_pengirim,
        kategori,
        pesan,
        status,
        created_at
      ) VALUES ($1, $2, $3, $4, 'baru', NOW())
      RETURNING id
      `,
      [cleanNama, cleanKontak, cleanKategori, cleanPesan]
    );

    return NextResponse.json(
      {
        message: "Terima kasih! Aspirasi Anda telah berhasil dikirimkan ke tim DPUPKP Kota Yogyakarta.",
        id: inserted?.id,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Public feedback submission error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat memproses aspirasi Anda." },
      { status: 500 }
    );
  }
}
