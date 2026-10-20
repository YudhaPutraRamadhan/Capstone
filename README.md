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
Sistem dibatasi secara spesifik untuk **10 akun pengguna** dengan alokasi sebagai berikut:
* **1 Akun Super Admin** (Pengelola utama sistem)
* **9 Akun User Biasa**, yang mewakili masing-masing divisi/unit kerja:
  * **5 Bidang**
  * **3 Unit Pelaksana Teknis (UPT)**
  * **1 Sekretariat**

### 3. Matriks Hak Akses dan Kewenangan (*Role-Based Access Control* / RBAC)

| Hak Akses / Aksi | Super Admin (1 Akun) | User Biasa - Bidang / UPT / Sekretariat (9 Akun) |
| :--- | :--- | :--- |
| **View (Melihat & Mencari Data)** | Dapat melihat dan mencari seluruh data serta berkas dari semua divisi. | **Terbuka Lintas Bidang:** Dapat melihat dan mencari berkas, pekerjaan, serta data dari **semua bidang/divisi lain** demi transparansi. |
| **Create (Menambah/Unggah Data)** | Dapat menambah data proyek dan mengunggah berkas untuk divisi mana pun. | **Terbatas Divisi Sendiri:** Hanya dapat menambah data dan mengunggah berkas yang otomatis dikunci pada divisinya sendiri. |
| **Edit (Mengubah Data)** | Dapat mengubah seluruh data dan deskripsi lintas divisi. | **Terbatas Divisi Sendiri:** Hanya dapat mengedit data, berkas, serta teks deskripsi yang sesuai dengan bidang/divisinya sendiri. |
| **Download (Mengunduh Berkas)** | Dapat mengunduh seluruh lampiran berkas proyek. | Dapat mengunduh seluruh lampiran berkas proyek. |
| **Delete (Menghapus Data)** | **Wewenang Eksklusif:** Satu-satunya pihak yang memiliki wewenang menghapus (*delete*) data. | **Dilarang Menghapus:** Tidak memiliki akses hapus. Penghapusan harus melalui atau sepengetahuan Super Admin. |
| **Manage Users (Kelola Pengguna)** | Dapat mengelola kredensial ke-10 akun pengguna sistem. | Tidak memiliki akses. |

### 4. Fitur, Fungsionalitas, & Spesifikasi Teknis Khusus
* **Prioritas Pengembangan:** Mengutamakan fungsionalitas sistem yang berjalan dengan baik, stabil, dan cepat dibandingkan estetika visual yang rumit (berdasarkan arahan Pak Budi).
* **Kapasitas Unggah Berkas (*No Size Limit*):** Kapasitas unggah berkas **tidak dibatasi**. Pengguna bebas mengunggah dokumen infrastruktur yang berukuran besar sekalipun.
* **Antarmuka Pengguna (UI):** Tampilan situs web tidak harus mengikuti desain lama (*Google Sites*), namun **wajib menggunakan format tabel** sebagai tata letak utama untuk memudahkan penyajian, pencarian, dan pembacaan data secara keseluruhan.

---

## Daftar Istilah (Glosarium)

| Istilah | Definisi |
| :--- | :--- |
| **Dashboard** | Antarmuka pengguna utama setelah pengguna melakukan proses *login*, yang menyajikan data arsip dalam format tabel dan menyediakan navigasi ke fitur-fitur pengelolaan dokumen. |
| **Database** | Kumpulan data arsip, dokumen, dan informasi pengguna yang terorganisir dan disimpan secara elektronik dalam sebuah sistem terpusat. |
| **Entity Relationship Diagram (ERD)** | Diagram yang digunakan untuk merancang struktur basis data dengan memperlihatkan hubungan antar entitas di dalam sistem. |
| **Google Sites** | Platform pembuatan situs web yang sebelumnya digunakan oleh instansi untuk manajemen dokumen, yang dinilai belum terstruktur secara optimal untuk menangani alur kerja administrasi skala besar. |
| **No Size Limit** | Kapabilitas atau fitur pada sistem yang memungkinkan pengguna untuk mengunggah berkas dokumen infrastruktur yang umumnya berukuran sangat besar tanpa adanya batasan kapasitas maksimum. |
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
3. **Keterbatasan Unggahan & Pencarian:** Melambatnya akses pencarian data dan ketidakmampuan sistem menampung unggahan dokumen infrastruktur yang umumnya berukuran sangat besar (*no size limit*).

