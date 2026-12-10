# Dokumen Test Case — Sistem Digitalisasi Arsip Proyek Strategis DPUPKP Kota Yogyakarta

> [!NOTE]
> Dokumen ini memuat **4 kategori pengujian**: Unit Testing, Functional Testing, Usability Testing, dan Security Testing. Seluruh test case disesuaikan dengan spesifikasi dan fitur aplikasi web arsip DPUPKP berbasis Next.js 16 + TypeScript + PostgreSQL dengan RBAC (Super Admin & User Biasa).

---

## 1. UNIT TESTING

Unit Testing menguji **fungsi atau modul individual** secara terisolasi untuk memastikan setiap komponen terkecil sistem berjalan sesuai spesifikasi.

Jalankan `npm ci`, lalu `npm run test:unit`. Gunakan `npm run test:unit -- --coverage` untuk membuat laporan HTML di `coverage/lcov-report/index.html`. Pengujian Jest berjalan di Node.js dengan fixture sintetis dan mock PostgreSQL.

Hasil pada 3 Desember 2026 dengan Jest 30.5.2 dan Node.js 22.17.1 adalah **150 skenario lulus dari 8 suite**. Pada 12 berkas yang diukur, cakupan baris mencapai **87,70%** dan cakupan cabang **86,68%**.

### 1.1 Modul Autentikasi & Sesi

| ID | Komponen yang Diuji | Skenario Pengujian | Input | Output yang Diharapkan | Status |
|:---:|:---|:---|:---|:---|:---:|
| UT-01 | `hashPassword()` | Hash kata sandi teks biasa dengan bcrypt | `"kata-sandi-uji"` | String hash bcrypt (diawali `$2b$10$`), panjang 60 karakter | Lulus |
| UT-02 | `verifyPassword()` | Verifikasi kata sandi benar terhadap hash | `"kata-sandi-uji"` + hash fixture | `true` | Lulus |
| UT-03 | `verifyPassword()` | Verifikasi kata sandi salah terhadap hash | `"salah123"` + hash fixture | `false` | Lulus |
| UT-04 | `verifyPassword()` | Input kosong (empty string) | `""`, `""` | `false` (tidak melempar error) | Lulus |
| UT-05 | `verifyPassword()` | Input `null`/`undefined` sebagai hash | `"kata-sandi-uji"`, hash `null` atau `undefined` | `false` (tidak melempar error) | Lulus |
| UT-06 | `isHashedPassword()` | Deteksi string yang sudah di-hash bcrypt | Hash fixture | `true` | Lulus |
| UT-07 | `isHashedPassword()` | Deteksi string plaintext (belum di-hash) | `"kata-sandi-uji"` | `false` | Lulus |
| UT-08 | `signSession()` | Membuat token sesi bertanda tangan HMAC-SHA256 | ID pengguna, versi kata sandi, dan status wajib ganti kata sandi | Token format `<base64url>.<base64url>` | Lulus |
| UT-09 | `verifySessionToken()` | Verifikasi token sesi yang sah | Token dari `signSession()` | ID pengguna, versi kata sandi, dan status wajib ganti kata sandi | Lulus |
| UT-10 | `verifySessionToken()` | Tolak token dengan tanda tangan yang berubah | Token fixture dengan satu karakter tanda tangan berbeda | `null` | Lulus |
| UT-11 | `verifySessionToken()` | Verifikasi batas kedaluwarsa | Waktu 1 ms sebelum `exp` dan tepat pada `exp` | Sesi valid sebelum batas dan `null` pada batas | Lulus |
| UT-12 | `verifySessionToken()` | Tolak token dengan jumlah segmen yang salah | Token tanpa pemisah atau dengan segmen tambahan | `null` | Lulus |
| UT-13 | `verifySessionToken()` | Tolak token kosong atau `undefined` | `""` atau `undefined` | `null` | Lulus |
| UT-14 | `verifySessionToken()` | Tolak payload sesi di luar kontrak | ID nol, versi kata sandi negatif, atau status wajib ganti kata sandi kosong | `null` | Lulus |
| UT-15 | `signSession()` | Payload menyertakan waktu kedaluwarsa | Sesi biasa dan sesi wajib ganti kata sandi | `exp` mengikuti durasi 8 jam atau 10 menit sesuai status sesi | Lulus |

### 1.2 Modul Otorisasi (RBAC)

| ID | Komponen yang Diuji | Skenario Pengujian | Input | Output yang Diharapkan | Status |
|:---:|:---|:---|:---|:---|:---:|
| UT-16 | `canArchive()` | Super Admin pada arsip aktif lintas bidang | Super Admin, target aktif | Seluruh operasi arsip diizinkan | Lulus |
| UT-17 | `canArchive()` | Staf pada arsip aktif bidang sendiri | Staf dan arsip dengan bidang sama | Lihat, edit, unduh, ekspor, tambah, dan unggah diizinkan | Lulus |
| UT-18 | `canArchive()` | Staf pada arsip aktif bidang lain | Staf dan arsip dengan bidang berbeda | Lihat, ekspor metadata, dan kemampuan unggah diizinkan | Lulus |
| UT-19 | `canArchive()` | Tamu pada katalog publik | Aktor `null`, katalog publik | Lihat dan ekspor metadata diizinkan | Lulus |
| UT-20 | `canArchive()` | Pengguna eksternal pada katalog publik | `role_id=3`, katalog publik | Lihat dan ekspor metadata diizinkan | Lulus |
| UT-21 | `canArchive()` | Tamu pada arsip internal | Aktor `null`, arsip internal | Seluruh operasi ditolak | Lulus |
| UT-22 | `canArchive()` | Pengguna eksternal pada arsip internal | `role_id=3`, arsip internal | Seluruh operasi ditolak | Lulus |
| UT-23 | `canArchive()` | Super Admin pada kotak sampah | Super Admin, target terhapus | Lihat, unduh, ekspor, hapus, dan restore diizinkan | Lulus |
| UT-24 | `canArchive()` | Staf pada kotak sampah bidang sendiri | Staf dan arsip terhapus dengan bidang sama | Seluruh operasi ditolak | Lulus |
| UT-25 | `canArchive()` | Tamu pada arsip terhapus di katalog publik | Aktor `null`, target publik terhapus | Seluruh operasi ditolak | Lulus |
| UT-26 | `canArchive()` | Staf tanpa bidang pada arsip internal | `role_id=2`, `division_id=null` | Seluruh operasi ditolak | Lulus |

### 1.3 Modul Rate Limiting

