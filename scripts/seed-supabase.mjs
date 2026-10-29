/**
 * Skrip untuk menjalankan migrasi dan seeding skema ke Supabase PostgreSQL.
 *
 * Cara pakai:
 *   node scripts/seed-supabase.mjs
 *   npm run db:seed:supabase
 *
 * Memerlukan variabel DATABASE_URL di environment atau di file .env.local
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import pg from "pg";

const { Client } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const schemaFile = path.join(__dirname, "supabase-schema.sql");

// Baca .env.local jika ada
function loadEnvLocal() {
  const envPath = path.join(rootDir, ".env.local");
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, "utf8").split("\n");
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx > 0) {
        const key = trimmed.slice(0, eqIdx).trim();
        let val = trimmed.slice(eqIdx + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        if (!process.env[key]) {
          process.env[key] = val;
        }
      }
    }
  }
}

loadEnvLocal();

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  console.error(
    "\n[ERROR] DATABASE_URL belum ditemukan!\n\n" +
      "Silakan buat file `.env.local` dan masukkan connection string Supabase Anda, contoh:\n" +
      "DATABASE_URL=\"postgresql://postgres.[ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres\"\n\n" +
      "Atau salin isi file `scripts/supabase-schema.sql` dan jalankan langsung di menu SQL Editor pada Dashboard Supabase.\n"
  );
  process.exit(1);
}

async function main() {
  console.log("\n=== Menghubungkan ke Supabase PostgreSQL... ===");
  const client = new Client({
    connectionString: databaseUrl,
    ssl:
      databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1")
        ? false
        : { rejectUnauthorized: false },
  });

  try {
    await client.connect();
    console.log("[OK] Berhasil terhubung ke Supabase PostgreSQL!");

    if (!fs.existsSync(schemaFile)) {
      throw new Error(`Berkas skema tidak ditemukan di ${schemaFile}`);
    }

    const sql = fs.readFileSync(schemaFile, "utf8");
    console.log("[INFO] Menjalankan skrip skema dan data awal (seeding)...");

    await client.query(sql);

    console.log("\n[SUKSES] Seluruh tabel, indeks, dan data awal berhasil dibuat di Supabase!");
    console.log(" - Tabel: roles, divisions, users, project_data, feedbacks, site_access_logs");
    console.log(" - 10 Akun Pengguna siap digunakan:");
    console.log("   * Super Admin: username \"superadmin\", password \"admin123\"");
    console.log("   * User Biasa:  username \"bidang_binamarga\", dll, password \"user123\"\n");
  } catch (err) {
    console.error("\n[ERROR] Gagal mengeksekusi skema ke Supabase:", err.message);
    process.exit(1);
  } finally {
    await client.end();
  }
}

main();
