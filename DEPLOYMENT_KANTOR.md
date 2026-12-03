# Deployment dan pemulihan di server kantor

Untuk retensi audit/buku tamu, log dan alert disk/RAM, staging, deployment dengan backup wajib serta rollback, ikuti [runbook operasional](deploy/operations/README.md). Draf retensi tetap preview sampai kebijakan/JRA disetujui. Isi `AUDIT_ARCHIVE_DIR` pada konfigurasi backup jika rotasi audit digunakan agar paket audit dingin ikut diverifikasi dan dipulihkan.

## 1. Siapkan server dan direktori data

- Pasang PostgreSQL dan klien PostgreSQL pada server internal. Pada cluster baru, jalankan `psql -U postgres -d postgres -f scripts/provision-office-db.sql` sebagai administrator. Skrip meminta kata sandi untuk `dpupkp_owner` dan `dpupkp_app`. Pada cluster yang sudah memiliki role tersebut, verifikasi role dan database secara manual sebelum melanjutkan.
- Gunakan `dpupkp_owner` pada `MIGRATION_DATABASE_URL` dan entri libpq untuk restore/backup. Gunakan `dpupkp_app` pada `DATABASE_URL` layanan. Role aplikasi tidak memiliki skema, tidak mendapat hak DDL atau TRUNCATE dan hanya mendapat izin tabel serta sequence yang dipakai. Simpan kredensial pemilik di lingkungan operator.
- Siapkan direktori `UPLOAD_DIR` pada volume persisten di luar paket aplikasi dan di luar `public/`. Beri akun layanan hak baca/tulis. Untuk restore, siapkan direktori induk dan pilih path `UPLOAD_DIR` baru yang belum ada.
- Buat `SESSION_SECRET` dengan `node -p "require('node:crypto').randomBytes(48).toString('base64url')"`. Tetapkan melalui environment layanan dan simpan di penyimpanan secret. Startup memerlukan nilai minimal 32 karakter. Mengganti secret mewajibkan pengguna masuk ulang.
- Gunakan URL PostgreSQL internal dengan `sslmode=verify-full` dan hostname yang cocok dengan sertifikat. Jika memakai CA privat, cantumkan `sslrootcert` dengan path absolut yang di-URL-encode. Untuk PostgreSQL di mesin yang sama, `sslmode=disable` bisa digunakan melalui loopback.

## 2. Pindahkan data dari Supabase ke PostgreSQL internal

Pakai `pg_dump`, `pg_restore`, dan `psql` dari klien PostgreSQL yang mendukung versi server sumber. Siapkan dua entri libpq service, misalnya `dpupkp_source` dan `dpupkp_internal`, dalam file yang hanya dapat diakses operator. Tentukan lokasi file melalui `PGSERVICEFILE`. Gunakan koneksi direct atau session pooler untuk sumber Supabase. Simpan kata sandi dalam `PGPASSFILE` dengan izin terbatas. Contoh isi file service tanpa kata sandi:

```ini
[dpupkp_source]
host=HOST_SUMBER
port=5432
dbname=postgres
user=AKUN_SUMBER
sslmode=verify-full

[dpupkp_internal]
host=db.kantor.internal
port=5432
dbname=dpupkp
user=dpupkp_owner
sslmode=verify-full
```

Tambahkan `sslrootcert` pada entri service yang memakai CA privat. Alat backup memakai variabel libpq, sehingga operasi database dapat dipilih terpisah dari `DATABASE_URL` aplikasi.