Sebagai solusi komprehensif, dikembangkan **Website Pengelolaan Arsip dan Dokumen Terintegrasi berbasis Role-Based Access Control (RBAC)** menggunakan kerangka kerja **Next.js 16 (App Router) dengan bahasa pemrograman TypeScript**, di atas basis data **SQLite** lokal. Sistem ini memfasilitasi kolaborasi dan transparansi antar divisi dengan hak akses terstruktur kepada 10 pengguna (1 Super Admin dan 9 User Biasa yang mewakili 5 Bidang, 3 UPT, dan 1 Sekretariat). Seluruh pengguna dapat melihat pekerjaan lintas bidang untuk kebutuhan transparansi pengawasan, namun hak untuk menambah dan mengubah data dibatasi hanya pada bidang masing-masing, serta wewenang menghapus (*delete*) data disentralisasi secara eksklusif pada Super Admin.

Dengan antarmuka interaktif berbasis tabel, pencarian dan rekapitulasi data untuk audit bulanan, audit tahunan, serta pengecekan integritas daerah yang sebelumnya membutuhkan waktu berjam-jam kini dapat diselesaikan dalam hitungan detik.

### 1.2 Rumusan Masalah
1. Bagaimana merancang dan membangun Website Pengelolaan Arsip dan Dokumen Terintegrasi untuk mengatasi masalah penumpukan persuratan dan dokumen infrastruktur di Dinas Pekerjaan Umum (PU) yang sebelumnya masih menggunakan *Google Sites*?
2. Bagaimana menerapkan sistem keamanan *Role-Based Access Control* (RBAC) yang membedakan wewenang secara spesifik antara Super Admin (akses penuh termasuk sentralisasi fitur hapus data) dan User Biasa (hak tambah/ubah terbatas pada bidangnya, namun dapat melihat seluruh bidang untuk kebutuhan transparansi)?
3. Bagaimana mengimplementasikan fitur unggah dokumen tanpa batasan ukuran (*no size limit*) serta antarmuka berbasis tabel interaktif guna mengoptimalkan fungsionalitas pencarian dan rekapitulasi basis data secara cepat?

### 1.3 Batasan Masalah
1. Sistem pengarsipan dibangun dan dikembangkan secara khusus untuk menyesuaikan alur kerja operasional dan tata kelola administrasi di DPUPKP Kota Yogyakarta.
2. Manajemen pengguna dibatasi secara mutlak pada **10 entitas pengguna**, yang dialokasikan menjadi 1 akun Super Admin dan 9 akun User Biasa (mewakili 5 Bidang, 3 UPT, dan 1 Sekretariat).
3. Penerapan RBAC di mana kapabilitas penghapusan data (*delete*) bersifat tertutup, disentralisasi, dan hanya dapat dieksekusi oleh Super Admin untuk mencegah insiden kehilangan data.
4. Pengembangan antarmuka pengguna (UI) difokuskan pada aspek fungsionalitas sistem (berjalan optimal dan responsif) dengan tata letak utama menggunakan format tabel penyajian data, tanpa mengutamakan estetika desain visual yang rumit.
5. Fungsionalitas utama sistem dibatasi pada manajemen dokumen digital (unggah berkas tanpa batas ukuran, penambahan deskripsi/metadata, penelusuran, serta fitur lihat, unduh, dan ubah data).

### 1.4 Tujuan Capstone Project
1. Membangun Website Pengelolaan Arsip dan Dokumen Terintegrasi di lingkungan Dinas PU guna menyelesaikan masalah penumpukan dokumen digital dan persuratan yang selama ini menghambat kelancaran kinerja pegawai.
2. Mengembangkan sistem basis data terpusat dengan implementasi RBAC yang memungkinkan setiap pengguna memonitor data lintas divisi demi transparansi, namun tetap membatasi manipulasi data sesuai otoritas wilayah kerjanya.
3. Memudahkan pegawai dalam mengakses, mencari, dan merekapitulasi dokumen persuratan maupun progres pekerjaan secara cepat guna menunjang kelancaran operasional kantor, audit kinerja, dan khususnya pengecekan integritas daerah.

### 1.5 Manfaat Capstone Project
* **Bagi Dinas Pekerjaan Umum (PU):** Mencegah terjadinya penumpukan surat dan berkas operasional, mengamankan integritas pangkalan data dari risiko penghapusan yang tidak disengaja, serta mempercepat alur birokrasi, terutama dalam proses pelaporan, pertanggungjawaban anggaran, dan pengecekan integritas daerah.
* **Bagi Pegawai (Pengguna Sistem):** Memfasilitasi kemudahan kolaborasi antar divisi (Bidang, UPT, dan Sekretariat) melalui sistem pemantauan pekerjaan lintas bidang yang transparan, serta membebaskan pengguna dari kendala teknis batasan ukuran berkas (*no size limit*) saat harus mengunggah lampiran dokumen infrastruktur yang krusial.

