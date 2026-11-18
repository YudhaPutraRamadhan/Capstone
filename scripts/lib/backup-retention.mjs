import { lstat, readFile, readdir, realpath, rename, rm } from "node:fs/promises";
import { isAbsolute, join, relative, sep } from "node:path";

const snapshotName = /^dpupkp-(\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z)-[\da-f-]{36}$/;
export const RETENTION = { daily: 7, weekly: 4, monthly: 12 };

function periods(createdAt, timeZone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(createdAt);
  const get = (type) => parts.find((part) => part.type === type).value;
  const daily = `${get("year")}-${get("month")}-${get("day")}`;
  const monday = new Date(daily + "T00:00:00Z");
  monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
  return { daily, weekly: monday.toISOString().slice(0, 10), monthly: daily.slice(0, 7) };
}

export function selectRetainedSnapshots(snapshots, timeZone = "Asia/Jakarta") {
  const keep = new Set();
  const seen = { daily: new Set(), weekly: new Set(), monthly: new Set() };
  const ordered = [...snapshots].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt) || b.name.localeCompare(a.name));
  for (const snapshot of ordered) {
    const keys = periods(new Date(snapshot.createdAt), timeZone);
    for (const tier of Object.keys(RETENTION)) {
      if (seen[tier].size < RETENTION[tier] && !seen[tier].has(keys[tier])) {
        seen[tier].add(keys[tier]);
        keep.add(snapshot.name);
      }
    }
  }
  return keep;
}

async function removeExpired(root, name) {
  if (!name.startsWith(".expired-") || !snapshotName.test(name.slice(".expired-".length))) {
    throw new Error("Nama snapshot kedaluwarsa tidak valid.");
  }
  const target = join(root, name);
  const resolved = await realpath(target);
  const rest = relative(root, resolved);
  if (!rest || rest === ".." || rest.startsWith(`..${sep}`) || isAbsolute(rest) ||
      rest.includes(sep) || (await lstat(target)).isSymbolicLink()) {
    throw new Error("Target retensi berada di luar direktori snapshot.");
  }
  await rm(target, { recursive: true });
}

export async function pruneSnapshots(directory, newest, timeZone = "Asia/Jakarta") {
  const root = await realpath(directory);
  const snapshots = [];
  const expired = [];
  for (const entry of await readdir(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.isSymbolicLink()) continue;
    if (entry.name.startsWith(".expired-") && snapshotName.test(entry.name.slice(".expired-".length))) {
      expired.push(entry.name);
      continue;
    }
    const match = entry.name.match(snapshotName);
    if (!match) continue;
    const path = join(root, entry.name);
    try {
      const manifest = JSON.parse(await readFile(join(path, "manifest.json"), "utf8"));
      const legacyDate = match[1].replace(/T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z$/, "T$1:$2:$3.$4Z");
      const createdAt = new Date(manifest.version === 1 ? legacyDate : manifest.createdAt);
      if (![1, 2].includes(manifest.version) || !Number.isFinite(createdAt.getTime()) ||
          createdAt.toISOString().replace(/[:.]/g, "-") !== match[1] ||
          !/^[\da-f]{64}$/.test(manifest.dumpSha256) || !Array.isArray(manifest.attachments) ||
          !(await lstat(join(path, "database.dump"))).isFile() ||
          !(await lstat(join(path, "uploads"))).isDirectory()) continue;
      snapshots.push({ name: entry.name, createdAt: createdAt.toISOString() });
    } catch (error) {
      if (!["ENOENT", "ENOTDIR"].includes(error.code) && !(error instanceof SyntaxError)) throw error;
    }
  }
  if (!snapshots.some(({ name }) => name === newest)) {
    throw new Error("Backup baru yang sudah diverifikasi harus tersedia sebelum retensi.");
  }
  const keep = selectRetainedSnapshots(snapshots, timeZone);
  if (!keep.has(newest)) {
    throw new Error("Jam snapshot baru lebih lama dari riwayat retensi. Periksa waktu server sebelum pembersihan.");
  }
  let removed = 0;
  for (const name of expired) {
    await removeExpired(root, name);
    removed++;
  }
  for (const { name } of snapshots) {
    if (keep.has(name)) continue;
    const target = join(root, name);
    const resolved = await realpath(target);
    const rest = relative(root, resolved);
    if (!rest || rest === ".." || rest.startsWith(`..${sep}`) || isAbsolute(rest) ||
        rest.includes(sep) || (await lstat(target)).isSymbolicLink()) {
      throw new Error("Target retensi berada di luar direktori snapshot.");
    }
    const expiredName = ".expired-" + name;
    const expiring = join(root, expiredName);
    // Both names are direct children of the resolved backup root.
    if (relative(root, expiring).includes(sep)) throw new Error("Path kedaluwarsa tidak valid.");
    await rename(target, expiring);
    await removeExpired(root, expiredName);
    removed++;
  }
  return { kept: keep.size, removed };
}
