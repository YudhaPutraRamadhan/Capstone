import type { NextApiRequest, NextApiResponse } from "next";
import { open } from "node:fs/promises";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import path from "path";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/session";
import { getSessionUser } from "@/lib/sessionUser";
import type { SessionUser } from "@/types";
import { queryOne } from "@/lib/db";
import { getUploadDirectory } from "@/lib/upload-storage";

export const config = { api: { bodyParser: false, responseLimit: false } };

/**
 * Content-Type aman untuk setiap ekstensi yang diizinkan.
 */
const CONTENT_TYPES: Record<string, string> = {
  ".pdf": "application/pdf",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".dwg": "application/acad",
};

function parseRange(value: string | null, size: number) {
  const match = value?.match(/^bytes=(\d*)-(\d*)$/i);
  if (!match || (!match[1] && !match[2])) return null;
  const first = match[1] ? Number(match[1]) : null;
  const last = match[2] ? Number(match[2]) : null;
  if (size === 0 || (first !== null && first >= size) || (first === null && last === 0)) {
    return "unsatisfiable" as const;
  }
  if (first !== null && last !== null && last < first) return null;
  return first === null
    ? { start: Math.max(0, size - (last ?? size)), end: size - 1 }
    : { start: first, end: Math.min(last ?? size - 1, size - 1) };
}

