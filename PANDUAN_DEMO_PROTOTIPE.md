# PANDUAN RUNNING & DEMO PROTOTIPE WEBSITE
## Sistem Digitalisasi Dokumen Terintegrasi Berbasis RBAC
**Mitra:** Dinas Pekerjaan Umum Perumahan dan Kawasan Permukiman (DPUPKP) Kota Yogyakarta  
**Universitas:** Universitas Muhammadiyah Yogyakarta (UMY) — 2026

---

## 1. Cara Menjalankan Aplikasi di Komputer / Laptop Demo

Buka terminal di folder proyek (PowerShell / Command Prompt), lalu jalankan perintah berikut:

### Persiapan Awal (sekali saja):
```bash
npm install          # pasang dependensi
npm run db:seed      # bangun basis data + 10 akun + 12 arsip contoh
```

### Mode Development (Direkomendasikan saat Demo):
```bash
npm run dev
```
Buka browser ke alamat: **`http://localhost:3000`**

### Mode Production (Kecepatan Maksimal):
```bash
npm run build
npm run start
```
Buka browser ke alamat: **`http://localhost:3000`**

> **Catatan:** untuk mode produksi, salin `.env.example` menjadi `.env.local` lalu isi `SESSION_SECRET` dengan nilai acak minimal 32 karakter sebelum menjalankan `npm run build`.

---

## 2. Daftar Akun Pengguna untuk Demonstrasi

Basis data lokal SQLite (`data/dpupkp.sqlite`) dapat dibangun dengan `npm run db:seed` dan telah diisi lengkap dengan **10 akun pengguna** sesuai spesifikasi DPUPKP Kota Yogyakarta. Seluruh kata sandi disimpan sebagai *hash bcrypt* (bukan teks biasa) sebagai penerapan prinsip keamanan data.

| No | Tipe Peran (*Role*) | Unit Kerja / Bidang | Username | Password |
| :-: | :--- | :--- | :--- | :--- |
| **1** | **Super Admin** | Pengelola Pusat DPUPKP | `superadmin` | `admin123` |
| **2** | **User Biasa** | Bidang Bina Marga (Jalan & Jembatan) | `bidang_binamarga` | `user123` |
| **3** | **User Biasa** | Bidang Sumber Daya Air & Drainase | `bidang_sda` | `user123` |
| **4** | **User Biasa** | Bidang Perumahan & Kawasan Permukiman | `bidang_pkp` | `user123` |
| **5** | **User Biasa** | Bidang Penataan Bangunan & Gedung Daerah | `bidang_penataanbangunan` | `user123` |
| **6** | **User Biasa** | Bidang Pengawasan & Regulasi Jasa Konstruksi | `bidang_pengawasan` | `user123` |
| **7** | **User Biasa** | UPT Pengelolaan Air Limbah (PAL) | `upt_pal` | `user123` |
| **8** | **User Biasa** | UPT Penerangan Jalan Umum (PJU) | `upt_pju` | `user123` |
| **9** | **User Biasa** | UPT Rusunawa Bener | `upt_rusunawa` | `user123` |
| **10** | **User Biasa** | Sekretariat DPUPKP | `sekretariat` | `user123` |

> **Tips Saat Demo:** Di halaman Login telah disediakan tombol **"Quick Fill (Demo)"** di bawah form login sehingga Anda bisa langsung mengklik tombol **"Super Admin"** atau **"User Biasa"** tanpa perlu mengetik manual di depan audiens.

---

## 3. Skenario Alur Demonstrasi (Untuk Dosen / Mitra)

Berikut adalah urutan presentasi yang terstruktur dan memikat:

