/**
 * Skrip inisialisasi basis data khusus untuk lingkungan pengujian otomatis (CI/CD).
 * Mengisi akun dan 15 proyek contoh pada skema PostgreSQL yang sudah dimigrasikan agar
 * seluruh uji integrasi keamanan dan paginasi (npm test) lulus 100%.
 */

import pg from "pg";
import bcrypt from "bcryptjs";
import { PROJECTS, USERS, DEFAULT_ADMIN_PASSWORD, DEFAULT_USER_PASSWORD } from "./seed-data.mjs";

const { Client } = pg;
const databaseUrl =
  process.env.MIGRATION_DATABASE_URL;
if (!databaseUrl || !/^\/dpupkp_(test|demo)$/.test(new URL(databaseUrl).pathname)) {
  throw new Error("Seed demo hanya untuk MIGRATION_DATABASE_URL yang menunjuk dpupkp_test atau dpupkp_demo.");
}

async function seedCI() {
  console.log("\n=== Inisialisasi database PostgreSQL demo/CI ===");

  const client = new Client({ connectionString: databaseUrl });

  try {
    await client.connect();
    console.log("[OK] Terhubung ke database PostgreSQL CI.");

    await client.query("BEGIN");
    const adminHash = await bcrypt.hash(DEFAULT_ADMIN_PASSWORD, 10);
    const staffHash = await bcrypt.hash(DEFAULT_USER_PASSWORD, 10);
    for (const user of USERS) {
      await client.query(
        `INSERT INTO users (id, name, username, password, role_id, division_id)
         VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (id) DO NOTHING`,
        [user.id, user.name, user.username, user.role_id === 1 ? adminHash : staffHash, user.role_id, user.division_id],
      );
    }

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

    await client.query(`
      SELECT setval('users_id_seq', GREATEST((SELECT max(id) FROM users), (SELECT last_value FROM users_id_seq)));
      SELECT setval('project_data_id_seq', GREATEST((SELECT max(id) FROM project_data), (SELECT last_value FROM project_data_id_seq)));
    `);
    await client.query("COMMIT");
    console.log(`[OK] 15 data proyek pengujian berhasil diisikan ke project_data.`);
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