| ID | Komponen yang Diuji | Skenario Pengujian | Input | Output yang Diharapkan | Status |
|:---:|:---|:---|:---|:---|:---:|
| UT-27 | `beginLoginAttempt()` | Reservasi percobaan diizinkan | Mock DB mengembalikan percobaan pertama | `allowed=true`, token dibuat, waktu tunggu 0 | Lulus |
| UT-28 | `beginLoginAttempt()` | Reservasi percobaan kelima | Mock DB mengembalikan waktu blokir 10 menit | Percobaan diizinkan dengan `retryAfterMs=600000` | Lulus |
| UT-29 | `beginLoginAttempt()` | Reservasi ditolak karena blokir | Mock DB menolak reservasi dan mengembalikan waktu tunggu | `allowed=false` dan waktu tunggu diteruskan | Lulus |
| UT-30 | `resetLoginAttempts()` | Reset setelah login berhasil | Kunci pengguna dan token reservasi | Permintaan hapus menggunakan hash kunci dan token reservasi yang sama | Lulus |

### 1.4 Modul Cookie Sesi

| ID | Komponen yang Diuji | Skenario Pengujian | Input | Output yang Diharapkan | Status |
|:---:|:---|:---|:---|:---|:---:|
| UT-31 | `createSessionCookie()` | Buat cookie sesi lengkap | `SessionState` valid | String mengandung `dpupkp_session=`, `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age=28800` | Lulus |
| UT-32 | `clearSessionCookie()` | Buat cookie penghapus sesi | *(tanpa parameter)* | String mengandung `dpupkp_session=`, `Path=/`, `Max-Age=0` | Lulus |
| UT-33 | `createSessionCookie()`, `clearSessionCookie()` | Mode produksi menyertakan `Secure` | `NODE_ENV=production` | Kedua cookie mengandung `Secure`. Cookie onboarding memiliki `Max-Age=600`. | Lulus |

### 1.5 Skenario tambahan

- Kata sandi minimal 6 karakter dan maksimal 72 byte, termasuk input multibyte dan kata sandi demo lama.
- Validasi kode bidang, kode arsip manual, nilai dan teks proyek, serta nama, username, telepon, dan kontak.
- Konflik kode arsip, versi arsip yang wajib dikirim, dan respons ketika formulir memakai versi kedaluwarsa.
- Redaksi lampiran lintas bidang, jumlah dan kelengkapan dokumen, format dan ukuran berkas pada formulir, serta bukti unggahan yang terikat ke pengunggah dan kedaluwarsa.

---

## 2. FUNCTIONAL TESTING

Functional Testing menguji **fungsionalitas end-to-end** sistem untuk memverifikasi bahwa setiap fitur bekerja sesuai spesifikasi kebutuhan mitra DPUPKP.

Playwright menjalankan alur browser dan pemeriksaan API terhadap build standalone dengan PostgreSQL sementara. Runner membuat database, akun, dan direktori upload fixture sendiri, lalu membersihkannya setelah pengujian selesai.

```powershell
npm ci
npx playwright install chromium
$env:PG_BIN = 'C:\Program Files\PostgreSQL\17\bin'
npm run test:functional
```

Sesuaikan `PG_BIN` dengan lokasi binari PostgreSQL atau gunakan `PATH` jika `initdb` dan `pg_ctl` sudah tersedia. Jika Chrome sudah terpasang, gunakan `$env:E2E_CHANNEL = 'chrome'` sebagai pengganti pemasangan Chromium. Hasil Playwright tersedia di `playwright-report/index.html`.

Pada 3 Desember 2026, **36 tes Playwright lulus** dan memverifikasi **59 skenario FT** pada Chrome dan PostgreSQL 17. Pengujian validasi lampiran mencakup formulir dan API.

### 2.1 Fitur Login (Autentikasi)

| ID | Fitur yang Diuji | Skenario Pengujian | Langkah Pengujian | Hasil yang Diharapkan | Status |
|:---:|:---|:---|:---|:---|:---:|
| FT-01 | Login Super Admin | Login dengan kredensial Super Admin yang benar | 1. Buka halaman `/login` 2. Masukkan username `superadmin` dan kata sandi akun 3. Klik tombol "Login" | Login pertama mengarah ke `/ganti-password`. Setelah diganti, dashboard tersedia dengan hak akses penuh | Lulus |
| FT-02 | Login User Biasa | Login dengan kredensial User Biasa yang benar | 1. Buka halaman `/login` 2. Masukkan username `bidang_binamarga` dan kata sandi akun 3. Klik tombol "Login" | Login pertama mengarah ke `/ganti-password`. Setelah diganti, dashboard tersedia sesuai hak divisi Bina Marga | Lulus |
| FT-03 | Login gagal (password salah) | Login dengan password yang salah | 1. Buka halaman `/login` 2. Masukkan username `superadmin` dan password `salah` 3. Klik tombol "Login" | Login ditolak (401), pesan error "Username atau password salah" | Lulus |
| FT-04 | Login gagal (username tidak ada) | Login dengan username yang tidak terdaftar | 1. Masukkan username `tidakada` dan kata sandi akun 2. Klik tombol "Login" | Login ditolak (401), pesan error "Username atau password salah" | Lulus |
| FT-05 | Login gagal dengan isian kosong | Formulir dan API mewajibkan isian login | Klik Login tanpa mengisi form, lalu uji permintaan API kosong di fixture | Browser memfokuskan isian wajib dan API merespons 400 | Lulus |
| FT-06 | Login alias `admin` → `superadmin` | Login dengan alias username | 1. Masukkan username `admin` dan kata sandi akun 2. Klik "Login" | Login berhasil karena alias `admin` dimapping ke `superadmin` | Lulus |

### 2.2 Fitur Logout

| ID | Fitur yang Diuji | Skenario Pengujian | Langkah Pengujian | Hasil yang Diharapkan | Status |
|:---:|:---|:---|:---|:---|:---:|
| FT-07 | Logout berhasil | Pengguna keluar dari sistem | 1. Login sebagai Super Admin 2. Klik tombol "Keluar" pada sidebar | Cookie sesi dihapus (`Max-Age=0`), redirect ke `/login` | Lulus |
| FT-08 | Akses dashboard setelah logout | Mengakses halaman terproteksi setelah logout | 1. Logout dari sistem 2. Akses `/dashboard` secara langsung | Redirect otomatis ke `/login` (302/307) | Lulus |

### 2.3 Fitur Dashboard & Tabel Utama

