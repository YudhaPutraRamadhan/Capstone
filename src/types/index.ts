/**
 * Tipe data global aplikasi pengarsipan DPUPKP Kota Yogyakarta.
 */

export interface Role {
  id: number;
  role_name: string;
}

export interface Division {
  id: number;
  division_name: string;
  type: string;
  code: string;
}

export interface User {
  id: number;
  name: string;
  username: string;
  password?: string;
  role_id: number;
  division_id: number | null;
}

export interface UserWithRelations extends User {
  role_name: string;
  division_name: string | null;
  division_code: string | null;
}

export interface UserPublic {
  id: number;
  name: string;
  username: string;
  role_id: number;
  role_name: string;
  division_id: number | null;
  division_name: string | null;
  division_code: string | null;
}

export interface SessionUser {
  id: number;
  name: string;
  username: string;
  role_id: number;
  role_name: string;
  division_id: number | null;
  division_name: string | null;
  division_code: string | null;
}

export interface ProjectData {
  id: number;
  version: number;
  updated_at: string;
  kode_arsip: string;
  kode_klasifikasi_arsip: string | null;
  tahun: number;
  division_id: number;
  program: string;
  kegiatan: string;
  sub_kegiatan: string;
  lokasi: string;
  nilai_proyek: number;
  nama_proyek: string;
  deskripsi_singkat: string;
  file_spk: string | null;
  file_spmk: string | null;
  file_ba: string | null;
  file_spektek: string | null;
  file_rab: string | null;
  file_asb_drawing: string | null;
  has_spk?: boolean;
  has_spmk?: boolean;
  has_ba?: boolean;
  has_spektek?: boolean;
  has_rab?: boolean;
  has_asb_drawing?: boolean;
  uploaded_at: string;
  uploaded_by: number;
  is_deleted?: boolean;
  deleted_at?: string | null;
  deleted_by?: number | null;
}

export interface ArchiveClassification {
  code: string;
  title: string;
  source_page: number;
}

export interface ProjectDataWithDivision extends ProjectData {
  division_name: string;
  division_code: string;
  uploader_name: string;
  deleted_by_name?: string | null;
}

export interface DashboardStats {
  total_arsip: number;
  total_nilai_proyek: number;
  arsip_bidang_saya: number;
  file_terbaru: number;
  dokumen_belum_lengkap: number;
  arsip_per_bidang: { division_name: string; count: number }[];
  arsip_per_tahun: { tahun: number; count: number }[];
  status_dokumen: { status: string; count: number }[];
  total_kunjungan_tahunan?: number;
  pengunjung_unik_tahunan?: number | null;
  tren_kunjungan_tahunan?: {
    month_label: string;
    total_akses: number;
    unique_visitors: number | null;
  }[];
}


export interface GuestBookEntry {
  id: number;
  nama: string;
  alamat: string;
  no_telp: string;
  keperluan?: string | null;
  ip_address?: string | null;
  user_agent?: string | null;
  created_at: string;
}
