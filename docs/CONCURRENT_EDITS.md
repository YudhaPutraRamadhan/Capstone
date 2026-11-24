# Perlindungan perubahan arsip yang saling menimpa

Setiap arsip internal memiliki `version` (bilangan bulat positif) dan `updated_at`.
Formulir menyimpan versi yang diterima saat dibuka. Server hanya menjalankan edit,
hapus, hapus permanen, atau restore jika versi permintaan sama dengan versi tersimpan.
Aturan ini berlaku untuk staf dan Super Admin; tidak tersedia opsi paksa timpa.

## Perilaku pengguna

Contoh: dua pengguna membuka versi 1. Pengguna pertama menyimpan, sehingga arsip menjadi
versi 2. Penyimpanan pengguna kedua dengan versi 1 ditolak. Data, lampiran, dan audit
keberhasilan pengguna pertama tetap dipertahankan.

- Form edit memeriksa data terbaru sebelum mengunggah berkas pengganti. Server tetap
  memeriksa versi lagi secara atomik ketika PUT tiba, termasuk jika perubahan terjadi
  selama unggahan berlangsung.
- Saat konflik, isian dan pilihan berkas tetap ada di formulir. Penyimpanan dinonaktifkan;
  pengguna dapat membuka detail terbaru pada tab lain untuk membandingkan.
- Tombol **Muat data terbaru** meminta konfirmasi sebelum mengganti draf dan pilihan berkas.
  Pengguna perlu menyalin perubahan yang masih diperlukan sebelum memuat ulang.
- Hapus/restore dari tabel menggunakan versi baris yang dilihat. Jika konflik, dialog
  ditutup, tabel dimuat ulang, dan pesan tetap ditampilkan agar pengguna meninjau ulang
  sebelum membuka konfirmasi baru. Tindakan tidak dicoba ulang secara otomatis.
- Detail arsip menolak pengulangan hapus dengan versi usang dan menyediakan tombol
  untuk memuat rincian terbaru.

## Kontrak API

GET `/api/projects`, GET dengan paginasi, GET `/api/projects/:id`, POST pembuatan,
dan PUT yang berhasil mengembalikan `version` serta `updated_at` pada DTO internal.
Katalog publik tetap menggunakan daftar kolom publik tanpa kedua kolom ini.
Respons pembacaan internal menggunakan `Cache-Control: private, no-store`.

Klien harus mengirim versi dari snapshot yang telah ditinjau pada seluruh mutasi arsip:

```json
{ "version": 2, "nama_proyek": "Pemeliharaan Jalan Kota" }
```

Contoh tersebut untuk PUT `/api/projects/:id`. DELETE pada URL yang sama, termasuk
`?permanent=true`, serta POST `/api/projects/:id/restore` memerlukan JSON `{"version":2}`.
Alasan soft delete tetap dapat dikirim bersama versi: `{"version":2,"reason":"Duplikasi"}`.
POST pembuatan tidak membutuhkan versi; PostgreSQL menetapkan versi awal 1.

| Respons | Arti |
| --- | --- |
| 428 / `ARCHIVE_VERSION_REQUIRED` | Versi tidak dikirim. Muat ulang; jangan mengganti versi secara otomatis. |
| 400 / `ARCHIVE_VERSION_INVALID` | Versi bukan bilangan bulat JSON positif yang valid. |
| 409 / `ARCHIVE_VERSION_CONFLICT` | Snapshot sudah usang. Respons memuat `currentVersion` dan `updatedAt`, tanpa isi arsip. |
| 401 / 403 / 404 | Pemeriksaan sesi, bidang, atau status arsip tetap berlaku dan dapat mendahului pemeriksaan versi. |

Konflik kode arsip dan larangan mengedit kotak sampah tetap memiliki respons 409 tersendiri.
Nomor `currentVersion` dalam respons konflik adalah informasi untuk diagnosis, bukan izin
untuk langsung mengulang payload lama. Klien harus mengambil dan meninjau ulang snapshot baru.

## Penegakan database

Migrasi `007-archive-version.sql` menambah dua kolom tanpa mengganti isi arsip atau lampiran.
Data lama mulai pada versi 1; `updated_at` awal menandai waktu migrasi, karena tanggal
edit historis tidak tersedia. Trigger PostgreSQL menaikkan versi pada setiap UPDATE,
termasuk perubahan bidang, soft delete, restore, dan pembaruan SQL di luar aplikasi.
Nilai versi/tanggal yang dikirim dalam UPDATE tidak dapat mengembalikan versi lama.

Mutasi mengambil advisory lock lampiran/backup yang sudah ada (`478240,2`), mengunci baris,
memeriksa ulang hak dan versi, lalu menulis dengan syarat ID dan versi. Arsip yang sempat
dihapus lalu dipulihkan mendapatkan versi baru, sehingga formulir lama tetap ditolak.
Restore pada arsip yang sudah aktif dengan versi sesuai merupakan operasi tanpa perubahan.

Versi usang ditolak sebelum lampiran dipakai, dipensiunkan, atau dibersihkan. Unggahan baru
yang sudah selesai sebelum konflik tetap menjadi unggahan belum tertaut; konflik tidak
memberinya akses tambahan dan tidak menghapus berkas yang dipakai arsip lain.

## Pemasangan

1. Ikuti prosedur backup sebelum rilis dan hentikan proses aplikasi versi sebelumnya.
2. Sediakan `MIGRATION_DATABASE_URL` milik pemilik skema melalui konfigurasi privat,
   lalu jalankan `npm run db:migrate` sampai migrasi 007 terpasang.
3. Jalankan aplikasi hasil build baru, lalu muat ulang tab lama sebelum menyunting.
4. Jalankan smoke test edit dari dua snapshot, termasuk lampiran dan kotak sampah.

Jangan menurunkan versi database dengan menghapus kolom atau trigger. Rollback kode lama
memerlukan penghentian akses tulis dan peninjauan prosedur rilis karena kode lama belum
menegakkan prasyarat versi. Perubahan ini diuji pada database sementara; penerapan migrasi
ke database operasional dilakukan sebagai langkah rilis tersendiri.

## Pengujian

`npm run test:concurrency` termasuk dalam `npm test` dan CI. Cakupannya meliputi dua formulir
usang, delapan edit bersamaan dengan satu pemenang, lampiran yang tidak ikut terhapus,
prasyarat versi wajib, perubahan selama menunggu lock, edit versus hapus, restore versus
hapus permanen, dan trigger versi database. Hanya fixture PostgreSQL loopback `dpupkp_test`
yang diizinkan. Gunakan `MIGRATION_DATABASE_URL`, `DATABASE_URL`, `UPLOAD_DIR`, `BASE_URL`,
`SESSION_SECRET`, dan `SEED_PASSWORDS_JSON` milik fixture tersebut.

`npm run test:browser-security` dengan `BROWSER_BINARY` Chrome/Edge lokal dan konfigurasi
fixture yang sama juga menguji draf dan pilihan berkas yang dipertahankan, konfirmasi muat
ulang, serta konflik yang terjadi setelah pemeriksaan awal formulir.
