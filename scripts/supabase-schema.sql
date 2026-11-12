-- =============================================================================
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
DROP TABLE IF EXISTS activity_logs CASCADE;
DROP TABLE IF EXISTS guest_books CASCADE;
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
    uploaded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_at TIMESTAMPTZ,
    deleted_by INTEGER REFERENCES users(id) ON DELETE SET NULL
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
-- 7. Tabel Buku Tamu Digital Publik (guest_books)
-- Mencatat identitas tamu umum sebelum mengakses katalog arsip digital
-- -----------------------------------------------------------------------------
CREATE TABLE guest_books (
    id SERIAL PRIMARY KEY,
    nama VARCHAR(150) NOT NULL,
    alamat TEXT NOT NULL,
    no_telp VARCHAR(50) NOT NULL,
    keperluan TEXT,
    ip_address VARCHAR(50),
    user_agent TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- -----------------------------------------------------------------------------
-- 8. Tabel Log Aktivitas / Audit Trail (activity_logs)
-- -----------------------------------------------------------------------------
CREATE TABLE activity_logs (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    user_name VARCHAR(150) NOT NULL,
    user_role VARCHAR(100) NOT NULL,
    division_name VARCHAR(150),
    action VARCHAR(50) NOT NULL,
    entity_type VARCHAR(50) NOT NULL,
    entity_id VARCHAR(100),
    description TEXT NOT NULL,
    ip_address VARCHAR(50),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- -----------------------------------------------------------------------------
-- -----------------------------------------------------------------------------
CREATE INDEX idx_project_data_division ON project_data(division_id);
CREATE INDEX idx_project_data_tahun ON project_data(tahun);
CREATE INDEX idx_project_data_kode_arsip ON project_data(kode_arsip);
CREATE INDEX idx_project_data_is_deleted ON project_data(is_deleted);
CREATE INDEX idx_site_access_logs_visited_at ON site_access_logs(visited_at);
CREATE INDEX idx_guest_books_created_at ON guest_books(created_at);
CREATE INDEX idx_activity_logs_created_at ON activity_logs(created_at);
CREATE INDEX idx_feedbacks_created_at ON feedbacks(created_at);
CREATE INDEX idx_feedbacks_status ON feedbacks(status);

-- -----------------------------------------------------------------------------
-- Keamanan: Row Level Security (RLS)
-- Mengaktifkan RLS agar tabel tidak terekspos secara publik melalui PostgREST API
-- -----------------------------------------------------------------------------
ALTER TABLE roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE divisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE feedbacks ENABLE ROW LEVEL SECURITY;
ALTER TABLE site_access_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE guest_books ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;

-- =============================================================================
-- DATA AWAL SISTEM (SEED DATA)
-- =============================================================================

-- Inisialisasi Peran (Roles)
INSERT INTO roles (id, role_name) VALUES (1, 'Super Admin');
INSERT INTO roles (id, role_name) VALUES (2, 'User Biasa');
INSERT INTO roles (id, role_name) VALUES (3, 'Pengguna Eksternal');

-- Inisialisasi Divisi / Bidang / UPT
INSERT INTO divisions (id, division_name, type, code) VALUES (1, 'Bidang Bina Marga (Jalan & Jembatan)', 'Bidang', 'BM');
INSERT INTO divisions (id, division_name, type, code) VALUES (2, 'Bidang Sumber Daya Air & Drainase', 'Bidang', 'SDA');
INSERT INTO divisions (id, division_name, type, code) VALUES (3, 'Bidang Perumahan & Kawasan Permukiman', 'Bidang', 'PKP');
INSERT INTO divisions (id, division_name, type, code) VALUES (4, 'Bidang Penataan Bangunan & Gedung Daerah', 'Bidang', 'PB');
INSERT INTO divisions (id, division_name, type, code) VALUES (5, 'Bidang Pengawasan & Regulasi Jasa Konstruksi', 'Bidang', 'WAS');
INSERT INTO divisions (id, division_name, type, code) VALUES (6, 'UPT Pengelolaan Air Limbah (PAL)', 'UPT', 'UPT-PAL');
INSERT INTO divisions (id, division_name, type, code) VALUES (7, 'UPT Penerangan Jalan Umum (PJU)', 'UPT', 'UPT-PJU');
INSERT INTO divisions (id, division_name, type, code) VALUES (8, 'UPT Rumah Susun Sederhana Sewa (Rusunawa)', 'UPT', 'UPT-RUSUN');
INSERT INTO divisions (id, division_name, type, code) VALUES (9, 'Sekretariat DPUPKP Kota Yogyakarta', 'Sekretariat', 'SEKRETARIAT');

-- Inisialisasi Pengguna (1 Super Admin + 9 User Biasa per Divisi)
-- Kata sandi Super Admin: "admin123" | User Biasa: "user123" (disimpan ter-hash bcrypt)
INSERT INTO users (id, name, username, password, role_id, division_id) VALUES (1, 'Budi Santoso, S.T., M.Eng (Super Admin)', 'superadmin', '$2b$10$kWqlzbayxIXjqraSy.uKR.XA.MvY7RPzSVabNCTiD.XfoOExO2EK6', 1, NULL);
INSERT INTO users (id, name, username, password, role_id, division_id) VALUES (2, 'Ir. Hendra Wijaya (Bina Marga)', 'bidang_binamarga', '$2b$10$9Ec7GFmh5PQIW5mEfWTChulYN5pVz/CyVj/9b8MR5.s0nXV/tbVCS', 2, 1);
INSERT INTO users (id, name, username, password, role_id, division_id) VALUES (3, 'Agus Prasetyo, S.T. (Sumber Daya Air)', 'bidang_sda', '$2b$10$9Ec7GFmh5PQIW5mEfWTChulYN5pVz/CyVj/9b8MR5.s0nXV/tbVCS', 2, 2);
INSERT INTO users (id, name, username, password, role_id, division_id) VALUES (4, 'Dewi Lestari, S.T. (Perumahan & PKP)', 'bidang_pkp', '$2b$10$9Ec7GFmh5PQIW5mEfWTChulYN5pVz/CyVj/9b8MR5.s0nXV/tbVCS', 2, 3);
INSERT INTO users (id, name, username, password, role_id, division_id) VALUES (5, 'Arif Rachman, S.T. (Penataan Bangunan)', 'bidang_penataanbangunan', '$2b$10$9Ec7GFmh5PQIW5mEfWTChulYN5pVz/CyVj/9b8MR5.s0nXV/tbVCS', 2, 4);
INSERT INTO users (id, name, username, password, role_id, division_id) VALUES (6, 'Rina Maryana, S.T. (Pengawasan)', 'bidang_pengawasan', '$2b$10$9Ec7GFmh5PQIW5mEfWTChulYN5pVz/CyVj/9b8MR5.s0nXV/tbVCS', 2, 5);
INSERT INTO users (id, name, username, password, role_id, division_id) VALUES (7, 'Bambang Kusumo (UPT Air Limbah)', 'upt_pal', '$2b$10$9Ec7GFmh5PQIW5mEfWTChulYN5pVz/CyVj/9b8MR5.s0nXV/tbVCS', 2, 6);
INSERT INTO users (id, name, username, password, role_id, division_id) VALUES (8, 'Tri Wahyudi (UPT PJU Kota Yogya)', 'upt_pju', '$2b$10$9Ec7GFmh5PQIW5mEfWTChulYN5pVz/CyVj/9b8MR5.s0nXV/tbVCS', 2, 7);
INSERT INTO users (id, name, username, password, role_id, division_id) VALUES (9, 'Nur Hidayat (UPT Rusunawa Bener)', 'upt_rusunawa', '$2b$10$9Ec7GFmh5PQIW5mEfWTChulYN5pVz/CyVj/9b8MR5.s0nXV/tbVCS', 2, 8);
INSERT INTO users (id, name, username, password, role_id, division_id) VALUES (10, 'Siti Nurjanah, S.IP (Sekretariat)', 'sekretariat', '$2b$10$9Ec7GFmh5PQIW5mEfWTChulYN5pVz/CyVj/9b8MR5.s0nXV/tbVCS', 2, 9);

-- Data awal: project_data, feedbacks, dan site_access_logs dibiarkan kosong sesuai permintaan revisi.
-- Sequence ID disinkronkan dengan data yang ada.
SELECT setval('roles_id_seq', (SELECT MAX(id) FROM roles));
SELECT setval('divisions_id_seq', (SELECT MAX(id) FROM divisions));
SELECT setval('users_id_seq', (SELECT MAX(id) FROM users));
SELECT setval('project_data_id_seq', 1, false);
SELECT setval('feedbacks_id_seq', 1, false);
SELECT setval('site_access_logs_id_seq', 1, false);
SELECT setval('guest_books_id_seq', 1, false);
SELECT setval('activity_logs_id_seq', 1, false);
