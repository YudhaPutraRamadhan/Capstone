import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import bcrypt from "bcryptjs";
import {
  ROLES,
  DIVISIONS,
  USERS,
  PROJECTS,
  DEFAULT_USER_PASSWORD,
  DEFAULT_ADMIN_PASSWORD,
} from "./seed-data.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outputFile = path.join(__dirname, "supabase-schema.sql");

const SALT_ROUNDS = 10;
const adminHash = bcrypt.hashSync(DEFAULT_ADMIN_PASSWORD, SALT_ROUNDS);
const userHash = bcrypt.hashSync(DEFAULT_USER_PASSWORD, SALT_ROUNDS);

function escapeSql(str) {
  if (str === null || str === undefined) return "NULL";
  return `'${String(str).replace(/'/g, "''")}'`;
}

let sql = `-- =============================================================================
-- SKEMA BASIS DATA POSTGRESQL (SUPABASE)
-- Sistem Digitalisasi Pengelolaan Dokumen & Arsip Proyek Strategis (RBAC)
-- Dinas Pekerjaan Umum Perumahan dan Kawasan Permukiman (DPUPKP) Kota Yogyakarta
--
-- Cara penggunaan di Supabase:
-- 1. Buka Dashboard Supabase Anda (https://supabase.com/dashboard)
-- 2. Masuk ke proyek Anda -> Buka menu "SQL Editor" (ikon di sebelah kiri)
-- 3. Salin dan tempel (paste) seluruh isi berkas ini ke dalam SQL Editor
-- 4. Klik tombol "RUN" di pojok kanan bawah
-- =============================================================================

-- Bersihkan tabel lama jika sudah ada (urut dependensi)
DROP TABLE IF EXISTS site_access_logs CASCADE;
DROP TABLE IF EXISTS feedbacks CASCADE;
DROP TABLE IF EXISTS project_data CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS divisions CASCADE;
DROP TABLE IF EXISTS roles CASCADE;

-- -----------------------------------------------------------------------------
-- 1. Tabel Peran Pengguna (roles)
-- -----------------------------------------------------------------------------
CREATE TABLE roles (
    id SERIAL PRIMARY KEY,
    role_name VARCHAR(100) NOT NULL UNIQUE
);

-- -----------------------------------------------------------------------------
-- 2. Tabel Divisi / Unit Kerja DPUPKP (divisions)
-- -----------------------------------------------------------------------------
CREATE TABLE divisions (
    id SERIAL PRIMARY KEY,
    division_name VARCHAR(255) NOT NULL,
    type VARCHAR(50) NOT NULL,
    code VARCHAR(50) NOT NULL UNIQUE
);

-- -----------------------------------------------------------------------------
-- 3. Tabel Pengguna Sistem (users)
-- -----------------------------------------------------------------------------
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    username VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    identity_type VARCHAR(10) NOT NULL DEFAULT 'NIP',
    role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
    division_id INTEGER REFERENCES divisions(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- -----------------------------------------------------------------------------
-- 4. Tabel Arsip Proyek Strategis (project_data)
-- -----------------------------------------------------------------------------
CREATE TABLE project_data (
    id BIGSERIAL PRIMARY KEY,
    kode_arsip VARCHAR(100) NOT NULL UNIQUE,
    tahun INTEGER NOT NULL,
    division_id INTEGER NOT NULL REFERENCES divisions(id) ON DELETE RESTRICT,
    program VARCHAR(255) NOT NULL,
    kegiatan VARCHAR(255) NOT NULL,
    sub_kegiatan VARCHAR(255) NOT NULL,
    lokasi VARCHAR(255) NOT NULL,
    nilai_proyek BIGINT NOT NULL,
    nama_proyek VARCHAR(255) NOT NULL,
    deskripsi_singkat TEXT,
    file_spk VARCHAR(500),
    file_spmk VARCHAR(500),
    file_ba VARCHAR(500),
    file_spektek VARCHAR(500),
    file_rab VARCHAR(500),
    file_asb_drawing VARCHAR(500),
    uploaded_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    uploaded_by INTEGER REFERENCES users(id) ON DELETE SET NULL
);

-- -----------------------------------------------------------------------------
-- 5. Tabel Kritik, Saran & Aspirasi Publik (feedbacks)
-- -----------------------------------------------------------------------------
CREATE TABLE feedbacks (
    id BIGSERIAL PRIMARY KEY,
    nama_pengirim VARCHAR(150),
    kontak_pengirim VARCHAR(150),
    kategori VARCHAR(100) NOT NULL DEFAULT 'Umum',
    pesan TEXT NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'baru', -- 'baru', 'dibaca', 'ditindaklanjuti'
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ
);

-- -----------------------------------------------------------------------------
-- 6. Tabel Log Kunjungan / Statistik Akses Tahunan (site_access_logs)
-- -----------------------------------------------------------------------------
CREATE TABLE site_access_logs (
    id BIGSERIAL PRIMARY KEY,
    path VARCHAR(255) NOT NULL,
    ip_hash VARCHAR(64),
    user_agent TEXT,
    visited_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL
);

-- -----------------------------------------------------------------------------
-- Indeks untuk Optimasi Performa Kueri
-- -----------------------------------------------------------------------------
CREATE INDEX idx_project_data_division ON project_data(division_id);
CREATE INDEX idx_project_data_tahun ON project_data(tahun);
CREATE INDEX idx_project_data_kode_arsip ON project_data(kode_arsip);
CREATE INDEX idx_site_access_logs_visited_at ON site_access_logs(visited_at);
CREATE INDEX idx_feedbacks_created_at ON feedbacks(created_at);
CREATE INDEX idx_feedbacks_status ON feedbacks(status);

-- =============================================================================
-- DATA AWAL SISTEM (SEED DATA)
-- =============================================================================

`;

