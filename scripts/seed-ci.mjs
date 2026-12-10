/**
 * Skrip inisialisasi basis data khusus untuk lingkungan pengujian otomatis (CI/CD).
 * Mengisi akun dan 15 proyek contoh pada skema PostgreSQL yang sudah dimigrasikan agar
 * seluruh uji integrasi keamanan dan paginasi (npm test) lulus 100%.
 */

import pg from "pg";
import bcrypt from "bcryptjs";
import { MIN_PASSWORD_LENGTH, MAX_PASSWORD_BYTES, isRetiredDemoPassword } from "../src/lib/password-policy.mjs";
import { randomBytes } from "node:crypto";
import { PROJECTS, USERS } from "./seed-data.mjs";
import { mkdir, writeFile } from "node:fs/promises";
import { basename, isAbsolute, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { fixturePdf } from "./lib/fixture-pdf.mjs";

if (process.argv[2] === "--generate-passwords") {
  const passwords = Object.fromEntries(USERS.map(({ username }) => [username, randomBytes(24).toString("base64url")]));
  console.log(JSON.stringify(passwords));
  process.exit(0);
}

const { Client } = pg;
const databaseUrl =
  process.env.MIGRATION_DATABASE_URL;
if (!databaseUrl || !/^\/dpupkp_(test|demo)$/.test(new URL(databaseUrl).pathname)) {
  throw new Error("Seed demo hanya untuk MIGRATION_DATABASE_URL yang menunjuk dpupkp_test atau dpupkp_demo.");
}

let passwords;
try {
  passwords = JSON.parse(process.env.SEED_PASSWORDS_JSON ?? "");
} catch {
  throw new Error("Tetapkan SEED_PASSWORDS_JSON dengan kata sandi sementara untuk tiap akun fixture.");
}
const configuredPasswords = USERS.map(({ username }) => passwords?.[username]);
if (
  configuredPasswords.some((password) => typeof password !== "string" || password.trim().length < MIN_PASSWORD_LENGTH || bcrypt.truncates(password) || isRetiredDemoPassword(password)) ||
  new Set(configuredPasswords).size !== USERS.length
) {
  throw new Error(`Gunakan kata sandi sementara baru yang unik untuk setiap akun fixture (minimal ${MIN_PASSWORD_LENGTH} karakter dan maksimal ${MAX_PASSWORD_BYTES} byte); kata sandi demo lama sudah tidak berlaku.`);
}

async function seedCI() {
  const directory = process.env.UPLOAD_DIR;
  const root = fileURLToPath(new URL("../", import.meta.url));
  const relativeUpload = directory ? relative(root, directory) : "";
  if (!directory || !isAbsolute(directory) || !(relativeUpload === ".." || relativeUpload.startsWith(".." + sep) || isAbsolute(relativeUpload))) throw new Error("Seed dokumen memerlukan UPLOAD_DIR fixture absolut di luar repository.");
  console.log("\n=== Inisialisasi database PostgreSQL demo/CI ===");

  const client = new Client({ connectionString: databaseUrl });

  try {
    await client.connect();
    console.log("[OK] Terhubung ke database PostgreSQL CI.");

    await client.query("BEGIN");
    for (const user of USERS) {
      const passwordHash = await bcrypt.hash(passwords[user.username], 10);
      await client.query(
        `INSERT INTO users (id, name, username, password, role_id, division_id, must_change_password)
         VALUES ($1, $2, $3, $4, $5, $6, TRUE) ON CONFLICT (id) DO NOTHING`,
        [user.id, user.name, user.username, passwordHash, user.role_id, user.division_id],
      );
    }

    for (const p of PROJECTS) {
      await client.query(
        `INSERT INTO project_data (
          id, kode_arsip, tahun, division_id, program, kegiatan, sub_kegiatan,
          lokasi, nilai_proyek, nama_proyek, deskripsi_singkat, file_spk,
          file_spmk, file_ba, file_spektek, file_rab, file_asb_drawing,
          uploaded_at, uploaded_by, kode_klasifikasi_arsip, is_deleted
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, FALSE)
        ON CONFLICT (id) DO UPDATE SET
          nama_proyek = EXCLUDED.nama_proyek,
          is_deleted = FALSE`,
        [
          p.id,
          p.kode_arsip,
          p.tahun,
          p.division_id,
          p.program,
          p.kegiatan,
          p.sub_kegiatan,
          p.lokasi,
          p.nilai_proyek,
          p.nama_proyek,
          p.deskripsi_singkat,
          p.file_spk,
          p.file_spmk,
          p.file_ba,
          p.file_spektek,
          p.file_rab,
          p.file_asb_drawing,
          p.uploaded_at,
          p.uploaded_by,
          p.kode_klasifikasi_arsip ?? null,
        ]
      );
    }

    await client.query(`
      SELECT setval('users_id_seq', GREATEST((SELECT max(id) FROM users), (SELECT last_value FROM users_id_seq)));
      SELECT setval('project_data_id_seq', GREATEST((SELECT max(id) FROM project_data), (SELECT last_value FROM project_data_id_seq)));
    `);
    await client.query("COMMIT");
    await mkdir(directory, { recursive: true });
    for (const name of new Set(PROJECTS.flatMap((project) => Object.entries(project)
      .filter(([key, value]) => key.startsWith("file_") && typeof value === "string" && value.endsWith(".pdf"))
      .map(([, value]) => basename(value))))) {
      await writeFile(join(directory, name), fixturePdf(), { flag: "wx" }).catch((error) => { if (error.code !== "EEXIST") throw error; });
    }
    console.log(`[OK] 15 data proyek dan berkas PDF fixture fisik siap.`);
    console.log("[SUKSES] Database CI siap digunakan untuk pengujian otomatis!\n");
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("[ERROR] Gagal inisialisasi database CI:", err);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

seedCI();