---

## BAB II: ANALISIS KEBUTUHAN DAN PERANCANGAN

### 2.1 Analisis Kebutuhan

#### 2.1.1 Proses Pengambilan Data
* **Data Primer:** Dilakukan melalui wawancara dan diskusi langsung dengan pihak mitra (DPUPKP Kota Yogyakarta) yang didokumentasikan dalam bentuk notulensi terkait alur kerja administrasi, struktur divisi, serta keluhan utama pegawai.
* **Data Sekunder:** Dilakukan melalui observasi langsung terhadap sistem lama (*Google Sites*) untuk memetakan keterbatasan fungsional terkait absennya basis data relasional, manajemen hak akses, dan batasan ukuran unggahan dokumen.

#### 2.1.2 Proses Analisis Kebutuhan
Menggunakan pendekatan **Thematic Analysis (Analisis Tematik)** yang mengelompokkan permasalahan ke dalam tiga tema utama beserta solusinya:
1. **Keamanan Data (Kerentanan penghapusan tidak sengaja)** $\rightarrow$ Dijawab dengan sentralisasi fungsi *Delete* khusus Super Admin.
2. **Inefisiensi Pencarian (Melambatnya akses data)** $\rightarrow$ Dijawab dengan perancangan antarmuka berbasis tabel interaktif dan pencarian instan.
3. **Kendala Kolaborasi (Ketiadaan wewenang lintas divisi)** $\rightarrow$ Dijawab dengan implementasi *Role-Based Access Control* (RBAC) yang membuka akses baca (*view*) lintas divisi namun mengunci akses tulis (*create/edit*) sesuai divisi masing-masing.

#### 2.1.3 Daftar Kebutuhan Fungsional Sistem

| No | Kebutuhan Fitur | Deskripsi |
| :-: | :--- | :--- |
| 1 | **Fitur Login (Autentikasi)** | Memvalidasi kredensial pengguna (`username` dan `password`) sebelum diberikan izin masuk ke dalam sistem. Jika kredensial tidak cocok, sistem menampilkan pesan kesalahan dan menahan pengguna di halaman autentikasi. |
| 2 | **Fitur Role-Based Access Control (Otorisasi)** | Penentu hak akses yang berjalan otomatis setelah pengguna berhasil masuk ke sistem, membedakan kewenangan secara ketat antara Super Admin dan User Biasa. |
| 3 | **Fitur Tampilan Dashboard** | Antarmuka utama sistem yang menyajikan seluruh rekapitulasi data arsip proyek strategis dalam format tabel datar untuk memaksimalkan fungsionalitas pembacaan data secara cepat tanpa elemen visual yang rumit. |
| 4 | **Fitur Pencarian dan Detail Data Proyek** | Pencarian berbasis kata kunci pada kolom tabel untuk memfilter berkas proyek secara instan, serta kapabilitas membuka detail informasi data secara mendalam. Terbuka bagi seluruh tingkat pengguna demi memfasilitasi transparansi informasi lintas bidang. |
| 5 | **Fitur Tambah/Unggah Data Proyek** | Memfasilitasi pengguna memasukkan entri proyek strategis baru, mencakup **9 atribut deskripsi terstruktur** (`Kode Arsip`, `Tahun`, `Program`, `Kegiatan`, `Sub Kegiatan`, `Lokasi`, `Nilai Proyek`, `Nama Proyek`, `Deskripsi Singkat`) dan **pengunggahan hingga 6 tipe dokumen fisik** (`SPK`, `SPMK`, `BA`, `Spektek`, `RAB`, dan `Asb Drawing`) tanpa batasan kapasitas ukuran maksimal berkas (*no size limit*). Lampiran berkas dapat diunggah bertahap sesuai progres pekerjaan proyek. Untuk User Biasa, sistem otomatis mengunci klasifikasi data di bawah divisi pengguna yang bersangkutan. |
| 6 | **Fitur Ubah/Edit Data Proyek** | Memperbarui informasi teks deskripsi atau lampiran berkas proyek yang sudah ada di basis data. Akses edit bagi Super Admin terbuka secara global, sedangkan bagi User Biasa divalidasi oleh sistem dan hanya diizinkan pada dokumen milik divisinya sendiri. |
| 7 | **Fitur Unduh File Dokumen** | Memberikan kapabilitas bagi semua pengguna untuk mengunduh lampiran berkas proyek strategis secara langsung berupa berkas digital melalui halaman detail proyek yang menampilkan *checklist* 6 dokumen fisik. |
| 8 | **Fitur Hapus Data Proyek** | Menghapus rekaman data proyek strategis secara permanen dari basis data. Hak operasional fitur ini dikunci secara mutlak dan hanya ditampilkan pada antarmuka Super Admin. |
| 9 | **Fitur Kelola Pengguna** | Kontrol manajemen akun khusus bagi Super Admin untuk mendaftarkan, memonitor, atau menyesuaikan data kredensial dari total 10 pengguna sistem (1 Super Admin dan 9 User Biasa yang mewakili 5 Bidang, 3 UPT, dan 1 Sekretariat). |
| 10 | **Fitur Logout** | Menghapus sesi aktif pengguna yang sedang berjalan, keluar dari aplikasi secara aman, dan mengarahkan kembali tampilan ke halaman *login* utama. |

