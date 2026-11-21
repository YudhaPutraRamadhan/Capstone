import { readFile, realpath } from "node:fs/promises";
import { parseEnv } from "node:util";
import { execFileSync } from "node:child_process";
import { join, relative, isAbsolute, sep } from "node:path";
import { Client } from "pg";

// Explicit operator-only check; never prints connection strings or credentials.
try {
  const [runtimeFile, migrationFile, backupFile, expectedEnvironment, healthOrigin] = process.argv.slice(2);
  const runtime = parseEnv(await readFile(runtimeFile, "utf8"));
  const migration = parseEnv(await readFile(migrationFile, "utf8"));
  const backup = JSON.parse((await readFile(backupFile, "utf8")).replace(/^\uFEFF/, ""));
  if (!["staging", "production"].includes(expectedEnvironment) || runtime.APP_ENV !== expectedEnvironment) throw new Error("Profil environment tidak sesuai.");
  const origin = new URL(runtime.APP_ORIGIN);
  if (origin.username || origin.password || origin.search || origin.hash || origin.pathname !== "/"
    || (origin.protocol !== "https:" && !(origin.protocol === "http:" && ["127.0.0.1", "localhost"].includes(origin.hostname)))) throw new Error("APP_ORIGIN harus HTTPS atau HTTP loopback.");
  if (new URL(healthOrigin).href !== origin.href) throw new Error("Target smoke harus sesuai origin layanan.");
  if (await realpath(runtime.UPLOAD_DIR) !== await realpath(backup.UPLOAD_DIR)) throw new Error("Upload runtime dan backup berbeda.");
  const uploads = await realpath(runtime.UPLOAD_DIR);
  for (const file of [runtimeFile, migrationFile, backupFile, backup.PGSERVICEFILE, backup.PGPASSFILE]) {
    const rest = relative(uploads, await realpath(file));
    if (!rest || (!isAbsolute(rest) && rest !== ".." && !rest.startsWith(".." + sep))) throw new Error("Konfigurasi secret tidak boleh berada di upload.");
  }
  const sql = "SELECT json_build_object('db', current_database(), 'oid', (SELECT oid::text FROM pg_database WHERE datname=current_database()), 'host', inet_server_addr()::text, 'port', inet_server_port())";
  async function identity(connectionString) {
    const db = new Client({ connectionString }); await db.connect();
    try { return (await db.query(sql)).rows[0].json_build_object; } finally { await db.end(); }
  }
  const app = await identity(runtime.DATABASE_URL);
  const owner = await identity(migration.MIGRATION_DATABASE_URL);
  const raw = execFileSync(join(backup.PG_BIN, "psql" + (process.platform === "win32" ? ".exe" : "")),
    ["--no-psqlrc", "-tA", "--set=ON_ERROR_STOP=1", "--command", sql], { windowsHide: true, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, PGSERVICE: backup.PGSERVICE, PGSERVICEFILE: backup.PGSERVICEFILE, PGPASSFILE: backup.PGPASSFILE, PGCONNECT_TIMEOUT: "10" } });
  if (JSON.stringify(app) !== JSON.stringify(owner) || JSON.stringify(app) !== JSON.stringify(JSON.parse(raw.trim()))) throw new Error("Target DB aplikasi, migrasi, dan backup berbeda.");
  process.stdout.write('{"preflight":"passed"}\n');
} catch { process.stderr.write("Preflight gagal: periksa profil staging/produksi, koneksi DB dan target backup.\n"); process.exitCode = 1; }
