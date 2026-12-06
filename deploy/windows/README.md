# Windows kantor: IIS, layanan aplikasi, dan monitoring

Alur akses: **PC staf → DNS internal → HTTPS IIS:443 → ARR → Node 127.0.0.1:3000 → PostgreSQL internal**. Folder situs IIS hanya berisi `web.config`; source dan lampiran berada di luar web root.

Paket ini menyiapkan pemasangan di PC kantor. Jalankan pemasang pada PC server yang sebenarnya setelah IP, subnet, DNS dan sertifikat ditentukan. Pemasang tidak dijalankan pada laptop pengembangan.

Sesudah pemasangan dasar, gunakan [runbook operasional](../operations/README.md) untuk retensi, rotasi log, monitoring host dan rilis melalui staging. Rilis berikutnya memakai paket immutable serta `Invoke-Release.ps1` dengan backup pra-deploy wajib, verifikasi checksum dan smoke test.

## Prasyarat dan alamat kantor

1. Gunakan Windows yang masih mendapat pembaruan keamanan dan mendukung IIS 10. Aktifkan IIS, Management Console, Request Filtering dan HTTP Logging melalui Windows Features/Server Manager. Pasang **URL Rewrite 2** dan **Application Request Routing 3** dari Microsoft. Salin installer resmi ke server untuk pemasangan offline.
2. Pasang Node.js 22 dan NSSM yang kompatibel dengan versi Windows dari sumber resminya. Taruh NSSM pada path tetap, misalnya `C:\Tools\nssm\win64\nssm.exe`. Simpan paket aplikasi, Node dan NSSM di disk lokal. Server tidak memerlukan npm atau akses internet untuk menjalankan paket standalone.
3. Minta administrator jaringan menetapkan IP LAN tetap/reservasi DHCP, subnet staf yang boleh mengakses, serta DNS internal, misalnya `arsip.dpupkp.local`. Buat record A menuju IP server. Gunakan suffix DNS kantor yang sudah dikelola bila tersedia; `.local` dapat berbenturan dengan mDNS. Untuk uji sementara saja, tambahkan mapping pada file `hosts` PC uji.
4. Terbitkan sertifikat TLS melalui CA internal dengan SAN **persis hostname tersebut**, EKU Server Authentication dan private key. Import ke `Certificates (Local Computer) → Personal`. Distribusikan CA ke Trusted Root pada perangkat staf. Gunakan TLS 1.2/1.3 sesuai kebijakan Schannel kantor. Jangan membuka port forwarding pada router kantor.
5. PostgreSQL, migrasi dan ClamAV lokal sudah siap sesuai [panduan deployment](../../DEPLOYMENT_KANTOR.md). PostgreSQL satu PC dapat bind loopback dan tidak memerlukan rule inbound 5432. Untuk DB di PC lain, firewall DB hanya mengizinkan IP server aplikasi dan koneksi TLS.

## 1. Pasang layanan Node dengan NSSM

Salin **isi** `.next/standalone` hasil build Windows ke `C:\DPUPKP\app`. Harus ada `server.js`, `next-server.js`, `session-secret.cjs`, `structured-log.cjs`, `node_modules`, `.next` dan `public`. Untuk deployment kandidat rilis, gunakan paket bermanifest pada runbook rilis.

Salin [service.example.json](service.example.json) ke `C:\ProgramData\DPUPKP\service.json` dan sesuaikan semua path. Salin [runtime.env.example](runtime.env.example) ke `C:\ProgramData\DPUPKP\runtime.env`, lalu isi `DATABASE_URL` menggunakan role **dpupkp_app**, `SESSION_SECRET` acak minimal 32 karakter, `APP_ORIGIN` sesuai origin HTTPS hostname IIS, dan pengaturan ClamAV. Untuk URL/nilai yang berisi `#`, gunakan tanda kutip sesuai format env Node. Jangan menaruh kredensial pemilik DB/migrasi di file runtime.