---

### 2.2 Perancangan Sistem

#### 2.2.1 Use Case Diagram
Terdapat dua aktor utama dalam sistem:
* **Super Admin:** Memiliki akses ke seluruh *use case*: `Login`, `Logout`, `Melihat Detail Data Surat/File`, `Mencari Data Surat/File`, `Menambah Data Surat/File`, `Mengedit Data Surat/File`, `Mengunduh File`, `Menghapus Data Surat/File`, dan `Mengelola Pengguna`.
* **User Biasa:** Memiliki akses ke *use case*: `Login`, `Logout`, `Melihat Detail Data Surat/File` (semua bidang), `Mencari Data Surat/File` (semua bidang), `Menambah Data Surat/File` (khusus bidangnya), `Mengedit Data Surat/File` (khusus bidangnya), dan `Mengunduh File`.

#### 2.2.2 Activity Diagram
Sistem dirancang dengan tiga alur aktivitas utama yang terbagi dalam dua *swimlane* (**User** dan **Website Arsip**):
1. **Activity Diagram Penambahan Data (*Create New Data*):**
   * User *login* $\rightarrow$ Validasi kredensial $\rightarrow$ Masuk ke Dashboard Utama $\rightarrow$ Pilih menu "Tambah Dokumen" $\rightarrow$ Sistem menampilkan form tambah dokumen $\rightarrow$ User mengisi data dokumen dan menekan tombol "Simpan" $\rightarrow$ Sistem memeriksa validasi dan kelengkapan form $\rightarrow$ Jika valid, sistem menyimpan data dokumen sesuai bidang user.
2. **Activity Diagram Pembaruan Data (*Update Data*):**
   * User *login* $\rightarrow$ Masuk ke Dashboard Utama $\rightarrow$ Pilih menu "Lihat Dokumen" $\rightarrow$ Pilih data dokumen yang ingin diperbarui $\rightarrow$ Sistem menampilkan halaman form Edit Data $\rightarrow$ User memperbarui isi data dokumen dan menekan tombol "Simpan" $\rightarrow$ Sistem memeriksa validasi dan kelengkapan form $\rightarrow$ Jika valid, sistem menyimpan perubahan data sesuai bidang user.
3. **Activity Diagram Penghapusan Data (*Delete Data*):**
   * User *login* $\rightarrow$ Masuk ke Dashboard Utama $\rightarrow$ Pilih menu "Lihat Dokumen" $\rightarrow$ Pilih aksi hapus data dokumen yang sudah ada $\rightarrow$ Sistem memeriksa *Role* pengguna $\rightarrow$ Jika `Role == Super Admin`, data terpilih berhasil dihapus $\rightarrow$ Jika bukan Super Admin, sistem menampilkan pesan peringatan *"Hanya Super Admin yang Bisa Menghapus Data Ini"* dan data tidak terhapus.

#### 2.2.3 Entity Relationship Diagram (ERD)
Basis data relasional terdiri dari 4 tabel utama: `roles`, `divisions`, `users`, dan `project_data`. Basis data diimplementasikan menggunakan **SQLite** dengan mode *journaling* `WAL` dan *)foreign key* constraint* diaktifkan, sehingga integritas referensi antar tabel terjamin.

