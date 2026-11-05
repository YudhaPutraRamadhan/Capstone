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
    "tahun": 2026,
    "division_id": 1,
    "program": "Program Penyelenggaraan Jalan Kota",
    "kegiatan": "Penyelenggaraan Jalan dan Jembatan",
    "sub_kegiatan": "Rekonstruksi dan Peningkatan Struktur Jalan Malioboro",
    "lokasi": "Kawasan Malioboro, Kemantren Danurejan & Gedongtengen",
    "nilai_proyek": 2850000000,
    "nama_proyek": "Peningkatan Struktur Aspal dan Trotoar Jalan Malioboro Tahap III",
    "deskripsi_singkat": "Pekerjaan perkerasan aspal modifikasi, penyesuaian inlet drainase ramah difabel, dan perbaikan utilitas terpadu.",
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
    "kode_arsip": "ARS-2026-BM-002",
    "tahun": 2026,
    "division_id": 1,
    "program": "Program Penyelenggaraan Jalan Kota",
    "kegiatan": "Penyelenggaraan Jalan dan Jembatan",
    "sub_kegiatan": "Peningkatan Kapasitas Simpang dan Jalur Lambat Sudirman",
    "lokasi": "Jl. Jenderal Sudirman, Kemantren Jetis",
    "nilai_proyek": 3200000000,
    "nama_proyek": "Optimalisasi Geometri Simpang Tugu dan Jalur Lambat Sudirman",
    "deskripsi_singkat": "Penataan geometri persimpangan, pelapisan ulang binder course aspal buton, dan pemutakhiran marka jalan termoplastik.",
    "file_spk": "/docs/SPK_Sudirman_2026.pdf",
    "file_spmk": "/docs/SPMK_Sudirman_2026.pdf",
    "file_ba": "/docs/BA_Sudirman_2026.pdf",
    "file_spektek": "/docs/SPEKTEK_Sudirman_2026.pdf",
    "file_rab": "/docs/RAB_Sudirman_2026.xlsx",
    "file_asb_drawing": "/docs/ASB_Sudirman_2026.dwg",
    "uploaded_at": "2026-02-20 10:15:00",
    "uploaded_by": 2
  },
  {
    "id": 3,
    "kode_arsip": "ARS-2026-SDA-001",
    "tahun": 2026,
    "division_id": 2,
    "program": "Program Pengelolaan Sumber Daya Air",
    "kegiatan": "Pengembangan dan Pengelolaan Sistem Drainase Perkotaan",
    "sub_kegiatan": "Pembangunan Saluran Drainase Induk Kotabaru",
    "lokasi": "Jl. Suroto & Jl. Faridan M. Noto, Kotabaru, Gondokusuman",
    "nilai_proyek": 1650000000,
    "nama_proyek": "Pembangunan Saluran Drainase U-Ditch Tertutup Kotabaru",
    "deskripsi_singkat": "Normalisasi dan pemasangan precast U-Ditch heavy duty guna mengantisipasi luapan air hujan simpang Gondokusuman.",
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
    "id": 4,
    "kode_arsip": "ARS-2026-PKP-001",
    "tahun": 2026,
    "division_id": 3,
    "program": "Program Kawasan Permukiman",
    "kegiatan": "Peningkatan Kualitas Permukiman Kumuh Perkotaan",
    "sub_kegiatan": "Penataan Kawasan Permukiman Bantaran Sungai Code",
    "lokasi": "Bantaran Sungai Code, Ledok Tukangan, Danurejan",
    "nilai_proyek": 1980000000,
    "nama_proyek": "Penataan Akses Jalan Lingkungan dan Talud Pemukiman Code",
    "deskripsi_singkat": "Pavingisasi jalan lingkungan ramah anak, perkuatan struktur talud tebing sungai, dan penataan sanitasi komunal.",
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
    "id": 5,
    "kode_arsip": "ARS-2025-PB-001",
    "tahun": 2025,
    "division_id": 4,
    "program": "Program Penataan Bangunan Gedung",
    "kegiatan": "Penyelenggaraan Bangunan Gedung di Wilayah Daerah",
    "sub_kegiatan": "Rehabilitasi dan Konservasi Arsitektur Gaya Indis",
    "lokasi": "Kawasan Cagar Budaya Kotabaru, Kemantren Gondokusuman",
    "nilai_proyek": 2150000000,
    "nama_proyek": "Konservasi Bangunan Warisan Budaya Balai Pertemuan Gondokusuman",
    "deskripsi_singkat": "Restorasi atap sirap kayu jati, dinding kapur tras kuno, dan perkuatan struktur balok penyangga cagar budaya.",
    "file_spk": "/docs/SPK_Konservasi_Kotabaru.pdf",
    "file_spmk": "/docs/SPMK_Konservasi_Kotabaru.pdf",
    "file_ba": "/docs/BA_Konservasi_Kotabaru.pdf",
    "file_spektek": "/docs/SPEKTEK_Konservasi_Kotabaru.pdf",
    "file_rab": "/docs/RAB_Konservasi_Kotabaru.xlsx",
    "file_asb_drawing": "/docs/ASB_Drawing_Konservasi_Kotabaru.dwg",
    "uploaded_at": "2025-11-20 16:45:00",
    "uploaded_by": 5
  },
  {
    "id": 6,
    "kode_arsip": "ARS-2025-WAS-001",
    "tahun": 2025,
    "division_id": 5,
    "program": "Program Pengawasan Jasa Konstruksi",
    "kegiatan": "Penyelenggaraan Pengawasan dan Pengendalian Konstruksi",
    "sub_kegiatan": "Uji Petik Kelaikan Fungsi dan K3 Konstruksi Gedung",
    "lokasi": "Jl. Malioboro No. 52-58, Kemantren Danurejan",
    "nilai_proyek": 420000000,
    "nama_proyek": "Audit Teknis Keselamatan Bangunan Gedung dan Sertifikasi SLF",
    "deskripsi_singkat": "Pengujian Non-Destructive Test struktur beton kolom utama dan verifikasi sistem proteksi kebakaran gedung bertingkat.",
    "file_spk": "/docs/SPK_Audit_SLF_Malioboro.pdf",
    "file_spmk": "/docs/SPMK_Audit_SLF_Malioboro.pdf",
    "file_ba": "/docs/BA_Audit_SLF_Malioboro.pdf",
    "file_spektek": "/docs/SPEKTEK_Audit_SLF_Malioboro.pdf",
    "file_rab": "/docs/RAB_Audit_SLF_Malioboro.xlsx",
    "file_asb_drawing": null,
    "uploaded_at": "2025-08-18 10:00:00",
    "uploaded_by": 6
  },
  {
    "id": 7,
    "kode_arsip": "ARS-2025-UPT-PAL-001",
    "tahun": 2025,
    "division_id": 6,
    "program": "Program Pengelolaan Air Limbah Domestik",
    "kegiatan": "Pengelolaan dan Pengembangan Sistem Air Limbah Terpusat",
    "sub_kegiatan": "Optimalisasi Jaringan Perpipaan Air Limbah Kawasan Gambiran",
    "lokasi": "Jl. Gambiran, Pandeyan, Kemantren Umbulharjo",
    "nilai_proyek": 1350000000,
    "nama_proyek": "Rehabilitasi Jaringan Pipa Air Limbah Induk Gambiran",
    "deskripsi_singkat": "Pemasangan pipa PVC-U SDR-41 diameter 315 mm dan instalasi 14 titik manhole kedap rembesan air tanah.",
    "file_spk": "/docs/SPK_SPALDT_Gambiran.pdf",
    "file_spmk": "/docs/SPMK_SPALDT_Gambiran.pdf",
    "file_ba": "/docs/BA_SPALDT_Gambiran.pdf",
    "file_spektek": "/docs/SPEKTEK_SPALDT_Gambiran.pdf",
    "file_rab": "/docs/RAB_SPALDT_Gambiran.xlsx",
    "file_asb_drawing": "/docs/ASB_Drawing_SPALDT_Gambiran.dwg",
    "uploaded_at": "2025-09-05 13:20:00",
    "uploaded_by": 7
  },
  {
    "id": 8,
    "kode_arsip": "ARS-2024-UPT-PJU-001",
    "tahun": 2024,
    "division_id": 7,
    "program": "Program Penerangan Jalan Umum",
    "kegiatan": "Penyediaan dan Pemeliharaan Prasarana Penerangan Jalan",
    "sub_kegiatan": "Pengadaan Lampu LED Smart PJU Hemat Energi Kotagede",
    "lokasi": "Jl. Mondorakan & Jl. Karanglo, Kemantren Kotagede",
    "nilai_proyek": 890000000,
    "nama_proyek": "Pemasangan Lampu LED Smart PJU 90 Watt Terintegrasi",
    "deskripsi_singkat": "Penggantian lampu natrium berdaya tinggi dengan luminer LED pintar berfitur remote monitoring konsumsi energi.",
    "file_spk": "/docs/SPK_PJU_Kotagede_2024.pdf",
    "file_spmk": "/docs/SPMK_PJU_Kotagede_2024.pdf",
    "file_ba": "/docs/BA_PJU_Kotagede_2024.pdf",
    "file_spektek": "/docs/SPEKTEK_PJU_Kotagede_2024.pdf",
    "file_rab": "/docs/RAB_PJU_Kotagede_2024.xlsx",
    "file_asb_drawing": null,
    "uploaded_at": "2024-06-12 11:30:00",
    "uploaded_by": 8
  },
  {
    "id": 9,
    "kode_arsip": "ARS-2024-UPT-RUSUN-001",
    "tahun": 2024,
    "division_id": 8,
    "program": "Program Pengelolaan Rusunawa",
    "kegiatan": "Pemeliharaan dan Perawatan Bangunan Hunian Rusunawa",
    "sub_kegiatan": "Peremajaan Sistem Pompa Distribusi Air Bersih Bener",
    "lokasi": "Rusunawa Bener, Kelurahan Bener, Kemantren Tegalrejo",
    "nilai_proyek": 375000000,
    "nama_proyek": "Overhaul Pompa Pendorong dan Tangki Tandon Rusunawa Bener",
    "deskripsi_singkat": "Pemasangan pompa dorong multistage dan pipa hisap baja tahan karat guna menjamin kontinuitas pasokan air bersih warga.",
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
    "id": 10,
    "kode_arsip": "ARS-2025-SEKRETARIAT-001",
    "tahun": 2025,
    "division_id": 9,
    "program": "Program Penunjang Urusan Pemerintahan Daerah",
    "kegiatan": "Perencanaan dan Evaluasi Kinerja Perangkat Daerah",
    "sub_kegiatan": "Penyusunan Rencana Kerja dan Evaluasi Akuntabilitas",
    "lokasi": "Gedung Kantor DPUPKP Kota Yogyakarta, Jl. Kenari No. 56",
    "nilai_proyek": 185000000,
    "nama_proyek": "Dokumentasi dan Pengesahan Laporan Kinerja Tahunan 2025",
    "deskripsi_singkat": "Rekapitulasi capaian output fisik kearsipan infrastruktur dan laporan kinerja keuangan dinas secara terverifikasi.",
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
    "id": 11,
    "kode_arsip": "ARS-2024-BM-001",
    "tahun": 2024,
    "division_id": 1,
    "program": "Program Penyelenggaraan Jalan Kota",
    "kegiatan": "Penyelenggaraan Jalan dan Jembatan",
    "sub_kegiatan": "Pemeliharaan Berkala Struktur Jembatan Sayidan",
    "lokasi": "Jembatan Sayidan, Jl. Panembahan Senopati, Gondomanan",
    "nilai_proyek": 920000000,
    "nama_proyek": "Pemeliharaan Struktur Gelagar Baja Jembatan Sayidan",
    "deskripsi_singkat": "Pembersihan karat abrasive blasting, pengecatan epoxy protektif gelagar baja, dan perbaikan expansion joint jembatan.",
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
    "id": 12,
    "kode_arsip": "ARS-2025-BM-001",
    "tahun": 2025,
    "division_id": 1,
    "program": "Program Penyelenggaraan Jalan Kota",
    "kegiatan": "Penyelenggaraan Jalan dan Jembatan",
    "sub_kegiatan": "Pelebaran dan Trotoarisasi Jalan Kusumanegara",
    "lokasi": "Jl. Kusumanegara, Semaki, Kemantren Umbulharjo",
    "nilai_proyek": 3100000000,
    "nama_proyek": "Peningkatan Jalan dan Jalur Pejalan Kaki Kusumanegara",
    "deskripsi_singkat": "Pekerjaan rekonstruksi perkerasan lentur dan pemasangan paving andesit difabel sepanjang koridor perkotaan.",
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
    "id": 13,
    "kode_arsip": "ARS-2024-SDA-001",
    "tahun": 2024,
    "division_id": 2,
    "program": "Program Pengelolaan Sumber Daya Air",
    "kegiatan": "Pengembangan dan Pengelolaan Sistem Drainase Perkotaan",
    "sub_kegiatan": "Rehabilitasi Pintu Air Rumah Pompa Sungai Winongo",
    "lokasi": "Bantaran Sungai Winongo, Pakuncen, Kemantren Wirobrajan",
    "nilai_proyek": 760000000,
    "nama_proyek": "Overhaul Pintu Air Otomatis Rumah Pompa Winongo",
    "deskripsi_singkat": "Penggantian daun pintu air baja anti-karat dan pemeliharaan motor penggerak darurat pengendali debit banjir.",
    "file_spk": "/docs/SPK_Pompa_Winongo_2024.pdf",
    "file_spmk": "/docs/SPMK_Pompa_Winongo_2024.pdf",
    "file_ba": "/docs/BA_Pompa_Winongo_2024.pdf",
    "file_spektek": "/docs/SPEKTEK_Pompa_Winongo_2024.pdf",
    "file_rab": "/docs/RAB_Pompa_Winongo_2024.xlsx",
    "file_asb_drawing": "/docs/ASB_Pompa_Winongo_2024.pdf",
    "uploaded_at": "2024-04-19 13:40:00",
    "uploaded_by": 3
  },
  {
    "id": 14,
    "kode_arsip": "ARS-2026-PB-001",
    "tahun": 2026,
    "division_id": 4,
    "program": "Program Penataan Bangunan Gedung",
    "kegiatan": "Penyelenggaraan Bangunan Gedung di Wilayah Daerah",
    "sub_kegiatan": "Pembangunan Kantor Layanan Publik Kemantren Kraton",
    "lokasi": "Jl. Kadipaten Kulon No. 18, Kemantren Kraton",
    "nilai_proyek": 2450000000,
    "nama_proyek": "Pembangunan Gedung Pelayanan Publik Terpadu Kemantren Kraton",
    "deskripsi_singkat": "Pekerjaan konstruksi struktur bertingkat 2 lantai dengan sentuhan arsitektur khas gaya tradisional Yogyakarta.",
    "file_spk": "/docs/SPK_Gedung_Kraton_2026.pdf",
    "file_spmk": "/docs/SPMK_Gedung_Kraton_2026.pdf",
    "file_ba": null,
    "file_spektek": "/docs/SPEKTEK_Gedung_Kraton_2026.pdf",
    "file_rab": "/docs/RAB_Gedung_Kraton_2026.xlsx",
    "file_asb_drawing": null,
    "uploaded_at": "2026-03-25 10:00:00",
    "uploaded_by": 5
  },
  {
    "id": 15,
    "kode_arsip": "ARS-2026-UPT-PJU-001",
    "tahun": 2026,
    "division_id": 7,
    "program": "Program Penerangan Jalan Umum",
    "kegiatan": "Penyediaan dan Pemeliharaan Prasarana Penerangan Jalan",
    "sub_kegiatan": "Pengadaan PJU Tenaga Surya Ramah Lingkungan Mergangsan",
    "lokasi": "Jl. Brigjen Katamso & Jl. Kolonel Sugiyono, Mergangsan",
    "nilai_proyek": 1120000000,
    "nama_proyek": "Penyediaan Penerangan Jalan Umum Tenaga Surya Koridor Mergangsan",
    "deskripsi_singkat": "Instalasi tiang oktagonal dekoratif 9 meter lengkap dengan modul fotovoltaik mono-kristalin dan baterai lithium.",
    "file_spk": "/docs/SPK_PJU_Mergangsan_2026.pdf",
    "file_spmk": "/docs/SPMK_PJU_Mergangsan_2026.pdf",
    "file_ba": "/docs/BA_PJU_Mergangsan_2026.pdf",
    "file_spektek": "/docs/SPEKTEK_PJU_Mergangsan_2026.pdf",
    "file_rab": "/docs/RAB_PJU_Mergangsan_2026.xlsx",
    "file_asb_drawing": "/docs/ASB_Drawing_PJU_Mergangsan_2026.dwg",
    "uploaded_at": "2026-04-02 14:30:00",
    "uploaded_by": 8
  }
];


/** Kata sandi awal untuk seluruh akun User Biasa. */
export const DEFAULT_USER_PASSWORD = "user123";

/** Kata sandi awal untuk akun Super Admin. */
export const DEFAULT_ADMIN_PASSWORD = "admin123";
