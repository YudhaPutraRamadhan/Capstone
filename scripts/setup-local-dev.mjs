import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { fileURLToPath } from "node:url";
import { parseArgs, parseEnv } from "node:util";
import { Client } from "pg";

const root = fileURLToPath(new URL("../", import.meta.url));
const envFile = join(root, ".env.development.local");
const marker = "# Dibuat oleh dev:setup untuk database dpupkp_demo";
const host = "127.0.0.1";
const database = "dpupkp_demo";
const ownerRole = "dpupkp_demo_owner";
const appRole = "dpupkp_app";
const randomPassword = () => randomBytes(32).toString("base64url");

async function readAdminPassword() {
  if (process.env.DPUPKP_DEV_POSTGRES_PASSWORD !== undefined) return process.env.DPUPKP_DEV_POSTGRES_PASSWORD;
  if (!process.stdin.isTTY) throw new Error("Jalankan setup dari terminal interaktif.");
  const mutedOutput = new Writable({ write(_chunk, _encoding, done) { done(); } });
  const prompt = createInterface({ input: process.stdin, output: mutedOutput, terminal: true });
  const abort = new AbortController();
  prompt.once("SIGINT", () => abort.abort());
  try {
    process.stdout.write("Password akun postgres di laptop ini: ");
    return await prompt.question("", { signal: abort.signal });
  } finally {
    prompt.close();
    process.stdout.write("\n");
  }
}

function runScript(name, { env = process.env, args = [], capture = false } = {}) {
  const childEnv = { ...env };
  delete childEnv.DPUPKP_DEV_POSTGRES_PASSWORD;
  const result = spawnSync(process.execPath, [join(root, "scripts", name), ...args], {
    cwd: root, env: childEnv, encoding: "utf8", windowsHide: true,
    stdio: capture ? ["ignore", "pipe", "inherit"] : "inherit",
  });
  if (result.error || result.status !== 0) throw new Error(`${name} gagal. Periksa pesan di atas.`);
  return result.stdout;
}

function parseDemoUrl(value, role) {
  const url = URL.parse(value ?? "");
  if (url?.protocol !== "postgresql:" || url.hostname !== host || url.pathname !== `/${database}` ||
      url.username !== role || !url.password || !url.port || url.search !== "?sslmode=disable" || url.hash) {
    throw new Error("Konfigurasi lama tidak menunjuk database demo lokal yang dikelola dev:setup.");
  }
  return url;
}

