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
* **Tamu dan Pengguna Eksternal** mengakses katalog publik. Warga dapat membuka katalog dengan mengisi buku tamu sesuai sesi kunjungan.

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
| **Database** | PostgreSQL internal yang menyimpan metadata arsip, akun, warta, dan catatan operasional. Lampiran arsip disimpan pada direktori berkas persisten di luar web root. |
| **Entity Relationship Diagram (ERD)** | Diagram yang digunakan untuk merancang struktur basis data dengan memperlihatkan hubungan antar entitas di dalam sistem. |
| **Google Sites** | Platform pembuatan situs web yang sebelumnya digunakan oleh instansi untuk manajemen dokumen, yang dinilai belum terstruktur secara optimal untuk menangani alur kerja administrasi skala besar. |
| **Batas Unggah** | Ukuran maksimum berkas yang diterima server, bawaan 1 GiB. |
| **Role-Based Access Control (RBAC)** | Metode pembatasan hak akses sistem kepada pengguna berdasarkan peran (*role*) spesifik yang dimiliki, sehingga wewenang dalam memanipulasi data dapat disesuaikan dengan bidang kerja masing-masing pengguna. |
| **Super Admin** | Pengguna dengan tingkat kewenangan tertinggi dalam sistem yang memiliki hak akses penuh, serta merupakan satu-satunya aktor yang memiliki wewenang untuk mengeksekusi penghapusan data penting. |
| **Mermaid** | Sintaks diagram dalam Markdown yang digunakan untuk menampilkan use case, aktivitas, ERD, flowchart, komponen aplikasi, dan deployment di GitHub. |

---

## BAB I: PENDAHULUAN

### 1.1 Latar Belakang
Dinas Pekerjaan Umum Perumahan dan Kawasan Permukiman (DPUPKP) Kota Yogyakarta merupakan instansi pemerintah yang memiliki peran krusial dalam pembangunan dan pemeliharaan infrastruktur daerah. Dalam menjalankan tugas operasionalnya, instansi dituntut untuk mengelola berbagai macam data, laporan, dan dokumen dari berbagai bidang fungsional secara cepat dan akurat.

Pada sistem lama yang berjalan saat ini, manajemen dokumen masih mengandalkan platform **Google Sites**. Penggunaan platform tersebut dirasa belum optimal karena:
1. **Ketiadaan Basis Data Relasional Terpusat:** Memicu penumpukan surat masuk dan dokumen digital infrastruktur yang tersebar serta tidak terklasifikasi dengan baik.
2. **Absennya Pembatasan Hak Akses Spesifik:** Menimbulkan kerentanan keamanan data operasional, di mana penghapusan data secara tidak sengaja sangat rentan terjadi.
3. **Keterbatasan Unggahan & Pencarian:** Melambatnya akses pencarian data dan ketidakmampuan sistem menampung unggahan dokumen infrastruktur yang umumnya berukuran sangat besar.

Sebagai solusi, dikembangkan **Website Pengelolaan Arsip dan Dokumen Terintegrasi berbasis Role-Based Access Control (RBAC)** dengan **Next.js 16**, **TypeScript**, dan **PostgreSQL internal**. Alokasi awal pengguna internal terdiri dari 1 Super Admin dan 9 staf yang mewakili 5 bidang, 3 UPT, dan 1 Sekretariat. Staf dapat melihat metadata lintas bidang dan mengelola arsip bidang sendiri. Super Admin mengelola arsip lintas bidang dan memiliki hak hapus serta pemulihan. Masyarakat dapat melihat metadata yang tersedia di katalog publik.

Antarmuka berbasis tabel mendukung pencarian, penyaringan, dan ekspor data untuk audit bulanan, audit tahunan, dan pengecekan integritas daerah.

### 1.2 Rumusan Masalah
1. Bagaimana merancang dan membangun Website Pengelolaan Arsip dan Dokumen Terintegrasi untuk mengatasi masalah penumpukan persuratan dan dokumen infrastruktur di Dinas Pekerjaan Umum (PU) yang sebelumnya masih menggunakan *Google Sites*?
2. Bagaimana menerapkan sistem keamanan *Role-Based Access Control* (RBAC) yang membedakan wewenang secara spesifik antara Super Admin (akses penuh termasuk sentralisasi fitur hapus data) dan User Biasa (hak tambah/ubah terbatas pada bidangnya, namun dapat melihat seluruh bidang untuk kebutuhan transparansi)?
3. Bagaimana mengimplementasikan fitur unggah dokumen hingga 1 GiB per berkas serta antarmuka berbasis tabel interaktif guna mengoptimalkan fungsionalitas pencarian dan rekapitulasi basis data secara cepat?

