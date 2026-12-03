import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { requireSessionSecret } from "@/lib/sessionSecret.cjs";

export const SESSION_COOKIE_NAME = "dpupkp_session";

export interface SessionState {
  id: number;
  password_version: number;
  must_change_password: boolean;
}

interface SessionPayload extends SessionState {
  exp: number;
  nonce: string;
}

export interface VerifiedSession extends SessionState {
  tokenHash: string;
  expiresAt: number;
}

export function sessionTtlSeconds(session: SessionState): number {
  return session.must_change_password ? 10 * 60 : 8 * 60 * 60;
}

function sign(data: string): Buffer {
  return createHmac("sha256", requireSessionSecret()).update(data).digest();
}

export function signSession(session: SessionState): string {
  const payload: SessionPayload = {
    id: session.id,
    password_version: session.password_version,
    must_change_password: session.must_change_password,
    exp: Date.now() + sessionTtlSeconds(session) * 1000,
    nonce: randomUUID(),
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${encoded}.${sign(encoded).toString("base64url")}`;
}

export function verifySessionToken(token: string | undefined): VerifiedSession | null {
  if (!token) return null;

  const [encoded, signature, extra] = token.split(".");
  if (!encoded || !signature || extra !== undefined) return null;

  const expected = Buffer.from(sign(encoded).toString("base64url"));
  const provided = Buffer.from(signature);
  if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) return null;

  let payload: Partial<SessionPayload> | null;
  try {
    payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
  } catch {
    return null;
  }

  if (
    !payload ||
    typeof payload.id !== "number" || !Number.isSafeInteger(payload.id) || payload.id < 1 ||
    typeof payload.password_version !== "number" ||
    !Number.isSafeInteger(payload.password_version) || payload.password_version < 0 ||
    typeof payload.must_change_password !== "boolean" ||
    typeof payload.exp !== "number" || !Number.isFinite(payload.exp) || payload.exp <= Date.now()
  ) return null;

  return {
    id: payload.id,
    password_version: payload.password_version,
    must_change_password: payload.must_change_password,
    tokenHash: createHash("sha256").update(token).digest("hex"),
    expiresAt: payload.exp,
  };
}
