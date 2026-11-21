import { execFileSync, spawnSync } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
const require = createRequire(import.meta.url);
function sourceState() {
  try {
    const git = (args) => execFileSync("git", ["-c", "core.fsmonitor=false", ...args], { cwd: root, encoding: "utf8", windowsHide: true, stdio: ["ignore", "pipe", "ignore"] }).trim();
    return { revision: git(["rev-parse", "HEAD"]), dirty: Boolean(git(["status", "--porcelain"])) };
  } catch { return { revision: null, dirty: true }; }
}
const before = sourceState();
for (const args of [[require.resolve("next/dist/bin/next"), "build"], [join(root, "scripts/prepare-standalone.mjs")]]) {
  const result = spawnSync(process.execPath, args, { cwd: root, stdio: "inherit", windowsHide: true });
  if (result.error || result.status !== 0) process.exit(result.status || 1);
}
const after = sourceState();
await writeFile(join(root, ".next/standalone/build-source.json"), JSON.stringify({ version: 1,
  revision: after.revision, dirty: before.dirty || after.dirty || before.revision !== after.revision }) + "\n");
