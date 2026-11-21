// Optional real-browser smoke test using Chrome/Edge's built-in DevTools API.
// No browser library or internet download is required.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const executable = process.env.BROWSER_BINARY;
assert.ok(executable, "Set BROWSER_BINARY to a locally installed Chrome or Edge executable.");
const base = process.env.BASE_URL || "http://localhost:3000";
const directory = await mkdtemp(join(tmpdir(), "dpupkp-csp-browser-"));
const profile = join(directory, "profile");
const browser = spawn(executable, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`,
  "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--disable-sync",
  "--disable-background-networking", "--disable-component-update", "--disable-default-apps", "about:blank"],
{ windowsHide: true, stdio: "ignore" });
browser.on("error", () => {});
let socket;
let serial = 0;
const pending = new Map();
const exceptions = [];
let injectedResponse;

function call(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++serial;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`DevTools timeout: ${method}`)); }, 10000);
    pending.set(id, { resolve, reject, timer });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const response = await call("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  assert.ok(!response.exceptionDetails, "Browser evaluation failed.");
  return response.result.value;
}

async function until(expression) {
  for (let i = 0; i < 60; i++) {
    if (await evaluate(expression)) return;
    await delay(100);
  }
  throw new Error("Browser condition not reached: " + expression.slice(0, 100));
}

try {
  let port;
  for (let i = 0; i < 100; i++) {
    if (browser.exitCode !== null) throw new Error("Headless browser exited before debugging became available.");
    try { port = Number((await readFile(join(profile, "DevToolsActivePort"), "utf8")).split("\n")[0]); break; } catch {}
    await delay(100);
  }
  assert.ok(port, "Headless browser did not start.");
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json();
  socket = new WebSocket(target.webSocketDebuggerUrl);
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (message.method === "Fetch.requestPaused" && injectedResponse) {
      call("Fetch.fulfillRequest", { requestId: message.params.requestId, ...injectedResponse })
        .catch((error) => exceptions.push(error.message));
    }
    if (message.method === "Runtime.exceptionThrown") exceptions.push(message.params.exceptionDetails.text);
    const request = pending.get(message.id);
    if (!request) return;
    clearTimeout(request.timer);
    pending.delete(message.id);
    if (message.error) request.reject(new Error(message.error.message));
    else request.resolve(message.result);
  });
  await once(socket, "open");
  await call("Page.enable");
  await call("Runtime.enable");
  await call("Page.addScriptToEvaluateOnNewDocument", { source: `
    window.__cspViolations = [];
    window.__untrustedRan = false;
    addEventListener('securitypolicyviolation', (event) => window.__cspViolations.push(event.effectiveDirective));
  ` });
  await call("Page.navigate", { url: base + "/login" });
  await until("document.readyState === 'complete' && !!document.querySelector('#password')");
  // The password visibility toggle is a real React handler, proving hydration.
  await until(`(() => {
    const input = document.querySelector('#password');
    if (input.type === 'text') return true;
    document.querySelector('button[type="button"]').click();
    return false;
  })()`);
  const username = "browser_" + randomBytes(6).toString("hex");
  await evaluate(`(() => {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    for (const [id, value] of [['username', ${JSON.stringify(username)}], ['password', 'wrong-password']]) {
      const input = document.getElementById(id);
      set.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
  })()`);
  await delay(100);
  await evaluate("document.querySelector('form').requestSubmit()");
  await until("document.body.innerText.includes('Username atau password salah')");
  await evaluate("localStorage.setItem('dpupkp_guest_info', 'legacy-private-fixture'); window.__spaSentinel = 'kept'; document.querySelector('a[href=\"/arsip\"]').click()");
  await until("location.pathname === '/arsip' && !document.querySelector('#username')");
  assert.equal(await evaluate("window.__spaSentinel"), "kept", "Next.js navigation must keep the hydrated document.");
  await until("!!document.querySelector('input[placeholder=\"Boleh dikosongkan\"]')");
  assert.equal(await evaluate("localStorage.getItem('dpupkp_guest_info')"), null);
  assert.equal(await evaluate("!!document.querySelector('input[type=tel]')"), false);
  // The default guest form works with no name/contact/address. A browser POST
  // supplies Origin, and the opaque session survives reload without local PII.
  await evaluate("document.querySelector('form').requestSubmit()");
  await until("document.body.innerText.includes('Selamat datang, Pengunjung')");
  assert.equal(await evaluate("document.cookie.includes('dpupkp_guest_session')"), false);
  assert.equal(await evaluate("fetch('/api/public/guest-session').then(r=>r.json()).then(v=>v.active)"), true);
  await call("Page.reload");
  await until("document.readyState === 'complete' && document.body.innerText.includes('Selamat datang, Pengunjung')");
  assert.deepEqual(await evaluate("window.__cspViolations"), [], "Normal page scripts/styles must not violate CSP.");
  assert.deepEqual(exceptions, [], "Normal login hydration must not throw browser errors.");
  // Intercept only this browser fixture response and inject untrusted markup
  // BEFORE parsing. DevTools Runtime.evaluate is privileged/trusted and cannot
  // faithfully simulate an attacker adding a parser-inserted inline script.
  const response = await fetch(base + "/login");
  const html = (await response.text()).replace("<head>", "<head><script>window.__untrustedRan = true</script>");
  injectedResponse = {
    responseCode: 200,
    responseHeaders: [...response.headers].filter(([name]) => !["content-encoding", "content-length", "transfer-encoding"].includes(name))
      .map(([name, value]) => ({ name, value })),
    body: Buffer.from(html).toString("base64"),
  };
  const injectionUrl = base + "/login?csp-injection-test";
  await call("Fetch.enable", { patterns: [{ urlPattern: injectionUrl, requestStage: "Request" }] });
  await call("Page.navigate", { url: injectionUrl });
  await until("window.__cspViolations.some((directive) => directive.startsWith('script-src'))");
  assert.equal(await evaluate("window.__untrustedRan"), false);
  console.log("[PASS] Real Chrome/Edge: React/login/SPA, anonymous guest form, HttpOnly session reload, legacy PII removal and blocked untrusted script.");
} finally {
  for (const request of pending.values()) clearTimeout(request.timer);
  socket?.close();
  if (browser.exitCode === null && browser.signalCode === null) {
    const exited = once(browser, "exit");
    browser.kill();
    await exited;
  }
  const resolved = resolve(directory);
  assert.equal(dirname(resolved).toLowerCase(), resolve(tmpdir()).toLowerCase());
  assert.ok(basename(resolved).startsWith("dpupkp-csp-browser-"));
  await rm(resolved, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
