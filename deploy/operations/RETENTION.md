# Draf retensi audit dan buku tamu

Periode di bawah adalah **usulan teknis**, bukan angka retensi yang diwajibkan undang-undang. DPUPKP/pengelola arsip perlu menyelaraskan kelas arsip, dasar pemrosesan, penanggung jawab, retensi dan disposisinya dengan JRA instansi sebelum apply diaktifkan. JRA menjadi pedoman penyusutan arsip. [ANRI: layanan JRA pemerintah daerah](https://anri.go.id/layanan-publik/jra/daerah).

Pengumpulan data dibatasi untuk tujuan pengelolaan kunjungan; masa simpan dan penghapusan perlu mengikuti dasar pemrosesan serta ketentuan kearsipan. Penilaian keterbukaan/redaksi informasi tetap dilakukan PPID, bukan dengan membuka PII mentah secara otomatis. [UU 27/2022 tentang PDP](https://jdih.komdigi.go.id/produk_hukum/view/id/832/t/undangundang%2Bnomor%2B27%2Btahun%2B2022), [UU 14/2008 tentang KIP](https://jdih.komdigi.go.id/produk_hukum/view/id/172/t/Undang-Undang%20Nomor%2014%20Tahun%20%202008%20tanggal%2030%20April%202008).

| Data | Draf retensi/tindakan | Perlindungan |
| --- | --- | --- |
| Audit aktif | 180 hari, lalu pindah ke paket JSONL gzip | Maksimal 500 baris/batch secara default; indeks waktu/id dan aksi/waktu/id |
| Arsip audit | 1.825 hari sejak diarsipkan, lalu tinjau/purge | `PURGE_ARCHIVES=false` default; checksum dan receipt; legal hold dikecualikan |
| Nama/PII buku tamu lama | 90 hari, lalu anonimisasi | Jumlah kunjungan tetap tersedia; identitas, kontak, alamat rinci dan keperluan bebas dihapus |
| IP audit dan metadata akses lama | 30 hari, lalu kosongkan | Hold audit dikecualikan; aplikasi tidak menambah fingerprint tamu baru |
| Log aplikasi terstruktur | Maksimum 14 berkas rotasi + satu aktif, 10 MiB per berkas | Hanya metadata teknis yang diizinkan; bukan salinan body/header/SQL/identitas |
| Backup | Harian 7, mingguan 4, bulanan 12 | Salinan PII lama dapat masih ada sampai snapshot kedaluwarsa; ACL/enkripsi, tidak untuk pencarian rutin |

Nama/alias tamu baru opsional, wilayah hanya pilihan kasar termasuk “Tidak dicatat”, dan tujuan memakai daftar pilihan. Nomor telepon, alamat lengkap, IP dan user agent tidak disimpan untuk kunjungan baru; trigger DB juga menjaga penulisan dari klien lama. PII tidak disalin ke audit tamu, cookie atau localStorage. Kunci sesi tamu berupa token acak bertanda tangan, HttpOnly, Secure di produksi, berlaku 24 jam, tanpa identitas. Browser membersihkan localStorage versi lama ketika katalog dibuka.

Daftar/ekspor buku tamu hanya untuk Super Admin. Nomor telepon/IP tidak diekspor; alamat rinci dan keperluan bebas historis disamarkan. Statistik menghitung **kunjungan**, bukan orang unik: metrik orang unik bernilai null karena aplikasi tidak lagi mengidentifikasi pengunjung lewat nomor telepon. Tidak ada angka contoh sebagai pengganti kunjungan kosong.

Statistik sejak migrasi 011 menghitung satu kunjungan per alamat jaringan dalam jendela 10 menit, dengan batas 10 pengisian buku tamu per jendela. Pengunjung yang berbagi alamat jaringan juga berbagi jendela dan kuota. Gunakan `X-Real-IP` yang ditimpa IIS atau Nginx. Aplikasi menyimpan HMAC alamat sebagai kunci kuota di tabel sementara terpisah dari buku tamu. Kunci kedaluwarsa dibersihkan berkala dan dikecualikan dari backup.

## Akun dan pemasangan job

1. Jalankan `scripts/provision-retention-role.sql` sekali sebagai DBA untuk membuat `dpupkp_retention` dan kata sandinya secara lokal. Jalankan `npm run db:migrate` sebagai pemilik skema untuk memasang izin kolom serta RLS akun ini. Jangan memasukkan kredensial pemilik skema ke job terjadwal.
2. Salin `retention.env.example` ke file privat, misalnya `C:\ProgramData\DPUPKP\retention.env`. Isi `RETENTION_DATABASE_URL` untuk akun maintenance, bukan `dpupkp_app`. Batasi ACL ke akun Windows job dan administrator.
3. Salin `retention.example.json`. Isi `ARCHIVE_DIR` absolut di luar source/upload/log, misalnya folder khusus pada volume data. Lindungi dengan ACL dan enkripsi volume/NAS. Siapkan direktori ini dan salinan independennya. Isi `AUDIT_ARCHIVE_DIR` pada konfigurasi backup ke folder yang sama; job backup gagal jika receipt audit ada tetapi arsip fisiknya tidak tersedia. Backup harus berada pada disk/NAS terpisah.
4. Jalankan preview; hasil hanya berisi jumlah, tanpa identitas:

```powershell
node --env-file=C:\ProgramData\DPUPKP\retention.env scripts/run-retention.mjs C:\ProgramData\DPUPKP\retention.json
```

5. Setelah kebijakan/JRA ditetapkan, rekam nomor dokumennya pada `APPROVAL_REFERENCE` dan ubah `MODE` menjadi `apply`. Default `PURGE_ARCHIVES=false` tetap mempertahankan arsip dingin sampai disposisi penghapusannya disetujui. Set `PAUSED=true` untuk menghentikan perubahan ketika ada pemeriksaan/sengketa. Preview tetap bisa dijalankan.
6. Ekspor XML untuk diperiksa, lalu pasang pada server sebenarnya:

```powershell
.\deploy\operations\Install-OperationsTask.ps1 -Kind Retention -ConfigPath C:\ProgramData\DPUPKP\retention.json -EnvFile C:\ProgramData\DPUPKP\retention.env -ExportXmlPath C:\ProgramData\DPUPKP\retention-task.xml
.\deploy\operations\Install-OperationsTask.ps1 -Kind Retention -ConfigPath C:\ProgramData\DPUPKP\retention.json -EnvFile C:\ProgramData\DPUPKP\retention.env
```

Jadwal harian 03.30 mengikuti waktu Windows server; setel WIB. Akun Windows job diminta lokal dan disimpan Task Scheduler. Task berjalan saat pengguna logout, mengejar jadwal terlewat, tidak overlap dan mencoba ulang bila gagal. Satu eksekusi dibatasi `MAX_BATCHES=20`, masing-masing `BATCH_SIZE=500`; setiap batch memakai transaksi sendiri. Jika `batchLimitReached=true`, pantau antrean dan evaluasi frekuensi/kapasitas job. Preview hanya membaca satu kali. Jangan memperpendek draf retensi hanya untuk mengosongkan disk.

## Integritas, hold dan pemulihan

Rotasi audit memegang advisory lock yang juga dipakai backup. Data diambil dalam transaksi dan dikunci. Paket `.partial-*` ditulis, di-flush, diperiksa checksum lalu dipublikasikan. Receipt dan penghapusan baris aktif dilakukan dalam transaksi yang sama; kegagalan sebelum commit mempertahankan data aktif. Paket yatim setelah crash dipertahankan untuk pemeriksaan, bukan dihapus otomatis. Paket hanya dapat berisi dua berkas milik aplikasi, tanpa junction/symlink.

Sebelum purge, job memverifikasi receipt, path dan checksum, kemudian menyimpan penanda pending secara persisten. Jika terputus setelah sebagian berkas terhapus, job melanjutkan dari penanda tersebut. Receipt tetap menjadi tombstone. Folder asing, berkas tambahan, checksum rusak dan path yang tidak sesuai menghentikan purge.

Legal hold dikelola operator yang berwenang pada `guest_books.retention_hold`, `activity_logs.retention_hold` dan `audit_archive_receipts.retention_hold`. Catat alasan, ruang lingkup, pejabat penetap, waktu mulai dan jadwal evaluasi pada register keputusan instansi. Tandai audit terkait dan receipt arsipnya juga; hold satu buku tamu tidak otomatis menahan semua log lain. Hentikan job sebelum menetapkan hold pada purge yang sudah berjalan. RLS akun maintenance menolak perubahan data yang sedang di-hold; akun aplikasi tidak bisa mengubah penandanya.

Backup mencakup receipt dan paket audit dingin, beserta checksum. Restore memerlukan `UPLOAD_DIR` dan `AUDIT_ARCHIVE_DIR` baru. Provision role `dpupkp_app` dan `dpupkp_retention` sebelum restore snapshot yang memuat policy RLS-nya, lalu jalankan migrasi/grant. Sebelum membuka hasil restore kepada pengguna, terapkan kembali keputusan retensi/hold yang masih berlaku agar PII dari snapshot lama tidak muncul kembali.

Paket gzip bukan enkripsi. Batasi akses storage dan gunakan enkripsi yang dikelola kantor; simpan kunci pemulihan terpisah dari PC aplikasi. Ekspor buku tamu lama, log IIS lama dan salinan manual yang sudah berada di luar sistem harus masuk inventaris retensi instansi juga.