### 1.3 Batasan Masalah
1. Sistem pengarsipan dibangun dan dikembangkan secara khusus untuk menyesuaikan alur kerja operasional dan tata kelola administrasi di DPUPKP Kota Yogyakarta.
2. Alokasi pengguna internal adalah **10 akun**, yaitu 1 Super Admin dan 9 staf untuk 5 bidang, 3 UPT, dan 1 Sekretariat. Katalog publik melayani tamu dan akun eksternal yang sudah terdaftar.
3. Penerapan RBAC di mana kapabilitas penghapusan data (*delete*) bersifat tertutup, disentralisasi, dan hanya dapat dieksekusi oleh Super Admin untuk mencegah insiden kehilangan data. Data yang dihapus tidak langsung hilang permanen, melainkan dipindahkan ke kotak sampah (*soft delete*) dengan catatan alasan, sehingga dapat dipulihkan.
4. Pengembangan antarmuka pengguna (UI) difokuskan pada aspek fungsionalitas sistem (berjalan optimal dan responsif) dengan tata letak utama menggunakan format tabel penyajian data, tanpa mengutamakan estetika desain visual yang rumit.
5. Fungsionalitas utama mencakup manajemen arsip digital, unggah bawaan hingga 1 GiB per berkas, dan portal publik dengan katalog arsip, buku tamu, aspirasi, ekspor metadata CSV/Excel, serta tautan permohonan PPID.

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
| 4 | **Fitur Pencarian dan Detail Data Proyek** | Pengguna mencari dan melihat metadata sesuai hak aksesnya. Dashboard menyediakan pencarian lintas bidang. Katalog publik menampilkan metadata publik dan status ketersediaan dokumen. |
| 5 | **Fitur Tambah/Unggah Data Proyek** | Pegawai memilih kode klasifikasi, mengetik tahun anggaran 2000–2100, dan mengisi data pekerjaan. PostgreSQL menetapkan ID unik untuk setiap arsip. Arsip dapat memuat hingga enam jenis dokumen (`SPK`, `SPMK`, `BA`, `Spektek`, `RAB`, dan `Asb Drawing`) hingga 1 GiB per berkas. Staf wajib memiliki SPK, SPMK, dan BA saat membuat atau menyimpan perubahan arsip bidangnya. Super Admin dapat menyimpan arsip dengan lampiran yang belum lengkap. |
| 6 | **Fitur Ubah/Edit Data Proyek** | Super Admin dapat mengedit arsip aktif semua bidang dan staf dapat mengedit arsip aktif bidang sendiri. Server memeriksa versi arsip saat menyimpan untuk mencegah perubahan yang saling menimpa. |
| 7 | **Fitur Unduh File Dokumen** | Memberikan kapabilitas bagi Super Admin dan staf bidang pemilik arsip untuk mengunduh lampiran berkas proyek strategis secara langsung berupa berkas digital melalui halaman detail proyek yang menampilkan *checklist* 6 dokumen fisik. |
| 8 | **Fitur Hapus Data Proyek** | Super Admin dapat memindahkan arsip ke Kotak Sampah dengan alasan, memulihkannya, atau menghapusnya secara permanen dari Kotak Sampah. |
| 9 | **Fitur Kelola Pengguna** | Kontrol manajemen akun khusus bagi Super Admin untuk mendaftarkan, memonitor, atau menyesuaikan data kredensial dari total 10 pengguna sistem (1 Super Admin dan 9 User Biasa yang mewakili 5 Bidang, 3 UPT, dan 1 Sekretariat). |
| 10 | **Fitur Logout** | Menghapus sesi aktif pengguna yang sedang berjalan, keluar dari aplikasi secara aman, dan mengarahkan kembali tampilan ke halaman *login* utama. |
| 11 | **Portal Arsip Publik** | Masyarakat dapat membuka katalog tanpa akun internal. Dialog detail menyediakan tautan ke layanan permohonan PPID untuk meminta salinan dokumen. |
| 12 | **Buku Tamu Digital** | Dialog katalog meminta wilayah dan keperluan ketika sesi kunjungan belum aktif. Nama atau alias bersifat opsional. |
| 13 | **Feedback/Aspirasi Publik** | Formulir kritik, saran, dan aspirasi masyarakat yang dapat dikelola dan ditindaklanjuti oleh Super Admin. |
| 14 | **Log Aktivitas (Audit Trail)** | Pencatatan seluruh aktivitas pengguna (login, CRUD, ekspor) untuk keperluan audit oleh Super Admin. |
| 15 | **Ekspor Data (CSV/Excel)** | Ekspor metadata mengikuti filter dan hak akses pada dashboard atau katalog publik. |
| 16 | **Akses Pengguna Eksternal** | Akun eksternal diarahkan ke katalog publik. Halaman `/register` mengarahkan warga ke katalog dan buku tamu. |
| 17 | **Visitor Analytics** | Pencatatan dan statistik kunjungan portal publik selama 1 tahun terakhir. |
| 18 | **Soft Delete & Restore** | Data yang dihapus dipindahkan ke kotak sampah dengan catatan alasan, dapat dipulihkan oleh Super Admin. |
| 19 | **Kelola Warta Proyek** | Super Admin mengelola draf, publikasi, dan foto sampul warta yang tampil di beranda. |
| 20 | **Pemantauan Sistem** | Super Admin melihat status operasional. Pemantauan internal dapat memeriksa kesiapan aplikasi dan database melalui `/api/health`. |

