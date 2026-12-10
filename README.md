# PENGEMBANGAN SISTEM DIGITALISASI DOKUMEN TERINTEGRASI DENGAN IMPLEMENTASI ROLE-BASED ACCESS CONTROL (RBAC) DI DPUPKP KOTA YOGYAKARTA

**Sub-Tema:** Perbaikan atau Peningkatan Proses Monitoring dan Layanan Publik  
**Mitra / Instansi:** Dinas Pekerjaan Umum Perumahan dan Kawasan Permukiman (DPUPKP) Kota Yogyakarta  
**Program Studi:** Teknologi Informasi, Fakultas Teknik, Universitas Muhammadiyah Yogyakarta  
**Tahun:** 2026  

---

## Informasi Tim & Pembimbing

### Dosen Pembimbing
* **Chayadi Oktomy N S, S.T., M.Eng., ITILF, Ph.D.** (NIDN: `19841007201504123074`)

### Tim Penyusun
| No | Nama Mahasiswa | NIM | Peran Utama |
| :-: | :--- | :---: | :--- |
| 1 | **Muhammad Zaky Malika** | `20230140017` | Back-End Developer, Integrasi Database, Bug Fixing & Optimalisasi |
| 2 | **Yudha Putra Ramadhan** | `20230140062` | Front-End Developer, Integrasi Database, Bug Fixing & Optimalisasi |
| 3 | **Chesta Yurcel Zebada** | `20230140072` | System Analyst, Front-End Developer, Integrasi Database |
| 4 | **Syandy Arda Syahnuari** | `20230140148` | System Analyst, Back-End Developer, Integrasi Database |

---

## Ringkasan Eksekutif: User Requirements (Spesifikasi Kebutuhan Mitra)

Bagian ini merangkum kebutuhan utama hasil diskusi langsung dan arahan teknis dari pihak mitra (Pak Budi - DPUPKP Kota Yogyakarta):

### 1. Tujuan Utama & Masalah yang Diselesaikan
* **Fokus Penyelesaian Masalah:** Mengatasi masalah penumpukan surat masuk dan dokumen digital infrastruktur yang banyak dalam satu waktu di Dinas PU (yang sebelumnya masih menggunakan *Google Sites*).
* **Target Output:** Memudahkan pengguna dalam mengakses basis data (*database*) dan melihat data atau berkas yang diperlukan secara cepat guna mendukung kelancaran pekerjaan operasional di kantor, terutama terkait **pengecekan integritas daerah**, audit bulanan, dan pertanggungjawaban anggaran tahunan.

### 2. Struktur Pengguna (*User Roles*)
Sistem dibatasi secara spesifik untuk pengguna dengan alokasi sebagai berikut:
* **1 Akun Super Admin** (Pengelola utama sistem)
* **9 Akun User Biasa**, yang mewakili masing-masing divisi/unit kerja:
  * **5 Bidang**
  * **3 Unit Pelaksana Teknis (UPT)**
  * **1 Sekretariat**
* **Akun Pengguna Eksternal** (warga/pengunjung yang mendaftar mandiri melalui portal publik)

### 3. Matriks Hak Akses dan Kewenangan (*Role-Based Access Control* / RBAC)

**Arsip aktif**

| Pengguna terhadap arsip | Lihat | Edit | Unduh berkas | Ekspor metadata | Hapus | Restore |
| --- | --- | --- | --- | --- | --- | --- |
| Tamu | Katalog publik | Tidak | Tidak | Katalog publik | Tidak | Tidak |
| Pengguna eksternal (`role_id=3`) | Katalog publik | Tidak | Tidak | Katalog publik | Tidak | Tidak |
| Staf bidang sendiri (`role_id=2`) | Ya | Ya | Ya | Ya | Tidak | Tidak |
| Staf bidang lain (`role_id=2`) | Metadata internal | Tidak | Tidak | Metadata internal | Tidak | Tidak |
| Super Admin (`role_id=1`) | Ya | Ya | Ya | Ya | Ya | Ya, tanpa perubahan jika sudah aktif |

“Bidang sendiri” ditentukan oleh kesamaan bidang pengguna dan bidang pemilik arsip, termasuk UPT
dan Sekretariat. Staf tanpa bidang dan role tidak dikenal ditolak dari akses internal.
Tambah arsip hanya di bidang sendiri bagi staf; Super Admin dapat memilih semua bidang.

Katalog publik tidak menampilkan nama/URL berkas atau identitas pengunggah. Staf dapat melihat
dan mengekspor metadata lintas bidang, tetapi nama/URL lampiran bidang lain disembunyikan.
Ekspor CSV/Excel menandai berkas tersebut dengan `Ada (akses dibatasi)`; indikator kelengkapan
tetap tersedia. Hak lihat dan ekspor metadata tidak memberikan hak unduh berkas.

**Kotak sampah**

Hanya Super Admin dapat melihat daftar/detail, mengekspor metadata, mengunduh, menghapus permanen,
dan memulihkan arsip terhapus. Arsip harus dipulihkan sebelum diedit. Staf tidak dapat mengakses
arsip terhapus melalui ID atau URL berkas langsung; katalog publik tidak menampilkan kotak sampah.

Kelola akun/bidang, audit log, buku tamu, dan pengelolaan aspirasi tetap khusus Super Admin.

Kebijakan server, kontrak API lampiran, status respons, dan pengujiannya dijelaskan dalam
[matriks otorisasi arsip](docs/AUTHORIZATION_MATRIX.md). Panduan Pengguna di dashboard
menggunakan matriks yang sama dengan API. Tes penerimaan: `npm run test:authorization`
(juga dijalankan oleh `npm test`).

Perubahan arsip juga dilindungi [pemeriksaan versi saat edit, hapus, dan restore](docs/CONCURRENT_EDITS.md).
Draf yang usang ditolak sehingga perubahan pengguna lain dan lampirannya tetap tersimpan.
Pemasangan memerlukan migrasi `007-archive-version.sql`; tes penerimaan: `npm run test:concurrency`.

### 4. Fitur, Fungsionalitas, & Spesifikasi Teknis Khusus
* **Prioritas Pengembangan:** Mengutamakan fungsionalitas sistem yang berjalan dengan baik, stabil, dan cepat dibandingkan estetika visual yang rumit (berdasarkan arahan Pak Budi).
* **Kapasitas Unggah Berkas:** Batas maksimal 1 GiB per berkas, dengan opsi batas yang lebih rendah melalui `MAX_UPLOAD_BYTES`.
* **Antarmuka Pengguna (UI):** Tampilan situs web tidak harus mengikuti desain lama (*Google Sites*), namun **wajib menggunakan format tabel** sebagai tata letak utama untuk memudahkan penyajian, pencarian, dan pembacaan data secara keseluruhan.
* **Soft Delete:** Data yang dihapus tidak langsung hilang permanen, melainkan dipindahkan ke kotak sampah dengan catatan alasan, sehingga Super Admin dapat memulihkannya.
* **Portal Publik:** Masyarakat dapat mengakses katalog arsip digital, mengisi buku tamu, dan mengirim feedback/aspirasi tanpa perlu akun internal.

---

## Daftar Istilah (Glosarium)

| Istilah | Definisi |
| :--- | :--- |
| **Dashboard** | Antarmuka pengguna utama setelah pengguna melakukan proses *login*, yang menyajikan data arsip dalam format tabel dan menyediakan navigasi ke fitur-fitur pengelolaan dokumen. |
| **Database** | Kumpulan data arsip, dokumen, dan informasi pengguna yang terorganisir dan disimpan secara elektronik dalam sebuah sistem terpusat. |
| **Entity Relationship Diagram (ERD)** | Diagram yang digunakan untuk merancang struktur basis data dengan memperlihatkan hubungan antar entitas di dalam sistem. |
| **Google Sites** | Platform pembuatan situs web yang sebelumnya digunakan oleh instansi untuk manajemen dokumen, yang dinilai belum terstruktur secara optimal untuk menangani alur kerja administrasi skala besar. |
| **Batas Unggah** | Ukuran maksimum berkas yang diterima server, bawaan 1 GiB. |
| **Role-Based Access Control (RBAC)** | Metode pembatasan hak akses sistem kepada pengguna berdasarkan peran (*role*) spesifik yang dimiliki, sehingga wewenang dalam memanipulasi data dapat disesuaikan dengan bidang kerja masing-masing pengguna. |
| **Super Admin** | Pengguna dengan tingkat kewenangan tertinggi dalam sistem yang memiliki hak akses penuh, serta merupakan satu-satunya aktor yang memiliki wewenang untuk mengeksekusi penghapusan data penting. |
| **Unified Modeling Language (UML)** | Bahasa pemodelan visual standar yang digunakan untuk merancang dan mendokumentasikan arsitektur teknis sistem, yang diimplementasikan dalam bentuk *Use Case*, *Activity*, dan *Class Diagram*. |

