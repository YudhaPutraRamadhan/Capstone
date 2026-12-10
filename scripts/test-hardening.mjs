import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { Client } from "pg";
import { cookieFrom, loginFixture, archiveVersion, postJson, apiFetch } from "./test-auth-helpers.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const base = process.env.BASE_URL || "http://localhost:3000";
const origin = new URL(base).origin;
const database = new URL(process.env.DATABASE_URL);
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(database.hostname), "Hardening tests require a disposable loopback PostgreSQL database.");
assert.match(database.pathname, /^\/dpupkp_test$/, "Use the integration fixture database.");
const db = new Client({ connectionString: database.toString() });
await db.connect();
const Cookie = cookieFrom(await loginFixture(base));
const ids = new Set();
let divisionId;
let child;
let rateKey;

const projectBody = (kode_arsip) => ({ kode_arsip, kode_klasifikasi_arsip: "600.1.8", tahun: 2026, division_id: 1,
  program: "Program Pembangunan", kegiatan: "Pemeliharaan Jalan", lokasi: "Yogyakarta",
  nilai_proyek: 15000000, nama_proyek: "Pemeliharaan Jalan Kota" });
const freshCode = () => "R" + randomBytes(4).toString("hex").toUpperCase();

async function create(code) {
  const response = await postJson(base, "/api/projects", projectBody(code), Cookie);
  const data = await response.json();
  if (response.status === 201) ids.add(data.project.id);
  return { status: response.status, data };
}

async function stop() {
  if (child && child.exitCode === null && child.signalCode === null) {
    const exited = once(child, "exit");
    child.kill();
    await exited;
  }
}

async function start() {
  const probe = createServer();
  probe.listen(0, "127.0.0.1");
  await once(probe, "listening");
  const port = probe.address().port;
  await new Promise((resolve) => probe.close(resolve));
  const url = `http://127.0.0.1:${port}`;
  child = spawn(process.execPath, [".next/standalone/server.js"], {
    cwd: root, stdio: "ignore", windowsHide: true,
    env: { ...process.env, HOSTNAME: "127.0.0.1", PORT: String(port), APP_ORIGIN: url },
  });
  child.on("error", () => {});
  for (let i = 0; i < 40; i++) {
    if (child.exitCode !== null) throw new Error("Hardening fixture process exited.");
    try { if ((await fetch(`${url}/api/health`)).status === 200) return url; } catch {}
    await delay(200);
  }
  throw new Error("Hardening fixture did not start.");
}

