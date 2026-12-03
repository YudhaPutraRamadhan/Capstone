import { checkMutationOrigin } from "@/lib/csrf";
import busboy from "busboy";
import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, stat } from "node:fs/promises";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream } from "node:stream/web";
import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getUploadDirectory, getMaxUploadBytes } from "@/lib/upload-storage";
import { ALLOWED_FILE_EXTENSIONS, getAllowedExtensionsForDocType } from "@/lib/utils";
import { matchesUploadFormat, scanUpload } from "@/lib/upload-validation";
import { ArchiveAccessError, requireArchiveAccess } from "@/lib/archive-access";
import { issueUploadReceipt } from "@/lib/upload-receipt";
import { discardPartialUpload, finishUpload, reserveUpload, UPLOAD_TIMEOUT_MS } from "@/lib/pending-uploads";

export const runtime = "nodejs";
const MULTIPART_OVERHEAD = 64 * 1024;
const CONTENT_TYPES: Record<string, string> = {
  ".pdf": "application/pdf",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".dwg": "application/acad",
};

class UploadLimitError extends Error {}

export async function POST(request: Request) {
  const csrfError = checkMutationOrigin(request);
  if (csrfError) return csrfError;
  const directory = getUploadDirectory();
  let reservation: { id: string; stagingPath: string } | undefined;
  let temporaryPath: string | undefined;
  let writeFinished: Promise<void> | undefined;
  let diskError: unknown;
  try {
    const user = await getSession();
    requireArchiveAccess(user, "upload");
    const contentType = request.headers.get("content-type") ?? "";
    if (!request.body || !/^multipart\/form-data\s*(?:;|$)/i.test(contentType)) {
      return NextResponse.json({ error: "Kirim satu berkas menggunakan multipart/form-data." }, { status: 400 });
    }

    const maxBytes = getMaxUploadBytes();
    const maximumBody = maxBytes + MULTIPART_OVERHEAD;
    const limitError = new UploadLimitError(`Ukuran berkas melebihi batas maksimum ${maxBytes} byte.`);
    const rawLength = request.headers.get("content-length");
    const declaredLength = rawLength === null ? maximumBody : Number(rawLength);
    if (declaredLength > maximumBody) throw limitError;
    if (!Number.isSafeInteger(declaredLength) || declaredLength <= 0) {
      return NextResponse.json({ error: "Panjang badan unggahan tidak valid." }, { status: 400 });
    }
    const reservedBytes = Math.min(maxBytes, declaredLength);
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(UPLOAD_TIMEOUT_MS)]);

    let parser: ReturnType<typeof busboy>;
    try {
      parser = busboy({
        headers: { "content-type": contentType },
        limits: { files: 1, fields: 1, fieldSize: 64, fileSize: reservedBytes + 1, parts: 3 },
      });
    } catch {
      return NextResponse.json({ error: "Format multipart tidak valid." }, { status: 400 });
    }

    await mkdir(directory, { recursive: true });
    const id = randomUUID();
    const stagingPath = path.join(directory, `.upload-${id}.part`);
    await reserveUpload(id, user.id, reservedBytes);
    reservation = { id, stagingPath };
    let docType: string | null = null;
    let originalName = "";
    let extension = "";
    let invalidParts = false;
    let tooLarge = false;
    parser.on("field", (name, value, info) => {
      if (name !== "doc_type" || info.valueTruncated) invalidParts = true;
      else docType = value.trim().toLowerCase() || null;
    });
    for (const event of ["partsLimit", "filesLimit", "fieldsLimit"]) {
      parser.on(event, () => { invalidParts = true; });
    }
    parser.on("file", (name, file, info) => {
      file.on("limit", () => { tooLarge = true; });
      if (name !== "file" || !info.filename) {
        invalidParts = true;
        file.resume();
        return;
      }
      originalName = info.filename;
      extension = path.extname(originalName).toLowerCase();
      if (!ALLOWED_FILE_EXTENSIONS.some((allowed) => allowed === extension)) {
        file.resume();
        return;
      }
      temporaryPath = stagingPath;
      writeFinished = pipeline(file, createWriteStream(stagingPath, { flags: "wx", mode: 0o600 }), { signal })
        .catch((error: unknown) => {
          diskError = error;
          parser.destroy(error instanceof Error ? error : new Error("Gagal menulis berkas"));
        });
    });

    let received = 0;
    const bodyLimit = new Transform({
      transform(chunk: Buffer, _encoding, callback) {
        received += chunk.length;
        if (received > declaredLength) callback(limitError);
        else callback(null, chunk);
      },
    });
    try {
      await pipeline(
        Readable.fromWeb(request.body as ReadableStream<Uint8Array>),
        bodyLimit,
        parser,
        { signal }
      );
    } catch (error) {
      if (error instanceof UploadLimitError || tooLarge) throw limitError;
      if (diskError && (diskError as NodeJS.ErrnoException).code && !signal.aborted) throw diskError;
      return NextResponse.json({ error: "Unggahan tidak lengkap atau format multipart rusak." }, { status: 400 });
    }
    await writeFinished;
    if (tooLarge) throw limitError;
    if (diskError) throw diskError;
    if (invalidParts || !originalName) {
      return NextResponse.json({ error: "Kirim satu berkas dan maksimal satu jenis dokumen." }, { status: 400 });
    }

    const allowed = getAllowedExtensionsForDocType(docType);
    if (!temporaryPath || !allowed.includes(extension)) {
      return NextResponse.json(
        { error: `Format berkas tidak diizinkan untuk jenis dokumen ini. Format yang didukung: ${allowed.join(", ")}.` },
        { status: 400 }
      );
    }
    const { size } = await stat(/* turbopackIgnore: true */ temporaryPath);
    if (size === 0) {
      return NextResponse.json({ error: "Ukuran file tidak boleh kosong (0 byte)." }, { status: 400 });
    }
    if (size > reservedBytes) throw limitError;
    if (!(await matchesUploadFormat(temporaryPath, extension))) {
      return NextResponse.json({ error: "Isi berkas tidak cocok dengan format yang dipilih." }, { status: 415 });
    }
    const scanned = await scanUpload(temporaryPath, signal);
    if (scanned === "infected") {
      return NextResponse.json({ error: "Berkas ditolak oleh pemindai keamanan." }, { status: 422 });
    }
    if (scanned === "unavailable") {
      return NextResponse.json({ error: "Pemindai belum tersedia. Coba unggah kembali nanti." }, { status: 503 });
    }
    const safeBase = originalName.slice(0, -extension.length).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 100);
    const filename = `${id}_${safeBase || "dokumen"}${extension}`;
    signal.throwIfAborted();
    const expiresAt = await finishUpload(id, filename, temporaryPath, directory, size);
    reservation = undefined;
    const uploadReceipt = issueUploadReceipt(user, filename, expiresAt);

    const filePath = `/docs/${filename}`;
    return NextResponse.json({
      message: "File berhasil diunggah",
      filePath,
      file_path: filePath,
      url: filePath,
      fileName: originalName,
      size,
      contentType: CONTENT_TYPES[extension],
      uploadReceipt,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof ArchiveAccessError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof UploadLimitError) {
      return NextResponse.json({ error: error.message }, { status: 413 });
    }
    console.error("File upload error:", error);
    return NextResponse.json({ error: "Terjadi kesalahan pada server saat mengunggah file" }, { status: 500 });
  } finally {
    await writeFinished;
    if (reservation) {
      await discardPartialUpload(reservation.id, reservation.stagingPath).catch((error: unknown) => {
        console.error("Gagal membersihkan unggahan parsial:", error);
      });
    }
  }
}