Simpan secret hanya pada server. Batasi ACL folder konfigurasi ke administrator sebelum menulis secret. Pemasang memberikan akses baca file runtime hanya ke Administrators, SYSTEM dan SID layanan. Akun backup terpisah tetap memerlukan akses ke konfigurasi libpq miliknya.

Jalankan dari **Windows PowerShell 5.1 64-bit sebagai Administrator**; gunakan kebijakan eksekusi skrip instansi:

```powershell
.\deploy\windows\Install-AppService.ps1 -ConfigPath C:\ProgramData\DPUPKP\service.json -WhatIf
.\deploy\windows\Install-AppService.ps1 -ConfigPath C:\ProgramData\DPUPKP\service.json
Get-Service DPUPKP-Archive
Invoke-RestMethod http://127.0.0.1:3000/api/health
```

Layanan memakai akun Windows **LocalService**, bukan administrator/LocalSystem. SID per layanan `NT SERVICE\DPUPKP-Archive` memperoleh baca/eksekusi paket serta baca secret. Hanya folder cache, log, dan upload yang diberi hak Modify. Pada folder data yang sudah ada, pemasang mempertahankan izin akun backup; operator perlu meninjau ACL data agar pengguna biasa tidak mendapat hak tulis. Jangan memberi LocalService hak ke seluruh drive. Jika sertifikat CA PostgreSQL ada dalam file, beri SID layanan hak baca file itu.

NSSM memaksa `HOSTNAME=127.0.0.1`, `NODE_ENV=production`, port dan lokasi upload dari konfigurasi. `node --env-file` membaca secret tanpa menaruhnya pada command line atau registry NSSM. Startup memvalidasi `SESSION_SECRET` sebelum membuka listener. `npm run start` dari checkout juga memakai loopback secara default; layanan memakai `node server.js` paket standalone.

Startup memakai **Automatic (Delayed Start)**. NSSM memulai ulang proses Node yang berhenti setelah jeda 5 detik. Windows Service Control Manager juga mencoba ulang jika wrapper layanan gagal. Gangguan DB membuat health gagal tanpa memicu restart berulang pada Node. Pemulihan DB diperiksa pada probe berikutnya.

Log stdout/stderr berada di `LogDirectory`, dengan rotasi online per 10 MiB. Arsip log tetap perlu dipantau/dibersihkan menurut kebijakan instansi. Jika health awal gagal, pemasang menghentikan layanan dan mengubah startup ke Manual. Setelah memperbaiki konfigurasi:

```powershell
C:\Tools\nssm\win64\nssm.exe set DPUPKP-Archive Start SERVICE_DELAYED_AUTO_START
Start-Service DPUPKP-Archive
```

Pemasang menolak menimpa layanan yang sudah ada. Untuk update aplikasi: ambil backup, hentikan layanan, terapkan migrasi skema dari checkout operator, salin paket rilis baru ke lokasi aplikasi, kembalikan ACL baca paket/hak Modify cache seperti instalasi awal, mulai layanan dan periksa health. Simpan paket rilis sebelumnya untuk rollback; rollback setelah perubahan skema perlu ditinjau terhadap kompatibilitas migrasi. Data upload dan runtime.env tetap berada di luar paket.

## 2. Pasang reverse proxy IIS dan firewall

Salin [iis.example.json](iis.example.json) ke `C:\ProgramData\DPUPKP\iis.json`. Isi:

| Field | Nilai yang dibutuhkan |
| --- | --- |
| `Hostname` | Nama DNS internal sesuai SAN sertifikat |
| `ListenAddress` | IPv4 privat milik PC kantor, tidak memakai wildcard |
| `AllowedSubnets` | CIDR privat staf/monitoring yang disetujui, misalnya `["192.168.17.0/24"]`; contoh ini bukan subnet kantor yang telah dikonfirmasi |
| `CertificateThumbprint` | Thumbprint sertifikat di `LocalMachine\My` |
| `ProxyRoot` | Folder baru khusus konfigurasi IIS, terpisah dari app, secret dan upload |
| `BackendPort` | Sama dengan port layanan NSSM |

