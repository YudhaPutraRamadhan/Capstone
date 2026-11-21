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

    return Response.json({ error: "Berkas tidak ditemukan di penyimpanan." }, { status: 404 });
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