// Roles
sql += `-- Inisialisasi Peran (Roles)\n`;
for (const r of ROLES) {
  sql += `INSERT INTO roles (id, role_name) VALUES (${r.id}, ${escapeSql(r.role_name)});\n`;
}

// Divisions
sql += `\n-- Inisialisasi Divisi / Bidang / UPT\n`;
for (const d of DIVISIONS) {
  sql += `INSERT INTO divisions (id, division_name, type, code) VALUES (${d.id}, ${escapeSql(d.division_name)}, ${escapeSql(d.type)}, ${escapeSql(d.code)});\n`;
}

// Users
sql += `\n-- Inisialisasi Pengguna (1 Super Admin + 9 User Biasa per Divisi)\n`;
sql += `-- Kata sandi Super Admin: "${DEFAULT_ADMIN_PASSWORD}" | User Biasa: "${DEFAULT_USER_PASSWORD}" (disimpan ter-hash bcrypt)\n`;
for (const u of USERS) {
  const hash = u.role_id === 1 ? adminHash : userHash;
  const divVal = u.division_id === null ? "NULL" : u.division_id;
  sql += `INSERT INTO users (id, name, username, password, role_id, division_id) VALUES (${u.id}, ${escapeSql(u.name)}, ${escapeSql(u.username)}, ${escapeSql(hash)}, ${u.role_id}, ${divVal});\n`;
}

