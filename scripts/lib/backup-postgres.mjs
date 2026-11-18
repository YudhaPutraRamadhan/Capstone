import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { isAbsolute, join } from "node:path";
import { createInterface } from "node:readline";

function executable(tool) {
  if (!process.env.PG_BIN) return tool;
  if (!isAbsolute(process.env.PG_BIN)) throw new Error("PG_BIN harus berupa path absolut.");
  return join(process.env.PG_BIN, tool + (process.platform === "win32" ? ".exe" : ""));
}

export function runPg(tool, args) {
  const result = spawnSync(executable(tool), ["--no-password", ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
    windowsHide: true,
    maxBuffer: 16 * 1024 ** 2,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${tool} gagal (exit ${result.status}).`);
  return result.stdout.trim();
}

// An idle psql connection keeps the exported snapshot and advisory locks alive.
// Closing stdin after a crash lets psql disconnect and release the locks.
export function openBackupSession() {
  const child = spawn(executable("psql"), [
    "--no-password", "--no-psqlrc", "--quiet", "--tuples-only", "--no-align",
    "--set=ON_ERROR_STOP=1",
  ], {
    stdio: ["pipe", "pipe", "inherit"],
    windowsHide: true,
    env: { ...process.env, PGAPPNAME: "dpupkp-backup", PGCONNECT_TIMEOUT: process.env.PGCONNECT_TIMEOUT || "30" },
  });
  let pending;
  let failure;
  let closing = false;
  const exited = new Promise((resolve) => child.once("close", resolve));
  function fail(error) {
    failure = error;
    pending?.reject(error);
    pending = undefined;
  }
  child.on("error", fail);
  child.stdin.on("error", fail);
  child.once("close", (code) => {
    if (!closing || code !== 0) fail(new Error(`Sesi backup PostgreSQL berakhir (exit ${code}).`));
  });
  createInterface({ input: child.stdout }).on("line", (line) => {
    if (!pending) return;
    if (line.trim() === pending.marker) {
      const { resolve, lines } = pending;
      pending = undefined;
      resolve(lines.join("\n").trim());
    } else {
      pending.lines.push(line);
    }
  });
  return {
    async query(sql) {
      if (failure) throw failure;
      if (pending) throw new Error("Query backup harus dijalankan berurutan.");
      const marker = "dpupkp_" + randomUUID().replaceAll("-", "");
      return new Promise((resolve, reject) => {
        pending = { marker, lines: [], resolve, reject };
        child.stdin.write(sql + ";\nSELECT '" + marker + "';\n");
      });
    },
    assertActive() {
      if (failure) throw failure;
    },
    async close() {
      closing = true;
      if (!child.stdin.destroyed) child.stdin.end("\\q\n");
      await exited;
    },
  };
}