| ID | Fitur yang Diuji | Skenario Pengujian | Langkah Pengujian | Hasil yang Diharapkan | Status |
|:---:|:---|:---|:---|:---|:---:|
| FT-09 | Tampilan Dashboard Super Admin | Ringkasan arsip tampil sebelum daftar | Login Super Admin dan buka Dashboard | Ringkasan menampilkan total arsip dan arsip belum lengkap di atas daftar | Lulus |
| FT-10 | Tampilan Dashboard staf | Staf melihat identitas bidangnya | Login staf Bina Marga dan buka Dashboard | Identitas bidang tampil. Ringkasan Super Admin hanya tampil untuk role yang berhak. | Lulus |
| FT-11 | Tabel arsip menampilkan semua data | Semua pengguna dapat melihat data lintas bidang | 1. Login sebagai User Biasa 2. Buka tabel arsip di Dashboard | Tabel menampilkan data arsip dari **semua divisi** (transparansi lintas bidang) | Lulus |

### 2.4 Fitur Pencarian & Filter

| ID | Fitur yang Diuji | Skenario Pengujian | Langkah Pengujian | Hasil yang Diharapkan | Status |
|:---:|:---|:---|:---|:---|:---:|
| FT-12 | Pencarian kata kunci | Cari proyek berdasarkan kode klasifikasi | Ketik `600.1.8.3` di kolom pencarian | Tabel menampilkan arsip dengan kode yang cocok | Lulus |
| FT-13 | Filter berdasarkan tahun | Filter proyek tahun 2025 | Pilih Tahun = `2025` | Arsip fixture tahun 2025 tampil dan arsip pembanding tahun 2026 tidak tampil | Lulus |
| FT-14 | Filter berdasarkan bidang/divisi | Filter proyek Bidang SDA | 1. Pilih dropdown Bidang = `SDA` (`division_id=2`) | Tabel hanya menampilkan proyek milik divisi SDA | Lulus |
| FT-15 | Filter berdasarkan status berkas | Filter proyek dengan status "Lengkap" | 1. Pilih dropdown Status Berkas = `Lengkap` | Tabel hanya menampilkan proyek dengan 6/6 berkas terisi (SPK, SPMK, BA, Spektek, RAB, As-Built Drawing) | Lulus |
| FT-16 | Filter gabungan (tahun + bidang) | Kombinasi beberapa filter sekaligus | 1. Pilih Tahun = `2026` dan Bidang = `BM` | Tabel hanya menampilkan proyek Bidang Bina Marga tahun 2026 | Lulus |
| FT-17 | Reset filter | Mengembalikan filter ke kondisi awal | 1. Terapkan beberapa filter 2. Klik "Reset Filter" | Semua dropdown kembali ke default, tabel menampilkan seluruh data arsip | Lulus |

### 2.5 Fitur Paginasi

| ID | Fitur yang Diuji | Skenario Pengujian | Langkah Pengujian | Hasil yang Diharapkan | Status |
|:---:|:---|:---|:---|:---|:---:|
| FT-18 | Paginasi halaman pertama | Halaman 1 menampilkan data sesuai limit | 1. Akses `GET /api/projects?page=1&limit=5` | Respons berisi `data` (5 item) + metadata `pagination` (page, limit, total, total_pages) | Lulus |
| FT-19 | Paginasi halaman kedua | Halaman 2 tidak beririsan dengan halaman 1 | 1. Bandingkan ID data halaman 1 dan 2 | Tidak ada `id` yang beririsan antara kedua halaman | Lulus |
| FT-20 | Halaman di luar jangkauan | Nomor halaman melebihi total halaman | Akses `GET /api/projects?page=99&limit=5` | API mengembalikan halaman terakhir | Lulus |
| FT-21 | Batas limit maksimum | Limit capped di 100 | 1. Akses `GET /api/projects?page=1&limit=9999` | Pagination menampilkan `limit=100` (bukan 9999) | Lulus |
| FT-22 | Tanpa parameter paginasi | Kompatibilitas backward | 1. Akses `GET /api/projects` tanpa parameter page/limit | Respons berupa array langsung (tanpa objek pagination) | Lulus |

### 2.6 Fitur Tambah Data Proyek (*Create*)

| ID | Fitur yang Diuji | Skenario Pengujian | Langkah Pengujian | Hasil yang Diharapkan | Status |
|:---:|:---|:---|:---|:---|:---:|
| FT-23 | Super Admin tambah proyek | Admin menambah proyek untuk divisi pilihan | Login Super Admin, buka Tambah Arsip, isi metadata untuk divisi SDA, lalu simpan | Data disimpan (201) untuk divisi SDA dan tercatat di log aktivitas | Lulus |
| FT-24 | Staf tambah proyek divisi sendiri | Staf menambah proyek pada bidangnya | Buka Tambah Arsip, isi metadata dan lampirkan SPK, SPMK, dan Berita Acara | Data disimpan (201) dengan bidang staf yang terkunci pada formulir | Lulus |
| FT-25 | User Biasa tambah proyek divisi lain | User mencoba menambah proyek untuk divisi lain | 1. Login User Biasa (Bidang BM, `division_id=1`) 2. POST dengan `division_id=2` (SDA) | Ditolak (403), pesan "Anda hanya memiliki hak untuk menambah data proyek pada divisi Anda sendiri" | Lulus |
| FT-26 | Validasi field wajib kosong | Kirim form tanpa nama proyek | 1. POST `/api/projects` tanpa field `nama_proyek` | Ditolak (400), pesan "Nama proyek wajib diisi" | Lulus |
| FT-27 | Klasifikasi arsip wajib | Kirim arsip baru tanpa klasifikasi | POST dengan `kode_klasifikasi_arsip` kosong | Ditolak (400) dengan pesan "Kode klasifikasi arsip wajib dipilih" | Lulus |
| FT-28 | Validasi tahun anggaran | Tambah dan edit arsip dengan tahun sah atau tidak sah | Kirim tahun 2000 dan 2100, tahun di luar rentang, pecahan, dan tahun yang mengandung huruf | Batas 2000 dan 2100 diterima. Nilai di luar rentang dan format selain bilangan bulat ditolak (400). | Lulus |

### 2.7 Fitur Edit Data Proyek (*Update*)