Pastikan Windows Firewall aktif pada seluruh profil dan koneksi LAN memakai profil Domain/Private. Pemasang membuat rule khusus IP server: allow TCP 80/443 dari subnet yang dipilih pada Domain/Private, **block komplemen IPv4 di luar subnet** meskipun ada rule allow IIS lama, block 80/443 pada profil Public, dan block akses langsung ke port Node pada IP LAN. IIS hanya bind IPv4 yang dipilih; Node hanya bind loopback. Penambahan IP/IPv6/listener baru harus diikuti peninjauan aturan jaringan. Tidak ada perubahan pada rule RDP atau layanan lain.

Pratinjau dapat dijalankan tanpa IIS terpasang:

```powershell
.\deploy\windows\Install-IisProxy.ps1 -ConfigPath C:\ProgramData\DPUPKP\iis.json -RenderPath C:\ProgramData\DPUPKP\web.config.preview
.\deploy\windows\Install-IisProxy.ps1 -ConfigPath C:\ProgramData\DPUPKP\iis.json -WhatIf -Verbose
.\deploy\windows\Install-IisProxy.ps1 -ConfigPath C:\ProgramData\DPUPKP\iis.json
```

Pemasang menolak site, app pool, folder atau rule bernama sama yang sudah ada. Ia memeriksa SAN/masa berlaku/private key sertifikat, alamat PC, URL Rewrite, ARR dan firewall sebelum pemasangan. Konfigurasi IIS dicadangkan sebagai `DPUPKP-before-proxy-<timestamp>`. Pengaturan ARR proxy, preserve Host, timeout 11 menit dan buffer respons 0 berlaku **server-wide**; pakai PC khusus atau tinjau dampaknya pada situs IIS lain terlebih dahulu. App pool memakai ApplicationPoolIdentity.

IIS mengalihkan HTTP ke HTTPS dengan 307, mengirim HSTS `max-age=31536000`, mengganti header IP/protokol/host yang berasal dari klien, mempertahankan kode respons aplikasi (termasuk health 503), dan mematikan cache situs. Batas badan permintaan bawaan adalah **64 KiB**. Lokasi `/api/upload` memiliki batas **1025 MiB**, yang mencakup plafon file aplikasi **1 GiB** dan overhead multipart. Aplikasi juga menghitung byte JSON sebelum parsing dan mengembalikan 413 jika batasnya terlampaui. IIS dapat menolak lebih awal dengan status 404.13. Buffer respons ARR dimatikan agar unduhan dapat dimulai sebelum seluruh file dibaca. Uji batas JSON, unggah/unduh berkas, dan timeout melalui IIS dari PC staf sebelum rilis.

Lokasi `/api/project-news` memiliki batas **5 MiB** agar Super Admin dapat mengirim foto sampul **4 MiB** beserta data formulir. Untuk situs yang sudah terpasang, cadangkan `web.config`, lalu salin pengaturan `requestLimits` dari template terbaru. Pemasang IIS ditujukan untuk situs baru.

IIS/W3SVC, situs, dan layanan Node disetel aktif saat boot. Jika pemasangan IIS terputus, situs dihentikan dan rule deny dipertahankan. Periksa error serta backup IIS sebelum membersihkan pemasangan parsial; jangan menjalankan restore konfigurasi seluruh IIS tanpa meninjau situs lain.

## 3. Monitoring dan acceptance test

`GET /api/health` tidak memerlukan login dan tidak membuat sesi. Hanya status yang dikirim:

```json
{"status":"ok","checks":{"app":"ok","database":"ok"}}
```

