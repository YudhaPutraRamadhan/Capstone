import { createHash, randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import {
  copyFile, lstat, mkdir, mkdtemp, readdir, readFile, realpath, rename, rmdir, unlink, writeFile,
} from "node:fs/promises";
import { isAbsolute, basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { openBackupSession, runPg as pg } from "./lib/backup-postgres.mjs";
import { pruneSnapshots } from "./lib/backup-retention.mjs";

const tables = [
  "roles", "divisions", "users", "project_data", "feedbacks",
  "site_access_logs", "guest_books", "activity_logs",
];
const dumpName = "database.dump";
const uploadsName = "uploads";
const safeFilename = /^[a-zA-Z0-9._-]+$/;

function requireService() {
  if (!/^[a-zA-Z0-9_.-]+$/.test(process.env.PGSERVICE ?? "")) {
    throw new Error("Tetapkan nama PGSERVICE untuk database yang dipilih.");
  }
}

function getPath(name, value = process.env[name]) {
  if (!value || !isAbsolute(value)) throw new Error(`${name} harus berupa path absolut.`);
  return value;
}

function countsSql(names) {
  return "SELECT json_build_object(" + names.map((name) =>
    `'${name}', (SELECT count(*)::text FROM public."${name}")`).join(", ") + ")";
}

function isWithin(parent, child) {
  const rest = relative(parent, child);
  return rest === "" || (rest !== ".." && !rest.startsWith(`..${sep}`) && !isAbsolute(rest));
}

async function sha256(path) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest("hex");
}

async function listUploads(path, skipPartial = false) {
  const entries = await readdir(path, { withFileTypes: true });
  return entries.flatMap((entry) => {
    if (skipPartial && entry.isFile() && /^\.upload-[\da-f-]+\.part$/i.test(entry.name)) return [];
    if (!entry.isFile() || !safeFilename.test(entry.name) || entry.name.startsWith(".upload-")) {
      throw new Error(`Entri penyimpanan tidak didukung: ${entry.name}`);
    }
    return [entry.name];
  }).sort();
}

export async function backup({ retention = false } = {}) {
  requireService();
  const backupPath = getPath("BACKUP_DIR");
  const uploads = await realpath(getPath("UPLOAD_DIR"));
  await mkdir(backupPath, { recursive: true, mode: 0o700 });
  const destination = await realpath(backupPath);
  const repo = await realpath(fileURLToPath(new URL("../", import.meta.url)));
  if (isWithin(repo, destination) || isWithin(uploads, destination) || isWithin(destination, uploads)) {
    throw new Error("BACKUP_DIR harus berada di luar repo dan terpisah dari UPLOAD_DIR.");
  }
  const session = openBackupSession();
  try {
    const acquired = await session.query("SELECT pg_try_advisory_lock(478240, 3)");
    if (acquired !== "t") throw new Error("Job backup lain sedang berjalan untuk database ini.");
    await session.query("SET lock_timeout = '5min'");
    await session.query("SELECT pg_advisory_lock(478240, 2)");
    await session.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const managed = await session.query("SELECT to_regclass('public.schema_migrations') IS NOT NULL") === "t";
    const snapshot = await session.query("SELECT pg_export_snapshot()");
    const createdAt = new Date().toISOString();
    const countTables = managed ? [...tables, "schema_migrations", "archive_file_cleanup"] : tables;
    const rowCounts = JSON.parse(await session.query(countsSql(countTables)));
    const retired = managed
      ? new Set(JSON.parse(await session.query("SELECT coalesce(json_agg(lower(filename)), '[]'::json) FROM public.archive_file_cleanup WHERE retired_at IS NOT NULL")))
      : new Set();
    // Cleanup may finish unlinking previously retired files after its transaction.
    const files = (await listUploads(uploads, true)).filter((name) => !retired.has(name.toLowerCase()));
    const staging = await mkdtemp(join(destination, ".partial-"));
    const dump = join(staging, dumpName);
    const selection = managed
      ? ["--schema=public"]
      : tables.flatMap((table) => ["--table", `public.${table}`]);
    pg("pg_dump", [
      "--format=custom", "--strict-names", "--lock-wait-timeout=5min", "--snapshot", snapshot, "--file", dump,
      ...selection,
    ]);
    pg("pg_restore", ["--list", dump]);

    const archiveUploads = join(staging, uploadsName);
    await mkdir(archiveUploads, { mode: 0o700 });
    const attachments = [];
    for (const name of files) {
      const target = join(archiveUploads, name);
      await copyFile(join(uploads, name), target);
      attachments.push({ name, sha256: await sha256(target) });
    }
    const manifest = { version: 2, createdAt, rowCounts, dumpSha256: await sha256(dump), attachments };
    await writeFile(join(staging, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n", { mode: 0o600 });
    await verify(staging);
    await session.query("ROLLBACK");
    await session.query("SELECT pg_advisory_unlock(478240, 2)");
    session.assertActive();
    const stamp = createdAt.replace(/[:.]/g, "-");
    const complete = join(destination, `dpupkp-${stamp}-${randomUUID()}`);
    await rename(staging, complete);
    if (retention) {
      const result = await pruneSnapshots(destination, basename(complete), process.env.BACKUP_TIME_ZONE || "Asia/Jakarta");
      console.log(`Retensi 7 harian / 4 mingguan / 12 bulanan: ${result.kept} snapshot disimpan, ${result.removed} dibersihkan.`);
    }
    console.log(`Backup siap (${files.length} lampiran): ${complete}`);
    return complete;
  } finally {
    await session.close();
  }
}

export async function verify(snapshot) {
  const manifest = JSON.parse(await readFile(join(snapshot, "manifest.json"), "utf8"));
  const dump = join(snapshot, dumpName);
  if (![1, 2].includes(manifest.version) || !Array.isArray(manifest.attachments) ||
      !(await lstat(dump)).isFile() || (await sha256(dump)) !== manifest.dumpSha256) {
    throw new Error("Manifest atau checksum database tidak cocok.");
  }
  if (manifest.version === 2 && (
    !Number.isFinite(Date.parse(manifest.createdAt)) ||
    !manifest.rowCounts || typeof manifest.rowCounts !== "object" || Array.isArray(manifest.rowCounts) ||
    tables.some((name) => !/^\d+$/.test(manifest.rowCounts[name])) ||
    Object.keys(manifest.rowCounts).some((name) =>
      ![...tables, "schema_migrations", "archive_file_cleanup"].includes(name) ||
      !/^\d+$/.test(manifest.rowCounts[name]))
  )) throw new Error("Metadata jumlah baris backup tidak valid.");
  const source = join(snapshot, uploadsName);
  if (!(await lstat(source)).isDirectory()) throw new Error("Folder lampiran backup tidak valid.");
  const names = await listUploads(source);
  const checksums = new Map(manifest.attachments.map(({ name, sha256 }) => [name, sha256]));
  if (names.length !== manifest.attachments.length || names.length !== checksums.size) {
    throw new Error("Jumlah berkas di manifest dan folder backup berbeda.");
  }
  for (const name of names) {
    if ((await sha256(join(source, name))) !== checksums.get(name)) {
      throw new Error(`Checksum lampiran tidak cocok: ${name}`);
    }
  }
  const toc = pg("pg_restore", ["--list", dump]);
  return { dump, source, names, toc, manifest };
}

export async function restore(snapshot) {
  requireService();
  const { dump, source, names, toc, manifest } = await verify(snapshot);
  const uploads = getPath("UPLOAD_DIR");
  const parent = dirname(uploads);
  await mkdir(parent, { recursive: true, mode: 0o700 });
  const existing = await lstat(uploads).catch((error) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
  if (existing) throw new Error("Gunakan UPLOAD_DIR baru yang belum ada untuk pemulihan.");
  const databaseState = pg("psql", ["--no-psqlrc", "--tuples-only", "--no-align", "--set=ON_ERROR_STOP=1", "--command",
    "SELECT count(*) FROM pg_class WHERE relnamespace = 'public'::regnamespace;"]);
  if (databaseState !== "0") throw new Error("Database tujuan harus baru dan skema public harus kosong.");

  const staging = await mkdtemp(join(parent, ".restore-"));
  const stagingUploads = join(staging, uploadsName);
  await mkdir(stagingUploads, { mode: 0o700 });
  for (const name of names) await copyFile(join(source, name), join(stagingUploads, name));
  const list = join(staging, "restore.list");
  // Template databases already contain public. Keep its objects and omit only CREATE SCHEMA.
  const entries = toc.split(/\r?\n/).filter((line) => !/^\d+;\s+\d+\s+\d+\s+SCHEMA\s+-\s+public(?:\s|$)/.test(line));
  await writeFile(list, entries.join("\n") + "\n", { mode: 0o600 });

  await rename(stagingUploads, uploads);
  try {
    for (const { name, sha256: expected } of manifest.attachments) {
      if (await sha256(join(uploads, name)) !== expected) throw new Error(`Salinan lampiran rusak: ${name}`);
    }
    pg("pg_restore", ["--dbname", "service=" + process.env.PGSERVICE,
      "--single-transaction", "--exit-on-error", "--no-owner", "--no-privileges", "--use-list", list, dump]);
  } catch (error) {
    await rename(uploads, stagingUploads);
    throw error;
  }
  await unlink(list);
  await rmdir(staging);
  console.log(`Pemulihan selesai (${names.length} lampiran).`);
}

export async function drill(snapshot) {
  const { manifest } = await verify(snapshot);
  if (manifest.version !== 2 || !manifest.rowCounts) {
    throw new Error("Uji DR otomatis memerlukan snapshot versi 2 dengan jumlah baris sumber.");
  }
  await restore(snapshot);
  const names = Object.keys(manifest.rowCounts);
  if (names.some((name) => ![...tables, "schema_migrations", "archive_file_cleanup"].includes(name))) {
    throw new Error("Nama tabel manifest tidak valid.");
  }
  const restored = JSON.parse(pg("psql", ["--no-psqlrc", "--tuples-only", "--no-align",
    "--set=ON_ERROR_STOP=1", "--command", countsSql(names)]));
  for (const name of names) {
    if (restored[name] !== manifest.rowCounts[name]) {
      throw new Error(`Jumlah baris hasil restore berbeda: ${name}.`);
    }
  }
  const report = { snapshot: basename(snapshot), verifiedAt: new Date().toISOString(),
    tables: restored, attachments: manifest.attachments.length, status: "passed" };
  console.log("Uji DR lulus: " + JSON.stringify(report));
  return report;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    const [command, path] = process.argv.slice(2);
    if (command === "backup") await backup();
    else if (command === "scheduled") await backup({ retention: true });
    else if (command === "restore") await restore(getPath("folder backup", path));
    else if (command === "drill") await drill(getPath("folder backup", path));
    else if (command === "verify") {
      const { names } = await verify(getPath("folder backup", path));
      console.log(`Checksum database dan ${names.length} lampiran cocok.`);
    } else throw new Error("Gunakan backup, scheduled, verify <snapshot>, restore <snapshot>, atau drill <snapshot>.");
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
