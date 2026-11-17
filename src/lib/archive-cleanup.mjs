import { unlink } from "node:fs/promises";
import { join } from "node:path";

/** @param {import("pg").Pool} pool @param {string} directory */
export async function processAttachmentCleanup(pool, directory) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(478240, 2)");
    await client.query(`
      WITH unreferenced AS (
        SELECT q.filename FROM archive_file_cleanup q
        WHERE q.retired_at IS NULL AND NOT EXISTS (
          SELECT 1 FROM project_data p CROSS JOIN LATERAL archive_attachment_names(p) AS f(name)
          WHERE lower(f.name) = lower(q.filename)
        )
        ORDER BY q.queued_at LIMIT 100
      )
      UPDATE archive_file_cleanup q SET retired_at = now()
      FROM unreferenced u WHERE q.filename = u.filename
    `);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  // Commit the retirement first. The trigger prevents any new reference while
  // deletion is in progress, including after a crash and a subsequent retry.
  const { rows } = await pool.query(`
    SELECT filename FROM archive_file_cleanup
    WHERE retired_at IS NOT NULL AND purged_at IS NULL ORDER BY queued_at LIMIT 100
  `);
  let failed = 0;
  for (const { filename } of rows) {
    try {
      if (!/^[A-Za-z0-9][A-Za-z0-9._-]*\.[A-Za-z0-9]+$/.test(filename)) {
        throw new Error("Nama lampiran dalam antrean tidak valid.");
      }
      await unlink(/* turbopackIgnore: true */ join(directory, filename)).catch((error) => {
        if (error.code !== "ENOENT") throw error;
      });
      await pool.query("UPDATE archive_file_cleanup SET purged_at = now() WHERE filename = $1", [filename]);
    } catch (error) {
      failed++;
      console.error("Gagal membersihkan lampiran, antrean dipertahankan:", filename, error);
    }
  }
  return { processed: rows.length, failed };
}
