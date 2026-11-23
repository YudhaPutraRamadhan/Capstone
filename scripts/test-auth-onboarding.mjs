import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { cookieFrom, loginFixture, postJson, apiFetch as fetch } from "./test-auth-helpers.mjs";

const base = process.env.BASE_URL || "http://localhost:3000";
const adminCookie = cookieFrom(await loginFixture(base));
const username = `onboarding_${randomBytes(5).toString("hex")}`;
const sixCharacterPassword = (prefix) => prefix + randomBytes(3).toString("hex").slice(0, 5);
const temporary = sixCharacterPassword("T");
const personal = sixCharacterPassword("P");
const resetPassword = sixCharacterPassword("R");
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
const createdUserIds = [user.id];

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
  const changePage = await get("/ganti-password", restrictedCookie);
  assert.equal(changePage.status, 200);
  const formHtml = await changePage.text();
  for (const field of ["newPassword", "confirmPassword"]) {
    assert.match(formHtml, new RegExp(`<input(?=[^>]*name="${field}")(?=[^>]*minlength="6")[^>]*>`, "i"));
  }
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
  const tooShort = await change(temporary, "Ab123", restrictedCookie);
  assert.equal(tooShort.status, 400);
  assert.match((await tooShort.json()).error, /minimal 6 karakter/);
  assert.equal((await change(temporary, "admin123", restrictedCookie)).status, 400);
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

  const shortReset = await postJson(base, `/api/users/${user.id}`, { password: "Ab123" }, adminCookie, "PUT");
  assert.equal(shortReset.status, 400);
  const reset = await postJson(base, `/api/users/${user.id}`, { password: resetPassword }, adminCookie, "PUT");
  assert.equal(reset.status, 200);
  assert.equal((await get("/api/auth/me", fullCookie)).status, 401);
  assert.equal((await login(personal)).status, 401);
  const resetLogin = await login(resetPassword);
  assert.equal(resetLogin.status, 200);
  assert.equal((await resetLogin.json()).mustChangePassword, true);
  assert.equal((await get("/api/projects", cookieFrom(resetLogin))).status, 401);
  // A Super Admin may reset their own password from account management. The
  // six-character rule applies to both that reset and the required new password.
  const ownUsername = `self_${username}`;
  const ownTemporary = sixCharacterPassword("A");
  const ownPersonal = sixCharacterPassword("B");
  const ownReset = sixCharacterPassword("C");
  const ownFinal = sixCharacterPassword("D");
  const ownCreate = await postJson(base, "/api/users", {
    name: "Admin Uji", username: ownUsername, password: ownTemporary, role_id: 1,
  }, adminCookie);
  assert.equal(ownCreate.status, 201);
  const ownUser = (await ownCreate.json()).user;
  createdUserIds.push(ownUser.id);
  const ownLogin = (password) => postJson(base, "/api/auth/login", { username: ownUsername, password });
  const ownFirst = await ownLogin(ownTemporary);
  assert.equal(ownFirst.status, 200);
  const ownChanged = await change(ownTemporary, ownPersonal, cookieFrom(ownFirst));
  assert.equal(ownChanged.status, 200);
  const ownCookie = cookieFrom(ownChanged);
  const ownShortReset = await postJson(base, `/api/users/${ownUser.id}`, { password: "Ab123" }, ownCookie, "PUT");
  assert.equal(ownShortReset.status, 400);
  const ownResetResponse = await postJson(base, `/api/users/${ownUser.id}`, { password: ownReset }, ownCookie, "PUT");
  assert.equal(ownResetResponse.status, 200);
  assert.equal((await get("/api/auth/me", ownCookie)).status, 401);
  const ownResetLogin = await ownLogin(ownReset);
  assert.equal(ownResetLogin.status, 200);
  assert.equal((await ownResetLogin.clone().json()).mustChangePassword, true);
  const ownFinalChange = await change(ownReset, ownFinal, cookieFrom(ownResetLogin));
  assert.equal(ownFinalChange.status, 200);
  const ownMe = await get("/api/auth/me", cookieFrom(ownFinalChange));
  assert.equal(ownMe.status, 200);
  assert.equal((await ownMe.json()).user.role_id, 1);
  console.log("[PASS] Password 6 karakter pada login pertama/reset staf/reset pribadi Super Admin; 5 karakter ditolak dan sesi lama dicabut");
} finally {
  for (const id of createdUserIds.reverse()) {
    const removed = await fetch(`${base}/api/users/${id}`, {
      method: "DELETE",
      headers: { Cookie: adminCookie },
    });
    assert.equal(removed.status, 200, "Cannot clean up onboarding account");
  }
}
