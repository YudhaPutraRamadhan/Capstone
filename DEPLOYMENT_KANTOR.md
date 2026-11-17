# Deployment dan pemulihan di server kantor

## 1. Siapkan server dan direktori data

- Buat database PostgreSQL kosong khusus DPUPKP. Gunakan akun khusus aplikasi tanpa hak superuser. Buat database dengan akun tersebut sebagai pemilik agar tabel hasil restore dan akses aplikasi sesuai dengan pengaturan RLS. Batasi koneksi PostgreSQL ke mesin aplikasi dan operator backup.
- Siapkan direktori `UPLOAD_DIR` pada volume persisten di luar paket aplikasi dan di luar `public/`. Beri akun layanan hak baca/tulis. Untuk restore, siapkan direktori induk dan pilih path `UPLOAD_DIR` baru yang belum ada.
- Buat `SESSION_SECRET` acak minimal 32 karakter. Tetapkan `ENABLE_DEMO_DOCUMENTS=false` dan ganti kata sandi seluruh akun contoh sebelum digunakan staf.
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
user=dpupkp_app
sslmode=verify-full
```

Tambahkan `sslrootcert` pada entri service yang memakai CA privat. Alat backup memakai variabel libpq, sehingga operasi database dapat dipilih terpisah dari `DATABASE_URL` aplikasi.

1. Hentikan penulisan database dan unggahan dari aplikasi lama selama pengambilan snapshot akhir. Arahkan `UPLOAD_DIR` ke folder lampiran yang dipakai aplikasi lama dan `BACKUP_DIR` ke direktori backup absolut di luar repo dan volume unggahan. Buat folder lampiran kosong jika sumber memang belum memiliki berkas.
2. Dengan `PGSERVICE=dpupkp_source`, jalankan `npm run archive:backup`. Perintah menyalin delapan tabel aplikasi beserta sequence dan lampiran yang ada di disk. Simpan path paket yang dicetak oleh perintah. Folder berawalan `.partial-` menandakan backup belum selesai.
3. Jalankan `npm run archive:verify -- "<path-absolut-paket>"`. Pindahkan paket ke lokasi tujuan dengan akses terbatas.
4. Dengan `PGSERVICE=dpupkp_internal` dan `UPLOAD_DIR` menunjuk path baru, jalankan `npm run archive:restore -- "<path-absolut-paket>"`. Restore memerlukan database dengan skema `public` kosong. Kepemilikan dan grant cloud tidak ikut diterapkan. Tinjau policy RLS khusus jika database sumber memilikinya, terutama policy yang merujuk role milik Supabase.
5. Cocokkan jumlah baris semua tabel, uji login dengan akun yang sudah dimigrasikan, dan buka sampel lampiran nyata dari beberapa divisi. Uji unggah dan unduh melalui alamat yang akan dipakai staf. Baru setelah itu alihkan `DATABASE_URL` dan `UPLOAD_DIR` layanan produksi. Simpan sumber lama untuk rollback sampai validasi selesai.

Paket ini membawa tabel aplikasi dan berkas disk. Periksa secara terpisah jika instalasi sumber pernah menyimpan lampiran di layanan eksternal. Jangan gunakan skrip seed demo untuk migrasi database operasional.

## 3. Build dan jalankan paket

Jalankan `npm ci` di mesin build ketika dependensi tersedia, lalu `npm run build`. Font sudah ada di repo. Salin seluruh isi `.next/standalone` ke server dengan OS dan arsitektur yang cocok. Atur environment layanan dan jalankan `node server.js` dengan Node.js 22 dari direktori paket. `npm run start` tersedia bila menjalankan dari checkout.

Atur `MAX_UPLOAD_BYTES` sesuai kapasitas server. Default aplikasi adalah 2 GiB per berkas. Jika memakai Nginx, sesuaikan `client_max_body_size` agar mencakup ukuran berkas dan overhead multipart. Gunakan HTTP/1.1 ke upstream, `proxy_request_buffering off` untuk unggahan, dan `proxy_buffering off` untuk unduhan. Uji batas ukuran dan timeout pada jaringan kantor dengan ukuran dokumen terbesar yang akan diterima. Jika transfer melampaui batas durasi HTTP server, sesuaikan batas operasional dan kapasitas jaringan sebelum membuka layanan.

## 4. Backup rutin dan uji pemulihan

Jalankan `npm run archive:backup` dari folder proyek atau gunakan `node archive-backup.mjs backup` dari folder alat administrasi terpisah. Gunakan entri service database internal dan direktori lampiran produksi. Jika operator pindah alat administrasi, salin skrip dari `scripts/archive-backup.mjs`. Jadwalkan operasi pada jendela tanpa penulisan ke database atau unggahan agar dump dan berkas berasal dari keadaan yang sama.

Verifikasi snapshot dengan `archive:verify`, lalu salin ke penyimpanan berbeda dengan ACL terbatas dan enkripsi. Simpan snapshot sesuai retensi kantor. Simpan konfigurasi layanan dan `SESSION_SECRET` secara terpisah di penyimpanan secret. Secara berkala lakukan restore ke database baru dan folder lampiran baru, lalu periksa login, jumlah data, dan unduhan. Jika pemulihan database gagal, transaksi dibatalkan dan lampiran yang disalin disimpan di folder `.restore-*` untuk pemeriksaan.