- **200**: aplikasi berjalan dan `SELECT 1` menggunakan konfigurasi/kredensial DB aplikasi berhasil.
- **503**: aplikasi berjalan, DB tidak tersedia atau konfigurasi DB gagal; `status` dan `checks.database` bernilai `error`.
- Koneksi/probe DB memiliki timeout 1,5 detik, pool terpisah maksimal satu koneksi dan berbagi query yang sedang berjalan. Pool memakai kebijakan TLS yang sama dengan aplikasi. Respons diberi `Cache-Control: no-store`; tidak memuat hostname DB, versi server, jumlah arsip atau pesan driver. Ini memeriksa konektivitas DB, bukan kelengkapan migrasi atau kesehatan disk.
- Pantau `https://<hostname>/api/health` dari mesin monitoring intranet setiap 30–60 detik, timeout 5 detik, alert setelah tiga kegagalan. Node mati/proxy gagal dapat menghasilkan 502/504 atau connection refused; semua dianggap gagal. Hanya Node/SCM yang memulai ulang proses; jangan restart otomatis akibat gangguan DB.

Sebelum membuka layanan untuk staf, catat hasil berikut:

1. Dari PC staf dengan CA tepercaya: DNS mengarah ke IP yang benar, HTTPS health 200, HTTP redirect ke hostname HTTPS, HSTS muncul, login menerbitkan cookie `Secure`, akses dashboard tetap memakai hostname kantor.
2. Dari subnet yang tidak diizinkan: 80/443 ditolak. Dari PC staf: `<IP-server>:3000` tidak dapat diakses. Pada server: `Get-NetTCPConnection -State Listen -LocalPort 3000` hanya menunjukkan `127.0.0.1`.
3. Hentikan PostgreSQL **di lingkungan uji**: health berubah 503. Mulai DB kembali: health pulih 200 tanpa restart aplikasi. Jangan melakukan uji outage pada DB operasional.
4. Hentikan proses Node anak pada lingkungan uji: NSSM membuat PID baru dan health pulih. Reboot PC uji: IIS dan Node aktif kembali tanpa login interaktif. Periksa Event Viewer dan log NSSM.
5. Uji login, unggah dan unduh file besar dari PC staf melalui IIS, kecocokan checksum, batas ukuran, durasi dan RAM. Uji backup terjadwal menggunakan akun backup terpisah sesudah ACL layanan diterapkan.
6. Periksa CSP/nonce, X-Frame-Options dan Referrer-Policy pada halaman HTTPS. Login/formulir/unggahan dari hostname kanonis harus berhasil; request mutasi tanpa Origin/Referer atau dengan origin lain harus ditolak 403. Jangan menambahkan CSP statis dari IIS yang menimpa nonce aplikasi. Rate limit login memakai PostgreSQL dan tidak hilang ketika layanan direstart.

Uji otomatis kode health dan integrasi aplikasi: `npm run build`, jalankan aplikasi dengan PostgreSQL fixture loopback, lalu `npm test`. `test:health` mencakup DB tidak merespons, respons 503 tanpa informasi sensitif, DB pulih/terputus/pulih pada proses sama, HEAD, cookie palsu, dan larangan cache. Pratinjau konfigurasi Windows diuji dengan `powershell -NoProfile -File scripts/Test-WindowsDeployment.ps1`. Pengujian pratinjau tidak memasang layanan, rule firewall atau fitur IIS.

## Referensi operator

- [Microsoft: IIS reverse proxy dengan URL Rewrite dan ARR](https://learn.microsoft.com/en-us/iis/extensions/url-rewrite-module/reverse-proxy-with-url-rewrite-v2-and-application-request-routing)
- [Microsoft: akun LocalService](https://learn.microsoft.com/en-us/windows/win32/services/localservice-account)
- [Microsoft: Windows Firewall lewat command line](https://learn.microsoft.com/en-us/windows/security/operating-system-security/network-security/windows-firewall/configure-with-command-line)
- [NSSM: pengaturan layanan dan restart](https://nssm.cc/usage)
