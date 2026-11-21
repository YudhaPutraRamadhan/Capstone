import { copyFile, cp, mkdtemp, readFile, readdir, realpath, rename, rm, rmdir, unlink, writeFile } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const standalone = resolve(root, ".next/standalone");

// Next.js can copy these files automatically. Supply secrets at runtime instead.
for (const name of await readdir(standalone)) {
  if (name === ".env" || name.startsWith(".env.")) await rm(resolve(standalone, name), { force: true });
}

await cp(resolve(root, "public"), resolve(standalone, "public"), { recursive: true });
await cp(resolve(root, ".next/static"), resolve(standalone, ".next/static"), { recursive: true });
await copyFile(resolve(root, "src/app/fonts/OFL.txt"), resolve(standalone, "GEIST-OFL.txt"));

// Validate the runtime secret before the generated Next.js server listens.
await copyFile(resolve(root, "src/lib/sessionSecret.cjs"), resolve(standalone, "session-secret.cjs"));
await copyFile(resolve(root, "src/lib/structured-log.cjs"), resolve(standalone, "structured-log.cjs"));
const entry = resolve(standalone, "server.js");
const launcher = 'require("./session-secret.cjs").requireSessionSecret();\nrequire("./structured-log.cjs").installConsoleLogger();\nrequire("./next-server.js");\n';
const previousLauncher = await readFile(entry, "utf8");
if (previousLauncher !== launcher) {
  if (!previousLauncher.includes('require("./next-server.js")')) await rename(entry, resolve(standalone, "next-server.js"));
  await writeFile(entry, launcher);
}

// Windows may emit absolute junctions for external packages. Use local copies
// so those packages still resolve after the standalone folder is moved.
if (process.platform === "win32") {
  const aliases = resolve(standalone, ".next/node_modules");
  const entries = await readdir(aliases, { withFileTypes: true }).catch((error) => {
    if (error.code === "ENOENT") return [];
    throw error;
  });

  for (const entry of entries) {
    if (!entry.isSymbolicLink()) continue;

    const alias = resolve(aliases, entry.name);
    const target = await realpath(alias);
    const localTarget = relative(standalone, target);
    if (!localTarget || localTarget === ".." || localTarget.startsWith(`..${sep}`) || isAbsolute(localTarget)) {
      throw new Error(`Dependency alias points outside the standalone folder: ${entry.name}`);
    }

    const staging = await mkdtemp(resolve(aliases, ".portable-"));
    const copy = resolve(staging, "package");
    await cp(target, copy, { recursive: true });
    await unlink(alias);
    await rename(copy, alias);
    await rmdir(staging);
  }
}