| ID | Fitur yang Diuji | Skenario Pengujian | Langkah Pengujian | Hasil yang Diharapkan | Status |
|:---:|:---|:---|:---|:---|:---:|
| FT-29 | Super Admin edit proyek lintas divisi | Admin mengedit proyek divisi manapun | 1. Login Super Admin 2. Buka detail proyek divisi SDA 3. Ubah nama proyek 4. Simpan | Data berhasil diperbarui (200) | Lulus |
| FT-30 | User Biasa edit proyek divisi sendiri | User mengedit proyek milik divisinya | 1. Login User Biasa (BM) 2. Edit proyek milik BM | Data berhasil diperbarui (200) | Lulus |
| FT-31 | User Biasa edit proyek divisi lain | User mencoba mengedit proyek divisi lain | 1. Login User Biasa (BM) 2. PUT proyek milik SDA | Ditolak (403), pesan "Anda tidak memiliki wewenang untuk mengubah data proyek divisi ini" | Lulus |
| FT-32 | Edit proyek tidak ada | Edit proyek dengan ID yang tidak ada | 1. PUT `/api/projects/99999` | Ditolak (404), pesan "Data proyek tidak ditemukan" | Lulus |

### 2.8 Fitur Hapus Data Proyek (*Delete*)

| ID | Fitur yang Diuji | Skenario Pengujian | Langkah Pengujian | Hasil yang Diharapkan | Status |
|:---:|:---|:---|:---|:---|:---:|
| FT-33 | Super Admin hapus proyek | Admin menghapus proyek (soft delete) | 1. Login Super Admin 2. Klik tombol "Hapus" pada proyek 3. Konfirmasi penghapusan | Proyek ditandai `is_deleted=TRUE`, `deleted_at` terisi, masuk kotak sampah | Lulus |
| FT-34 | User Biasa coba hapus proyek | User Biasa menghapus proyek | 1. Login User Biasa 2. DELETE `/api/projects/1` | Ditolak (403), pesan "Hanya Super Admin yang berhak menghapus data proyek" | Lulus |
| FT-35 | Hapus proyek tidak ada | Hapus proyek dengan ID yang tidak ada | 1. DELETE `/api/projects/99999` | Ditolak (404), pesan "Data proyek tidak ditemukan" | Lulus |

### 2.9 Fitur Unggah & Unduh Berkas Dokumen

| ID | Fitur yang Diuji | Skenario Pengujian | Langkah Pengujian | Hasil yang Diharapkan | Status |
|:---:|:---|:---|:---|:---|:---:|
| FT-36 | Unggah berkas PDF | Staf mengunggah PDF melalui formulir Tambah Arsip | Pilih PDF untuk dokumen wajib dan simpan arsip | Berkas tersimpan pada direktori upload fixture. Arsip merujuk URL `/docs/<filename>`. | Lulus |
| FT-37 | Unggah format tambahan yang didukung | Format diuji sesuai jenis dokumen | Unggah XLSX sebagai RAB, DOCX sebagai Spektek, dan fixture berheader DWG sebagai As-Built Drawing | Ketiganya diterima (200). Byte tersimpan sama dengan byte fixture. | Lulus |
| FT-38 | Unggah berkas format dilarang | Format HTML ditolak | Uji unggahan `fixture.html` yang berisi teks contoh | API menolak format tersebut (400) | Lulus |
| FT-39 | Unggah berkas 0 byte | Berkas PDF kosong ditolak | Uji unggahan PDF 0 byte | API menolak berkas kosong (400) | Lulus |
| FT-40 | Unduh PDF dengan sesi dan izin yang valid | Staf mengunduh lampiran arsip bidang sendiri | Unduh PDF yang baru disimpan | Respons 200 memakai `Content-Disposition: attachment` dan `X-Content-Type-Options: nosniff`. Isinya sama dengan fixture. | Lulus |
| FT-41 | Unduh berkas tanpa sesi | Download dokumen tanpa login | 1. GET `/docs/<filename>` tanpa cookie sesi | Ditolak (401) atau redirect ke `/login` | Lulus |

### 2.10 Fitur Kelola Pengguna

| ID | Fitur yang Diuji | Skenario Pengujian | Langkah Pengujian | Hasil yang Diharapkan | Status |
|:---:|:---|:---|:---|:---|:---:|
| FT-42 | Lihat daftar pengguna (Super Admin) | Admin melihat semua akun | 1. Login Super Admin 2. GET `/api/users` | Daftar pengguna ditampilkan (200), tidak memuat kolom `password` | Lulus |
| FT-43 | Lihat daftar pengguna (User Biasa) | User Biasa mengakses kelola pengguna | 1. Login User Biasa 2. GET `/api/users` | Ditolak (403), pesan "Fitur ini hanya untuk Super Admin" | Lulus |
| FT-44 | Tambah pengguna baru | Super Admin menambah akun pengguna | 1. POST `/api/users` dengan data lengkap (name, username, password, role_id, division_id) | Pengguna baru berhasil ditambahkan (201), password tersimpan sebagai hash bcrypt | Lulus |
| FT-45 | Tambah pengguna username duplikat | Super Admin menambah akun dengan username yang sudah ada | 1. POST `/api/users` dengan `username` yang sudah terdaftar | Ditolak (400), pesan "Username sudah digunakan" | Lulus |
| FT-46 | Validasi kata sandi sementara minimal 6 karakter | Kata sandi 5 karakter ditolak | Kirim permintaan pembuatan akun fixture dengan kata sandi 5 karakter. FT-44 memakai 6 karakter. | API menolak kata sandi pendek (400) dan menampilkan batas minimal | Lulus |
| FT-47 | User Biasa wajib punya divisi | Tambah User Biasa tanpa divisi | 1. POST dengan `role_id=2`, `division_id=null` | Ditolak (400), pesan "User Biasa wajib diasosiasikan dengan salah satu Divisi" | Lulus |

### 2.11 Fitur Landing Page Publik

| ID | Fitur yang Diuji | Skenario Pengujian | Langkah Pengujian | Hasil yang Diharapkan | Status |
|:---:|:---|:---|:---|:---|:---:|
| FT-48 | Landing page tanpa sesi | Beranda dapat diakses publik | Buka `/` tanpa login | Respons 200 dan judul Sistem Digitalisasi Arsip Pekerjaan tampil bersama tautan Login Pegawai | Lulus |
| FT-49 | Statistik publik | Endpoint mengembalikan angka agregat proyek dan bidang | Ambil `/api/public/stats` tanpa sesi | Agregat total arsip sesuai jumlah lengkap dan belum lengkap. Total bidang sesuai jumlah kategori yang dikembalikan. | Lulus |
| FT-50 | Aset statis publik | Gambar beranda dapat diakses | Ambil `/landing/gambar_landingpage.jpg` tanpa sesi | Respons 200 dengan `Content-Type: image/jpeg` | Lulus |