---

## BAB I: PENDAHULUAN

### 1.1 Latar Belakang
Dinas Pekerjaan Umum Perumahan dan Kawasan Permukiman (DPUPKP) Kota Yogyakarta merupakan instansi pemerintah yang memiliki peran krusial dalam pembangunan dan pemeliharaan infrastruktur daerah. Dalam menjalankan tugas operasionalnya, instansi dituntut untuk mengelola berbagai macam data, laporan, dan dokumen dari berbagai bidang fungsional secara cepat dan akurat.

Pada sistem lama yang berjalan saat ini, manajemen dokumen masih mengandalkan platform **Google Sites**. Penggunaan platform tersebut dirasa belum optimal karena:
1. **Ketiadaan Basis Data Relasional Terpusat:** Memicu penumpukan surat masuk dan dokumen digital infrastruktur yang tersebar serta tidak terklasifikasi dengan baik.
2. **Absennya Pembatasan Hak Akses Spesifik:** Menimbulkan kerentanan keamanan data operasional, di mana penghapusan data secara tidak sengaja sangat rentan terjadi.
3. **Keterbatasan Unggahan & Pencarian:** Melambatnya akses pencarian data dan ketidakmampuan sistem menampung unggahan dokumen infrastruktur yang umumnya berukuran sangat besar.

Sebagai solusi komprehensif, dikembangkan **Website Pengelolaan Arsip dan Dokumen Terintegrasi berbasis Role-Based Access Control (RBAC)** menggunakan kerangka kerja **Next.js 16 (App Router) dengan bahasa pemrograman TypeScript**, di atas basis data **PostgreSQL** yang di-host pada layanan **Supabase**. Sistem ini memfasilitasi kolaborasi dan transparansi antar divisi dengan hak akses terstruktur kepada 10 pengguna internal (1 Super Admin dan 9 User Biasa yang mewakili 5 Bidang, 3 UPT, dan 1 Sekretariat), serta akun Pengguna Eksternal untuk masyarakat umum. Seluruh pengguna dapat melihat pekerjaan lintas bidang untuk kebutuhan transparansi pengawasan, namun hak untuk menambah dan mengubah data dibatasi hanya pada bidang masing-masing, serta wewenang menghapus (*delete*) data disentralisasi secara eksklusif pada Super Admin.

Dengan antarmuka interaktif berbasis tabel, pencarian dan rekapitulasi data untuk audit bulanan, audit tahunan, serta pengecekan integritas daerah yang sebelumnya membutuhkan waktu berjam-jam kini dapat diselesaikan dalam hitungan detik.

### 1.2 Rumusan Masalah
1. Bagaimana merancang dan membangun Website Pengelolaan Arsip dan Dokumen Terintegrasi untuk mengatasi masalah penumpukan persuratan dan dokumen infrastruktur di Dinas Pekerjaan Umum (PU) yang sebelumnya masih menggunakan *Google Sites*?
2. Bagaimana menerapkan sistem keamanan *Role-Based Access Control* (RBAC) yang membedakan wewenang secara spesifik antara Super Admin (akses penuh termasuk sentralisasi fitur hapus data) dan User Biasa (hak tambah/ubah terbatas pada bidangnya, namun dapat melihat seluruh bidang untuk kebutuhan transparansi)?
3. Bagaimana mengimplementasikan fitur unggah dokumen hingga 1 GiB per berkas serta antarmuka berbasis tabel interaktif guna mengoptimalkan fungsionalitas pencarian dan rekapitulasi basis data secara cepat?

### 1.3 Batasan Masalah
1. Sistem pengarsipan dibangun dan dikembangkan secara khusus untuk menyesuaikan alur kerja operasional dan tata kelola administrasi di DPUPKP Kota Yogyakarta.
2. Manajemen pengguna internal dibatasi secara mutlak pada **10 entitas pengguna**, yang dialokasikan menjadi 1 akun Super Admin dan 9 akun User Biasa (mewakili 5 Bidang, 3 UPT, dan 1 Sekretariat). Selain itu, sistem mendukung akun Pengguna Eksternal (warga) yang mendaftar mandiri melalui portal publik.
3. Penerapan RBAC di mana kapabilitas penghapusan data (*delete*) bersifat tertutup, disentralisasi, dan hanya dapat dieksekusi oleh Super Admin untuk mencegah insiden kehilangan data. Data yang dihapus tidak langsung hilang permanen, melainkan dipindahkan ke kotak sampah (*soft delete*) dengan catatan alasan, sehingga dapat dipulihkan.
4. Pengembangan antarmuka pengguna (UI) difokuskan pada aspek fungsionalitas sistem (berjalan optimal dan responsif) dengan tata letak utama menggunakan format tabel penyajian data, tanpa mengutamakan estetika desain visual yang rumit.
5. Fungsionalitas utama sistem dibatasi pada manajemen dokumen digital (unggah berkas tanpa batas ukuran, penambahan deskripsi/metadata, penelusuran, serta fitur lihat, unduh, dan ubah data), serta fitur portal publik (katalog arsip, buku tamu, feedback/aspirasi, ekspor CSV/Excel).

### 1.4 Tujuan Capstone Project
1. Membangun Website Pengelolaan Arsip dan Dokumen Terintegrasi di lingkungan Dinas PU guna menyelesaikan masalah penumpukan dokumen digital dan persuratan yang selama ini menghambat kelancaran kinerja pegawai.
2. Mengembangkan sistem basis data terpusat dengan implementasi RBAC yang memungkinkan setiap pengguna memonitor data lintas divisi demi transparansi, namun tetap membatasi manipulasi data sesuai otoritas wilayah kerjanya.
3. Memudahkan pegawai dalam mengakses, mencari, dan merekapitulasi dokumen persuratan maupun progres pekerjaan secara cepat guna menunjang kelancaran operasional kantor, audit kinerja, dan khususnya pengecekan integritas daerah.

### 1.5 Manfaat Capstone Project
* **Bagi Dinas Pekerjaan Umum (PU):** Mencegah terjadinya penumpukan surat dan berkas operasional, mengamankan integritas pangkalan data dari risiko penghapusan yang tidak disengaja, serta mempercepat alur birokrasi, terutama dalam proses pelaporan, pertanggungjawaban anggaran, dan pengecekan integritas daerah.
* **Bagi Pegawai (Pengguna Sistem):** Memfasilitasi kemudahan kolaborasi antar divisi (Bidang, UPT, dan Sekretariat) melalui sistem pemantauan pekerjaan lintas bidang yang transparan, serta membebaskan pengguna dari kendala teknis batasan ukuran berkas saat harus mengunggah lampiran dokumen infrastruktur yang krusial.
* **Bagi Masyarakat (Pengguna Eksternal):** Memungkinkan akses publik ke katalog arsip digital, pengiriman feedback/aspirasi, dan pengisian buku tamu tanpa perlu akun internal.

---

## BAB II: ANALISIS KEBUTUHAN DAN PERANCANGAN

### 2.1 Analisis Kebutuhan

#### 2.1.1 Proses Pengambilan Data
* **Data Primer:** Dilakukan melalui wawancara dan diskusi langsung dengan pihak mitra (DPUPKP Kota Yogyakarta) yang didokumentasikan dalam bentuk notulensi terkait alur kerja administrasi, struktur divisi, serta keluhan utama pegawai.
* **Data Sekunder:** Dilakukan melalui observasi langsung terhadap sistem lama (*Google Sites*) untuk memetakan keterbatasan fungsional terkait absennya basis data relasional, manajemen hak akses, dan batasan ukuran unggahan dokumen.

#### 2.1.2 Proses Analisis Kebutuhan
Menggunakan pendekatan **Thematic Analysis (Analisis Tematik)** yang mengelompokkan permasalahan ke dalam tiga tema utama beserta solusinya:
1. **Keamanan Data (Kerentanan penghapusan tidak sengaja)** $\rightarrow$ Dijawab dengan sentralisasi fungsi *Delete* khusus Super Admin (soft delete + restore).
2. **Inefisiensi Pencarian (Melambatnya akses data)** $\rightarrow$ Dijawab dengan perancangan antarmuka berbasis tabel interaktif dan pencarian instan.
3. **Kendala Kolaborasi (Ketiadaan wewenang lintas divisi)** $\rightarrow$ Dijawab dengan implementasi *Role-Based Access Control* (RBAC) yang membuka akses baca (*view*) lintas divisi namun mengunci akses tulis (*create/edit*) sesuai divisi masing-masing.

