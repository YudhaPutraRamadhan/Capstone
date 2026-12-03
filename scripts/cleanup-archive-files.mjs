import { isAbsolute } from "node:path";
import { Pool } from "pg";
import { processAttachmentCleanup, processPendingUploadCleanup } from "../src/lib/archive-cleanup.mjs";

const { DATABASE_URL, UPLOAD_DIR } = process.env;
if (!DATABASE_URL || !UPLOAD_DIR || !isAbsolute(UPLOAD_DIR)) {
  throw new Error("Tetapkan DATABASE_URL dan path absolut UPLOAD_DIR untuk pembersihan.");
}
const pool = new Pool({ connectionString: DATABASE_URL });
try {
  const { processed, failed } = await processAttachmentCleanup(pool, UPLOAD_DIR);
  const pending = await processPendingUploadCleanup(pool, UPLOAD_DIR);
  console.log(`Lampiran diproses: ${processed}. Masih perlu diulang: ${failed}.`);
  console.log(`Unggahan sementara diproses: ${pending.processed}. Masih perlu diulang: ${pending.failed}.`);
  if (failed || pending.failed) process.exitCode = 1;
} finally {
  await pool.end();
}
