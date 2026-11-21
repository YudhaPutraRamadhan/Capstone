# Observability intranet Windows

## Log dan dashboard

Atur `LOG_DIR` absolut melalui layanan NSSM. `Install-AppService.ps1` memakai `LogDirectory` konfigurasi layanan. Logger aplikasi menulis `app.jsonl`, merotasi per 10 MiB menjadi `app.1.jsonl` sampai `app.14.jsonl`. `LOG_MAX_BYTES` dan `LOG_FILES` dapat mengubah batas tersebut. Format mencakup UTC, level, event, release revision dan field teknis yang diizinkan.

Console server dan hook error Next.js diarahkan ke logger. Body, header, cookie, token, kata sandi, connection string, pesan/stack Error dan detail SQL tidak disalin. Event `audit_write_failed`, `request_failed`, `structured_log_write_failed` dan `monitor_problem` perlu dipantau. `RELEASE_ID` disetel oleh pemasang rilis agar error dapat dikaitkan dengan paket. Diagnostic stdout/stderr NSSM tetap sebagai cadangan; periksa dan bersihkan arsipnya menurut kebijakan kantor.

IIS dikonfigurasi mencatat tanggal/waktu, method, URI stem, status/substatus dan durasi, dengan ClientIP, query string, user agent/cookie tidak diaktifkan oleh pemasang. Log IIS memiliki pengelolaan terpisah; jangan mengaktifkan kembali field PII tanpa tujuan dan kebijakan retensi. Log Windows/PostgreSQL/NAS juga mengikuti kebijakan operasional masing-masing.

Super Admin dapat membuka `/dashboard/operasional`. API `/api/operations` memerlukan sesi administrator, tidak mengirim path storage atau kredensial, dan menampilkan RAM host, RSS/uptime Node, disk, kegagalan logger dan antrean retensi draf. `DATABASE_VOLUME_PATH` diisi hanya untuk volume PostgreSQL lokal yang sebenarnya; jika DB berada di host lain, pantau di host DB. Status “unconfigured/unavailable” bukan status sehat. `/api/health` tetap endpoint minimal app + DB, bukan pemeriksaan seluruh hardware.

## Probe dan alert lokal

Salin `monitor.example.json` ke `C:\ProgramData\DPUPKP\monitor.json`. Isi URL HTTPS canonical dan `DISKS`, misalnya:

```json
{"label":"uploads","path":"D:\\DPUPKP\\uploads"}
```

Tambahkan volume DB, log, arsip audit dan tujuan NAS/disk backup yang dapat dibaca akun job. Probe tidak melewati verifikasi TLS; untuk CA privat, sediakan trust yang sesuai, misalnya `NODE_EXTRA_CA_CERTS` pada environment job. Jangan menyimpan kata sandi/token pada URL health.

```powershell
npm run ops:monitor -- C:\ProgramData\DPUPKP\monitor.json
.\deploy\operations\Install-OperationsTask.ps1 -Kind Monitor -ConfigPath C:\ProgramData\DPUPKP\monitor.json
```

Task memeriksa setiap lima menit. `status.json` berisi hanya metrik dan severity, tanpa path/URL/identitas. `alert=true` setelah tiga sampel bermasalah berturut-turut; proses keluar dengan kode 2 agar scheduler/monitoring mendeteksi kegagalan. Kode 1 berarti konfigurasi/probe tidak dapat dijalankan. Perubahan status dan kegagalan dicatat dalam JSONL. Ini menghasilkan **status alert**; pengiriman pemberitahuan memerlukan kanal monitoring kantor yang dikonfigurasi operator.

| Indikator | Warning | Critical |
| --- | --- | --- |
| RAM host terpakai | 85% | 95% |
| Disk terpakai | 80% | 90%, atau kosong kurang dari 5 GiB |
| Disk hilang/tidak terbaca | — | Ya |
| HTTPS health/DB gagal | — | Ya |

Jangan restart aplikasi otomatis hanya karena DB gagal. NSSM menangani proses mati; gangguan jaringan/DB membutuhkan perbaikan penyebabnya. Memulai ulang Node tidak memperbaiki disk penuh.

## Monitoring dari mesin lain

Gunakan Zabbix server/proxy di mesin/VM intranet lain dan Zabbix Agent 2 pada Windows aplikasi. Template Windows agent active menyediakan RAM, filesystem dan service. Server monitoring di luar PC aplikasi dapat mendeteksi PC mati; dashboard yang berjalan pada PC itu sendiri tidak dapat melakukannya. [Panduan Windows Zabbix](https://www.zabbix.com/documentation/current/en/manual/installation/guides/more/monitor_windows), [daftar key Windows](https://www.zabbix.com/documentation/current/en/manual/config/items/itemtypes/zabbix_agent/win_keys).

- Gunakan template Windows yang sesuai versi server/agent, host identifier tetap, `ServerActive` hanya ke server intranet, dan TLS PSK/sertifikat. Jangan membuka agent ke jaringan publik. Batasi akses PSK dan port firewall sesuai mode agent.
- Buat item RAM tersedia, kapasitas volume data/backup, status layanan `DPUPKP-Archive`, PostgreSQL, W3SVC dan ClamAV. Buat trigger berdasarkan tabel ambang di atas, minimal tiga sampel untuk mengurangi alarm sesaat, serta recovery notification.
- Buat HTTP agent/web scenario ke `/api/health`, verifikasi HTTP 200 dan JSON `status=ok`, timeout 5 detik, interval 30–60 detik. Pantau kedaluwarsa TLS (warning 30 hari, critical 7 hari).
- Pantau `status.json` dari job sebagai dependent JSON item. Alert ketika `alert=true` atau timestamp lebih dari 15 menit sehingga job yang mati juga terdeteksi. Akun agent cukup mendapat Read file status/log yang dipilih.
- Pantau event audit/logger failure dan kegagalan backup. Peringatkan bila tidak ada backup sukses lebih dari 26 jam, bukan hanya bila job terakhir masih berjalan. Pantau pula kapasitas NAS dan status RAID melalui fasilitas NAS.
- Konfigurasikan action ke kanal **internal** yang ditetapkan kantor; uji alert dan recovery pada staging, rekam penerimanya. Tidak ada kredensial/kanal tujuan yang diasumsikan oleh repository ini.

Uptime Kuma on-premise dapat dipakai untuk uptime HTTP/TLS dan halaman status internal, sedangkan disk/RAM tetap melalui Zabbix/agent. Pasang dari rilis resmi yang kompatibel, simpan data monitor pada volume persisten, dan lindungi dashboard dengan autentikasi/firewall intranet. Jangan jadikan status page publik memuat detail DB, alamat storage atau informasi pengguna.