// Projects
sql += `\n-- Inisialisasi 12 Arsip Proyek Strategis DPUPKP\n`;
for (const p of PROJECTS) {
  sql += `INSERT INTO project_data (
    id, kode_arsip, tahun, division_id, program, kegiatan, sub_kegiatan, lokasi,
    nilai_proyek, nama_proyek, deskripsi_singkat,
    file_spk, file_spmk, file_ba, file_spektek, file_rab, file_asb_drawing,
    uploaded_at, uploaded_by
) VALUES (
    ${p.id},
    ${escapeSql(p.kode_arsip)},
    ${p.tahun},
    ${p.division_id},
    ${escapeSql(p.program)},
    ${escapeSql(p.kegiatan)},
    ${escapeSql(p.sub_kegiatan)},
    ${escapeSql(p.lokasi)},
    ${p.nilai_proyek},
    ${escapeSql(p.nama_proyek)},
    ${escapeSql(p.deskripsi_singkat)},
    ${escapeSql(p.file_spk)},
    ${escapeSql(p.file_spmk)},
    ${escapeSql(p.file_ba)},
    ${escapeSql(p.file_spektek)},
    ${escapeSql(p.file_rab)},
    ${escapeSql(p.file_asb_drawing)},
    ${escapeSql(p.uploaded_at)},
    ${p.uploaded_by}
);\n`;
}

// Initial Feedbacks
sql += `\n-- Inisialisasi Contoh Aspirasi / Kritik & Saran Masyarakat\n`;
sql += `INSERT INTO feedbacks (nama_pengirim, kontak_pengirim, kategori, pesan, status, created_at) VALUES
('Rizky Ramadhan', 'rizky.rmd@gmail.com', 'Infrastruktur Jalan', 'Mohon perhatian untuk perbaikan permukaan aspal di sekitar simpang Galeria Mall, sering tergenang saat hujan lebat.', 'baru', NOW() - INTERVAL '2 days'),
('Warga Kelurahan Terban', '081234567890', 'Drainase & Sanitasi', 'Terima kasih atas penataan drainase di wilayah RW 01 Terban, saat ini aliran air lancar dan tidak meluap.', 'dibaca', NOW() - INTERVAL '5 days'),
('Bambang Sutrisno', 'bambang.st@jogja.id', 'Pelayanan Sistem', 'Aplikasi pengarsipan digital ini sangat membantu transparansi proyek kota Yogyakarta. Tampilan modern dan mudah dipahami.', 'ditindaklanjuti', NOW() - INTERVAL '10 days');\n`;

// Initial Access Logs (simulate 12-month traffic)
sql += `\n-- Inisialisasi Contoh Log Kunjungan (Distribusi 12 Bulan untuk Statistik Akses Tahunan)\n`;
sql += `DO $$
DECLARE
    month_offset INT;
    i INT;
    simulated_date TIMESTAMPTZ;
BEGIN
    FOR month_offset IN 0..11 LOOP
        FOR i IN 1..35 LOOP
            simulated_date := NOW() - (month_offset || ' months')::INTERVAL - (i || ' days')::INTERVAL;
            INSERT INTO site_access_logs (path, ip_hash, user_agent, visited_at)
            VALUES (
                CASE WHEN (i % 3 = 0) THEN '/dashboard' ELSE '/' END,
                md5('visitor_' || (i % 15) || '_' || month_offset),
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                simulated_date
            );
        END LOOP;
    END LOOP;
END $$;\n`;

// Synchronize SERIAL sequences
sql += `\n-- Sinkronisasi Sequence ID agar penambahan data baru otomatis dimulai dari ID tertinggi\n`;
sql += `SELECT setval('roles_id_seq', (SELECT MAX(id) FROM roles));\n`;
sql += `SELECT setval('divisions_id_seq', (SELECT MAX(id) FROM divisions));\n`;
sql += `SELECT setval('users_id_seq', (SELECT MAX(id) FROM users));\n`;
sql += `SELECT setval('project_data_id_seq', (SELECT MAX(id) FROM project_data));\n`;
sql += `SELECT setval('feedbacks_id_seq', (SELECT COALESCE(MAX(id), 1) FROM feedbacks));\n`;
sql += `SELECT setval('site_access_logs_id_seq', (SELECT COALESCE(MAX(id), 1) FROM site_access_logs));\n`;

fs.writeFileSync(outputFile, sql, "utf8");
console.log(`[OK] Supabase schema file generated at: ${outputFile}`);
