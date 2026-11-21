# Staging dan rilis Windows

## Lingkungan terpisah

Gunakan `deploy/staging/service.example.json`, `iis.example.json` dan `runtime.env.example` sebagai dasar. Staging memakai layanan `DPUPKP-Staging-Archive`, Node loopback 3100, hostname `arsip-staging.dpupkp.local`, secret berbeda, cluster/database serta credentials terpisah, dan direktori upload/log/backup sendiri. Contoh cluster lokal staging bisa memakai port 5433 setelah disiapkan DBA; angka ini bukan konfigurasi PC kantor yang sudah dikonfirmasi.

Gunakan VM/host atau IP LAN terpisah untuk binding HTTPS staging. Pemasang IIS menolak dua site DPUPKP memakai IP 80/443 yang sama agar rule firewall staging tidak memblokir staf produksi. Batasi subnet staging ke tim penguji. Jangan menyalin PII produksi ke staging; gunakan fixture/salinan yang sudah dianonimkan sesuai izin instansi. Jangan menjalankan `db:seed` pada database operasional.

Staging tetap `NODE_ENV=production` agar bundle, cookie dan CSP sesuai produksi; pembeda profil adalah `APP_ENV=staging`. `APP_ORIGIN`, `UPLOAD_DIR` dan konfigurasi backup harus menunjuk staging yang sama. Samakan `UPLOAD_DIR` di runtime env dengan `UploadDirectory` NSSM agar preflight dapat membandingkannya.

## Paket yang dapat dipromosikan

1. Selesaikan review/CI, commit dan pastikan checkout bersih. Buat tag rilis dari commit yang disetujui, misalnya `v1.0.0`. Pipeline Windows membangun dan menyediakan artifact Windows; artifact Linux bukan untuk PC Windows.
2. Pipeline mencakup lint/build/tes integrasi Linux, konfigurasi Windows, serta build/package Windows. Artifact PR/non-tag ditandai development dan ditolak untuk promosi produksi. Tag menghasilkan kandidat produksi; tetap wajib diuji di staging.
3. Untuk build lokal dengan dependency yang sudah tersedia:

```powershell
npm run build
npm run release:package -- C:\DPUPKP\releases\v1.0.0
npm run release:verify -- C:\DPUPKP\releases\v1.0.0 --expected <SHA256-manifest-dari-build-tepercaya>
```

Paket membawa standalone dan alat `ops/scripts`, manifest SHA-256 semua file kode/aset, revisi Git, build ID, OS/arsitektur dan versi mayor Node. Runtime env, password libpq, upload dan log berada di luar paket. Symlink/junction, file secret, file tambahan dan checksum berubah ditolak; cache runtime Next dikecualikan. Hash membuktikan integritas terhadap manifest tepercaya, bukan tanda tangan penerbit. Ambil SHA manifest dari CI/build yang dipercaya dan periksa jalur distribusinya.

Build merekam revisi dan kondisi checkout sebelum/sesudah kompilasi. Packaging produksi menolak hasil build dari checkout kotor atau revisi berbeda; sesudah commit baru, jalankan build ulang sebelum membuat paket.

Gunakan `--development` hanya untuk fixture/pengujian lokal saat checkout belum bersih. Paket tersebut tidak dapat dipromosikan ke produksi. Promosikan **paket dan SHA manifest yang sama** setelah diuji di staging, jangan menjalankan npm install/build lagi di server.

## Checklist sebelum deploy

- [ ] Tag/revisi, SHA manifest dan hasil CI dicatat; artifact Windows/arsitektur/Node sesuai PC.
- [ ] Kandidat paket yang persis sama lulus staging: login/onboarding, peran/divisi, katalog/buku tamu minimal, unggah-unduh besar, anonimisasi preview/hold, backup/restore, monitoring dan alert/recovery.
- [ ] Perubahan skema dibaca. Migrasi lama tidak diubah; migrasi baru dan rollback kode terhadap skema baru dinilai kompatibel. Untuk perubahan destruktif, siapkan rilis bertahap atau restore terisolasi, bukan rollback kode otomatis.
- [ ] PPID/pengelola arsip memeriksa perubahan data/retensi. Job tetap preview jika JRA belum ditetapkan.
- [ ] Jendela maintenance, penanggung jawab, pemberitahuan staf dan target waktu pemulihan dicatat. Disk/NAS cukup, ClamAV/DB/sertifikat sehat.
- [ ] Runtime env, akun migrasi, PGSERVICE backup, upload dan arsip audit menunjuk **lingkungan/DB yang sama**. Env migrasi/backup hanya dapat dibaca operator; layanan aplikasi tidak mendapatkannya.
- [ ] Paket sebelumnya dan konfigurasi NSSM tetap tersedia. Backup pra-deploy wajib baru dan terverifikasi; backup rutin kemarin tidak menggantikannya.

## Jalankan deployment terjaga