### 2.12 Fitur Activity Log

| ID | Fitur yang Diuji | Skenario Pengujian | Langkah Pengujian | Hasil yang Diharapkan | Status |
|:---:|:---|:---|:---|:---|:---:|
| FT-51 | Log aktivitas login | Login dicatat ke activity log | 1. Login sebagai Super Admin 2. Cek `/api/activity-logs` | Aktivitas LOGIN tercatat dengan user_id, action="LOGIN", timestamp | Lulus |
| FT-52 | Log aktivitas CRUD proyek | Operasi proyek dicatat | 1. Tambah proyek baru 2. Cek activity log | Aktivitas CREATE_PROJECT tercatat dengan detail nama proyek dan kode arsip | Lulus |

### 2.13 Pemulihan Arsip, Katalog, dan Aspirasi

| ID | Fitur | Skenario Pengujian | Langkah Pengujian | Hasil yang Diharapkan | Status |
|:---:|:---|:---|:---|:---|:---:|
| FT-53 | Pemulihan arsip | Super Admin memulihkan arsip yang dipindah ke kotak sampah | Pilih arsip di tab Sampah, klik Pulihkan, lalu kembali ke tab Aktif | Arsip kembali muncul di daftar aktif | Lulus |
| FT-54 | Katalog publik dan ekspor | Pengunjung membuka katalog, mencari arsip, dan mengekspor hasil | Isi buku tamu, cari kode arsip, buka detail, lalu unduh CSV | CSV memuat metadata dari hasil filter. Tautan lampiran internal tetap tersembunyi. | Lulus |
| FT-55 | Aspirasi warga | Masukan dari beranda sampai ke Kotak Aspirasi | Kirim aspirasi sebagai pengunjung, lalu buka Kotak Aspirasi sebagai Super Admin | Pengunjung melihat konfirmasi. Super Admin melihat pesan yang sama. | Lulus |
| FT-56 | Berkas wajib staf pada formulir | Formulir memberi tahu staf bahwa lampiran belum lengkap | Isi metadata dan unggah hanya SPK, lalu klik Simpan Arsip Proyek | Formulir tetap terbuka dan menyebut SPMK serta Berita Acara sebagai lampiran yang belum tersedia | Lulus |
| FT-57 | Berkas wajib pada pembuatan arsip | Staf mengirim arsip yang baru berisi SPK dan SPMK | Kirim permintaan pembuatan arsip melalui API pada fixture | API merespons 400 dan menyebut Berita Acara. Arsip belum tersimpan. | Lulus |
| FT-58 | Berkas wajib pada perubahan arsip | Staf mencoba menyimpan dengan BA dihapus atau berkas fisiknya hilang | Uji penghapusan BA, uji perubahan metadata saat berkas BA dipindahkan sementara, lalu kembalikan BA dan simpan | API menolak dua perubahan pertama dan menerima perubahan metadata dengan ketiga lampiran tersedia | Lulus |
| FT-59 | Pengecualian Super Admin | Super Admin menyimpan arsip dengan lampiran belum lengkap | Buat arsip dengan SPK saja, lalu ubah arsip dengan melepas SPK | API menyimpan arsip pada kedua operasi | Lulus |

---

## 3. USABILITY TESTING

Usability Testing menguji **kemudahan penggunaan, keterbacaan, dan navigasi** antarmuka pengguna (UI/UX) untuk memastikan pegawai DPUPKP dapat mengoperasikan sistem dengan efisien dan tanpa kendala.

### 3.1 Navigasi & Tata Letak

| ID | Aspek yang Diuji | Skenario Pengujian | Langkah Pengujian | Kriteria Keberhasilan | Status |
|:---:|:---|:---|:---|:---|:---:|
| UST-01 | Sidebar navigasi | Navigasi sidebar menampilkan menu yang sesuai | 1. Login sebagai Super Admin 2. Amati sidebar | Sidebar menampilkan menu: Dashboard, Data Arsip, Tambah Arsip, **Kelola Pengguna**, Panduan, Keluar | ☐ |
| UST-02 | Sidebar navigasi User Biasa | Menu khusus admin tidak tampil untuk User Biasa | 1. Login sebagai User Biasa 2. Amati sidebar | Sidebar **tidak** menampilkan menu "Kelola Pengguna" | ☐ |
| UST-03 | Header informasi pengguna | Identitas pengguna ditampilkan di header | 1. Login 2. Amati header atas | Menampilkan nama pengguna, peran (badge warna: kuning untuk Super Admin, netral untuk User Biasa), dan nama divisi | ☐ |
| UST-04 | Navigasi halaman dengan breadcrumb | Pengguna mengetahui posisi navigasi | 1. Buka Dashboard → Detail Proyek | Breadcrumb atau indikasi posisi navigasi terlihat jelas | ☐ |
| UST-05 | Tombol kembali / navigasi | Pengguna dapat kembali ke halaman sebelumnya | 1. Buka Detail Proyek 2. Klik tombol kembali | Pengguna kembali ke halaman sebelumnya tanpa kehilangan konteks | ☐ |

### 3.2 Tabel Data & Keterbacaan

| ID | Aspek yang Diuji | Skenario Pengujian | Langkah Pengujian | Kriteria Keberhasilan | Status |
|:---:|:---|:---|:---|:---|:---:|
| UST-06 | Format tabel arsip | Tabel menampilkan data dalam format yang rapi | 1. Login 2. Buka Dashboard 3. Amati tabel | Tabel menampilkan kolom: No, Kode Arsip, Nama Proyek, Bidang, Tahun, Lokasi, Nilai Proyek, Status Berkas, Aksi — dalam format yang mudah dibaca | ☐ |
| UST-07 | Badge status berkas | Status kelengkapan berkas mudah dibedakan | 1. Amati kolom "Status Berkas" pada tabel | Badge hijau untuk "Lengkap", badge amber/kuning untuk "Belum Lengkap (n/6)" — mudah dibedakan secara visual | ☐ |
| UST-08 | Kolom aksi yang intuitif | Ikon aksi mudah dikenali | 1. Amati kolom "Aksi" | Ikon mata (Lihat Detail), pensil (Edit), tong sampah (Hapus — hanya Super Admin) — mudah dikenali tanpa penjelasan tambahan | ☐ |
| UST-09 | Tombol edit nonaktif untuk divisi lain | User Biasa tidak bingung dengan tombol yang tidak berfungsi | 1. Login User Biasa (BM) 2. Amati tombol Edit pada proyek divisi lain | Tombol Edit pada proyek divisi lain ditampilkan sebagai nonaktif/disabled atau tersembunyi, **bukan** menampilkan error setelah diklik | ☐ |
| UST-10 | Paginasi tabel | Navigasi halaman data mudah digunakan | 1. Amati bagian bawah tabel | Komponen paginasi menampilkan nomor halaman, pilihan ukuran halaman (10, 25, 50), dan informasi "Menampilkan X dari Y data" | ☐ |

