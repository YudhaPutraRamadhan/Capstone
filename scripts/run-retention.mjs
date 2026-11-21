import { readFile } from "node:fs/promises";
import { isAbsolute } from "node:path";
import { runRetention } from "./lib/operational-retention.mjs";
import { createStructuredLogger } from "../src/lib/structured-log.cjs";

let logger;
try {
  const path = process.argv[2];
  if (!path || !isAbsolute(path)) throw new Error("Gunakan path absolut konfigurasi retensi.");
  const config = JSON.parse((await readFile(path, "utf8")).replace(/^\uFEFF/, ""));
  logger = createStructuredLogger({ directory: config.LOG_DIR });
  const maxBatches = config.MAX_BATCHES ?? 20;
  if (!Number.isInteger(maxBatches) || maxBatches < 1 || maxBatches > 100) throw new Error("MAX_BATCHES harus 1-100.");
  const report = { archived: 0, anonymized: 0, redacted: 0, purged: 0, batches: 0, batchLimitReached: false };
  for (let batch = 0; batch < maxBatches; batch++) {
    const result = await runRetention(config);
    report.mode = result.mode; report.paused = result.paused ?? false;
    if (batch === 0) { report.auditEligible = result.auditEligible; report.guestEligible = result.guestEligible; }
    for (const key of ["archived", "anonymized", "redacted", "purged"]) report[key] += result[key];
    report.batches++;
    const changed = result.archived + result.anonymized + result.redacted + result.purged;
    if (result.mode !== "apply" || result.paused || changed === 0) break;
    if (batch === maxBatches - 1) report.batchLimitReached = true;
  }
  logger.record(report.batchLimitReached ? "warn" : "info", "retention_completed", { count: report.archived + report.anonymized + report.redacted + report.purged, stage: report.mode });
  process.stdout.write(JSON.stringify(report) + "\n");
} catch (error) {
  logger?.record("error", "retention_failed", { errorCode: error.code || "UNKNOWN" });
  process.stderr.write("Retensi gagal; periksa konfigurasi, izin, dan log terstruktur.\n"); process.exitCode = 1;
}
