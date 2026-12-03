import { unlink } from "node:fs/promises";
import { join } from "node:path";

/** @param {import("pg").Pool} pool @param {string} directory */
export async function processPendingUploadCleanup(pool, directory) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows: [lock] } = await client.query("SELECT pg_try_advisory_xact_lock(478240, 2) AS acquired");
    if (!lock.acquired) {
      await client.query("COMMIT");
      return { processed: 0, failed: 0 };
    }
    const { rows } = await client.query(`
      SELECT u.id, u.filename, EXISTS (
        SELECT 1 FROM project_data p CROSS JOIN LATERAL archive_attachment_names(p) AS f(name)
         WHERE lower(f.name) = lower(u.filename)
      ) AS referenced
        FROM archive_pending_uploads u
       WHERE u.expires_at <= clock_timestamp()
         AND (u.cleanup_after IS NULL OR u.cleanup_after <= clock_timestamp())
       ORDER BY u.expires_at LIMIT 32 FOR UPDATE SKIP LOCKED
    `);
    let failed = 0;
    for (const { id, filename, referenced } of rows) {
      const names = [`.upload-${id}.part`];
      // The table constrains the destination to this reservation's generated name.
      if (filename && !referenced) names.push(filename);
      try {
        for (const name of names) {
          await unlink(/* turbopackIgnore: true */ join(directory, name)).catch((error) => {
            if (error.code !== "ENOENT") throw error;
          });
        }
      } catch (error) {
        failed++;
        console.error("Pembersihan unggahan sementara akan diulang:", id, error.code);
        await client.query(
          "UPDATE archive_pending_uploads SET cleanup_after = clock_timestamp() + INTERVAL '15 minutes' WHERE id = $1",
          [id],
        );
        continue;
      }
      await client.query("DELETE FROM archive_pending_uploads WHERE id = $1", [id]);
    }
    await client.query("COMMIT");
    return { processed: rows.length, failed };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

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