---

### 2.2 Perancangan Sistem

#### 2.2.1 Diagram Use Case

Portal publik melayani tamu dan pemegang akun eksternal. Dashboard internal melayani staf bidang/UPT/Sekretariat dan Super Admin. Rincian akses terhadap arsip aktif dan arsip terhapus mengikuti [matriks otorisasi](docs/AUTHORIZATION_MATRIX.md).

```mermaid
flowchart LR
    Tamu["Tamu"] --> Publik["Katalog dan buku tamu<br/>Ekspor metadata dan aspirasi"]
    Eksternal["Pengguna eksternal"] --> Publik
    Staf["Staf bidang atau unit kerja"] --> Baca["Dashboard, cari dan ekspor<br/>metadata lintas bidang"]
    Admin["Super Admin"] --> Baca
    Staf -->|Bidang sendiri| Kelola["Tambah, edit dan unduh arsip"]
    Admin -->|Semua bidang| Kelola
    Admin --> Sampah["Kotak Sampah<br/>Pindahkan, pulihkan atau hapus permanen"]
    Admin --> KelolaKantor["Kelola akun, bidang dan warta<br/>Aspirasi, buku tamu, audit dan pemantauan"]
```

#### 2.2.2 Diagram Aktivitas Portal Publik

Buku tamu meminta wilayah domisili dan keperluan dari daftar, dengan nama atau alias opsional. Antarmuka katalog memeriksa sesi kunjungan sebelum menutup dialog buku tamu. Metadata dan ekspor publik mengikuti [matriks otorisasi](docs/AUTHORIZATION_MATRIX.md). Untuk mendapatkan salinan dokumen internal, pengunjung menggunakan tautan permohonan PPID dari dialog detail arsip.

```mermaid
flowchart TD
    Beranda(["Buka beranda"])
    Beranda -->|Lihat Arsip Publik| Katalog["Buka katalog /arsip"]
    Beranda -->|Aspirasi Warga| Aspirasi["Kirim formulir aspirasi"]
    Aspirasi --> SimpanAspirasi["Simpan ke kotak aspirasi"]
    Katalog --> Sesi{"Sesi kunjungan aktif?"}
    Sesi -->|Ya| Daftar["Cari arsip, buka detail atau ekspor metadata"]
    Sesi -->|Tidak| Isi["Isi buku tamu"]
    Isi --> Valid{"Isian diterima?"}
    Valid -->|Tidak| Isi
    Valid -->|Ya| Catat["Catat kunjungan dan aktifkan sesi tamu"]
    Catat --> Daftar
    Daftar -->|Perlu salinan dokumen| PPID["Buka layanan permohonan PPID"]
```

#### 2.2.3 Entity Relationship Diagram (ERD)

Aplikasi memakai **PostgreSQL internal** dengan skema berversi dari [migrasi SQL](scripts/migrations/). Kedua diagram berikut memuat entitas bisnis utama. Tabel pendukung untuk sesi, unggahan, retensi, dan pemeliharaan dicantumkan setelah diagram.

##### Arsip dan pengguna

```mermaid
erDiagram
    ROLES ||--o{ USERS : memiliki
    DIVISIONS |o--o{ USERS : menempatkan
    DIVISIONS ||--o{ PROJECT_DATA : memiliki
    USERS |o--o{ PROJECT_DATA : mengunggah
    USERS |o--o{ PROJECT_DATA : memindahkan
    ARCHIVE_CLASSIFICATIONS |o--o{ PROJECT_DATA : mengklasifikasikan

    ROLES {
        SERIAL id PK
        VARCHAR role_name UK
    }

    DIVISIONS {
        SERIAL id PK
        VARCHAR division_name
        VARCHAR type
        VARCHAR code UK
    }

    USERS {
        SERIAL id PK
        VARCHAR name
        VARCHAR username UK
        VARCHAR password
        VARCHAR identity_type
        INTEGER role_id FK
        INTEGER division_id FK
        BOOLEAN must_change_password
        INTEGER password_version
        TIMESTAMPTZ created_at
    }

    ARCHIVE_CLASSIFICATIONS {
        TEXT code PK
        TEXT title
        SMALLINT source_page
    }

    PROJECT_DATA {
        BIGSERIAL id PK
        TEXT kode_klasifikasi_arsip FK
        VARCHAR kode_arsip
        INTEGER tahun
        INTEGER division_id FK
        VARCHAR program
        VARCHAR kegiatan
        VARCHAR sub_kegiatan
        VARCHAR lokasi
        BIGINT nilai_proyek
        VARCHAR nama_proyek
        TEXT deskripsi_singkat
        VARCHAR file_spk
        VARCHAR file_spmk
        VARCHAR file_ba
        VARCHAR file_spektek
        VARCHAR file_rab
        VARCHAR file_asb_drawing
        TIMESTAMPTZ uploaded_at
        INTEGER uploaded_by FK
        BOOLEAN is_deleted
        TIMESTAMPTZ deleted_at
        INTEGER deleted_by FK
        INTEGER version
        TIMESTAMPTZ updated_at
    }
```

