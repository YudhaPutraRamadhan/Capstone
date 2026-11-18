import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer, connect } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const base = process.env.BASE_URL || "http://127.0.0.1:3000";
const expected = (ok) => ({ status: ok ? "ok" : "error", checks: { app: "ok", database: ok ? "ok" : "error" } });

async function probe(url, ok, options) {
  const response = await fetch(`${url}/api/health`, { redirect: "manual", signal: AbortSignal.timeout(6000), ...options });
  assert.equal(response.status, ok ? 200 : 503);
  assert.match(response.headers.get("cache-control"), /no-store/);
  assert.equal(response.headers.get("set-cookie"), null);
  assert.deepEqual(await response.json(), expected(ok));
}

await probe(base, true);
await probe(base, true, { headers: { Cookie: "dpupkp_session=invalid" } });
const head = await fetch(`${base}/api/health`, { method: "HEAD" });
assert.equal(head.status, 200);
assert.equal(await head.text(), "");
assert.equal((await fetch(`${base}/api/health`, { method: "POST" })).status, 405);
const officeOrigin = "https://arsip.dpupkp.local";
const protectedPage = await fetch(`${base}/dashboard`, {
  redirect: "manual",
  headers: { Host: "arsip.dpupkp.local", "X-Forwarded-Host": "arsip.dpupkp.local", "X-Forwarded-Proto": "https", "X-Forwarded-Port": "443" },
});
assert.ok([302, 303, 307, 308].includes(protectedPage.status));
const redirect = new URL(protectedPage.headers.get("location"), officeOrigin);
assert.equal(redirect.origin, officeOrigin, "Reverse-proxy redirect must retain the office HTTPS origin.");
assert.equal(redirect.pathname, "/login");

// Use an intentionally stalled PostgreSQL handshake to test the real timeout.
// A transparent local TCP proxy then lets the SAME app recover without restart.
const directory = await mkdtemp(join(tmpdir(), "dpupkp-health-test-"));
const sockets = new Set();
let forwarding = false;
const originalUrl = process.env.DATABASE_URL ? new URL(process.env.DATABASE_URL) : undefined;
const canRecover = originalUrl && ["127.0.0.1", "localhost", "[::1]"].includes(originalUrl.hostname);
const proxy = createServer((socket) => {
  sockets.add(socket);
  socket.on("error", () => {});
  socket.on("close", () => sockets.delete(socket));
  if (!forwarding) return;
  const upstream = connect(Number(originalUrl.port || 5432), originalUrl.hostname.replace(/^\[|\]$/g, ""));
  sockets.add(upstream);
  upstream.on("error", () => socket.destroy());
  upstream.on("close", () => { sockets.delete(upstream); socket.destroy(); });
  socket.on("close", () => upstream.destroy());
  socket.pipe(upstream).pipe(socket);
});
let child;

async function launch(databaseUrl) {
  const reservation = createServer();
  reservation.listen(0, "127.0.0.1");
  await once(reservation, "listening");
  const port = reservation.address().port;
  await new Promise((resolve) => reservation.close(resolve));
  child = spawn(process.execPath, [join(root, ".next/standalone/server.js")], {
    cwd: root, windowsHide: true, stdio: "ignore",
    env: {
      ...process.env, NODE_ENV: "production", HOSTNAME: "127.0.0.1", PORT: String(port),
      DATABASE_URL: databaseUrl, SESSION_SECRET: randomBytes(48).toString("base64url"),
      UPLOAD_DIR: directory, ENABLE_DEMO_DOCUMENTS: "false",
    },
  });
  child.on("error", () => {});
  const url = `http://127.0.0.1:${port}`;
  for (let attempt = 0; attempt < 30; attempt++) {
    if (child.exitCode !== null) throw new Error("Health fixture app exited before listening.");
    try {
      await probe(url, false);
      return url;
    } catch { await delay(200); }
  }
  throw new Error("Health fixture did not become ready.");
}

async function stop() {
  if (child && child.exitCode === null && child.signalCode === null) {
    const exited = once(child, "exit");
    child.kill();
    await exited;
  }
}

try {
  proxy.listen(0, "127.0.0.1");
  await once(proxy, "listening");
  const stalled = new URL(canRecover ? originalUrl : "postgresql://probe:private-marker@127.0.0.1/dpupkp_health?sslmode=disable");
  stalled.hostname = "127.0.0.1";
  stalled.port = String(proxy.address().port);
  const unhealthyBase = await launch(stalled.toString());
  const started = performance.now();
  await Promise.all(Array.from({ length: 8 }, () => probe(unhealthyBase, false)));
  assert.ok(performance.now() - started < 5000, "Stalled database health checks must finish within five seconds.");
  if (canRecover) {
    forwarding = true;
    await probe(unhealthyBase, true);
    forwarding = false;
    for (const socket of sockets) socket.destroy();
    await delay(50);
    await probe(unhealthyBase, false);
    forwarding = true;
    await probe(unhealthyBase, true);
    console.log("[PASS] DB unavailable -> available -> disconnected -> recovered, same app process.");
  }
  await stop();
  const missingConfigBase = await launch("");
  await probe(missingConfigBase, false);
  console.log("[PASS] Health: GET/HEAD, no auth/cookies/cache, 405, bounded failure, sanitized JSON, missing DB config.");
} finally {
  await stop();
  for (const socket of sockets) socket.destroy();
  await new Promise((resolve) => proxy.close(resolve));
  await rm(directory, { recursive: true, force: true });
}
