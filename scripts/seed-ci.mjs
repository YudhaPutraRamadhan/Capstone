/**
 * Skrip inisialisasi basis data khusus untuk lingkungan pengujian otomatis (CI/CD).
 * Menjalankan skema PostgreSQL Supabase dan mengisi 15 proyek contoh agar
 * seluruh uji integrasi keamanan dan paginasi (npm test) lulus 100%.
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import pg from "pg";
import { PROJECTS } from "./seed-data.mjs";

const { Client } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const schemaFile = path.join(__dirname, "supabase-schema.sql");

const databaseUrl =
  process.env.DATABASE_URL ||
  "postgresql://postgres:postgrespassword@localhost:5432/dpupkp_test";

const isLocalhost =
  databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1");

async function seedCI() {
  console.log(`\n=== Inisialisasi Database CI PostgreSQL @ ${databaseUrl} ===`);

  const client = new Client({
    connectionString: databaseUrl,
    ssl: isLocalhost ? false : { rejectUnauthorized: false },
  });

  try {
    await client.connect();
    console.log("[OK] Terhubung ke database PostgreSQL CI.");

    // 1. Eksekusi skema master
    const sql = fs.readFileSync(schemaFile, "utf8");
    await client.query(sql);
    console.log("[OK] Skema master (tabel, role, divisi, akun pengguna) berhasil dibangun.");

    // 2. Data 12 Proyek Uji Paginasi & Keamanan
    for (const p of PROJECTS) {
      await client.query(
        `INSERT INTO project_data (
          id, kode_arsip, tahun, division_id, program, kegiatan, sub_kegiatan,
          lokasi, nilai_proyek, nama_proyek, deskripsi_singkat, file_spk,
          file_spmk, file_ba, file_spektek, file_rab, file_asb_drawing,
          uploaded_at, uploaded_by, is_deleted
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, FALSE)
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
        ]
      );
    }

    await client.query("SELECT setval('project_data_id_seq', (SELECT MAX(id) FROM project_data));");
    console.log(`[OK] 15 data proyek pengujian berhasil diisikan ke project_data.`);
    console.log("[SUKSES] Database CI siap digunakan untuk pengujian otomatis!\n");
  } catch (err) {
    console.error("[ERROR] Gagal inisialisasi database CI:", err);
    process.exit(1);
  } finally {
    await client.end();
  }
}

seedCI();
