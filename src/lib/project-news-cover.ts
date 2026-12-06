import sharp from "sharp";
import { ArchiveAccessError } from "@/lib/archive-access";
import { MAX_JSON_BODY_BYTES, readJsonBody } from "@/lib/json-body";
import { NEWS_COVER_MAX_BYTES, NEWS_LIMITS } from "@/lib/project-news-fields";

const MAX_MULTIPART_BYTES = NEWS_COVER_MAX_BYTES + MAX_JSON_BODY_BYTES;
const MAX_PIXELS = 32_000_000;
const MAX_STORED_BYTES = 2 * 1024 * 1024;
const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export type ProjectNewsCoverChange = { image?: Buffer | null; alt?: string };

export async function readProjectNewsMutation(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  if (!/^multipart\/form-data(?:\s*;|$)/i.test(contentType)) {
    const json = await readJsonBody(request);
    return json.ok ? { ...json, cover: undefined } : json;
  }

  const tooLarge = () => new ArchiveAccessError(413, "Foto sampul maksimal 4 MiB.");
  if (Number(request.headers.get("content-length")) > MAX_MULTIPART_BYTES) throw tooLarge();
  const reader = request.body?.getReader();
  if (!reader) throw new ArchiveAccessError(400, "Formulir unggahan tidak valid.");

  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let bytes = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_MULTIPART_BYTES) throw tooLarge();
      chunks.push(Uint8Array.from(value));
    }
  } finally {
    reader.releaseLock();
  }

  const form = await new Response(new Blob(chunks), { headers: { "Content-Type": contentType } })
    .formData().catch(() => { throw new ArchiveAccessError(400, "Formulir unggahan tidak valid."); });
  const serialized = form.get("data");
  const cover = form.get("cover");
  if ([...form.keys()].length !== 2 || typeof serialized !== "string" || !(cover instanceof File)) {
    throw new ArchiveAccessError(400, "Kirim satu foto sampul bersama data warta.");
  }
  if (cover.size > NEWS_COVER_MAX_BYTES) throw tooLarge();
  const json = await readJsonBody(new Request(request.url, { method: "POST", body: serialized }));
  return json.ok ? { ...json, cover } : json;
}

function hasImageSignature(bytes: Buffer): boolean {
  return (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    || bytes.subarray(0, 8).equals(pngSignature)
    || (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP");
}

export async function readProjectNewsCoverChange(body: Record<string, unknown>, file?: File): Promise<ProjectNewsCoverChange> {
  let alt: string | undefined;
  if (body.coverAlt !== undefined) {
    if (typeof body.coverAlt !== "string" || body.coverAlt.trim().length > NEWS_LIMITS.coverAlt || body.coverAlt.includes("\u0000")) {
      throw new ArchiveAccessError(400, "Teks alternatif foto maksimal 180 karakter.");
    }
    alt = body.coverAlt.trim();
  }
  if (body.removeCover !== undefined && typeof body.removeCover !== "boolean") {
    throw new ArchiveAccessError(400, "Pilihan penghapusan foto tidak valid.");
  }
  if (body.removeCover) {
    if (file) throw new ArchiveAccessError(400, "Pilih mengganti atau menghapus foto sampul.");
    return { image: null, alt: "" };
  }
  if (!file) return { alt };

  const bytes = Buffer.from(await file.arrayBuffer());
  if (!hasImageSignature(bytes)) throw new ArchiveAccessError(415, "Pilih foto JPG, PNG, atau WebP.");
  const image = await sharp(bytes, { limitInputPixels: MAX_PIXELS })
    .autoOrient()
    .resize({ width: 1440, height: 960, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer()
    .catch(() => { throw new ArchiveAccessError(415, "Foto tidak dapat dibaca atau dimensinya terlalu besar."); });
  if (image.byteLength > MAX_STORED_BYTES) throw new ArchiveAccessError(413, "Pilih foto dengan dimensi yang lebih kecil.");
  return { image, alt };
}