1. Hentikan penulisan database dan unggahan dari aplikasi lama selama pengambilan snapshot akhir. Arahkan `UPLOAD_DIR` ke folder lampiran yang dipakai aplikasi lama dan `BACKUP_DIR` ke direktori backup absolut di luar repo dan volume unggahan. Buat folder lampiran kosong jika sumber memang belum memiliki berkas.
2. Dengan `PGSERVICE=dpupkp_source`, jalankan `npm run archive:backup`. Perintah menyalin delapan tabel aplikasi beserta sequence dan lampiran yang ada di disk. Simpan path paket yang dicetak oleh perintah. Folder berawalan `.partial-` menandakan backup belum selesai.
3. Jalankan `npm run archive:verify -- "<path-absolut-paket>"`. Pindahkan paket ke lokasi tujuan dengan akses terbatas.
4. Dengan `PGSERVICE=dpupkp_internal` dan `UPLOAD_DIR` menunjuk path baru, jalankan `npm run archive:restore -- "<path-absolut-paket>"`. Restore memerlukan database dengan skema `public` kosong. Kepemilikan dan grant cloud tidak ikut diterapkan. Tinjau policy RLS khusus jika database sumber memilikinya, terutama policy yang merujuk role milik Supabase.
5. Tetapkan `MIGRATION_DATABASE_URL` ke database internal sebagai `dpupkp_owner` dan jalankan `npm run db:migrate`. Skrip menerapkan SQL berversi dalam transaksi, mencatat checksum dan menerapkan kembali izin untuk role aplikasi. Pada instalasi baru tanpa data sumber, jalankan migrasi yang sama pada database kosong. Migrasi dasar hanya menyiapkan skema dan data referensi.
6. Cocokkan jumlah baris tabel bisnis. Untuk database baru, buat Super Admin pertama dari checkout operator dengan `npm run db:account -- bootstrap <username> "<nama lengkap>"`. Untuk akun impor yang masih memakai kata sandi demo lama, tetapkan kata sandi sementara dengan `npm run db:account -- reset <username>`. Kedua perintah memakai `MIGRATION_DATABASE_URL` dan `ACCOUNT_TEMP_PASSWORD` dari environment operator. Gunakan nilai acak yang unik per akun, bagikan langsung ke pemilik akun, lalu hapus variabel dari proses operator. Akun yang memakai kata sandi sementara wajib menggantinya sebelum bisa membuka dashboard dan dokumen.
7. Gunakan `DATABASE_URL` dengan role `dpupkp_app` dan arahkan `UPLOAD_DIR` ke folder hasil restore. Pengguna dengan sesi dari versi sebelum migrasi 004 harus masuk ulang. Uji login pertama, pembukaan sampel lampiran beberapa divisi, dan unggah-unduh melalui alamat HTTPS yang akan dipakai staf. Simpan sumber lama untuk rollback sampai validasi selesai.

Paket ini membawa tabel aplikasi dan berkas disk. Periksa secara terpisah jika instalasi sumber pernah menyimpan lampiran di layanan eksternal. Jangan gunakan skrip seed demo untuk migrasi database operasional.

## 3. Build dan jalankan paket

Rilis yang mencabut sesi saat logout dan melacak unggahan sementara memerlukan migrasi `009-session-revocation.sql` dan `010-pending-uploads.sql`. Terapkan melalui `npm run db:migrate` sebelum menyalakan layanan. Hentikan layanan versi lama sebelum migrasi agar setiap unggahan baru tercatat.

Migrasi `011-guest-visit-deduplication.sql` memulai hitungan kunjungan dengan aturan baru. Catatan buku tamu historis tetap bisa ditinjau melalui menu Buku Tamu. Statistik publik dan dashboard menghitung kunjungan tercatat sejak migrasi 011.

Sebelum menjalankan rilis yang memakai rate limit PostgreSQL, jalankan `npm run db:migrate` sebagai pemilik skema. Migrasi `005-archive-auth-security.sql` menambahkan tabel `auth_rate_limits` dan unique index kode arsip yang mengabaikan perbedaan huruf besar/kecil serta spasi luar. Jika kode lama bertabrakan setelah normalisasi, migrasi berhenti tanpa mengubah identitas arsip. Operator perlu memeriksa dan menyelesaikan kode duplikat bersama penanggung jawab arsip, lalu mengulang migrasi. Jangan mengubah isi migrasi yang sudah diterapkan. Data rate limit ikut dump/restore dan pemeriksaan jumlah baris backup; snapshot sebelum tabel ini ada tetap didukung.

