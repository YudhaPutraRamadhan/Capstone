import { readFile, mkdir, writeFile, rename } from "node:fs/promises";
import { statfs } from "node:fs/promises";
import { freemem, totalmem } from "node:os";
import { isAbsolute, join } from "node:path";
import { randomUUID } from "node:crypto";
import { createStructuredLogger } from "../src/lib/structured-log.cjs";

const path = process.argv[2];
try {
  if (!path || !isAbsolute(path)) throw new Error("Gunakan konfigurasi absolut.");
  const config = JSON.parse((await readFile(path, "utf8")).replace(/^\uFEFF/, ""));
  if (!isAbsolute(config.LOG_DIR || "") || !Array.isArray(config.DISKS) || !config.DISKS.length) throw new Error("LOG_DIR/DISKS belum diisi.");
  const url = new URL(config.HEALTH_URL);
  if (url.username || url.password || url.search || url.hash || (url.protocol !== "https:" && !(url.protocol === "http:" && ["127.0.0.1", "localhost"].includes(url.hostname)))) throw new Error("Gunakan HTTPS atau loopback HTTP untuk health.");
  let health = false;
  try { const response = await fetch(url, { signal: AbortSignal.timeout(5000), redirect: "error" }); health = response.status === 200 && (await response.json()).status === "ok"; } catch {}
  const memory = Math.round((1 - freemem() / totalmem()) * 1000) / 10;
  const disks = await Promise.all(config.DISKS.map(async ({ label, path }) => {
    if (!/^[a-z_]{1,30}$/.test(label) || !isAbsolute(path || "")) throw new Error("Disk tidak valid.");
    try { const fs = await statfs(path); const used = (1 - fs.bavail / Math.max(1, fs.blocks)) * 100;
      return { label, usedPercent: Math.round(used * 10) / 10, critical: used >= 90 || fs.bavail * fs.bsize < 5 * 1024 ** 3, warning: used >= 80 }; }
    catch { return { label, usedPercent: null, critical: true, warning: true }; }
  }));
  const severity = !health || memory >= 95 || disks.some((disk) => disk.critical) ? "critical"
    : memory >= 85 || disks.some((disk) => disk.warning) ? "warning" : "ok";
  await mkdir(config.LOG_DIR, { recursive: true, mode: 0o700 });
  const statusPath = join(config.LOG_DIR, "status.json");
  const previous = await readFile(statusPath, "utf8").then(JSON.parse).catch(() => ({}));
  const consecutive = severity === "ok" ? 0 : previous.severity && previous.severity !== "ok" ? (previous.consecutive || 0) + 1 : 1;
  const status = { at: new Date().toISOString(), health, memoryPercent: memory, disks, severity, consecutive,
    alert: severity !== "ok" && consecutive >= 3 };
  const temporary = join(config.LOG_DIR, `.status-${randomUUID()}.tmp`);
  await writeFile(temporary, JSON.stringify(status) + "\n", { mode: 0o600 }); await rename(temporary, statusPath);
  const logger = createStructuredLogger({ directory: config.LOG_DIR });
  if (severity !== previous.severity || status.alert) logger.record(status.alert ? "error" : severity === "ok" ? "info" : "warn",
    severity === "ok" ? "monitor_recovered" : "monitor_problem", { count: consecutive, reason: severity });
  process.stdout.write(JSON.stringify(status) + "\n");
  if (status.alert) process.exitCode = 2;
} catch {
  process.stderr.write('{"level":"error","event":"monitor_probe_failed"}\n'); process.exitCode = 1;
}
