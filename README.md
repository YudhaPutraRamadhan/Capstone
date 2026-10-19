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

Sebagai solusi komprehensif, dikembangkan **Website Pengelolaan Arsip dan Dokumen Terintegrasi berbasis Role-Based Access Control (RBAC)** menggunakan kerangka kerja **Laravel**. Sistem ini memfasilitasi kolaborasi dan transparansi antar divisi dengan hak akses terstruktur kepada 10 pengguna (1 Super Admin dan 9 User Biasa yang mewakili 5 Bidang, 3 UPT, dan 1 Sekretariat). Seluruh pengguna dapat melihat pekerjaan lintas bidang untuk kebutuhan transparansi pengawasan, namun hak untuk menambah dan mengubah data dibatasi hanya pada bidang masing-masing, serta wewenang menghapus (*delete*) data disentralisasi secara eksklusif pada Super Admin.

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
| 5 | **Fitur Tambah/Unggah Data Proyek** | Memfasilitasi pengguna memasukkan entri proyek strategis baru, mencakup **9 atribut deskripsi terstruktur** (`Kode Arsip`, `Tahun`, `Program`, `Kegiatan`, `Sub Kegiatan`, `Lokasi`, `Nilai Proyek`, `Nama Proyek`, `Deskripsi Singkat`) dan **pengunggahan 6 tipe dokumen fisik sekaligus** (`SPK`, `SPMK`, `BA`, `Spektek`, `RAB`, dan `Asb Drawing`) tanpa batasan kapasitas ukuran maksimal berkas (*no size limit*). Untuk User Biasa, sistem otomatis mengunci klasifikasi data di bawah divisi pengguna yang bersangkutan. |
| 6 | **Fitur Ubah/Edit Data Proyek** | Memperbarui informasi teks deskripsi atau lampiran berkas proyek yang sudah ada di basis data. Akses edit bagi Super Admin terbuka secara global, sedangkan bagi User Biasa divalidasi oleh sistem dan hanya diizinkan pada dokumen milik divisinya sendiri. |
| 7 | **Fitur Unduh File Dokumen** | Memberikan kapabilitas bagi semua pengguna untuk mengunduh lampiran berkas proyek strategis secara langsung berupa berkas digital melalui tautan pada baris tabel. |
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
Basis data relasional terdiri dari 4 tabel utama: `roles`, `divisions`, `users`, dan `project_data`.

```mermaid
erDiagram
    ROLES ||--o{ USERS : "memiliki"
    DIVISIONS ||--o{ USERS : "menampung"
    USERS ||--o{ PROJECT_DATA : "mengunggah data"
    DIVISIONS ||--o{ PROJECT_DATA : "memiliki arsip proyek"

    ROLES {
        int id PK
        enum role_name "Super Admin, User Biasa"
    }

    DIVISIONS {
        int id PK
        varchar division_name "Nama Bidang / UPT / Sekretariat"
        enum type "Bidang, UPT, Sekretariat"
    }

    USERS {
        int id PK
        varchar name
        varchar username
        varchar password
        int role_id FK
        int division_id FK "Nullable untuk Super Admin"
    }

    PROJECT_DATA {
        int id PK
        varchar kode_arsip
        int tahun
        int division_id FK "Mewakili Bidang/UPT/Sekretariat"
        varchar program
        varchar kegiatan
        varchar sub_kegiatan
        varchar lokasi
        bigint nilai_proyek
        varchar nama_proyek
        text deskripsi_singkat
        varchar file_spk "URL/Path"
        varchar file_spmk "URL/Path"
        varchar file_ba "URL/Path"
        varchar file_spektek "URL/Path"
        varchar file_rab "URL/Path"
        varchar file_asb_drawing "URL/Path"
        timestamp uploaded_at
        int uploaded_by FK
    }
```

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
        +enum role_name
    }
    class Division {
        +int id
        +varchar division_name
        +enum type
    }
    class User {
        +int id
        +varchar name
        +varchar username
        +varchar password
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
        +varchar kode_arsip
        +int tahun
        +int division_id
        +varchar program
        +varchar kegiatan
        +varchar sub_kegiatan
        +varchar lokasi
        +bigint nilai_proyek
        +varchar nama_proyek
        +text deskripsi_singkat
        +varchar file_spk
        +varchar file_spmk
        +varchar file_ba
        +varchar file_spektek
        +varchar file_rab
        +varchar file_asb_drawing
        +timestamp uploaded_at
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

#### 2.2.6 Rancangan Antarmuka (Wireframe Dashboard)
Rancangan *wireframe* halaman utama (**Sistem Arsip Proyek Strategis**) terdiri dari elemen-elemen fungsional berikut:
1. **Sidebar Navigasi Kiri:**
   * `Dashboard`
   * `Data Arsip`
   * `Tambah Arsip`
   * `Arsip Saya`
   * `Bantuan`
   * `Logout`
2. **Header Atas:** Menampilkan sapaan pengguna beserta informasi peran dan divisinya (contoh: *User Biasa - Bidang Jalan*).
3. **Kartu Ringkasan Statistik (*Summary Cards*):**
   * `Total Arsip` (seluruh divisi)
   * `Arsip Bidang Saya` (khusus divisi pengguna aktif)
   * `File Terbaru`
   * `Dokumen Belum Lengkap`
4. **Visualisasi Ringkas:**
   * Grafik Lingkaran (*Pie Chart*): `Arsip per Bidang`
   * Grafik Batang (*Bar Chart*): `Arsip per Tahun`
   * Grafik Donat (*Donut Chart*): `Status Dokumen` (Lengkap, Belum Lengkap, Dalam Proses)
5. **Bilah Pencarian & Filter:**
   * Input pencarian kata kunci (*search bar*)
   * Dropdown filter `Tahun`, `Bidang`, dan `Status` beserta tombol `Filter`
6. **Tabel Utama (`Arsip Terbaru` / Rekapitulasi Arsip):**
   * Kolom Tabel: `No`, `Kode Arsip`, `Nama Proyek`, `Bidang`, `Tahun`, `Lokasi`, `Status`, `Terakhir Diupdate`, dan `Aksi` (Lihat Detail, Unduh, Edit, Hapus [khusus Super Admin]).
   * Dilengkapi komponen navigasi halaman (*Pagination*).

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
* **Back-End Framework:** Framework Laravel (PHP)
* **Database Management System (DBMS):** MySQL / PostgreSQL (dikonfigurasi untuk menampung metadata proyek dan berkas infrastruktur *no size limit*)
* **Local Web Server:** XAMPP / Laragon
* **Pemodelan Visual:** PlantUML / Draw.io
* **Web Browser:** Google Chrome / Mozilla Firefox / Microsoft Edge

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