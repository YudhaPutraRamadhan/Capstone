import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { requireSessionSecret } from "./sessionSecret.cjs";

export const GUEST_COOKIE = "dpupkp_guest_session";

export function guestToken(): string {
  const payload = `${Math.floor(Date.now() / 1000) + 86400}.${randomBytes(24).toString("hex")}`;
  return payload + "." + createHmac("sha256", requireSessionSecret()).update("guest-v1:" + payload).digest("hex");
}

export function validGuestToken(value?: string): boolean {
  if (!value || !/^\d{10}\.[a-f0-9]{48}\.[a-f0-9]{64}$/.test(value)) return false;
  const [expires, nonce, signature] = value.split(".");
  const expected = createHmac("sha256", requireSessionSecret()).update(`guest-v1:${expires}.${nonce}`).digest();
  return Number(expires) > Date.now() / 1000 && timingSafeEqual(Buffer.from(signature, "hex"), expected);
}

export const guestCookieOptions = () => ({ path: "/", maxAge: 86400, httpOnly: true,
  secure: process.env.NODE_ENV === "production", sameSite: "lax" as const });
