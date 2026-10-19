import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { getSession } from "@/lib/auth";

interface RouteContext {
  params: Promise<{ filename: string }>;
}

/** Folder penyimpanan berkas unggahan (di luar `public/`). */
const UPLOAD_DIR = path.join(process.cwd(), "data", "uploads");

/**
 * Content-Type aman untuk setiap ekstensi yang diizinkan.
 *
 * Berkas selalu disajikan sebagai lampiran (`attachment`) dengan
 * `X-Content-Type-Options: nosniff` sehingga tidak pernah dieksekusi
 * sebagai HTML/JS pada origin aplikasi.
 */
const CONTENT_TYPES: Record<string, string> = {
  ".pdf": "application/pdf",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".xls": "application/vnd.ms-excel",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".dwg": "application/acad",
  ".dxf": "application/dxf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".zip": "application/zip",
  ".rar": "application/vnd.rar",
  ".7z": "application/x-7z-compressed",
};

export async function GET(
  request: Request,
  context: RouteContext
) {
  try {
    // Dokumen arsip hanya boleh diakses oleh pengguna yang sudah login.
    const user = await getSession();
    if (!user) {
      return NextResponse.json(
        { error: "Sesi tidak ditemukan atau belum login" },
        { status: 401 }
      );
    }

    const { filename } = await context.params;

    let decoded: string;
    try {
      decoded = decodeURIComponent(filename);
    } catch {
      return NextResponse.json(
        { error: "Nama berkas tidak valid" },
        { status: 400 }
      );
    }

    // Sanitasi: hanya karakter alfanumerik, titik, garis, dan garis bawah.
    const cleanFilename = decoded.replace(/[^a-zA-Z0-9._-]/g, "");

    if (!cleanFilename || cleanFilename === "." || cleanFilename === "..") {
      return NextResponse.json(
        { error: "Nama berkas tidak valid" },
        { status: 400 }
      );
    }

    const filePath = path.join(UPLOAD_DIR, cleanFilename);

    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      const fileBuffer = fs.readFileSync(filePath);
      const ext = path.extname(cleanFilename).toLowerCase();
      const contentType = CONTENT_TYPES[ext] ?? "application/octet-stream";

      return new NextResponse(new Uint8Array(fileBuffer), {
        headers: {
          "Content-Type": contentType,
          "Content-Disposition": `attachment; filename="${cleanFilename}"`,
          "X-Content-Type-Options": "nosniff",
          "Content-Security-Policy": "default-src 'none'; sandbox",
          "Cache-Control": "private, max-age=0, must-revalidate",
        },
      });
    }

    // Jika file tidak ada secara fisik (misalnya data demo bawaan),
    // tampilkan pratinjau dokumen simulasi.
    const escapedName = cleanFilename.replace(
      /[&<>"']/g,
      (c) =>
        ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!
    );

    const sampleHtml = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <title>Dokumen Prototipe - ${escapedName}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #f1f5f9; margin: 0; padding: 40px 20px; display: flex; justify-content: center; }
    .doc-card { background: white; max-width: 720px; width: 100%; padding: 48px; border-radius: 8px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1); border-top: 6px solid #1e3a5f; }
    .header { text-align: center; border-bottom: 2px solid #334155; padding-bottom: 16px; margin-bottom: 24px; }
    .header h2 { margin: 0; color: #1e3a5f; font-size: 18px; text-transform: uppercase; letter-spacing: 0.5px; }
    .header h1 { margin: 4px 0 0 0; color: #0f172a; font-size: 20px; }
    .header p { margin: 4px 0 0 0; color: #64748b; font-size: 13px; }
    .badge { display: inline-block; background: #dbeafe; color: #1e40af; font-size: 12px; font-weight: 600; padding: 4px 12px; border-radius: 9999px; margin-bottom: 20px; }
    .info-table { width: 100%; border-collapse: collapse; margin-top: 16px; }
    .info-table td { padding: 10px 12px; font-size: 14px; border-bottom: 1px solid #e2e8f0; }
    .info-table td.label { font-weight: 600; color: #475569; width: 35%; background: #f8fafc; }
    .footer { margin-top: 40px; padding-top: 20px; border-top: 1px dashed #cbd5e1; text-align: center; color: #94a3b8; font-size: 12px; }
  </style>
</head>
<body>
  <div class="doc-card">
    <div class="header">
      <h2>Pemerintah Kota Yogyakarta</h2>
      <h1>Dinas Pekerjaan Umum Perumahan dan Kawasan Permukiman</h1>
      <p>Jl. Kenari No. 56, Kel. Muja Muju, Kemantren Umbulharjo, Kota Yogyakarta</p>
    </div>
    <div style="text-align: center;">
      <span class="badge">Simulasi Dokumen Prototipe Sistem Arsip</span>
    </div>
    <table class="info-table">
      <tr>
        <td class="label">Nama Berkas</td>
        <td><strong>${escapedName}</strong></td>
      </tr>
      <tr>
        <td class="label">Status Berkas</td>
        <td><span style="color: #16a34a; font-weight: 600;">&#10003; Terverifikasi dalam Basis Data Arsip</span></td>
      </tr>
      <tr>
        <td class="label">Keterangan Teknis</td>
        <td>Dokumen ini adalah data simulasi awal (*sample temporary*) untuk demonstrasi dan evaluasi prototipe website digitalisasi persuratan dan dokumen infrastruktur DPUPKP Kota Yogyakarta.</td>
      </tr>
      <tr>
        <td class="label">Format Berkas Asli</td>
        <td>${path.extname(escapedName).toUpperCase() || "DOKUMEN"}</td>
      </tr>
    </table>
    <div class="footer">
      Sistem Digitalisasi Dokumen Terintegrasi Berbasis RBAC &bull; DPUPKP Kota Yogyakarta &copy; 2026
    </div>
  </div>
</body>
</html>`;

    return new NextResponse(sampleHtml, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
        "Cache-Control": "private, max-age=0, must-revalidate",
      },
    });
  } catch (error) {
    console.error("Error serving document:", error);
    return NextResponse.json({ error: "Gagal mengambil dokumen" }, { status: 500 });
  }
}