##### Portal publik dan audit

`USERS` ditampilkan kembali untuk menunjukkan relasi ke pengguna yang sama dengan diagram arsip.

```mermaid
erDiagram
    direction LR
    USERS |o--o{ ACTIVITY_LOGS : melakukan
    USERS |o--o{ FEEDBACKS : meninjau
    USERS |o--o{ SITE_ACCESS_LOGS : mengunjungi

    USERS {
        SERIAL id PK
    }

    PROJECT_NEWS {
        SERIAL id PK
        VARCHAR title
        VARCHAR summary
        VARCHAR source
        VARCHAR url
        BOOLEAN published
        INTEGER version
        TEXT cover_asset
        BYTEA cover_image
        VARCHAR cover_alt
    }

    FEEDBACKS {
        BIGSERIAL id PK
        VARCHAR nama_pengirim
        VARCHAR kontak_pengirim
        VARCHAR kategori
        TEXT pesan
        VARCHAR status
        TIMESTAMPTZ created_at
        INTEGER reviewed_by FK
        TIMESTAMPTZ reviewed_at
    }

    SITE_ACCESS_LOGS {
        BIGSERIAL id PK
        VARCHAR path
        VARCHAR ip_hash
        TEXT user_agent
        TIMESTAMPTZ visited_at
        INTEGER user_id FK
    }

    GUEST_BOOKS {
        SERIAL id PK
        VARCHAR nama
        TEXT alamat
        VARCHAR no_telp
        TEXT keperluan
        VARCHAR ip_address
        TEXT user_agent
        TIMESTAMPTZ created_at
        BOOLEAN counted_visit
        BOOLEAN retention_hold
        TIMESTAMPTZ anonymized_at
    }

    ACTIVITY_LOGS {
        SERIAL id PK
        INTEGER user_id FK
        VARCHAR user_name
        VARCHAR user_role
        VARCHAR division_name
        VARCHAR action
        VARCHAR entity_type
        VARCHAR entity_id
        TEXT description
        VARCHAR ip_address
        TIMESTAMPTZ created_at
        BOOLEAN retention_hold
    }
```

| Aturan | Penerapan |
| :--- | :--- |
| Identitas arsip | PostgreSQL menetapkan `project_data.id` sebagai primary key. Kode klasifikasi resmi dapat dipakai beberapa arsip. Nomor registrasi lama pada `kode_arsip` dipertahankan sebagai riwayat. |
| Unit kerja | `divisions.code` berisi 2–10 huruf kapital. Hubungan `users.division_id` boleh kosong, misalnya pada Super Admin. |
| Tahun anggaran | Form dan API menerima bilangan bulat dari 2000 sampai 2100. Kolom PostgreSQL bertipe `INTEGER NOT NULL`. |
| Kepemilikan dan pengunggah | `division_id` wajib pada arsip. `uploaded_by` adalah foreign key opsional dengan `ON DELETE SET NULL`. |
| Lampiran | Enam kolom `file_*` menyimpan referensi berkas dan boleh kosong pada skema. API mewajibkan SPK, SPMK, dan BA untuk simpan arsip oleh staf. |
| Versi arsip | PostgreSQL menaikkan `version` dan memperbarui `updated_at` saat perubahan disimpan. Server memeriksa versi pada edit, hapus, dan pemulihan. |
| Buku tamu | Entri baru hanya memakai nama atau alias opsional, wilayah, dan keperluan. Nomor telepon, IP mentah, dan user agent dari entri lama dikelola melalui kebijakan retensi. |

| Tabel pendukung | Fungsi |
| :--- | :--- |
| `schema_migrations` | Menyimpan versi migrasi yang sudah terpasang dan checksum masing-masing. |
| `auth_rate_limits`, `auth_session_revocations` | Pembatasan percobaan dan pencabutan sesi yang bertahan setelah restart. |
| `archive_pending_uploads`, `archive_file_cleanup` | Melacak berkas yang belum tertaut dan menjadwalkan pembersihan lampiran yang sudah tidak dirujuk. |
| `guest_visit_windows`, `audit_archive_receipts` | Pembatasan dan deduplikasi kunjungan, serta pencatatan hasil pengarsipan audit. |

