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

-- Inisialisasi Peran (Roles)
INSERT INTO roles (id, role_name) VALUES (1, 'Super Admin');
INSERT INTO roles (id, role_name) VALUES (2, 'User Biasa');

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

-- Inisialisasi 12 Arsip Proyek Strategis DPUPKP
INSERT INTO project_data (
    id, kode_arsip, tahun, division_id, program, kegiatan, sub_kegiatan, lokasi,
    nilai_proyek, nama_proyek, deskripsi_singkat,
    file_spk, file_spmk, file_ba, file_spektek, file_rab, file_asb_drawing,
    uploaded_at, uploaded_by
) VALUES (
    1,
    'ARS-2026-BM-001',
    2023,
    1,
    'Program Penyelenggaraan Jalan Kota',
    'Penyelenggaraan Jalan dan Jembatan',
    'Rekonstruksi dan Peningkatan Struktur Jalan Malioboro - Ahmad Yani',
    'Kawasan Malioboro, Kemantren Danurejan & Gedongtengen, Kota Yogyakarta',
    2850000000,
    'Peningkatan Struktur Aspal dan Trotoar Jalan Malioboro Tahap III',
    'Pekerjaan perkerasan aspal modifikasi, penyesuaian inlet drainase ramah difabel, dan perbaikan penutup utilitas terpadu.',
    '/docs/SPK_Malioboro_2026.pdf',
    '/docs/SPMK_Malioboro_2026.pdf',
    '/docs/BA_Malioboro_2026.pdf',
    '/docs/SPEKTEK_Malioboro_2026.pdf',
    '/docs/RAB_Malioboro_2026.xlsx',
    '/docs/ASB_Drawing_Malioboro_2026.dwg',
    '2026-02-15 09:30:00',
    2
);
INSERT INTO project_data (
    id, kode_arsip, tahun, division_id, program, kegiatan, sub_kegiatan, lokasi,
    nilai_proyek, nama_proyek, deskripsi_singkat,
    file_spk, file_spmk, file_ba, file_spektek, file_rab, file_asb_drawing,
    uploaded_at, uploaded_by
) VALUES (
    2,
    'ARS-2026-SDA-002',
    2026,
    2,
    'Program Pengelolaan Sumber Daya Air (SDA)',
    'Pengembangan dan Pengelolaan Sistem Drainase Perkotaan',
    'Pembangunan Saluran Drainase Induk Kotabaru',
    'Jl. Faridan M. Noto & Jl. Suroto, Kotabaru, Kemantren Gondokusuman',
    1650000000,
    'Pembangunan Saluran Drainase U-Ditch Tertutup Kotabaru',
    'Normalisasi dan pemasangan U-Ditch 120x120 cm guna mencegah genangan air saat curah hujan tinggi di simpang Gondokusuman.',
    '/docs/SPK_Drainase_Kotabaru.pdf',
    '/docs/SPMK_Drainase_Kotabaru.pdf',
    NULL,
    '/docs/SPEKTEK_Drainase_Kotabaru.pdf',
    '/docs/RAB_Drainase_Kotabaru.xlsx',
    NULL,
    '2026-03-01 11:20:00',
    3
);
INSERT INTO project_data (
    id, kode_arsip, tahun, division_id, program, kegiatan, sub_kegiatan, lokasi,
    nilai_proyek, nama_proyek, deskripsi_singkat,
    file_spk, file_spmk, file_ba, file_spektek, file_rab, file_asb_drawing,
    uploaded_at, uploaded_by
) VALUES (
    3,
    'ARS-2026-PKP-003',
    2026,
    3,
    'Program Kawasan Permukiman',
    'Peningkatan Kualitas Permukiman Kumuh Perkotaan',
    'Penataan Kawasan Permukiman Bantaran Sungai Code (Ledok Tukangan)',
    'Bantaran Sungai Code, Ledok Tukangan, Kemantren Danurejan',
    1980000000,
    'Penataan Akses Jalan Lingkungan dan Talud Pemukiman Bantaran Sungai Code',
    'Revitalisasi jalan setapak konblok K-300, perkuatan talud tebing sungai, dan instalasi pengaman anak-anak.',
    '/docs/SPK_Code_Tukangan.pdf',
    '/docs/SPMK_Code_Tukangan.pdf',
    '/docs/BA_Code_Tukangan.pdf',
    '/docs/SPEKTEK_Code_Tukangan.pdf',
    '/docs/RAB_Code_Tukangan.xlsx',
    '/docs/ASB_Drawing_Code_Tukangan.pdf',
    '2026-03-10 14:15:00',
    4
);
INSERT INTO project_data (
    id, kode_arsip, tahun, division_id, program, kegiatan, sub_kegiatan, lokasi,
    nilai_proyek, nama_proyek, deskripsi_singkat,
    file_spk, file_spmk, file_ba, file_spektek, file_rab, file_asb_drawing,
    uploaded_at, uploaded_by
) VALUES (
    4,
    'ARS-2025-PB-004',
    2025,
    4,
    'Program Penataan Bangunan Gedung',
    'Penyelenggaraan Bangunan Gedung di Wilayah Daerah',
    'Rehabilitasi dan Konservasi Arsitektur Gaya Indis Gedung Pertemuan Kotabaru',
    'Kawasan Cagar Budaya Kotabaru, Kemantren Gondokusuman',
    2150000000,
    'Konservasi Bangunan Warisan Budaya Gedung Balai Pertemuan Kemantren Gondokusuman',
    'Restorasi atap sirap kayu jati, dinding kapur tras, dan penggantian kusen sesuai kaidah pelestarian cagar budaya DIY.',
    '/docs/SPK_Konservasi_Kotabaru.pdf',
    '/docs/SPMK_Konservasi_Kotabaru.pdf',
    '/docs/BA_Konservasi_Kotabaru.pdf',
    '/docs/SPEKTEK_Konservasi_Kotabaru.pdf',
    '/docs/RAB_Konservasi_Kotabaru.xlsx',
    '/docs/ASB_Drawing_Konservasi_Kotabaru.pdf',
    '2025-08-20 10:00:00',
    5
);
INSERT INTO project_data (
    id, kode_arsip, tahun, division_id, program, kegiatan, sub_kegiatan, lokasi,
    nilai_proyek, nama_proyek, deskripsi_singkat,
    file_spk, file_spmk, file_ba, file_spektek, file_rab, file_asb_drawing,
    uploaded_at, uploaded_by
) VALUES (
    5,
    'ARS-2025-WAS-005',
    2025,
    5,
    'Program Pembinaan Jasa Konstruksi',
    'Pengawasan Tertib Usaha, Tertib Penyelenggaraan dan Tertib Pemanfaatan Jasa Konstruksi',
    'Pemeriksaan Integritas Daerah & Audit Lapangan Bangunan Pelayanan Publik',
    '14 Kemantren se-Kota Yogyakarta',
    450000000,
    'Pengujian Mutu Beton dan Uji Integritas Struktur Bangunan Publik Kota Yogyakarta',
    'Uji non-destructive Hammer Test dan Core Drill pada 24 titik bangunan kantor dinas dan fasilitas publik wilayah Yogyakarta.',
    '/docs/SPK_Audit_Integritas_2025.pdf',
    '/docs/SPMK_Audit_Integritas_2025.pdf',
    '/docs/BA_Audit_Integritas_2025.pdf',
    '/docs/SPEKTEK_Audit_Integritas_2025.pdf',
    '/docs/RAB_Audit_Integritas_2025.xlsx',
    NULL,
    '2025-11-12 16:40:00',
    6
);
INSERT INTO project_data (
    id, kode_arsip, tahun, division_id, program, kegiatan, sub_kegiatan, lokasi,
    nilai_proyek, nama_proyek, deskripsi_singkat,
    file_spk, file_spmk, file_ba, file_spektek, file_rab, file_asb_drawing,
    uploaded_at, uploaded_by
) VALUES (
    6,
    'ARS-2025-PAL-006',
    2025,
    6,
    'Program Pengelolaan Sistem Sanitasi dan Air Limbah',
    'Penyelenggaraan Pengolahan Air Limbah Domestik',
    'Pembangunan Jaringan Perpipaan IPAL Komunal Kotagede',
    'Kelurahan Prenggan, Kemantren Kotagede, Kota Yogyakarta',
    1250000000,
    'Pembangunan Jaringan Pipa Air Limbah Domestik dan Sambungan Rumah IPAL Prenggan',
    'Pemasangan pipa PVC SDR 41 diameter 150mm sepanjang 850m dan 120 unit sambungan rumah (SR) sanitasi sehat.',
    '/docs/SPK_IPAL_Kotagede.pdf',
    '/docs/SPMK_IPAL_Kotagede.pdf',
    '/docs/BA_IPAL_Kotagede.pdf',
    '/docs/SPEKTEK_IPAL_Kotagede.pdf',
    '/docs/RAB_IPAL_Kotagede.xlsx',
    '/docs/ASB_Drawing_IPAL_Kotagede.pdf',
    '2025-06-18 13:00:00',
    7
);
INSERT INTO project_data (
    id, kode_arsip, tahun, division_id, program, kegiatan, sub_kegiatan, lokasi,
    nilai_proyek, nama_proyek, deskripsi_singkat,
    file_spk, file_spmk, file_ba, file_spektek, file_rab, file_asb_drawing,
    uploaded_at, uploaded_by
) VALUES (
    7,
    'ARS-2026-PJU-007',
    2026,
    7,
    'Program Penerangan Jalan dan Fasilitas Umum',
    'Pemeliharaan dan Penataan Penerangan Jalan Umum',
    'Modernisasi Lampu PJU LED Smart System Koridor Jl. Jenderal Sudirman',
    'Jl. Jenderal Sudirman - Tugu Pal Putih, Kemantren Jetis',
    880000000,
    'Pengadaan dan Pemasangan PJU Ornamen Cagar Budaya Smart LED Koridor Tugu',
    'Penggantian tiang oktagonal dengan tiang ornamen motif batik kraton berteknologi IoT smart dimming controller.',
    '/docs/SPK_PJU_Sudirman.pdf',
    '/docs/SPMK_PJU_Sudirman.pdf',
    NULL,
    '/docs/SPEKTEK_PJU_Sudirman.pdf',
    '/docs/RAB_PJU_Sudirman.xlsx',
    NULL,
    '2026-01-28 10:45:00',
    8
);
INSERT INTO project_data (
    id, kode_arsip, tahun, division_id, program, kegiatan, sub_kegiatan, lokasi,
    nilai_proyek, nama_proyek, deskripsi_singkat,
    file_spk, file_spmk, file_ba, file_spektek, file_rab, file_asb_drawing,
    uploaded_at, uploaded_by
) VALUES (
    8,
    'ARS-2024-RUSUN-008',
    2024,
    8,
    'Program Penyediaan Sarana Perumahan Sewa',
    'Pengelolaan dan Pemeliharaan Rusunawa',
    'Perbaikan Sistem Perpipaan Plumbing dan Pompa Transfer Rusunawa Bener',
    'Kompleks Rusunawa Bener Blok B, Kemantren Tegalrejo',
    390000000,
    'Peremajaan Instalasi Pompa Pendorong dan Tangki Tandon Rusunawa Bener',
    'Penggantian 2 unit pompa booster 5.5 HP dan pipa riser galvanis 3 inch untuk pasokan air bersih 96 unit hunian.',
    '/docs/SPK_Rusunawa_Bener_2024.pdf',
    '/docs/SPMK_Rusunawa_Bener_2024.pdf',
    '/docs/BA_Rusunawa_Bener_2024.pdf',
    '/docs/SPEKTEK_Rusunawa_Bener_2024.pdf',
    '/docs/RAB_Rusunawa_Bener_2024.xlsx',
    '/docs/ASB_Drawing_Rusunawa_Bener_2024.dwg',
    '2024-09-14 08:30:00',
    9
);
INSERT INTO project_data (
    id, kode_arsip, tahun, division_id, program, kegiatan, sub_kegiatan, lokasi,
    nilai_proyek, nama_proyek, deskripsi_singkat,
    file_spk, file_spmk, file_ba, file_spektek, file_rab, file_asb_drawing,
    uploaded_at, uploaded_by
) VALUES (
    9,
    'ARS-2025-SEKR-009',
    2025,
    9,
    'Program Penunjang Urusan Pemerintahan Daerah',
    'Perencanaan, Penganggaran, dan Evaluasi Kinerja Perangkat Daerah',
    'Penyusunan Rencana Kerja (Renja) dan Laporan Akuntabilitas Kinerja (LAKIP)',
    'Kantor DPUPKP Kota Yogyakarta, Jl. Kenari No. 56',
    185000000,
    'Dokumentasi dan Pengesahan Laporan Kinerja Tahunan & Evaluasi Anggaran 2025',
    'Penyusunan berkas pertanggungjawaban program fisik dan non-fisik instansi, rekapitulasi audit Inspektorat, dan publikasi kinerja.',
    '/docs/SPK_Renja_Sekretariat_2025.pdf',
    '/docs/SPMK_Renja_Sekretariat_2025.pdf',
    '/docs/BA_Renja_Sekretariat_2025.pdf',
    '/docs/SPEKTEK_Renja_Sekretariat_2025.pdf',
    '/docs/RAB_Renja_Sekretariat_2025.xlsx',
    NULL,
    '2025-12-05 15:10:00',
    10
);
INSERT INTO project_data (
    id, kode_arsip, tahun, division_id, program, kegiatan, sub_kegiatan, lokasi,
    nilai_proyek, nama_proyek, deskripsi_singkat,
    file_spk, file_spmk, file_ba, file_spektek, file_rab, file_asb_drawing,
    uploaded_at, uploaded_by
) VALUES (
    10,
    'ARS-2024-BM-010',
    2019,
    1,
    'Program Penyelenggaraan Jalan Kota',
    'Penyelenggaraan Jalan dan Jembatan',
    'Pemeliharaan Berkala Jembatan Sayidan',
    'Jembatan Sayidan, Jl. Panembahan Senopati, Kemantren Gondomanan',
    920000000,
    'Pemeliharaan Struktur Gelagar Baja dan Penggantian Expansion Joint Jembatan Sayidan',
    'Sandblasting anti-karat struktur gelagar bawah, perbaikan expansion joint karet baja, dan pengecatan ornamen artistik.',
    '/docs/SPK_Jembatan_Sayidan_2024.pdf',
    '/docs/SPMK_Jembatan_Sayidan_2024.pdf',
    '/docs/BA_Jembatan_Sayidan_2024.pdf',
    '/docs/SPEKTEK_Jembatan_Sayidan_2024.pdf',
    '/docs/RAB_Jembatan_Sayidan_2024.xlsx',
    '/docs/ASB_Drawing_Jembatan_Sayidan_2024.dwg',
    '2024-10-02 11:00:00',
    2
);
INSERT INTO project_data (
    id, kode_arsip, tahun, division_id, program, kegiatan, sub_kegiatan, lokasi,
    nilai_proyek, nama_proyek, deskripsi_singkat,
    file_spk, file_spmk, file_ba, file_spektek, file_rab, file_asb_drawing,
    uploaded_at, uploaded_by
) VALUES (
    11,
    'ARS-2025-BM-011',
    2025,
    1,
    'Program Penyelenggaraan Jalan Kota',
    'Penyelenggaraan Jalan dan Jembatan',
    'Pelebaran dan Trotoarisasi Jalan Kusumanegara',
    'Jl. Kusumanegara, Kemantren Umbulharjo',
    3100000000,
    'Peningkatan Jalan dan Jalur Pejalan Kaki Terintegrasi Jalan Kusumanegara',
    'Pekerjaan pelebaran badan jalan 1.5 meter sisi utara dan trotoarisasi batu andesit sepanjang 1.2 km.',
    '/docs/SPK_Kusumanegara_2025.pdf',
    '/docs/SPMK_Kusumanegara_2025.pdf',
    '/docs/BA_Kusumanegara_2025.pdf',
    '/docs/SPEKTEK_Kusumanegara_2025.pdf',
    '/docs/RAB_Kusumanegara_2025.xlsx',
    '/docs/ASB_Kusumanegara_2025.dwg',
    '2025-05-14 09:15:00',
    2
);
INSERT INTO project_data (
    id, kode_arsip, tahun, division_id, program, kegiatan, sub_kegiatan, lokasi,
    nilai_proyek, nama_proyek, deskripsi_singkat,
    file_spk, file_spmk, file_ba, file_spektek, file_rab, file_asb_drawing,
    uploaded_at, uploaded_by
) VALUES (
    12,
    'ARS-2024-SDA-012',
    2024,
    2,
    'Program Pengelolaan Sumber Daya Air (SDA)',
    'Pengembangan dan Pengelolaan Sistem Drainase Perkotaan',
    'Rehabilitasi Pintu Air dan Rumah Pompa Sungai Winongo',
    'Bantaran Sungai Winongo, Kemantren Ngampilan',
    760000000,
    'Overhaul Pintu Air Otomatis dan Pengadaan Pompa Celup Banjir Winongo',
    'Pemasangan motor listrik penggerak pintu air darurat banjir dan 1 unit pompa submersible kapasitas 150 liter/detik.',
    '/docs/SPK_Pompa_Winongo_2024.pdf',
    '/docs/SPMK_Pompa_Winongo_2024.pdf',
    '/docs/BA_Pompa_Winongo_2024.pdf',
    '/docs/SPEKTEK_Pompa_Winongo_2024.pdf',
    '/docs/RAB_Pompa_Winongo_2024.xlsx',
    '/docs/ASB_Pompa_Winongo_2024.pdf',
    '2024-04-19 13:40:00',
    3
);

