import { Client } from "pg";
import { randomUUID, createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { mkdir, open, readFile, readdir, realpath, lstat, rename, unlink, rmdir } from "node:fs/promises";
import { resolve, relative, isAbsolute, join, dirname, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const inside = (parent, child) => { const part = relative(parent, child); return !part || (!part.startsWith(".." + sep) && part !== ".." && !isAbsolute(part)); };

async function durableFile(path, bytes) {
  const file = await open(path, "wx", 0o600);
  try { await file.writeFile(bytes); await file.sync(); } finally { await file.close(); }
}

export async function runRetention(config, connectionString = process.env.RETENTION_DATABASE_URL) {
  if (!connectionString) throw new Error("Tetapkan RETENTION_DATABASE_URL untuk akun pemeliharaan.");
  const apply = config.MODE === "apply";
  if (!["preview", "apply"].includes(config.MODE)) throw new Error("MODE harus preview atau apply.");
  if (apply && (typeof config.APPROVAL_REFERENCE !== "string" || config.APPROVAL_REFERENCE.trim().length < 10)) throw new Error("Isi referensi persetujuan kebijakan/JRA sebelum apply.");
  const days = { audit: config.AUDIT_HOT_DAYS ?? 180, guest: config.GUEST_PII_DAYS ?? 90,
    ip: config.TECHNICAL_PII_DAYS ?? 30, archive: config.ARCHIVE_RETAIN_DAYS ?? 1825 };
  for (const value of Object.values(days)) if (!Number.isInteger(value) || value < 1 || value > 36500) throw new Error("Retensi hari tidak valid.");
  const batchSize = config.BATCH_SIZE ?? 500;
  if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > 1000) throw new Error("BATCH_SIZE harus 1-1000.");
  if (!isAbsolute(config.ARCHIVE_DIR || "")) throw new Error("ARCHIVE_DIR harus absolut.");
  const destination = resolve(config.ARCHIVE_DIR);
  for (const source of [root, config.UPLOAD_DIR, config.LOG_DIR].filter(Boolean)) {
    if (!isAbsolute(source) || inside(resolve(source), destination) || inside(destination, resolve(source))) throw new Error("Arsip audit harus terpisah dari source, upload dan log runtime.");
  }
  const db = new Client({ connectionString });
  await db.connect();
  const result = { mode: apply ? "apply" : "preview", auditEligible: 0, guestEligible: 0, archived: 0, anonymized: 0, redacted: 0, purged: 0 };
  try {
    const locked = (await db.query("SELECT pg_try_advisory_lock(478240, 4) AS locked")).rows[0].locked;
    if (!locked) throw new Error("Job retensi lain sedang berjalan.");
    await db.query("SET lock_timeout = '5min'");
    if (apply) await db.query("SELECT pg_advisory_lock(478240, 2)");
    await db.query("BEGIN");
    const counts = (await db.query(`SELECT
      (SELECT count(*)::int FROM activity_logs WHERE created_at < now() - $1 * interval '1 day' AND NOT retention_hold) AS audit,
      (SELECT count(*)::int FROM guest_books WHERE created_at < now() - $2 * interval '1 day' AND anonymized_at IS NULL AND NOT retention_hold) AS guest`, [days.audit, days.guest])).rows[0];
    result.auditEligible = counts.audit; result.guestEligible = counts.guest;
    if (!apply || config.PAUSED) { await db.query("ROLLBACK"); return { ...result, paused: Boolean(config.PAUSED) }; }

    // Bounded batches; held records are never anonymized or moved.
    const guests = await db.query(`WITH batch AS (
      SELECT id FROM guest_books WHERE created_at < now() - $1 * interval '1 day' AND anonymized_at IS NULL AND NOT retention_hold
      ORDER BY created_at LIMIT $2 FOR UPDATE SKIP LOCKED)
      UPDATE guest_books SET nama = 'Pengunjung dianonimkan', alamat = 'Tidak dicatat', no_telp = '',
        keperluan = NULL, ip_address = NULL, user_agent = NULL, anonymized_at = now()
      FROM batch WHERE guest_books.id = batch.id`, [days.guest, batchSize]);
    result.anonymized = guests.rowCount;
    const guestLogs = await db.query(`WITH batch AS (SELECT id FROM activity_logs
      WHERE (entity_type = 'GUEST_BOOK' OR action = 'GUEST_ACCESS') AND created_at < now() - $1 * interval '1 day'
        AND NOT retention_hold AND (user_name IS DISTINCT FROM 'Pengunjung' OR user_id IS NOT NULL
          OR user_role IS DISTINCT FROM 'Tamu' OR division_name IS NOT NULL OR entity_id IS NOT NULL
          OR description IS DISTINCT FROM 'Akses katalog publik.' OR ip_address IS NOT NULL)
      ORDER BY created_at LIMIT $2 FOR UPDATE SKIP LOCKED)
      UPDATE activity_logs SET user_id = NULL, user_name = 'Pengunjung', user_role = 'Tamu', division_name = NULL,
        entity_id = NULL, description = 'Akses katalog publik.', ip_address = NULL FROM batch WHERE activity_logs.id = batch.id`, [days.guest, batchSize]);
    const technicalLogs = await db.query(`WITH batch AS (SELECT id FROM activity_logs WHERE created_at < now() - $1 * interval '1 day'
      AND ip_address IS NOT NULL AND NOT retention_hold ORDER BY created_at LIMIT $2 FOR UPDATE SKIP LOCKED)
      UPDATE activity_logs SET ip_address = NULL FROM batch WHERE activity_logs.id = batch.id`, [days.ip, batchSize]);
    const accessLogs = await db.query(`WITH batch AS (SELECT id FROM site_access_logs WHERE visited_at < now() - $1 * interval '1 day'
      AND (ip_hash IS NOT NULL OR user_agent IS NOT NULL OR user_id IS NOT NULL) ORDER BY visited_at LIMIT $2 FOR UPDATE SKIP LOCKED)
      UPDATE site_access_logs SET ip_hash = NULL, user_agent = NULL, user_id = NULL FROM batch WHERE site_access_logs.id = batch.id`, [days.ip, batchSize]);
    result.redacted = guestLogs.rowCount + technicalLogs.rowCount + accessLogs.rowCount;

    const rows = (await db.query(`SELECT * FROM activity_logs WHERE created_at < now() - $1 * interval '1 day'
      AND NOT retention_hold ORDER BY id LIMIT $2 FOR UPDATE SKIP LOCKED`, [days.audit, batchSize])).rows;
    if (rows.length) {
      await mkdir(destination, { recursive: true, mode: 0o700 });
      const actualRoot = await realpath(destination);
      if ((await lstat(destination)).isSymbolicLink()) throw new Error("ARCHIVE_DIR tidak boleh berupa junction/symlink.");
      for (const source of [root, config.UPLOAD_DIR, config.LOG_DIR].filter(Boolean)) {
        const actualSource = await realpath(source).catch(() => resolve(source));
        if (inside(actualSource, actualRoot) || inside(actualRoot, actualSource)) throw new Error("Path arsip fisik tidak terpisah.");
      }
      const id = randomUUID(); const folder = `audit-${Date.now()}-${id}`;
      const staging = join(actualRoot, `.partial-${id}`); const target = join(actualRoot, folder);
      await mkdir(staging, { mode: 0o700 });
      // Even if old guest logs exceed this batch's redaction budget, never
      // propagate their identity into a new archive.
      const safeRows = rows.map((row) => row.entity_type === "GUEST_BOOK" || row.action === "GUEST_ACCESS"
        ? { ...row, user_id: null, user_name: "Pengunjung", user_role: "Tamu", entity_id: null,
          division_name: null, description: "Akses katalog publik.", ip_address: null } : { ...row, ip_address: null });
      const bytes = gzipSync(safeRows.map((row) => JSON.stringify(row) + "\n").join(""));
      const sha256 = hash(bytes);
      const manifest = { application: "dpupkp-audit", version: 1, id, sha256, count: rows.length,
        firstId: String(rows[0].id), lastId: String(rows.at(-1).id), archivedAt: new Date().toISOString() };
      await durableFile(join(staging, "audit.jsonl.gz"), bytes);
      await durableFile(join(staging, "manifest.json"), JSON.stringify(manifest) + "\n");
      if (hash(await readFile(join(staging, "audit.jsonl.gz"))) !== sha256) throw new Error("Verifikasi arsip audit gagal.");
      await rename(staging, target);
      await db.query(`INSERT INTO audit_archive_receipts(id, folder, sha256, row_count, first_id, last_id, policy_reference)
        VALUES ($1,$2,$3,$4,$5,$6,$7)`, [id, folder, sha256, rows.length, manifest.firstId, manifest.lastId, config.APPROVAL_REFERENCE.slice(0, 250)]);
      await db.query("DELETE FROM activity_logs WHERE id = ANY($1::bigint[])", [rows.map((row) => row.id)]);
      result.archived = rows.length;
    }
    await db.query("COMMIT");

    if (config.PURGE_ARCHIVES === true) {
      // Receipt remains as a tombstone. Unknown/partial/orphan folders are never deleted.
      const expired = (await db.query(`SELECT * FROM audit_archive_receipts WHERE NOT retention_hold AND purged_at IS NULL
        AND (purge_started_at IS NOT NULL OR archived_at < now() - $1 * interval '1 day') ORDER BY archived_at LIMIT 10`, [days.archive])).rows;
      for (const receipt of expired) {
        await db.query("BEGIN");
        const current = (await db.query("SELECT * FROM audit_archive_receipts WHERE id = $1 AND NOT retention_hold AND purged_at IS NULL FOR UPDATE", [receipt.id])).rows[0];
        if (!current) { await db.query("ROLLBACK"); continue; }
        if (!/^audit-\d{13}-[a-f0-9-]{36}$/.test(receipt.folder)) throw new Error("Nama arsip tidak valid.");
        const archiveRoot = await realpath(destination); const target = join(archiveRoot, receipt.folder);
        const info = await lstat(target).catch((error) => { if (error.code === "ENOENT" && current.purge_started_at) return null; throw error; });
        if (info && (info.isSymbolicLink() || !info.isDirectory() || dirname(await realpath(target)) !== archiveRoot)) throw new Error("Path arsip tidak aman.");
        const entries = info ? (await readdir(target)).sort() : [];
        if (entries.some((name) => !["audit.jsonl.gz", "manifest.json"].includes(name)) || (!current.purge_started_at && entries.length !== 2)) throw new Error("Arsip memiliki entri tak dikenal/hilang.");
        for (const file of entries) if (!(await lstat(join(target, file))).isFile() || (await lstat(join(target, file))).isSymbolicLink()) throw new Error("Entri arsip tidak aman.");
        if (entries.includes("manifest.json")) {
          const manifest = JSON.parse(await readFile(join(target, "manifest.json"), "utf8"));
          if (manifest.id !== receipt.id) throw new Error("Identitas arsip tidak cocok.");
        }
        if (entries.includes("audit.jsonl.gz") && hash(await readFile(join(target, "audit.jsonl.gz"))) !== receipt.sha256) throw new Error("Checksum arsip kedaluwarsa gagal.");
        // Commit the pending marker BEFORE filesystem deletion. Restart safely
        // resumes partial deletion while retaining a permanent receipt.
        await db.query("UPDATE audit_archive_receipts SET purge_started_at = coalesce(purge_started_at, now()) WHERE id = $1", [receipt.id]);
        await db.query("COMMIT");
        for (const file of entries) await unlink(join(target, file));
        if (info) await rmdir(target);
        await db.query("UPDATE audit_archive_receipts SET purged_at = now() WHERE id = $1", [receipt.id]);
        result.purged++;
      }
    }
    return result;
  } catch (error) { await db.query("ROLLBACK").catch(() => {}); throw error; }
  finally { await db.end(); }
}
