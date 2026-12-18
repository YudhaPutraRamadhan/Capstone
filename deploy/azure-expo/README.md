# Rilis otomatis Azure Expo

Alur ini hanya berlaku untuk VM Linux `vm-capstone-expo` dan database demo `dpupkp_demo`.
Paket Windows, server internal DPUPKP, data kantor dan GitLab tidak menerima deploy.

## Alur rilis

1. Buat PR ke `master`. CI menjalankan tes yang sudah ada, Jest, tes pengendali dan Playwright dengan PostgreSQL sementara. PR dan tag tidak memicu deploy.
2. Setelah merge, CI menguji kembali commit di `master`. Workflow **Deploy Azure Expo** meminta GitHub Deployment untuk SHA itu jika seluruh CI berhasil dan SHA masih terbaru. Push langsung ke `master` juga memicu CI, jadi gunakan proteksi branch untuk mewajibkan PR.
3. Setiap sekitar 110 detik, VM memeriksa permintaan terbaru melalui HTTPS keluar. VM memverifikasi sumber, SHA, percobaan CI dan empat pekerjaan wajib. Permintaan yang belum dimulai setelah lima menit kedaluwarsa agar VM yang baru dinyalakan tidak memasang rilis lama.
4. Akun terbatas membuat paket standalone di direktori sementara. Hanya salinan Expo yang mendapat batas unggah 10 MiB. Pemeriksaan skema membandingkan checksum migrasi dengan PostgreSQL Expo. Jika berbeda, periksa dan siapkan migrasi kompatibel secara terpisah, lalu ulangi deploy. Pengendali tidak menjalankan migrasi, seed atau pemulihan data.
5. Aplikasi diuji terpisah di loopback. Jika lolos, pengendali mencatat versi lama, mengalihkan tautan `current` dan memulai ulang layanan. Ada jeda singkat saat restart. VM memeriksa proses aktif, beranda, login, katalog, aplikasi dan database melalui HTTPS. GitHub Actions juga harus mengonfirmasi kesehatan dari luar.
6. Kegagalan sebelum peralihan mempertahankan versi aktif. Jika pemeriksaan setelah peralihan gagal atau konfirmasi eksternal tidak diterima, VM otomatis mengaktifkan dan menguji ulang versi sebelumnya. Jika proses terputus di tengah peralihan, pemeriksaan berikutnya memulihkan rilis terakhir. Rollback hanya mencakup aplikasi.

## Pemantauan dan pemulihan

Periksa **Actions → CI** dan **Deploy Azure Expo**. Di VM Expo, gunakan perintah berikut.

```sh
systemctl list-timers capstone-expo-deploy.timer
sudo journalctl -u capstone-expo-deploy.service -n 80 --no-pager
readlink -f /srv/capstone-expo/current
cat /var/lib/capstone-expo-cd/status.json
systemctl is-active capstone-expo.service
```

`status.json` menunjukkan permintaan terakhir, termasuk SHA yang **dicoba**. Lihat `current` untuk versi aktif setelah rollback.

- `failed` atau `superseded` berarti rilis belum dipasang. Periksa log, status VM dan commit terbaru.
- `rolled_back` berarti versi sebelumnya sudah aktif dan sehat. Jika `rollback_failed`, segera periksa log layanan, database dan HTTPS. Biarkan `pending.json` agar pemulihan diulang.
- Setelah penyebabnya diatasi, ulangi **Deploy Azure Expo → Re-run all jobs** untuk commit terkini yang CI-nya hijau. Jika CI gagal, perbaiki CI dahulu. Untuk menunda rilis baru, jalankan `sudo systemctl stop capstone-expo-deploy.timer` lalu `sudo systemctl start capstone-expo-deploy.timer` saat siap. Jangan hentikan proses saat pergantian versi.

## Konfigurasi khusus VM

- Secret Actions `AZURE_EXPO_ORIGIN` dan `EXPO_ORIGIN` di `/etc/capstone-expo/cd.env` harus berisi alamat HTTPS yang sama tanpa garis miring akhir. Simpan konfigurasi database dan sesi di `/etc/capstone-expo/app.env`. GitHub tidak memerlukan akses SSH.
- Nginx melayani GET/HEAD `/expo-deployment.json` tanpa cache dari `/var/lib/capstone-expo-cd/status.json`. Hanya ID permintaan, SHA dan status yang boleh dipublikasikan.
- Pengendali memerlukan repositori publik yang sama, akses keluar ke GitHub dan npm, akun build `capstone-expo-build` terpisah dari `capstone-expo`, Node.js 22, Python 3.12 dan systemd. Direktori rilis dimiliki root. Data persisten disimpan di luar direktori rilis.
- Salinan tepercaya `controller.py` dan `build.sh` di `/usr/local/lib/capstone-expo/` serta unit systemd di `/etc/systemd/system/` dikelola terpisah oleh administrator VM. Merge aplikasi tidak mengganti kode berhak root. Jika nama job, ID CI atau repositori berubah, tinjau dan sesuaikan pengendali sebelum aktivasi. Uji dari root repositori Linux dengan `python3 -B -m unittest discover -s deploy/azure-expo -v`.