-- Inisialisasi Contoh Aspirasi / Kritik & Saran Masyarakat
INSERT INTO feedbacks (nama_pengirim, kontak_pengirim, kategori, pesan, status, created_at) VALUES
('Rizky Ramadhan', 'rizky.rmd@gmail.com', 'Infrastruktur Jalan', 'Mohon perhatian untuk perbaikan permukaan aspal di sekitar simpang Galeria Mall, sering tergenang saat hujan lebat.', 'baru', NOW() - INTERVAL '2 days'),
('Warga Kelurahan Terban', '081234567890', 'Drainase & Sanitasi', 'Terima kasih atas penataan drainase di wilayah RW 01 Terban, saat ini aliran air lancar dan tidak meluap.', 'dibaca', NOW() - INTERVAL '5 days'),
('Bambang Sutrisno', 'bambang.st@jogja.id', 'Pelayanan Sistem', 'Aplikasi pengarsipan digital ini sangat membantu transparansi proyek kota Yogyakarta. Tampilan modern dan mudah dipahami.', 'ditindaklanjuti', NOW() - INTERVAL '10 days');

-- Inisialisasi Contoh Log Kunjungan (Distribusi 12 Bulan untuk Statistik Akses Tahunan)
DO $$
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
END $$;

-- Sinkronisasi Sequence ID agar penambahan data baru otomatis dimulai dari ID tertinggi
SELECT setval('roles_id_seq', (SELECT MAX(id) FROM roles));
SELECT setval('divisions_id_seq', (SELECT MAX(id) FROM divisions));
SELECT setval('users_id_seq', (SELECT MAX(id) FROM users));
SELECT setval('project_data_id_seq', (SELECT MAX(id) FROM project_data));
SELECT setval('feedbacks_id_seq', (SELECT COALESCE(MAX(id), 1) FROM feedbacks));
SELECT setval('site_access_logs_id_seq', (SELECT COALESCE(MAX(id), 1) FROM site_access_logs));
