/**
 * Skrip migrasi kata sandi pengguna.
 *
 * Mengubah kata sandi yang masih tersimpan sebagai teks biasa (plaintext)
 * menjadi hash bcrypt. Skrip ini aman dijalankan berulang kali: baris yang
 * password-nya sudah berupa hash bcrypt akan dilewati.
 *
 * Cara pakai:
 *   node scripts/migrate-passwords.mjs
 */

import path from "path";
import fs from "node:fs";
import { fileURLToPath } from "url";
import Database from "better-sqlite3";
import bcrypt from "bcryptjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");
const dbPath = path.join(projectRoot, "data", "dpupkp.sqlite");

const BCRYPT_PATTERN = /^\$2[aby]\$\d{2}\$/;
const SALT_ROUNDS = 10;

function isHashed(value) {
  return typeof value === "string" && BCRYPT_PATTERN.test(value);
}

if (!fs.existsSync(dbPath)) {
  console.error(`[migrate-passwords] Basis data tidak ditemukan: ${dbPath}`);
  process.exit(1);
}

const db = new Database(dbPath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

const users = db.prepare("SELECT id, username, password FROM users ORDER BY id").all();

let migrated = 0;
let skipped = 0;

const update = db.prepare("UPDATE users SET password = ? WHERE id = ?");

for (const user of users) {
  if (isHashed(user.password)) {
    skipped += 1;
    console.log(`  [lewati] ${user.username} - sudah berupa hash bcrypt`);
    continue;
  }

  const hashed = bcrypt.hashSync(user.password, SALT_ROUNDS);
  update.run(hashed, user.id);
  migrated += 1;
  console.log(
    `  [migrasi] ${user.username} - password di-hash (bcrypt, cost ${SALT_ROUNDS})`
  );
}

db.close();

console.log(
  `\n[migrate-passwords] Selesai. ${migrated} akun di-migrasi, ${skipped} akun dilewati.`
);
console.log(
  "[migrate-passwords] Catatan: kata sandi lama masih tersedia di riwayat git."
);