### 3.3 Formulir Input

| ID | Aspek yang Diuji | Skenario Pengujian | Langkah Pengujian | Kriteria Keberhasilan | Status |
|:---:|:---|:---|:---|:---|:---:|
| UST-11 | Form tambah proyek | Form mudah diisi dan dipahami | 1. Buka halaman Tambah Arsip 2. Amati tata letak form | Semua field memiliki label yang jelas, placeholder yang informatif, dan urutan pengisian yang logis (Kode Arsip → Tahun → Program → dst.) | ☐ |
| UST-12 | Pesan error validasi | Pesan error mudah dipahami dan spesifik | 1. Kirim form tanpa mengisi field wajib | Pesan error spesifik ditampilkan di dekat field yang bermasalah (misal: "Nama proyek wajib diisi"), bukan pesan generik | ☐ |
| UST-13 | Indikator field wajib | Pengguna mengetahui field mana yang wajib diisi | 1. Amati form tambah proyek | Field wajib ditandai dengan tanda bintang (*) atau indikator visual lainnya | ☐ |
| UST-14 | Dropdown divisi otomatis terkunci | User Biasa tidak bingung saat memilih divisi | 1. Login User Biasa (BM) 2. Buka form Tambah Arsip | Field "Bidang/Divisi" otomatis terisi dan terkunci pada divisi user — tidak dapat diubah | ☐ |
| UST-15 | Unggah berkas dengan drag-and-drop / klik | Mekanisme unggah berkas mudah digunakan | 1. Buka form Tambah/Edit Arsip 2. Unggah berkas | Area unggah jelas terlihat, mendukung klik pilih file, dan menampilkan nama file yang sudah dipilih | ☐ |

### 3.4 Umpan Balik & Notifikasi

| ID | Aspek yang Diuji | Skenario Pengujian | Langkah Pengujian | Kriteria Keberhasilan | Status |
|:---:|:---|:---|:---|:---|:---:|
| UST-16 | Notifikasi berhasil | Feedback positif setelah aksi berhasil | 1. Tambahkan proyek baru 2. Amati notifikasi | Notifikasi "Berhasil Disimpan" muncul selama 3–5 detik, berwarna hijau, dan tidak mengganggu alur kerja | ☐ |
| UST-17 | Notifikasi error | Feedback negatif setelah aksi gagal | 1. Coba kirim form tidak lengkap | Notifikasi error muncul dengan warna merah, pesan yang jelas, dan mudah dibaca | ☐ |
| UST-18 | Konfirmasi hapus data | Dialog konfirmasi sebelum penghapusan | 1. Login Super Admin 2. Klik tombol "Hapus" pada proyek | Dialog konfirmasi muncul dengan pertanyaan "Yakin ingin menghapus?" dan opsi "Ya" / "Batal" — mencegah penghapusan tidak sengaja | ☐ |
| UST-19 | Loading state | Indikator proses sedang berlangsung | 1. Lakukan pencarian atau navigasi halaman | Indikator loading (spinner, skeleton, atau teks "Memuat...") tampil selama proses pengambilan data | ☐ |

### 3.5 Responsivitas & Aksesibilitas

| ID | Aspek yang Diuji | Skenario Pengujian | Langkah Pengujian | Kriteria Keberhasilan | Status |
|:---:|:---|:---|:---|:---|:---:|
| UST-20 | Tampilan desktop (≥1024px) | Layout desktop optimal | 1. Buka aplikasi pada layar desktop (1920×1080) | Sidebar dan tabel data ditampilkan secara proporsional, teks terbaca tanpa scroll horizontal | ☐ |
| UST-21 | Tampilan tablet (768px–1024px) | Layout tablet masih fungsional | 1. Buka aplikasi pada layar tablet / resize browser | Sidebar dapat di-collapse, tabel tetap fungsional (mungkin scroll horizontal) | ☐ |
| UST-22 | Halaman login sederhana | Login tidak membingungkan | 1. Buka `/login` 2. Amati tata letak | Form login minimal (username + password + tombol Masuk), tanpa elemen yang tidak perlu, instruksi jelas | ☐ |
| UST-23 | Kontras warna teks | Teks terbaca dengan jelas | 1. Amati keseluruhan halaman Dashboard | Kontras warna antara teks dan latar belakang cukup tinggi (WCAG AA standard) | ☐ |
| UST-24 | Halaman panduan | Pengguna dapat mengakses bantuan | 1. Klik menu "Panduan" pada sidebar | Halaman panduan menjelaskan cara penggunaan sistem secara ringkas dan mudah dipahami | ☐ |

---

## 4. SECURITY TESTING

Security Testing menguji **keamanan sistem** untuk memastikan perlindungan data, integritas autentikasi, dan ketahanan terhadap serangan siber.

### Ringkasan temuan — 3 Desember 2026

- **Prioritas tinggi.** Endpoint publik perlu batas ukuran JSON yang lebih kecil dari batas unggahan berkas agar penggunaan memori server tetap terkendali.
- **Sesi dan audit.** Logout belum mencabut sesi di server. Sejumlah perubahan akun dan aspirasi juga belum tercatat di log aktivitas.
- **Berkas dan ekspor.** Unggahan yang belum ditautkan dapat menumpuk dan ikut tersalin ke backup. Ekspor CSV perlu menetralkan teks yang bisa dibaca sebagai formula.
- **Statistik.** Pengisian buku tamu berulang dapat menggelembungkan jumlah kunjungan portal.
- **Dependensi.** `cross-spawn` memiliki advisori kritis pada tooling pengembangan Windows. Rantai produksi `exceljs` → `uuid` memiliki satu advisori moderat.

**Verifikasi perbaikan P1.** Aplikasi sekarang membatasi JSON pada 64 KiB sebelum parsing. Tes API lulus untuk badan tepat pada batas, penolakan 413 setelah batas, dan pengiriman chunked yang belum selesai. Pratinjau IIS dan uji Nginx lokal memverifikasi batas yang terpisah untuk multipart `/api/upload`.

