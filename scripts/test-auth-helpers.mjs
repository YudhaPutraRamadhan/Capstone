import assert from "node:assert/strict";
import { createHmac } from "node:crypto";

/** Test API clients send the same Origin a browser attaches to mutations. */
export function apiFetch(url, options = {}) {
  if (["GET", "HEAD", "OPTIONS"].includes((options.method || "GET").toUpperCase())) return fetch(url, options);
  const headers = new Headers(options.headers);
  if (!headers.has("Origin") && !headers.has("Referer")) headers.set("Origin", new URL(url).origin);
  return fetch(url, { ...options, headers });
}

export function postJson(base, path, payload, cookie, method = "POST") {
  const headers = { "Content-Type": "application/json" };
  if (cookie) headers.Cookie = cookie;
  return apiFetch(`${base}${path}`, { method, headers, body: JSON.stringify(payload) });
}

export function archiveAttachmentPayload(files) {
  const entries = Object.entries(files);
  return {
    ...Object.fromEntries(entries.map(([field, file]) => [field, file.filePath])),
    uploadReceipts: Object.fromEntries(entries.map(([field, file]) => [field, file.uploadReceipt])),
  };
}

/** Fixture clients read the revision they intend to mutate. Concurrency tests retain their own snapshots. */
export async function archiveVersion(base, id, cookie) {
  const response = await apiFetch(`${base}/api/projects/${id}`, { headers: { Cookie: cookie }, cache: "no-store" });
  assert.equal(response.status, 200, "Fixture archive revision must be readable");
  const data = await response.json();
  assert.ok(Number.isInteger(data.version) && data.version > 0);
  return data.version;
}

export function cookieFrom(response) {
  const cookie = response.headers.getSetCookie().find((value) => value.startsWith("dpupkp_session="));
  assert.ok(cookie, "Expected a session cookie");
  return cookie.split(";")[0];
}

export async function loginFixture(base, username = "superadmin") {
  assert.ok(process.env.SEED_PASSWORDS_JSON, "Set SEED_PASSWORDS_JSON to the demo/CI fixture passwords.");
  const temporary = JSON.parse(process.env.SEED_PASSWORDS_JSON)[username];
  assert.ok(temporary, `Fixture password missing for ${username}`);

  const password = createHmac("sha256", temporary).update("dpupkp-test-personal-password").digest("base64url");
  const firstLogin = await postJson(base, "/api/auth/login", { username, password: temporary });
  if (firstLogin.status === 401) {
    const login = await postJson(base, "/api/auth/login", { username, password });
    assert.equal(login.status, 200);
    assert.equal((await login.clone().json()).mustChangePassword, false);
    return login;
  }

  assert.equal(firstLogin.status, 200);
  assert.equal((await firstLogin.json()).mustChangePassword, true, "Seed account must begin with a temporary password");
  const changed = await postJson(base, "/api/auth/change-password", {
    currentPassword: temporary,
    newPassword: password,
  }, cookieFrom(firstLogin));
  assert.equal(changed.status, 200);

  const login = await postJson(base, "/api/auth/login", { username, password });
  assert.equal(login.status, 200);
  assert.equal((await login.clone().json()).mustChangePassword, false);
  return login;
}
