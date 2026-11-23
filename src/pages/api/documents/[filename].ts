import type { NextApiRequest, NextApiResponse } from "next";
import { open } from "node:fs/promises";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import path from "path";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/session";
import { getSessionUser } from "@/lib/sessionUser";
import type { SessionUser } from "@/types";
import { getUploadDirectory } from "@/lib/upload-storage";
import { authorizeDocument } from "@/lib/attachment-access";
import { ArchiveAccessError } from "@/lib/archive-access";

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

    // Check every reference, including trash; an orphan never becomes readable
    // merely because a user knows its name. Pending reads need the uploader's receipt.
    const authorizedFilename = await authorizeDocument(user, cleanFilename, request.headers.get("x-upload-receipt"));

    // 3. Layani berkas jika ada di disk fisik
    const filePath = path.join(getUploadDirectory(), authorizedFilename);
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
          "Content-Type": CONTENT_TYPES[path.extname(authorizedFilename).toLowerCase()] ?? "application/octet-stream",
          "Content-Disposition": `attachment; filename="${authorizedFilename}"`,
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
    if (error instanceof ArchiveAccessError) return Response.json({ error: error.message }, { status: error.status });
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
