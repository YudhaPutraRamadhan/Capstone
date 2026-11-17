import { resolve } from "node:path";

export function getUploadDirectory(): string {
  // Uploads are runtime data and must not be traced into the deployment.
  return resolve(/* turbopackIgnore: true */ process.env.UPLOAD_DIR?.trim() || "data/uploads");
}
