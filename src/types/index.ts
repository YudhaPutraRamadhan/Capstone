export interface Role {
  id: number;
  role_name: string;
}

export interface Division {
  id: number;
  division_name: string;
  type: "Bidang" | "UPT" | "Sekretariat";
  code: string;
}

export interface User {
  id: number;
  name: string;
  username: string;
  /**
   * Hash bcrypt dari kata sandi.
   *
   * Field ini TIDAK pernah dikirim ke browser. Seluruh query pada
   * `/api/users` sengaja tidak memilih kolom ini.
   */
  password: string;
  role_id: number;
  division_id: number | null;
}

/**
 * Bentuk pengguna yang aman untuk dikirim ke klien.
 */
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
  kode_arsip: string;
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
  uploaded_at: string;
  uploaded_by: number;
}

export interface ProjectDataWithDivision extends ProjectData {
  division_name: string;
  division_code: string;
  uploader_name: string;
}

export interface DashboardStats {
  total_arsip: number;
  arsip_bidang_saya: number;
  file_terbaru: number;
  dokumen_belum_lengkap: number;
  arsip_per_bidang: { division_name: string; count: number }[];
  arsip_per_tahun: { tahun: number; count: number }[];
  status_dokumen: { status: string; count: number }[];
}
