import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const root = fileURLToPath(new URL("../", import.meta.url));
const loopback = "127.0.0.1";
const database = "dpupkp_test";
const pgBin = process.env.PG_BIN;
if (pgBin && !isAbsolute(pgBin)) throw new Error("PG_BIN harus berupa direktori absolut.");

function run(command, args, options) {
  return execFileSync(command, args, { cwd: root, windowsHide: true, stdio: "inherit", ...options });
}

function postgres(tool, args) {
  const executable = pgBin ? join(pgBin, tool + (process.platform === "win32" ? ".exe" : "")) : tool;
  return run(executable, args);
}

function freePort() {
  const server = createServer();
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, loopback, () => {
      const { port } = server.address();
      server.close((error) => error ? reject(error) : resolve(port));
    });
  });
}

const pgPort = await freePort();
const appPort = await freePort();
const baseURL = `http://${loopback}:${appPort}`;
const tempRoot = await realpath(tmpdir());
const fixture = await mkdtemp(join(tempRoot, "dpupkp-functional-"));
const data = join(fixture, "pgdata");
const passwordFile = join(fixture, "pg-init-password");
const randomPassword = () => randomBytes(24).toString("hex");
const adminPassword = randomPassword();
const appPassword = randomPassword();
const retentionPassword = randomPassword();
const dbUrl = (role, password, name = database) => `postgresql://${role}:${password}@${loopback}:${pgPort}/${name}?sslmode=disable`;
let postgresStarted = false;

try {
  await writeFile(passwordFile, `${adminPassword}\n`, { mode: 0o600, flag: "wx" });
  postgres("initdb", ["-D", data, "-U", "postgres", "-A", "scram-sha-256", "--pwfile", passwordFile,
    "--locale=C", "--encoding=UTF8", "--no-instructions"]);
  await rm(passwordFile);
  // The disposable cluster only needs TCP loopback. Ubuntu's system socket directory
  // belongs to postgres and is not writable by the GitHub Actions runner.
  if (process.platform === "linux") {
    await writeFile(join(data, "postgresql.conf"), "\nunix_socket_directories = ''\n", { flag: "a" });
  }
  postgres("pg_ctl", ["-D", data, "-l", join(fixture, "postgres.log"), "-o", `-h ${loopback} -p ${pgPort}`, "-w", "start"]);
  postgresStarted = true;

  const admin = new pg.Client({ connectionString: dbUrl("postgres", adminPassword, "postgres") });
  try {
    await admin.connect();
    await admin.query(`CREATE DATABASE ${database}`);
    // These interpolated passwords are freshly generated hexadecimal strings.
    await admin.query(`CREATE ROLE dpupkp_app LOGIN NOSUPERUSER NOBYPASSRLS PASSWORD '${appPassword}';
      CREATE ROLE dpupkp_retention LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS PASSWORD '${retentionPassword}';`);
  } finally {
    await admin.end();
  }

  const seedPasswords = run(process.execPath, ["scripts/seed-ci.mjs", "--generate-passwords"], {
    stdio: ["ignore", "pipe", "inherit"], encoding: "utf8",
  }).trim();
  const env = {
    ...process.env,
    APP_ORIGIN: baseURL,
    HOSTNAME: loopback,
    PORT: String(appPort),
    E2E_BASE_URL: baseURL,
    E2E_FIXTURE_DIR: fixture,
    DATABASE_URL: dbUrl("dpupkp_app", appPassword),
    MIGRATION_DATABASE_URL: dbUrl("postgres", adminPassword),
    RETENTION_DATABASE_URL: dbUrl("dpupkp_retention", retentionPassword),
    UPLOAD_DIR: join(fixture, "uploads"),
    LOG_DIR: join(fixture, "logs"),
    CLAMAV_MODE: "off",
    SESSION_SECRET: randomBytes(48).toString("base64url"),
    SEED_PASSWORDS_JSON: seedPasswords,
  };

  for (const script of ["scripts/migrate-db.mjs", "scripts/seed-ci.mjs", "scripts/build-app.mjs"]) {
    run(process.execPath, [script], { env });
  }
  try {
    run(process.execPath, ["node_modules/@playwright/test/cli.js", "test", ...process.argv.slice(2)], { env });
  } catch (error) {
    if (typeof error.status !== "number") throw error;
    process.exitCode = error.status;
  }
} finally {
  if (postgresStarted) postgres("pg_ctl", ["-D", data, "-m", "fast", "-w", "stop"]);
  const resolved = await realpath(fixture);
  if (dirname(resolved) !== tempRoot) throw new Error("Direktori fixture berada di luar direktori sementara.");
  await rm(resolved, { recursive: true, force: true, maxRetries: 3 });
}