Jalankan dari checkout operator tepercaya. Siapkan env migrasi privat berisi `MIGRATION_DATABASE_URL`. Jangan memasukkan password ke argumen/chat. Konfigurasi backup mengikuti runbook backup, termasuk marker tujuan, volume terpisah dan `AUDIT_ARCHIVE_DIR`.

```powershell
.\deploy\operations\Invoke-Release.ps1 `
  -ReleaseDirectory C:\DPUPKP\releases\v1.0.0 `
  -ExpectedManifestSha256 <SHA256-manifest-tepercaya> `
  -Environment production `
  -RuntimeEnvFile C:\ProgramData\DPUPKP\runtime.env `
  -MigrationEnvFile C:\ProgramData\DPUPKP\migration.env `
  -BackupConfig C:\ProgramData\DPUPKP\backup.json `
  -HealthOrigin https://arsip.dpupkp.local `
  -StateDirectory C:\ProgramData\DPUPKP\release-state `
  -SchemaCompatibilityReviewed -WhatIf
```

Periksa rencana, lalu jalankan tanpa `-WhatIf` pada maintenance window. Untuk staging gunakan profil staging, layanan staging dan alamatnya; default layanan produksi tidak boleh dipakai dengan profil staging. Siapkan `StateDirectory` dengan ACL operator/administrator sebelum digunakan.

File `deployment.lock` mencegah dua deployment pada state directory yang sama. Jika proses/PC terputus, periksa layanan, receipt backup dan konfigurasi NSSM sebelum operator menghapus lock yang tertinggal dan mencoba ulang.

Pemasang memverifikasi checksum/promotion gate dan identitas database aplikasi, owner migrasi serta backup. Ia menghentikan layanan, menjalankan backup baru dengan receipt unik dan memverifikasinya, menerapkan migrasi, mengalihkan AppDirectory/argumen NSSM ke paket, memberi layanan Read/Execute kode serta Modify cache, menyetel revisi release pada log, lalu memulai layanan dan mencoba smoke test. Upload/log tidak dipindah atau ditimpa. Receipt rilis mencatat paket lama/baru, snapshot backup dan hasil tanpa credential.

Jika backup/preflight gagal, deploy tidak dilanjutkan. Bila tahap sesudah stop gagal, script berusaha mengembalikan direktori, argumen dan environment NSSM sebelumnya. Penilaian kompatibilitas skema tetap wajib: script **tidak membatalkan migrasi DB secara otomatis** dan tidak menimpa data setelah pengguna menulis pada versi baru.

## Smoke dan sesudah deploy

```powershell
npm run release:smoke -- https://arsip.dpupkp.local
```

Smoke memeriksa health app/DB, halaman login, aset JS, CSP/header, larangan akses anonim endpoint admin dan penolakan mutasi tanpa origin. Ia tidak membuat/menghapus arsip atau akun. Pada server tanpa npm gunakan `node <paket>\ops\scripts\release-tools.mjs smoke <origin>`.

- [ ] Login pengguna uji yang sudah onboarding; verifikasi akses divisi dan akun dengan privilege rendah.
- [ ] Unduh sampel dokumen nyata dan cocokkan checksum. Berkas yang hilang harus 404, bukan kartu HTML. Uji unggah/unduh dengan data uji yang disetujui.
- [ ] HTTP redirect ke HTTPS, cookie Secure, hostname tetap canonical, dan layanan Node hanya loopback.
- [ ] Dashboard operasional/monitoring eksternal, log audit, job retensi, backup serta alarm tidak menunjukkan kegagalan baru.
- [ ] Revisi/log dan receipt disimpan; catat siapa yang membuka kembali layanan dan waktu selesai. Pantau setelah rilis.

## Rollback dan recovery data

Untuk kegagalan kode dengan migrasi kompatibel: pertahankan DB/upload saat ini, hentikan layanan, arahkan NSSM kembali ke paket sebelumnya beserta argumen/env-nya, mulai dan periksa health/smoke sesuai kemampuan versi tersebut. Jangan memilih versi lama yang membuka kembali PII atau kelemahan keamanan tanpa mitigasi yang disetujui. Catat hasil rollback aktual; kegagalan start membutuhkan penanganan operator.

Jika skema tidak kompatibel atau data rusak: hentikan penulisan, ambil snapshot tambahan untuk forensik/perubahan pascadeploy, lalu restore snapshot pra-deploy ke **database dan folder upload/audit baru**, verifikasi jumlah baris/checksum dan kebijakan retensi/hold, jalankan aplikasi uji, baru alihkan koneksi secara terkendali. Jangan menjalankan SQL down migration spekulatif atau menimpa database aktif. Perubahan yang terjadi sesudah snapshot perlu direkonsiliasi oleh penanggung jawab data. Pertahankan sumber awal sampai recovery disahkan.

Uji proses restore dan rollback di staging sebelum rilis pertama serta sesudah perubahan skema/penyimpanan. Deployment NSSM/IIS yang sebenarnya, akses NAS dan uji reboot tetap harus diverifikasi pada PC kantor; uji fixture/pratinjau laptop tidak menggantikannya.
