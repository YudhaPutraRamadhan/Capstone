# Operasi server kantor

Paket ini menyiapkan alat dan konfigurasi untuk Windows kantor. Retensi masih **draf**, dan NAS/IP/sertifikat/monitoring server perlu diisi dari kondisi kantor. Tidak ada pemasangan layanan atau perubahan data operasional yang dilakukan oleh pembuatan konfigurasi ini.

- [Retensi, minimisasi dan legal hold](RETENTION.md)
- [Log terstruktur, dashboard dan monitoring on-premise](OBSERVABILITY.md)
- [Staging, rilis, checklist, smoke dan rollback](RELEASE.md)

Migrasi `006-operations-retention.sql` menambah indeks, penanda anonimisasi/hold, receipt arsip audit dan trigger minimisasi penulisan tamu baru. Migrasi mempertahankan data lama; job retensi baru mengubahnya setelah mode apply dan referensi kebijakan dikonfigurasi. Akun aplikasi tetap tidak mendapat izin menghapus audit atau mengubah legal hold.

Perintah utama: `npm run ops:retention -- <config-absolut>`, `npm run ops:monitor -- <config-absolut>`, `npm run release:package -- <folder-baru>`, `npm run release:verify -- <paket>`, dan `npm run release:smoke -- <origin>`.
