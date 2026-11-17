# Deployment dan pemulihan di server kantor

## 1. Siapkan server dan direktori data

- Pasang PostgreSQL dan klien PostgreSQL pada server internal. Pada cluster baru, jalankan `psql -U postgres -d postgres -f scripts/provision-office-db.sql` sebagai administrator. Skrip meminta kata sandi untuk `dpupkp_owner` dan `dpupkp_app`. Pada cluster yang sudah memiliki role tersebut, verifikasi role dan database secara manual sebelum melanjutkan.
- Gunakan `dpupkp_owner` pada `MIGRATION_DATABASE_URL` dan entri libpq untuk restore/backup. Gunakan `dpupkp_app` pada `DATABASE_URL` layanan. Role aplikasi tidak memiliki skema, tidak mendapat hak DDL atau TRUNCATE dan hanya mendapat izin tabel serta sequence yang dipakai. Simpan kredensial pemilik di lingkungan operator.
- Siapkan direktori `UPLOAD_DIR` pada volume persisten di luar paket aplikasi dan di luar `public/`. Beri akun layanan hak baca/tulis. Untuk restore, siapkan direktori induk dan pilih path `UPLOAD_DIR` baru yang belum ada.
- Buat `SESSION_SECRET` dengan `node -p "require('node:crypto').randomBytes(48).toString('base64url')"`. Tetapkan melalui environment layanan dan simpan di penyimpanan secret. Startup memerlukan nilai minimal 32 karakter. Mengganti secret mewajibkan pengguna masuk ulang. Tetapkan `ENABLE_DEMO_DOCUMENTS=false`.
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

Jalankan `npm ci` di mesin build ketika dependensi tersedia, lalu `npm run build`. Font sudah ada di repo. Salin seluruh isi `.next/standalone` ke server dengan OS dan arsitektur yang cocok. Atur `HOSTNAME=127.0.0.1`, `PORT=3000`, `SESSION_SECRET`, dan environment layanan lainnya. Jalankan `node server.js` dengan Node.js 22 dari direktori paket. `npm run start` tersedia bila menjalankan dari checkout.

1. Siapkan nama DNS internal yang mengarah ke PC kantor dan sertifikat TLS untuk nama tersebut. Jika menggunakan CA internal, distribusikan sertifikat CA ke penyimpanan tepercaya perangkat staf. Beri akun layanan Nginx akses baca ke sertifikat dan kunci privat.
2. Salin [konfigurasi HTTPS](deploy/nginx/dpupkp.conf) dan [konfigurasi lokasi](deploy/nginx/dpupkp-locations.conf) ke folder konfigurasi Nginx. Ganti `arsip.kantor.example` pada kedua blok server dan alamat redirect dengan nama DNS kantor. Sesuaikan lokasi sertifikat dan kunci. Sertakan `include dpupkp.conf;` di blok `http` konfigurasi utama.
3. Jalankan `nginx -t`, lalu aktifkan konfigurasi. Uji dari PC staf. HTTP harus mengarah ke HTTPS. Respons HTTPS harus memuat `Strict-Transport-Security: max-age=31536000` dan login harus menerbitkan cookie dengan atribut `Secure`. Akses staf menggunakan port 443 Nginx, sementara port 3000 Node.js terikat pada loopback.

Kebijakan unggah adalah maksimal **1 GiB per berkas**. `MAX_UPLOAD_BYTES` bisa menurunkan batas tersebut. Klien memeriksa plafon 1 GiB dan server menerapkan batas efektif, termasuk untuk permintaan tanpa Content-Length. Badan multipart dialirkan langsung ke handler. Setelan Nginx `1025m` mencakup plafon berkas dan overhead multipart. Uji durasi transfer maksimum lewat HTTPS di jaringan kantor. Node.js 22 secara bawaan memberi batas 300 detik untuk menerima permintaan, jadi uji juga laju transfer minimum yang realistis saat memilih `MAX_UPLOAD_BYTES`.

Aktifkan ClamAV lokal dengan contoh [konfigurasi clamd](deploy/clamav/dpupkp.conf) dan `CLAMAV_MODE=required`. Untuk socket Unix, tetapkan `CLAMAV_SOCKET` dan beri akun layanan akses ke socket. Untuk TCP, gunakan `CLAMAV_PORT` dan bind clamd hanya ke loopback. Siapkan database signature dari sumber resmi dan proses pembaruan secara offline bila server air-gapped. Verifikasi file bersih dan fixture uji antivirus resmi sebelum membuka layanan. Unggahan gagal jika scanner mendeteksi ancaman, batas pemindaian tercapai, atau daemon tidak tersedia. DOCX/XLSX harus punya struktur paket Office yang sesuai. ZIP umum tidak didukung.

## 4. Backup rutin dan uji pemulihan

Jalankan `npm run archive:backup` dari folder proyek atau gunakan `node archive-backup.mjs backup` dari folder alat administrasi terpisah. Gunakan entri service database internal dan direktori lampiran produksi. Jika operator pindah alat administrasi, salin skrip dari `scripts/archive-backup.mjs`. Jadwalkan operasi pada jendela tanpa penulisan ke database atau unggahan agar dump dan berkas berasal dari keadaan yang sama.

Verifikasi snapshot dengan `archive:verify`, lalu salin ke penyimpanan berbeda dengan ACL terbatas dan enkripsi. Simpan snapshot sesuai retensi kantor. Simpan konfigurasi layanan dan `SESSION_SECRET` secara terpisah di penyimpanan secret. Secara berkala lakukan restore ke database baru dan folder lampiran baru, lalu periksa login, jumlah data, dan unduhan. Jika pemulihan database gagal, transaksi dibatalkan dan lampiran yang disalin disimpan di folder `.restore-*` untuk pemeriksaan.

Pada database yang sudah dimigrasikan, backup mencakup skema `public`, termasuk ledger migrasi dan antrean pembersihan. Buat role aplikasi sebelum restore dan jalankan `db:migrate` setelah restore untuk memasang kembali grant. Lampiran yang dilepas atau dihapus permanen dibersihkan setelah transaksi database selesai, apabila tidak dipakai arsip lain. Jalankan `npm run archive:cleanup` dengan `DATABASE_URL` role aplikasi dan `UPLOAD_DIR` absolut untuk mencoba ulang pembersihan yang tertunda.
