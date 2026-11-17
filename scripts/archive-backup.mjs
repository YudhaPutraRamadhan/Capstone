import { spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import {
  copyFile, lstat, mkdir, mkdtemp, readdir, readFile, realpath, rename, rmdir, unlink, writeFile,
} from "node:fs/promises";
import { isAbsolute, dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const tables = [
  "roles", "divisions", "users", "project_data", "feedbacks",
  "site_access_logs", "guest_books", "activity_logs",
];
const dumpName = "database.dump";
const uploadsName = "uploads";
const safeFilename = /^[a-zA-Z0-9._-]+$/;

function getPath(name, value = process.env[name]) {
  if (!value || !isAbsolute(value)) throw new Error(`${name} harus berupa path absolut.`);
  return value;
}

function pg(tool, args) {
  const bin = process.env.PG_BIN;
  const executable = bin ? join(getPath("PG_BIN"), tool + (process.platform === "win32" ? ".exe" : "")) : tool;
  const { status, stdout, error } = spawnSync(executable, ["--no-password", ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
    windowsHide: true,
  });
  if (error) throw error;
  if (status !== 0) throw new Error(`${tool} gagal (exit ${status}).`);
  return stdout.trim();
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

async function backup() {
  const backupPath = getPath("BACKUP_DIR");
  const uploads = await realpath(getPath("UPLOAD_DIR"));
  await mkdir(backupPath, { recursive: true, mode: 0o700 });
  const destination = await realpath(backupPath);
  const repo = await realpath(fileURLToPath(new URL("../", import.meta.url)));
  if (isWithin(repo, destination) || isWithin(uploads, destination) || isWithin(destination, uploads)) {
    throw new Error("BACKUP_DIR harus berada di luar repo dan terpisah dari UPLOAD_DIR.");
  }
  const files = await listUploads(uploads, true);
  const staging = await mkdtemp(join(destination, ".partial-"));
  const dump = join(staging, dumpName);
  const managed = pg("psql", ["--no-psqlrc", "--tuples-only", "--no-align", "--set=ON_ERROR_STOP=1",
    "--command", "SELECT to_regclass('public.schema_migrations') IS NOT NULL;"]) === "t";
  const selection = managed
    ? ["--schema=public"]
    : tables.flatMap((table) => ["--table", `public.${table}`]);
  pg("pg_dump", [
    "--format=custom", "--strict-names", "--file", dump,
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
  const manifest = { version: 1, dumpSha256: await sha256(dump), attachments };
  await writeFile(join(staging, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n", { mode: 0o600 });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const complete = join(destination, `dpupkp-${stamp}-${randomUUID()}`);
  await rename(staging, complete);
  console.log(`Backup siap (${files.length} lampiran): ${complete}`);
}

async function verify(snapshot) {
  const manifest = JSON.parse(await readFile(join(snapshot, "manifest.json"), "utf8"));
  const dump = join(snapshot, dumpName);
  if (manifest.version !== 1 || !Array.isArray(manifest.attachments) ||
      !(await lstat(dump)).isFile() || (await sha256(dump)) !== manifest.dumpSha256) {
    throw new Error("Manifest atau checksum database tidak cocok.");
  }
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
  return { dump, source, names, toc };
}

async function restore(snapshot) {
  const { dump, source, names, toc } = await verify(snapshot);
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

try {
  const [command, path] = process.argv.slice(2);
  if (command === "restore" || command === "backup") {
    if (!/^[a-zA-Z0-9_.-]+$/.test(process.env.PGSERVICE ?? "")) {
      throw new Error("Tetapkan nama PGSERVICE untuk database yang dipilih.");
    }
  }
  if (command === "backup") await backup();
  else if (command === "restore") await restore(getPath("folder backup", path));
  else if (command === "verify") {
    const { names } = await verify(getPath("folder backup", path));
    console.log(`Checksum database dan ${names.length} lampiran cocok.`);
  } else throw new Error("Gunakan backup, verify <folder backup>, atau restore <folder backup>.");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