### Skenario 0: Halaman Landing Page Publik (Pembuka)
1. **Buka `http://localhost:3000`** tanpa login — **halaman ini dapat diakses tanpa akun**.
2. **Hero**: Tunjukkan judul sistem, nama dinas, dan identitas visual (lambang, palet warna, tipografi).
3. **Strip Statistik Live**: Angka pada kartu (jumlah arsip, unit kerja, total nilai kontrak) **diambil langsung dari basis data** — ini poin kebaruan: buka Dashboard, angka pada kedua tempat selalu sama.
4. **Paket Strategis**: Enam paket yang selama ini tersebar di situs Google Sites kini tertata rapi dengan foto, deskripsi, dan tautan.
5. **Cara Kerja Sistem**: Tunjukkan **Matriks Hak Akses RBAC** — tunjukkan perbedaan tegas antara Super Admin (bisa hapus, bisa kelola pengguna) dan User Biasa (hanya divisinya sendiri).
6. **Berita Proyek**: Daftar berita tertaut ke sumber resmi (Warta Jogja, Radar Jogja, Jogjapolitan).
7. **Klik "Masuk ke Sistem"** untuk masuk ke aplikasi.

> **Pesan kunci untuk presentasi:** "Dulu seluruh arsip tersebar di Google Sites dan Google Drive. Sekarang terpusat dalam satu basis data dengan hak akses yang berbeda untuk setiap unit kerja."

### Skenario A: Demonstrasi Peran Super Admin (Pak Budi / Pengelola Pusat)
1. **Login:** Klik tombol *Quick Fill Super Admin*, lalu klik **Masuk ke Sistem**.
2. **Dashboard Eksekutif:**
   - Tunjukkan **4 Kartu Ringkasan Statistik** di bagian atas: *Total Arsip*, *Arsip Bidang Saya (Semua Bidang)*, *File Terbaru (30 Hari)*, dan *Dokumen Belum Lengkap*.
   - Jelaskan bahwa hanya Super Admin yang memiliki hak melihat ringkasan statistik menyeluruh ini.
3. **Pencarian & Filter Instan:**
   - Coba ketik di kotak pencarian: misalnya `"Malioboro"`, `"Drainase"`, atau `"Integritas"`.
   - Gunakan filter *Tahun* (2026, 2025, 2024), filter *Bidang*, atau filter *Status Dokumen* (Lengkap vs Belum Lengkap).
4. **Detail Arsip & 6 Dokumen Wajib:**
   - Klik ikon **Lihat Detail** (ikon mata) pada salah satu baris proyek.
   - Perlihatkan status kelengkapan 6 dokumen fisik proyek:
     1. SPK (Surat Perintah Kerja)
     2. SPMK (Surat Perintah Mulai Kerja)
     3. BA / BAST (Berita Acara Serah Terima)
     4. Spektek (Spesifikasi Teknis)
     5. RAB (Rencana Anggaran Biaya)
     6. As-Built Drawing (Gambar Terlaksana)
   - Klik salah satu tombol **Unduh / Pratinjau** untuk menunjukkan berkas digital dapat dibuka secara instan.
5. **Kelola Pengguna (*Manage Users*):**
   - Klik menu **Kelola Pengguna** di sidebar kiri.
   - Tunjukkan daftar ke-10 pengguna instansi beserta divisi dan hak aksesnya.
   - Jelaskan bahwa menu ini hanya dapat diakses oleh Super Admin.
6. **Wewenang Eksklusif Hapus (*Delete*):**
   - Tunjukkan tombol **Hapus** (ikon tempat sampah warna merah) pada tabel arsip yang hanya muncul untuk Super Admin dengan proteksi modal konfirmasi.

---

### Skenario B: Demonstrasi Peran User Biasa (Sesuai Catatan Revisi Mitra)
1. **Logout & Login Ulang:** Logout dari Super Admin, lalu klik tombol *Quick Fill User Biasa (Bina Marga)* dan klik **Masuk ke Sistem**.
2. **Perbedaan Tampilan Dashboard (Sesuai Revisi):**
   - **TIDAK ADA kartu statistik ataupun diagram** (sesuai instruksi revisi: statistik hanya untuk Super Admin).
   - Sebagai gantinya, langsung muncul **Banner Identitas Bidang & Tabel Data Arsip Seluruh Bidang**.