```mermaid
erDiagram
    ROLES ||--o{ USERS : "memiliki"
    DIVISIONS ||--o{ USERS : "menampung"
    USERS ||--o{ PROJECT_DATA : "mengunggah data"
    DIVISIONS ||--o{ PROJECT_DATA : "memiliki arsip proyek"

    ROLES {
        INTEGER id PK
        TEXT role_name UK "Super Admin, User Biasa"
    }

    DIVISIONS {
        INTEGER id PK
        TEXT division_name "Nama Bidang / UPT / Sekretariat"
        TEXT type "Bidang, UPT, Sekretariat"
        TEXT code UK "Kode singkat, mis. BM, SDA, UPT-PAL"
    }

    USERS {
        INTEGER id PK
        TEXT name
        TEXT username UK
        TEXT password
        INTEGER role_id FK "Menunjuk tabel roles"
        INTEGER division_id FK "Nullable - null untuk Super Admin"
    }

    PROJECT_DATA {
        INTEGER id PK "Auto Increment"
        TEXT kode_arsip UK "Kode unik arsip proyek"
        INTEGER tahun "Tahun anggaran"
        INTEGER division_id FK "Menunjuk tabel divisions"
        TEXT program
        TEXT kegiatan
        TEXT sub_kegiatan
        TEXT lokasi
        INTEGER nilai_proyek "Nilai kontrak dalam Rupiah"
        TEXT nama_proyek
        TEXT deskripsi_singkat "Opsional"
        TEXT file_spk "Path berkas SPK"
        TEXT file_spmk "Path berkas SPMK"
        TEXT file_ba "Path berkas BA/BAST"
        TEXT file_spektek "Path berkas Spektek"
        TEXT file_rab "Path berkas RAB"
        TEXT file_asb_drawing "Path As-Built Drawing"
        TEXT uploaded_at "Format YYYY-MM-DD HH:MM:SS"
        INTEGER uploaded_by FK "Menunjuk tabel users"
    }
```

**Keterangan batasan atribut (*constraint*):**

| Atribut | Batasan | Alasan |
| :--- | :--- | :--- |
| `roles.role_name` | `NOT NULL UNIQUE` | Nama peran harus unik agar tidak terjadi duplikasi hak akses. |
| `divisions.code` | `NOT NULL UNIQUE` | Kode singkat unit kerja (BM, SDA, PKP, PB, WAS, UPT-PAL, UPT-PJU, UPT-RUSUN, SEKRETARIAT) dipakai sebagai label ringkas pada tabel dan badge antarmuka. |
| `users.username` | `NOT NULL UNIQUE` | Menjaga keunikan identitas masuk seluruh akun sistem. |
| `users.division_id` | *Nullable* | Super Admin beroperasi lintas divisi sehingga tidak terikat pada satu divisi (bernilai `null`). |
| `project_data.kode_arsip` | `NOT NULL UNIQUE` | Kode arsip merupakan penanda unik dokumen sehingga tidak boleh ganda. |
| `project_data.file_*` (6 kolom) | *Nullable* | Berkas kontrak dan teknis boleh diunggah bertahap mengikuti progres pekerjaan proyek. |
| `project_data.division_id` & `uploaded_by` | `NOT NULL` + *Foreign Key* | Menjaga konsistensi data; setiap arsip wajib memiliki kepemilikan divisi dan pengungguh yang jelas. |

#### 2.2.4 Flowchart Sistem
Berikut adalah alur logika (*flowchart*) untuk ke-4 proses utama dalam aplikasi:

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
    C --> D[Pilih File untuk Diunggah - No Size Limit]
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
    G -- Ya --> H[Hapus Data dari Database]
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
    }
    class ProjectData {
        +int id
        +string kode_arsip
        +int tahun
        +int division_id
        +string program
        +string kegiatan
        +string sub_kegiatan
        +string lokasi
        +int nilai_proyek
        +string nama_proyek
        +string deskripsi_singkat
        +string file_spk
        +string file_spmk
        +string file_ba
        +string file_spektek
        +string file_rab
        +string file_asb_drawing
        +string uploaded_at
        +int uploaded_by
        +upload()
        +update()
        +delete()
        +download()
        +view()
    }

    Role "1" -- "0..*" User : memiliki
    Division "1" -- "0..*" User : menampung
    User <|-- SuperAdmin
    User "1" -- "0..*" ProjectData : mengunggah
    Division "1" -- "0..*" ProjectData : memiliki arsip