#### 2.2.4 Flowchart Sistem

##### A. Login dan Otorisasi

```mermaid
flowchart TD
    Mulai(["Buka Login Pegawai"]) --> Input["Masukkan nama pengguna dan kata sandi"]
    Input --> Batas{"Percobaan login masih diizinkan?"}
    Batas -->|Tidak| Tunggu["Tampilkan batas percobaan dan waktu tunggu"]
    Tunggu --> Input
    Batas -->|Ya| Cek{"Kredensial valid?"}
    Cek -->|Tidak| Gagal["Tampilkan pesan login gagal"]
    Gagal --> Input
    Cek -->|Ya| Sandi{"Wajib ganti kata sandi?"}
    Sandi -->|Ya| Ganti["Selesaikan ganti kata sandi"]
    Sandi -->|Tidak| Akses{"Akun berhak membuka dashboard?"}
    Ganti --> Akses
    Akses -->|Staf atau Super Admin| Dashboard["Dashboard sesuai peran dan bidang"]
    Akses -->|Pengguna eksternal| Publik["Katalog arsip publik"]
```

##### B. Tambah Arsip dan Unggah Lampiran

```mermaid
flowchart TD
    Mulai(["Buka Tambah Arsip"]) --> Peran{"Super Admin atau staf?"}
    Peran -->|Super Admin| Semua["Pilih bidang atau unit kerja"]
    Peran -->|Staf| Sendiri["Bidang mengikuti akun"]
    Semua --> Isian["Pilih kode Perwal dan isi tahun serta data pekerjaan"]
    Sendiri --> Isian
    Isian --> Lampiran["Pilih lampiran yang tersedia"]
    Lampiran --> Simpan["Klik Simpan Arsip Proyek"]
    Simpan --> Valid{"Isian valid dan lampiran wajib staf lengkap?"}
    Valid -->|Tidak| Perbaiki["Perbaiki isian atau lengkapi dokumen"]
    Perbaiki --> Isian
    Valid -->|Ya| Unggah["Validasi dan alirkan lampiran yang dipilih ke penyimpanan"]
    Unggah --> Hasil{"Unggah dan simpan metadata berhasil?"}
    Hasil -->|Tidak| Perbaiki
    Hasil -->|Ya| Selesai["Arsip tersimpan dan dashboard terbuka"]
```

