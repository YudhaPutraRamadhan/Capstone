import { resolve } from "node:path";
import { MAX_ARCHIVE_UPLOAD_BYTES } from "@/lib/utils";

export function getUploadDirectory(): string {
  // Uploads are runtime data and must not be traced into the deployment.
  return resolve(/* turbopackIgnore: true */ process.env.UPLOAD_DIR?.trim() || "data/uploads");
}

export function getMaxUploadBytes(): number {
  const configured = Number(process.env.MAX_UPLOAD_BYTES);
  if (!process.env.MAX_UPLOAD_BYTES?.trim()) return MAX_ARCHIVE_UPLOAD_BYTES;
  if (!Number.isSafeInteger(configured) || configured <= 0) {
    throw new Error("MAX_UPLOAD_BYTES harus berupa bilangan bulat positif.");
  }
  return Math.min(configured, MAX_ARCHIVE_UPLOAD_BYTES);
}