```

> **Catatan implementasi:** pada kode sumber, penentuan peran tidak diwujudkan melalui pewarisan kelas secara literal, melainkan melalui pemeriksaan nilai `role_id` pada fungsi `isSuperAdmin()` (nilai `1` menandai Super Admin) dan `canEditProject()` yang membandingkan `division_id` pengguna dengan `division_id` proyek. Class Diagram di atas menggambarkan model konseptual hak akses yang berlaku.

#### 2.2.6 Rancangan Antarmuka (Wireframe Dashboard)
Rancangan *wireframe* halaman utama (**Sistem Arsip Proyek Strategis**) terdiri dari elemen-elemen fungsional berikut:
1. **Sidebar Navigasi Kiri** (dapat dikecilkan/*collapse* pada layar desktop):
   * `Dashboard`
   * `Data Arsip`
   * `Tambah Arsip`
   * `Kelola Pengguna` — **hanya ditampilkan bagi Super Admin**
   * `Panduan`
   * `Keluar (Logout)` — ter-*pin* di bagian bawah sidebar
2. **Header Atas:** Menampilkan nama pengguna beserta informasi peran dan divisinya (contoh: *User Biasa - Bidang Bina Marga*), dilengkapi badge peran (`Super Admin` berlatar kuning atau `User Biasa` berlatar netral).
3. **Kartu Ringkasan Statistik (*Summary Cards*) — khusus Super Admin:**
   * `Total Arsip` (seluruh divisi)
   * `Semua Bidang` (cakupan akses lintas divisi)
   * `File Terbaru` (unggah dalam 30 hari terakhir)
   * `Dokumen Belum Lengkap`
4. **Banner Identitas Bidang — khusus User Biasa:** sebagai pengganti kartu statistik, menampilkan nama divisi beserta kode singkatnya dan penjelasan bahwa data lintas bidang tetap dapat dilihat demi transparansi.
5. **Bilah Pencarian & Filter** (dipasang langsung di atas tabel dan berlaku seketika tanpa tombol *filter* tambahan):
   * Input pencarian kata kunci (*search bar*)
   * Dropdown filter `Tahun`, `Bidang`, dan `Status Berkas` (Lengkap / Belum Lengkap)
   * Tombol `Reset Filter` untuk mengembalikan kondisi awal
6. **Tabel Utama (Rekapitulasi Arsip):**
   * Kolom Tabel: `No`, `Kode Arsip`, `Nama Proyek`, `Bidang`, `Tahun`, `Lokasi`, `Nilai Proyek`, `Status Berkas`, dan `Aksi`.
   * `Status Berkas` ditampilkan sebagai *badge* berwarna (hijau *Lengkap* atau amber *Belum Lengkap (n/6)*).
   * Kolom `Aksi` memuat: `Lihat Detail` (ikon mata), `Edit` (ikon pensil, nonaktif bila proyek bukan milik divisi pengguna), dan `Hapus` (ikon tong sampah, **hanya bagi Super Admin**).
   * Unduhan berkas dilakukan melalui *modal* detail proyek yang memuat *checklist* 6 dokumen fisik.
   * Dilengkapi komponen navigasi halaman (*Pagination*) dengan pilihan ukuran halaman `10`, `25`, atau `50` baris.

---

## BAB III: RENCANA CAPSTONE PROJECT

### 3.1 Tahapan Pelaksanaan (Metode Agile)
Pengembangan sistem menggunakan pendekatan iteratif **Agile** melalui 5 tahapan berurutan:
1. **Analisis Kebutuhan (*Requirement Analysis*):** Observasi dan diskusi dengan pihak DPUPKP Kota Yogyakarta untuk menyusun daftar kebutuhan sistem (RBAC, unggahan *no size limit*, dan antarmuka tabel).
2. **Perancangan Sistem (*System Design*):** Pembuatan pemodelan UML (*Use Case*, *Activity*, *Class Diagram*), perancangan basis data (ERD), *Flowchart*, serta pembuatan *Wireframe*.
3. **Implementasi Sistem (*Development*):** Penulisan kode program untuk modul autentikasi RBAC, antarmuka tabel, dan sistem unggah dokumen secara bertahap sesuai prioritas fitur.
4. **Pengujian Sistem (*Testing*):** Pengujian fungsionalitas setiap modul dan validasi hak akses RBAC untuk memastikan sistem bebas dari *bug*.
5. **Penerapan dan Evaluasi (*Deployment & Evaluation*):** *Deployment* sistem ke lingkungan operasional DPUPKP Kota Yogyakarta serta evaluasi akhir terkait penyelesaian masalah penumpukan dokumen dan kemudahan pengecekan integritas daerah.

### 3.2 Timeline Pelaksanaan Capstone 2 (4 Bulan)

| Tahapan Sistem | Aktivitas | Penanggung Jawab | Bulan 1 (M1-M4) | Bulan 2 (M1-M4) | Bulan 3 (M1-M4) | Bulan 4 (M1-M4) |
| :--- | :--- | :--- | :-: | :-: | :-: | :-: |
| **Perancangan** | Finalisasi Desain & Persiapan Lingkungan | Chesta Yurcel Z. & Syandy Arda S. | M1 - M2 | - | - | - |
| **Pengembangan dan Implementasi** | Pembuatan Antarmuka (*Front-End*) | Yudha Putra R. & Chesta Yurcel Z. | M3 - M4 | M1 - M2 | - | - |
| **Pengembangan dan Implementasi** | Pembuatan Logika *Back-End* | Muhammad Zaky M. & Syandy Arda S. | - | M1 - M4 | M1 - M2 | - |
| **Pengembangan dan Implementasi** | Integrasi Database & Fitur Unggah Dokumen | Semua Anggota | - | - | M2 - M4 | - |
| **Pengujian Sistem** | Pengujian Validasi RBAC | Semua Anggota | - | - | - | M1 - M2 |
| **Pengujian & Penerapan** | Perbaikan *Bug*, Optimalisasi & *Deployment* | Muhammad Zaky M. & Yudha Putra R. | - | - | - | M2 - M4 |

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
* **Bahasa Basis Data & Driver:** SQLite melalui driver `better-sqlite3` (berbasis berkas, mode `WAL`, *foreign key* diaktifkan)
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
| **Token sesi** | Berformat `<base64url(payload)>.<base64url(HMAC-SHA256)>`. Cookie `dpupkp_session` ditandatangani dengan kunci rahasia server, sehingga **tidak dapat dipalsukan** oleh pihak klien (termasuk dalam menaikkan `role_id` menjadi Super Admin). |
| **Perbandingan tanda tangan** | Menggunakan `crypto.timingSafeEqual` agar tidak bocor melalui analisis *timing*. |
| **Validasi payload** | Setiap field payload divalidasi secara *runtime* (bukan sekadar *cast* TypeScript), termasuk masa berlaku token (`exp`). |
| **Proteksi cookie** | Atribut `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age` 7 hari, dan `Secure` otomatis aktif pada mode produksi. |
| **Pembatasan laju (*rate limiting*)** | Percobaan login gagal diblokir sementara dengan jeda eksponensial (maks. 5 percobaan), mencegah serangan *brute force* maupun *credential stuffing*. |

#### b. Otorisasi (RBAC)
| Kewenangan | Penegakan di server |
| :--- | :--- |
| Menambah data | User Biasa terkunci pada `division_id` miliknya; percobaan menunjuk divisi lain ditolak `403`. |
| Mengubah data | Hanya Super Admin atau pemilik divisi proyek (`canEditProject`). |
| Menghapus data | Eksklusif Super Admin (`canDeleteProject`). |
| Kelola pengguna | Eksklusif Super Admin pada seluruh *endpoint* `GET`/`POST`/`PUT`/`DELETE` `/api/users`. |
| Melihat data | Terbuka lintas divisi (memenuai kebutuhan transparansi antar unit kerja). |

#### c. Proteksi Data
| Aspek | Implementasi |
| :--- | :--- |
| **Endpoint dokumen** | `/docs/[filename]` kini memerlukan sesi valid. Akses anonim akan dialihkan ke halaman login. |
| **Penyimpanan berkas** | Dokumen disimpan di `data/uploads/` — **di luar** folder `public/`, sehingga tidak dapat disajikan sebagai aset statis tanpa pemeriksaan autentikasi. |
| **Penyajian berkas** | Selalu sebagai lampiran (`Content-Disposition: attachment`) dengan header `X-Content-Type-Options: nosniff` dan `Content-Security-Policy: sandbox`, sehingga berkas aktif (`.html`, `.svg`, `.js`) tidak dapat dieksekusi pada *origin* aplikasi. |
| **Allow-list format** | Unggahan dibatasi pada format dokumen yang relevan (PDF, XLSX, XLS, DOC, DOCX, DWG, DXF, PNG, JPG, JPEG, ZIP, RAR, 7Z). Format di luar daftar ditolak `400`. |
| **Batas ukuran** | Bawaan 2 GB, dapat dikonfigurasi lewat `MAX_UPLOAD_BYTES`. Unggahan dialirkan ke disk (*streaming*) sehingga tidak membebani memori server. |
| **Kebocoran kredensial** | Kolom `password` **tidak pernah** dipilih pada kueri `/api/users`, sehingga hash kata sandi tidak pernah dikirim ke peramban. |
| **Perlindungan akun** | Pengguna tidak dapat menurunkan peran akunnya sendiri, dan sistem selalu menyisakan minimal satu akun Super Admin. |

#### d. Ketahanan Sistem dan Pemeliharaan
| Aspek | Implementasi |
| :--- | :--- |
| **Paginasi** | Dilakukan di sisi server (`LIMIT`/`OFFSET`) dengan penghitungan total, bukan di sisi klien, sehingga performa tetap baik pada data bertumbuh. |
| **Basis data** | Tidak lagi disimpan di *version control*. Basis data dapat dibangun ulang sepenuhnya melalui `npm run db:seed`. |
| **Uji otomatis** | `npm test` menjalankan 48 pengujian integrasi yang memverifikasi penolakan cookie palsuan, ketiadaan kebocoran kata sandi, proteksi dokumen, pembatasan format unggahan, *rate limiting*, otorisasi peran, kebenaran paginasi, serta ketersediaan landing page publik tanpa melemahkan proteksi halaman dashboard. |

### 3.5 Cara Menjalankan Proyek

```bash
# 1. Pasang dependensi
npm install

