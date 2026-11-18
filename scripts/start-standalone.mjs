import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";

const root = fileURLToPath(new URL("../", import.meta.url));
nextEnv.loadEnvConfig(root, false);
process.env.HOSTNAME = process.env.HOSTNAME?.trim() || "127.0.0.1";

// The generated server changes its working directory to .next/standalone.
process.env.UPLOAD_DIR = resolve(root, process.env.UPLOAD_DIR?.trim() || "data/uploads");

await import(new URL("../.next/standalone/server.js", import.meta.url));
