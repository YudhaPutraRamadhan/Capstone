/**
 * Data awal (seed) untuk basis data Sistem Arsip Proyek Strategis DPUPKP
 * Kota Yogyakarta.
 *
 * Akun pengguna di bawah memakai kata sandi awal yang SEKALI jalan di-hash
 * oleh `scripts/seed.mjs` dengan bcrypt saat basis data dibangun.
 *
 * PERINGATAN: ganti seluruh kata sandi di bawah sebelum digunakan pada
 * lingkungan produksi.
 */

export const ROLES = [
  {
    "id": 1,
    "role_name": "Super Admin"
  },
  {
    "id": 2,
    "role_name": "User Biasa"
  }
];
export const DIVISIONS = [
  {
    "id": 1,
    "division_name": "Bidang Bina Marga (Jalan & Jembatan)",
    "type": "Bidang",
    "code": "BM"
  },
  {
    "id": 2,
    "division_name": "Bidang Sumber Daya Air & Drainase",
    "type": "Bidang",
    "code": "SDA"
  },
  {
    "id": 3,
    "division_name": "Bidang Perumahan & Kawasan Permukiman",
    "type": "Bidang",
    "code": "PKP"
  },
  {
    "id": 4,
    "division_name": "Bidang Penataan Bangunan & Gedung Daerah",
    "type": "Bidang",
    "code": "PB"
  },
  {
    "id": 5,
    "division_name": "Bidang Pengawasan & Regulasi Jasa Konstruksi",
    "type": "Bidang",
    "code": "WAS"
  },
  {
    "id": 6,
    "division_name": "UPT Pengelolaan Air Limbah (PAL)",
    "type": "UPT",
    "code": "UPT-PAL"
  },
  {
    "id": 7,
    "division_name": "UPT Penerangan Jalan Umum (PJU)",
    "type": "UPT",
    "code": "UPT-PJU"
  },
  {
    "id": 8,
    "division_name": "UPT Rumah Susun Sederhana Sewa (Rusunawa)",
    "type": "UPT",
    "code": "UPT-RUSUN"
  },
  {
    "id": 9,
    "division_name": "Sekretariat DPUPKP Kota Yogyakarta",
    "type": "Sekretariat",
    "code": "SEKRETARIAT"
  }
];
export const USERS = [
  {
    "id": 1,
    "name": "Budi Santoso, S.T., M.Eng (Super Admin)",
    "username": "superadmin",
    "role_id": 1,
    "division_id": null
  },
  {
    "id": 2,
    "name": "Ir. Hendra Wijaya (Bina Marga)",
    "username": "bidang_binamarga",
    "role_id": 2,
    "division_id": 1
  },
  {
    "id": 3,
    "name": "Agus Prasetyo, S.T. (Sumber Daya Air)",
    "username": "bidang_sda",
    "role_id": 2,
    "division_id": 2
  },
  {
    "id": 4,
    "name": "Dewi Lestari, S.T. (Perumahan & PKP)",
    "username": "bidang_pkp",
    "role_id": 2,
    "division_id": 3
  },
  {
    "id": 5,
    "name": "Arif Rachman, S.T. (Penataan Bangunan)",
    "username": "bidang_penataanbangunan",
    "role_id": 2,
    "division_id": 4
  },
  {
    "id": 6,
    "name": "Rina Maryana, S.T. (Pengawasan)",
    "username": "bidang_pengawasan",
    "role_id": 2,
    "division_id": 5
  },
  {
    "id": 7,
    "name": "Bambang Kusumo (UPT Air Limbah)",
    "username": "upt_pal",
    "role_id": 2,
    "division_id": 6
  },
  {
    "id": 8,
    "name": "Tri Wahyudi (UPT PJU Kota Yogya)",
    "username": "upt_pju",
    "role_id": 2,
    "division_id": 7
  },
  {
    "id": 9,
    "name": "Nur Hidayat (UPT Rusunawa Bener)",
    "username": "upt_rusunawa",
    "role_id": 2,
    "division_id": 8
  },
  {
    "id": 10,
    "name": "Siti Nurjanah, S.IP (Sekretariat)",
    "username": "sekretariat",
    "role_id": 2,
    "division_id": 9
  }
];
export const PROJECTS = [
  {
    "id": 1,
    "kode_arsip": "ARS-2026-BM-001",
    "tahun": 2023,
    "division_id": 1,
    "program": "Program Penyelenggaraan Jalan Kota",
    "kegiatan": "Penyelenggaraan Jalan dan Jembatan",
    "sub_kegiatan": "Rekonstruksi dan Peningkatan Struktur Jalan Malioboro - Ahmad Yani",
    "lokasi": "Kawasan Malioboro, Kemantren Danurejan & Gedongtengen, Kota Yogyakarta",
    "nilai_proyek": 2850000000,
    "nama_proyek": "Peningkatan Struktur Aspal dan Trotoar Jalan Malioboro Tahap III",
    "deskripsi_singkat": "Pekerjaan perkerasan aspal modifikasi, penyesuaian inlet drainase ramah difabel, dan perbaikan penutup utilitas terpadu.",
    "file_spk": "/docs/SPK_Malioboro_2026.pdf",
    "file_spmk": "/docs/SPMK_Malioboro_2026.pdf",
    "file_ba": "/docs/BA_Malioboro_2026.pdf",
    "file_spektek": "/docs/SPEKTEK_Malioboro_2026.pdf",
    "file_rab": "/docs/RAB_Malioboro_2026.xlsx",
    "file_asb_drawing": "/docs/ASB_Drawing_Malioboro_2026.dwg",
    "uploaded_at": "2026-02-15 09:30:00",
    "uploaded_by": 2
  },
  {
    "id": 2,
    "kode_arsip": "ARS-2026-SDA-002",
    "tahun": 2026,
    "division_id": 2,
    "program": "Program Pengelolaan Sumber Daya Air (SDA)",
    "kegiatan": "Pengembangan dan Pengelolaan Sistem Drainase Perkotaan",
    "sub_kegiatan": "Pembangunan Saluran Drainase Induk Kotabaru",
    "lokasi": "Jl. Faridan M. Noto & Jl. Suroto, Kotabaru, Kemantren Gondokusuman",
    "nilai_proyek": 1650000000,
    "nama_proyek": "Pembangunan Saluran Drainase U-Ditch Tertutup Kotabaru",
    "deskripsi_singkat": "Normalisasi dan pemasangan U-Ditch 120x120 cm guna mencegah genangan air saat curah hujan tinggi di simpang Gondokusuman.",
    "file_spk": "/docs/SPK_Drainase_Kotabaru.pdf",
    "file_spmk": "/docs/SPMK_Drainase_Kotabaru.pdf",
    "file_ba": null,
    "file_spektek": "/docs/SPEKTEK_Drainase_Kotabaru.pdf",
    "file_rab": "/docs/RAB_Drainase_Kotabaru.xlsx",
    "file_asb_drawing": null,
    "uploaded_at": "2026-03-01 11:20:00",
    "uploaded_by": 3
  },
  {
    "id": 3,
    "kode_arsip": "ARS-2026-PKP-003",
    "tahun": 2026,
    "division_id": 3,
    "program": "Program Kawasan Permukiman",
    "kegiatan": "Peningkatan Kualitas Permukiman Kumuh Perkotaan",
    "sub_kegiatan": "Penataan Kawasan Permukiman Bantaran Sungai Code (Ledok Tukangan)",
    "lokasi": "Bantaran Sungai Code, Ledok Tukangan, Kemantren Danurejan",
    "nilai_proyek": 1980000000,
    "nama_proyek": "Penataan Akses Jalan Lingkungan dan Talud Pemukiman Bantaran Sungai Code",
    "deskripsi_singkat": "Revitalisasi jalan setapak konblok K-300, perkuatan talud tebing sungai, dan instalasi pengaman anak-anak.",
    "file_spk": "/docs/SPK_Code_Tukangan.pdf",
    "file_spmk": "/docs/SPMK_Code_Tukangan.pdf",
    "file_ba": "/docs/BA_Code_Tukangan.pdf",
    "file_spektek": "/docs/SPEKTEK_Code_Tukangan.pdf",
    "file_rab": "/docs/RAB_Code_Tukangan.xlsx",
    "file_asb_drawing": "/docs/ASB_Drawing_Code_Tukangan.pdf",
    "uploaded_at": "2026-03-10 14:15:00",
    "uploaded_by": 4
  },
  {
    "id": 4,
    "kode_arsip": "ARS-2025-PB-004",
    "tahun": 2025,
    "division_id": 4,
    "program": "Program Penataan Bangunan Gedung",
    "kegiatan": "Penyelenggaraan Bangunan Gedung di Wilayah Daerah",
    "sub_kegiatan": "Rehabilitasi dan Konservasi Arsitektur Gaya Indis Gedung Pertemuan Kotabaru",
    "lokasi": "Kawasan Cagar Budaya Kotabaru, Kemantren Gondokusuman",
    "nilai_proyek": 2150000000,
    "nama_proyek": "Konservasi Bangunan Warisan Budaya Gedung Balai Pertemuan Kemantren Gondokusuman",
    "deskripsi_singkat": "Restorasi atap sirap kayu jati, dinding kapur tras, dan penggantian kusen sesuai kaidah pelestarian cagar budaya DIY.",
    "file_spk": "/docs/SPK_Konservasi_Kotabaru.pdf",
    "file_spmk": "/docs/SPMK_Konservasi_Kotabaru.pdf",
    "file_ba": "/docs/BA_Konservasi_Kotabaru.pdf",
    "file_spektek": "/docs/SPEKTEK_Konservasi_Kotabaru.pdf",
    "file_rab": "/docs/RAB_Konservasi_Kotabaru.xlsx",
    "file_asb_drawing": "/docs/ASB_Drawing_Konservasi_Kotabaru.pdf",
    "uploaded_at": "2025-08-20 10:00:00",
    "uploaded_by": 5
  },
  {
    "id": 5,
    "kode_arsip": "ARS-2025-WAS-005",
    "tahun": 2025,
    "division_id": 5,
    "program": "Program Pembinaan Jasa Konstruksi",
    "kegiatan": "Pengawasan Tertib Usaha, Tertib Penyelenggaraan dan Tertib Pemanfaatan Jasa Konstruksi",
    "sub_kegiatan": "Pemeriksaan Integritas Daerah & Audit Lapangan Bangunan Pelayanan Publik",
    "lokasi": "14 Kemantren se-Kota Yogyakarta",
    "nilai_proyek": 450000000,
    "nama_proyek": "Pengujian Mutu Beton dan Uji Integritas Struktur Bangunan Publik Kota Yogyakarta",
    "deskripsi_singkat": "Uji non-destructive Hammer Test dan Core Drill pada 24 titik bangunan kantor dinas dan fasilitas publik wilayah Yogyakarta.",
    "file_spk": "/docs/SPK_Audit_Integritas_2025.pdf",
    "file_spmk": "/docs/SPMK_Audit_Integritas_2025.pdf",
    "file_ba": "/docs/BA_Audit_Integritas_2025.pdf",
    "file_spektek": "/docs/SPEKTEK_Audit_Integritas_2025.pdf",
    "file_rab": "/docs/RAB_Audit_Integritas_2025.xlsx",
    "file_asb_drawing": null,
    "uploaded_at": "2025-11-12 16:40:00",
    "uploaded_by": 6
  },
  {
    "id": 6,
    "kode_arsip": "ARS-2025-PAL-006",
    "tahun": 2025,
    "division_id": 6,
    "program": "Program Pengelolaan Sistem Sanitasi dan Air Limbah",
    "kegiatan": "Penyelenggaraan Pengolahan Air Limbah Domestik",
    "sub_kegiatan": "Pembangunan Jaringan Perpipaan IPAL Komunal Kotagede",
    "lokasi": "Kelurahan Prenggan, Kemantren Kotagede, Kota Yogyakarta",
    "nilai_proyek": 1250000000,
    "nama_proyek": "Pembangunan Jaringan Pipa Air Limbah Domestik dan Sambungan Rumah IPAL Prenggan",
    "deskripsi_singkat": "Pemasangan pipa PVC SDR 41 diameter 150mm sepanjang 850m dan 120 unit sambungan rumah (SR) sanitasi sehat.",
    "file_spk": "/docs/SPK_IPAL_Kotagede.pdf",
    "file_spmk": "/docs/SPMK_IPAL_Kotagede.pdf",
    "file_ba": "/docs/BA_IPAL_Kotagede.pdf",
    "file_spektek": "/docs/SPEKTEK_IPAL_Kotagede.pdf",
    "file_rab": "/docs/RAB_IPAL_Kotagede.xlsx",
    "file_asb_drawing": "/docs/ASB_Drawing_IPAL_Kotagede.pdf",
    "uploaded_at": "2025-06-18 13:00:00",
    "uploaded_by": 7
  },
  {
    "id": 7,
    "kode_arsip": "ARS-2026-PJU-007",
    "tahun": 2026,
    "division_id": 7,
    "program": "Program Penerangan Jalan dan Fasilitas Umum",
    "kegiatan": "Pemeliharaan dan Penataan Penerangan Jalan Umum",
    "sub_kegiatan": "Modernisasi Lampu PJU LED Smart System Koridor Jl. Jenderal Sudirman",
    "lokasi": "Jl. Jenderal Sudirman - Tugu Pal Putih, Kemantren Jetis",
    "nilai_proyek": 880000000,
    "nama_proyek": "Pengadaan dan Pemasangan PJU Ornamen Cagar Budaya Smart LED Koridor Tugu",
    "deskripsi_singkat": "Penggantian tiang oktagonal dengan tiang ornamen motif batik kraton berteknologi IoT smart dimming controller.",
    "file_spk": "/docs/SPK_PJU_Sudirman.pdf",
    "file_spmk": "/docs/SPMK_PJU_Sudirman.pdf",
    "file_ba": null,
    "file_spektek": "/docs/SPEKTEK_PJU_Sudirman.pdf",
    "file_rab": "/docs/RAB_PJU_Sudirman.xlsx",
    "file_asb_drawing": null,
    "uploaded_at": "2026-01-28 10:45:00",
    "uploaded_by": 8
  },
  {
    "id": 8,
    "kode_arsip": "ARS-2024-RUSUN-008",
    "tahun": 2024,
    "division_id": 8,
    "program": "Program Penyediaan Sarana Perumahan Sewa",
    "kegiatan": "Pengelolaan dan Pemeliharaan Rusunawa",
    "sub_kegiatan": "Perbaikan Sistem Perpipaan Plumbing dan Pompa Transfer Rusunawa Bener",
    "lokasi": "Kompleks Rusunawa Bener Blok B, Kemantren Tegalrejo",
    "nilai_proyek": 390000000,
    "nama_proyek": "Peremajaan Instalasi Pompa Pendorong dan Tangki Tandon Rusunawa Bener",
    "deskripsi_singkat": "Penggantian 2 unit pompa booster 5.5 HP dan pipa riser galvanis 3 inch untuk pasokan air bersih 96 unit hunian.",
    "file_spk": "/docs/SPK_Rusunawa_Bener_2024.pdf",
    "file_spmk": "/docs/SPMK_Rusunawa_Bener_2024.pdf",
    "file_ba": "/docs/BA_Rusunawa_Bener_2024.pdf",
    "file_spektek": "/docs/SPEKTEK_Rusunawa_Bener_2024.pdf",
    "file_rab": "/docs/RAB_Rusunawa_Bener_2024.xlsx",
    "file_asb_drawing": "/docs/ASB_Drawing_Rusunawa_Bener_2024.dwg",
    "uploaded_at": "2024-09-14 08:30:00",
    "uploaded_by": 9
  },
  {
    "id": 9,
    "kode_arsip": "ARS-2025-SEKR-009",
    "tahun": 2025,
    "division_id": 9,
    "program": "Program Penunjang Urusan Pemerintahan Daerah",
    "kegiatan": "Perencanaan, Penganggaran, dan Evaluasi Kinerja Perangkat Daerah",
    "sub_kegiatan": "Penyusunan Rencana Kerja (Renja) dan Laporan Akuntabilitas Kinerja (LAKIP)",
    "lokasi": "Kantor DPUPKP Kota Yogyakarta, Jl. Kenari No. 56",
    "nilai_proyek": 185000000,
    "nama_proyek": "Dokumentasi dan Pengesahan Laporan Kinerja Tahunan & Evaluasi Anggaran 2025",
    "deskripsi_singkat": "Penyusunan berkas pertanggungjawaban program fisik dan non-fisik instansi, rekapitulasi audit Inspektorat, dan publikasi kinerja.",
    "file_spk": "/docs/SPK_Renja_Sekretariat_2025.pdf",
    "file_spmk": "/docs/SPMK_Renja_Sekretariat_2025.pdf",
    "file_ba": "/docs/BA_Renja_Sekretariat_2025.pdf",
    "file_spektek": "/docs/SPEKTEK_Renja_Sekretariat_2025.pdf",
    "file_rab": "/docs/RAB_Renja_Sekretariat_2025.xlsx",
    "file_asb_drawing": null,
    "uploaded_at": "2025-12-05 15:10:00",
    "uploaded_by": 10
  },
  {
    "id": 10,
    "kode_arsip": "ARS-2024-BM-010",
    "tahun": 2019,
    "division_id": 1,
    "program": "Program Penyelenggaraan Jalan Kota",
    "kegiatan": "Penyelenggaraan Jalan dan Jembatan",
    "sub_kegiatan": "Pemeliharaan Berkala Jembatan Sayidan",
    "lokasi": "Jembatan Sayidan, Jl. Panembahan Senopati, Kemantren Gondomanan",
    "nilai_proyek": 920000000,
    "nama_proyek": "Pemeliharaan Struktur Gelagar Baja dan Penggantian Expansion Joint Jembatan Sayidan",
    "deskripsi_singkat": "Sandblasting anti-karat struktur gelagar bawah, perbaikan expansion joint karet baja, dan pengecatan ornamen artistik.",
    "file_spk": "/docs/SPK_Jembatan_Sayidan_2024.pdf",
    "file_spmk": "/docs/SPMK_Jembatan_Sayidan_2024.pdf",
    "file_ba": "/docs/BA_Jembatan_Sayidan_2024.pdf",
    "file_spektek": "/docs/SPEKTEK_Jembatan_Sayidan_2024.pdf",
    "file_rab": "/docs/RAB_Jembatan_Sayidan_2024.xlsx",
    "file_asb_drawing": "/docs/ASB_Drawing_Jembatan_Sayidan_2024.dwg",
    "uploaded_at": "2024-10-02 11:00:00",
    "uploaded_by": 2
  },
  {
    "id": 11,
    "kode_arsip": "ARS-2025-BM-011",
    "tahun": 2025,
    "division_id": 1,
    "program": "Program Penyelenggaraan Jalan Kota",
    "kegiatan": "Penyelenggaraan Jalan dan Jembatan",
    "sub_kegiatan": "Pelebaran dan Trotoarisasi Jalan Kusumanegara",
    "lokasi": "Jl. Kusumanegara, Kemantren Umbulharjo",
    "nilai_proyek": 3100000000,
    "nama_proyek": "Peningkatan Jalan dan Jalur Pejalan Kaki Terintegrasi Jalan Kusumanegara",
    "deskripsi_singkat": "Pekerjaan pelebaran badan jalan 1.5 meter sisi utara dan trotoarisasi batu andesit sepanjang 1.2 km.",
    "file_spk": "/docs/SPK_Kusumanegara_2025.pdf",
    "file_spmk": "/docs/SPMK_Kusumanegara_2025.pdf",
    "file_ba": "/docs/BA_Kusumanegara_2025.pdf",
    "file_spektek": "/docs/SPEKTEK_Kusumanegara_2025.pdf",
    "file_rab": "/docs/RAB_Kusumanegara_2025.xlsx",
    "file_asb_drawing": "/docs/ASB_Kusumanegara_2025.dwg",
    "uploaded_at": "2025-05-14 09:15:00",
    "uploaded_by": 2
  },
  {
    "id": 12,
    "kode_arsip": "ARS-2024-SDA-012",
    "tahun": 2024,
    "division_id": 2,
    "program": "Program Pengelolaan Sumber Daya Air (SDA)",
    "kegiatan": "Pengembangan dan Pengelolaan Sistem Drainase Perkotaan",
    "sub_kegiatan": "Rehabilitasi Pintu Air dan Rumah Pompa Sungai Winongo",
    "lokasi": "Bantaran Sungai Winongo, Kemantren Ngampilan",
    "nilai_proyek": 760000000,
    "nama_proyek": "Overhaul Pintu Air Otomatis dan Pengadaan Pompa Celup Banjir Winongo",
    "deskripsi_singkat": "Pemasangan motor listrik penggerak pintu air darurat banjir dan 1 unit pompa submersible kapasitas 150 liter/detik.",
    "file_spk": "/docs/SPK_Pompa_Winongo_2024.pdf",
    "file_spmk": "/docs/SPMK_Pompa_Winongo_2024.pdf",
    "file_ba": "/docs/BA_Pompa_Winongo_2024.pdf",
    "file_spektek": "/docs/SPEKTEK_Pompa_Winongo_2024.pdf",
    "file_rab": "/docs/RAB_Pompa_Winongo_2024.xlsx",
    "file_asb_drawing": "/docs/ASB_Pompa_Winongo_2024.pdf",
    "uploaded_at": "2024-04-19 13:40:00",
    "uploaded_by": 3
  }
];


/** Kata sandi awal untuk seluruh akun User Biasa. */
export const DEFAULT_USER_PASSWORD = "user123";

/** Kata sandi awal untuk akun Super Admin. */
export const DEFAULT_ADMIN_PASSWORD = "admin123";
