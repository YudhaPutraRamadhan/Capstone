import { copyFile, cp, mkdtemp, readdir, realpath, rename, rm, rmdir, unlink } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const standalone = resolve(root, ".next/standalone");

// Next.js can copy these files automatically. Supply secrets at runtime instead.
await rm(resolve(standalone, ".env"), { force: true });
await rm(resolve(standalone, ".env.production"), { force: true });

await cp(resolve(root, "public"), resolve(standalone, "public"), { recursive: true });
await cp(resolve(root, ".next/static"), resolve(standalone, ".next/static"), { recursive: true });
await copyFile(resolve(root, "src/app/fonts/OFL.txt"), resolve(standalone, "GEIST-OFL.txt"));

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
