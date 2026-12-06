import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:net";
import { access, appendFile, cp, mkdir, mkdtemp, readFile, readdir, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, isAbsolute, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import bcrypt from "bcryptjs";
import { Client } from "pg";
import sharp from "sharp";
import { backup, drill, restore, verify } from "./archive-backup.mjs";
import { openBackupSession } from "./lib/backup-postgres.mjs";
import { pruneSnapshots, selectRetainedSnapshots } from "./lib/backup-retention.mjs";
import { runRetention } from "./lib/operational-retention.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const adminUrl = process.env.BACKUP_TEST_ADMIN_URL;
assert.ok(adminUrl, "Set BACKUP_TEST_ADMIN_URL to a disposable loopback PostgreSQL administrator connection.");
const parsed = new URL(adminUrl);
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname), "DR tests require a loopback PostgreSQL instance.");
await access(join(root, ".next/standalone/server.js"));

const directory = await mkdtemp(join(tmpdir(), "dpupkp-dr-test-"));
const sourceName = "dpupkp_dr_" + randomUUID().replaceAll("-", "");
const restoredName = sourceName + "_r";
const legacyName = sourceName + "_l";
const applicationRole = sourceName + "_app";
const sourceUploads = join(directory, "source-uploads");
const sourceAudits = join(directory, "source-audits");
const restoredAudits = join(directory, "restored-audits");
const restoredUploads = join(directory, "restored-uploads");
const destination = join(directory, "backups");
const admin = new Client({ connectionString: adminUrl });
let source;
let restored;
let app;
let adminConnected = false;

function databaseUrl(name) {
  const url = new URL(adminUrl);
  url.pathname = "/" + name;
  return url.toString();
}

function migrate(name) {
  const result = spawnSync(process.execPath, [join(root, "scripts/migrate-db.mjs")], {
    env: { ...process.env, MIGRATION_DATABASE_URL: databaseUrl(name) },
    cwd: root, stdio: "inherit", windowsHide: true,
  });
  assert.equal(result.status, 0, "Database migration failed");
}

function candidate(createdAt) {
  return {
    name: "dpupkp-" + createdAt.replace(/[:.]/g, "-") + "-" + randomUUID(),
    createdAt,
  };
}

async function testRetention() {
  const snapshots = [];
  for (let month = 0; month < 15; month++) {
    snapshots.push(candidate(new Date(Date.UTC(2025, month, 1)).toISOString()));
  }
  for (let day = 1; day <= 61; day++) {
    snapshots.push(candidate(new Date(Date.UTC(2026, 3, day, 8)).toISOString()));
  }
  snapshots.push(candidate("2026-05-31T10:00:00.000Z"));
  const keep = selectRetainedSnapshots(snapshots);
  assert.equal(keep.size, 21);
  const retainedDates = snapshots.filter(({ name }) => keep.has(name)).map(({ createdAt }) => createdAt);
  assert.ok(retainedDates.includes("2026-05-31T10:00:00.000Z"));
  assert.ok(!retainedDates.includes("2026-05-31T08:00:00.000Z"));
  for (const day of [10, 17, 24, 25, 26, 27, 28, 29, 30]) {
    assert.ok(retainedDates.includes(`2026-05-${day}T08:00:00.000Z`));
  }
  assert.ok(retainedDates.includes("2026-04-30T08:00:00.000Z"));
  assert.ok(retainedDates.includes("2025-06-01T00:00:00.000Z"));
  assert.ok(!retainedDates.includes("2025-05-01T00:00:00.000Z"));
  const boundary = [
    candidate("2026-01-31T16:30:00.000Z"),
    candidate("2026-01-31T17:30:00.000Z"),
    candidate("2026-01-31T18:30:00.000Z"),
  ];
  assert.deepEqual(selectRetainedSnapshots(boundary), new Set([boundary[2].name, boundary[0].name]));
  assert.equal(selectRetainedSnapshots(boundary, "UTC").size, 1);

  const retentionDirectory = join(directory, "retention");
  await mkdir(retentionDirectory);
  for (const snapshot of snapshots) {
    const path = join(retentionDirectory, snapshot.name);
    await mkdir(join(path, "uploads"), { recursive: true });
    await writeFile(join(path, "database.dump"), "fixture");
    const manifest = {
      version: 2, createdAt: snapshot.createdAt, attachments: [], dumpSha256: "a".repeat(64),
    };
    if (snapshot === snapshots[0]) {
      manifest.version = 1;
      delete manifest.createdAt;
    }
    await writeFile(join(path, "manifest.json"), JSON.stringify(manifest));
  }
  await mkdir(join(retentionDirectory, ".partial-incomplete"));
  await mkdir(join(retentionDirectory, "operator-notes"));
  const pendingExpiry = ".expired-" + candidate("2020-01-02T00:00:00.000Z").name;
  await mkdir(join(retentionDirectory, pendingExpiry));
  await writeFile(join(retentionDirectory, pendingExpiry, "interrupted-delete"), "fixture");
  const outside = join(directory, "outside");
  await mkdir(outside);
  await writeFile(join(outside, "keep.txt"), "keep");
  const link = candidate("2020-01-01T00:00:00.000Z").name;
  await symlink(outside, join(retentionDirectory, link), process.platform === "win32" ? "junction" : "dir");
  const newest = snapshots.at(-1).name;
  await assert.rejects(pruneSnapshots(retentionDirectory, "missing"), /diverifikasi/);
  await assert.rejects(pruneSnapshots(retentionDirectory, snapshots[0].name), /Jam snapshot/);
  const result = await pruneSnapshots(retentionDirectory, newest);
  assert.equal(result.kept, 21);
  assert.equal(result.removed, snapshots.length - 21 + 1);
  await assert.rejects(access(join(retentionDirectory, pendingExpiry)), /ENOENT/);
  await access(join(retentionDirectory, ".partial-incomplete"));
  await access(join(retentionDirectory, "operator-notes"));
  assert.equal(await readFile(join(outside, "keep.txt"), "utf8"), "keep");
  for (const { name } of snapshots.filter(({ name }) => keep.has(name))) {
    await access(join(retentionDirectory, name));
  }
  console.log("[PASS] Retensi 7/4/12, batas bulan WIB, folder parsial, dan perlindungan junction");
}

