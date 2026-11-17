import { isAbsolute } from "node:path";
import { Pool } from "pg";
import { processAttachmentCleanup } from "../src/lib/archive-cleanup.mjs";

const { DATABASE_URL, UPLOAD_DIR } = process.env;
if (!DATABASE_URL || !UPLOAD_DIR || !isAbsolute(UPLOAD_DIR)) {
  throw new Error("Tetapkan DATABASE_URL dan path absolut UPLOAD_DIR untuk pembersihan.");
}
const pool = new Pool({ connectionString: DATABASE_URL });
try {
  const { processed, failed } = await processAttachmentCleanup(pool, UPLOAD_DIR);
  console.log(`Lampiran diproses: ${processed}. Masih perlu diulang: ${failed}.`);
  if (failed) process.exitCode = 1;
} finally {
  await pool.end();
}