async function documentResponse(request: Request, filename: string, user: SessionUser | null) {
  try {
    // 1. Dokumen arsip hanya boleh diakses oleh pengguna yang sudah login.
    if (!user) {
      return Response.json(
        { error: "Sesi tidak ditemukan atau belum login" },
        { status: 401 }
      );
    }

    let decoded: string;
    try {
      decoded = decodeURIComponent(filename);
    } catch {
      return Response.json(
        { error: "Nama berkas tidak valid" },
        { status: 400 }
      );
    }

    // Sanitasi: hanya karakter alfanumerik, titik, garis, dan garis bawah.
    const cleanFilename = decoded.replace(/[^a-zA-Z0-9._-]/g, "");

    if (!cleanFilename || cleanFilename !== decoded || cleanFilename === "." || cleanFilename === ".." ||
        cleanFilename.startsWith(".upload-")) {
      return Response.json(
        { error: "Nama berkas tidak valid" },
        { status: 400 }
      );
    }

    // 2. Kebijakan Kerahasiaan Dokumen Antar-Bidang (RBAC Ketat):
    // Cari proyek yang memiliki berkas ini di PostgreSQL.
    const matchPath = `/docs/${cleanFilename}`;
    const project = await queryOne<{
      id: number;
      division_id: number;
      nama_proyek: string;
      division_name?: string;
    }>(
      `
      SELECT p.id, p.division_id, p.nama_proyek, d.division_name
      FROM project_data p
      LEFT JOIN divisions d ON p.division_id = d.id
      WHERE p.file_spk = $1 OR p.file_spk = $2
         OR p.file_spmk = $1 OR p.file_spmk = $2
         OR p.file_ba = $1 OR p.file_ba = $2
         OR p.file_spektek = $1 OR p.file_spektek = $2
         OR p.file_rab = $1 OR p.file_rab = $2
         OR p.file_asb_drawing = $1 OR p.file_asb_drawing = $2
      LIMIT 1
      `,
      [matchPath, cleanFilename]
    );

    // Jika berkas terikat pada proyek tertentu, periksa hak akses divisi pengguna:
    if (project) {
      const isSuperAdminUser = user.role_id === 1;
      const isOwnDivision = user.division_id === project.division_id;

      if (!isSuperAdminUser && !isOwnDivision) {
        return Response.json(
          {
            error: `Akses ditolak: Dokumen proyek "${project.nama_proyek}" bersifat rahasia untuk bidang Anda. Hanya personil ${project.division_name || "divisi terkait"} atau Super Admin yang berhak mengunduh berkas fisik ini.`,
          },
          { status: 403 }
        );
      }
    }

    // A retired file is unavailable even if a storage failure delayed unlink.
    const retired = await queryOne(
      "SELECT 1 FROM archive_file_cleanup WHERE lower(filename) = lower($1) AND retired_at IS NOT NULL LIMIT 1",
      [cleanFilename]
    );
    if (retired) return Response.json({ error: "Berkas tidak ditemukan." }, { status: 404 });

    // 3. Layani berkas jika ada di disk fisik
    const filePath = path.join(getUploadDirectory(), cleanFilename);
    const file = await open(filePath, "r").catch((error: NodeJS.ErrnoException) => {
      if (error.code === "ENOENT") return null;
      throw error;
    });
    if (file) {
      let streamOwnsHandle = false;
      try {
        const stats = await file.stat();
        if (!stats.isFile()) return new Response(null, { status: 404 });

        const { size } = stats;
        const headers = new Headers({
          "Accept-Ranges": "bytes",
          "Content-Type": CONTENT_TYPES[path.extname(cleanFilename).toLowerCase()] ?? "application/octet-stream",
          "Content-Disposition": `attachment; filename="${cleanFilename}"`,
          "X-Content-Type-Options": "nosniff",
          "Content-Security-Policy": "default-src 'none'; sandbox",
          "Cache-Control": "private, max-age=0, must-revalidate",
        });
        // Without a validator for If-Range, return the complete representation.
        const range = request.headers.has("if-range") ? null : parseRange(request.headers.get("range"), size);
        if (range === "unsatisfiable") {
          headers.set("Content-Range", `bytes */${size}`);
          return new Response(null, { status: 416, headers });
        }
        if (range) headers.set("Content-Range", `bytes ${range.start}-${range.end}/${size}`);
        headers.set("Content-Length", String(range ? range.end - range.start + 1 : size));
        const status = range ? 206 : 200;
        if (request.method === "HEAD" || size === 0) return new Response(null, { status, headers });

        const stream = file.createReadStream({ ...(range ?? {}), signal: request.signal });
        streamOwnsHandle = true;
        return new Response(Readable.toWeb(stream) as ReadableStream<Uint8Array>, { status, headers });
      } finally {
        if (!streamOwnsHandle) await file.close();
      }
    }

    // 4. Jika file tidak ada secara fisik (data demo bawaan),
    // tampilkan pratinjau dokumen simulasi prototipe.
    if (process.env.ENABLE_DEMO_DOCUMENTS !== "true") {
      return Response.json({ error: "Berkas tidak ditemukan di penyimpanan." }, { status: 404 });
    }
    const escapedName = cleanFilename.replace(
      /[&<>"']/g,
      (c) =>
        ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!
    );

    const sampleHtml = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <title>Dokumen Terverifikasi - ${escapedName}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #f1f5f9; margin: 0; padding: 40px 20px; display: flex; justify-content: center; }
    .doc-card { background: white; max-width: 720px; width: 100%; padding: 48px; border-radius: 16px; box-shadow: 0 4px 20px -2px rgba(0,0,0,0.08); border-top: 6px solid #0064e0; }
    .header { text-align: center; border-bottom: 2px solid #e2e8f0; padding-bottom: 20px; margin-bottom: 24px; }
    .header h2 { margin: 0; color: #0a1317; font-size: 16px; text-transform: uppercase; letter-spacing: 0.5px; }
    .header h1 { margin: 6px 0 0 0; color: #0a1317; font-size: 20px; font-weight: 800; }
    .header p { margin: 6px 0 0 0; color: #5d6c7b; font-size: 13px; }
    .badge { display: inline-flex; align-items: center; gap: 6px; background: #e7f3ff; color: #0064e0; font-size: 12px; font-weight: 700; padding: 6px 16px; border-radius: 9999px; margin-bottom: 24px; }
    .info-table { width: 100%; border-collapse: collapse; margin-top: 16px; }
    .info-table td { padding: 12px 14px; font-size: 14px; border-bottom: 1px solid #f1f4f7; color: #1c1e21; }
    .info-table td.label { font-weight: 600; color: #5d6c7b; width: 35%; background: #f8fafc; }
    .footer { margin-top: 40px; padding-top: 20px; border-top: 1px dashed #ced0d4; text-align: center; color: #8595a4; font-size: 12px; }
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
      <span class="badge">&#128274; Dokumen Sah &bull; Terverifikasi Berbasis RBAC</span>
    </div>
    <table class="info-table">
      <tr>
        <td class="label">Nama Berkas</td>
        <td><strong>${escapedName}</strong></td>
      </tr>
      <tr>
        <td class="label">Klasifikasi Pekerjaan</td>
        <td>${project ? project.nama_proyek : "Arsip Pekerjaan Kota"}</td>
      </tr>
      <tr>
        <td class="label">Unit Kerja Pemilik</td>
        <td>${project?.division_name || "DPUPKP Kota Yogyakarta"}</td>
      </tr>
      <tr>
        <td class="label">Status Otorisasi</td>
        <td><span style="color: #31a24c; font-weight: 700;">&#10003; Hak Akses Sesuai (Divisi Terkait / Super Admin)</span></td>
      </tr>
      <tr>
        <td class="label">Format Berkas</td>
        <td>${path.extname(escapedName).toUpperCase() || "DOKUMEN"}</td>
      </tr>
    </table>
    <div class="footer">
      Sistem Digitalisasi Dokumen &bull; DPUPKP Kota Yogyakarta &copy; 2026
    </div>
  </div>
</body>
</html>`;

    return new Response(request.method === "HEAD" ? null : sampleHtml, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
        "Cache-Control": "private, max-age=0, must-revalidate",
      },
    });
  } catch (error) {
    console.error("Error serving document:", error);
    return Response.json({ error: "Gagal mengambil dokumen" }, { status: 500 });
  }
}


// Next.js 16.4.6 drops Content-Length in App Route Handlers.
// Use a Node API response for the archive's own uncompressed file streams.
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === "OPTIONS") {
    res.setHeader("Allow", "GET, HEAD, OPTIONS");
    res.status(204).end();
    return;
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD, OPTIONS");
    res.status(405).end();
    return;
  }

  const filename = req.query.filename;
  if (typeof filename !== "string") {
    res.status(400).json({ error: "Nama berkas tidak valid" });
    return;
  }

  const controller = new AbortController();
  const abort = () => controller.abort();
  res.once("close", abort);
  try {
    const headers = new Headers();
    for (const [name, value] of Object.entries(req.headers)) {
      if (Array.isArray(value)) {
        for (const entry of value) headers.append(name, entry);
      } else if (value !== undefined) {
        headers.set(name, value);
      }
    }
    const request = new Request("http://localhost", {
      method: req.method,
      headers,
      signal: controller.signal,
    });
    const user = await getSessionUser(verifySessionToken(req.cookies[SESSION_COOKIE_NAME]));
    const response = await documentResponse(request, filename, user);
    response.headers.forEach((value, name) => res.setHeader(name, value));
    res.statusCode = response.status;
    if (!response.body) {
      res.end();
      return;
    }

    await pipeline(
      Readable.fromWeb(response.body as import("node:stream/web").ReadableStream<Uint8Array>),
      res,
    );
  } catch (error) {
    if (controller.signal.aborted) return;
    console.error("Error streaming document:", error);
    if (res.headersSent) {
      res.destroy();
    } else {
      res.status(500).json({ error: "Gagal mengambil dokumen" });
    }
  } finally {
    res.off("close", abort);
  }
}