function passValue(value) {
  return value.replaceAll("\\", "\\\\").replaceAll(":", "\\:");
}

async function testScheduledConfiguration() {
  const fixture = join(directory, "scheduler");
  const destination = join(fixture, "destination");
  const uploads = join(fixture, "uploads");
  const logs = join(fixture, "logs");
  for (const path of [destination, uploads, logs]) await mkdir(path, { recursive: true });
  const service = join(fixture, "pg_service.conf");
  const passfile = join(fixture, "pgpass.conf");
  await writeFile(service, "");
  await writeFile(passfile, "");
  const configPath = join(fixture, "backup.json");
  const config = {
    PROJECT_ROOT: root, NODE_PATH: process.execPath, BACKUP_DIR: destination, UPLOAD_DIR: uploads,
    DATABASE_VOLUME_PATH: fixture, PG_BIN: process.env.PG_BIN || dirname(process.execPath),
    PGSERVICE: "source", PGSERVICEFILE: service, PGPASSFILE: passfile, LOG_DIR: logs,
  };
  await writeFile(configPath, "\uFEFF" + JSON.stringify(config));
  const runner = join(root, "scripts/run-scheduled-backup.mjs");
  const initialized = spawnSync(process.execPath, [runner, "--initialize", configPath], { encoding: "utf8", windowsHide: true });
  assert.equal(initialized.status, 0, initialized.stderr);
  assert.ok(JSON.parse(await readFile(configPath, "utf8")).DESTINATION_ID);
  const sameVolume = spawnSync(process.execPath, [runner, configPath], { encoding: "utf8", windowsHide: true });
  assert.equal(sameVolume.status, 1);
  assert.match(sameVolume.stderr, /volume data sumber/);
  await rm(join(destination, ".dpupkp-backup-target.json"));
  const missingTarget = spawnSync(process.execPath, [runner, configPath], { encoding: "utf8", windowsHide: true });
  assert.equal(missingTarget.status, 1);
  assert.match(missingTarget.stderr, /ENOENT/);
  const [log] = await readdir(logs);
  const events = (await readFile(join(logs, log), "utf8")).trim().split("\n").map((line) => JSON.parse(line));
  assert.equal(events.filter(({ event }) => event === "failed").length, 2);
  assert.ok(!events.some(({ event }) => event === "succeeded"));
  console.log("[PASS] Konfigurasi Windows UTF-8 BOM, penolakan volume sumber/target hilang, dan log kegagalan");
}