#### 2.1.3 Daftar Kebutuhan Fungsional Sistem

| No | Kebutuhan Fitur | Deskripsi |
| :-: | :--- | :--- |
| 1 | **Fitur Login (Autentikasi)** | Memvalidasi kredensial pengguna (`username` dan `password`) sebelum diberikan izin masuk ke dalam sistem. Jika kredensial tidak cocok, sistem menampilkan pesan kesalahan dan menahan pengguna di halaman autentikasi. |
| 2 | **Fitur Role-Based Access Control (Otorisasi)** | Penentu hak akses yang berjalan otomatis setelah pengguna berhasil masuk ke sistem, membedakan kewenangan secara ketat antara Super Admin, User Biasa, dan Pengguna Eksternal. |
| 3 | **Fitur Tampilan Dashboard** | Antarmuka utama sistem yang menyajikan seluruh rekapitulasi data arsip proyek strategis dalam format tabel datar untuk memaksimalkan fungsionalitas pembacaan data secara cepat tanpa elemen visual yang rumit. |
| 4 | **Fitur Pencarian dan Detail Data Proyek** | Pencarian berbasis kata kunci pada kolom tabel untuk memfilter berkas proyek secara instan, serta kapabilitas membuka detail informasi data secara mendalam. Terbuka bagi seluruh tingkat pengguna demi memfasilitasi transparansi informasi lintas bidang. |
| 5 | **Fitur Tambah/Unggah Data Proyek** | Pegawai memilih kode klasifikasi arsip dan mengisi data pekerjaan. PostgreSQL menetapkan ID unik untuk setiap arsip. Arsip dapat memuat hingga enam jenis dokumen (`SPK`, `SPMK`, `BA`, `Spektek`, `RAB`, dan `Asb Drawing`) hingga 1 GiB per berkas. Staf wajib memiliki SPK, SPMK, dan BA saat membuat atau menyimpan perubahan arsip bidangnya. Super Admin dapat menyimpan arsip dengan lampiran yang belum lengkap. |
| 6 | **Fitur Ubah/Edit Data Proyek** | Memperbarui informasi teks deskripsi atau lampiran berkas proyek yang sudah ada di basis data. Akses edit bagi Super Admin terbuka secara global, sedangkan bagi User Biasa divalidasi oleh sistem dan hanya diizinkan pada dokumen milik divisinya sendiri. |
| 7 | **Fitur Unduh File Dokumen** | Memberikan kapabilitas bagi Super Admin dan staf bidang pemilik arsip untuk mengunduh lampiran berkas proyek strategis secara langsung berupa berkas digital melalui halaman detail proyek yang menampilkan *checklist* 6 dokumen fisik. |
| 8 | **Fitur Hapus Data Proyek** | Menghapus rekaman data proyek strategis secara permanen dari basis data (soft delete dengan catatan alasan + opsi hapus permanen). Hak operasional fitur ini dikunci secara mutlak dan hanya ditampilkan pada antarmuka Super Admin. |
| 9 | **Fitur Kelola Pengguna** | Kontrol manajemen akun khusus bagi Super Admin untuk mendaftarkan, memonitor, atau menyesuaikan data kredensial dari total 10 pengguna sistem (1 Super Admin dan 9 User Biasa yang mewakili 5 Bidang, 3 UPT, dan 1 Sekretariat). |
| 10 | **Fitur Logout** | Menghapus sesi aktif pengguna yang sedang berjalan, keluar dari aplikasi secara aman, dan mengarahkan kembali tampilan ke halaman *login* utama. |
| 11 | **Portal Arsip Publik** | Halaman katalog arsip digital yang dapat diakses masyarakat tanpa login, dilengkapi verifikasi buku tamu dan permintaan PPID. |
| 12 | **Buku Tamu Digital** | Pencatatan identitas tamu umum sebelum mengakses katalog arsip digital. |
| 13 | **Feedback/Aspirasi Publik** | Formulir kritik, saran, dan aspirasi masyarakat yang dapat dikelola dan ditindaklanjuti oleh Super Admin. |
| 14 | **Log Aktivitas (Audit Trail)** | Pencatatan seluruh aktivitas pengguna (login, CRUD, ekspor) untuk keperluan audit oleh Super Admin. |
| 15 | **Ekspor Data (CSV/Excel)** | Kemampuan mengekspor seluruh data arsip ke format CSV atau Excel (.xlsx) dengan styling header. |
| 16 | **Registrasi Pengguna Eksternal** | Formulir pendaftaran mandiri untuk warga/eksternal yang ingin mengakses portal publik. |
| 17 | **Visitor Analytics** | Pencatatan dan statistik kunjungan portal publik selama 1 tahun terakhir. |
| 18 | **Soft Delete & Restore** | Data yang dihapus dipindahkan ke kotak sampah dengan catatan alasan, dapat dipulihkan oleh Super Admin. |

---

### 2.2 Perancangan Sistem

#### 2.2.1 Use Case Diagram
Terdapat tiga aktor utama dalam sistem:
* **Super Admin:** Memiliki akses ke seluruh *use case*: `Login`, `Logout`, `Melihat Detail Data Surat/File`, `Mencari Data Surat/File`, `Menambah Data Surat/File`, `Mengedit Data Surat/File`, `Mengunduh File`, `Menghapus Data Surat/File` (soft delete + restore), `Kelola Pengguna`, `Ekspor Data (CSV/Excel)`, dan `Melihat Log Aktivitas`.
* **User Biasa:** Memiliki akses ke *use case*: `Login`, `Logout`, `Melihat Detail Data Surat/File` (semua bidang), `Mencari Data Surat/File` (semua bidang), `Menambah Data Surat/File` (khusus bidangnya), `Mengedit Data Surat/File` (khusus bidangnya), dan `Mengunduh File` (khusus bidangnya).
* **Pengguna Eksternal:** Memiliki akses ke *use case*: `Login`/`Registrasi`, `Melihat Katalog Arsip Publik`, `Mengisi Buku Tamu`, `Mengirim Feedback/Aspirasi`, dan `Mengekspor Data CSV`.

#### 2.2.2 Activity Diagram
Sistem dirancang dengan beberapa alur aktivitas utama yang terbagi dalam dua *swimlane* (**User** dan **Website Arsip**):
1. **Activity Diagram Penambahan Data (*Create New Data*):** User *login* $\rightarrow$ Validasi kredensial $\rightarrow$ Masuk ke Dashboard Utama $\rightarrow$ Pilih menu "Tambah Dokumen" $\rightarrow$ Sistem menampilkan form tambah dokumen $\rightarrow$ User mengisi data dokumen dan menekan tombol "Simpan" $\rightarrow$ Sistem memeriksa validasi dan kelengkapan form $\rightarrow$ Jika valid, sistem menyimpan data dokumen sesuai bidang user.
2. **Activity Diagram Pembaruan Data (*Update Data*):** User *login* $\rightarrow$ Masuk ke Dashboard Utama $\rightarrow$ Pilih menu "Lihat Dokumen" $\rightarrow$ Pilih data dokumen yang ingin diperbarui $\rightarrow$ Sistem menampilkan halaman form Edit Data $\rightarrow$ User memperbarui isi data dokumen dan menekan tombol "Simpan" $\rightarrow$ Sistem memeriksa validasi dan kelengkapan form $\rightarrow$ Jika valid, sistem menyimpan perubahan data sesuai bidang user.
3. **Activity Diagram Penghapusan Data (*Delete Data*):** User *login* $\rightarrow$ Masuk ke Dashboard Utama $\rightarrow$ Pilih aksi hapus data dokumen yang sudah ada $\rightarrow$ Sistem memeriksa *Role* pengguna $\rightarrow$ Jika `Role == Super Admin`, data terpilih berhasil dihapus (soft delete dengan catatan alasan) $\rightarrow$ Jika bukan Super Admin, sistem menampilkan pesan peringatan *"Hanya Super Admin yang Bisa Menghapus Data Ini"* dan data tidak terhapus.
4. **Activity Diagram Portal Publik:** Pengunjung membuka landing page $\rightarrow$ Mengisi buku tamu $\rightarrow$ Mengakses katalog arsip publik $\rightarrow$ Mengirim feedback/aspirasi $\rightarrow$ Sistem mencatat kunjungan dan feedback ke basis data.

