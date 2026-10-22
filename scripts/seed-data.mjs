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
export const PROJECTS = [];


/** Kata sandi awal untuk seluruh akun User Biasa. */
export const DEFAULT_USER_PASSWORD = "user123";

/** Kata sandi awal untuk akun Super Admin. */
export const DEFAULT_ADMIN_PASSWORD = "admin123";