**Perbaikan P2.** Logout mencabut sesi di PostgreSQL dan mempertahankan sesi lain dari akun yang sama. Perubahan akun dan aspirasi mencatat aktor, target, dan tindakan dalam transaksi database yang sama. Ekspor CSV menetralkan awalan formula pada teks dan mempertahankan nilai numerik. Unggahan sementara mempunyai kuota dan kedaluwarsa setelah 24 jam. Backup mengecualikan unggahan yang belum tertaut.

**Verifikasi P2.** 173 unit test Jest, 41 skenario Playwright, dan uji backup serta restore pada PostgreSQL sementara lulus. Uji pemulihan memeriksa lampiran tertaut, pengecualian unggahan sementara, serta keberadaan catatan pencabutan sesi di database hasil restore.

**Perbaikan dan verifikasi P3.** Statistik publik dan dashboard menghitung satu kunjungan per alamat jaringan dalam jendela 10 menit. Skenario Playwright memverifikasi pengiriman bersamaan, pengisian ulang, penolakan setelah 10 pengiriman, dan pengisian kembali setelah kuota kedaluwarsa. Uji restore juga memverifikasi pengecualian penghitung sementara dari backup.

### 4.1 Keamanan Autentikasi

| ID | Aspek Keamanan | Skenario Pengujian | Langkah Pengujian | Hasil yang Diharapkan | Status |
|:---:|:---|:---|:---|:---|:---:|
| ST-01 | Penyimpanan kata sandi | Kata sandi tidak tersimpan sebagai teks biasa | 1. Cek database tabel `users` kolom `password` | Semua kata sandi tersimpan sebagai hash bcrypt (diawali `$2b$10$`), bukan plaintext | ☐ |
| ST-02 | Kebocoran kata sandi di API | Kolom password tidak bocor melalui API | 1. Login Super Admin 2. GET `/api/users` 3. Periksa respons JSON | Tidak ada field `password` maupun string `$2b$` dalam respons API | ☐ |
| ST-03 | Cookie palsuan (forged session) | Cookie sesi yang dipalsukan ditolak | 1. Buat cookie palsu `dpupkp_session=<payload_palsu>.forgedsignature` 2. GET `/api/auth/me` | Ditolak (401) — tanda tangan HMAC-SHA256 tidak cocok | ☐ |
| ST-04 | Cookie dengan tanda tangan diubah | Payload asli dengan signature dimodifikasi | 1. Ambil token valid 2. Ganti bagian signature 3. GET `/api/auth/me` | Ditolak (401) — `timingSafeEqual` mendeteksi perbedaan | ☐ |
| ST-05 | Eskalasi hak akses via cookie | Penyerang mencoba mengubah `role_id` dalam cookie | 1. Buat payload JSON dengan `role_id: 1` (Super Admin) 2. Tandatangani dengan kunci sembarang | Ditolak (401) — server memverifikasi signature terhadap `SESSION_SECRET` server | ☐ |
| ST-06 | Token sesi kedaluwarsa | Token yang melewati masa berlaku ditolak | 1. Buat token dengan `exp` yang sudah lewat | Ditolak — `verifySessionToken()` mengembalikan `null` | ☐ |
| ST-07 | Atribut keamanan cookie | Cookie sesi memiliki proteksi yang memadai | 1. Periksa header `Set-Cookie` saat login | Cookie memiliki atribut: `HttpOnly` (mencegah XSS), `SameSite=Lax` (mencegah CSRF), `Path=/`, `Secure` (produksi) | ☐ |
| ST-08 | Perbandingan timing-safe | Signature diverifikasi tanpa timing leak | 1. Review kode `verifySessionToken()` | Menggunakan `crypto.timingSafeEqual()` untuk membandingkan signature — mencegah timing attack | ☐ |

### 4.2 Brute Force & Rate Limiting

| ID | Aspek Keamanan | Skenario Pengujian | Langkah Pengujian | Hasil yang Diharapkan | Status |
|:---:|:---|:---|:---|:---|:---:|
| ST-09 | Brute force login diblokir | Percobaan login berulang-ulang diblokir | 1. Lakukan 8 percobaan login gagal berturut-turut ke akun yang sama | Sebelum percobaan ke-8, sistem mengembalikan status 429 "Terlalu banyak percobaan login" dengan `retryAfterMs` | ☐ |
| ST-10 | Delay eksponensial | Setiap kegagalan memperlama waktu blokir | 1. Catat waktu blokir setelah kegagalan ke-3, ke-4, ke-5 | Waktu blokir meningkat secara eksponensial pada setiap kegagalan berikutnya | ☐ |
| ST-11 | Reset setelah login berhasil | Riwayat kegagalan direset | 1. Login salah 3 kali 2. Login benar 3. Login salah 1 kali | Setelah login berhasil, penghitungan kegagalan dimulai dari 0 | ☐ |
| ST-12 | Rate limit per IP + username | Rate limit terikat pada kombinasi IP dan username | 1. Serang akun A dari IP X 2. Login akun B dari IP X | Pemblokiran pada akun A tidak mempengaruhi akun B (masing-masing punya key sendiri) | ☐ |

### 4.3 Otorisasi & RBAC (Server-Side Enforcement)

| ID | Aspek Keamanan | Skenario Pengujian | Langkah Pengujian | Hasil yang Diharapkan | Status |
|:---:|:---|:---|:---|:---|:---:|
| ST-13 | User Biasa hapus proyek via API | Bypass tombol UI yang tersembunyi | 1. Login User Biasa 2. Kirim `DELETE /api/projects/1` secara langsung (via cURL/Postman) | Ditolak (403) — validasi RBAC ada di **server**, bukan hanya di UI | ☐ |
| ST-14 | User Biasa akses kelola pengguna via API | Bypass UI yang tidak menampilkan menu | 1. Login User Biasa 2. GET `/api/users` | Ditolak (403) — penegakan otorisasi ada di server | ☐ |
| ST-15 | User Biasa tambah proyek divisi lain via API | Bypass UI yang mengunci dropdown divisi | 1. Login User Biasa (BM, `division_id=1`) 2. POST proyek dengan `division_id=2` | Ditolak (403) — server mencocokkan `division_id` sesi dengan `division_id` yang dikirim | ☐ |
| ST-16 | User Biasa edit proyek divisi lain via API | Bypass tombol edit yang di-disable di UI | 1. Login User Biasa (BM) 2. PUT proyek milik divisi SDA | Ditolak (403) — `canEditProject()` membandingkan `division_id` | ☐ |
| ST-17 | Pengguna Eksternal akses data proyek | Role 3 (Publik) tidak bisa melihat proyek internal | 1. Login pengguna dengan `role_id=3` 2. GET `/api/projects` | Ditolak (403) — pengguna eksternal diblokir dari endpoint internal | ☐ |
| ST-18 | Proteksi Super Admin terakhir | Tidak bisa menurunkan peran SA terakhir | 1. Login Super Admin 2. Coba ubah role diri sendiri menjadi User Biasa (jika ia SA terakhir) | Ditolak — sistem menjamin minimal ada 1 Super Admin | ☐ |

