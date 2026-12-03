import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { createHmac } from "node:crypto";
import { clearSessionCookie, createSessionCookie } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { signSession, verifySessionToken, type SessionState } from "@/lib/session";
import { requireSessionSecret } from "@/lib/sessionSecret.cjs";
import { getSessionUser } from "@/lib/sessionUser";
import type { SessionUser } from "@/types";

const now = Date.parse("2026-01-15T09:15:00Z");
const session: SessionState = { id: 7, password_version: 2, must_change_password: false };
const onboarding = { ...session, must_change_password: true };

beforeEach(() => {
  jest.replaceProperty(process, "env", { ...process.env, SESSION_SECRET: "jest-session-fixture-only-not-for-deployment" });
  jest.spyOn(Date, "now").mockReturnValue(now);
});

describe("token sesi", () => {
  test("UT-08 menghasilkan token dengan payload dan tanda tangan base64url", () => {
    expect(signSession(session)).toMatch(/^[\w-]+\.[\w-]{43}$/);
  });

  test("UT-09 memulihkan status sesi, termasuk kewajiban mengganti kata sandi", () => {
    expect(verifySessionToken(signSession(onboarding))).toMatchObject({ ...onboarding, expiresAt: now + 600_000 });
  });

  test("penerbitan sesi untuk akun yang sama menghasilkan identitas berbeda", () => {
    const first = verifySessionToken(signSession(session));
    const second = verifySessionToken(signSession(session));
    expect(first?.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(second?.tokenHash).not.toBe(first?.tokenHash);
  });

  test("sesi lama tetap bisa diverifikasi dan memiliki identitas pencabutan", () => {
    const payload = Buffer.from(JSON.stringify({ ...session, exp: now + 10_000 })).toString("base64url");
    const signature = createHmac("sha256", requireSessionSecret()).update(payload).digest("base64url");
    expect(verifySessionToken(`${payload}.${signature}`)).toMatchObject({
      ...session, expiresAt: now + 10_000, tokenHash: expect.stringMatching(/^[a-f0-9]{64}$/),
    });
  });

  test("UT-10 menolak tanda tangan yang telah diubah", () => {
    const [payload, signature] = signSession(session).split(".");
    const replacement = signature[0] === "A" ? "B" : "A";
    expect(verifySessionToken(`${payload}.${replacement}${signature.slice(1)}`)).toBeNull();
  });

  test("UT-11 menerima token sebelum kedaluwarsa dan menolaknya tepat pada batas", () => {
    const token = signSession(session);
    jest.mocked(Date.now).mockReturnValue(now + 28_800_000 - 1);
    expect(verifySessionToken(token)).toMatchObject(session);
    jest.mocked(Date.now).mockReturnValue(now + 28_800_000);
    expect(verifySessionToken(token)).toBeNull();
  });

  test("UT-12 menolak token dengan jumlah segmen yang salah", () => {
    expect(verifySessionToken("invalidtokenstring")).toBeNull();
    expect(verifySessionToken(`${signSession(session)}.extra`)).toBeNull();
  });

  test.each([undefined, ""])("UT-13 menolak token kosong (%s)", (token) => {
    expect(verifySessionToken(token)).toBeNull();
  });

  test.each([{ id: 0 }, { password_version: -1 }, { must_change_password: undefined }])(
    "UT-14 menolak payload dengan nilai sesi tidak valid (%j)", (invalidFields) => {
      const invalidSession = { ...session, ...invalidFields } as SessionState;
      expect(verifySessionToken(signSession(invalidSession))).toBeNull();
    },
  );

  test.each([
    { state: session, ttlMs: 28_800_000 },
    { state: onboarding, ttlMs: 600_000 },
  ])("UT-15 menetapkan kedaluwarsa $ttlMs ms dari waktu penerbitan", ({ state, ttlMs }) => {
    const [payload] = signSession(state).split(".");
    expect(JSON.parse(Buffer.from(payload, "base64url").toString("utf8"))).toMatchObject({ ...state, exp: now + ttlMs });
  });

  test.each([undefined, "", "terlalu-pendek"])("mewajibkan secret sesi minimal 32 karakter", (secret) => {
    jest.replaceProperty(process, "env", { ...process.env, SESSION_SECRET: secret });
    expect(requireSessionSecret).toThrow(/SESSION_SECRET/);
  });
});

describe("pemetaan sesi ke pengguna", () => {
  const lookup = jest.mocked(queryOne);

  test.each([null, onboarding])("melewati pencarian akun untuk sesi yang belum boleh masuk (%j)", async (state) => {
    await expect(getSessionUser(state && verifySessionToken(signSession(state)))).resolves.toBeNull();
    expect(lookup).not.toHaveBeenCalled();
  });

  test("mengambil role dan bidang terkini memakai ID dan versi kata sandi", async () => {
    const user: SessionUser = {
      id: session.id, name: "Staf Uji", username: "staf_uji", role_id: 2, role_name: "Staf",
      division_id: 4, division_name: "Bina Marga", division_code: "BM",
    };
    lookup.mockResolvedValueOnce(user);

    const verified = verifySessionToken(signSession(session))!;
    await expect(getSessionUser(verified)).resolves.toEqual(user);
    expect(lookup).toHaveBeenCalledWith(expect.stringContaining("u.password_version = $2"), [7, 2, verified.tokenHash]);
    expect(lookup).toHaveBeenCalledWith(expect.stringContaining("auth_session_revocations"), [7, 2, verified.tokenHash]);
  });

  test("mengembalikan null saat tidak ada lagi akun yang cocok dengan sesi", async () => {
    lookup.mockResolvedValueOnce(null);
    await expect(getSessionUser(verifySessionToken(signSession(session)))).resolves.toBeNull();
  });
});

describe("cookie sesi", () => {
  test("UT-31 mengatur atribut cookie dan masa berlaku delapan jam", () => {
    const [cookie, ...options] = createSessionCookie(session).split("; ");
    expect(cookie).toMatch(/^dpupkp_session=/);
    expect(verifySessionToken(cookie.slice("dpupkp_session=".length))).toMatchObject(session);
    expect(options).toEqual(expect.arrayContaining(["HttpOnly", "SameSite=Lax", "Path=/", "Max-Age=28800"]));
  });

  test("UT-32 menghapus cookie dengan nilai kosong dan Max-Age=0", () => {
    const [cookie, ...options] = clearSessionCookie().split("; ");
    expect(cookie).toBe("dpupkp_session=");
    expect(options).toEqual(expect.arrayContaining(["Path=/", "Max-Age=0"]));
  });

  test("UT-33 mewajibkan Secure saat membuat dan menghapus cookie produksi", () => {
    jest.replaceProperty(process, "env", { ...process.env, NODE_ENV: "production" });
    expect(createSessionCookie(onboarding).split("; ")).toEqual(expect.arrayContaining(["Secure", "Max-Age=600"]));
    expect(clearSessionCookie().split("; ")).toContain("Secure");
  });
});