try {
  const legacyDivisions = await db.query("SELECT code FROM divisions WHERE id BETWEEN 6 AND 9 ORDER BY id");
  assert.deepEqual(legacyDivisions.rows.map(({ code }) => code), ["UPTPAL", "UPTPJU", "UPTRUSUN", "SEK"]);
  const letters = "QA" + randomBytes(4).toString("hex").replace(/[0-9]/g, (digit) => "GHIJKLMNOP"[Number(digit)]).toUpperCase();
  const division = { division_name: "Bidang Uji 2", type: "Bidang" };
  const invalidCodes = ["QA2", "2QA", "Q-A", "Q A", "124", "Q", "ABCDEFGHIJK", "ßZ", null, true, ["QA"]];
  for (const code of invalidCodes) {
    const response = await postJson(base, "/api/divisions", { ...division, code }, Cookie);
    assert.equal(response.status, 400, `Invalid division code on create: ${JSON.stringify(code)}`);
  }
  const createdDivision = await postJson(base, "/api/divisions", { ...division, code: letters.toLowerCase() }, Cookie);
  assert.equal(createdDivision.status, 201);
  const saved = (await createdDivision.json()).division;
  divisionId = saved.id;
  assert.equal(saved.code, letters);
  for (const code of invalidCodes) {
    const response = await postJson(base, `/api/divisions/${divisionId}`, { code }, Cookie, "PUT");
    assert.equal(response.status, 400, `Invalid division code on edit: ${JSON.stringify(code)}`);
  }
  const updatedDivision = await postJson(base, `/api/divisions/${divisionId}`, { code: letters.slice(1).toLowerCase() }, Cookie, "PUT");
  assert.equal(updatedDivision.status, 200);
  assert.equal((await updatedDivision.json()).division.code, letters.slice(1));
  await assert.rejects(db.query("UPDATE divisions SET code = $1 WHERE id = $2", ["QA2", divisionId]),
    { code: "23514", constraint: "divisions_code_letters_check" });
  console.log("[PASS] Division migration, letters-only create/edit validation, uppercase normalization, and database check.");

  // New codes stay manual; the database decides concurrent create/update races.
  const code = freshCode();
  const attempts = await Promise.all(Array.from({ length: 16 }, (_, i) => create(i % 2 ? code.toLowerCase() : code)));
  assert.equal(attempts.filter((r) => r.status === 201).length, 1);
  assert.equal(attempts.filter((r) => r.status === 409).length, 15);
  const [{ id: firstId }] = (await db.query("SELECT id FROM project_data WHERE upper(btrim(kode_arsip)) = $1", [code])).rows;
  // A legacy lower-case/padded identifier must also reserve its canonical code.
  await db.query("UPDATE project_data SET kode_arsip = $1 WHERE id = $2", [` ${code.toLowerCase()} `, firstId]);
  assert.equal((await create(code)).status, 409);
  await db.query("UPDATE project_data SET kode_arsip = $1 WHERE id = $2", [code, firstId]);
  const second = await create(freshCode());
  assert.equal(second.status, 201);
  const updateCode = freshCode();
  const updates = await Promise.all([firstId, second.data.project.id].map(async (id) => postJson(base,
    `/api/projects/${id}`, { kode_arsip: updateCode, version: await archiveVersion(base, id, Cookie) }, Cookie, "PUT")));
  assert.deepEqual(updates.map((r) => r.status).sort(), [200, 409]);
  assert.equal(Number((await db.query("SELECT count(*) FROM project_data WHERE kode_arsip = $1", [updateCode])).rows[0].count), 1);
  const winner = (await db.query("SELECT id FROM project_data WHERE kode_arsip = $1", [updateCode])).rows[0].id;
  assert.equal((await postJson(base, `/api/projects/${winner}`, { version: await archiveVersion(base, winner, Cookie) }, Cookie, "DELETE")).status, 200);
  assert.equal((await create(updateCode)).status, 409, "A soft-deleted archive must retain its identifier.");
  assert.equal((await fetch(`${base}/api/projects/next-kode`, { headers: { Cookie } })).status, 410);
  console.log("[PASS] Concurrent manual create/update, normalized legacy identifiers, trash uniqueness and retired next-kode.");

  // Real HTTP coverage of EVERY mutation handler; no helper injects Origin here.
  const mutations = [
    ["POST", "/api/auth/login"], ["POST", "/api/auth/logout"], ["POST", "/api/auth/register"],
    ["POST", "/api/auth/change-password"], ["DELETE", "/api/public/guest-session"], ["POST", "/api/projects"], ["PUT", "/api/projects/999999"],
    ["DELETE", "/api/projects/999999"], ["POST", "/api/projects/999999/restore"], ["POST", "/api/upload"],
    ["POST", "/api/users"], ["PUT", "/api/users"], ["PUT", "/api/users/999999"], ["DELETE", "/api/users/999999"],
    ["POST", "/api/divisions"], ["PUT", "/api/divisions/999999"], ["DELETE", "/api/divisions/999999"],
    ["PATCH", "/api/feedbacks/999999"], ["DELETE", "/api/feedbacks/999999"],
    ["POST", "/api/public/feedback"], ["POST", "/api/public/guest-book"], ["POST", "/api/public/track"],
  ];
  for (const [method, path] of mutations) {
    for (const extra of [{}, { Origin: "https://attacker.invalid" }]) {
      const response = await fetch(base + path, { method, headers: { Cookie, "Content-Type": "application/json", ...extra }, body: "{}" });
      assert.equal(response.status, 403, `CSRF ${method} ${path}`);
    }
  }
  for (const headers of [
    { Origin: "null", Referer: origin + "/" },
    { Origin: "https://attacker.invalid", Referer: origin + "/" },
    { Origin: origin, "Sec-Fetch-Site": "cross-site" },
    { "Sec-Fetch-Site": "same-origin" },
    { Origin: origin + "/fake-path" },
    { Origin: "https://attacker.invalid", "X-Forwarded-Host": "attacker.invalid", "X-Forwarded-Proto": "https" },
  ]) assert.equal((await fetch(base + "/api/auth/logout", { method: "POST", headers })).status, 403);
  assert.equal((await fetch(base + "/api/auth/logout", { method: "POST", headers: { Referer: origin + "/dashboard" } })).status, 200);
  assert.equal((await fetch(base + "/api/auth/logout", { method: "POST", headers: { Origin: origin } })).status, 200);
  console.log("[PASS] All mutation handlers reject foreign/missing Origin; Referer fallback and spoof checks.");

  for (const path of ["/", "/login", "/register", "/arsip", "/dashboard", "/not-found.txt", "/api/health"]) {
    const response = await fetch(base + path, { redirect: "manual" });
    assert.equal(response.headers.get("x-frame-options"), "DENY", path);
    assert.equal(response.headers.get("x-content-type-options"), "nosniff", path);
    assert.equal(response.headers.get("referrer-policy"), "strict-origin-when-cross-origin", path);
    assert.ok(response.headers.get("content-security-policy"), path);
  }
  const nonces = [];
  for (let i = 0; i < 2; i++) {
    const response = await fetch(base + "/login", { headers: { "x-nonce": "attacker-nonce" } });
    const policy = response.headers.get("content-security-policy");
    const nonce = policy.match(/'nonce-([^']+)'/)[1];
    nonces.push(nonce);
    assert.notEqual(nonce, "attacker-nonce");
    assert.match(policy, /'strict-dynamic'/);
    assert.ok(!policy.split(";").find((s) => s.trim().startsWith("script-src")).includes("'unsafe-inline'"));
    assert.ok(!policy.includes("'unsafe-eval'"));
    const html = await response.text();
    const scripts = [...html.matchAll(/<script\b([^>]*)>[\s\S]*?<\/script>/g)];
    assert.ok(scripts.length > 0);
    for (const script of scripts) assert.ok(script[1].includes(`nonce="${nonce}"`), "Framework script missing matching CSP nonce.");
  }
  assert.notEqual(nonces[0], nonces[1], "CSP nonces must be fresh per response.");
  const document = await fetch(base + "/docs/SPK_Malioboro_2026.pdf", { headers: { Cookie } });
  assert.match(document.headers.get("content-security-policy"), /sandbox/);
  console.log("[PASS] Page/API/404 security headers, fresh script nonces and retained document sandbox.");

  const username = "rate_" + randomBytes(8).toString("hex");
  const ip = "198.51.100.21";
  rateKey = createHash("sha256").update(`dpupkp-auth-v1:${ip}:${username}`).digest("hex");
  const login = (url, headers = {}) => apiFetch(url + "/api/auth/login", {
    method: "POST", headers: { "Content-Type": "application/json", "X-Forwarded-For": ip, ...headers },
    body: JSON.stringify({ username, password: "wrong-password" }),
  });
  let url = await start();
  const bursts = await Promise.all(Array.from({ length: 20 }, () => login(url)));
  assert.equal(bursts.filter((r) => r.status === 401).length, 5);
  assert.equal(bursts.filter((r) => r.status === 429).length, 15);
  for (const response of bursts.filter((r) => r.status === 429)) assert.ok(Number(response.headers.get("retry-after")) > 0);
  const record = (await db.query("SELECT * FROM auth_rate_limits WHERE key_hash = $1", [rateKey])).rows[0];
  assert.equal(record.attempts, 5);
  await stop();
  url = await start();
  assert.equal((await login(url)).status, 429, "A real app process restart must retain the block.");
  assert.equal((await login(url, { Host: "attacker.invalid", Origin: "http://attacker.invalid", "X-Forwarded-Host": "attacker.invalid" })).status, 403, "Configured APP_ORIGIN must reject a spoofed Host.");
  await db.query("UPDATE auth_rate_limits SET blocked_until = now() - interval '1 second' WHERE key_hash = $1", [rateKey]);
  assert.equal((await login(url)).status, 401);
  assert.equal((await db.query("SELECT attempts FROM auth_rate_limits WHERE key_hash = $1", [rateKey])).rows[0].attempts, 1);
  await db.query("UPDATE auth_rate_limits SET expires_at = now() - interval '1 second' WHERE key_hash = $1", [rateKey]);
  assert.equal((await login(url)).status, 401);
  assert.equal((await db.query("SELECT attempts FROM auth_rate_limits WHERE key_hash = $1", [rateKey])).rows[0].attempts, 1);
  console.log("[PASS] Atomic 20-request login burst, Retry-After, persistence across restart, expiry and configured origin.");
} finally {
  await stop();
  if (divisionId) await db.query("DELETE FROM divisions WHERE id = $1", [divisionId]);
  for (const id of ids) {
    const removed = await postJson(base, `/api/projects/${id}?permanent=true`, { version: await archiveVersion(base, id, Cookie) }, Cookie, "DELETE");
    assert.equal(removed.status, 200, "Cannot clean up concurrent archive fixture.");
  }
  if (rateKey) await db.query("DELETE FROM auth_rate_limits WHERE key_hash = $1", [rateKey]);
  await db.end();
}