Kode klasifikasi mengikuti Lampiran Perwal Yogyakarta Nomor 23 Tahun 2024. Tiga digit awal menunjukkan klasifikasi primer, disusul segmen sekunder dan rincian sesuai penulisan resmi, misalnya `600.1.8`, `600.1.10`, dan `600.1.8.3`. [Perwal di JDIH Kota Yogyakarta](https://jdih.jogjakota.go.id/home/produk_hukum/detail/3535)

Tahun diketik manual. Memilih kode dari dropdown mengisi kolom pencarian, dan opsi **Kosongkan pilihan kode** menghapus pilihan itu. **Bersihkan Form** mengosongkan isian serta lampiran yang belum disimpan setelah konfirmasi. Staf harus melengkapi SPK, SPMK, dan Berita Acara. Super Admin dapat menyimpan dengan lampiran yang belum lengkap. Aplikasi mengunggah lampiran melalui `/api/upload` sebelum menautkan berkas saat arsip dibuat.

##### C. Edit Arsip dan Konflik Versi

```mermaid
flowchart TD
    Mulai(["Pilih Edit dari arsip aktif"]) --> Hak{"Super Admin atau staf bidang pemilik?"}
    Hak -->|Tidak| Tolak["Akses edit ditolak"]
    Hak -->|Ya| Form["Muat form dan versi arsip"]
    Form --> Ubah["Ubah data atau lampiran"]
    Ubah --> Valid{"Isian dan lampiran wajib valid?"}
    Valid -->|Tidak| Ubah
    Valid -->|Ya| Awal{"Versi masih sesuai sebelum unggah?"}
    Awal -->|Tidak| Konflik["Tahan penyimpanan dan pertahankan draf"]
    Awal -->|Ya| Berkas["Unggah lampiran pengganti jika ada"]
    Berkas --> Tulis{"Server memeriksa ulang hak dan versi saat menyimpan"}
    Tulis -->|Versi usang| Konflik409["Server mengembalikan 409"]
    Konflik409 --> Konflik
    Tulis -->|Hak ditolak| Tolak
    Tulis -->|Sesuai| Simpan["Simpan perubahan dan naikkan versi"]
    Simpan --> Detail["Buka detail arsip"]
    Konflik --> Tinjau["Tinjau arsip terbaru sebelum mencoba lagi"]
```

Selengkapnya lihat [perlindungan perubahan yang saling menimpa](docs/CONCURRENT_EDITS.md).

##### D. Kotak Sampah, Pemulihan dan Hapus Permanen

```mermaid
flowchart TD
    Mulai(["Super Admin membuka daftar arsip"]) --> Aksi{"Pilih tindakan"}
    Aksi -->|Arsip aktif| Alasan["Isi alasan pemindahan dan konfirmasi"]
    Aksi -->|Pulihkan dari sampah| Pulih["Konfirmasi pemulihan"]
    Aksi -->|Hapus permanen dari sampah| Permanen["Konfirmasi hapus permanen"]
    Alasan --> Cek{"Hak Super Admin dan versi arsip valid?"}
    Pulih --> Cek
    Permanen --> Cek
    Cek -->|Tidak| Tolak["Tolak perubahan dan minta tinjau ulang"]
    Cek -->|Ya| Jalankan{"Jalankan tindakan yang dikonfirmasi"}
    Jalankan -->|Pindahkan| Sampah["Tandai terhapus dan catat alasan di audit log"]
    Jalankan -->|Pulihkan| Aktif["Kembalikan arsip ke daftar aktif"]
    Jalankan -->|Hapus permanen| Hapus["Hapus data arsip dan bersihkan lampiran tanpa referensi"]
```

Arsip di Kotak Sampah dapat dipulihkan dan harus kembali aktif sebelum diedit. Lampiran yang masih dirujuk arsip lain tetap tersedia. Setiap tindakan memerlukan versi arsip yang sesuai.

#### 2.2.5 Diagram Komponen Aplikasi

Implementasi menggunakan komponen React, route handler Next.js, dan fungsi otorisasi bersama. URL dokumen `/docs/:filename` diteruskan ke handler dokumen yang memeriksa sesi dan kepemilikan sebelum mengalirkan berkas.

```mermaid
flowchart TD
    UI["Antarmuka React"]
    UI --> Auth["API autentikasi dan sesi"]
    UI --> Publik["API katalog, buku tamu<br/>warta dan aspirasi"]
    UI --> Internal["API arsip dan administrasi"]
    UI --> Dokumen["Handler unggah<br/>dan unduh berkas"]
    Internal --> RBAC["canArchive dan<br/>pemeriksaan versi arsip"]
    Dokumen --> RBAC
    Auth --> PG["PostgreSQL internal melalui pg"]
    Publik --> PG
    RBAC --> PG
    Dokumen --> Disk["Penyimpanan lampiran di luar web root"]
```

#### 2.2.6 Rancangan Antarmuka Dashboard

1. **Navigasi utama staf** memuat **Dashboard**, **Tambah Arsip**, dan **Panduan**. Pengguna keluar dari akun melalui bagian bawah sidebar.
2. **Administrasi Super Admin** memuat **Kelola Pengguna**, **Kelola Bidang/UPT**, **Kelola Warta Proyek**, **Kotak Aspirasi**, **Log Aktivitas**, **Pemantauan Sistem**, dan **Buku Tamu**.
3. **Ringkasan Super Admin** berada di atas daftar arsip dan menampilkan total arsip, nilai proyek, unggahan 30 hari, arsip belum lengkap, serta angka kunjungan portal. Staf melihat identitas bidang pada dashboard.
4. **Daftar arsip** menyediakan pencarian, filter tahun/bidang/status berkas, pengurutan, paginasi, dan ekspor CSV atau Excel. Nama pekerjaan dan kode klasifikasi ditampilkan pada tabel.
5. **Tindakan per arsip** mengikuti peran dan bidang. Staf melihat metadata bidang lain dengan penanda akses terbatas. Tombol edit dan unduh mengikuti hak akses. Tampilan **Aktif** dan **Sampah** tersedia untuk Super Admin.
6. **Katalog publik** berada di `/arsip` dan menampilkan metadata publik, filter, ekspor CSV/Excel, serta tautan permohonan PPID pada detail.

#### 2.2.7 Diagram Deployment Kantor

Diagram ini menunjukkan **rancangan pemasangan** pada PC Windows internal kantor dengan PostgreSQL di host yang sama. Alamat internal, sertifikat TLS, subnet, dan lokasi tujuan backup ditetapkan saat penyiapan PC kantor. PostgreSQL juga dapat ditempatkan pada host lain di jaringan internal. Detail langkah dan prasyarat ada di [runbook Windows](deploy/windows/README.md), [panduan deployment](DEPLOYMENT_KANTOR.md), dan [runbook rilis](deploy/operations/RELEASE.md).

```mermaid
flowchart TD
    Pengguna["Browser pengguna di intranet"]
    Pengguna -->|HTTPS melalui DNS internal| IIS

    subgraph Kantor["PC server Windows kantor"]
        IIS["IIS dan ARR pada port 443"] -->|Loopback| App["Next.js standalone melalui NSSM"]
        App --> DB["PostgreSQL internal"]
        App --> Lampiran["Direktori lampiran persisten"]
        App --> Health["Endpoint /api/health"]
        DB --> Backup["Backup terjadwal dengan pg_dump dan salinan lampiran"]
        Lampiran --> Backup
    end

    Monitor["Pemantauan internal"] -->|Probe HTTPS melalui IIS| IIS
    Backup --> NAS["NAS atau disk backup terpisah"]
```

Aplikasi Node mendengarkan pada loopback dan berjalan sebagai layanan Windows berhak minimum. Firewall hanya mengizinkan akses IIS dari jaringan intranet yang ditentukan. Pola rilis memakai staging, backup sebelum deploy, dan smoke test. Backup berkala memakai retensi 7 harian, 4 mingguan, dan 12 bulanan disertai uji restore.

---

## BAB III: RENCANA CAPSTONE PROJECT

### 3.1 Tahapan Pelaksanaan (Metode Agile)
Pengembangan sistem menggunakan pendekatan iteratif **Agile** melalui 5 tahapan berurutan:
1. **Analisis Kebutuhan (*Requirement Analysis*):** Observasi dan diskusi dengan pihak DPUPKP Kota Yogyakarta untuk menyusun daftar kebutuhan sistem (RBAC, unggahan berkas besar, dan antarmuka tabel).
2. **Perancangan Sistem (*System Design*):** Pemodelan use case, aktivitas, ERD, flowchart, antarmuka, komponen aplikasi, dan deployment.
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
* **Basis Data & Driver:** PostgreSQL internal melalui connection pool `pg`. Pengembangan memakai PostgreSQL lokal dan deployment kantor memakai PostgreSQL pada jaringan internal.
* **Runtime & Package Manager:** Node.js (versi 22 LTS) dengan npm
* **Server Aplikasi:** Next.js dalam mode pengembangan melalui `npm run dev` dan paket standalone melalui `node server.js` di belakang reverse proxy untuk deployment kantor.
* **Pemodelan Visual:** Mermaid untuk diagram dalam README.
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
| **Kata sandi sementara** | Akun dengan penanda wajib ganti kata sandi diarahkan ke `/ganti-password` sebelum dapat memakai sesi normal. |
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
| **Endpoint dokumen** | `/docs/:filename` diteruskan ke handler dokumen. Handler memverifikasi sesi dan hak atas lampiran. Permintaan tanpa sesi mendapatkan HTTP 401, dan berkas yang hilang mendapatkan HTTP 404. |
| **Penyimpanan berkas** | Lampiran disimpan di `UPLOAD_DIR`, dengan `data/uploads/` sebagai lokasi bawaan. Direktori berada di luar `public/` agar akses berkas melewati pemeriksaan sesi dan otorisasi. |
| **Penyajian berkas** | Selalu sebagai lampiran (`Content-Disposition: attachment`) dengan header `X-Content-Type-Options: nosniff` dan `Content-Security-Policy: sandbox`, sehingga berkas aktif (`.html`, `.svg`, `.js`) tidak dapat dieksekusi pada *origin* aplikasi. |
| **Allow-list format** | Unggahan dibatasi pada format dokumen yang relevan (PDF, XLSX, XLS, DOC, DOCX, DWG, DXF, PNG, JPG, JPEG, ZIP, RAR, 7Z). Format di luar daftar ditolak `400`. |
| **Batas ukuran** | JSON dibatasi 64 KiB sebelum parsing. Endpoint `/api/upload` mengalirkan berkas ke disk dengan batas 1 GiB per berkas, yang dapat diturunkan lewat `MAX_UPLOAD_BYTES`. IIS dan Nginx memberi ruang hingga 1025 MiB untuk badan multipart pada rute unggah. |
| **Kebocoran kredensial** | Kolom `password` **tidak pernah** dipilih pada kueri `/api/users`, sehingga hash kata sandi tidak pernah dikirim ke peramban. |
| **Perlindungan akun** | Pengguna tidak dapat menurunkan peran akunnya sendiri, dan sistem selalu menyisakan minimal satu akun Super Admin. |
| **Role PostgreSQL dan RLS** | Migrasi menyiapkan grant dan kebijakan RLS pada tabel aplikasi untuk role `dpupkp_app`. Role pemilik skema menjalankan migrasi secara terpisah. API menegakkan hak pengguna akhir berdasarkan peran, bidang, dan status arsip. |
| **Log Aktivitas** | Seluruh aktivitas (login, CRUD, ekspor) dicatat ke tabel `activity_logs` untuk keperluan audit. |

#### d. Ketahanan Sistem dan Pemeliharaan
| Aspek | Implementasi |
| :--- | :--- |
| **Paginasi** | Dilakukan di sisi server (`LIMIT`/`OFFSET`) dengan penghitungan total, bukan di sisi klien, sehingga performa tetap baik pada data bertumbuh. |
| **Basis data** | PostgreSQL internal memakai migrasi berversi. Migrasi 014 memasang katalog 2.988 kode klasifikasi dan migrasi 015 mempertahankan nomor registrasi lama sebagai riwayat. |
| **CI GitHub Actions** | Job Linux menjalankan lint, build, dan suite integrasi `npm test` dengan PostgreSQL sementara. Job Windows memverifikasi konfigurasi deployment dan menghasilkan paket standalone. |
| **Uji otomatis** | `npm test` memverifikasi health aplikasi/DB dan pemulihan koneksi, onboarding kata sandi, penolakan cookie palsuan, ketiadaan kebocoran kata sandi, proteksi dokumen, streaming unggah-unduh, pembersihan lampiran, *rate limiting*, otorisasi peran, kebenaran paginasi, serta ketersediaan landing page publik tanpa melemahkan proteksi dashboard. |

Tes unit Jest dan tes fungsional Playwright dijalankan terpisah. Verifikasi lokal perubahan form pada [PR #72](https://github.com/YudhaPutraRamadhan/Capstone/pull/72) meluluskan 161 tes unit dan 48 skenario Playwright. Lihat [dokumen test case](test-cases.md) untuk cakupan pengujian.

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

Untuk deployment kantor, gunakan paket standalone yang dibangun untuk OS dan arsitektur server. Tetapkan `DATABASE_URL` PostgreSQL internal, `SESSION_SECRET`, `APP_ORIGIN` sesuai alamat HTTPS kantor, dan `UPLOAD_DIR` absolut pada volume persisten di luar direktori paket serta `public/`. Jalankan `node server.js` pada loopback di belakang reverse proxy. Untuk Windows, NSSM menjalankan proses Node dan IIS menangani akses HTTPS intranet.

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
| **Header** | Logo DPUPKP, navigasi bagian beranda, dan tautan **Login Pegawai**. |
| **Hero** | Foto latar, judul sistem, nama dinas, dan tombol **Lihat Arsip Publik**. |
| **Ringkasan layanan** | Tautan **Lihat Arsip Publik**, **Kirim Aspirasi & Evaluasi**, dan **Login Pegawai**. |
| **Paket Strategis** | Enam kartu berisi foto, deskripsi, dan tautan pencarian arsip tiap paket. |
| **Warta Proyek Pembangunan** | Foto sampul, ringkasan warta yang sudah terbit, dan tautan ke artikel sumber |
| **Aspirasi Warga** | Judul, deskripsi, dan formulir kritik, saran, atau laporan lapangan tersusun vertikal di tengah. |
| **Footer** | Identitas dan kontak DPUPKP, foto latar beropasitas rendah, serta logo TI UMY sebagai identitas pengembang. |

**Catatan teknis:**

- Endpoint `/api/public/stats` hanya mengembalikan **angka agregat** (jumlah arsip, jumlah unit kerja, total nilai kontrak, tingkat kelengkapan dokumen, statistik kunjungan 1 tahun). Tidak ada data pengguna, kredensial, maupun metadata proyek individual yang dikembalikan.
- Seluruh komponen halaman berada pada `src/components/landing/`, sedangkan konten statis dipusatkan pada `src/lib/landing-content.ts` agar mudah diperbarui.
- Super Admin mengelola berita melalui **Kelola Warta Proyek** pada dashboard. Isi judul, ringkasan, nama sumber, dan tautan HTTP atau HTTPS. Pilih **Draf** untuk menyimpan secara privat atau **Terbit di beranda** untuk menampilkannya kepada publik. Migrasi `012-project-news.sql` memindahkan empat warta lama ke PostgreSQL.
- Foto sampul opsional menerima JPG, PNG, atau WebP hingga 4 MiB, dengan pratinjau dan deskripsi foto di formulir. Foto unggahan disimpan di PostgreSQL dan ikut dalam backup. Migrasi `013-project-news-covers.sql` memasang foto bawaan untuk empat warta lama.
- Halaman memakai route group `src/app/(landing)/` sehingga tidak memengaruhi antarmuka dashboard yang memerlukan sesi.

**Aset gambar beranda**

Aset yang digunakan tersedia di [public/landing/](public/landing/). Rujuk [manifest aset](src/lib/landing-content.ts) saat mengganti gambar.

| Berkas | Kegunaan |
| :--- | :--- |
| `logo_dpupkp.png` | Logo dinas pada header dan footer. |
| `logo-ti-umy-putih.png` | Logo Teknologi Informasi UMY pada footer. |
| `gambar_landingpage.jpg` | Foto latar hero dan footer. |
| `embung_giwangan.jpg`, `jalan_gedongkuning.jpg`, `smpn10.jpg`, `sah_giwangan.jpg`, `pemukiman_terban.jpg`, `kemantren_gondomanan.jpg` | Foto pada kartu Paket Strategis. |
| `placeholder.svg` | Gambar pengganti saat aset tidak dapat dimuat. |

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