Tetapkan `APP_ORIGIN` ke origin HTTPS kanonis, misalnya `https://arsip.dpupkp.local`, tanpa path dan sesuai DNS/sertifikat sebenarnya. Seluruh POST/PUT/PATCH/DELETE, termasuk login, logout, unggahan dan formulir publik, memerlukan Origin yang sama atau Referer yang sesuai jika Origin tidak tersedia. Klien skrip perlu mengirim header tersebut. Origin `null`, lintas origin, atau request tanpa keduanya ditolak 403. Jika `APP_ORIGIN` kosong, pemeriksaan memakai Host dan protokol yang dipertahankan proxy; karena itu tetap gunakan proxy yang memvalidasi Host dan mengganti header protokol, serta bind Node ke loopback. `X-Forwarded-Host` tidak menjadi dasar izin CSRF.

Header CSP halaman memakai nonce skrip per request, dengan rendering dinamis dan respons tanpa cache. Kebijakan produksi melarang skrip inline tanpa nonce serta eval; gaya inline tetap diizinkan untuk grafik/progress React. Halaman juga mengirim X-Frame-Options, Referrer-Policy dan nosniff. Konfigurasi development mengizinkan eval dan koneksi WebSocket untuk tooling Next.js. Pertahankan header CSP aplikasi pada reverse proxy; jangan menambahkan kebijakan CSP kedua yang memblokir nonce aplikasi. Endpoint dokumen mempertahankan CSP sandbox-nya.

Jalankan `npm ci` di mesin build ketika dependensi tersedia, lalu `npm run build`. Font sudah ada di repo. Salin seluruh isi `.next/standalone` ke server dengan OS dan arsitektur yang cocok. Atur `HOSTNAME=127.0.0.1`, `PORT=3000`, `SESSION_SECRET`, dan environment layanan lainnya. Jalankan `node server.js` dengan Node.js 22 dari direktori paket. `npm run start` tersedia bila menjalankan dari checkout.

Untuk **PC Windows kantor**, gunakan [runbook IIS + NSSM](deploy/windows/README.md), [konfigurasi layanan](deploy/windows/service.example.json), dan [konfigurasi IIS/firewall](deploy/windows/iis.example.json). Pemasang menyiapkan Node loopback dengan akun LocalService dan SID layanan, autostart/restart, IIS HTTPS, pembatasan subnet intranet, serta log. Isi IP, subnet, DNS, sertifikat dan seluruh path berdasarkan kondisi PC kantor. `-WhatIf` dan `-RenderPath` tersedia untuk peninjauan tanpa pemasangan. Jangan expose port Node langsung.

Endpoint **`/api/health`** mengembalikan 200 bila aplikasi dan koneksi PostgreSQL siap, atau 503 bila DB gagal; respons tanpa cache dan tanpa informasi koneksi. Pantau melalui HTTPS reverse proxy dari mesin intranet. Runbook memuat acceptance test gangguan DB, restart proses, reboot dan transfer berkas besar.

Alternatif Nginx untuk server Linux atau pengujian proxy:

