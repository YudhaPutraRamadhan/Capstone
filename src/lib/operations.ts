import { statfs } from "node:fs/promises";
import { freemem, totalmem } from "node:os";
import { getUploadDirectory } from "@/lib/upload-storage";
import { logState } from "@/lib/structured-log.cjs";

export async function resourceSnapshot() {
  const memoryPercent = Math.round((1 - freemem() / totalmem()) * 1000) / 10;
  const disks = await Promise.all([
    ["uploads", getUploadDirectory()], ["logs", process.env.LOG_DIR], ["database", process.env.DATABASE_VOLUME_PATH],
  ].map(async ([label, directory]) => {
    if (!directory) return { label, status: "unconfigured" as const, freeBytes: null, usedPercent: null };
    try {
      const stats = await statfs(directory);
      const freeBytes = stats.bavail * stats.bsize;
      const usedPercent = Math.round((1 - stats.bavail / Math.max(1, stats.blocks)) * 1000) / 10;
      const status = usedPercent >= 90 || freeBytes < 5 * 1024 ** 3 ? "critical" : usedPercent >= 80 ? "warning" : "ok";
      return { label, freeBytes, usedPercent, status };
    } catch { return { label, freeBytes: null, usedPercent: null, status: "unavailable" }; }
  }));
  const logging = logState();
  return { memory: { usedPercent: memoryPercent, status: memoryPercent >= 95 ? "critical" : memoryPercent >= 85 ? "warning" : "ok" },
    process: { rssBytes: process.memoryUsage().rss, uptimeSeconds: Math.floor(process.uptime()) }, disks, logging };
}
