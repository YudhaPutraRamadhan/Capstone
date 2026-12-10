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
import { cookieFrom, loginFixture, postJson, archiveVersion } from "./test-auth-helpers.mjs";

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
let archiveFixture;
let archiveCookie;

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

async function press(key, code, virtualKey) {
  const event = { key, code, windowsVirtualKeyCode: virtualKey };
  await call("Input.dispatchKeyEvent", key === "Enter"
    ? { ...event, type: "keyDown", text: "\r" }
    : { ...event, type: "rawKeyDown" });
  await call("Input.dispatchKeyEvent", { ...event, type: "keyUp" });
}

async function fill(selector, value) {
  await evaluate(`(() => {
    const input = document.querySelector(${JSON.stringify(selector)});
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value').set.call(input, ${JSON.stringify(value)});
    input.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
}

async function checkLatestSearch(input, endpoint, matches, noResult) {
  // Hold a valid response after reading it, then let the newer search finish first.
  await evaluate(`(() => {
    const fetchOriginal = window.fetch;
    window.fetch = async (url, options) => {
      const request = new URL(url, location.href);
      const response = await fetchOriginal(url, options);
      if (request.pathname !== ${JSON.stringify(endpoint)} || request.searchParams.get('search') !== ${JSON.stringify(matches)}) return response;
      window.fetch = fetchOriginal;
      const data = await response.json();
      await new Promise(resolve => { window.releaseOldSearch = () => {
        window.oldSearchWasAborted = options?.signal?.aborted === true;
        resolve();
      }; });
      return Response.json(data);
    };
  })()`);
  await fill(input, matches);
  await until("typeof window.releaseOldSearch === 'function'");
  await fill(input, "QA-arsip-tidak-ada-9285");
  const empty = `document.body.innerText.includes(${JSON.stringify(noResult)})`;
  await until(empty);
  await evaluate("window.releaseOldSearch()");
  await evaluate("new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))");
  assert.equal(await evaluate("window.oldSearchWasAborted"), true);
  assert.equal(await evaluate(empty), true, "A response from an obsolete search must never replace current results");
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
  await evaluate("document.querySelector('#password').focus()");
  await press("Tab", "Tab", 9);
  assert.equal(await evaluate("document.activeElement.getAttribute('aria-label')"), "Sembunyikan kata sandi");
  await press("Enter", "Enter", 13);
  await until("document.querySelector('#password').type === 'password'");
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
  await until("document.activeElement.matches('[role=alert]') && document.activeElement.textContent.includes('Nama pengguna atau kata sandi tidak cocok')");
  await press("Tab", "Tab", 9);
  assert.equal(await evaluate("document.activeElement.id"), "username", "Keyboard users can return to the first field after a failed login");
  await evaluate("localStorage.setItem('dpupkp_guest_info', 'legacy-private-fixture'); window.__spaSentinel = 'kept'; document.querySelector('a[href=\"/arsip\"]').click()");
  await until("location.pathname === '/arsip' && !document.querySelector('#username')");
  assert.equal(await evaluate("window.__spaSentinel"), "kept", "Next.js navigation must keep the hydrated document.");
  await until("!!document.querySelector('input[placeholder=\"Boleh dikosongkan\"]')");
  assert.equal(await evaluate("document.activeElement.id"), "guest-book-title");
  await press("Tab", "Tab", 9);
  assert.equal(await evaluate("document.activeElement.id"), "guest-name");
  await press("Tab", "Tab", 9);
  assert.equal(await evaluate("document.activeElement.id"), "guest-region");
  assert.equal(await evaluate("[...document.querySelectorAll('dialog input, dialog select')].every(input => input.labels.length === 1)"), true);
  assert.equal(await evaluate("localStorage.getItem('dpupkp_guest_info')"), null);
  assert.equal(await evaluate("!!document.querySelector('input[type=tel]')"), false);
  await press("Escape", "Escape", 27);
  await until("location.pathname === '/' && !!document.querySelector('#feedback-message')");
  assert.equal(await evaluate("[...document.querySelectorAll('#aspirasi-warga input, #aspirasi-warga textarea')].every(input => input.labels.length === 1)"), true);
  await fill("#feedback-message", "Uji");
  await evaluate("document.querySelector('#aspirasi-warga form').requestSubmit()");
  await until("document.activeElement.id === 'feedback-message' && document.activeElement.getAttribute('aria-invalid') === 'true'");
  assert.equal(await evaluate("document.querySelector('#feedback-error').getAttribute('role')"), "alert");
  const packageSearch = await evaluate(`(() => {
    const link = document.querySelector('a[href^="/arsip?search="]');
    return new URL(link.href).searchParams.get('search');
  })()`);
  await evaluate(`document.querySelector('a[href^="/arsip?search="]').click()`);
  await until("!!document.querySelector('dialog[open]')");
  assert.equal(await evaluate("document.querySelector('[aria-label=\"Cari arsip publik\"]').value"), packageSearch);
  // The default guest form works with no name/contact/address. A browser POST
  // supplies Origin, and the opaque session survives reload without local PII.
  await evaluate("document.querySelector('form').requestSubmit()");
  await until("!document.querySelector('dialog[open]') && document.body.innerText.includes('Isi ulang buku tamu')");
  await until("document.querySelector('[aria-label=\"Cari arsip publik\"]') === document.activeElement");
  assert.equal(await evaluate("document.cookie.includes('dpupkp_guest_session')"), false);
  assert.equal(await evaluate("fetch('/api/public/guest-session').then(r=>r.json()).then(v=>v.active)"), true);
  await call("Page.reload");
  await until("document.readyState === 'complete' && document.body.innerText.includes('Isi ulang buku tamu')");
  assert.deepEqual(await evaluate("window.__cspViolations"), [], "Normal page scripts/styles must not violate CSP.");
  assert.deepEqual(exceptions, [], "Normal login hydration must not throw browser errors.");
  const fixtureDatabase = process.env.MIGRATION_DATABASE_URL ? new URL(process.env.MIGRATION_DATABASE_URL) : null;
  const loopbacks = ["127.0.0.1", "localhost", "[::1]"];
  if (process.env.SEED_PASSWORDS_JSON && fixtureDatabase?.pathname === "/dpupkp_test"
    && loopbacks.includes(fixtureDatabase.hostname) && loopbacks.includes(new URL(base).hostname)) {
    archiveCookie = cookieFrom(await loginFixture(base));
    const uploadBody = new FormData();
    uploadBody.append("file", new Blob(["%PDF-1.4\nBrowser revision fixture\n"]), "browser-revision.pdf");
    const uploadResponse = await fetch(base + "/api/upload", { method: "POST", headers: { Cookie: archiveCookie, Origin: new URL(base).origin }, body: uploadBody });
    assert.equal(uploadResponse.status, 200);
    const file = await uploadResponse.json();
    const created = await postJson(base, "/api/projects", {
      kode_klasifikasi_arsip: "600.1.8", tahun: 2026, division_id: 1, program: "Program Pembangunan", kegiatan: "Pemeliharaan Jalan", lokasi: "Yogyakarta",
      nilai_proyek: 15000000, nama_proyek: "Pemeliharaan Jalan Awal", file_spk: file.filePath, file_spmk: file.filePath, file_ba: file.filePath,
      uploadReceipts: { file_spk: file.uploadReceipt, file_spmk: file.uploadReceipt, file_ba: file.uploadReceipt } }, archiveCookie);
    assert.equal(created.status, 201);
    archiveFixture = (await created.json()).project;
    const catalogSearch = '[aria-label="Cari arsip publik"]';
    await checkLatestSearch(catalogSearch, "/api/public/projects", archiveFixture.kode_klasifikasi_arsip, "Tidak ada arsip ditemukan");
    await evaluate("history.back()");
    await until(`document.querySelector('table tbody')?.innerText.includes(${JSON.stringify(archiveFixture.kode_klasifikasi_arsip)})`);
    await evaluate("history.forward()");
    await until("document.body.innerText.includes('Tidak ada arsip ditemukan')");
    await call("Page.reload");
    await until(`document.querySelector(${JSON.stringify(catalogSearch)})?.value === 'QA-arsip-tidak-ada-9285'`);
    await until("document.body.innerText.includes('Tidak ada arsip ditemukan')");
    await evaluate("[...document.querySelectorAll('button')].find(button => button.textContent.trim() === 'Bersihkan filter').click()");
    await until(`!location.search && document.activeElement.matches(${JSON.stringify(catalogSearch)})`);
    await until("!!document.querySelector('table tbody tr')");
    await call("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await call("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    await call("Page.navigate", { url: `${base}/arsip?search=${archiveFixture.kode_klasifikasi_arsip}` });
    await until("!!document.querySelector('th[scope=row] button')");
    assert.equal(await evaluate("getComputedStyle(document.documentElement).scrollBehavior"), "auto");
    assert.equal(await evaluate("document.documentElement.scrollWidth"), 390, "Catalog fits the mobile viewport");
    assert.equal(await evaluate("document.querySelector('table').scrollWidth <= document.querySelector('table').parentElement.clientWidth"), true, "Table fits without horizontal scrolling");
    assert.ok(await evaluate(`document.querySelector(${JSON.stringify(catalogSearch)}).getBoundingClientRect().top < 250`), "Search is visible near the top on mobile");
    const exportTrigger = '[aria-controls="catalog-export-options"]';
    await evaluate(`document.querySelector(${JSON.stringify(exportTrigger)}).focus()`);
    await press("Enter", "Enter", 13);
    await until(`document.querySelector(${JSON.stringify(exportTrigger)}).getAttribute('aria-expanded') === 'true'`);
    await press("Tab", "Tab", 9);
    assert.equal(await evaluate("document.activeElement.textContent.trim()"), "Unduh CSV");
    assert.equal(await evaluate("new URL(document.activeElement.href).searchParams.get('search')"), archiveFixture.kode_klasifikasi_arsip);
    await press("Escape", "Escape", 27);
    await until(`document.activeElement.matches(${JSON.stringify(exportTrigger)}) && document.activeElement.getAttribute('aria-expanded') === 'false'`);
    await evaluate("document.querySelector('th[scope=row] button').focus(); document.activeElement.click()");
    await until("document.activeElement.getAttribute('aria-label') === 'Tutup dialog PPID'");
    await until("document.querySelector('dialog').textContent.includes('Berkas ditemukan') && document.querySelector('dialog').textContent.includes('Belum tercatat')");
    assert.equal(await evaluate(`(() => {
      const close = document.querySelector('[aria-label="Tutup dialog PPID"]');
      const details = document.querySelector('[data-project-details]');
      const top = close.getBoundingClientRect().top;
      details.scrollTop = details.scrollHeight;
      return details.scrollTop > 0 && close.getBoundingClientRect().top === top;
    })()`), true, "The close control stays available when document details scroll");
    await evaluate(`Object.defineProperty(navigator.clipboard, 'writeText', { configurable: true, value: () => Promise.reject(new Error('Clipboard unavailable')) }); [...document.querySelectorAll('dialog button')].find(button => button.textContent.includes('Salin rincian proyek')).click()`);
    await until("document.querySelector('dialog footer [role=status]').textContent.includes('Penyalinan otomatis gagal.')");
    assert.equal(await evaluate("document.querySelector('dialog footer [role=status]').textContent.includes('Rincian proyek disalin.')"), false);
    await evaluate(`Object.defineProperty(navigator.clipboard, 'writeText', { configurable: true, value: async (text) => { window.__copiedCatalogText = text; } }); [...document.querySelectorAll('dialog button')].find(button => button.textContent.includes('Salin rincian proyek')).click()`);
    await until("document.querySelector('dialog footer [role=status]').textContent.includes('Rincian proyek disalin.')");
    assert.ok((await evaluate("window.__copiedCatalogText")).includes(archiveFixture.kode_klasifikasi_arsip));
    await evaluate("delete navigator.clipboard.writeText; delete window.__copiedCatalogText");
    await press("Escape", "Escape", 27);
    await until("document.activeElement === document.querySelector('th[scope=row] button')");
    await call("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    await call("Network.setCookie", { name: "dpupkp_session", value: archiveCookie.slice("dpupkp_session=".length), url: base, httpOnly: true, sameSite: "Lax" });
    await call("Page.navigate", { url: `${base}/dashboard/bidang` });
    await until("!!document.querySelector('#division-code') && document.body.innerText.includes('UPT Pengelolaan Air Limbah (PAL)')");
    await fill('input[placeholder^="Contoh: Bina Marga"]', "Bina Marga 2");
    await until("document.querySelector('#division-code').value === 'BM'");
    for (const value of ["BM2", "B-M"]) {
      await fill("#division-code", value);
      assert.equal(await evaluate("document.querySelector('#division-code').validity.patternMismatch"), true);
    }
    await fill("#division-code", "bm");
    assert.equal(await evaluate("document.querySelector('#division-code').validity.valid"), true);
    await call("Page.navigate", { url: `${base}/dashboard` });
    await until("document.querySelector('table tbody tr button') !== null");
    assert.equal(await evaluate("performance.getEntriesByType('resource').some(entry => new URL(entry.name).pathname === '/api/auth/me')"), false);
    await evaluate("[...document.querySelectorAll('th button')].find(button => button.textContent.trim() === 'Tahun').focus()");
    assert.equal(await evaluate("document.activeElement.textContent.trim()"), "Tahun");
    await press("Enter", "Enter", 13);
    await until("document.activeElement.parentElement.getAttribute('aria-sort') === 'descending'");
    await until("document.querySelector('table tbody[aria-busy=false] tr button') !== null");
    assert.equal(await evaluate("document.activeElement.parentElement.getAttribute('aria-sort')"), "descending");
    await evaluate("document.querySelector('button[title^=\"Hapus Data\"]').focus(); document.activeElement.click()");
    await until("document.activeElement.textContent.trim() === 'Batal' && !!document.querySelector('dialog[open]')");
    await press("Escape", "Escape", 27);
    await until("document.activeElement.title.startsWith('Hapus Data')");
    await checkLatestSearch('[aria-label="Cari arsip dashboard"]', "/api/projects", archiveFixture.kode_klasifikasi_arsip, "Tidak ada data arsip ditemukan");
    console.log("[PASS] Browser UI: catalog URL history, request ordering, keyboard dialogs/forms, mobile layout, and server-provided dashboard session.");
    await call("Page.navigate", { url: `${base}/dashboard/${archiveFixture.id}/edit` });
    await until("document.querySelector('[name=nama_proyek]')?.value === 'Pemeliharaan Jalan Awal'");
    const setDraft = async (text) => {
      await evaluate(`(() => { const input = document.querySelector('[name=nama_proyek]');
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(text)});
        input.dispatchEvent(new Event('input', { bubbles: true })); })()`);
      await delay(100);
    };
    await setDraft("Draf Pengguna Pertama");
    const document = await call("DOM.getDocument");
    const input = await call("DOM.querySelector", { nodeId: document.root.nodeId, selector: 'input[type="file"]' });
    await call("DOM.setFileInputFiles", { nodeId: input.nodeId, files: [join(process.env.UPLOAD_DIR, basename(file.filePath))] });
    await until("!!document.querySelector('button[title=\"Batal ganti\"]')");
    const changed = await postJson(base, `/api/projects/${archiveFixture.id}`, { version: archiveFixture.version, nama_proyek: "Perubahan Pegawai Kedua" }, archiveCookie, "PUT");
    assert.equal(changed.status, 200);
    await evaluate("document.querySelector('form').requestSubmit()");
    await until("document.querySelector('[role=alert]')?.innerText.includes('Arsip sudah berubah')");
    assert.equal(await evaluate("document.querySelector('[name=nama_proyek]').value"), "Draf Pengguna Pertama");
    // The component resets/unmounts the native input after selecting a file;
    // the replacement preview represents the File retained in React state.
    assert.equal(await evaluate("document.querySelectorAll('button[title=\"Batal ganti\"]').length"), 1, "Conflict preserves selected replacement file");
    assert.equal(await evaluate("document.querySelector('button[type=submit]').disabled"), true);
    await evaluate("window.confirm = () => { window.__reloadAsked = true; return false; }; [...document.querySelectorAll('button')].find(b=>b.innerText === 'Muat data terbaru').click()");
    assert.equal(await evaluate("window.__reloadAsked"), true, "Discarding the draft requires confirmation");
    assert.equal(await evaluate("document.querySelector('[name=nama_proyek]').value"), "Draf Pengguna Pertama");
    await call("Page.reload");
    await until("document.querySelector('[name=nama_proyek]')?.value === 'Perubahan Pegawai Kedua'");

    // Commit a second edit after the preflight GET, before the actual PUT.
    // This demonstrates that the UI also handles the atomic server conflict.
    await setDraft("Draf Setelah Memuat Ulang");
    const currentVersion = await archiveVersion(base, archiveFixture.id, archiveCookie);
    await evaluate(`(() => { const original = window.fetch; let committed = false;
      window.fetch = async (url, options) => { const response = await original(url, options);
        if (!committed && url === '/api/projects/${archiveFixture.id}' && (!options?.method || options.method === 'GET')) {
          committed = true;
          const result = await original(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ version: ${currentVersion}, lokasi: 'Lokasi Terbaru Pegawai Lain' }) });
          if (result.status !== 200) throw new Error('Concurrent browser fixture failed');
        }
        return response;
      };
    })()`);
    await evaluate("document.querySelector('form').requestSubmit()");
    await until("document.querySelector('[role=alert]')?.innerText.includes('Arsip sudah berubah')");
    assert.equal(await evaluate("document.querySelector('[name=nama_proyek]').value"), "Draf Setelah Memuat Ulang");
    assert.equal(await evaluate("document.querySelector('button[type=submit]').disabled"), true);
    const preserved = await (await fetch(`${base}/api/projects/${archiveFixture.id}`, { headers: { Cookie: archiveCookie } })).json();
    assert.equal(preserved.nama_proyek, "Perubahan Pegawai Kedua");
    assert.equal(preserved.lokasi, "Lokasi Terbaru Pegawai Lain");
    assert.deepEqual(await evaluate("window.__cspViolations"), []);
    assert.deepEqual(exceptions, [], "Authenticated edit form and conflicts must hydrate without errors");
    console.log("[PASS] Browser concurrency: stale form and post-preflight race preserve drafts/files, require reload confirmation and keep the latest server data.");
    await call("Network.deleteCookies", { name: "dpupkp_session", url: base });
  }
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
  if (archiveFixture) {
    const version = await archiveVersion(base, archiveFixture.id, archiveCookie);
    const removed = await postJson(base, `/api/projects/${archiveFixture.id}?permanent=true`, { version }, archiveCookie, "DELETE");
    assert.equal(removed.status, 200, "Clean up browser archive fixture");
  }
  const resolved = resolve(directory);
  assert.equal(dirname(resolved).toLowerCase(), resolve(tmpdir()).toLowerCase());
  assert.ok(basename(resolved).startsWith("dpupkp-csp-browser-"));
  await rm(resolved, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