1. Siapkan nama DNS internal yang mengarah ke PC kantor dan sertifikat TLS untuk nama tersebut. Jika menggunakan CA internal, distribusikan sertifikat CA ke penyimpanan tepercaya perangkat staf. Beri akun layanan Nginx akses baca ke sertifikat dan kunci privat.
2. Salin [konfigurasi HTTPS](deploy/nginx/dpupkp.conf) dan [konfigurasi lokasi](deploy/nginx/dpupkp-locations.conf) ke folder konfigurasi Nginx. Ganti `arsip.kantor.example` pada kedua blok server dan alamat redirect dengan nama DNS kantor. Sesuaikan lokasi sertifikat dan kunci. Sertakan `include dpupkp.conf;` di blok `http` konfigurasi utama.
3. Jalankan `nginx -t`, lalu aktifkan konfigurasi. Uji dari PC staf. HTTP harus mengarah ke HTTPS. Respons HTTPS harus memuat `Strict-Transport-Security: max-age=31536000` dan login harus menerbitkan cookie dengan atribut `Secure`. Akses staf menggunakan port 443 Nginx, sementara port 3000 Node.js terikat pada loopback.

Kebijakan unggah adalah maksimal **1 GiB per berkas**. `MAX_UPLOAD_BYTES` bisa menurunkan batas tersebut. Klien memeriksa plafon 1 GiB dan server menerapkan batas efektif, termasuk untuk permintaan tanpa Content-Length. Badan multipart dialirkan langsung ke handler. Setelan Nginx `1025m` mencakup plafon berkas dan overhead multipart. Uji durasi transfer maksimum lewat HTTPS di jaringan kantor. Node.js 22 secara bawaan memberi batas 300 detik untuk menerima permintaan, jadi uji juga laju transfer minimum yang realistis saat memilih `MAX_UPLOAD_BYTES`.

Aktifkan ClamAV lokal dengan contoh [konfigurasi clamd](deploy/clamav/dpupkp.conf) dan `CLAMAV_MODE=required`. Untuk socket Unix, tetapkan `CLAMAV_SOCKET` dan beri akun layanan akses ke socket. Untuk TCP, gunakan `CLAMAV_PORT` dan bind clamd hanya ke loopback. Siapkan database signature dari sumber resmi dan proses pembaruan secara offline bila server air-gapped. Verifikasi file bersih dan fixture uji antivirus resmi sebelum membuka layanan. Unggahan gagal jika scanner mendeteksi ancaman, batas pemindaian tercapai, atau daemon tidak tersedia. DOCX/XLSX harus punya struktur paket Office yang sesuai. ZIP umum tidak didukung.

## 4. Backup rutin dan uji pemulihan

Backup menghasilkan satu folder snapshot berisi `database.dump` dalam format custom PostgreSQL, salinan berkas unggahan, dan manifest checksum SHA-256. Pada database yang sudah dimigrasikan, dump mencakup skema `public`, ledger migrasi, dan antrean pembersihan. Jumlah baris dicatat dari snapshot PostgreSQL yang sama dengan `pg_dump`.

Setelah migrasi 010, backup melewati unggahan bernama UUID yang dibuat aplikasi dan belum dirujuk oleh arsip, termasuk unggahan lama dengan pola tersebut. Referensi pada kotak sampah tetap ikut backup. Snapshot menyertakan skema tabel unggahan sementara serta catatan pencabutan sesi. Isi tabel unggahan sementara dikecualikan agar restore dapat mulai dengan kuota kosong.

Backup menyertakan catatan buku tamu dan penanda kunjungan. Isi tabel penghitung sementara `guest_visit_windows` dikecualikan.

Selama penyalinan lampiran, backup memegang advisory lock yang dipakai perubahan arsip. Penulisan arsip dan proses pensiun lampiran menunggu lock tersebut. Lampiran yang sudah dipensiunkan dikecualikan. Unggahan baru memakai nama unik dan baru dapat dirujuk arsip setelah lock dilepas. Untuk sumber lama yang belum memiliki migrasi 002, hentikan penulisan dan perubahan berkas selama backup.

Siapkan penyimpanan pada NAS atau disk fisik terpisah dari volume aplikasi, PostgreSQL, dan unggahan. Gunakan folder khusus dengan ACL terbatas dan enkripsi penyimpanan. Untuk NAS Windows, gunakan path UNC seperti `\\nas-kantor\backup\dpupkp` agar akun tugas dapat mengaksesnya ketika pengguna logout. Akun tugas memerlukan hak baca sumber dan konfigurasi libpq, serta hak tulis/hapus pada folder backup. Pemasang memeriksa disk fisik tujuan. Runner memeriksa identitas tujuan dan volume sumber pada setiap eksekusi.

