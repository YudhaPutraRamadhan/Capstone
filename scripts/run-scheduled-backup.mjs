import { randomUUID } from "node:crypto";
import { appendFile, lstat, readFile, realpath, stat, writeFile } from "node:fs/promises";
import { isAbsolute, join, relative, sep } from "node:path";
import { backup } from "./archive-backup.mjs";

const cliArgs = process.argv.slice(2);
const receiptIndex = cliArgs.indexOf("--receipt");
const receiptPath = receiptIndex >= 0 ? cliArgs.splice(receiptIndex, 2)[1] : undefined;
const [commandOrPath, optionalPath] = cliArgs;
const command = optionalPath ? commandOrPath : "run";
const configPath = optionalPath || commandOrPath;
const markerName = ".dpupkp-backup-target.json";
let logPath;

function outside(parent, child) {
  const rest = relative(parent, child);
  return rest !== "" && (rest === ".." || rest.startsWith(`..${sep}`) || isAbsolute(rest));
}

try {
  if (!configPath || !isAbsolute(configPath)) throw new Error("Gunakan path absolut konfigurasi backup.");
  const config = JSON.parse((await readFile(configPath, "utf8")).replace(/^\uFEFF/, ""));
  if (command === "run" && config.LOG_DIR && isAbsolute(config.LOG_DIR)) {
    logPath = join(config.LOG_DIR, "backup-" + new Date().toISOString().slice(0, 10) + ".jsonl");
    await appendFile(logPath, JSON.stringify({ event: "started", at: new Date().toISOString() }) + "\n", { mode: 0o600 });
  }
  const keys = ["PROJECT_ROOT", "NODE_PATH", "UPLOAD_DIR", "BACKUP_DIR", "DATABASE_VOLUME_PATH",
    "PG_BIN", "PGSERVICEFILE", "PGPASSFILE", "LOG_DIR"];
  for (const key of keys) {
    if (!config[key] || !isAbsolute(config[key])) throw new Error(`${key} harus diisi dengan path absolut.`);
  }
  if (!/^[a-zA-Z0-9_.-]+$/.test(config.PGSERVICE ?? "")) throw new Error("PGSERVICE tidak valid.");
  const paths = {};
  for (const key of keys) paths[key] = await realpath(config[key]);
  if (config.AUDIT_ARCHIVE_DIR) {
    if (!isAbsolute(config.AUDIT_ARCHIVE_DIR)) throw new Error("AUDIT_ARCHIVE_DIR harus absolut.");
    paths.AUDIT_ARCHIVE_DIR = await realpath(config.AUDIT_ARCHIVE_DIR);
  }
  if (!outside(paths.PROJECT_ROOT, paths.BACKUP_DIR) ||
      !outside(paths.UPLOAD_DIR, paths.BACKUP_DIR) ||
      !outside(paths.BACKUP_DIR, paths.UPLOAD_DIR)) {
    throw new Error("Tujuan backup harus terpisah dari repo dan UPLOAD_DIR.");
  }
  new Intl.DateTimeFormat("en", { timeZone: config.BACKUP_TIME_ZONE || "Asia/Jakarta" });
  const markerPath = join(paths.BACKUP_DIR, markerName);

  if (command === "--describe") {
    console.log(JSON.stringify(paths));
  } else if (command === "--initialize") {
    const existing = await lstat(markerPath).catch((error) => {
      if (error.code === "ENOENT") return null;
      throw error;
    });
    if (existing && !existing.isFile()) throw new Error("Penanda tujuan backup tidak valid.");
    const marker = existing ? JSON.parse(await readFile(markerPath, "utf8")) : {
      application: "dpupkp-archive", id: randomUUID(),
    };
    if (marker.application !== "dpupkp-archive" || !/^[\da-f-]{36}$/.test(marker.id)) {
      throw new Error("Folder tujuan memiliki penanda aplikasi lain.");
    }
    if (config.DESTINATION_ID && config.DESTINATION_ID !== marker.id) {
      throw new Error("Identitas disk/NAS berbeda dari konfigurasi.");
    }
    if (!existing) await writeFile(markerPath, JSON.stringify(marker) + "\n", { flag: "wx", mode: 0o600 });
    await writeFile(configPath, JSON.stringify({ ...config, DESTINATION_ID: marker.id }, null, 2) + "\n", { mode: 0o600 });
    console.log("Identitas tujuan backup disiapkan.");
  } else if (command === "run") {
    const markerInfo = await lstat(markerPath);
    if (!markerInfo.isFile()) throw new Error("Penanda disk/NAS tidak valid.");
    const marker = JSON.parse(await readFile(markerPath, "utf8"));
    if (!config.DESTINATION_ID || marker.application !== "dpupkp-archive" || marker.id !== config.DESTINATION_ID) {
      throw new Error("Disk/NAS tujuan tidak cocok. Jalankan pemasangan konfigurasi yang benar.");
    }
    const destinationDevice = (await stat(paths.BACKUP_DIR)).dev;
    for (const key of ["PROJECT_ROOT", "UPLOAD_DIR", "DATABASE_VOLUME_PATH", ...(paths.AUDIT_ARCHIVE_DIR ? ["AUDIT_ARCHIVE_DIR"] : [])]) {
      if ((await stat(paths[key])).dev === destinationDevice) {
        throw new Error("Tujuan backup berada pada volume data sumber.");
      }
    }
    for (const key of ["UPLOAD_DIR", "BACKUP_DIR", "PG_BIN", "PGSERVICEFILE", "PGPASSFILE", "PGSERVICE", "BACKUP_TIME_ZONE", "AUDIT_ARCHIVE_DIR"]) {
      if (config[key]) process.env[key] = config[key];
      else if (key === "AUDIT_ARCHIVE_DIR") delete process.env[key];
    }
    process.env.PGCONNECT_TIMEOUT = "30";
    const snapshot = await backup({ retention: true });
    if (receiptPath) {
      if (!isAbsolute(receiptPath)) throw new Error("Receipt harus path absolut baru.");
      await writeFile(receiptPath, JSON.stringify({ at: new Date().toISOString(), snapshot }) + "\n", { flag: "wx", mode: 0o600 });
    }
    await appendFile(logPath, JSON.stringify({ event: "succeeded", at: new Date().toISOString(), snapshot }) + "\n");
  } else {
    throw new Error("Gunakan <config>, --describe <config>, atau --initialize <config>.");
  }
} catch (error) {
  if (logPath) {
    await appendFile(logPath, JSON.stringify({ event: "failed", at: new Date().toISOString(), error: error.message }) + "\n")
      .catch((logError) => console.error("Log backup gagal ditulis:", logError.message));
  }
  console.error("Backup terjadwal gagal:", error.message);
  process.exitCode = 1;
}
