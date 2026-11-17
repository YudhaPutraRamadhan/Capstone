import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { Client } from "pg";

const directory = new URL("./migrations/", import.meta.url);
const connectionString = process.env.MIGRATION_DATABASE_URL;
if (!connectionString) throw new Error("Tetapkan MIGRATION_DATABASE_URL untuk role pemilik skema.");

const db = new Client({ connectionString });
await db.connect();
try {
  await db.query("BEGIN");
  await db.query("SELECT pg_advisory_xact_lock(478240, 1)");
  await db.query("SET LOCAL search_path TO public, pg_catalog");
  await db.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      sha256 TEXT NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
  const files = (await readdir(directory)).filter((name) => /^\d{3}-[a-z0-9-]+\.sql$/.test(name)).sort();
  const { rows } = await db.query("SELECT version, sha256 FROM schema_migrations");
  const applied = new Map(rows.map(({ version, sha256 }) => [version, sha256]));
  for (const name of applied.keys()) {
    if (!files.includes(name)) throw new Error(`Migrasi yang sudah terpasang tidak ada di checkout: ${name}`);
  }
  for (const name of files) {
    const sql = (await readFile(new URL(name, directory), "utf8")).replace(/\r\n/g, "\n");
    const checksum = createHash("sha256").update(sql).digest("hex");
    const previous = applied.get(name);
    if (previous && previous !== checksum) throw new Error(`Isi migrasi yang sudah diterapkan berubah: ${name}`);
    if (previous) continue;
    await db.query(sql);
    await db.query("INSERT INTO schema_migrations(version, sha256) VALUES ($1, $2)", [name, checksum]);
    console.log(`Migrasi diterapkan: ${name}`);
  }
  await db.query(await readFile(new URL("permissions.sql", directory), "utf8"));
  await db.query("COMMIT");
  console.log("Skema dan izin role aplikasi siap.");
} catch (error) {
  await db.query("ROLLBACK");
  throw error;
} finally {
  await db.end();
}
