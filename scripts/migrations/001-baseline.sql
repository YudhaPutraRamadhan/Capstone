-- Create the application schema or adopt an existing PostgreSQL restore.
CREATE TEMP TABLE archive_baseline_state ON COMMIT DROP AS
SELECT to_regclass('public.roles') IS NULL AS fresh;

CREATE TABLE IF NOT EXISTS roles (
    id SERIAL PRIMARY KEY,
    role_name VARCHAR(100) NOT NULL UNIQUE
);

-- -----------------------------------------------------------------------------
-- 2. Tabel Divisi / Unit Kerja DPUPKP (divisions)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS divisions (
    id SERIAL PRIMARY KEY,
    division_name VARCHAR(255) NOT NULL,
    type VARCHAR(50) NOT NULL,
    code VARCHAR(50) NOT NULL UNIQUE
);

-- -----------------------------------------------------------------------------
-- 3. Tabel Pengguna Sistem (users)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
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
CREATE TABLE IF NOT EXISTS project_data (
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
CREATE TABLE IF NOT EXISTS feedbacks (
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
CREATE TABLE IF NOT EXISTS site_access_logs (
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
CREATE TABLE IF NOT EXISTS guest_books (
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
CREATE TABLE IF NOT EXISTS activity_logs (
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
ALTER TABLE users ADD COLUMN IF NOT EXISTS identity_type VARCHAR(10) NOT NULL DEFAULT 'NIP';
ALTER TABLE project_data ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE project_data ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
ALTER TABLE project_data ADD COLUMN IF NOT EXISTS deleted_by INTEGER REFERENCES users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_project_data_division ON project_data(division_id);
CREATE INDEX IF NOT EXISTS idx_project_data_tahun ON project_data(tahun);
CREATE INDEX IF NOT EXISTS idx_project_data_kode_arsip ON project_data(kode_arsip);
CREATE INDEX IF NOT EXISTS idx_project_data_is_deleted ON project_data(is_deleted);
CREATE INDEX IF NOT EXISTS idx_site_access_logs_visited_at ON site_access_logs(visited_at);
CREATE INDEX IF NOT EXISTS idx_guest_books_created_at ON guest_books(created_at);
CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at ON activity_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_feedbacks_created_at ON feedbacks(created_at);
CREATE INDEX IF NOT EXISTS idx_feedbacks_status ON feedbacks(status);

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
INSERT INTO roles (id, role_name) SELECT * FROM (VALUES (1, 'Super Admin')) AS new_rows
WHERE (SELECT fresh FROM archive_baseline_state) ON CONFLICT DO NOTHING;
INSERT INTO roles (id, role_name) SELECT * FROM (VALUES (2, 'User Biasa')) AS new_rows
WHERE (SELECT fresh FROM archive_baseline_state) ON CONFLICT DO NOTHING;
INSERT INTO roles (id, role_name) SELECT * FROM (VALUES (3, 'Pengguna Eksternal')) AS new_rows
WHERE (SELECT fresh FROM archive_baseline_state) ON CONFLICT DO NOTHING;

-- Inisialisasi Divisi / Bidang / UPT
INSERT INTO divisions (id, division_name, type, code) SELECT * FROM (VALUES (1, 'Bidang Bina Marga (Jalan & Jembatan)', 'Bidang', 'BM')) AS new_rows
WHERE (SELECT fresh FROM archive_baseline_state) ON CONFLICT DO NOTHING;
INSERT INTO divisions (id, division_name, type, code) SELECT * FROM (VALUES (2, 'Bidang Sumber Daya Air & Drainase', 'Bidang', 'SDA')) AS new_rows
WHERE (SELECT fresh FROM archive_baseline_state) ON CONFLICT DO NOTHING;
INSERT INTO divisions (id, division_name, type, code) SELECT * FROM (VALUES (3, 'Bidang Perumahan & Kawasan Permukiman', 'Bidang', 'PKP')) AS new_rows
WHERE (SELECT fresh FROM archive_baseline_state) ON CONFLICT DO NOTHING;
INSERT INTO divisions (id, division_name, type, code) SELECT * FROM (VALUES (4, 'Bidang Penataan Bangunan & Gedung Daerah', 'Bidang', 'PB')) AS new_rows
WHERE (SELECT fresh FROM archive_baseline_state) ON CONFLICT DO NOTHING;
INSERT INTO divisions (id, division_name, type, code) SELECT * FROM (VALUES (5, 'Bidang Pengawasan & Regulasi Jasa Konstruksi', 'Bidang', 'WAS')) AS new_rows
WHERE (SELECT fresh FROM archive_baseline_state) ON CONFLICT DO NOTHING;
INSERT INTO divisions (id, division_name, type, code) SELECT * FROM (VALUES (6, 'UPT Pengelolaan Air Limbah (PAL)', 'UPT', 'UPT-PAL')) AS new_rows
WHERE (SELECT fresh FROM archive_baseline_state) ON CONFLICT DO NOTHING;
INSERT INTO divisions (id, division_name, type, code) SELECT * FROM (VALUES (7, 'UPT Penerangan Jalan Umum (PJU)', 'UPT', 'UPT-PJU')) AS new_rows
WHERE (SELECT fresh FROM archive_baseline_state) ON CONFLICT DO NOTHING;
INSERT INTO divisions (id, division_name, type, code) SELECT * FROM (VALUES (8, 'UPT Rumah Susun Sederhana Sewa (Rusunawa)', 'UPT', 'UPT-RUSUN')) AS new_rows
WHERE (SELECT fresh FROM archive_baseline_state) ON CONFLICT DO NOTHING;
INSERT INTO divisions (id, division_name, type, code) SELECT * FROM (VALUES (9, 'Sekretariat DPUPKP Kota Yogyakarta', 'Sekretariat', 'SEKRETARIAT')) AS new_rows
WHERE (SELECT fresh FROM archive_baseline_state) ON CONFLICT DO NOTHING;

SELECT setval(pg_get_serial_sequence('roles', 'id'), GREATEST((SELECT max(id) FROM roles), (SELECT last_value FROM roles_id_seq)));
SELECT setval(pg_get_serial_sequence('divisions', 'id'), GREATEST((SELECT max(id) FROM divisions), (SELECT last_value FROM divisions_id_seq)));
