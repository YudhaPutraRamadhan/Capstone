# Matriks otorisasi arsip

Kebijakan aplikasi berada di `src/lib/archive-authorization.ts`. API, unduhan, tombol antarmuka,
dan tabel pada Panduan Pengguna menggunakan kebijakan yang sama. Role dan bidang diambil ulang
dari database untuk setiap permintaan dengan sesi yang valid, bukan dipercaya dari payload klien.

## Arsip aktif

| Pengguna terhadap arsip | Lihat | Edit | Unduh berkas | Ekspor metadata | Hapus | Restore |
| --- | --- | --- | --- | --- | --- | --- |
| Tamu | Katalog publik | Tidak | Tidak | Katalog publik | Tidak | Tidak |
| Pengguna eksternal (`role_id=3`) | Katalog publik | Tidak | Tidak | Katalog publik | Tidak | Tidak |
| Staf bidang sendiri (`role_id=2`) | Ya | Ya | Ya | Ya | Tidak | Tidak |
| Staf bidang lain (`role_id=2`) | Metadata internal | Tidak | Tidak | Metadata internal | Tidak | Tidak |
| Super Admin (`role_id=1`) | Ya | Ya | Ya | Ya | Ya | Ya, tanpa perubahan jika sudah aktif |

“Bidang sendiri” ditentukan oleh `users.division_id = project_data.division_id`, termasuk UPT
dan Sekretariat. ID pengguna harus valid. Role tidak dikenal atau staf tanpa bidang ditolak
dari seluruh akses internal. Tambah arsip dibatasi ke bidang sendiri bagi staf; Super Admin
dapat memilih semua bidang. Unggah hanya untuk staf yang memiliki bidang dan Super Admin.

Lihat dan ekspor bukan izin mengunduh berkas. Katalog publik menggunakan daftar kolom eksplisit
tanpa URL/nama berkas, identitas pengunggah, maupun informasi penghapusan. Metadata internal
lintas bidang menampilkan informasi proyek dan indikator `has_spk` dan seterusnya, tetapi semua
kolom `file_*` bernilai `null` jika pengguna tidak memiliki hak unduh. CSV dan XLSX menggunakan
proyeksi yang sama: berkas bidang lain ditandai `Ada (akses dibatasi)`. Status kelengkapan tetap
dihitung dari indikator keberadaan berkas.

## Kotak sampah

Hanya Super Admin dapat melihat daftar/detail, mengekspor metadata, mengunduh, menghapus permanen,
dan memulihkan arsip terhapus. Edit ditolak sampai arsip dipulihkan. Staf tidak dapat melihat
arsip terhapus melalui ID langsung atau mengunduh lampirannya. Parameter `trash=true` pada API
publik tidak membuka arsip terhapus. Hapus permanen arsip aktif oleh Super Admin tetap mengikuti
perilaku aplikasi yang sudah ada; persetujuan pemusnahan arsip berada di luar perubahan ini.

## Penegakan server

- `requireArchiveAccess` menegakkan role, kepemilikan bidang, operasi, dan status arsip.
- API koleksi/detail dan ekspor menggunakan `archiveDto`, daftar kolom internal eksplisit.
- PUT, POST, DELETE, dan restore menggunakan transaksi dengan advisory lock lampiran/backup
  yang sudah ada (`478240,2`). PUT memeriksa ulang bidang dan status pada baris yang dikunci,
  sehingga perpindahan atau penghapusan arsip selama menunggu tidak meloloskan edit.
  Mutasi juga memerlukan versi snapshot sesuai [perlindungan perubahan bersamaan](CONCURRENT_EDITS.md).
- Pembuatan dan perubahan oleh staf wajib menyertakan SPK, SPMK, dan BA yang tersedia di
  penyimpanan. Pada edit, lampiran lama yang dipertahankan ikut dihitung. API merespons 400
  dan menyebutkan dokumen yang belum tersedia. Super Admin dapat menyimpan arsip dengan
  lampiran yang belum lengkap.
- Kedua jalur unduhan (`/docs/[filename]` dan `/api/documents/[filename]`) memeriksa semua
  referensi berkas, termasuk untuk GET, HEAD, dan Range. Satu referensi aktif pada bidang
  pengguna cukup untuk izin unduh berkas bersama. Referensi terhapus tidak memberi izin ke staf.
- Layout server dashboard menolak akun eksternal dan role tidak dikenal sebelum merender isi.
  API tetap memeriksa hak sendiri pada setiap permintaan.
- CSRF Origin/Referer, validasi berkas, streaming, ukuran unggahan, dan cookie aman tetap berlaku.

Status respons: `401` jika sesi tidak valid, `403` jika operasi/bidang dilarang, `404` untuk
arsip terhapus yang disembunyikan dari staf atau berkas yatim/tidak tersedia, `409` untuk edit
arsip terhapus oleh Admin atau penggunaan ulang lampiran yang sudah dipensiunkan.

## Berkas baru sebelum arsip disimpan

Upload mengembalikan `filePath` dan `uploadReceipt`. Bukti unggahan ditandatangani HMAC dengan
domain terpisah dari token sesi, berlaku 24 jam, dan terikat pada nama berkas, ID pengunggah,
serta bidang saat unggah. Bukti tidak disimpan dalam URL, log, ekspor, atau data proyek.

```json
{
  "file_spk": "/docs/nama-hasil-upload.pdf",
  "uploadReceipts": { "file_spk": "bukti-dari-respons-upload" }
}
```

Form tambah/edit otomatis mengirim bukti untuk lampiran baru. Klien API perlu melakukan hal
yang sama. Bagi pengunggah, GET/HEAD berkas yang belum ditautkan membutuhkan header
`X-Upload-Receipt`; tanpa bukti server menjawab 404, termasuk bagi Admin. Setelah ditautkan,
izin mengikuti arsip dan tidak membutuhkan bukti. Bukti tidak dapat mengalahkan referensi yang
sudah ada, perpindahan bidang, kotak sampah, atau status berkas yang sudah dipensiunkan.
Referensi lama yang sudah tersimpan tetap didukung. URL berkas tidak dikenal tidak boleh
ditautkan begitu saja. Perubahan ini tidak memerlukan migrasi atau perubahan data operasional.

## Dasar pengujian

`npm run test:authorization` menjalankan matriks HTTP dengan ekspektasi independen dari fungsi
kebijakan. Tes ini termasuk dalam `npm test` dan CI. Jalankan hanya pada fixture PostgreSQL
loopback `dpupkp_test` dengan `MIGRATION_DATABASE_URL`, `DATABASE_URL`, `UPLOAD_DIR`,
`SESSION_SECRET`, `SEED_PASSWORDS_JSON`, dan `BASE_URL` milik server pengujian.

Cakupan: lima kategori pengguna × enam operasi; daftar/detail/paginasi; CSV/XLSX publik dan
internal; redaksi nama berkas; URL unduh langsung, HEAD, Range; lampiran bersama; bukti unggahan
palsu/kedaluwarsa/lintas akun; tautan yatim dan lampiran lintas bidang; kotak sampah dan restore;
perubahan bidang saat edit menunggu transaksi; role tidak dikenal dan staf tanpa bidang.
Tes regresi unggahan, streaming, serta penghapusan lampiran menggunakan kontrak bukti yang sama.