async function setup() {
  const { values } = parseArgs({ options: { port: { type: "string" }, help: { type: "boolean" } } });
  if (values.help) {
    console.log("npm run dev:setup -- [--port 5432]");
    return;
  }
  const port = Number(values.port ?? 5432);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Port PostgreSQL harus di antara 1 dan 65535.");
  const overrides = ["DATABASE_URL", "SESSION_SECRET", "APP_ORIGIN", "UPLOAD_DIR", "CLAMAV_MODE"].filter((key) => process.env[key] !== undefined);
  if (overrides.length) throw new Error(`Buka terminal tanpa variabel ${overrides.join(", ")} agar Next.js menggunakan konfigurasi demo.`);

  const existing = await readFile(envFile, "utf8").catch((error) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
  if (existing !== null) {
    if (!existing.startsWith(`${marker}\n`) && !existing.startsWith(`${marker}\r\n`)) {
      throw new Error(".env.development.local sudah berisi konfigurasi lain. Simpan salinannya sebelum memilih setup demo.");
    }
    const config = parseEnv(existing);
    const owner = parseDemoUrl(config.MIGRATION_DATABASE_URL, ownerRole);
    const app = parseDemoUrl(config.DATABASE_URL, appRole);
    if (owner.port !== app.port || (values.port && Number(owner.port) !== port)) throw new Error("Port tidak sama dengan konfigurasi demo yang sudah ada.");
    runScript("migrate-db.mjs", { env: { ...process.env, MIGRATION_DATABASE_URL: owner.href } });
    console.log("Migrasi database demo selesai. Jalankan npm run dev -- --hostname 127.0.0.1.");
    return;
  }

  const admin = new Client({ host, port, user: "postgres", database: "postgres", ssl: false,
    password: await readAdminPassword(), connectionTimeoutMillis: 5000 });
  let rolesCreated = false;
  let databaseCreated = false;
  try {
    await admin.connect();
    const lock = await admin.query("SELECT pg_try_advisory_lock(478240, 4) AS acquired");
    if (!lock.rows[0].acquired) throw new Error("Setup demo lain sedang berjalan.");
    const conflicts = await admin.query(`SELECT
      EXISTS (SELECT 1 FROM pg_database WHERE datname = $1) AS database_exists,
      EXISTS (SELECT 1 FROM pg_roles WHERE rolname IN ($2, $3)) AS roles_exist`, [database, ownerRole, appRole]);
    if (conflicts.rows[0].database_exists || conflicts.rows[0].roles_exist) {
      throw new Error("Database dpupkp_demo atau role DPUPKP sudah ada pada PostgreSQL ini. Gunakan konfigurasi yang sudah dibuat, atau pilih instalasi PostgreSQL lokal yang terpisah.");
    }

    const ownerPassword = randomPassword();
    const appPassword = randomPassword();
    // Identifiers are fixed and both passwords use the base64url alphabet.
    await admin.query(`BEGIN;
      CREATE ROLE ${ownerRole} LOGIN PASSWORD '${ownerPassword}' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
      CREATE ROLE ${appRole} LOGIN PASSWORD '${appPassword}' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
      COMMIT;`);
    rolesCreated = true;
    await admin.query(`CREATE DATABASE ${database} OWNER ${ownerRole}`);
    databaseCreated = true;
    await admin.query(`REVOKE CONNECT, TEMPORARY ON DATABASE ${database} FROM PUBLIC;
      GRANT CONNECT ON DATABASE ${database} TO ${appRole};`);

    const base = resolve(process.env.LOCALAPPDATA || join(homedir(), ".local", "share"), "DPUPKP");
    await mkdir(base, { recursive: true, mode: 0o700 });
    const uploads = await mkdtemp(join(base, "demo-uploads-"));
    const formatUrl = (role, password) => `postgresql://${role}:${password}@${host}:${port}/${database}?sslmode=disable`;
    const migrationUrl = formatUrl(ownerRole, ownerPassword);
    const passwords = runScript("seed-ci.mjs", { args: ["--generate-passwords"], capture: true }).trim();
    const env = { ...process.env, MIGRATION_DATABASE_URL: migrationUrl, UPLOAD_DIR: uploads, SEED_PASSWORDS_JSON: passwords };
    runScript("migrate-db.mjs", { env });
    runScript("seed-ci.mjs", { env });
    const uploadPath = process.platform === "win32" ? uploads.replaceAll("\\", "/") : uploads;
    await writeFile(envFile, [marker,
      `DATABASE_URL=${formatUrl(appRole, appPassword)}`,
      `MIGRATION_DATABASE_URL=${migrationUrl}`,
      `SESSION_SECRET=${randomPassword()}`,
      `UPLOAD_DIR=${JSON.stringify(uploadPath).replaceAll("$", "\\$")}`,
      "APP_ENV=development", "APP_ORIGIN=", "CLAMAV_MODE=off", "",
    ].join("\n"), { mode: 0o600, flag: "wx" });
    console.log("Setup selesai. Jalankan npm run dev -- --hostname 127.0.0.1.");
    console.log(`Login superadmin dengan password sementara ${JSON.parse(passwords).superadmin}.`);
  } catch (error) {
    // Only clean up a database and roles created by this invocation.
    try {
      if (databaseCreated) await admin.query(`DROP DATABASE ${database}`);
      if (rolesCreated) await admin.query(`DROP ROLE ${ownerRole}, ${appRole}`);
    } catch {
      console.error("Setup belum selesai dan PostgreSQL tidak dapat membersihkan database/role yang baru dibuat.");
    }
    throw error;
  } finally {
    await admin.end();
  }
}

setup().catch((error) => {
  if (error.code === "ECONNREFUSED") console.error("PostgreSQL lokal belum dapat dihubungi. Jalankan layanannya dan periksa port.");
  else if (error.code === "28P01") console.error("Password akun postgres lokal salah.");
  else console.error(error.message);
  process.exitCode = 1;
});