3. **Transparansi Lintas Bidang (*View Access*):**
   - Tunjukkan bahwa staf Bina Marga **tetap dapat melihat seluruh arsip bidang lain** (misalnya arsip SDA, IPAL, Rusunawa, Cagar Budaya Kotabaru) guna transparansi koordinasi pekerjaan di lingkungan DPUPKP.
4. **Proteksi Otoritas Tulis (*Create & Edit Access*):**
   - Klik menu **Tambah Arsip Baru**: perhatikan kolom *Bidang / Unit Kerja* otomatis terkunci ke **Bidang Bina Marga** dan tidak bisa diubah ke bidang lain.
   - Kembali ke tabel: perhatikan tombol **Edit** (ikon pensil) **hanya aktif** pada baris proyek milik Bidang Bina Marga. Untuk proyek milik bidang lain, tombol edit otomatis dikunci/dinonaktifkan (*View Only*).
5. **Proteksi Wewenang Hapus (*No Delete Access*):**
   - Perhatikan bahwa kolom aksi untuk User Biasa **sama sekali tidak menampilkan tombol Hapus**.
   - Menu **Kelola Pengguna** di sidebar kiri juga **disembunyikan secara otomatis**.

---

### Skenario C: Demonstrasi Tambah Dokumen Baru (*No Size Limit*)
1. Klik **Tambah Arsip Baru**.
2. Isi data formulir:
   - Kode Arsip: contoh `ARS-2026-BM-013`
   - Tahun: `2026`
   - Program, Kegiatan, Sub Kegiatan, Lokasi, Nilai Proyek (misal: Rp 1.500.000.000)
   - Nama Proyek: contoh `Peningkatan Jalan Malioboro Zona Selatan`
3. Unggah lampiran berkas (format PDF, DWG, XLSX, DOCX, dan format arsip lainnya yang relevan; tanpa batas ukuran praktis — bawaan 2 GB dan dapat dikonfigurasi).
4. Klik **Simpan Arsip Proyek**. Data akan langsung tersimpan ke basis data SQLite dan muncul di tabel utama!

---

## 4. Keunggulan Prototipe yang Dapat Disampaikan Saat Presentasi

1. **Menggantikan Google Sites yang Tidak Terstruktur:**
   - Dulu berkas berceceran di Google Drive / Google Sites tanpa basis data relasional.
   - Sekarang terpusat dalam basis data relasional dengan metadata terstruktur (9 atribut + 6 jenis dokumen standar).
2. **Implementasi RBAC Sesuai Regulasi:**
   - 10 pengguna representatif dari 5 Bidang, 3 UPT, 1 Sekretariat, dan 1 Super Admin.
   - Menghindari insiden penghapusan tidak disengaja (*human error*).
   - Otorisasi ditegakkan di **lapisan server**, bukan sekadar menyembunyikan tombol di antarmuka — sehingga tidak dapat dilewati dengan memanipulasi tampilan.
3. **Dukungan Audit & Pengecekan Integritas Daerah:**
   - Pencarian berbasis tabel instan (dalam hitungan detik) dengan *debounce* agar tetap responsif.
   - Paginasi dilakukan di sisi server sehingga performa tetap baik pada data bertumbuh.
   - Indikator status kelengkapan dokumen (*Lengkap* vs *Belum Lengkap*) memudahkan identifikasi proyek yang belum melengkapi Berita Acara atau As-Built Drawing.
4. **Keamanan Data yang Sesuai Prinsip *Defense in Depth*:**
   - Kata sandi disimpan sebagai *hash bcrypt*, tidak pernah dikirim ke peramban.
   - Sesi pengguna ditandatangani HMAC-SHA256 sehingga cookie tidak dapat dipalsukan.
   - Dokumen arsip hanya dapat diunduh oleh pengguna yang telah login.
   - Pembatasan laju login mencegah serangan *brute force*.
5. **Teknologi Modern & Ringan:**
   - Menggunakan Next.js 16 (App Router), TypeScript, Tailwind CSS v4, Lucide Icons, dan SQLite lokal portable yang tidak memerlukan instalasi server database rumit saat demonstrasi offline.
