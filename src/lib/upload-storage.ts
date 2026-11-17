import { resolve } from "node:path";

export function getUploadDirectory(): string {
  // Uploads are runtime data and must not be traced into the deployment.
  return resolve(/* turbopackIgnore: true */ process.env.UPLOAD_DIR?.trim() || "data/uploads");
}

export function getMaxUploadBytes(): number {
  const configured = Number(process.env.MAX_UPLOAD_BYTES);
  return Number.isSafeInteger(configured) && configured > 0 && configured <= Number.MAX_SAFE_INTEGER - 65536
    ? configured
    : 2 * 1024 ** 3;
}