#### 2.2.3 Entity Relationship Diagram (ERD)
Basis data relasional terdiri dari **8 tabel utama**: `roles`, `divisions`, `users`, `project_data`, `feedbacks`, `site_access_logs`, `guest_books`, dan `activity_logs`. Basis data diimplementasikan menggunakan **PostgreSQL** yang di-host pada layanan **Supabase**, dengan *Row Level Security (RLS)* diaktifkan pada seluruh tabel.

```mermaid
erDiagram
    ROLES ||--o{ USERS : "memiliki"
    DIVISIONS ||--o{ USERS : "menampung"
    USERS ||--o{ PROJECT_DATA : "mengunggah data"
    DIVISIONS ||--o{ PROJECT_DATA : "memiliki arsip proyek"
    USERS ||--o{ ACTIVITY_LOGS : "mencatat aktivitas"
    USERS ||--o{ FEEDBACKS : "meninjau feedback"

    ROLES {
        SERIAL id PK
        VARCHAR role_name UK "Super Admin, User Biasa, Pengguna Eksternal"
    }

    DIVISIONS {
        SERIAL id PK
        VARCHAR division_name "Nama Bidang / UPT / Sekretariat"
        VARCHAR type "Bidang, UPT, Sekretariat"
        VARCHAR code UK "2–10 huruf kapital, mis. BM, SDA, UPTPAL"
    }

    USERS {
        SERIAL id PK
        VARCHAR name
        VARCHAR username UK
        VARCHAR password "Hash bcrypt"
        INTEGER role_id FK "Menunjuk tabel roles"
        INTEGER division_id FK "Nullable - null untuk Super Admin"
        TIMESTAMPTZ created_at "Waktu pembuatan akun"
    }

    PROJECT_DATA {
        BIGSERIAL id PK "Auto Increment"
        TEXT kode_klasifikasi_arsip FK "Kode klasifikasi Perwal"
        INTEGER tahun "Tahun anggaran (2023-2026)"
        INTEGER division_id FK "Menunjuk tabel divisions"
        VARCHAR program
        VARCHAR kegiatan
        VARCHAR sub_kegiatan
        VARCHAR lokasi
        BIGINT nilai_proyek "Nilai kontrak dalam Rupiah"
        VARCHAR nama_proyek
        TEXT deskripsi_singkat "Opsional"
        VARCHAR file_spk "Path berkas SPK"
        VARCHAR file_spmk "Path berkas SPMK"
        VARCHAR file_ba "Path berkas BA/BAST"
        VARCHAR file_spektek "Path berkas Spektek"
        VARCHAR file_rab "Path berkas RAB"
        VARCHAR file_asb_drawing "Path As-Built Drawing"
        TIMESTAMPTZ uploaded_at "Waktu unggah"
        INTEGER uploaded_by FK "Menunjuk tabel users"
        BOOLEAN is_deleted "Status soft delete (default false)"
        TIMESTAMPTZ deleted_at "Waktu penghapusan (nullable)"
        INTEGER deleted_by FK "Pengguna yang menghapus (nullable)"
    }

    FEEDBACKS {
        BIGSERIAL id PK
        VARCHAR nama_pengirim "Opsional"
        VARCHAR kontak_pengirim "Opsional"
        VARCHAR kategori "Umum / Saran / Keluhan / dll."
        TEXT pesan "Isi feedback"
        VARCHAR status "baru / dibaca / ditindaklanjuti"
        TIMESTAMPTZ created_at "Waktu pengiriman"
        INTEGER reviewed_by FK "Peninjau (nullable)"
        TIMESTAMPTZ reviewed_at "Waktu peninjauan (nullable)"
    }

    SITE_ACCESS_LOGS {
        BIGSERIAL id PK
        VARCHAR path "Path halaman yang diakses"
        VARCHAR ip_hash "Hash IP pengunjung"
        TEXT user_agent "Browser pengunjung"
        TIMESTAMPTZ visited_at "Waktu kunjungan"
        INTEGER user_id FK "Pengguna (nullable)"
    }

    GUEST_BOOKS {
        SERIAL id PK
        VARCHAR nama "Nama tamu"
        TEXT alamat "Alamat tamu"
        VARCHAR no_telp "Nomor telepon"
        TEXT keperluan "Keperluan kunjungan"
        VARCHAR ip_address "IP pengunjung"
        TEXT user_agent "Browser pengunjung"
        TIMESTAMPTZ created_at "Waktu pengisian"
    }

    ACTIVITY_LOGS {
        SERIAL id PK
        INTEGER user_id FK "Pengguna (nullable)"
        VARCHAR user_name "Nama pengguna"
        VARCHAR user_role "Peran pengguna"
        VARCHAR division_name "Divisi pengguna"
        VARCHAR action "Jenis aksi (CREATE, UPDATE, DELETE, EXPORT_CSV, EXPORT_XLSX, dll.)"
        VARCHAR entity_type "Jenis entitas (PROJECT, USER, REPORT, dll.)"
        VARCHAR entity_id "ID entitas yang terpengaruh"
        TEXT description "Deskripsi aktivitas"
        VARCHAR ip_address "IP pengguna"
        TIMESTAMPTZ created_at "Waktu aktivitas"
    }
```

**Keterangan batasan atribut (*constraint*):**

| Atribut | Batasan | Alasan |
| :--- | :--- | :--- |
| `roles.role_name` | `NOT NULL UNIQUE` | Nama peran harus unik agar tidak terjadi duplikasi hak akses. |
| `divisions.code` | `NOT NULL UNIQUE` | Kode singkat unit kerja dipakai sebagai label ringkas pada tabel dan badge antarmuka. |
| `users.username` | `NOT NULL UNIQUE` | Menjaga keunikan identitas masuk seluruh akun sistem. |
| `users.division_id` | *Nullable* | Super Admin beroperasi lintas divisi sehingga tidak terikat pada satu divisi (bernilai `null`). |
| `project_data.id` | `PRIMARY KEY` | ID internal yang dibuat otomatis oleh PostgreSQL. |
| `project_data.kode_klasifikasi_arsip` | `REFERENCES archive_classifications(code)` | Satu klasifikasi resmi dapat digunakan beberapa arsip. Arsip lama dapat memiliki nilai kosong sampai diklasifikasikan. |
| `project_data.kode_arsip` | *Nullable* | Nomor registrasi historis dari versi sebelumnya. Migrasi 015 menyimpan nilai lama sebagai riwayat. |
| `project_data.file_*` (6 kolom) | *Nullable* | Berkas kontrak dan teknis boleh diunggah bertahap mengikuti progres pekerjaan proyek. |
| `project_data.division_id` & `uploaded_by` | `NOT NULL` + *Foreign Key* | Menjaga konsistensi data; setiap arsip wajib memiliki kepemilikan divisi dan pengunggah yang jelas. |
| `project_data.is_deleted` & `deleted_at` & `deleted_by` | *Soft Delete* | Data yang dihapus tidak langsung hilang permanen, melainkan dipindahkan ke kotak sampah dengan catatan alasan, sehingga dapat dipulihkan. |
| `activity_logs` | *Audit Trail* | Pencatatan seluruh aktivitas pengguna untuk keperluan audit. |
| `site_access_logs` | *Visitor Analytics* | Pencatatan kunjungan portal publik selama 1 tahun terakhir. |
| `guest_books` | *Buku Tamu Digital* | Pencatatan identitas tamu umum sebelum mengakses katalog arsip digital. |
| `feedbacks` | *Feedback/Aspirasi* | Formulir kritik, saran, dan aspirasi masyarakat yang dapat dikelola oleh Super Admin. |

#### 2.2.4 Flowchart Sistem
Berikut adalah alur logika (*flowchart*) untuk proses utama dalam aplikasi:

##### A. Flowchart Proses Login & Otorisasi
```mermaid
flowchart TD
    A([Mulai]) --> B[Pengguna Membuka Website]
    B --> C[Masukkan Username & Password]
    C --> D[Sistem Memvalidasi Kredensial]
    D --> E{Kredensial Valid?}
    E -- Tidak --> F[Tampilkan Pesan Error]
    F --> C
    E -- Ya --> G[Cek Role Pengguna]
    G --> H{Role == Super Admin?}
    H -- Ya --> I[Akses Dashboard Utama - Hak Penuh]
    H -- Tidak --> J[Akses Dashboard Utama - Akses Terbatas]
    I --> K[Tampilkan Data Format Tabel]
    J --> K
    K --> L([Selesai])
```

