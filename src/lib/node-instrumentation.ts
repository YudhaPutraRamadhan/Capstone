import { PHASE_PRODUCTION_BUILD } from "next/constants";
import { processPendingUploadCleanup } from "./archive-cleanup.mjs";
import { getPgPool } from "./db";
import { pruneExpiredGuestVisitWindows } from "./guest-visits";
import { installConsoleLogger, logEvent } from "./structured-log.cjs";
import { getUploadDirectory } from "./upload-storage";

const state = globalThis as typeof globalThis & { dpupkpCleanupTimer?: NodeJS.Timeout };

export function registerNode() {
  installConsoleLogger();
  if (process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD || state.dpupkpCleanupTimer) return;

  async function cleanExpiredRecords() {
    const jobs = [
      { event: "pending_upload_cleanup_failed", run: () => processPendingUploadCleanup(getPgPool(), getUploadDirectory()) },
      { event: "guest_visit_cleanup_failed", run: pruneExpiredGuestVisitWindows },
    ];
    for (const { event, run } of jobs) {
      try {
        await run();
      } catch (error) {
        logEvent("error", event, { errorCode: (error as { code?: string }).code ?? "UNKNOWN" });
      }
    }
    state.dpupkpCleanupTimer = setTimeout(cleanExpiredRecords, 5 * 60 * 1000).unref();
  }
  state.dpupkpCleanupTimer = setTimeout(cleanExpiredRecords, 30000).unref();
}