# 2. Siapkan konfigurasi lingkungan (wajib diisi pada mode produksi)
cp .env.example .env.local
#    Lalu isi SESSION_SECRET dengan nilai acak minimal 32 karakter

# 3. Bangun ulang basis data beserta data awal (10 akun + 12 arsip contoh)
npm run db:seed

# 4. Jalankan aplikasi
npm run dev          # mode pengembangan — http://localhost:3000
# npm run build && npm run start   # mode produksi
```

**Skrip pendukung yang tersedia:**

| Perintah | Fungsi |
| :--- | :--- |
| `npm run db:seed` | Membangun ulang basis data SQLite beserta data awal (kata sandi di-*hash* dengan bcrypt). |
| `npm run db:migrate-passwords` | Mengubah kata sandi lama yang masih plaintext menjadi hash bcrypt. |
| `npm test` | Menjalankan seluruh pengujian integrasi yang memverifikasi penolakan cookie palsuan, ketiadaan kebocoran kata sandi, proteksi dokumen, pembatasan format unggahan, *rate limiting*, otorisasi peran, kebenaran paginasi, serta ketersediaan landing page publik. |
| `npm run lint` | Pemeriksaan kualitas kode dengan ESLint. |

> **Catatan demo:** kata sandi awal untuk seluruh akun tersimpan sebagai *seed* pada `scripts/seed-data.mjs` dalam bentuk teks biasa, lalu di-*hash* saat basis data dibangun. Pada lingkungan produksi, seluruh kata sandi wajib diganti.

### 3.6 Halaman Landing Page (Publik)

Sistem memiliki halaman landing publik di `/` yang **tidak memerlukan sesi**. Halaman ini berfungsi sebagai pintu masuk dan ringkasan kapabilitas sistem sebelum pengguna melakukan autentikasi.

**Struktur halaman:**

| Bagian | Isi |
| :--- | :--- |
| **Header sticky** | Lambang instansi, navigasi anchor, tombol pencarian, dan tombol `Masuk ke Sistem` |
| **Hero** | Foto montage dengan overlay gelap, judul sistem, nama dinas, dan tautan menuju bagian ringkasan |
| **Intro + CTA** | Penjelasan singkat dan dua tombol aksi (`Masuk ke Sistem Arsip`, `Pelajari Kemampuan Sistem`) |
| **Strip statistik** | Angka **live** dari basis data (jumlah arsip, unit kerja, total nilai kontrak, jenis dokumen wajib) melalui endpoint publik `/api/public/stats` |
| **Paket Strategis** | Enam paket strategis dengan foto dan deskripsi tersusun berselang-seling |
| **Cara Kerja Sistem** | Matriks hak akses RBAC, standar enam dokumen wajib, dan keunggulan implementasi |
| **Berita Proyek** | Dua kolom: gambar utama dan daftar berita tertaut ke sumber resmi |
| **Footer** | Identitas dinas, tautan, dan kontak resmi |

**Catatan teknis:**

- Endpoint `/api/public/stats` hanya mengembalikan **angka agregat** (jumlah arsip, jumlah unit kerja, total nilai kontrak, tingkat kelengkapan dokumen). Tidak ada data pengguna, kredensial, maupun metadata proyek individual yang dikembalikan.
- Seluruh komponen halaman berada pada `src/components/landing/`, sedangkan konten statis dipusatkan pada `src/lib/landing-content.ts` agar mudah diperbarui.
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