##### B. Flowchart Tambah/Unggah Dokumen
```mermaid
flowchart TD
    A([Mulai]) --> B[Pilih Menu 'Tambah Dokumen']
    B --> C[Isi Form Deskripsi]
    C --> D[Pilih File untuk Diunggah hingga 1 GiB]
    D --> E[Klik 'Simpan']
    E --> F[Sistem Mengecek Role]
    F --> G{Role == Super Admin?}
    G -- Ya --> H[Sistem Menyimpan Data]
    G -- Tidak: User Biasa --> I[Sistem Mengunci Entri Data Hanya untuk Bidang User Tersebut]
    I --> J[Sistem Menyimpan Data]
    H --> K[Tampilkan Notifikasi 'Berhasil Disimpan']
    J --> K
    K --> L([Selesai])
```

##### C. Flowchart Ubah/Edit Data
```mermaid
flowchart TD
    A([Mulai]) --> B[Pilih Data pada Tabel]
    B --> C[Klik Tombol 'Edit']
    C --> D[Sistem Mengecek Role]
    D --> E{Role == Super Admin?}
    E -- Ya --> F[Tampilkan Form Edit Data]
    F --> G[Simpan Perubahan]
    E -- Tidak: User Biasa --> H[Cek Kepemilikan Data]
    H --> I{Data Milik Bidang Sendiri?}
    I -- Ya --> J[Tampilkan Form Edit Data]
    J --> K[Simpan Perubahan]
    I -- Tidak: Bidang Lain --> L[Tampilkan Pesan 'Akses Ditolak' - View Only]
    L --> M([Selesai])
    G --> N[Perbarui Tampilan Tabel]
    K --> N
    N --> O([Selesai])
```

##### D. Flowchart Hapus Data (*Delete*)
```mermaid
flowchart TD
    A([Mulai]) --> B[Pilih Data pada Tabel]
    B --> C[Klik Tombol 'Hapus']
    C --> D[Sistem Mengecek Role]
    D --> E{Role == Super Admin?}
    E -- Ya --> F[Tampilkan Konfirmasi Hapus]
    F --> G{Yakin Hapus?}
    G -- Ya --> H[Hapus Data dari Database (Soft Delete)]
    H --> I[Tampilkan Notifikasi 'Berhasil Dihapus']
    G -- Tidak --> J[Batal]
    E -- Tidak: User Biasa --> K[Tampilkan Pesan 'Akses Ditolak']
    I --> L[Kembali ke Dashboard]
    J --> L
    K --> L
    L --> M([Selesai])
```

#### 2.2.5 Class Diagram
Struktur pemrograman berorientasi objek pada sistem dirancang melalui kelas-kelas berikut:

```mermaid
classDiagram
    class Role {
        +int id
        +string role_name
    }
    class Division {
        +int id
        +string division_name
        +string type
        +string code
    }
    class User {
        +int id
        +string name
        +string username
        +string password
        +int role_id
        +int division_id
        +login()
        +logout()
        +viewProject()
        +searchProject()
        +uploadProject()
        +editOwnDivisionProject()
        +downloadFile()
    }
    class SuperAdmin {
        +manageUser()
        +viewAllProject()
        +editAllProject()
        +deleteProject()
        +restoreProject()
        +viewActivityLog()
    }
    class ProjectData {
        +int id
        +string kode_klasifikasi_arsip
        +int tahun
        +int division_id
        +string program
        +string kegiatan
        +string sub_kegiatan
        +string lokasi
        +bigint nilai_proyek
        +string nama_proyek
        +string deskripsi_singkat
        +string file_spk
        +string file_spmk
        +string file_ba
        +string file_spektek
        +string file_rab
        +string file_asb_drawing
        +timestamp uploaded_at
        +int uploaded_by
        +boolean is_deleted
        +timestamp deleted_at
        +int deleted_by
        +upload()
        +update()
        +delete()
        +download()
        +view()
    }
    class Feedback {
        +int id
        +string nama_pengirim
        +string kontak_pengirim
        +string kategori
        +string pesan
        +string status
        +timestamp created_at
        +int reviewed_by
        +timestamp reviewed_at
    }
    class GuestBook {
        +int id
        +string nama
        +string alamat
        +string no_telp
        +string keperluan
        +timestamp created_at
    }
    class ActivityLog {
        +int id
        +int user_id
        +string user_name
        +string user_role
        +string division_name
        +string action
        +string entity_type
        +string entity_id
        +string description
        +timestamp created_at
    }

    Role "1" -- "0..*" User : memiliki
    Division "1" -- "0..*" User : menampung
    User <|-- SuperAdmin
    User "1" -- "0..*" ProjectData : mengunggah
    Division "1" -- "0..*" ProjectData : memiliki arsip
    User "1" -- "0..*" ActivityLog : mencatat
    User "1" -- "0..*" Feedback : meninjau
```

> **Catatan implementasi:** pada kode sumber, penentuan hak arsip menggunakan matriks bersama dan `canArchive()` di `src/lib/archive-authorization.ts`, dengan pemeriksaan role, bidang, operasi, dan status arsip pada server. Class Diagram di atas menggambarkan model konseptual hak akses yang berlaku.

