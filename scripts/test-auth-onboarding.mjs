import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { cookieFrom, loginFixture, postJson, apiFetch as fetch } from "./test-auth-helpers.mjs";

const base = process.env.BASE_URL || "http://localhost:3000";
const adminCookie = cookieFrom(await loginFixture(base));
const username = `onboarding_${randomBytes(5).toString("hex")}`;
const temporary = randomBytes(24).toString("base64url");
const personal = randomBytes(24).toString("base64url");
const resetPassword = randomBytes(24).toString("base64url");
const login = (password) => postJson(base, "/api/auth/login", { username, password });
const change = (currentPassword, newPassword, cookie) =>
  postJson(base, "/api/auth/change-password", { currentPassword, newPassword }, cookie);
const get = (path, Cookie) => fetch(`${base}${path}`, { headers: { Cookie }, redirect: "manual" });

const create = await postJson(base, "/api/users", {
  name: "Staf Uji",
  username,
  password: temporary,
  role_id: 2,
  division_id: 1,
}, adminCookie);
assert.equal(create.status, 201, "Cannot create account for onboarding test");
const { user } = await create.json();

try {
  assert.equal((await change(temporary, personal)).status, 401);
  const initial = await login(temporary);
  assert.equal(initial.status, 200);
  assert.equal((await initial.json()).mustChangePassword, true);
  const restrictedCookie = cookieFrom(initial);
  const setCookie = initial.headers.getSetCookie()[0];
  assert.match(setCookie, /; HttpOnly(?:;|$)/);
  assert.match(setCookie, /; SameSite=Lax(?:;|$)/);
  assert.match(setCookie, /; Max-Age=600(?:;|$)/);
  if (base.startsWith("https://")) {
    assert.match(setCookie, /; Secure(?:;|$)/);
    assert.equal(initial.headers.get("strict-transport-security"), "max-age=31536000");
  }
  const dashboard = await get("/dashboard", restrictedCookie);
  assert.equal(dashboard.status, 307);
  assert.equal(new URL(dashboard.headers.get("location"), base).pathname, "/ganti-password");
  if (base.startsWith("https://")) {
    assert.equal(new URL(dashboard.headers.get("location"), base).origin, new URL(base).origin);
  }
  assert.equal((await get("/dashboard/1.pdf", restrictedCookie)).status, 307);
  assert.equal((await get("/ganti-password", restrictedCookie)).status, 200);
  for (const path of [
    "/api/auth/me",
    "/api/projects",
    "/api/users",
    "/docs/SPK_Malioboro_2026.pdf",
    "/api/documents/SPK_Malioboro_2026.pdf",
  ]) {
    assert.equal((await get(path, restrictedCookie)).status, 401, path);
  }
  assert.equal((await change("wrong", personal, restrictedCookie)).status, 400);
  assert.equal((await change(temporary, "🔑".repeat(20), restrictedCookie)).status, 400);
  assert.equal((await change(temporary, temporary, restrictedCookie)).status, 400);

  const changed = await change(temporary, personal, restrictedCookie);
  assert.equal(changed.status, 200);
  const fullCookie = cookieFrom(changed);
  assert.equal((await get("/api/auth/me", fullCookie)).status, 200);
  assert.equal((await get("/api/auth/me", restrictedCookie)).status, 401);
  assert.equal((await change(temporary, randomBytes(24).toString("base64url"), restrictedCookie)).status, 401);
  assert.equal((await login(temporary)).status, 401);
  const personalLogin = await login(personal);
  assert.equal(personalLogin.status, 200);
  assert.equal((await personalLogin.json()).mustChangePassword, false);

  const reset = await postJson(base, `/api/users/${user.id}`, { password: resetPassword }, adminCookie, "PUT");
  assert.equal(reset.status, 200);
  assert.equal((await get("/api/auth/me", fullCookie)).status, 401);
  assert.equal((await login(personal)).status, 401);
  const resetLogin = await login(resetPassword);
  assert.equal(resetLogin.status, 200);
  assert.equal((await resetLogin.json()).mustChangePassword, true);
  assert.equal((await get("/api/projects", cookieFrom(resetLogin))).status, 401);
  console.log("[PASS] Sesi login pertama, pergantian kata sandi, dan pencabutan sesi pada reset");
} finally {
  const removed = await fetch(`${base}/api/users/${user.id}`, {
    method: "DELETE",
    headers: { Cookie: adminCookie },
  });
  assert.equal(removed.status, 200, "Cannot clean up onboarding account");
}