### 4.4 Proteksi Berkas & Upload

| ID | Aspek Keamanan | Skenario Pengujian | Langkah Pengujian | Hasil yang Diharapkan | Status |
|:---:|:---|:---|:---|:---|:---:|
| ST-19 | Upload file HTML (Stored XSS) | File eksekutif berbahaya diblokir | 1. Upload `<html><script>alert(1)</script></html>` sebagai `evil.html` | Ditolak (400) — ekstensi `.html` tidak ada di whitelist | ☐ |
| ST-20 | Upload file SVG berbahaya | SVG dengan JavaScript inline | 1. Upload file `evil.svg` | Ditolak (400) — ekstensi `.svg` tidak ada di whitelist | ☐ |
| ST-21 | Upload file JS | Script JavaScript berbahaya | 1. Upload file `payload.js` | Ditolak (400) — ekstensi `.js` tidak ada di whitelist | ☐ |
| ST-22 | Penyimpanan di luar folder `public/` | Berkas tidak bisa diakses sebagai aset statis | 1. Upload file PDF 2. Periksa path penyimpanan | File disimpan di `data/uploads/` (bukan `public/`), memerlukan Route Handler untuk diakses | ☐ |
| ST-23 | Header keamanan pada unduhan | File disajikan sebagai attachment dengan header aman | 1. Unduh berkas via `/docs/<filename>` | Header respons mengandung: `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: sandbox` | ☐ |
| ST-24 | Akses dokumen tanpa autentikasi | Dokumen tidak bisa diakses secara anonim | 1. GET `/docs/<filename>` tanpa cookie sesi | Ditolak (401) atau redirect ke `/login` | ☐ |
| ST-25 | Nama file di-sanitize | Nama file berbahaya di-sanitize | 1. Upload file `../../../etc/passwd.pdf` | Nama file disanitasi (karakter non-alfanumerik diganti `_`), prefix timestamp ditambahkan, path traversal dicegah | ☐ |

### 4.5 Proteksi Halaman & Endpoint

| ID | Aspek Keamanan | Skenario Pengujian | Langkah Pengujian | Hasil yang Diharapkan | Status |
|:---:|:---|:---|:---|:---|:---:|
| ST-26 | Dashboard tanpa sesi | Halaman dashboard memerlukan autentikasi | 1. Akses `/dashboard` tanpa login | Redirect ke `/login` (302/307) | ☐ |
| ST-27 | API proyek tanpa sesi | Endpoint API memerlukan autentikasi | 1. GET `/api/projects` tanpa cookie sesi | Ditolak (401), pesan "Sesi tidak ditemukan atau belum login" | ☐ |
| ST-28 | Landing page tetap publik | Halaman publik tidak terpengaruh proteksi | 1. Akses `/` tanpa login | Halaman landing tampil (200) tanpa redirect | ☐ |
| ST-29 | Statistik publik aman | Endpoint statistik publik tidak membocorkan data sensitif | 1. GET `/api/public/stats` 2. Periksa respons | Respons hanya berisi angka agregat, **tidak** ada field `users`, `username`, `password`, atau data proyek individual | ☐ |
| ST-30 | Endpoint /api/auth/me dengan sesi rusak | Endpoint me menolak token non-parseable | 1. Kirim cookie `dpupkp_session=notbase64.notsig` 2. GET `/api/auth/me` | Ditolak (401) — `verifySessionToken()` mengembalikan null untuk payload yang tidak bisa di-decode | ☐ |

### 4.6 Validasi Runtime Payload

| ID | Aspek Keamanan | Skenario Pengujian | Langkah Pengujian | Hasil yang Diharapkan | Status |
|:---:|:---|:---|:---|:---|:---:|
| ST-31 | Payload tanpa field wajib | JSON payload sesi tidak lengkap | 1. Buat token dengan payload `{ id: 1 }` (tanpa `role_id`, `name`, dll.) | Token ditolak — `isValidPayload()` mengembalikan `false` karena field wajib tidak ada | ☐ |
| ST-32 | Payload dengan tipe data salah | Field `role_id` bertipe string, bukan number | 1. Buat payload `{ role_id: "1", ... }` | Token ditolak — validasi runtime mengecek `typeof p.role_id !== "number"` | ☐ |
| ST-33 | Payload dengan field tambahan (injection) | Field berbahaya ditambahkan ke payload | 1. Tambahkan field `isAdmin: true` ke payload | Field tambahan **diabaikan** — `verifySessionToken()` hanya mengembalikan field yang dikenal | ☐ |

---

## Ringkasan Jumlah Test Case

| Kategori Pengujian | Jumlah Test Case | Keterangan |
|:---|:---:|:---|
| **1. Unit Testing** | 33 | Modul autentikasi, otorisasi RBAC, rate limiting, cookie sesi |
| **2. Functional Testing** | 59 | Login/logout, CRUD dan pemulihan arsip, upload/download, paginasi, kelola pengguna, katalog, aspirasi, dan activity log |
| **3. Usability Testing** | 24 | Navigasi, tabel data, formulir input, notifikasi, responsivitas |
| **4. Security Testing** | 33 | Cookie forgery, brute force, RBAC bypass, file upload XSS, proteksi endpoint, validasi payload |
| **TOTAL** | **149** | — |

---

> [!IMPORTANT]
> **Prasyarat pengujian manual dan skrip integrasi `npm test`:**
> 1. Server aplikasi berjalan di `http://localhost:3000` (via `npm run dev`)
> 2. Database fixture telah di-seed dengan `npm run db:seed` (10 akun dan 15 arsip contoh)
> 3. Gunakan kata sandi sementara per akun dari `SEED_PASSWORDS_JSON` dan ganti saat login pertama.
> 4. Jalankan `npm test` untuk pengujian integrasi, termasuk pembatasan sesi login pertama dan pencabutan sesi setelah reset.
