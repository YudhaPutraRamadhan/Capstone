import { checkMutationOrigin } from "@/lib/csrf";
import { readJsonBody } from "@/lib/json-body";
import { NextResponse } from "next/server";
import { queryOne } from "@/lib/db";
import { validatePersonName, validateContact, validateProjectText } from "@/lib/utils";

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
  const csrfError = checkMutationOrigin(request);
  if (csrfError) return csrfError;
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

    const json = await readJsonBody(request);
    if (!json.ok) return json.response;
    const { body } = json;
    const { nama_pengirim, kontak_pengirim, kategori, pesan } = body;

    const rawPesan = typeof pesan === "string" ? pesan.trim().slice(0, 3000) : "";
    const pesanCheck = validateProjectText("Pesan aspirasi / kritik saran", rawPesan, 10, true, 2);
    if (!pesanCheck.valid) {
      return NextResponse.json(
        { error: pesanCheck.message },
        { status: 400 }
      );
    }

    let cleanNama = "Warga / Anonim";
    if (nama_pengirim && typeof nama_pengirim === "string" && nama_pengirim.trim()) {
      cleanNama = nama_pengirim.trim().slice(0, 150);
      if (cleanNama !== "Warga / Anonim") {
        const namaCheck = validatePersonName("Nama pengirim", cleanNama, 3, false);
        if (!namaCheck.valid) {
          return NextResponse.json({ error: namaCheck.message }, { status: 400 });
        }
      }
    }

    let cleanKontak: string | null = null;
    if (kontak_pengirim && typeof kontak_pengirim === "string" && kontak_pengirim.trim()) {
      cleanKontak = kontak_pengirim.trim().slice(0, 150);
      const kontakCheck = validateContact(cleanKontak, false);
      if (!kontakCheck.valid) {
        return NextResponse.json({ error: kontakCheck.message }, { status: 400 });
      }
    }

    const cleanKategori =
      kategori && typeof kategori === "string" && kategori.trim()
        ? kategori.trim().slice(0, 100)
        : "Infrastruktur & Layanan Umum";

    const cleanPesan = rawPesan;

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