1. Salin [template konfigurasi](deploy/backup/backup.example.json) ke `C:\ProgramData\DPUPKP\backup.json`. Isi seluruh path sesuai PC kantor. Isi `BACKUP_DIR` setelah NAS/disk diketahui dan `DATABASE_VOLUME_PATH` dengan root volume data PostgreSQL. Siapkan folder tujuan dan `LOG_DIR` terlebih dahulu. `PROJECT_ROOT` menunjuk checkout yang memiliki direktori `scripts`.
2. Siapkan `PGSERVICEFILE` dan `PGPASSFILE` yang dapat dibaca akun tugas. Entri `PGSERVICE` menggunakan koneksi langsung ke PostgreSQL internal dengan role pemilik skema. Batasi ACL file konfigurasi dan kata sandi ke akun tugas dan administrator. Simpan `SESSION_SECRET` di penyimpanan secret terpisah.
3. Jalankan pemasang melalui PowerShell administrator. Kredensial akun Windows diminta secara lokal dan disimpan oleh Windows Task Scheduler. Jadwal awal adalah setiap hari pukul 02.00 menurut waktu Windows server. Gunakan zona waktu WIB pada server untuk jadwal kantor.

```powershell
.\deploy\backup\Install-BackupTask.ps1 -ConfigPath C:\ProgramData\DPUPKP\backup.json
```

Parameter `-At '23:00'` mengubah jam pelaksanaan. `-ExportXmlPath <path>` membuat pratinjau XML tugas tanpa memasangnya. Tugas dapat berjalan saat pengguna logout, menjalankan jadwal yang terlewat saat server kembali tersedia, menolak eksekusi tumpang tindih, dan mencoba ulang tiga kali dengan selang 15 menit jika gagal.

4. Jalankan satu backup awal dan periksa hasil dari akun tugas.

```powershell
Start-ScheduledTask -TaskName DPUPKP-Archive-Backup
Get-ScheduledTaskInfo -TaskName DPUPKP-Archive-Backup
```

Hasil sukses memiliki `LastTaskResult=0` setelah tugas selesai. Periksa log JSON harian di `LOG_DIR` untuk peristiwa `started`, `succeeded`, atau `failed`. Saat disk/NAS tidak tersedia, job gagal dan snapshot lama dipertahankan. Periksa keberhasilan backup setiap hari melalui Task Scheduler dan log ini.

Retensi dijalankan setelah snapshot baru lolos pemeriksaan checksum database, lampiran, dan daftar isi dump.

| Periode | Jumlah yang dipertahankan | Pemilihan |
| --- | --- | --- |
| Harian | 7 | Snapshot terakhir pada masing-masing dari 7 tanggal backup terbaru |
| Mingguan | 4 | Snapshot terakhir pada masing-masing dari 4 minggu terbaru, mulai Senin |
| Bulanan | 12 | Snapshot terakhir pada masing-masing dari 12 bulan terbaru |

Periode dihitung dalam `Asia/Jakarta`. Satu snapshot dapat memenuhi beberapa periode, sehingga penyimpanannya dibagi pakai dan totalnya paling banyak 23 snapshot. Pada pemasangan baru, jumlahnya bertambah mengikuti riwayat backup. Folder parsial, folder lain, dan symlink/junction dipertahankan untuk pemeriksaan operator. Snapshot versi lama tetap dapat dipulihkan dan dikenai retensi berdasarkan waktu pada nama folder. Snapshot yang kedaluwarsa ditandai dengan prefix `.expired-` sebelum dihapus. Penghapusan yang terputus dilanjutkan setelah backup berikutnya berhasil.

