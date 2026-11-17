import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getUploadDirectory } from "@/lib/upload-storage";
import path from "path";
import fs from "fs";
import { Readable } from "stream";
import { pipeline } from "stream/promises";
import { createWriteStream } from "fs";

/**
 * Folder penyimpanan berkas unggahan.
 *
 * Berkas SENGAJA disimpan di luar folder `public/`. Folder `public/`
 * disajikan Next.js sebagai aset statis secara langsung (melewati Route
 * Handler), sehingga berkas di dalamnya tidak dapat diberi pemeriksaan
 * autentikasi maupun penyajian `Content-Type` yang aman.
 */
const UPLOAD_DIR = getUploadDirectory();

/**
 * Batas ukuran unggahan dalam byte.
 *
 * Default 2 GB — cukup besar untuk dokumen infrastruktur (RAB, as-built
 * drawing DWG) namun tetap mencegah penyalahgunakan. Dapat disesuaikan
 * melalui environment variable `MAX_UPLOAD_BYTES`.
 */
const DEFAULT_MAX_UPLOAD_BYTES = 2 * 1024 * 1024 * 1024;

function getMaxUploadBytes(): number {
  const configured = Number(process.env.MAX_UPLOAD_BYTES);
  if (Number.isFinite(configured) && configured > 0) {
    return configured;
  }
  return DEFAULT_MAX_UPLOAD_BYTES;
}

/**
 * Ekstensi berkas yang diizinkan.
 *
 *_whitelist_ ini mencegah unggahan berkas aktif (`.html`, `.svg`, `.js`)
 * yang akan disajikan pada origin aplikasi dan berpotensi menjadi stored XSS.
 */
const ALLOWED_EXTENSIONS = new Set([".pdf", ".xlsx", ".docx", ".dwg"]);

/**
 * Batasan format berkas per jenis dokumen arsip.
 * - SPK, SPMK, Berita Acara: PDF saja
 * - Spektek & RAB: PDF, XLSX, atau DOCX
 * - As-Built Drawing: PDF atau DWG
 */
const DOC_TYPE_ALLOWED_EXTENSIONS: Record<string, string[]> = {
  spk: [".pdf"],
  spmk: [".pdf"],
  ba: [".pdf"],
  spektek: [".pdf", ".xlsx", ".docx"],
  rab: [".pdf", ".xlsx", ".docx"],
  asb_drawing: [".pdf", ".dwg"],
};

function getAllowedExtensionsForDocType(docType: string | null): string[] {
  if (docType && DOC_TYPE_ALLOWED_EXTENSIONS[docType]) {
    return DOC_TYPE_ALLOWED_EXTENSIONS[docType];
  }
  return Array.from(ALLOWED_EXTENSIONS);
}

/** Content-Type aman untuk setiap ekstensi yang diizinkan. */
const CONTENT_TYPES: Record<string, string> = {
  ".pdf": "application/pdf",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".dwg": "application/acad",
};

export async function POST(request: Request) {
  try {
    const user = await getSession();
    if (!user) {
      return NextResponse.json(
        { error: "Sesi tidak ditemukan atau belum login" },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const docTypeRaw = formData.get("doc_type");
    const docType =
      typeof docTypeRaw === "string" && docTypeRaw.trim() !== ""
        ? docTypeRaw.trim().toLowerCase()
        : null;

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "File tidak ditemukan dalam permintaan" },
        { status: 400 }
      );
    }

    if (file.size === 0) {
      return NextResponse.json(
        { error: "Ukuran file tidak boleh kosong (0 byte)" },
        { status: 400 }
      );
    }

    const maxBytes = getMaxUploadBytes();
    if (file.size > maxBytes) {
      return NextResponse.json(
        {
          error: `Ukuran berkas melebihi batas maksimum ${Math.floor(
            maxBytes / (1024 * 1024 * 1024)
          )} GB.`,
        },
        { status: 413 }
      );
    }

    // Validasi ekstensi berdasarkan nama berkas asli.
    const originalName = file.name;
    const extension = path.extname(originalName).toLowerCase();

    const allowedForType = getAllowedExtensionsForDocType(docType);
    const allowedSet = new Set(allowedForType);

    if (!allowedSet.has(extension)) {
      return NextResponse.json(
        {
          error: `Format berkas "${extension || "tanpa ekstensi"}" tidak diizinkan untuk jenis dokumen ini. Format yang didukung: ${allowedForType.join(
            ", "
          )}`,
        },
        { status: 400 }
      );
    }

    await fs.promises.mkdir(UPLOAD_DIR, { recursive: true });

    // Sanitize filename and prepend timestamp for uniqueness
    const sanitizedOriginalName = originalName.replace(/[^a-zA-Z0-9._-]/g, "_");
    const uniqueFileName = `${Date.now()}_${sanitizedOriginalName}`;
    const destinationPath = path.join(UPLOAD_DIR, uniqueFileName);

    // Alirkan berkas ke disk, bukan dimuat penuh ke memori.
    // Ini mencegah pemakaian RAM melonjak saat ada berkas besar yang diunggah.
    const source = Readable.fromWeb(file.stream() as import("stream/web").ReadableStream);
    const destination = createWriteStream(destinationPath);

    let written = 0;
    source.on("data", (chunk: Buffer) => {
      written += chunk.length;
      if (written > maxBytes) {
        source.destroy(
          new Error(`Ukuran berkas melebihi batas maksimum ${maxBytes} byte`)
        );
        destination.destroy();
      }
    });

    try {
      await pipeline(source, destination);
    } catch (error) {
      // Hapus berkas parsial bila unggahan gagal.
      await fs.promises.unlink(destinationPath).catch(() => {});
      const message = error instanceof Error ? error.message : "Unggahan gagal";
      const isTooLarge = message.includes("melebihi batas");
      return NextResponse.json(
        { error: isTooLarge ? message : "Terjadi kesalahan saat menyimpan berkas" },
        { status: isTooLarge ? 413 : 500 }
      );
    }

    // URL publik yang disajikan lewat Route Handler `/docs/[filename]`.
    const publicFilePath = `/docs/${uniqueFileName}`;

    return NextResponse.json({
      message: "File berhasil diunggah",
      filePath: publicFilePath,
      file_path: publicFilePath,
      url: publicFilePath,
      fileName: originalName,
      size: written,
      contentType: CONTENT_TYPES[extension] ?? "application/octet-stream",
    });
  } catch (error) {
    console.error("File upload error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat mengunggah file" },
      { status: 500 }
    );
  }
}
