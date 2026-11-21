import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { cp, mkdir, readdir, readFile, writeFile, lstat } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolve, join, relative, isAbsolute } from "node:path";
const project = fileURLToPath(new URL("../../", import.meta.url));
const forbidden = (entry) => /^(\.env(?:\..*)?|(?:runtime|migration|retention)\.env|pg_service\.conf)$/i.test(entry.name)
  || (entry.isFile() && /^\.?pgpass(?:\.(?:conf|txt|json))?$/i.test(entry.name));

export async function digest(path) { const hash = createHash("sha256"); for await (const bytes of createReadStream(path)) hash.update(bytes); return hash.digest("hex"); }
async function inventory(root, directory = root) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name); const name = relative(root, path).replaceAll("\\", "/");
    if (entry.isSymbolicLink()) throw new Error(`Paket tidak boleh memiliki symlink/junction: ${name}`);
    if (forbidden(entry)) throw new Error("Berkas konfigurasi secret tidak boleh masuk paket.");
    if (name === "release.json" || name === ".next/cache" || name.startsWith(".next/cache/")) continue;
    if (entry.isDirectory()) files.push(...await inventory(root, path));
    else if (entry.isFile()) files.push({ name, size: (await lstat(path)).size, sha256: await digest(path) });
    else throw new Error("Entri paket tidak didukung.");
  }
  return files.sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
}

export async function packageRelease(output, { development = false } = {}) {
  if (!output || !isAbsolute(output)) throw new Error("Output rilis harus folder absolut baru.");
  const source = resolve(project, ".next/standalone"); const target = resolve(output);
  const rel = relative(source, target);
  if (!rel || (!isAbsolute(rel) && !rel.startsWith(".."))) throw new Error("Output harus terpisah dari standalone.");
  try { await lstat(target); throw new Error("Output rilis sudah ada."); } catch (error) { if (error.code !== "ENOENT") throw error; }
  const revision = execFileSync("git", ["-c", "core.fsmonitor=false", "rev-parse", "HEAD"], { cwd: project, encoding: "utf8", windowsHide: true }).trim();
  const dirty = execFileSync("git", ["-c", "core.fsmonitor=false", "status", "--porcelain"], { cwd: project, encoding: "utf8", windowsHide: true }).trim() !== "";
  if (dirty && !development) throw new Error("Rilis produksi memerlukan checkout bersih dan sudah di-commit.");
  const builtSource = JSON.parse(await readFile(join(source, "build-source.json"), "utf8"));
  if (builtSource.version !== 1 || (!development && (builtSource.dirty || builtSource.revision !== revision))) throw new Error("Build harus diulang dari revisi bersih yang akan dirilis.");
  await readFile(join(source, ".next/BUILD_ID"));
  await inventory(source);
  await mkdir(target, { recursive: true, mode: 0o700 });
  await cp(source, target, { recursive: true, filter: (path) => {
    const name = relative(source, path).replaceAll("\\", "/");
    return name !== ".next/cache" && !name.startsWith(".next/cache/");
  } });
  const scripts = ["migrate-db.mjs", "archive-backup.mjs", "run-scheduled-backup.mjs", "run-retention.mjs", "monitor-host.mjs", "release-tools.mjs", "release-preflight.mjs"];
  await mkdir(join(target, "ops/scripts"), { recursive: true });
  for (const name of scripts) await cp(join(project, "scripts", name), join(target, "ops/scripts", name));
  for (const name of ["lib", "migrations"]) await cp(join(project, "scripts", name), join(target, "ops/scripts", name), { recursive: true });
  await mkdir(join(target, "ops/src/lib"), { recursive: true });
  await cp(join(project, "src/lib/structured-log.cjs"), join(target, "ops/src/lib/structured-log.cjs"));
  const manifest = { version: 1, revision, development: development || dirty || builtSource.dirty, platform: process.platform, architecture: process.arch,
    nodeMajor: Number(process.versions.node.split(".")[0]), builtAt: new Date().toISOString(),
    buildId: (await readFile(join(source, ".next/BUILD_ID"), "utf8")).trim(), files: await inventory(target) };
  await writeFile(join(target, "release.json"), JSON.stringify(manifest, null, 2) + "\n", { flag: "wx" });
  if (!development && (execFileSync("git", ["-c", "core.fsmonitor=false", "status", "--porcelain"], { cwd: project, encoding: "utf8", windowsHide: true }).trim()
    || execFileSync("git", ["-c", "core.fsmonitor=false", "rev-parse", "HEAD"], { cwd: project, encoding: "utf8", windowsHide: true }).trim() !== revision)) throw new Error("Source berubah saat packaging; paket ini tidak boleh dipromosikan.");
  return { directory: target, revision, development: manifest.development, manifestSha256: await digest(join(target, "release.json")) };
}

export async function verifyRelease(directory, { allowDevelopment = false, expected = "" } = {}) {
  const root = resolve(directory); const manifestPath = join(root, "release.json");
  if (expected && await digest(manifestPath) !== expected) throw new Error("SHA-256 manifest rilis berbeda dari sumber tepercaya.");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  if (manifest.version !== 1 || !/^[a-f0-9]{40,64}$/.test(manifest.revision) || !Array.isArray(manifest.files)) throw new Error("Manifest rilis tidak valid.");
  if (manifest.development && !allowDevelopment) throw new Error("Paket development tidak boleh dipromosikan ke produksi.");
  if (manifest.platform !== process.platform || manifest.architecture !== process.arch || manifest.nodeMajor !== Number(process.versions.node.split(".")[0])) throw new Error("OS/arsitektur/Node paket tidak cocok.");
  const actual = await inventory(root);
  if (JSON.stringify(actual) !== JSON.stringify(manifest.files)) throw new Error("Inventaris/checksum paket rilis berbeda.");
  return { revision: manifest.revision, buildId: manifest.buildId, files: actual.length, manifestSha256: await digest(manifestPath) };
}

export async function smokeTest(address) {
  const origin = new URL(address).origin;
  const target = new URL(address);
  if (target.username || target.password || target.search || target.hash || target.pathname !== "/"
    || (target.protocol !== "https:" && !(target.protocol === "http:" && ["127.0.0.1", "localhost"].includes(target.hostname)))) throw new Error("Gunakan origin HTTPS atau loopback untuk smoke test.");
  const checks = [];
  const get = (path, options = {}) => fetch(origin + path, { signal: AbortSignal.timeout(10000), redirect: "manual", ...options });
  const health = await get("/api/health");
  if (health.status !== 200 || (await health.json()).status !== "ok") throw new Error("Smoke health app/DB gagal.");
  checks.push("health");
  const login = await get("/login");
  if (login.status !== 200 || !login.headers.get("content-security-policy")?.includes("'nonce-") || login.headers.get("x-frame-options") !== "DENY") throw new Error("Smoke halaman/header keamanan gagal.");
  const html = await login.text();
  const script = html.match(/src="([^\"]*\/_next\/static\/[^\"]+\.js[^\"]*)"/);
  if (!script || (await get(script[1].replaceAll("&amp;", "&"), { method: "HEAD" })).status !== 200) throw new Error("Smoke aset JavaScript gagal.");
  checks.push("login_page", "static_asset", "security_headers");
  if ((await get("/api/operations")).status !== 401 || (await get("/api/guest-books")).status !== 401) throw new Error("Endpoint admin terekspos.");
  if ((await get("/api/auth/logout", { method: "POST" })).status !== 403) throw new Error("Smoke CSRF gagal.");
  checks.push("admin_access", "csrf");
  return { status: "passed", at: new Date().toISOString(), checks };
}