#### 2.2.6 Rancangan Antarmuka (Wireframe Dashboard)
Rancangan *wireframe* halaman utama (**Sistem Arsip Proyek Strategis**) terdiri dari elemen-elemen fungsional berikut:
1. **Sidebar Navigasi Kiri** (dapat dikecilkan/*collapse* pada layar desktop):
   * `Dashboard`
   * `Data Arsip`
   * `Tambah Arsip`
   * `Kelola Pengguna` — **hanya ditampilkan bagi Super Admin**
   * `Log Aktivitas` — **hanya ditampilkan bagi Super Admin**
   * `Buku Tamu` — **hanya ditampilkan bagi Super Admin & User Biasa**
   * `Aspirasi / Feedback` — **hanya ditampilkan bagi Super Admin & User Biasa**
   * `Panduan`
   * `Keluar (Logout)` — ter-*pin* di bagian bawah sidebar
2. **Header Atas:** Menampilkan nama pengguna beserta informasi peran dan divisinya (contoh: *User Biasa - Bidang Bina Marga*), dilengkapi badge peran.
3. **Kartu Ringkasan Statistik (*Summary Cards*) — khusus Super Admin:**
   * `Total Arsip` (seluruh divisi)
   * `Semua Bidang` (cakupan akses lintas divisi)
   * `File Terbaru` (unggah dalam 30 hari terakhir)
   * `Dokumen Belum Lengkap`
4. **Banner Identitas Bidang — khusus User Biasa:** sebagai pengganti kartu statistik, menampilkan nama divisi beserta kode singkatnya.
5. **Bilah Pencarian & Filter** (dipasang langsung di atas tabel dan berlaku seketika tanpa tombol *filter* tambahan):
   * Input pencarian kata kunci (*search bar*)
   * Dropdown filter `Tahun`, `Bidang`, dan `Status Berkas` (Lengkap / Belum Lengkap)
   * Tombol `Reset Filter` untuk mengembalikan kondisi awal
6. **Tabel Utama (Rekapitulasi Arsip):**
   * Kolom pekerjaan menampilkan nama proyek, kode klasifikasi, dan lokasi. Tabel juga memuat bidang, tahun, nilai proyek, status berkas, dan tindakan.
   * `Status Berkas` ditampilkan sebagai *badge* berwarna (hijau *Lengkap* atau amber *Belum Lengkap (n/6)*).
   * Kolom `Aksi` memuat: `Lihat Detail` (ikon mata), `Edit` (ikon pensil, nonaktif bila proyek bukan milik divisi pengguna), dan `Hapus` (ikon tong sampah, **hanya bagi Super Admin**).
   * Unduhan berkas dilakukan melalui *modal* detail proyek yang memuat *checklist* 6 dokumen fisik.
   * Dilengkapi komponen navigasi halaman (*Pagination*) dengan pilihan ukuran halaman `10`, `25`, atau `50` baris.
7. **Portal Publik (`/arsip`):** Halaman katalog arsip digital 16 kolom untuk masyarakat, dilengkapi verifikasi buku tamu dan permintaan PPID.
8. **Halaman Landing Page (`/`):** Halaman publik yang tidak memerlukan sesi, menampilkan profil sistem, paket strategis, berita proyek, dan formulir feedback.

---

## BAB III: RENCANA CAPSTONE PROJECT

### 3.1 Tahapan Pelaksanaan (Metode Agile)
Pengembangan sistem menggunakan pendekatan iteratif **Agile** melalui 5 tahapan berurutan:
1. **Analisis Kebutuhan (*Requirement Analysis*):** Observasi dan diskusi dengan pihak DPUPKP Kota Yogyakarta untuk menyusun daftar kebutuhan sistem (RBAC, unggahan berkas besar, dan antarmuka tabel).
2. **Perancangan Sistem (*System Design*):** Pembuatan pemodelan UML (*Use Case*, *Activity*, *Class Diagram*), perancangan basis data (ERD), *Flowchart*, serta pembuatan *Wireframe*.
3. **Implementasi Sistem (*Development*):** Penulisan kode program untuk modul autentikasi RBAC, antarmuka tabel, dan sistem unggah dokumen secara bertahap sesuai prioritas fitur.
4. **Pengujian Sistem (*Testing*):** Pengujian fungsionalitas setiap modul dan validasi hak akses RBAC untuk memastikan sistem bebas dari *bug*.
5. **Penerapan dan Evaluasi (*Deployment & Evaluation*):** *Deployment* sistem ke lingkungan operasional DPUPKP Kota Yogyakarta serta evaluasi akhir terkait penyelesaian masalah penumpukan dokumen dan kemudahan pengecekan integritas daerah.

### 3.2 Timeline Pelaksanaan Capstone 2 (4 Bulan)
(Timeline tetap sama seperti versi sebelumnya.)

### 3.3 Spesifikasi Alat dan Bahan

#### 1. Perangkat Keras (*Hardware*)
* **Workstation:** Laptop / Komputer (PC)
* **Prosesor (CPU):** Setara Intel Core i5 atau AMD Ryzen 5 (atau lebih tinggi)
* **Memori (RAM):** Minimal 8 GB
* **Penyimpanan (*Storage*):** Solid State Drive (SSD) minimal 256 GB

#### 2. Perangkat Lunak (*Software*)
* **Sistem Operasi:** Windows / macOS / Linux
* **IDE / Text Editor:** Visual Studio Code (VS Code)
* **Kerangka Kerja Full-Stack (*Framework*):** Next.js 16 (App Router) — menyatukan lapisan *front-end* dan *back-end* dalam satu basis kode
* **Bahasa Pemrograman:** TypeScript 5 dengan pustaka React 19
* **Bahasa Antarmuka (*Styling*):** Tailwind CSS v4
* **Pustaka Ikon Antarmuka:** Lucide React
* **Bahasa Basis Data & Driver:** PostgreSQL melalui driver `pg` (Connection Pool), di-host pada layanan **Supabase** (mode Transaction Pooler, port 6543)
* **Runtime & Package Manager:** Node.js (versi 22 LTS) dengan npm
* **Server Aplikasi:** Server bawaan Next.js — `npm run dev` (mode pengembangan) dan `npm run build && npm run start` (mode produksi)
* **Pemodelan Visual:** PlantUML / Draw.io (Mermaid untuk diagram *flowchart* pada dokumen ini)
* **Web Browser:** Google Chrome / Mozilla Firefox / Microsoft Edge

### 3.4 Mekanisme Keamanan Sistem

Implementasi RBAC pada sistem ini tidak hanya mengandalkan penyembunyian tombol di antarmuka, melainkan menerapkan arbitrator pada **lapisan server** secara berlapis (*defense in depth*). Berikut rincian mekanisme yang telah diterapkan:

#### a. Autentikasi
| Aspek | Implementasi |
| :--- | :--- |
| **Penyimpanan kata sandi** | Disimpan sebagai **hash bcrypt** (cost factor 10) — bukan teks biasa. Verifikasi menggunakan `bcrypt.compare` yang tahan *timing attack*. |
| **Panjang kata sandi** | Minimal **6 karakter** dan maksimal **72 byte**, berlaku pada password sementara, pergantian saat login pertama, dan pengelolaan akun oleh Super Admin. |
| **Token sesi** | Berformat `<base64url(payload)>.<base64url(HMAC-SHA256)>`. Cookie `dpupkp_session` ditandatangani dengan kunci rahasia server, sehingga **tidak dapat dipalsukan** oleh pihak klien (termasuk dalam menaikkan `role_id` menjadi Super Admin). |
| **Perbandingan tanda tangan** | Menggunakan `crypto.timingSafeEqual` agar tidak bocor melalui analisis *timing*. |
| **Validasi payload** | Setiap field payload divalidasi secara *runtime* (bukan sekadar *cast* TypeScript), termasuk masa berlaku token (`exp`). |
| **Proteksi cookie** | Atribut `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age` 8 jam, dan `Secure` otomatis aktif pada mode produksi. |
| **Pembatasan laju (*rate limiting*)** | Login dan perubahan kata sandi memakai reservasi atomik di PostgreSQL: maksimal 5 percobaan tanpa keberhasilan, lalu blokir 10 menit. Blokir bertahan setelah restart, respons 429 memuat `Retry-After`, dan keberhasilan hanya membersihkan counter jika belum ada percobaan lebih baru. |
| **Kode klasifikasi arsip** | Arsip baru wajib memilih kode dalam Lampiran Perwal Yogyakarta Nomor 23 Tahun 2024. Tiga digit pertama menunjukkan klasifikasi primer dan segmen setelah titik pertama menunjukkan klasifikasi sekunder. Rincian mengikuti penulisan di lampiran, misalnya `600.1.8`, `600.1.10`, atau `600.1.8.3`. Satu kode dapat dipakai oleh beberapa arsip. PostgreSQL membedakan setiap arsip dengan ID internal. Migrasi 014 memasang katalog 2.988 kode dan migrasi 015 memungkinkan arsip baru disimpan dengan satu kode klasifikasi. [Perwal di JDIH Kota Yogyakarta](https://jdih.jogjakota.go.id/home/produk_hukum/detail/3535) |
| **Header keamanan & CSRF** | Halaman memakai CSP dengan nonce skrip baru per respons, `X-Frame-Options: DENY`, `Referrer-Policy`, dan `nosniff`. Seluruh mutasi memeriksa Origin atau Referer yang sesuai; request tanpa keduanya ditolak. Halaman dirender dinamis untuk nonce. Unggahan tetap streaming karena pemeriksaan hanya membaca header di handler. |
| **Masa berlaku sesi** | 8 jam (timeout). Pengguna akan mendapat notifikasi saat sesi mendekati kedaluwarsa. |

#### b. Otorisasi (RBAC)
| Kewenangan | Penegakan di server |
| :--- | :--- |
| Menambah data | User Biasa terkunci pada `division_id` miliknya; percobaan menunjuk divisi lain ditolak `403`. |
| Mengubah data | `canArchive`: Super Admin atau staf bidang pemilik, pada arsip aktif. |
| Menghapus data | `canArchive`: eksklusif Super Admin. Soft delete dengan catatan alasan + opsi hapus permanen. |
| Memulihkan data | Eksklusif Super Admin (restore dari kotak sampah). |
| Kelola pengguna | Eksklusif Super Admin pada seluruh *endpoint* `GET`/`POST`/`PUT`/`DELETE` `/api/users`. |
| Melihat data | Metadata aktif lintas bidang untuk staf; katalog publik untuk tamu/eksternal. Kotak sampah khusus Super Admin. |
| Unduh berkas | Super Admin atau staf bidang pemilik arsip aktif. Nama/URL lampiran bidang lain disembunyikan. |
| Ekspor data (CSV/Excel) | Mengikuti hak lihat metadata: staf lintas bidang dengan redaksi lampiran; tamu/eksternal hanya katalog publik; kotak sampah khusus Super Admin. |
| Log aktivitas | Eksklusif Super Admin. |
| Portal publik | Pengguna eksternal dapat mengakses katalog arsip, buku tamu, dan feedback tanpa akun internal. |

#### c. Proteksi Data
| Aspek | Implementasi |
| :--- | :--- |
| **Endpoint dokumen** | `/docs/[filename]` memerlukan sesi valid. Akses anonim akan dialihkan ke halaman login. |
| **Penyimpanan berkas** | Dokumen disimpan di `data/uploads/` — **di luar** folder `public/`, sehingga tidak dapat disajikan sebagai aset statis tanpa pemeriksaan autentikasi. |
| **Penyajian berkas** | Selalu sebagai lampiran (`Content-Disposition: attachment`) dengan header `X-Content-Type-Options: nosniff` dan `Content-Security-Policy: sandbox`, sehingga berkas aktif (`.html`, `.svg`, `.js`) tidak dapat dieksekusi pada *origin* aplikasi. |
| **Allow-list format** | Unggahan dibatasi pada format dokumen yang relevan (PDF, XLSX, XLS, DOC, DOCX, DWG, DXF, PNG, JPG, JPEG, ZIP, RAR, 7Z). Format di luar daftar ditolak `400`. |
| **Batas ukuran** | JSON dibatasi 64 KiB sebelum parsing. Endpoint `/api/upload` mengalirkan berkas ke disk dengan batas 1 GiB per berkas, yang dapat diturunkan lewat `MAX_UPLOAD_BYTES`. IIS dan Nginx memberi ruang hingga 1025 MiB untuk badan multipart pada rute unggah. |
| **Kebocoran kredensial** | Kolom `password` **tidak pernah** dipilih pada kueri `/api/users`, sehingga hash kata sandi tidak pernah dikirim ke peramban. |
| **Perlindungan akun** | Pengguna tidak dapat menurunkan peran akunnya sendiri, dan sistem selalu menyisakan minimal satu akun Super Admin. |
| **Row Level Security (RLS)** | RLS diaktifkan pada seluruh tabel PostgreSQL (Supabase) agar tabel tidak terekspos secara publik melalui PostgREST API. |
| **Log Aktivitas** | Seluruh aktivitas (login, CRUD, ekspor) dicatat ke tabel `activity_logs` untuk keperluan audit. |

#### d. Ketahanan Sistem dan Pemeliharaan
| Aspek | Implementasi |
| :--- | :--- |
| **Paginasi** | Dilakukan di sisi server (`LIMIT`/`OFFSET`) dengan penghitungan total, bukan di sisi klien, sehingga performa tetap baik pada data bertumbuh. |
| **Basis data** | PostgreSQL internal menggunakan migrasi berversi. Supabase dapat dipakai sebagai sumber migrasi. |
| **CI/CD** | GitHub Actions dengan PostgreSQL service container. Pipeline menjalankan lint, build, dan 48 pengujian integrasi. |
| **Uji otomatis** | `npm test` memverifikasi health aplikasi/DB dan pemulihan koneksi, onboarding kata sandi, penolakan cookie palsuan, ketiadaan kebocoran kata sandi, proteksi dokumen, streaming unggah-unduh, pembersihan lampiran, *rate limiting*, otorisasi peran, kebenaran paginasi, serta ketersediaan landing page publik tanpa melemahkan proteksi dashboard. |

### 3.5 Cara Menjalankan Proyek

Untuk pengembangan, pasang Node.js 22 dan PostgreSQL lokal. Pastikan layanan PostgreSQL berjalan dan siapkan password akun PostgreSQL `postgres` yang dibuat saat instalasi. Dari folder proyek, jalankan perintah berikut di PowerShell Windows.

```powershell
npm.cmd ci
npm.cmd run dev:setup
npm.cmd run dev -- --hostname 127.0.0.1
```

Di macOS atau Linux, gunakan `npm` sebagai pengganti `npm.cmd`. Masukkan password PostgreSQL saat `dev:setup` memintanya. Setup membuat `dpupkp_demo`, menerapkan migrasi, mengisi data contoh, dan menulis konfigurasi `.env.development.local` yang diabaikan Git. Simpan password sementara `superadmin` yang ditampilkan. Buka `http://127.0.0.1:3000/login`, masuk sebagai `superadmin`, lalu ganti password pada login pertama.

Untuk pemakaian harian, cukup jalankan `npm run dev -- --hostname 127.0.0.1`. Ulangi `npm run dev:setup` jika ada migrasi baru dari GitHub. Setup memakai database demo yang sudah dikonfigurasi tanpa mengisi ulang data contoh atau mereset password. Jika PostgreSQL menggunakan port lain, jalankan setup pertama dengan `npm run dev:setup -- --port 5433` sesuai port instalasi.

Setiap anggota mengerjakan fitur di branch masing-masing dan mengajukan pull request ke `master`. Perubahan skema dibagikan sebagai file migrasi yang baru. Kredensial, konfigurasi lokal, dan data masing-masing tetap berada di laptop pengembang.

`npm run build` memakai font Geist dari repo dan dapat dijalankan tanpa internet setelah dependensi terpasang. Hasilnya ada di `.next/standalone`, termasuk `public/` dan `.next/static/`. Untuk menguji hasil build dari checkout, jalankan `npm run start`.

Untuk deployment, salin isi `.next/standalone` ke server dengan OS dan arsitektur yang sama dengan mesin build. Atur `DATABASE_URL`, `SESSION_SECRET`, dan `UPLOAD_DIR` lewat environment server, lalu jalankan `node server.js` dari direktori paket. Gunakan path absolut `UPLOAD_DIR` yang persisten dan berada di luar direktori build serta `public/`. Aplikasi tetap memerlukan akses ke PostgreSQL saat berjalan. Jika server tidak memiliki akses internet, gunakan PostgreSQL yang dapat dijangkau melalui jaringan internal.

Lihat [panduan deployment kantor](DEPLOYMENT_KANTOR.md) untuk migrasi PostgreSQL, penyiapan akun, serta backup dan pemulihan. Untuk PC Windows, tersedia [pemasangan IIS HTTPS + NSSM](deploy/windows/README.md) dengan hostname internal, firewall intranet, akun LocalService, restart dan startup saat boot. Endpoint `/api/health` memberi 200 saat app/DB siap atau 503 saat DB gagal, tanpa cache atau detail koneksi.

**Skrip pendukung yang tersedia:**

Operasional produksi memakai [panduan retensi, observability dan rilis](deploy/operations/README.md). Draf retensi belum mengaktifkan penghapusan data kantor; persetujuan kebijakan/JRA diperlukan sebelum mode apply. Halaman `/dashboard/operasional` hanya untuk Super Admin. Dokumen yang tidak tersedia di disk mengembalikan 404.

| Perintah | Fungsi |
| :--- | :--- |
| `npm run dev:setup` | Menyiapkan PostgreSQL demo lokal dan menerapkan migrasi berikutnya untuk pengembangan. |
| `npm run db:seed` | Mengisi fixture demo/CI PostgreSQL setelah migrasi. |
| `npm run db:account` | Membuat Super Admin pertama atau mereset kata sandi akun yang ada melalui database. |
| `npm run db:migrate` | Menerapkan skema berversi dan izin role aplikasi. |
| `npm run archive:scheduled -- "<path-config>"` | Backup sesuai konfigurasi Windows dengan retensi 7 harian, 4 mingguan, 12 bulanan. |
| `npm run archive:drill -- "<snapshot>"` | Memulihkan ke database dan direktori kosong serta membandingkan jumlah baris dan lampiran. |
| `npm run test:backup` | Uji retensi dan DR pada PostgreSQL sementara melalui `BACKUP_TEST_ADMIN_URL`. |
| `npm run ops:retention -- "<path-config>"` | Pratinjau/pemeliharaan audit dan anonimisasi buku tamu menggunakan role maintenance khusus. |
| `npm run ops:monitor -- "<path-config>"` | Probe health, disk dan RAM dengan status alert persisten untuk monitoring internal. |
| `npm run release:package -- "<folder-baru>"` | Paket standalone Windows dengan manifest/checksum dari checkout bersih. |
| `npm run release:verify -- "<folder-rilis>" --expected <sha256>` | Verifikasi integritas, platform dan kelayakan promosi paket. |
| `npm run release:smoke -- <origin>` | Smoke test setelah deploy tanpa menulis data bisnis. |
| `npm run test:operations` | Uji privasi, retensi/hold, log/alert, paket rilis dan preflight pada fixture `dpupkp_test`; tetapkan `MIGRATION_DATABASE_URL`, `RETENTION_DATABASE_URL` dan `PG_BIN`. |
| `npm run test:unit` | Jalankan unit test Jest tanpa server, database, atau browser. Tambahkan `-- --coverage` untuk laporan di `coverage/lcov-report/index.html`. |
| `npm run test:functional` | Jalankan skenario Playwright pada build produksi dan PostgreSQL sementara. Lihat [cara menjalankan dan hasil uji fungsional](test-cases.md#2-functional-testing). |
| `npm test` | Menjalankan tes integrasi terhadap server fixture yang berjalan. Tetapkan `SEED_PASSWORDS_JSON` yang dipakai saat seed, `DATABASE_URL` PostgreSQL fixture loopback, dan `UPLOAD_DIR` server uji. |
| `npm run test:health` | Memeriksa endpoint monitoring, timeout DB, kegagalan konfigurasi, dan pemulihan koneksi melalui aplikasi standalone fixture. |
| `npm run test:hardening` | Menguji create/edit arsip bersamaan, endpoint mutasi, CSP nonce dan rate limit setelah restart. Gunakan PostgreSQL fixture `dpupkp_test` pada loopback. |
| `npm run test:browser-security` | Uji React/login dan penolakan skrip tanpa nonce di Chrome/Edge headless lokal. Isi `BROWSER_BINARY` dengan path executable browser, serta `BASE_URL` aplikasi uji yang berjalan. Tidak mengunduh browser. |
| `npm run lint` | Pemeriksaan kualitas kode dengan ESLint. |

> Di PowerShell, isi kata sandi fixture dengan `$env:SEED_PASSWORDS_JSON = node scripts/seed-ci.mjs --generate-passwords`. Simpan kata sandi demo di penyimpanan lokal yang terbatas agar tetap tersedia untuk login atau uji ulang. Pengguna wajib mengganti kata sandi sementara saat login pertama.

### 3.6 Halaman Landing Page (Publik)

Sistem memiliki halaman landing publik di `/` yang **tidak memerlukan sesi**. Halaman ini berfungsi sebagai pintu masuk dan profil singkat sistem sebelum pengguna melakukan autentikasi.

**Struktur halaman:**

| Bagian | Isi |
| :--- | :--- |
| **Header sticky** | Lambang instansi, navigasi anchor, dan tombol `Masuk ke Sistem` |
| **Hero** | Foto montage dengan overlay gelap, judul sistem, nama dinas, dan tautan menuju bagian ringkasan |
| **Intro + CTA** | Penjelasan singkat dan dua tombol aksi (`Masuk ke Sistem Arsip`, `Lihat Paket Strategis`) |
| **Paket Strategis** | Enam paket strategis dengan foto dan deskripsi tersusun berselang-seling |
| **Warta Proyek Pembangunan** | Foto sampul, ringkasan warta yang sudah terbit, dan tautan ke artikel sumber |
| **Feedback/Aspirasi** | Formulir feedback masyarakat (shortcut dari navbar dan hero) |
| **Footer** | Identitas dinas, tautan, dan kontak resmi |

**Catatan teknis:**

- Endpoint `/api/public/stats` hanya mengembalikan **angka agregat** (jumlah arsip, jumlah unit kerja, total nilai kontrak, tingkat kelengkapan dokumen, statistik kunjungan 1 tahun). Tidak ada data pengguna, kredensial, maupun metadata proyek individual yang dikembalikan.
- Seluruh komponen halaman berada pada `src/components/landing/`, sedangkan konten statis dipusatkan pada `src/lib/landing-content.ts` agar mudah diperbarui.
- Super Admin mengelola berita melalui **Kelola Warta Proyek** pada dashboard. Isi judul, ringkasan, nama sumber, dan tautan HTTP atau HTTPS. Pilih **Draf** untuk menyimpan secara privat atau **Terbit di beranda** untuk menampilkannya kepada publik. Migrasi `012-project-news.sql` memindahkan empat warta lama ke PostgreSQL.
- Foto sampul opsional menerima JPG, PNG, atau WebP hingga 4 MiB, dengan pratinjau dan deskripsi foto di formulir. Foto unggahan disimpan di PostgreSQL dan ikut dalam backup. Migrasi `013-project-news-covers.sql` memasang foto bawaan untuk empat warta lama.
- Halaman memakai route group `src/app/(landing)/` sehingga tidak memengaruhi antarmuka dashboard yang memerlukan sesi.

**Aset gambar yang perlu disuplai tim:**

Letakkan berkas berikut di `public/landing/` dengan nama yang persis sama. Selama berkas belum tersedia, sistem otomatis menampilkan placeholder berjenama sehingga tidak ada gambar rusak.

| Berkas | Kegunaan | Ukuran ideal |
| :--- | :--- | :--- |
| `logo-dpupkp.svg` | Lambang dinas pada header & footer | 120 × 120 (SVG) |
| `hero-collage.jpg` | Foto latar untuk hero | 1920 × 820 |
| `paket-01.jpg` … `paket-06.jpg` | Foto masing-masing paket strategis | 800 × 600 |
| `berita-utama.jpg` | Gambar utama section berita | 1200 × 800 |
| `placeholder.svg` | Placeholder otomatis (sudah tersedia) | — |

> Jika nama berkas berbeda, ubah satu-satunya pada `src/lib/landing-content.ts` (`export const ASSETS`) — seluruh halaman mengikuti nilai tersebut.

---

## Rekapitulasi Logbook Pelaksanaan Capstone 1

Berikut adalah catatan aktivitas tim selama pelaksanaan tahap awal (Capstone 1) dari bulan Maret hingga Juli 2026:

| No | Tanggal | Uraian Kegiatan |
| :-: | :--- | :--- |
| 1 | 6 Maret 2026 | Bimbingan perdana dan berdiskusi mengenai pencarian klien/mitra. |
| 2 | 16 April 2026 | Menentukan klien awal yang ingin dijadikan mitra. |
| 3 | 30 April 2026 | Bertemu klien awal (Perpus UNU) untuk berdiskusi. |
| 4 | 3 Mei 2026 | Berdiskusi tentang klien awal (Perpus UNU) bersama dosen pembimbing. |
| 5 | 6 Mei 2026 | Diskusi lanjutan mengenai permasalahan yang ada di Perpus UNU berdasarkan hasil bimbingan bersama dosen pembimbing. |
| 6 | 10 Mei 2026 | Berdiskusi ulang terkait mitra dan merencanakan pencarian mitra baru. |
| 7 | 25 Mei 2026 | Mendapatkan mitra baru yaitu **Dinas PU (DPUPKP Kota Yogyakarta)** dan melakukan diskusi lanjutan. |
| 8 | 3 Juni 2026 | Pengambilan data di Dinas PU, menentukan fitur-fitur, dan memetakan permasalahan yang dapat diselesaikan pada mitra. |
| 9 | 15 Juni 2026 | Pembagian tugas penyusunan dokumen proposal Capstone. |
| 10 | 16 Juni 2026 | Mulai menyusun dokumen proposal Capstone. |
| 11 | 1 Juli 2026 | Menyelesaikan sisa progres proposal, menyusun *timeline* Capstone 2, dan menyatukan draf proposal. |
| 12 | 3 Juli 2026 | Revisi, finalisasi dokumen proposal serta PPT, dan pengesahan proposal Capstone. |

---

## Daftar Pustaka

1. **Alameka, F., Jati, A., Wulansari, T. T., Rahim, A., & Haerullah, H. (2022).** Sistem Informasi Pengelolaan Arsip Surat Pada Dinas Pemberdayaan Masyarakat Dan Pemerintahan Desa Berbasis Web. *Jurnal Rekayasa Teknologi Informasi (JURTI)*, 6(2), 151.
2. **Fathurrohman, F., Rusmini, M., & Marjono, M. (2023).** Pengaruh Pengelolaan Arsip Dinamis Berbasis Teknologi Informasi Terhadap Kualitas Pelayanan dan Efektifitas Kerja Pegawai. *Khazanah: Jurnal Pengembangan Kearsipan*, 16(1), 23-40.
3. **Hidayat, T., & Muttaqin, M. (2021).** Keamanan Basis Data Sistem Informasi Administrasi Menggunakan Hak Akses Multi-Level. *Jurnal Informatika Ekonomi Bisnis (INFEB)*.
4. **Saputra, A., & Fitriani, D. (2021).** Perancangan Sistem Manajemen Dokumen Berbasis Web Menerapkan Role Based Access Control (RBAC). *Jurnal Nasional Komputasi dan Teknologi Informasi (JNKTI)*.
5. **Wahyudi, I., & Susanti, R. (2022).** Optimalisasi Pengarsipan Dokumen Pemerintahan Melalui Sistem Informasi Berbasis Web. *Jurnal RESTI (Rekayasa Sistem Dan Teknologi Informasi)*.