try {
  await testRetention();
  await testScheduledConfiguration();
  await admin.connect();
  adminConnected = true;
  for (const name of [sourceName, restoredName, legacyName]) await admin.query(`CREATE DATABASE "${name}"`);
  source = new Client({ connectionString: databaseUrl(sourceName) });
  restored = new Client({ connectionString: databaseUrl(restoredName) });
  await source.connect();
  await restored.connect();
  migrate(sourceName);
  await mkdir(sourceUploads);
  await mkdir(destination);
  const password = randomUUID() + "personal";
  const passwordHash = await bcrypt.hash(password, 10);
  const { rows: [user] } = await source.query(
    "INSERT INTO users (name, username, password, role_id) VALUES ('Admin DR', 'restore_admin', $1, 1) RETURNING id",
    [passwordHash],
  );
  const linkedUploadName = randomUUID() + "_second.pdf";
  await source.query(
    `INSERT INTO project_data (kode_arsip, tahun, division_id, program, kegiatan, sub_kegiatan,
       lokasi, nilai_proyek, nama_proyek, file_spk, file_spmk, uploaded_by)
     VALUES ('DR-TEST', 2026, 1, 'Program', 'Kegiatan', 'Sub kegiatan', 'Kantor', 1000,
       'Arsip Uji Restore', '/docs/restore-check.pdf', $2, $1)`, [user.id, `/docs/${linkedUploadName}`],
  );
  const pdf = Buffer.alloc(8 * 1024 ** 2, 65);
  pdf.write("%PDF-1.4\n");
  await writeFile(join(sourceUploads, "restore-check.pdf"), pdf);
  for (const name of [linkedUploadName, "spare.pdf", "retired.pdf"]) {
    await writeFile(join(sourceUploads, name), "%PDF-1.4\nfixture\n");
  }
  await source.query("INSERT INTO archive_file_cleanup (filename, retired_at) VALUES ('retired.pdf', now())");
  const pendingId = randomUUID();
  const pendingName = pendingId + "_pending.pdf";
  const legacyPendingName = randomUUID() + "_pending-legacy.pdf";
  const pendingFile = "%PDF-1.4\npending fixture\n";
  await writeFile(join(sourceUploads, pendingName), pendingFile);
  await writeFile(join(sourceUploads, legacyPendingName), pendingFile);
  await source.query(
    `INSERT INTO archive_pending_uploads (id, uploader_id, filename, size_bytes, ready, expires_at)
      VALUES ($1, $2, $3, $4, TRUE, now() + INTERVAL '24 hours')`,
    [pendingId, user.id, pendingName, Buffer.byteLength(pendingFile)],
  );
  await source.query("INSERT INTO auth_session_revocations (token_hash, expires_at) VALUES ($1, now() + INTERVAL '1 hour')", ["b".repeat(64)]);
  await source.query("INSERT INTO guest_visit_windows (source_key, submissions, expires_at) VALUES ($1, 1, now() + INTERVAL '10 minutes')", ["c".repeat(64)]);
  await source.query("INSERT INTO auth_rate_limits (key_hash, attempts, blocked_until, expires_at, attempt_token) VALUES ($1, 5, now() + interval '10 minutes', now() + interval '20 minutes', $2)", ["a".repeat(64), randomUUID()]);
  await source.query("INSERT INTO activity_logs(user_name,user_role,action,entity_type,description,created_at) VALUES('Staf Fixture','Admin','LOGIN','AUTH','DR audit fixture',now()-interval '400 days')");
  await runRetention({ MODE: "apply", APPROVAL_REFERENCE: "TEST-ONLY-DR-REFERENCE", ARCHIVE_DIR: sourceAudits }, databaseUrl(sourceName));

  const servicePath = join(directory, "pg_service.conf");
  const passPath = join(directory, "pgpass.conf");
  const host = parsed.hostname === "[::1]" ? "::1" : parsed.hostname;
  const port = parsed.port || "5432";
  const username = decodeURIComponent(parsed.username);
  await writeFile(servicePath, [["source", sourceName], ["restore", restoredName], ["legacy", legacyName]].map(([name, database]) =>
    `[${name}]\nhost=${host}\nport=${port}\ndbname=${database}\nuser=${username}\nsslmode=disable\n`,
  ).join("\n"), { mode: 0o600 });
  await writeFile(passPath, [host, port, "*", username, decodeURIComponent(parsed.password)].map(passValue).join(":") + "\n", { mode: 0o600 });
  Object.assign(process.env, {
    PGSERVICEFILE: servicePath, PGPASSFILE: passPath, PGSERVICE: "source",
    BACKUP_DIR: destination, UPLOAD_DIR: sourceUploads, AUDIT_ARCHIVE_DIR: sourceAudits, BACKUP_TIME_ZONE: "Asia/Jakarta",
  });

  await source.query("SELECT pg_advisory_lock(478240, 3)");
  await assert.rejects(backup(), /Job backup lain/);
  await source.query("SELECT pg_advisory_unlock(478240, 3)");
  process.env.PGSERVICE = "missing_fixture_service";
  const beforeConnectionFailure = await readdir(destination);
  await assert.rejects(backup({ retention: true }));
  assert.deepEqual(await readdir(destination), beforeConnectionFailure);
  process.env.PGSERVICE = "source";
  const lease = openBackupSession();
  try {
    await lease.query("SELECT pg_advisory_lock(478240, 2)");
    await source.query("SET lock_timeout = '150ms'");
    await assert.rejects(source.query("UPDATE project_data SET nama_proyek = 'Concurrent edit'"), /lock timeout/);
    await source.query("SET lock_timeout = 0");
  } finally {
    await lease.close();
  }
  console.log("[PASS] Job paralel ditolak dan perubahan arsip menunggu lock backup");

  const cover = await sharp({ create: { width: 12, height: 12, channels: 3, background: "#2d4167" } }).webp().toBuffer();
  const { rows: [news] } = await source.query(
    "UPDATE project_news SET cover_asset = NULL, cover_image = $1, cover_alt = $2 WHERE id = (SELECT max(id) FROM project_news) RETURNING id",
    [cover, "Foto warta uji restore"],
  );
  const snapshot = await backup({ retention: true });
  const checked = await verify(snapshot);
  assert.equal(checked.manifest.version, 2);
  assert.equal(checked.manifest.rowCounts.project_data, "1");
  assert.equal(checked.manifest.rowCounts.auth_rate_limits, "1");
  assert.equal(checked.manifest.rowCounts.auth_session_revocations, "1");
  assert.equal(checked.manifest.rowCounts.project_news, "4");
  assert.equal(checked.manifest.auditArchives.length, 1);
  assert.equal(checked.names.length, 3);
  assert.ok(checked.names.includes(linkedUploadName));
  assert.ok(!checked.names.includes("retired.pdf"));
  assert.ok(!checked.names.includes(pendingName));
  assert.ok(!checked.names.includes(legacyPendingName));
  assert.equal(await readFile(join(sourceUploads, pendingName), "utf8"), pendingFile);
  const beforeFailure = await readdir(destination);
  process.env.UPLOAD_DIR = join(directory, "unavailable");
  await assert.rejects(backup({ retention: true }), /ENOENT/);
  assert.deepEqual(await readdir(destination), beforeFailure);
  process.env.UPLOAD_DIR = sourceUploads;

  const damaged = join(directory, "damaged");
  await cp(snapshot, damaged, { recursive: true });
  await appendFile(join(damaged, "uploads", linkedUploadName), "damaged");
  await assert.rejects(verify(damaged), /Checksum lampiran/);
  await appendFile(join(damaged, "database.dump"), "damaged");
  await assert.rejects(verify(damaged), /checksum database/);
  const legacy = join(directory, "legacy");
  await cp(snapshot, legacy, { recursive: true });
  const legacyManifest = { ...checked.manifest, version: 1 };
  delete legacyManifest.rowCounts;
  delete legacyManifest.createdAt;
  await writeFile(join(legacy, "manifest.json"), JSON.stringify(legacyManifest));
  process.env.PGSERVICE = "legacy";
  process.env.UPLOAD_DIR = join(directory, "legacy-uploads");
  process.env.AUDIT_ARCHIVE_DIR = join(directory, "legacy-audits");
  await restore(legacy);
  assert.equal((await verify(legacy)).manifest.version, 1);
  await source.query("UPDATE users SET name = 'Nama sesudah snapshot'");

  process.env.PGSERVICE = "restore";
  process.env.UPLOAD_DIR = restoredUploads;
  process.env.AUDIT_ARCHIVE_DIR = restoredAudits;
  const report = await drill(snapshot);
  assert.equal(report.status, "passed");
  assert.equal(report.attachments, 3);
  assert.equal((await restored.query("SELECT 1 FROM archive_pending_uploads")).rowCount, 0);
  assert.equal((await restored.query("SELECT 1 FROM auth_session_revocations")).rowCount, 1);
  assert.equal((await restored.query("SELECT 1 FROM guest_visit_windows")).rowCount, 0);
  const { rows: [restoredNews] } = await restored.query("SELECT cover_image, cover_alt FROM project_news WHERE id = $1", [news.id]);
  assert.deepEqual(restoredNews.cover_image, cover);
  assert.equal(restoredNews.cover_alt, "Foto warta uji restore");
  const auditFolder = checked.manifest.auditArchives[0].folder;
  assert.deepEqual(await readFile(join(sourceAudits, auditFolder, "audit.jsonl.gz")), await readFile(join(restoredAudits, auditFolder, "audit.jsonl.gz")));
  const { rows: [restoredUser] } = await restored.query("SELECT name, password FROM users WHERE id = $1", [user.id]);
  assert.equal(restoredUser.name, "Admin DR");
  assert.ok(await bcrypt.compare(password, restoredUser.password));
  const { rows: [sequence] } = await restored.query(
    "SELECT nextval('project_data_id_seq') > (SELECT max(id) FROM project_data) AS ready",
  );
  assert.equal(sequence.ready, true);
  assert.deepEqual(await readFile(join(restoredUploads, "restore-check.pdf")), pdf);
  migrate(restoredName);
  const applicationPassword = randomUUID();
  const { rows: [roleCommand] } = await admin.query(
    "SELECT format('CREATE ROLE %I LOGIN NOSUPERUSER NOBYPASSRLS IN ROLE dpupkp_app PASSWORD %L', $1::text, $2::text) AS statement",
    [applicationRole, applicationPassword],
  );
  await admin.query(roleCommand.statement);
  const applicationUrl = new URL(databaseUrl(restoredName));
  applicationUrl.username = applicationRole;
  applicationUrl.password = applicationPassword;

  const portProbe = createServer();
  portProbe.listen(0, "127.0.0.1");
  await once(portProbe, "listening");
  const appPort = portProbe.address().port;
  await new Promise((resolve, reject) => portProbe.close((error) => error ? reject(error) : resolve()));
  app = spawn(process.execPath, ["server.js"], {
    cwd: join(root, ".next/standalone"), windowsHide: true, stdio: "ignore",
    env: { ...process.env, HOSTNAME: "127.0.0.1", PORT: String(appPort),
      DATABASE_URL: applicationUrl.toString(), UPLOAD_DIR: restoredUploads,
      SESSION_SECRET: randomUUID() + randomUUID(), NEXT_TELEMETRY_DISABLED: "1",
      APP_ORIGIN: "http://127.0.0.1:" + appPort },
  });
  const base = "http://127.0.0.1:" + appPort;
  let ready = false;
  for (let attempt = 0; attempt < 60; attempt++) {
    try { ready = (await fetch(base)).status === 200; } catch { /* Wait for the test server. */ }
    if (ready) break;
    if (app.exitCode !== null) throw new Error("Standalone DR test server exited");
    await delay(250);
  }
  assert.ok(ready, "Standalone application did not start");
  const login = await fetch(base + "/api/auth/login", {
    method: "POST", headers: { "Content-Type": "application/json", Origin: base },
    body: JSON.stringify({ username: "restore_admin", password }),
  });
  assert.equal(login.status, 200);
  const cookie = login.headers.getSetCookie()[0].split(";")[0];
  const response = await fetch(base + "/docs/restore-check.pdf", { headers: { Cookie: cookie } });
  assert.equal(response.status, 200);
  assert.equal(Number(response.headers.get("content-length")), pdf.length);
  const received = createHash("sha256").update(Buffer.from(await response.arrayBuffer())).digest("hex");
  assert.equal(received, createHash("sha256").update(pdf).digest("hex"));
  console.log("[PASS] pg_dump, checksum, snapshot lama, restore baris, login, dan unduhan lampiran nyata");
} finally {
  if (app && app.exitCode === null) {
    app.kill();
    await once(app, "exit");
  }
  await source?.end();
  await restored?.end();
  if (adminConnected) {
    for (const name of [sourceName, restoredName, legacyName]) {
      assert.match(name, /^dpupkp_dr_[a-f0-9]{32}(_r|_l)?$/);
      await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    }
    assert.match(applicationRole, /^dpupkp_dr_[a-f0-9]{32}_app$/);
    await admin.query(`DROP ROLE IF EXISTS "${applicationRole}"`);
  }
  await admin.end();
  const tempRoot = await realpath(tmpdir());
  const target = await realpath(directory);
  const rest = relative(tempRoot, target);
  assert.ok(rest && rest !== ".." && !isAbsolute(rest) && !rest.includes(sep) &&
    basename(target).startsWith("dpupkp-dr-test-"));
  await rm(target, { recursive: true });
}
