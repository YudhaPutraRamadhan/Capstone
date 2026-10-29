/**
 * Skrip inisialisasi basis data khusus untuk lingkungan pengujian otomatis (CI/CD).
 * Menjalankan skema PostgreSQL Supabase dan mengisi 12 proyek contoh agar
 * seluruh uji integrasi keamanan dan paginasi (npm test) lulus 100%.
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import pg from "pg";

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
    const sampleProjects = [
      {
        id: 1,
        kode_arsip: "ARS-2026-BM-001",
        tahun: 2023,
        division_id: 1,
        program: "Program Penyelenggaraan Jalan Kota",
        kegiatan: "Penyelenggaraan Jalan dan Jembatan",
        sub_kegiatan: "Rekonstruksi dan Peningkatan Struktur Jalan Malioboro - Ahmad Yani",
        lokasi: "Kawasan Malioboro, Kemantren Danurejan & Gedongtengen, Kota Yogyakarta",
        nilai_proyek: 2850000000,
        nama_proyek: "Peningkatan Struktur Aspal dan Trotoar Jalan Malioboro Tahap III",
        deskripsi_singkat: "Pekerjaan perkerasan aspal modifikasi, penyesuaian inlet drainase ramah difabel, dan perbaikan penutup utilitas terpadu.",
        file_spk: "/docs/SPK_Malioboro_2026.pdf",
        file_spmk: "/docs/SPMK_Malioboro_2026.pdf",
        file_ba: "/docs/BA_Malioboro_2026.pdf",
        file_spektek: "/docs/SPEKTEK_Malioboro_2026.pdf",
        file_rab: "/docs/RAB_Malioboro_2026.xlsx",
        file_asb_drawing: "/docs/ASB_Drawing_Malioboro_2026.dwg",
        uploaded_at: "2026-02-15 09:30:00",
        uploaded_by: 2,
      },
      {
        id: 2,
        kode_arsip: "ARS-2026-SDA-002",
        tahun: 2026,
        division_id: 2,
        program: "Program Pengelolaan Sumber Daya Air (SDA)",
        kegiatan: "Pengembangan dan Pengelolaan Sistem Drainase Perkotaan",
        sub_kegiatan: "Pembangunan Saluran Drainase Induk Kotabaru",
        lokasi: "Jl. Faridan M. Noto & Jl. Suroto, Kotabaru, Kemantren Gondokusuman",
        nilai_proyek: 1650000000,
        nama_proyek: "Pembangunan Saluran Drainase U-Ditch Tertutup Kotabaru",
        deskripsi_singkat: "Normalisasi dan pemasangan U-Ditch 120x120 cm guna mencegah genangan air saat curah hujan tinggi di simpang Gondokusuman.",
        file_spk: "/docs/SPK_Drainase_Kotabaru.pdf",
        file_spmk: "/docs/SPMK_Drainase_Kotabaru.pdf",
        file_ba: null,
        file_spektek: "/docs/SPEKTEK_Drainase_Kotabaru.pdf",
        file_rab: "/docs/RAB_Drainase_Kotabaru.xlsx",
        file_asb_drawing: null,
        uploaded_at: "2026-03-01 11:20:00",
        uploaded_by: 3,
      },
      {
        id: 3,
        kode_arsip: "ARS-2026-PKP-003",
        tahun: 2026,
        division_id: 3,
        program: "Program Kawasan Permukiman",
        kegiatan: "Peningkatan Kualitas Permukiman Kumuh Perkotaan",
        sub_kegiatan: "Penataan Kawasan Permukiman Bantaran Sungai Code (Ledok Tukangan)",
        lokasi: "Bantaran Sungai Code, Ledok Tukangan, Kemantren Danurejan",
        nilai_proyek: 1980000000,
        nama_proyek: "Penataan Akses Jalan Lingkungan dan Talud Pemukiman Bantaran Sungai Code",
        deskripsi_singkat: "Revitalisasi jalan setapak konblok K-300, perkuatan talud tebing sungai, dan instalasi pengaman anak-anak.",
        file_spk: "/docs/SPK_Code_Tukangan.pdf",
        file_spmk: "/docs/SPMK_Code_Tukangan.pdf",
        file_ba: "/docs/BA_Code_Tukangan.pdf",
        file_spektek: "/docs/SPEKTEK_Code_Tukangan.pdf",
        file_rab: "/docs/RAB_Code_Tukangan.xlsx",
        file_asb_drawing: "/docs/ASB_Drawing_Code_Tukangan.pdf",
        uploaded_at: "2026-03-10 14:15:00",
        uploaded_by: 4,
      },
      {
        id: 4,
        kode_arsip: "ARS-2025-PB-004",
        tahun: 2025,
        division_id: 4,
        program: "Program Penataan Bangunan Gedung",
        kegiatan: "Penyelenggaraan Bangunan Gedung di Wilayah Daerah",
        sub_kegiatan: "Rehabilitasi dan Konservasi Arsitektur Gaya Indis Gedung Pertemuan Kotabaru",
        lokasi: "Kawasan Cagar Budaya Kotabaru, Kemantren Gondokusuman",
        nilai_proyek: 2150000000,
        nama_proyek: "Konservasi Bangunan Warisan Budaya Gedung Balai Pertemuan Kemantren Gondokusuman",
        deskripsi_singkat: "Restorasi atap sirap kayu jati, dinding kapur tras, dan penggantian kusen sesuai kaidah pelestarian cagar budaya DIY.",
        file_spk: "/docs/SPK_Konservasi_Kotabaru.pdf",
        file_spmk: "/docs/SPMK_Konservasi_Kotabaru.pdf",
        file_ba: "/docs/BA_Konservasi_Kotabaru.pdf",
        file_spektek: "/docs/SPEKTEK_Konservasi_Kotabaru.pdf",
        file_rab: "/docs/RAB_Konservasi_Kotabaru.xlsx",
        file_asb_drawing: "/docs/ASB_Drawing_Konservasi_Kotabaru.dwg",
        uploaded_at: "2025-11-20 16:45:00",
        uploaded_by: 5,
      },
      {
        id: 5,
        kode_arsip: "ARS-2025-WAS-005",
        tahun: 2025,
        division_id: 5,
        program: "Program Pengawasan Jasa Konstruksi",
        kegiatan: "Penyelenggaraan Pengawasan dan Pengendalian Pemanfaatan Jasa Konstruksi",
        sub_kegiatan: "Uji Petik Kelaikan Fungsi dan K3 Konstruksi Gedung Komersial Malioboro Mall",
        lokasi: "Jl. Malioboro No. 52-58, Kemantren Danurejan",
        nilai_proyek: 420000000,
        nama_proyek: "Audit Teknis Keselamatan Bangunan Gedung dan Sertifikasi Kelaikan Fungsi (SLF)",
        deskripsi_singkat: "Pengujian Non-Destructive Test (NDT) struktur kolom beton bertulang dan inspeksi hidran pemadam kebakaran gedung.",
        file_spk: "/docs/SPK_Audit_SLF_Malioboro.pdf",
        file_spmk: "/docs/SPMK_Audit_SLF_Malioboro.pdf",
        file_ba: "/docs/BA_Audit_SLF_Malioboro.pdf",
        file_spektek: "/docs/SPEKTEK_Audit_SLF_Malioboro.pdf",
        file_rab: "/docs/RAB_Audit_SLF_Malioboro.xlsx",
        file_asb_drawing: null,
        uploaded_at: "2025-08-18 10:00:00",
        uploaded_by: 6,
      },
      {
        id: 6,
        kode_arsip: "ARS-2025-PAL-006",
        tahun: 2025,
        division_id: 6,
        program: "Program Pengelolaan Air Limbah Domestik",
        kegiatan: "Penyelenggaraan Pengelolaan dan Pengembangan Sistem Air Limbah Domestik",
        sub_kegiatan: "Optimalisasi Jaringan Perpipaan Air Limbah Terpusat (SPALD-T) Kota Yogyakarta",
        lokasi: "Jl. Gambiran, Pandeyan, Kemantren Umbulharjo",
        nilai_proyek: 1350000000,
        nama_proyek: "Rehabilitasi Jaringan Pipa Air Limbah Induk Kawasan Gambiran",
        deskripsi_singkat: "Pemasangan pipa PVC-U SDR-41 diameter 315 mm dan pembangunan 14 titik manhole inspeksi kedap air.",
        file_spk: "/docs/SPK_SPALDT_Gambiran.pdf",
        file_spmk: "/docs/SPMK_SPALDT_Gambiran.pdf",
        file_ba: "/docs/BA_SPALDT_Gambiran.pdf",
        file_spektek: "/docs/SPEKTEK_SPALDT_Gambiran.pdf",
        file_rab: "/docs/RAB_SPALDT_Gambiran.xlsx",
        file_asb_drawing: "/docs/ASB_Drawing_SPALDT_Gambiran.dwg",
        uploaded_at: "2025-09-05 13:20:00",
        uploaded_by: 7,
      },
      {
        id: 7,
        kode_arsip: "ARS-2024-PJU-007",
        tahun: 2024,
        division_id: 7,
        program: "Program Penerangan Jalan Umum",
        kegiatan: "Penyediaan dan Pemeliharaan Prasarana Penerangan Jalan Umum",
        sub_kegiatan: "Pengadaan Lampu LED Smart PJU Hemat Energi Kawasan Kotagede",
        lokasi: "Jl. Mondorakan & Jl. Karanglo, Kemantren Kotagede",
        nilai_proyek: 890000000,
        nama_proyek: "Pemasangan Lampu LED Smart PJU 90 Watt Terintegrasi Smart Lighting Kota",
        deskripsi_singkat: "Penggantian 120 titik lampu son-t boros daya dengan LED Smart controller LoRaWAN hemat energi 60%.",
        file_spk: "/docs/SPK_PJU_Kotagede_2024.pdf",
        file_spmk: "/docs/SPMK_PJU_Kotagede_2024.pdf",
        file_ba: "/docs/BA_PJU_Kotagede_2024.pdf",
        file_spektek: "/docs/SPEKTEK_PJU_Kotagede_2024.pdf",
        file_rab: "/docs/RAB_PJU_Kotagede_2024.xlsx",
        file_asb_drawing: null,
        uploaded_at: "2024-06-12 11:30:00",
        uploaded_by: 8,
      },
      {
        id: 8,
        kode_arsip: "ARS-2024-RSN-008",
        tahun: 2024,
        division_id: 8,
        program: "Program Pengelolaan Rusunawa",
        kegiatan: "Pemeliharaan dan Perawatan Fasilitas Bangunan Rusunawa",
        sub_kegiatan: "Peremajaan Sistem Pompa Distribusi Air Bersih Blok A dan Blok B",
        lokasi: "Rusunawa Bener, Kelurahan Bener, Kemantren Tegalrejo",
        nilai_proyek: 375000000,
        nama_proyek: "Overhaul Pompa Pendorong dan Tangki Tandon Rusunawa Bener",
        deskripsi_singkat: "Penggantian 2 unit pompa booster 5.5 HP dan pipa riser galvanis 3 inch untuk pasokan air bersih 96 unit hunian.",
        file_spk: "/docs/SPK_Rusunawa_Bener_2024.pdf",
        file_spmk: "/docs/SPMK_Rusunawa_Bener_2024.pdf",
        file_ba: "/docs/BA_Rusunawa_Bener_2024.pdf",
        file_spektek: "/docs/SPEKTEK_Rusunawa_Bener_2024.pdf",
        file_rab: "/docs/RAB_Rusunawa_Bener_2024.xlsx",
        file_asb_drawing: "/docs/ASB_Drawing_Rusunawa_Bener_2024.dwg",
        uploaded_at: "2024-09-14 08:30:00",
        uploaded_by: 9,
      },
      {
        id: 9,
        kode_arsip: "ARS-2025-SEKR-009",
        tahun: 2025,
        division_id: 9,
        program: "Program Penunjang Urusan Pemerintahan Daerah",
        kegiatan: "Perencanaan, Penganggaran, dan Evaluasi Kinerja Perangkat Daerah",
        sub_kegiatan: "Penyusunan Rencana Kerja (Renja) dan Laporan Akuntabilitas Kinerja (LAKIP)",
        lokasi: "Kantor DPUPKP Kota Yogyakarta, Jl. Kenari No. 56",
        nilai_proyek: 185000000,
        nama_proyek: "Dokumentasi dan Pengesahan Laporan Kinerja Tahunan & Evaluasi Anggaran 2025",
        deskripsi_singkat: "Penyusunan berkas pertanggungjawaban program fisik dan non-fisik instansi, rekapitulasi audit Inspektorat, dan publikasi kinerja.",
        file_spk: "/docs/SPK_Renja_Sekretariat_2025.pdf",
        file_spmk: "/docs/SPMK_Renja_Sekretariat_2025.pdf",
        file_ba: "/docs/BA_Renja_Sekretariat_2025.pdf",
        file_spektek: "/docs/SPEKTEK_Renja_Sekretariat_2025.pdf",
        file_rab: "/docs/RAB_Renja_Sekretariat_2025.xlsx",
        file_asb_drawing: null,
        uploaded_at: "2025-12-05 15:10:00",
        uploaded_by: 10,
      },
      {
        id: 10,
        kode_arsip: "ARS-2024-BM-010",
        tahun: 2019,
        division_id: 1,
        program: "Program Penyelenggaraan Jalan Kota",
        kegiatan: "Penyelenggaraan Jalan dan Jembatan",
        sub_kegiatan: "Pemeliharaan Berkala Jembatan Sayidan",
        lokasi: "Jembatan Sayidan, Jl. Panembahan Senopati, Kemantren Gondomanan",
        nilai_proyek: 920000000,
        nama_proyek: "Pemeliharaan Struktur Gelagar Baja dan Penggantian Expansion Joint Jembatan Sayidan",
        deskripsi_singkat: "Sandblasting anti-karat struktur gelagar bawah, perbaikan expansion joint karet baja, dan pengecatan ornamen artistik.",
        file_spk: "/docs/SPK_Jembatan_Sayidan_2024.pdf",
        file_spmk: "/docs/SPMK_Jembatan_Sayidan_2024.pdf",
        file_ba: "/docs/BA_Jembatan_Sayidan_2024.pdf",
        file_spektek: "/docs/SPEKTEK_Jembatan_Sayidan_2024.pdf",
        file_rab: "/docs/RAB_Jembatan_Sayidan_2024.xlsx",
        file_asb_drawing: "/docs/ASB_Drawing_Jembatan_Sayidan_2024.dwg",
        uploaded_at: "2024-10-02 11:00:00",
        uploaded_by: 2,
      },
      {
        id: 11,
        kode_arsip: "ARS-2025-BM-011",
        tahun: 2025,
        division_id: 1,
        program: "Program Penyelenggaraan Jalan Kota",
        kegiatan: "Penyelenggaraan Jalan dan Jembatan",
        sub_kegiatan: "Pelebaran dan Trotoarisasi Jalan Kusumanegara",
        lokasi: "Jl. Kusumanegara, Kemantren Umbulharjo",
        nilai_proyek: 3100000000,
        nama_proyek: "Peningkatan Jalan dan Jalur Pejalan Kaki Terintegrasi Jalan Kusumanegara",
        deskripsi_singkat: "Pekerjaan pelebaran badan jalan 1.5 meter sisi utara dan trotoarisasi batu andesit sepanjang 1.2 km.",
        file_spk: "/docs/SPK_Kusumanegara_2025.pdf",
        file_spmk: "/docs/SPMK_Kusumanegara_2025.pdf",
        file_ba: "/docs/BA_Kusumanegara_2025.pdf",
        file_spektek: "/docs/SPEKTEK_Kusumanegara_2025.pdf",
        file_rab: "/docs/RAB_Kusumanegara_2025.xlsx",
        file_asb_drawing: "/docs/ASB_Kusumanegara_2025.dwg",
        uploaded_at: "2025-05-14 09:15:00",
        uploaded_by: 2,
      },
      {
        id: 12,
        kode_arsip: "ARS-2024-SDA-012",
        tahun: 2024,
        division_id: 2,
        program: "Program Pengelolaan Sumber Daya Air (SDA)",
        kegiatan: "Pengembangan dan Pengelolaan Sistem Drainase Perkotaan",
        sub_kegiatan: "Rehabilitasi Pintu Air dan Rumah Pompa Sungai Winongo",
        lokasi: "Bantaran Sungai Winongo, Kemantren Ngampilan",
        nilai_proyek: 760000000,
        nama_proyek: "Overhaul Pintu Air Otomatis dan Pengadaan Pompa Celup Banjir Winongo",
        deskripsi_singkat: "Pemasangan motor listrik penggerak pintu air darurat banjir dan 1 unit pompa submersible kapasitas 150 liter/detik.",
        file_spk: "/docs/SPK_Pompa_Winongo_2024.pdf",
        file_spmk: "/docs/SPMK_Pompa_Winongo_2024.pdf",
        file_ba: "/docs/BA_Pompa_Winongo_2024.pdf",
        file_spektek: "/docs/SPEKTEK_Pompa_Winongo_2024.pdf",
        file_rab: "/docs/RAB_Pompa_Winongo_2024.xlsx",
        file_asb_drawing: "/docs/ASB_Pompa_Winongo_2024.pdf",
        uploaded_at: "2024-04-19 13:40:00",
        uploaded_by: 3,
      },
    ];

    for (const p of sampleProjects) {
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
    console.log(`[OK] 12 data proyek pengujian berhasil diisikan ke project_data.`);
    console.log("[SUKSES] Database CI siap digunakan untuk pengujian otomatis!\n");
  } catch (err) {
    console.error("[ERROR] Gagal inisialisasi database CI:", err);
    process.exit(1);
  } finally {
    await client.end();
  }
}

seedCI();