Untuk backup manual, tetapkan `PGSERVICE`, `PGSERVICEFILE`, `PGPASSFILE`, `PG_BIN`, `UPLOAD_DIR`, dan `BACKUP_DIR`, lalu jalankan `npm run archive:backup`. Untuk memisahkan alat administrasi, pertahankan susunan `scripts/archive-backup.mjs`, `scripts/run-scheduled-backup.mjs`, dan `scripts/lib/` pada folder alat.

## 5. Uji DR dan pemulihan

Lakukan uji restore saat pemasangan dan setiap bulan. Siapkan database tujuan baru dengan skema `public` kosong dan path unggahan baru yang belum ada. Gunakan koneksi libpq terpisah untuk database uji. Pada PowerShell operator, arahkan `PGSERVICE` ke service uji dan `UPLOAD_DIR` ke folder pemulihan baru, lalu jalankan perintah berikut dengan satu snapshot yang sudah selesai.

```powershell
npm run archive:verify -- "<path-absolut-snapshot>"
npm run archive:drill -- "<path-absolut-snapshot>"
```

`archive:drill` memverifikasi checksum, menjalankan `pg_restore`, memeriksa salinan lampiran, dan membandingkan jumlah baris sumber dengan hasil restore. Keluaran `Uji DR lulus` memuat jumlah tabel, lampiran, dan waktu verifikasi. Simpan keluaran tersebut dalam catatan pemulihan instansi. Jika dump gagal dipulihkan, transaksi database dibatalkan dan lampiran disimpan di folder `.restore-*` untuk pemeriksaan. Jika pembandingan pasca-restore gagal, pertahankan target uji untuk investigasi dan ulangi pada database serta direktori baru.

Buat role aplikasi sebelum restore dan jalankan `db:migrate` setelah restore untuk memasang kembali grant. Jalankan aplikasi uji dengan database dan lampiran hasil pemulihan, lalu periksa login serta unduhan beberapa berkas nyata dari setiap divisi. Catat durasi proses untuk menetapkan target waktu pemulihan kantor. Jadwal harian memberikan jarak snapshot sekitar 24 jam selama job berhasil.

Sebelum mengalihkan pengguna ke database hasil pemulihan, buat `SESSION_SECRET` baru agar sesi dari sebelum pemulihan wajib login kembali. Snapshot hanya menyimpan pencabutan yang tercatat hingga waktu backup.

Untuk pengujian otomatis pada PostgreSQL sementara di loopback, siapkan role `dpupkp_app` sebagaimana provisioning database, tetapkan `BACKUP_TEST_ADMIN_URL` dan `PG_BIN`, jalankan `npm run build`, lalu `npm run test:backup`. Pengujian membuat database dengan prefix `dpupkp_dr_`, menguji retensi dan penolakan job paralel, memulihkan database/lampiran, lalu menguji login serta unduhan melalui aplikasi standalone menggunakan role turunan aplikasi berizin minimum. Database, role uji, dan direktori fixture dibersihkan setelah selesai.

Lampiran yang dilepas atau dihapus permanen dibersihkan setelah transaksi database selesai, apabila tidak dipakai arsip lain. Jalankan `npm run archive:cleanup` dengan `DATABASE_URL` role aplikasi dan `UPLOAD_DIR` absolut untuk mencoba ulang pembersihan yang tertunda.

Unggahan sementara berlaku 24 jam setelah unggah selesai. Kuota untuk unggahan yang sedang diproses atau menunggu penautan adalah 8 GiB dan 64 berkas per akun, serta 32 GiB dan 1.024 berkas untuk seluruh layanan. Kuota berkurang ketika lampiran ditautkan atau setelah berkas sementara berhasil dibersihkan. Layanan memeriksa kedaluwarsa setiap lima menit. Berkas lama tanpa catatan unggahan tetap berada di volume sumber untuk pemeriksaan operator.
