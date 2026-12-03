import { createHmac, timingSafeEqual } from "node:crypto";
import { requireSessionSecret } from "./sessionSecret.cjs";
import { canArchive, isArchiveAdministrator, type ArchiveActor } from "./archive-authorization";

const TTL_MS = 24 * 60 * 60 * 1000;
interface UploadReceipt { filename: string; uploaderId: number; divisionId: number | null; expiresAt: number; tracked?: true }
const signature = (payload: string) => createHmac("sha256", requireSessionSecret()).update("archive-upload-v1:" + payload).digest();

export function issueUploadReceipt(actor: NonNullable<ArchiveActor>, filename: string, trackedExpiry?: number): string {
  if (!canArchive(actor, "upload")) throw new Error("Unauthorized upload receipt");
  const receipt: UploadReceipt = {
    filename, uploaderId: actor.id, divisionId: actor.division_id,
    expiresAt: trackedExpiry ?? Date.now() + TTL_MS,
    ...(trackedExpiry !== undefined ? { tracked: true } : {}),
  };
  const payload = Buffer.from(JSON.stringify(receipt)).toString("base64url");
  return payload + "." + signature(payload).toString("hex");
}

/** Receipt proves ownership of an upload before a project row exists. It never overrides an existing project's permissions. */
export function readUploadReceipt(token: unknown, actor: ArchiveActor, filename: string): UploadReceipt | null {
  if (!actor || !canArchive(actor, "upload") || typeof token !== "string" || token.length > 1024) return null;
  const match = token.match(/^([A-Za-z0-9_-]+)\.([a-f0-9]{64})$/);
  if (!match || !timingSafeEqual(signature(match[1]), Buffer.from(match[2], "hex"))) return null;
  try {
    const receipt: UploadReceipt = JSON.parse(Buffer.from(match[1], "base64url").toString("utf8"));
    if (typeof receipt.filename !== "string" || receipt.filename.toLowerCase() !== filename.toLowerCase()
      || !Number.isSafeInteger(receipt.uploaderId) || receipt.uploaderId !== actor.id
      || !Number.isSafeInteger(receipt.expiresAt) || receipt.expiresAt <= Date.now()
      || (!isArchiveAdministrator(actor) && receipt.divisionId !== actor.division_id)) return null;
    return receipt;
  } catch { return null; }
}
